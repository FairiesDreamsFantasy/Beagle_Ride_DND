/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * src/System/Visuals/Animations/Rasterizer32.ts
 * Zero-allocation 32-bit Uint32Array framebuffer software rasterizer
 * implementing clipped rect fills, Bresenham lines, scanline ellipses, and Bayer dithering.
 */

const BAYER_2X2_INT = [0, 128, 192, 64] as const;

export const Rasterizer32 = {
  clearBuffer32(buffer: Uint32Array, color32: number): void {
    buffer.fill(color32 >>> 0);
  },

  fillRect32(
    buffer: Uint32Array,
    bufWidth: number,
    bufHeight: number,
    x: number,
    y: number,
    w: number,
    h: number,
    color32: number
  ): void {
    const x0 = Math.max(0, x | 0);
    const y0 = Math.max(0, y | 0);
    const x1 = Math.min(bufWidth, (x + w) | 0);
    const y1 = Math.min(bufHeight, (y + h) | 0);
    if (x0 >= x1 || y0 >= y1) return;

    const c = color32 >>> 0;
    for (let row = y0; row < y1; row++) {
      const start = row * bufWidth + x0;
      buffer.fill(c, start, start + (x1 - x0));
    }
  },

  drawLineBresenham32(
    buffer: Uint32Array,
    bufWidth: number,
    bufHeight: number,
    x0In: number,
    y0In: number,
    x1In: number,
    y1In: number,
    color32: number
  ): void {
    let x0 = x0In | 0;
    let y0 = y0In | 0;
    const x1 = x1In | 0;
    const y1 = y1In | 0;

    const dx = Math.abs(x1 - x0);
    const sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0);
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    const c = color32 >>> 0;

    while (true) {
      if (x0 >= 0 && x0 < bufWidth && y0 >= 0 && y0 < bufHeight) {
        buffer[y0 * bufWidth + x0] = c;
      }
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  },

  fillEllipseScanline32(
    buffer: Uint32Array,
    bufWidth: number,
    bufHeight: number,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color32: number
  ): void {
    if (rx <= 0 || ry <= 0) return;
    const c = color32 >>> 0;
    const minY = Math.max(0, Math.ceil(cy - ry));
    const maxY = Math.min(bufHeight - 1, Math.floor(cy + ry));
    const invRy2 = 1 / (ry * ry);

    for (let y = minY; y <= maxY; y++) {
      const dy = y - cy;
      const inside = 1 - dy * dy * invRy2;
      if (inside < 0) continue;
      const spanX = rx * Math.sqrt(inside);
      const sx0 = Math.max(0, Math.ceil(cx - spanX));
      const sx1 = Math.min(bufWidth - 1, Math.floor(cx + spanX));
      if (sx0 <= sx1) {
        const rowOffset = y * bufWidth;
        buffer.fill(c, rowOffset + sx0, rowOffset + sx1 + 1);
      }
    }
  },

  applyOrderedBayerDither32(
    buffer: Uint32Array,
    bufWidth: number,
    bufHeight: number,
    darkColor32: number,
    lightColor32: number
  ): void {
    const dark = darkColor32 >>> 0;
    const light = lightColor32 >>> 0;
    for (let y = 0; y < bufHeight; y++) {
      const rowOffset = y * bufWidth;
      const yBit = (y & 1) << 1;
      for (let x = 0; x < bufWidth; x++) {
        const px = buffer[rowOffset + x];
        const luma =
          (54 * (px & 0xff) + 183 * ((px >>> 8) & 0xff) + 19 * ((px >>> 16) & 0xff)) >> 8;
        const threshold = BAYER_2X2_INT[yBit | (x & 1)];
        buffer[rowOffset + x] = luma >= threshold ? light : dark;
      }
    }
  }
};

export default Rasterizer32;
