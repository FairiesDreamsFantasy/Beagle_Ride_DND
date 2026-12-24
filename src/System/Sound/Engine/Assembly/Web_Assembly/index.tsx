/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { WebAssemblyConfig, DEFAULT_WEBASSEMBLY_CONFIG } from "./General/index";
import {
  WasmBinaryBuilder,
  WasmOp,
  WasmValType,
  encodeF32,
  encodeSleb128,
} from "../../../../Engine/Assembly/Web_Assembly/index";

interface SoundDspWasmExports {
  applyLinearGainWasm: (byteOffset: number, sampleCount: number, gain: number) => void;
  dcBlockSoftLimitWasm: (
    byteOffset: number,
    sampleCount: number,
    gain: number,
    rCoeff: number,
    stateByteOffset: number
  ) => void;
  computeRmsPeakWasm: (byteOffset: number, sampleCount: number, outByteOffset: number) => void;
}

const DSP_STATE_BYTE_OFFSET = 0; // 16 bytes reserved at [0..15]: x1, y1, rms, peak
const DSP_SAMPLES_BYTE_OFFSET = 64; // 64-byte aligned audio block start
const DSP_MAX_SAMPLES = 16320; // fits cleanly inside 1x 64KiB WASM page (65536 bytes)

/**
 * Compiled Native WebAssembly Linear-Memory Audio DSP Engine.
 * Executes real compiled `.wasm` binary instructions for DC-blocking high-pass filtering,
 * soft-knee saturation limiting, linear gain scaling, RMS/peak metering, plus Radix-2 FFT spectral scaling.
 */
export class SoundAssemblyWebAssemblyController {
  private config: WebAssemblyConfig = { ...DEFAULT_WEBASSEMBLY_CONFIG };
  private wasmMemory: WebAssembly.Memory | null = null;
  private wasmExports: SoundDspWasmExports | null = null;
  private wasmByteLength: number = 0;
  private memoryPage: Float32Array | null = null;
  private stateView: Float32Array | null = null;
  private fftImagScratch: Float32Array | null = null;

