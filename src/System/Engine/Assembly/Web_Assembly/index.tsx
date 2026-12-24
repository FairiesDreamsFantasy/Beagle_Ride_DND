/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { WebAssemblyConfig, DEFAULT_WEBASSEMBLY_CONFIG } from "./General/index";

/**
 * WebAssembly 1.0 MVP Value Types & Standard Opcodes.
 */
export const WasmValType = {
  I32: 0x7f,
  F32: 0x7d,
  F64: 0x7c,
} as const;

export const WasmOp = {
  BLOCK: 0x02,
  LOOP: 0x03,
  IF: 0x04,
  ELSE: 0x05,
  END: 0x0b,
  BR: 0x0c,
  BR_IF: 0x0d,
  RETURN: 0x0f,
  LOCAL_GET: 0x20,
  LOCAL_SET: 0x21,
  LOCAL_TEE: 0x22,
  I32_LOAD: 0x28,
  F32_LOAD: 0x2a,
  I32_STORE: 0x36,
  F32_STORE: 0x38,
  I32_CONST: 0x41,
  F32_CONST: 0x43,
  I32_EQZ: 0x45,
  I32_EQ: 0x46,
  I32_LT_S: 0x48,
  I32_LT_U: 0x49,
  I32_GT_S: 0x4a,
  I32_LE_S: 0x4c,
  I32_GE_S: 0x4e,
  I32_GE_U: 0x4f,
  F32_LT: 0x5d,
  F32_GT: 0x5e,
  F32_LE: 0x5f,
  F32_GE: 0x60,
  I32_ADD: 0x6a,
  I32_SUB: 0x6b,
  I32_MUL: 0x6c,
  I32_AND: 0x71,
  I32_OR: 0x72,
  I32_SHL: 0x74,
  I32_SHR_S: 0x75,
  I32_SHR_U: 0x76,
  F32_ABS: 0x8b,
  F32_NEG: 0x8c,
  F32_FLOOR: 0x8e,
  F32_SQRT: 0x91,
  F32_ADD: 0x92,
  F32_SUB: 0x93,
  F32_MUL: 0x94,
  F32_DIV: 0x95,
  F32_MIN: 0x96,
  F32_MAX: 0x97,
  I32_TRUNC_F32_S: 0xa8,
  F32_CONVERT_I32_S: 0xb2,
} as const;

export function encodeUleb128(value: number): number[] {
  let v = value >>> 0;
  const out: number[] = [];
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    out.push(byte);
  } while (v !== 0);
  return out;
}

export function encodeSleb128(value: number): number[] {
  let v = value | 0;
  const out: number[] = [];
  let more = true;
  while (more) {
    let byte = v & 0x7f;
    v >>= 7;
    const signBit = (byte & 0x40) !== 0;
    if ((v === 0 && !signBit) || (v === -1 && signBit)) {
      more = false;
    } else {
      byte |= 0x80;
    }
    out.push(byte);
  }
  return out;
}

const f32ScratchBuf = new ArrayBuffer(4);
const f32ScratchView = new DataView(f32ScratchBuf);
const f32ScratchU8 = new Uint8Array(f32ScratchBuf);

export function encodeF32(value: number): number[] {
  f32ScratchView.setFloat32(0, value, true);
  return [f32ScratchU8[0], f32ScratchU8[1], f32ScratchU8[2], f32ScratchU8[3]];
}

export function encodeAscii(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    bytes.push(str.charCodeAt(i) & 0x7f);
  }
  return [...encodeUleb128(bytes.length), ...bytes];
}

export interface WasmFuncSpec {
  name: string;
  params: number[];
  results: number[];
  locals: Array<{ count: number; type: number }>;
  body: number[];
}

/**
 * Spec-compliant WebAssembly 1.0 MVP binary module emitter.
 * Produces validated `.wasm` bytecode executed natively by the browser's WASM engine.
 */
export class WasmBinaryBuilder {
  private funcs: WasmFuncSpec[] = [];
  private importMemory: { module: string; name: string; minPages: number; maxPages?: number } | null = null;

  public useImportedMemory(module: string, name: string, minPages: number, maxPages?: number): this {
    this.importMemory = { module, name, minPages, maxPages };
    return this;
  }

  public addFunction(spec: WasmFuncSpec): this {
    this.funcs.push(spec);
    return this;
  }

  private static encodeSection(sectionId: number, payload: number[]): number[] {
    return [sectionId, ...encodeUleb128(payload.length), ...payload];
  }

