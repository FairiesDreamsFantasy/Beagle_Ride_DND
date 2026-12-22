/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './General/index';
import { SVideoPortConfig, DEFAULT_SVIDEO_CONFIG } from './General/index';

export interface SVideoYCSeparation {
  yLuma: number;
  pbChroma: number;
  prChroma: number;
  bandWidthMHz: number;
}

export class SVideoOutputController {
  private config: SVideoPortConfig = { ...DEFAULT_SVIDEO_CONFIG };

  public getStatus() {
    return {
      port: 'S-VIDEO',
      active: true,
      config: this.config,
      scanLines: this.config.lines,
    };
  }

  /**
   * Separates RGB [0..255] into isolated Luminance (Y) and Chrominance (Pb, Pr) carriers.
   */
  public separateYC(r: number, g: number, b: number): SVideoYCSeparation {
    const yLuma = this.config.luminanceY ? (0.299 * r + 0.587 * g + 0.114 * b) / 255 : 0;
    const pbChroma = this.config.chrominanceC ? (-0.168736 * r - 0.331264 * g + 0.5 * b) / 255 : 0;
    const prChroma = this.config.chrominanceC ? (0.5 * r - 0.418688 * g - 0.081312 * b) / 255 : 0;
    return {
      yLuma,
      pbChroma,
      prChroma,
      bandWidthMHz: this.config.lines === 576 ? 5.5 : 4.2,
    };
  }
}

export const sVideoOutputController = new SVideoOutputController();