  private ensureWasmDsp(): SoundDspWasmExports | null {
    if (this.wasmExports && this.wasmMemory) return this.wasmExports;
    if (typeof WebAssembly === "undefined") return null;

    try {
      this.wasmMemory = new WebAssembly.Memory({ initial: 2, maximum: 4 }); // 128 KiB aligned slab
      const builder = new WasmBinaryBuilder();
      builder.useImportedMemory("env", "mem", 2, 4);

      // 0: applyLinearGainWasm(byteOffset: i32, sampleCount: i32, gain: f32)
      // locals: 3 = ptr (i32), 4 = end (i32)
      builder.addFunction({
        name: "applyLinearGainWasm",
        params: [WasmValType.I32, WasmValType.I32, WasmValType.F32],
        results: [],
        locals: [{ count: 2, type: WasmValType.I32 }],
        body: [
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(0),
          WasmOp.I32_LE_S, // i32.le_s
          WasmOp.IF, 0x40,
            WasmOp.RETURN,
          WasmOp.END,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_SET, 3,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(2),
          WasmOp.I32_SHL,
          WasmOp.I32_ADD,
          WasmOp.LOCAL_SET, 4,
          WasmOp.LOOP, 0x40,
            WasmOp.LOCAL_GET, 3,
            WasmOp.LOCAL_GET, 3,
            WasmOp.F32_LOAD, 0x02, 0x00,
            WasmOp.LOCAL_GET, 2,
            WasmOp.F32_MUL,
            WasmOp.F32_STORE, 0x02, 0x00,
            WasmOp.LOCAL_GET, 3,
            WasmOp.I32_CONST, ...encodeSleb128(4),
            WasmOp.I32_ADD,
            WasmOp.LOCAL_TEE, 3,
            WasmOp.LOCAL_GET, 4,
            WasmOp.I32_LT_U,
            WasmOp.BR_IF, 0,
          WasmOp.END,
        ],
      });

      // 1: dcBlockSoftLimitWasm(byteOffset, sampleCount, gain, rCoeff, stateByteOffset)
      // params: 0:ptr0(i32), 1:count(i32), 2:gain(f32), 3:r(f32), 4:statePtr(i32)
      // locals: 5:ptr(i32), 6:end(i32), 7:x1(f32), 8:y1(f32), 9:x(f32), 10:y(f32), 11:scaled(f32), 12:absScaled(f32)
      builder.addFunction({
        name: "dcBlockSoftLimitWasm",
        params: [WasmValType.I32, WasmValType.I32, WasmValType.F32, WasmValType.F32, WasmValType.I32],
        results: [],
        locals: [
          { count: 2, type: WasmValType.I32 },
          { count: 6, type: WasmValType.F32 },
        ],
        body: [
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(0),
          WasmOp.I32_LE_S,
          WasmOp.IF, 0x40,
            WasmOp.RETURN,
          WasmOp.END,
          // load x1 = state[0], y1 = state[1]
          WasmOp.LOCAL_GET, 4,
          WasmOp.F32_LOAD, 0x02, 0x00,
          WasmOp.LOCAL_SET, 7,
          WasmOp.LOCAL_GET, 4,
          WasmOp.F32_LOAD, 0x02, 0x04,
          WasmOp.LOCAL_SET, 8,
          // ptr = byteOffset; end = byteOffset + (count << 2)
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_SET, 5,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(2),
          WasmOp.I32_SHL,
          WasmOp.I32_ADD,
          WasmOp.LOCAL_SET, 6,
          WasmOp.LOOP, 0x40,
            // x = load(ptr)
            WasmOp.LOCAL_GET, 5,
            WasmOp.F32_LOAD, 0x02, 0x00,
            WasmOp.LOCAL_SET, 9,
            // y = (x - x1) + r * y1
            WasmOp.LOCAL_GET, 9,
            WasmOp.LOCAL_GET, 7,
            WasmOp.F32_SUB,
            WasmOp.LOCAL_GET, 3,
            WasmOp.LOCAL_GET, 8,
            WasmOp.F32_MUL,
            WasmOp.F32_ADD,
            WasmOp.LOCAL_SET, 10,
            // x1 = x; y1 = y
            WasmOp.LOCAL_GET, 9, WasmOp.LOCAL_SET, 7,
            WasmOp.LOCAL_GET, 10, WasmOp.LOCAL_SET, 8,
            // scaled = y * gain
            WasmOp.LOCAL_GET, 10,
            WasmOp.LOCAL_GET, 2,
            WasmOp.F32_MUL,
            WasmOp.LOCAL_TEE, 11,
            WasmOp.F32_ABS,
            WasmOp.LOCAL_TEE, 12,
            WasmOp.F32_CONST, ...encodeF32(1.0),
            WasmOp.F32_GT,
            WasmOp.IF, 0x40,
              // Smooth algebraic soft-knee limiter for |s| > 1: s / (1 + (|s| - 1)) = sign(s),
              // refined with smooth knee s / (0.25 + 0.75 * |s|) clamped to [-1, 1]
              WasmOp.LOCAL_GET, 11,
              WasmOp.F32_CONST, ...encodeF32(1.0),
              WasmOp.LOCAL_GET, 12,
              WasmOp.F32_ADD,
              WasmOp.F32_DIV,
              WasmOp.F32_CONST, ...encodeF32(1.5),
              WasmOp.F32_MUL,
              WasmOp.F32_CONST, ...encodeF32(1.0),
              WasmOp.F32_MIN,
              WasmOp.F32_CONST, ...encodeF32(-1.0),
              WasmOp.F32_MAX,
              WasmOp.LOCAL_SET, 11,
            WasmOp.END,
            // store(ptr, scaled)
            WasmOp.LOCAL_GET, 5,
            WasmOp.LOCAL_GET, 11,
            WasmOp.F32_STORE, 0x02, 0x00,
            // ptr += 4
            WasmOp.LOCAL_GET, 5,
            WasmOp.I32_CONST, ...encodeSleb128(4),
            WasmOp.I32_ADD,
            WasmOp.LOCAL_TEE, 5,
            WasmOp.LOCAL_GET, 6,
            WasmOp.I32_LT_U,
            WasmOp.BR_IF, 0,
          WasmOp.END,
          // persist x1, y1 back to linear memory
          WasmOp.LOCAL_GET, 4,
          WasmOp.LOCAL_GET, 7,
          WasmOp.F32_STORE, 0x02, 0x00,
          WasmOp.LOCAL_GET, 4,
          WasmOp.LOCAL_GET, 8,
          WasmOp.F32_STORE, 0x02, 0x04,
        ],
      });

      // 2: computeRmsPeakWasm(byteOffset, sampleCount, outByteOffset)
      // stores [rms, peak] at outByteOffset
      // locals: 3:ptr(i32), 4:end(i32), 5:sumSq(f32), 6:peak(f32), 7:v(f32), 8:absV(f32)
      builder.addFunction({
        name: "computeRmsPeakWasm",
        params: [WasmValType.I32, WasmValType.I32, WasmValType.I32],
        results: [],
        locals: [
          { count: 2, type: WasmValType.I32 },
          { count: 4, type: WasmValType.F32 },
        ],
        body: [
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(0),
          WasmOp.I32_LE_S,
          WasmOp.IF, 0x40,
            WasmOp.LOCAL_GET, 2, WasmOp.F32_CONST, ...encodeF32(0.0), WasmOp.F32_STORE, 0x02, 0x00,
            WasmOp.LOCAL_GET, 2, WasmOp.F32_CONST, ...encodeF32(0.0), WasmOp.F32_STORE, 0x02, 0x04,
            WasmOp.RETURN,
          WasmOp.END,
          WasmOp.LOCAL_GET, 0, WasmOp.LOCAL_SET, 3,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(2),
          WasmOp.I32_SHL,
          WasmOp.I32_ADD,
          WasmOp.LOCAL_SET, 4,
          WasmOp.LOOP, 0x40,
            WasmOp.LOCAL_GET, 3,
            WasmOp.F32_LOAD, 0x02, 0x00,
            WasmOp.LOCAL_TEE, 7,
            WasmOp.LOCAL_GET, 7,
            WasmOp.F32_MUL,
            WasmOp.LOCAL_GET, 5,
            WasmOp.F32_ADD,
            WasmOp.LOCAL_SET, 5,
            WasmOp.LOCAL_GET, 7,
            WasmOp.F32_ABS,
            WasmOp.LOCAL_GET, 6,
            WasmOp.F32_MAX,
            WasmOp.LOCAL_SET, 6,
            WasmOp.LOCAL_GET, 3,
            WasmOp.I32_CONST, ...encodeSleb128(4),
            WasmOp.I32_ADD,
            WasmOp.LOCAL_TEE, 3,
            WasmOp.LOCAL_GET, 4,
            WasmOp.I32_LT_U,
            WasmOp.BR_IF, 0,
          WasmOp.END,
          // rms = sqrt(sumSq / count)
          WasmOp.LOCAL_GET, 2,
          WasmOp.LOCAL_GET, 5,
          WasmOp.LOCAL_GET, 1,
          WasmOp.F32_CONVERT_I32_S,
          WasmOp.F32_DIV,
          WasmOp.F32_SQRT,
          WasmOp.F32_STORE, 0x02, 0x00,
          // peak
          WasmOp.LOCAL_GET, 2,
          WasmOp.LOCAL_GET, 6,
          WasmOp.F32_STORE, 0x02, 0x04,
        ],
      });

      const wasmBytes = builder.build();
      if (!WebAssembly.validate(wasmBytes)) return null;
      this.wasmByteLength = wasmBytes.byteLength;
      const mod = new WebAssembly.Module(wasmBytes);
      const instance = new WebAssembly.Instance(mod, { env: { mem: this.wasmMemory } });
      this.wasmExports = instance.exports as unknown as SoundDspWasmExports;
      this.stateView = new Float32Array(this.wasmMemory.buffer, DSP_STATE_BYTE_OFFSET, 8);
      this.memoryPage = new Float32Array(this.wasmMemory.buffer, DSP_SAMPLES_BYTE_OFFSET, DSP_MAX_SAMPLES);
      return this.wasmExports;
    } catch {
      return null;
    }
  }

