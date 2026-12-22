/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { CotlinConfig, DEFAULT_COTLIN_CONFIG } from "./General/index";

/**
 * Null-Safe Aspect Ratio & Color Channel Clamping Controller.
 */
export class CotlinController {
  private config: CotlinConfig = { ...DEFAULT_COTLIN_CONFIG };

  public getStatus() {
    return { module: "Cotlin", active: true, config: this.config };
  }

  public clampByte(channel: number | null | undefined, fallback: number = 0): number {
    if (channel === null || channel === undefined || !Number.isFinite(channel)) {
      return Math.max(0, Math.min(255, Math.round(fallback)));
    }
    return Math.max(0, Math.min(255, Math.round(channel)));
  }

  public packRgbaAbgr32(r: number, g: number, b: number, a: number = 255): number {
    const rr = this.clampByte(r);
    const gg = this.clampByte(g);
    const bb = this.clampByte(b);
    const aa = this.clampByte(a, 255);
    return ((aa << 24) | (bb << 16) | (gg << 8) | rr) >>> 0;
  }
}

export const cotlinController = new CotlinController();
export default cotlinController;