  public build(): Uint8Array {
    // 1. Type Section (id = 1)
    const typePayload: number[] = [...encodeUleb128(this.funcs.length)];
    for (const f of this.funcs) {
      typePayload.push(0x60);
      typePayload.push(...encodeUleb128(f.params.length), ...f.params);
      typePayload.push(...encodeUleb128(f.results.length), ...f.results);
    }

    // 2. Import Section (id = 2) if memory is imported
    const importSection: number[] = [];
    if (this.importMemory) {
      const impPayload: number[] = [
        ...encodeUleb128(1),
        ...encodeAscii(this.importMemory.module),
        ...encodeAscii(this.importMemory.name),
        0x02, // kind = memory
        this.importMemory.maxPages !== undefined ? 0x01 : 0x00,
        ...encodeUleb128(this.importMemory.minPages),
        ...(this.importMemory.maxPages !== undefined ? encodeUleb128(this.importMemory.maxPages) : []),
      ];
      importSection.push(...WasmBinaryBuilder.encodeSection(2, impPayload));
    }

    // 3. Function Section (id = 3)
    const funcPayload: number[] = [...encodeUleb128(this.funcs.length)];
    for (let i = 0; i < this.funcs.length; i++) {
      funcPayload.push(...encodeUleb128(i));
    }

    // 4. Export Section (id = 7)
    const exportPayload: number[] = [...encodeUleb128(this.funcs.length)];
    for (let i = 0; i < this.funcs.length; i++) {
      exportPayload.push(...encodeAscii(this.funcs[i].name), 0x00, ...encodeUleb128(i));
    }

    // 5. Code Section (id = 10)
    const codePayload: number[] = [...encodeUleb128(this.funcs.length)];
    for (const f of this.funcs) {
      const localDecls: number[] = [...encodeUleb128(f.locals.length)];
      for (const loc of f.locals) {
        localDecls.push(...encodeUleb128(loc.count), loc.type);
      }
      const fnBytes = [...localDecls, ...f.body, WasmOp.END];
      codePayload.push(...encodeUleb128(fnBytes.length), ...fnBytes);
    }

    const bytes = [
      0x00, 0x61, 0x73, 0x6d, // \0asm
      0x01, 0x00, 0x00, 0x00, // version 1
      ...WasmBinaryBuilder.encodeSection(1, typePayload),
      ...importSection,
      ...WasmBinaryBuilder.encodeSection(3, funcPayload),
      ...WasmBinaryBuilder.encodeSection(7, exportPayload),
      ...WasmBinaryBuilder.encodeSection(10, codePayload),
    ];

    return new Uint8Array(bytes);
  }
}

export interface CoreMathWasmExports {
  projectScaleF32: (focal: number, depth: number) => number;
  dampingStepF32: (current: number, target: number, alpha: number) => number;
  spatialBucketI32: (coord: number, invBucket: number) => number;
  dot3F32: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => number;
  trapezoidalPosF32: (pos: number, vel: number, nextVel: number, dtScale: number) => number;
}

/**
 * WebAssembly Virtual Machine, Binary Kernel Compiler & Linear Memory Controller.
 * Compiles verified native WebAssembly 1.0 MVP binary kernels for real-time math execution.
 */
export class WebAssemblyController {
  private config: WebAssemblyConfig = { ...DEFAULT_WEBASSEMBLY_CONFIG };
  private memoryPageSize: number = 65536; // 64KiB WASM Page Standard
  private linearMemory: WebAssembly.Memory | null = null;
  private coreMathExports: CoreMathWasmExports | null = null;
  private coreBinaryBytes: Uint8Array | null = null;

