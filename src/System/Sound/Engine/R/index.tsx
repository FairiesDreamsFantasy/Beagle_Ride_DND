/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { RConfig, DEFAULT_R_CONFIG } from "./General/index";

export interface AudioFrameStats {
  peak: number;
  rms: number;
  peakDbFs: number;
  rmsDbFs: number;
  dcOffset: number;
  clippedCount: number;
}

/**
 * Statistical Audio Signal Metering (RMS, Peak, dBFS, DC Offset) Controller.
 */
export class RController {
  private config: RConfig = { ...DEFAULT_R_CONFIG };

  public getStatus() {
    return { module: "R", active: true, config: this.config };
  }

  public analyzeSamples(samples: Float32Array): AudioFrameStats {
    if (samples.length === 0) {
      return {
        peak: 0,
        rms: 0,
        peakDbFs: -Infinity,
        rmsDbFs: -Infinity,
        dcOffset: 0,
        clippedCount: 0,
      };
    }

    let sum = 0;
    let sumSq = 0;
    let peak = 0;
    let clippedCount = 0;

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const absS = Math.abs(s);
      sum += s;
      sumSq += s * s;
      if (absS > peak) peak = absS;
      if (absS >= 1.0) clippedCount++;
    }

    const rms = Math.sqrt(sumSq / samples.length);
    const dcOffset = sum / samples.length;
    const peakDbFs = peak > 1e-9 ? 20 * Math.log10(peak) : -180;
    const rmsDbFs = rms > 1e-9 ? 20 * Math.log10(rms) : -180;

    return {
      peak,
      rms,
      peakDbFs,
      rmsDbFs,
      dcOffset,
      clippedCount,
    };
  }
}

export const rController = new RController();
export default rController;
