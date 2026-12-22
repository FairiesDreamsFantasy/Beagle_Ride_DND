/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { RConfig, DEFAULT_R_CONFIG } from "./General/index";

/**
 * R Statistical Vector & Telemetry Analysis Engine.
 * Computes exact sample mean, variance, standard deviation, quantiles, and z-score normalization.
 */
export class RController {
  private config: RConfig = { ...DEFAULT_R_CONFIG };

  public getStatus() {
    return { module: "R", active: true, config: this.config };
  }

  public mean(values: ArrayLike<number>): number {
    if (values.length === 0) return 0;
    let sum = 0;
    for (let i = 0; i < values.length; i++) sum += values[i];
    return sum / values.length;
  }

  public variance(values: ArrayLike<number>, sample: boolean = true): number {
    const n = values.length;
    if (n < (sample ? 2 : 1)) return 0;
    const mu = this.mean(values);
    let ss = 0;
    for (let i = 0; i < n; i++) {
      const d = values[i] - mu;
      ss += d * d;
    }
    return ss / (sample ? n - 1 : n);
  }

  public stdDev(values: ArrayLike<number>, sample: boolean = true): number {
    return Math.sqrt(this.variance(values, sample));
  }

  public quantile(values: ArrayLike<number>, prob: number): number {
    const n = values.length;
    if (n === 0) return 0;
    const p = prob < 0 ? 0 : prob > 1 ? 1 : prob;
    const sorted = Float64Array.from(values).sort();
    const pos = p * (n - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(n - 1, lo + 1);
    const frac = pos - lo;
    return sorted[lo] + (sorted[hi] - sorted[lo]) * frac;
  }
}

export const rController = new RController();
export default rController;
