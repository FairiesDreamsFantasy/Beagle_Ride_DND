/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { CConfig, DEFAULT_C_CONFIG } from "./General/index";

/**
 * C Virtualization Controller.
 * Provides deterministic C-style raw memory buffers, linear arena allocators, pointer operations, and bit manipulation.
 */
export class CController {
  private config: CConfig = { ...DEFAULT_C_CONFIG };
  private arenaBuffer: Uint8Array | null = null;
  private arenaOffset: number = 0;

  private ensureArena(): Uint8Array {
    if (!this.arenaBuffer) {
      this.arenaBuffer = new Uint8Array(64 * 1024); // Lazy 64 KB linear arena
    }
    return this.arenaBuffer;
  }

  public getStatus() {
    return { 
      module: "C", 
      active: true, 
      config: this.config,
      arenaCapacityBytes: this.arenaBuffer ? this.arenaBuffer.length : 0,
      arenaUsedBytes: this.arenaOffset
    };
  }

  /**
   * Linear Arena Allocation: O(1) allocation with zero GC garbage once warmed.
   */
  public arenaAlloc(byteLength: number): Uint8Array {
    const arena = this.ensureArena();
    const safeBytes = Math.max(0, Math.min(arena.length, byteLength | 0));
    const alignedSize = (safeBytes + 3) & ~3; // 4-byte alignment
    if (this.arenaOffset + alignedSize > arena.length) {
      this.arenaOffset = 0; // Deterministic cyclic reset
    }
    const view = arena.subarray(this.arenaOffset, this.arenaOffset + safeBytes);
    this.arenaOffset += alignedSize;
    return view;
  }

  public arenaReset(): void {
    this.arenaOffset = 0;
  }

  /**
   * Standard memory allocation.
   */
  public malloc(byteLength: number): Uint8Array {
    return new Uint8Array(Math.max(0, Math.floor(byteLength)));
  }

  /**
   * Fast byte block copy (memcpy).
   */
  public memcpy(dest: Uint8Array, destOffset: number, src: Uint8Array, srcOffset: number, length: number): void {
    const safeSrcOff = Math.max(0, srcOffset | 0);
    const safeDestOff = Math.max(0, destOffset | 0);
    const safeLen = Math.max(0, Math.min(length | 0, src.length - safeSrcOff, dest.length - safeDestOff));
    if (safeLen <= 0) return;
    dest.set(src.subarray(safeSrcOff, safeSrcOff + safeLen), safeDestOff);
  }

  /**
   * Fast byte block set (memset) with bounds safety.
   */
  public memset(buffer: Uint8Array, offset: number, value: number, length: number): void {
    const safeOff = Math.max(0, offset | 0);
    const safeEnd = Math.min(buffer.length, safeOff + Math.max(0, length | 0));
    if (safeEnd <= safeOff) return;
    buffer.fill(value & 0xFF, safeOff, safeEnd);
  }

  /**
   * Fast 32-bit little-endian integer read with bounds check.
   */
  public readUint32(buffer: Uint8Array, offset: number): number {
    const safeOff = offset | 0;
    if (safeOff < 0 || safeOff + 4 > buffer.length) return 0;
    return (
      buffer[safeOff] |
      (buffer[safeOff + 1] << 8) |
      (buffer[safeOff + 2] << 16) |
      (buffer[safeOff + 3] << 24)
    ) >>> 0;
  }

  /**
   * Fast 32-bit little-endian integer write with bounds check.
   */
  public writeUint32(buffer: Uint8Array, offset: number, value: number): void {
    const safeOff = offset | 0;
    if (safeOff < 0 || safeOff + 4 > buffer.length) return;
    buffer[safeOff] = value & 0xFF;
    buffer[safeOff + 1] = (value >> 8) & 0xFF;
    buffer[safeOff + 2] = (value >> 16) & 0xFF;
    buffer[safeOff + 3] = (value >> 24) & 0xFF;
  }

  /**
   * Fixed-point 16.16 bit packing for coordinates.
   */
  public toFixed16(val: number): number {
    return (val * 65536) | 0;
  }

  public fromFixed16(fixedVal: number): number {
    return fixedVal / 65536;
  }

  /**
   * Bitwise bitmask manipulation routines (32-bit index guarded).
   */
  public setBit(val: number, bitIndex: number): number {
    return (val | (1 << (bitIndex & 31))) >>> 0;
  }

  public clearBit(val: number, bitIndex: number): number {
    return (val & ~(1 << (bitIndex & 31))) >>> 0;
  }

  public testBit(val: number, bitIndex: number): boolean {
    return (val & (1 << (bitIndex & 31))) !== 0;
  }
}

export const cController = new CController();
export default cController;
