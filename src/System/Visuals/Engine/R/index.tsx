/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { RConfig, DEFAULT_R_CONFIG } from "./General/index";

export interface FrameTimingMetrics {
  meanMs: number;
  p95Ms: number;
  maxMs: number;
  fps: number;
}

/**
 * Statistical Frame-Time Distribution & Percentile Controller.
 */
export class RController {
  private config: RConfig = { ...DEFAULT_R_CONFIG };

  public getStatus() {
    return { module: "R", active: true, config: this.config };
  }

  public analyzeFrameTimes(samplesMs: number[]): FrameTimingMetrics {
    if (samplesMs.length === 0) {
      return { meanMs: 0, p95Ms: 0, maxMs: 0, fps: 0 };
    }
    const valid = samplesMs.filter(v => Number.isFinite(v) && v >= 0).sort((a, b) => a - b);
    if (valid.length === 0) {
      return { meanMs: 0, p95Ms: 0, maxMs: 0, fps: 0 };
    }
    let sum = 0;
    for (let i = 0; i < valid.length; i++) sum += valid[i];
    const meanMs = sum / valid.length;
    const p95Idx = Math.min(valid.length - 1, Math.floor(valid.length * 0.95));
    const p95Ms = valid[p95Idx];
    const maxMs = valid[valid.length - 1];
    const fps = meanMs > 1e-4 ? 1000 / meanMs : 0;

    return { meanMs, p95Ms, maxMs, fps };
  }
}

export const rController = new RController();
export default rController;
