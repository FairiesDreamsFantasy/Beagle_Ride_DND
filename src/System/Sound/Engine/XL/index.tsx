/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { XLConfig, DEFAULT_XL_CONFIG } from "./General/index";

/**
 * Decibel-to-Linear Gain Matrix & Harmonic Series Table Controller.
 */
export class XLController {
  private config: XLConfig = { ...DEFAULT_XL_CONFIG };

  public getStatus() {
    return { module: "XL", active: true, config: this.config };
  }

  public dbToLinear(db: number): number {
    if (!Number.isFinite(db) || db <= -120) return 0;
    return Math.pow(10, db / 20);
  }

  public linearToDb(linear: number): number {
    if (!Number.isFinite(linear) || linear <= 1e-6) return -120;
    return 20 * Math.log10(linear);
  }

  /**
   * Builds a normalized multi-channel routing gain matrix (rows: inputs, cols: outputs).
   */
  public createGainMatrix(inputs: number, outputs: number, dbGain: number = 0): Float32Array {
    const rows = Math.max(1, inputs | 0);
    const cols = Math.max(1, outputs | 0);
    const gain = this.dbToLinear(dbGain);
    const matrix = new Float32Array(rows * cols);
    const diag = Math.min(rows, cols);
    for (let i = 0; i < diag; i++) {
      matrix[i * cols + i] = gain;
    }
    return matrix;
  }
}

export const xLController = new XLController();
export default xLController;
