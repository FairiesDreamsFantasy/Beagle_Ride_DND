/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { WebAssemblyConfig, DEFAULT_WEBASSEMBLY_CONFIG } from "./General/index";

/**
 * WebAssembly Virtual Machine & Linear Memory Controller.
 * Formulates deterministic page-aligned linear memory views and fast byte copies.
 */
export class WebAssemblyController {
  private config: WebAssemblyConfig = { ...DEFAULT_WEBASSEMBLY_CONFIG };
  private memoryPageSize: number = 65536; // 64KiB WASM Page Standard
  private linearMemory: WebAssembly.Memory | null = null;

  public getStatus() {
    return {
      module: "WebAssembly",
      active: true,
      config: this.config,
      pageSize: this.memoryPageSize,
      hasNativeWasm: typeof WebAssembly !== "undefined"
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