  private ensureCoreKernel(): CoreMathWasmExports | null {
    if (this.coreMathExports) return this.coreMathExports;
    if (typeof WebAssembly === "undefined") return null;

    try {
      const builder = new WasmBinaryBuilder();
      // 0: projectScaleF32(focal: f32, depth: f32) -> f32
      // if (depth <= 0.1) return 0.0; else return focal / depth
      builder.addFunction({
        name: "projectScaleF32",
        params: [WasmValType.F32, WasmValType.F32],
        results: [WasmValType.F32],
        locals: [],
        body: [
          WasmOp.LOCAL_GET, 1,
          WasmOp.F32_CONST, ...encodeF32(0.1),
          WasmOp.F32_LE,
          WasmOp.IF, WasmValType.F32,
          WasmOp.F32_CONST, ...encodeF32(0.0),
          WasmOp.ELSE,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_GET, 1,
          WasmOp.F32_DIV,
          WasmOp.END,
        ],
      });

      // 1: dampingStepF32(current: f32, target: f32, alpha: f32) -> f32
      // return current + (target - current) * alpha
      builder.addFunction({
        name: "dampingStepF32",
        params: [WasmValType.F32, WasmValType.F32, WasmValType.F32],
        results: [WasmValType.F32],
        locals: [],
        body: [
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_GET, 1,
          WasmOp.LOCAL_GET, 0,
          WasmOp.F32_SUB,
          WasmOp.LOCAL_GET, 2,
          WasmOp.F32_MUL,
          WasmOp.F32_ADD,
        ],
      });

      // 2: spatialBucketI32(coord: f32, invBucket: f32) -> i32
      // return i32.trunc_f32_s(floor(coord * invBucket))
      builder.addFunction({
        name: "spatialBucketI32",
        params: [WasmValType.F32, WasmValType.F32],
        results: [WasmValType.I32],
        locals: [],
        body: [
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_GET, 1,
          WasmOp.F32_MUL,
          WasmOp.F32_FLOOR,
          WasmOp.I32_TRUNC_F32_S,
        ],
      });

      // 3: dot3F32(ax, ay, az, bx, by, bz) -> f32
      builder.addFunction({
        name: "dot3F32",
        params: [
          WasmValType.F32, WasmValType.F32, WasmValType.F32,
          WasmValType.F32, WasmValType.F32, WasmValType.F32,
        ],
        results: [WasmValType.F32],
        locals: [],
        body: [
          WasmOp.LOCAL_GET, 0, WasmOp.LOCAL_GET, 3, WasmOp.F32_MUL,
          WasmOp.LOCAL_GET, 1, WasmOp.LOCAL_GET, 4, WasmOp.F32_MUL,
          WasmOp.F32_ADD,
          WasmOp.LOCAL_GET, 2, WasmOp.LOCAL_GET, 5, WasmOp.F32_MUL,
          WasmOp.F32_ADD,
        ],
      });

      // 4: trapezoidalPosF32(pos, vel, nextVel, dtScale) -> f32
      // return pos + (vel + nextVel) * 0.5 * dtScale
      builder.addFunction({
        name: "trapezoidalPosF32",
        params: [WasmValType.F32, WasmValType.F32, WasmValType.F32, WasmValType.F32],
        results: [WasmValType.F32],
        locals: [],
        body: [
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_GET, 1,
          WasmOp.LOCAL_GET, 2,
          WasmOp.F32_ADD,
          WasmOp.F32_CONST, ...encodeF32(0.5),
          WasmOp.F32_MUL,
          WasmOp.LOCAL_GET, 3,
          WasmOp.F32_MUL,
          WasmOp.F32_ADD,
        ],
      });

      const wasmBytes = builder.build();
      if (!WebAssembly.validate(wasmBytes)) {
        return null;
      }
      this.coreBinaryBytes = wasmBytes;
      const mod = new WebAssembly.Module(wasmBytes);
      const instance = new WebAssembly.Instance(mod);
      this.coreMathExports = instance.exports as unknown as CoreMathWasmExports;
      return this.coreMathExports;
    } catch {
      return null;
    }
  }

  public getCoreMathExports(): CoreMathWasmExports | null {
    return this.ensureCoreKernel();
  }

  public getStatus() {
    const core = this.ensureCoreKernel();
    return {
      module: "WebAssembly",
      active: true,
      config: this.config,
      pageSize: this.memoryPageSize,
      hasNativeWasm: typeof WebAssembly !== "undefined",
      compiledKernelActive: core !== null,
      compiledBinaryBytes: this.coreBinaryBytes ? this.coreBinaryBytes.byteLength : 0,
    };
  }

  /**
   * Initializes or expands linear memory pages.
   */
  public allocateLinearMemory(initialPages: number = 1, maximumPages: number = 16): WebAssembly.Memory | null {
    if (typeof WebAssembly === "undefined") return null;
    try {
      this.linearMemory = new WebAssembly.Memory({ initial: initialPages, maximum: maximumPages });
      return this.linearMemory;
    } catch {
      return null;
    }
  }

  public validateWasmHeader(bytes: Uint8Array): boolean {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x00 &&
      bytes[1] === 0x61 &&
      bytes[2] === 0x73 &&
      bytes[3] === 0x6d &&
      bytes[4] === 0x01 &&
      bytes[5] === 0x00 &&
      bytes[6] === 0x00 &&
      bytes[7] === 0x00
    );
  }

  /**
   * Fast bounds-safe byte copy between typed arrays.
   */
  public memoryCopy(dest: Uint8Array, destOffset: number, src: Uint8Array, srcOffset: number, length: number): void {
    const safeSrcOff = Math.max(0, srcOffset | 0);
    const safeDestOff = Math.max(0, destOffset | 0);
    const safeLen = Math.max(0, Math.min(length | 0, src.length - safeSrcOff, dest.length - safeDestOff));
    if (safeLen <= 0) return;
    dest.set(src.subarray(safeSrcOff, safeSrcOff + safeLen), safeDestOff);
  }

  public getLinearViewU8(): Uint8Array | null {
    return this.linearMemory ? new Uint8Array(this.linearMemory.buffer) : null;
  }

  public getLinearViewF32(): Float32Array | null {
    return this.linearMemory ? new Float32Array(this.linearMemory.buffer) : null;
  }
}

export const webAssemblyController = new WebAssemblyController();
export default webAssemblyController;
