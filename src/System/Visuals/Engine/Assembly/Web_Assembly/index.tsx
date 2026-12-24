/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { WebAssemblyConfig, DEFAULT_WEBASSEMBLY_CONFIG } from "./General/index";
import { PlayAreaRegistry } from "../../../../Registry/Play_Area/index";
import {
  WasmBinaryBuilder,
  WasmOp,
  WasmValType,
  encodeF32,
  encodeSleb128,
} from "../../../../Engine/Assembly/Web_Assembly/index";

interface VisualsRasterWasmExports {
  fillSpanABGR32: (byteOffset: number, pixelCount: number, color32: number) => void;
  applyRowFogABGR32: (
    byteOffset: number,
    pixelCount: number,
    fogVis256: number,
    fogRWeighted: number,
    fogGWeighted: number,
    fogBWeighted: number
  ) => void;
  scaleBrightnessABGR32: (byteOffset: number, pixelCount: number, factorQ8: number) => void;
  rasterFoyerFloorRow: (
    byteOffset: number,
    pixelCount: number,
    rx: number,
    ry: number,
    stepX: number,
    stepY: number,
    invTile: number,
    tileSize: number,
    colBlue: number,
    colBlueBevel: number,
    colGreen: number,
    colGreenBevel: number
  ) => void;
  rasterFoyerCeilRow: (
    byteOffset: number,
    pixelCount: number,
    rx: number,
    ry: number,
    stepX: number,
    stepY: number,
    invTile: number,
    colLight: number,
    colAlt: number
  ) => void;
}

const WASM_PAGE_BYTES = 65536;
const DEFAULT_FRAMEBUFFER_PAGES = 9; // 589,824 bytes (>= 129,600 pixels * 4 bytes)

/**
 * Compiled Native WebAssembly Linear-Memory Visual Rasterizer Engine.
 * Executes real compiled `.wasm` binary instructions over shared zero-copy WebAssembly.Memory
 * for 32-bit ABGR span fills, Mode-7 Foyer scanlines, brightness scaling, and depth-fog blending.
 */
export class VisualsAssemblyWebAssemblyController {
  private config: WebAssemblyConfig = { ...DEFAULT_WEBASSEMBLY_CONFIG };
  private width: number = PlayAreaRegistry.dimensions.renderWidth;
  private height: number = PlayAreaRegistry.dimensions.renderHeight;
  private wasmMemory: WebAssembly.Memory | null = null;
  private wasmExports: VisualsRasterWasmExports | null = null;
  private wasmByteLength: number = 0;
  private frameBuffer: Uint32Array | null = null;

