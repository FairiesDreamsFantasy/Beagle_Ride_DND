/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './General/index';
import { AVPortConfig, DEFAULT_AV_CONFIG } from './General/index';

export interface CompositeTimingSpec {
  standard: 'NTSC' | 'PAL';
  fieldRateHz: number;
  horizontalScanHz: number;
  totalLinesPerFrame: number;
  activeLines: number;
}

export class AVOutputController {
  private config: AVPortConfig = { ...DEFAULT_AV_CONFIG };

  public getStatus() {
    return {
      port: 'AV',
      active: true,
      config: this.config,
      timing: this.getTimingSpec(),
    };
  }

  public getTimingSpec(): CompositeTimingSpec {
    if (this.config.videoStandard === 'PAL') {
      return {
        standard: 'PAL',
        fieldRateHz: 50,
        horizontalScanHz: 15625,
        totalLinesPerFrame: 625,
        activeLines: 576,
      };
    }
    return {
      standard: 'NTSC',
      fieldRateHz: 59.94,
      horizontalScanHz: 15734.26,
      totalLinesPerFrame: 525,
      activeLines: 480,
    };
  }

  /**
   * Computes Rec.601 composite luma (Y) in [16, 235] from RGB [0..255].
   */
  public rgbToCompositeLuma(r: number, g: number, b: number): number {
    const y = 16 + 0.257 * r + 0.504 * g + 0.098 * b;
    return Math.max(16, Math.min(235, Math.round(y)));
  }
}

export const avOutputController = new AVOutputController();