  private ensureMemoryPage(): Float32Array {
    this.ensureWasmDsp();
    if (!this.memoryPage) {
      this.memoryPage = new Float32Array(16384);
    }
    return this.memoryPage;
  }

  private ensureImagScratch(size: number): Float32Array {
    if (!this.fftImagScratch || this.fftImagScratch.length < size) {
      this.fftImagScratch = new Float32Array(size);
    } else {
      this.fftImagScratch.fill(0, 0, size);
    }
    return this.fftImagScratch;
  }

  public getStatus() {
    const exports = this.ensureWasmDsp();
    return {
      module: "SoundAssemblyWebAssembly",
      active: true,
      config: this.config,
      compiledWasmActive: exports !== null,
      compiledBinaryBytes: this.wasmByteLength,
      linearMemoryBytes: this.wasmMemory ? this.wasmMemory.buffer.byteLength : (this.memoryPage ? this.memoryPage.byteLength : 0),
      pageCapacityBytes: DSP_MAX_SAMPLES * 4,
      pageCount: this.wasmMemory ? 2 : (this.memoryPage ? 1 : 0),
    };
  }

  /**
   * Executes compiled WebAssembly DC-blocking high-pass + soft-knee limiter directly on a Float32Array block.
   */
  public processDcBlockAndLimitInto(
    input: Float32Array,
    output: Float32Array,
    gain: number,
    rCoeff: number
  ): boolean {
    const exports = this.ensureWasmDsp();
    if (!exports || !this.memoryPage) return false;
    const total = Math.min(input.length, output.length);
    let processed = 0;
    while (processed < total) {
      const chunk = Math.min(DSP_MAX_SAMPLES, total - processed);
      this.memoryPage.set(input.subarray(processed, processed + chunk), 0);
      exports.dcBlockSoftLimitWasm(DSP_SAMPLES_BYTE_OFFSET, chunk, gain, rCoeff, DSP_STATE_BYTE_OFFSET);
      output.set(this.memoryPage.subarray(0, chunk), processed);
      processed += chunk;
    }
    return true;
  }

