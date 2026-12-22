/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { XLConfig, DEFAULT_XL_CONFIG } from "./General/index";

/**
 * XL Tabular Grid & Cell Formula Engine.
 * Evaluates deterministic 2D numeric cell ranges, column indexing, and weighted aggregations.
 */
export class XLController {
  private config: XLConfig = { ...DEFAULT_XL_CONFIG };

  public getStatus() {
    return { module: "XL", active: true, config: this.config };
  }

  public sumGridRange(grid: readonly (readonly number[])[], r0: number, c0: number, r1: number, c1: number): number {
    const rowStart = Math.max(0, Math.min(r0, r1) | 0);
    const rowEnd = Math.min(grid.length - 1, Math.max(r0, r1) | 0);
    const colStart = Math.max(0, Math.min(c0, c1) | 0);
    const colEnd = Math.max(c0, c1) | 0;
    let total = 0;
    for (let r = rowStart; r <= rowEnd; r++) {
      const row = grid[r];
      const limit = Math.min(row.length - 1, colEnd);
      for (let c = colStart; c <= limit; c++) {
        total += row[c];
      }
    }
    return total;
  }

  public columnLabelToIndex(label: string): number {
    const clean = label.trim().toUpperCase();
    let idx = 0;
    for (let i = 0; i < clean.length; i++) {
      const code = clean.charCodeAt(i);
      if (code < 65 || code > 90) return -1;
      idx = idx * 26 + (code - 64);
    }
    return idx - 1;
  }

  public indexToColumnLabel(index: number): string {
    let n = (index | 0) + 1;
    if (n <= 0) return "";
    let out = "";
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }
}

export const xLController = new XLController();
export default xLController;
