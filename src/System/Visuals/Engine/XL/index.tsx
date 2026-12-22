/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { XLConfig, DEFAULT_XL_CONFIG } from "./General/index";

/**
 * Gamma Look-Up Table & 2D Color Grading Matrix Controller.
 */
export class XLController {
  private config: XLConfig = { ...DEFAULT_XL_CONFIG };

  public getStatus() {
    return { module: "XL", active: true, config: this.config };
  }

  /**
   * Generates a 256-entry 8-bit gamma lookup table for fast scanline color correction.
   */
  public buildGammaLut(gamma: number = 2.2): Uint8Array {
    const g = Math.max(0.1, gamma);
    const invGamma = 1 / g;
    const lut = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      lut[i] = Math.round(Math.pow(i / 255, invGamma) * 255);
    }
    return lut;
  }

  /**
   * Computes Rec.709 relative luminance in [0, 255] from RGB channels.
   */
  public computeLuminance(r: number, g: number, b: number): number {
    return Math.max(0, Math.min(255, 0.2126 * r + 0.7152 * g + 0.0722 * b));
  }
}

export const xLController = new XLController();
export default xLController;
