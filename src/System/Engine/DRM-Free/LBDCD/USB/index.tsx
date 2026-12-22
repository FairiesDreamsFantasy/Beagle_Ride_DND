/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './General/index';
import { USBPortConfig, DEFAULT_USB_CONFIG } from './General/index';

export class USBOutputController {
  private config: USBPortConfig = { ...DEFAULT_USB_CONFIG };

  public getStatus() {
    return {
      port: 'USB',
      active: true,
      config: this.config,
      theoreticalBandwidthMbps: this.getTheoreticalBandwidthMbps(),
    };
  }

  public getTheoreticalBandwidthMbps(): number {
    switch (this.config.protocolVersion) {
      case 'USB_4':
        return 40000;
      case 'USB_3.2':
        return 10000;
      default:
        return 480;
    }
  }

  /**
   * Estimates raw uncompressed RGBA video throughput required for UVC direct capture (Mbps).
   */
  public estimateUvcPayloadMbps(width: number, height: number, fps: number, bitsPerPixel: number = 16): number {
    return Number(((width * height * fps * bitsPerPixel) / 1_000_000).toFixed(2));
  }
}

export const usbOutputController = new USBOutputController();