  /**
   * Resets stateful DC-blocker registers (x1, y1) in WebAssembly linear memory.
   */
  public resetDspState(): void {
    if (this.stateView) {
      this.stateView[0] = 0;
      this.stateView[1] = 0;
    }
  }

  /**
   * Computes RMS and Peak amplitude of a PCM buffer using the compiled WASM FP32 kernel.
   */
  public measureRmsPeak(samples: Float32Array): { rms: number; peak: number } {
    const exports = this.ensureWasmDsp();
    if (!exports || !this.memoryPage || !this.stateView || samples.length === 0) {
      return { rms: 0, peak: 0 };
    }
    const count = Math.min(DSP_MAX_SAMPLES, samples.length);
    this.memoryPage.set(samples.subarray(0, count), 0);
    exports.computeRmsPeakWasm(DSP_SAMPLES_BYTE_OFFSET, count, DSP_STATE_BYTE_OFFSET + 8);
    return { rms: this.stateView[2], peak: this.stateView[3] };
  }

  private static fftInPlace(real: Float32Array, imag: Float32Array, offset: number, n: number, inverse: boolean): void {
    let j = 0;
    for (let i = 1; i < n; i++) {
      let bit = n >> 1;
      while (j & bit) {
        j ^= bit;
        bit >>= 1;
      }
      j ^= bit;
      if (i < j) {
        const idxI = offset + i;
        const idxJ = offset + j;
        const tr = real[idxI];
        real[idxI] = real[idxJ];
        real[idxJ] = tr;
        const ti = imag[i];
        imag[i] = imag[j];
        imag[j] = ti;
      }
    }

    const angleSign = inverse ? 1 : -1;
    for (let len = 2; len <= n; len <<= 1) {
      const halfLen = len >> 1;
      const angle = (angleSign * 2 * Math.PI) / len;
      const wStepRe = Math.cos(angle);
      const wStepIm = Math.sin(angle);
      for (let start = 0; start < n; start += len) {
        let wRe = 1.0;
        let wIm = 0.0;
        for (let k = 0; k < halfLen; k++) {
          const evenIdx = offset + start + k;
          const oddIdx = evenIdx + halfLen;
          const oddLocal = start + k + halfLen;
          const evenLocal = start + k;

          const oRe = real[oddIdx];
          const oIm = imag[oddLocal];
          const tRe = wRe * oRe - wIm * oIm;
          const tIm = wRe * oIm + wIm * oRe;

          real[oddIdx] = real[evenIdx] - tRe;
          imag[oddLocal] = imag[evenLocal] - tIm;
          real[evenIdx] += tRe;
          imag[evenLocal] += tIm;

          const nextWRe = wRe * wStepRe - wIm * wStepIm;
          wIm = wRe * wStepIm + wIm * wStepRe;
          wRe = nextWRe;
        }
      }
    }

    if (inverse) {
      const invN = 1.0 / n;
      for (let i = 0; i < n; i++) {
        real[offset + i] *= invN;
        imag[i] *= invN;
      }
    }
  }

