/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './Grayscale/index';

import { VisualAnimationGrayscale } from './Grayscale/index';
import { MonochromeEngine } from './Engine/index';

/**
 * Monochrome Visual Engine (ITU-R BT.709 Integer Luma & Contrast Pipeline).
 */
export const VisualAnimationMonochrome = {
  filter: 'NONE',
  contrast: 1.0,
  Grayscale: VisualAnimationGrayscale,
  Engine: MonochromeEngine,

  /**
   * Converts packed little-endian RGBA32 pixel to perceptual grayscale using pure integer arithmetic.
   * Coefficients: 0.2126*256≈54, 0.7152*256≈183, 0.0722*256≈19
   */
  toGrayscale32(color32: number): number {
    const r = color32 & 0xFF;
    const g = (color32 >> 8) & 0xFF;
    const b = (color32 >> 16) & 0xFF;
    const a = (color32 >>> 24) & 0xFF;
    const luma = (54 * r + 183 * g + 19 * b) >> 8;
    return ((a << 24) | (luma << 16) | (luma << 8) | luma) >>> 0;
  },

  applyContrastToGrayscale32(color32: number, contrast: number = 1.0): number {
    const r = color32 & 0xFF;
    const g = (color32 >>> 8) & 0xFF;
    const b = (color32 >>> 16) & 0xFF;
    const a = (color32 >>> 24) & 0xFF;
    const luma = (54 * r + 183 * g + 19 * b) >> 8;
    const adjusted = Math.max(0, Math.min(255, Math.round((luma - 128) * contrast + 128))) & 0xFF;
    return ((a << 24) | (adjusted << 16) | (adjusted << 8) | adjusted) >>> 0;
  },

  applyMonochromeBuffer32(buffer: Uint32Array, contrast: number = 1.0): void {
    const useContrast = Math.abs(contrast - 1.0) > 1e-3;
    for (let i = 0; i < buffer.length; i++) {
      buffer[i] = useContrast ? this.applyContrastToGrayscale32(buffer[i], contrast) : this.toGrayscale32(buffer[i]);
    }
  }
};

export default VisualAnimationMonochrome;
