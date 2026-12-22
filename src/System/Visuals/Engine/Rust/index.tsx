/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { RustConfig, DEFAULT_RUST_CONFIG } from "./General/index";

export type BlitResult<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Deterministic Bounds-Checked Framebuffer Blit Controller.
 */
export class RustController {
  private config: RustConfig = { ...DEFAULT_RUST_CONFIG };

  public getStatus() {
    return { module: "Rust", active: true, config: this.config };
  }

  /**
   * Fills a clipped rectangle in an ABGR Uint32 framebuffer without out-of-bounds writes.
   */
  public fillRectChecked(
    fb: Uint32Array,
    fbWidth: number,
    fbHeight: number,
    x: number,
    y: number,
    w: number,
    h: number,
    abgrColor: number
  ): BlitResult<number> {
    if (fbWidth <= 0 || fbHeight <= 0 || fb.length < fbWidth * fbHeight) {
      return { ok: false, error: "InvalidFramebufferDimensions" };
    }
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(fbWidth, (x + w) | 0);
    const y1 = Math.min(fbHeight, (y + h) | 0);
    if (x1 <= x0 || y1 <= y0) {
      return { ok: true, value: 0 };
    }

    let written = 0;
    for (let row = y0; row < y1; row++) {
      const rowOffset = row * fbWidth;
      for (let col = x0; col < x1; col++) {
        fb[rowOffset + col] = abgrColor >>> 0;
        written++;
      }
    }
    return { ok: true, value: written };
  }
}

export const rustController = new RustController();
export default rustController;
