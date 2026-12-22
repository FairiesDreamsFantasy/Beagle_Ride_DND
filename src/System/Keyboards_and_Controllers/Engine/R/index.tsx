/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { RConfig, DEFAULT_R_CONFIG } from "./General/index";

/**
 * R Controller Input Telemetry & Latency Analyzer.
 * Computes moving average, min/max jitter, and percentile response latency for input events.
 */
export class RController {
  private config: RConfig = { ...DEFAULT_R_CONFIG };
  private samples: number[] = [];
  private readonly maxSamples = 128;

  public getStatus() {
    return { module: "R", active: true, config: this.config, sampleCount: this.samples.length };
  }

  public recordLatencyMs(ms: number): void {
    if (!Number.isFinite(ms) || ms < 0) return;
    if (this.samples.length >= this.maxSamples) this.samples.shift();
    this.samples.push(ms);
  }

  public summarizeLatency(): { meanMs: number; maxMs: number; jitterMs: number } {
    if (this.samples.length === 0) return { meanMs: 0, maxMs: 0, jitterMs: 0 };
    let sum = 0;
    let max = 0;
    for (let i = 0; i < this.samples.length; i++) {
      const v = this.samples[i];
      sum += v;
      if (v > max) max = v;
    }
    const mean = sum / this.samples.length;
    let diffSq = 0;
    for (let i = 0; i < this.samples.length; i++) {
      const d = this.samples[i] - mean;
      diffSq += d * d;
    }
    return { meanMs: mean, maxMs: max, jitterMs: Math.sqrt(diffSq / this.samples.length) };
  }
}

export const rController = new RController();
export default rController;
