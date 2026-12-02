/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DotMatrixEngine } from './Engine/index';

/**
 * Dot Matrix Visual & Spatial Masking Engine.
 */
export const VisualAnimationDotMatrix = {
  dotRadius: 2,
  spacing: 5,
  style: 'CIRCULAR' as const,
  Engine: DotMatrixEngine,

  /**
   * Evaluates whether pixel (x, y) falls inside a circular dot-matrix cell.
   */
  evaluateDotCell(x: number, y: number, spacing: number = 5, radius: number = 2): boolean {
    const cx = Math.floor(x / spacing) * spacing + spacing * 0.5;
    const cy = Math.floor(y / spacing) * spacing + spacing * 0.5;
    const dx = x - cx;
    const dy = y - cy;
    return (dx * dx + dy * dy) <= (radius * radius);
  },

  /**
   * Smooth radial intensity falloff [0..1] inside a dot-matrix cell.
   */
  evaluateCircularFalloff(x: number, y: number, spacing: number = 5, radius: number = 2): number {
    const cx = Math.floor(x / spacing) * spacing + spacing * 0.5;
    const cy = Math.floor(y / spacing) * spacing + spacing * 0.5;
    const dx = x - cx;
    const dy = y - cy;
    const distSq = dx * dx + dy * dy;
    const rSq = radius * radius;
    if (distSq >= rSq || rSq <= 0) return 0;
    return 1.0 - distSq / rSq;
  },

  /**
   * Applies an in-place circular dot-matrix spatial mask to an ABGR32 framebuffer.
   */
  applyDotMatrixBuffer32(
    buffer: Uint32Array,
    width: number,
    height: number,
    spacing: number = this.spacing,
    radius: number = this.dotRadius,
    gapColor32: number = 0xFF101018
  ): void {
    const rSq = radius * radius;
    const half = spacing * 0.5;
    const gap = gapColor32 >>> 0;
    for (let y = 0; y < height; y++) {
      const cy = Math.floor(y / spacing) * spacing + half;
      const dy = y - cy;
      const dySq = dy * dy;
      const rowOffset = y * width;
      for (let x = 0; x < width; x++) {
        const cx = Math.floor(x / spacing) * spacing + half;
        const dx = x - cx;
        if (dx * dx + dySq > rSq) {
          buffer[rowOffset + x] = gap;
        }
      }
    }
  }
};

export default VisualAnimationDotMatrix;