  private ensureWasmKernel(minBytes: number = DEFAULT_FRAMEBUFFER_PAGES * WASM_PAGE_BYTES): VisualsRasterWasmExports | null {
    const requiredPages = Math.max(DEFAULT_FRAMEBUFFER_PAGES, Math.ceil(minBytes / WASM_PAGE_BYTES));
    if (this.wasmExports && this.wasmMemory && this.wasmMemory.buffer.byteLength >= requiredPages * WASM_PAGE_BYTES) {
      return this.wasmExports;
    }
    if (typeof WebAssembly === "undefined") return null;

    try {
      if (!this.wasmMemory) {
        this.wasmMemory = new WebAssembly.Memory({ initial: requiredPages, maximum: Math.max(requiredPages, 16) });
      } else if (this.wasmMemory.buffer.byteLength < requiredPages * WASM_PAGE_BYTES) {
        const delta = requiredPages - (this.wasmMemory.buffer.byteLength / WASM_PAGE_BYTES);
        if (delta > 0) this.wasmMemory.grow(delta);
        this.frameBuffer = null;
      }

      if (this.wasmExports) return this.wasmExports;

      const builder = new WasmBinaryBuilder();
      builder.useImportedMemory("env", "mem", requiredPages, Math.max(requiredPages, 16));

      // 0: fillSpanABGR32(byteOffset: i32, pixelCount: i32, color32: i32)
      // locals: 3 = ptr (i32), 4 = end (i32)
      builder.addFunction({
        name: "fillSpanABGR32",
        params: [WasmValType.I32, WasmValType.I32, WasmValType.I32],
        results: [],
        locals: [{ count: 2, type: WasmValType.I32 }],
        body: [
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(0),
          WasmOp.I32_LE_S,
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
            WasmOp.LOCAL_GET, 2,
            WasmOp.I32_STORE, 0x02, 0x00,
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

      // 1: applyRowFogABGR32(byteOffset, pixelCount, fogVis256, fogRW, fogGW, fogBW)
      // locals: 6 = ptr, 7 = end, 8 = px, 9 = r, 10 = g, 11 = b
      builder.addFunction({
        name: "applyRowFogABGR32",
        params: [
          WasmValType.I32, WasmValType.I32, WasmValType.I32,
          WasmValType.I32, WasmValType.I32, WasmValType.I32,
        ],
        results: [],
        locals: [{ count: 6, type: WasmValType.I32 }],
        body: [
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(0),
          WasmOp.I32_LE_S, // i32.le_s
          WasmOp.IF, 0x40,
            WasmOp.RETURN,
          WasmOp.END,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_SET, 6,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(2),
          WasmOp.I32_SHL,
          WasmOp.I32_ADD,
          WasmOp.LOCAL_SET, 7,
          WasmOp.LOOP, 0x40,
            // px = i32.load(ptr)
            WasmOp.LOCAL_GET, 6,
            WasmOp.I32_LOAD, 0x02, 0x00,
            WasmOp.LOCAL_SET, 8,
            // r = (((px & 255) * fogVis256 + fogRW) >> 8) & 255
            WasmOp.LOCAL_GET, 8,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_AND,
            WasmOp.LOCAL_GET, 2,
            WasmOp.I32_MUL,
            WasmOp.LOCAL_GET, 3,
            WasmOp.I32_ADD,
            WasmOp.I32_CONST, ...encodeSleb128(8),
            WasmOp.I32_SHR_U,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_AND,
            WasmOp.LOCAL_SET, 9,
            // g = ((((px >> 8) & 255) * fogVis256 + fogGW) >> 8) & 255
            WasmOp.LOCAL_GET, 8,
            WasmOp.I32_CONST, ...encodeSleb128(8),
            WasmOp.I32_SHR_U,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_AND,
            WasmOp.LOCAL_GET, 2,
            WasmOp.I32_MUL,
            WasmOp.LOCAL_GET, 4,
            WasmOp.I32_ADD,
            WasmOp.I32_CONST, ...encodeSleb128(8),
            WasmOp.I32_SHR_U,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_AND,
            WasmOp.LOCAL_SET, 10,
            // b = ((((px >> 16) & 255) * fogVis256 + fogBW) >> 8) & 255
            WasmOp.LOCAL_GET, 8,
            WasmOp.I32_CONST, ...encodeSleb128(16),
            WasmOp.I32_SHR_U,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_AND,
            WasmOp.LOCAL_GET, 2,
            WasmOp.I32_MUL,
            WasmOp.LOCAL_GET, 5,
            WasmOp.I32_ADD,
            WasmOp.I32_CONST, ...encodeSleb128(8),
            WasmOp.I32_SHR_U,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_AND,
            WasmOp.LOCAL_SET, 11,
            // store 0xFF000000 | (b << 16) | (g << 8) | r
            WasmOp.LOCAL_GET, 6,
            WasmOp.I32_CONST, ...encodeSleb128(-16777216), // 0xFF000000
            WasmOp.LOCAL_GET, 11,
            WasmOp.I32_CONST, ...encodeSleb128(16),
            WasmOp.I32_SHL,
            WasmOp.I32_OR,
            WasmOp.LOCAL_GET, 10,
            WasmOp.I32_CONST, ...encodeSleb128(8),
            WasmOp.I32_SHL,
            WasmOp.I32_OR,
            WasmOp.LOCAL_GET, 9,
            WasmOp.I32_OR,
            WasmOp.I32_STORE, 0x02, 0x00,
            // ptr += 4
            WasmOp.LOCAL_GET, 6,
            WasmOp.I32_CONST, ...encodeSleb128(4),
            WasmOp.I32_ADD,
            WasmOp.LOCAL_TEE, 6,
            WasmOp.LOCAL_GET, 7,
            WasmOp.I32_LT_U,
            WasmOp.BR_IF, 0,
          WasmOp.END,
        ],
      });

      // 2: scaleBrightnessABGR32(byteOffset: i32, pixelCount: i32, factorQ8: i32)
      // locals: 3=ptr, 4=end, 5=px, 6=r, 7=g, 8=b
      builder.addFunction({
        name: "scaleBrightnessABGR32",
        params: [WasmValType.I32, WasmValType.I32, WasmValType.I32],
        results: [],
        locals: [{ count: 6, type: WasmValType.I32 }],
        body: [
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(0),
          WasmOp.I32_LE_S,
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
            WasmOp.I32_LOAD, 0x02, 0x00,
            WasmOp.LOCAL_SET, 5,
            // r
            WasmOp.LOCAL_GET, 5,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_AND,
            WasmOp.LOCAL_GET, 2,
            WasmOp.I32_MUL,
            WasmOp.I32_CONST, ...encodeSleb128(8),
            WasmOp.I32_SHR_U,
            WasmOp.LOCAL_TEE, 6,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_GT_S,
            WasmOp.IF, 0x40,
              WasmOp.I32_CONST, ...encodeSleb128(255),
              WasmOp.LOCAL_SET, 6,
            WasmOp.END,
            // g
            WasmOp.LOCAL_GET, 5,
            WasmOp.I32_CONST, ...encodeSleb128(8),
            WasmOp.I32_SHR_U,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_AND,
            WasmOp.LOCAL_GET, 2,
            WasmOp.I32_MUL,
            WasmOp.I32_CONST, ...encodeSleb128(8),
            WasmOp.I32_SHR_U,
            WasmOp.LOCAL_TEE, 7,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_GT_S,
            WasmOp.IF, 0x40,
              WasmOp.I32_CONST, ...encodeSleb128(255),
              WasmOp.LOCAL_SET, 7,
            WasmOp.END,
            // b
            WasmOp.LOCAL_GET, 5,
            WasmOp.I32_CONST, ...encodeSleb128(16),
            WasmOp.I32_SHR_U,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_AND,
            WasmOp.LOCAL_GET, 2,
            WasmOp.I32_MUL,
            WasmOp.I32_CONST, ...encodeSleb128(8),
            WasmOp.I32_SHR_U,
            WasmOp.LOCAL_TEE, 8,
            WasmOp.I32_CONST, ...encodeSleb128(255),
            WasmOp.I32_GT_S,
            WasmOp.IF, 0x40,
              WasmOp.I32_CONST, ...encodeSleb128(255),
              WasmOp.LOCAL_SET, 8,
            WasmOp.END,
            // write back preserving alpha
            WasmOp.LOCAL_GET, 3,
            WasmOp.LOCAL_GET, 5,
            WasmOp.I32_CONST, ...encodeSleb128(-16777216),
            WasmOp.I32_AND,
            WasmOp.LOCAL_GET, 8,
            WasmOp.I32_CONST, ...encodeSleb128(16),
            WasmOp.I32_SHL,
            WasmOp.I32_OR,
            WasmOp.LOCAL_GET, 7,
            WasmOp.I32_CONST, ...encodeSleb128(8),
            WasmOp.I32_SHL,
            WasmOp.I32_OR,
            WasmOp.LOCAL_GET, 6,
            WasmOp.I32_OR,
            WasmOp.I32_STORE, 0x02, 0x00,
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

      // 3: rasterFoyerFloorRow(byteOffset, count, rx, ry, stepX, stepY, invTile, tileSize, colBlue, colBlueBevel, colGreen, colGreenBevel)
      // params: 0:ptr0(i32), 1:count(i32), 2:rx(f32), 3:ry(f32), 4:stepX(f32), 5:stepY(f32),
      //         6:invTile(f32), 7:tileSize(f32), 8:colBlue(i32), 9:colBlueBevel(i32), 10:colGreen(i32), 11:colGreenBevel(i32)
      // locals: 12:ptr(i32), 13:end(i32), 14:tx(i32), 15:ty(i32), 16:isSeam(i32), 17:color(i32)
      builder.addFunction({
        name: "rasterFoyerFloorRow",
        params: [
          WasmValType.I32, WasmValType.I32,
          WasmValType.F32, WasmValType.F32, WasmValType.F32, WasmValType.F32,
          WasmValType.F32, WasmValType.F32,
          WasmValType.I32, WasmValType.I32, WasmValType.I32, WasmValType.I32,
        ],
        results: [],
        locals: [{ count: 6, type: WasmValType.I32 }],
        body: [
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(0),
          WasmOp.I32_LE_S,
          WasmOp.IF, 0x40,
            WasmOp.RETURN,
          WasmOp.END,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_SET, 12,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(2),
          WasmOp.I32_SHL,
          WasmOp.I32_ADD,
          WasmOp.LOCAL_SET, 13,
          WasmOp.LOOP, 0x40,
            // tx = i32.trunc_f32_s(rx * invTile)
            WasmOp.LOCAL_GET, 2,
            WasmOp.LOCAL_GET, 6,
            WasmOp.F32_MUL,
            WasmOp.I32_TRUNC_F32_S,
            WasmOp.LOCAL_SET, 14,
            // ty = i32.trunc_f32_s(ry * invTile)
            WasmOp.LOCAL_GET, 3,
            WasmOp.LOCAL_GET, 6,
            WasmOp.F32_MUL,
            WasmOp.I32_TRUNC_F32_S,
            WasmOp.LOCAL_SET, 15,
            // isSeam = (rx - tx * tileSize < 1.2) | (ry - ty * tileSize < 1.2)
            WasmOp.LOCAL_GET, 2,
            WasmOp.LOCAL_GET, 14,
            WasmOp.F32_CONVERT_I32_S,
            WasmOp.LOCAL_GET, 7,
            WasmOp.F32_MUL,
            WasmOp.F32_SUB,
            WasmOp.F32_CONST, ...encodeF32(1.2),
            WasmOp.F32_LT,
            WasmOp.LOCAL_GET, 3,
            WasmOp.LOCAL_GET, 15,
            WasmOp.F32_CONVERT_I32_S,
            WasmOp.LOCAL_GET, 7,
            WasmOp.F32_MUL,
            WasmOp.F32_SUB,
            WasmOp.F32_CONST, ...encodeF32(1.2),
            WasmOp.F32_LT,
            WasmOp.I32_OR,
            WasmOp.LOCAL_SET, 16,
            // if (((tx + ty) & 1) == 0) blue else green
            WasmOp.LOCAL_GET, 14,
            WasmOp.LOCAL_GET, 15,
            WasmOp.I32_ADD,
            WasmOp.I32_CONST, ...encodeSleb128(1),
            WasmOp.I32_AND,
            WasmOp.I32_EQZ,
            WasmOp.IF, WasmValType.I32,
              WasmOp.LOCAL_GET, 16,
              WasmOp.IF, WasmValType.I32,
                WasmOp.LOCAL_GET, 9,
              WasmOp.ELSE,
                WasmOp.LOCAL_GET, 8,
              WasmOp.END,
            WasmOp.ELSE,
              WasmOp.LOCAL_GET, 16,
              WasmOp.IF, WasmValType.I32,
                WasmOp.LOCAL_GET, 11,
              WasmOp.ELSE,
                WasmOp.LOCAL_GET, 10,
              WasmOp.END,
            WasmOp.END,
            WasmOp.LOCAL_SET, 17,
            // store pixel
            WasmOp.LOCAL_GET, 12,
            WasmOp.LOCAL_GET, 17,
            WasmOp.I32_STORE, 0x02, 0x00,
            // rx += stepX; ry += stepY
            WasmOp.LOCAL_GET, 2, WasmOp.LOCAL_GET, 4, WasmOp.F32_ADD, WasmOp.LOCAL_SET, 2,
            WasmOp.LOCAL_GET, 3, WasmOp.LOCAL_GET, 5, WasmOp.F32_ADD, WasmOp.LOCAL_SET, 3,
            // ptr += 4
            WasmOp.LOCAL_GET, 12,
            WasmOp.I32_CONST, ...encodeSleb128(4),
            WasmOp.I32_ADD,
            WasmOp.LOCAL_TEE, 12,
            WasmOp.LOCAL_GET, 13,
            WasmOp.I32_LT_U,
            WasmOp.BR_IF, 0,
          WasmOp.END,
        ],
      });

      // 4: rasterFoyerCeilRow(byteOffset, count, rx, ry, stepX, stepY, invTile, colLight, colAlt)
      // params: 0:ptr0, 1:count, 2:rx, 3:ry, 4:stepX, 5:stepY, 6:invTile, 7:colLight, 8:colAlt
      // locals: 9:ptr, 10:end
      builder.addFunction({
        name: "rasterFoyerCeilRow",
        params: [
          WasmValType.I32, WasmValType.I32,
          WasmValType.F32, WasmValType.F32, WasmValType.F32, WasmValType.F32,
          WasmValType.F32,
          WasmValType.I32, WasmValType.I32,
        ],
        results: [],
        locals: [{ count: 2, type: WasmValType.I32 }],
        body: [
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(0),
          0x4c,
          WasmOp.IF, 0x40,
            WasmOp.RETURN,
          WasmOp.END,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_SET, 9,
          WasmOp.LOCAL_GET, 0,
          WasmOp.LOCAL_GET, 1,
          WasmOp.I32_CONST, ...encodeSleb128(2),
          WasmOp.I32_SHL,
          WasmOp.I32_ADD,
          WasmOp.LOCAL_SET, 10,
          WasmOp.LOOP, 0x40,
            WasmOp.LOCAL_GET, 9,
            WasmOp.LOCAL_GET, 2,
            WasmOp.LOCAL_GET, 6,
            WasmOp.F32_MUL,
            WasmOp.I32_TRUNC_F32_S,
            WasmOp.LOCAL_GET, 3,
            WasmOp.LOCAL_GET, 6,
            WasmOp.F32_MUL,
            WasmOp.I32_TRUNC_F32_S,
            WasmOp.I32_ADD,
            WasmOp.I32_CONST, ...encodeSleb128(1),
            WasmOp.I32_AND,
            WasmOp.I32_EQZ,
            WasmOp.IF, WasmValType.I32,
              WasmOp.LOCAL_GET, 7,
            WasmOp.ELSE,
              WasmOp.LOCAL_GET, 8,
            WasmOp.END,
            WasmOp.I32_STORE, 0x02, 0x00,
            WasmOp.LOCAL_GET, 2, WasmOp.LOCAL_GET, 4, WasmOp.F32_ADD, WasmOp.LOCAL_SET, 2,
            WasmOp.LOCAL_GET, 3, WasmOp.LOCAL_GET, 5, WasmOp.F32_ADD, WasmOp.LOCAL_SET, 3,
            WasmOp.LOCAL_GET, 9,
            WasmOp.I32_CONST, ...encodeSleb128(4),
            WasmOp.I32_ADD,
            WasmOp.LOCAL_TEE, 9,
            WasmOp.LOCAL_GET, 10,
            WasmOp.I32_LT_U,
            WasmOp.BR_IF, 0,
          WasmOp.END,
        ],
      });

      const wasmBytes = builder.build();
      if (!WebAssembly.validate(wasmBytes)) return null;
      this.wasmByteLength = wasmBytes.byteLength;
      const mod = new WebAssembly.Module(wasmBytes);
      const instance = new WebAssembly.Instance(mod, { env: { mem: this.wasmMemory } });
      this.wasmExports = instance.exports as unknown as VisualsRasterWasmExports;
      return this.wasmExports;
    } catch {
      return null;
    }
  }

  /**
   * Acquires the shared zero-copy WebAssembly.Memory ArrayBuffer so ImageData and Uint32Array
   * framebuffers execute native WASM raster kernels directly in place without copies.
   */
  public acquireSharedLinearBuffer(minBytes: number): ArrayBuffer | null {
    const exports = this.ensureWasmKernel(minBytes);
    if (!exports || !this.wasmMemory) return null;
    return this.wasmMemory.buffer;
  }

  public isBackedByWasmMemory(buffer: ArrayBufferLike): boolean {
    return this.wasmMemory !== null && this.wasmMemory.buffer === buffer;
  }

  private ensureFrameBuffer(): Uint32Array {
    const pixelCount = this.width * this.height;
    const exports = this.ensureWasmKernel(pixelCount * 4);
    if (exports && this.wasmMemory) {
      if (!this.frameBuffer || this.frameBuffer.buffer !== this.wasmMemory.buffer || this.frameBuffer.length !== pixelCount) {
        this.frameBuffer = new Uint32Array(this.wasmMemory.buffer, 0, pixelCount);
      }
      return this.frameBuffer;
    }
    if (!this.frameBuffer || this.frameBuffer.length !== pixelCount) {
      this.frameBuffer = new Uint32Array(pixelCount);
    }
    return this.frameBuffer;
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width | 0);
    const h = Math.max(1, height | 0);
    if (w !== this.width || h !== this.height) {
      this.width = w;
      this.height = h;
      this.frameBuffer = null;
    }
  }

  public getStatus() {
    const exports = this.ensureWasmKernel();
    return {
      module: "VisualsAssemblyWebAssembly",
      active: true,
      config: this.config,
      resolution: { width: this.width, height: this.height },
      compiledWasmActive: exports !== null,
      compiledBinaryBytes: this.wasmByteLength,
      frameBufferBytes: this.wasmMemory ? this.wasmMemory.buffer.byteLength : (this.frameBuffer ? this.frameBuffer.byteLength : 0),
    };
  }

  /**
   * Executes compiled WebAssembly ABGR32 fixed-point depth-fog shading across a framebuffer row.
   * Zero-copy when data32 is backed by shared WebAssembly.Memory.
   */
  public applyRowFog(
    data32: Uint32Array,
    rowPixelOffset: number,
    pixelCount: number,
    fogVis256: number,
    fogRWeighted: number,
    fogGWeighted: number,
    fogBWeighted: number
  ): boolean {
    const exports = this.wasmExports;
    if (!exports || !this.wasmMemory || pixelCount <= 0) return false;
    if (data32.buffer === this.wasmMemory.buffer) {
      const byteOffset = data32.byteOffset + (rowPixelOffset << 2);
      exports.applyRowFogABGR32(byteOffset, pixelCount, fogVis256, fogRWeighted, fogGWeighted, fogBWeighted);
      return true;
    }
    return false;
  }

  /**
   * Executes compiled WebAssembly 32-bit span fill directly inside shared WebAssembly.Memory.
   */
  public fillRowSpan(data32: Uint32Array, rowPixelOffset: number, pixelCount: number, color32: number): boolean {
    const exports = this.wasmExports;
    if (!exports || !this.wasmMemory || pixelCount <= 0) return false;
    if (data32.buffer === this.wasmMemory.buffer) {
      const byteOffset = data32.byteOffset + (rowPixelOffset << 2);
      exports.fillSpanABGR32(byteOffset, pixelCount, color32 | 0);
      return true;
    }
    return false;
  }

  /**
   * Executes compiled WebAssembly Mode-7 Foyer Floor scanline rasterization directly in shared memory.
   */
  public rasterFoyerFloorRowWasm(
    data32: Uint32Array,
    rowPixelOffset: number,
    pixelCount: number,
    rx: number,
    ry: number,
    stepX: number,
    stepY: number,
    invTile: number,
    tileSize: number,
    colBlue: number,
    colBlueBevel: number,
    colGreen: number,
    colGreenBevel: number
  ): boolean {
    const exports = this.wasmExports;
    if (!exports || !this.wasmMemory || pixelCount <= 0) return false;
    if (data32.buffer === this.wasmMemory.buffer) {
      const byteOffset = data32.byteOffset + (rowPixelOffset << 2);
      exports.rasterFoyerFloorRow(
        byteOffset,
        pixelCount,
        rx,
        ry,
        stepX,
        stepY,
        invTile,
        tileSize,
        colBlue | 0,
        colBlueBevel | 0,
        colGreen | 0,
        colGreenBevel | 0
      );
      return true;
    }
    return false;
  }

  /**
   * Executes compiled WebAssembly Mode-7 Foyer Ceiling scanline rasterization directly in shared memory.
   */
  public rasterFoyerCeilRowWasm(
    data32: Uint32Array,
    rowPixelOffset: number,
    pixelCount: number,
    rx: number,
    ry: number,
    stepX: number,
    stepY: number,
    invTile: number,
    colLight: number,
    colAlt: number
  ): boolean {
    const exports = this.wasmExports;
    if (!exports || !this.wasmMemory || pixelCount <= 0) return false;
    if (data32.buffer === this.wasmMemory.buffer) {
      const byteOffset = data32.byteOffset + (rowPixelOffset << 2);
      exports.rasterFoyerCeilRow(
        byteOffset,
        pixelCount,
        rx,
        ry,
        stepX,
        stepY,
        invTile,
        colLight | 0,
        colAlt | 0
      );
      return true;
    }
    return false;
  }

  /**
   * Linear-memory batch brightness scaling over 32-bit packed ABGR pixels via compiled WASM.
   */
  public scaleBrightness(factor: number): void {
    const buf = this.ensureFrameBuffer();
    const exports = this.wasmExports;
    if (exports && this.wasmMemory && buf.buffer === this.wasmMemory.buffer) {
      const factorQ8 = Math.max(0, Math.round(factor * 256));
      exports.scaleBrightnessABGR32(buf.byteOffset, buf.length, factorQ8);
      return;
    }
    const len = buf.length;
    for (let i = 0; i < len; i++) {
      const p = buf[i];
      const r = Math.max(0, Math.min(255, ((p & 0xFF) * factor) | 0));
      const g = Math.max(0, Math.min(255, (((p >> 8) & 0xFF) * factor) | 0));
      const b = Math.max(0, Math.min(255, (((p >> 16) & 0xFF) * factor) | 0));
      buf[i] = (p & 0xFF000000) | (b << 16) | (g << 8) | r;
    }
  }

  /**
   * Deterministic 32-bit memset fill across the linear framebuffer via compiled WASM.
   */
  public clearScreen(color32: number = 0xFF000000): void {
    const buf = this.ensureFrameBuffer();
    if (!this.fillRowSpan(buf, 0, buf.length, color32)) {
      buf.fill(color32 >>> 0);
    }
  }

  /**
   * Linear memory blit from source buffer to target viewport.
   */
  public blit(src: Uint32Array, srcOffset: number, destOffset: number, count: number): void {
    const buf = this.ensureFrameBuffer();
    const safeSrcStart = Math.max(0, srcOffset | 0);
    const safeDestStart = Math.max(0, destOffset | 0);
    const maxCount = Math.min(count | 0, src.length - safeSrcStart, buf.length - safeDestStart);
    if (maxCount <= 0) return;
    buf.set(src.subarray(safeSrcStart, safeSrcStart + maxCount), safeDestStart);
  }

  public getBuffer(): Uint32Array {
    return this.ensureFrameBuffer();
  }
}

export const visualsAssemblyWebAssemblyController = new VisualsAssemblyWebAssemblyController();
export default visualsAssemblyWebAssemblyController;
