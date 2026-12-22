/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { PHPConfig, DEFAULT_PHP_CONFIG } from "./General/index";

export interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

/**
 * Hex Color Parsing & CSS Style Formatting Controller.
 */
export class PHPController {
  private config: PHPConfig = { ...DEFAULT_PHP_CONFIG };

  public getStatus() {
    return { module: "PHP", active: true, config: this.config };
  }

  public parseHexRgb(hex: string): RgbTuple | null {
    const cleaned = hex.trim().replace(/^#/, "");
    if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return null;
    const val = parseInt(cleaned, 16);
    return {
      r: (val >>> 16) & 0xff,
      g: (val >>> 8) & 0xff,
      b: val & 0xff,
    };
  }

  public toCssRgba(r: number, g: number, b: number, alpha: number = 1): string {
    const rr = Math.max(0, Math.min(255, Math.round(r)));
    const gg = Math.max(0, Math.min(255, Math.round(g)));
    const bb = Math.max(0, Math.min(255, Math.round(b)));
    const aa = Math.max(0, Math.min(1, alpha));
    return `rgba(${rr}, ${gg}, ${bb}, ${aa.toFixed(3)})`;
  }
}

export const pHPController = new PHPController();
export default pHPController;
