/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './General/index';
import { Audio35mmConfig, DEFAULT_35MM_CONFIG } from './General/index';

export interface AnalogAudioMetrics {
  nyquistHz: number;
  maxVoltageVrms: number;
  outputPowerMw: number;
  frameSamplesAt60Hz: number;
}

export class Audio35mmOutputController {
  private config: Audio35mmConfig = { ...DEFAULT_35MM_CONFIG };

  public getStatus() {
    return {
      port: '3.5MM',
      active: true,
      config: this.config,
      metrics: this.computeOutputMetrics(),
    };
  }

  public computeOutputMetrics(vrms: number = 1.0): AnalogAudioMetrics {
    const safeImpedance = Math.max(1, this.config.impedanceOhms);
    const powerMw = ((vrms * vrms) / safeImpedance) * 1000;
    return {
      nyquistHz: this.config.sampleRateHz * 0.5,
      maxVoltageVrms: vrms,
      outputPowerMw: Number(powerMw.toFixed(3)),
      frameSamplesAt60Hz: Math.round(this.config.sampleRateHz / 60),
    };
  }

  /**
   * Scales normalized PCM sample [-1, 1] into 16-bit DAC integer range [-32767, 32767].
   */
  public encodeDacSample16(sample: number): number {
    const clamped = Math.max(-1, Math.min(1, sample));
    return Math.round(clamped * 32767);
  }
}

export const audio35mmOutputController = new Audio35mmOutputController();