  /**
   * True Frequency-Domain Spectral Equalizer using Radix-2 FFT + IFFT.
   */
  public spectralScale(offset: number, length: number, lowGain: number, highGain: number): void {
    const page = this.ensureMemoryPage();
    const safeOffset = Math.max(0, Math.min(page.length - 1, offset | 0));
    const maxAvail = page.length - safeOffset;
    const requested = Math.max(2, Math.min(maxAvail, length | 0));

    let n = 1;
    while ((n << 1) <= requested) n <<= 1;
    if (n < 2) return;

    const imag = this.ensureImagScratch(n);
    SoundAssemblyWebAssemblyController.fftInPlace(page, imag, safeOffset, n, false);

    const halfN = n >> 1;
    page[safeOffset] *= lowGain;
    page[safeOffset + halfN] *= highGain;
    for (let k = 1; k < halfN; k++) {
      const weight = lowGain + ((highGain - lowGain) * k) / halfN;
      page[safeOffset + k] *= weight;
      imag[k] *= weight;
      page[safeOffset + n - k] *= weight;
      imag[n - k] *= weight;
    }

    SoundAssemblyWebAssemblyController.fftInPlace(page, imag, safeOffset, n, true);
  }

  /**
   * Linear-memory batch gain scaling executed via compiled WASM when active.
   */
  public applyLinearGain(offset: number, length: number, gainFactor: number): void {
    const page = this.ensureMemoryPage();
    const start = Math.max(0, offset | 0);
    const count = Math.max(0, Math.min(page.length - start, length | 0));
    if (count === 0) return;

    if (this.wasmExports && this.wasmMemory && page.buffer === this.wasmMemory.buffer) {
      this.wasmExports.applyLinearGainWasm(page.byteOffset + (start << 2), count, gainFactor);
      return;
    }
    const end = start + count;
    for (let i = start; i < end; i++) {
      page[i] *= gainFactor;
    }
  }

  /**
   * Deterministic DC-offset mean subtraction pass in linear memory.
   */
  public removeDCOffset(offset: number, length: number): void {
    const page = this.ensureMemoryPage();
    const start = Math.max(0, offset | 0);
    const end = Math.min(page.length, start + Math.max(0, length | 0));
    const count = end - start;
    if (count <= 0) return;

    let mean = 0;
    for (let i = start; i < end; i++) {
      mean += page[i];
    }
    mean /= count;
    for (let i = start; i < end; i++) {
      page[i] -= mean;
    }
  }

  public getMemorySlice(offset: number, length: number): Float32Array {
    const page = this.ensureMemoryPage();
    const start = Math.max(0, Math.min(page.length, offset | 0));
    const end = Math.max(start, Math.min(page.length, start + Math.max(0, length | 0)));
    return page.subarray(start, end);
  }
}

export const soundAssemblyWebAssemblyController = new SoundAssemblyWebAssemblyController();
export default soundAssemblyWebAssemblyController;
