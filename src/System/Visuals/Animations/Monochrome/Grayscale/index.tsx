/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GrayscaleEngine } from './Engine/index';

/**
 * Grayscale Visual Logic (ITU-R BT.709 Linearized Luminance & Gamma Encoding).
 */
export const VisualAnimationGrayscale = {
  algorithm: 'LUMINANCE' as const,
  gamma: 2.2,
  Engine: GrayscaleEngine,

  srgbByteToLinear(byteVal: number): number {
    const c = (byteVal < 0 ? 0 : byteVal > 255 ? 255 : byteVal) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, this.gamma);
  },

  linearToSrgbByte(linear: number): number {
    const clamped = linear < 0 ? 0 : linear > 1 ? 1 : linear;
    const encoded = clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * Math.pow(clamped, 1 / this.gamma) - 0.055;
    return Math.round(encoded * 255) & 0xff;
  },

  computeRec709Luminance(r: number, g: number, b: number): number {
    const lr = this.srgbByteToLinear(r);
    const lg = this.srgbByteToLinear(g);
    const lb = this.srgbByteToLinear(b);
    return this.linearToSrgbByte(0.2126 * lr + 0.7152 * lg + 0.0722 * lb);
  },

  toGammaGrayscale32(color32: number): number {
    const r = color32 & 0xff;
    const g = (color32 >>> 8) & 0xff;
    const b = (color32 >>> 16) & 0xff;
    const a = (color32 >>> 24) & 0xff;
    const y = this.computeRec709Luminance(r, g, b);
    return ((a << 24) | (y << 16) | (y << 8) | y) >>> 0;
  },

  applyGrayscaleBuffer32(buffer: Uint32Array): void {
    for (let i = 0; i < buffer.length; i++) {
      const c = buffer[i];
      const r = c & 0xff;
      const g = (c >>> 8) & 0xff;
      const b = (c >>> 16) & 0xff;
      const a = (c >>> 24) & 0xff;
      const y = (54 * r + 183 * g + 19 * b) >> 8;
      buffer[i] = ((a << 24) | (y << 16) | (y << 8) | y) >>> 0;
    }
  }
};

export default VisualAnimationGrayscale;
