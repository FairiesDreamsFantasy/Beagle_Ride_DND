/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { BasicConfig, DEFAULT_BASIC_CONFIG } from "./General/index";

/**
 * Stepped Scanline Fog Ramp & Integer Color Blender Controller.
 */
export class BasicController {
  private config: BasicConfig = { ...DEFAULT_BASIC_CONFIG };

  public getStatus() {
    return { module: "Basic", active: true, config: this.config };
  }

  /**
   * Linearly blends two packed 24-bit RGB colors using t in [0, 1].
   */
  public blendRgb24(rgbA: number, rgbB: number, t: number): number {
    const k = Math.max(0, Math.min(1, t));
    const rA = (rgbA >>> 16) & 0xff;
    const gA = (rgbA >>> 8) & 0xff;
    const bA = rgbA & 0xff;

    const rB = (rgbB >>> 16) & 0xff;
    const gB = (rgbB >>> 8) & 0xff;
    const bB = rgbB & 0xff;

    const r = Math.round(rA + (rB - rA) * k) & 0xff;
    const g = Math.round(gA + (gB - gA) * k) & 0xff;
    const b = Math.round(bA + (bB - bA) * k) & 0xff;

    return (r << 16) | (g << 8) | b;
  }

  /**
   * Computes normalized scanline distance fog factor in [0, 1].
   */
  public computeFogFactor(distanceFeet: number, fogStartFt: number, fogEndFt: number): number {
    const span = Math.max(1e-3, fogEndFt - fogStartFt);
    return Math.max(0, Math.min(1, (distanceFeet - fogStartFt) / span));
  }
}

export const basicController = new BasicController();
export default basicController;
