/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './General/index';
import { HDMIPortConfig, DEFAULT_HDMI_CONFIG } from './General/index';

export interface HDMITmdsBandwidth {
  pixelClockMhz: number;
  tmdsLinkGbps: number;
  supportsUncompressed60Hz: boolean;
}

export class HDMIOutputController {
  private config: HDMIPortConfig = { ...DEFAULT_HDMI_CONFIG };

  public getStatus() {
    return {
      port: 'HDMI',
      active: true,
      config: this.config,
      bandwidth1080p60: this.computeTmdsBandwidth(1920, 1080, 60, 8),
    };
  }

  /**
   * Computes HDMI TMDS link rate (10b/8b overhead across 3 data channels) for uncompressed video.
   */
  public computeTmdsBandwidth(
    width: number,
    height: number,
    refreshHz: number,
    bpc: number = 8
  ): HDMITmdsBandwidth {
    const pixelClockMhz = (width * height * refreshHz * 1.12) / 1_000_000;
    const tmdsLinkGbps = (pixelClockMhz * bpc * 3 * (10 / 8)) / 1000;
    return {
      pixelClockMhz: Number(pixelClockMhz.toFixed(2)),
      tmdsLinkGbps: Number(tmdsLinkGbps.toFixed(3)),
      supportsUncompressed60Hz: this.config.uncompressedStream && !this.config.hdcpEnabled,
    };
  }
}

export const hdmiOutputController = new HDMIOutputController();
