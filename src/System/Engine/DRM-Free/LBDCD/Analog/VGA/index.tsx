/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './General/index';
import { VGAPortConfig, DEFAULT_VGA_CONFIG } from './General/index';

export interface VGAModelineSpec {
  width: number;
  height: number;
  refreshHz: number;
  pixelClockMhz: number;
  fitsDacBandwidth: boolean;
}

export class VGAOutputController {
  private config: VGAPortConfig = { ...DEFAULT_VGA_CONFIG };

  public getStatus() {
    return {
      port: 'VGA',
      active: true,
      config: this.config,
      defaultMode: this.computeModeline(1920, 1080, 60),
    };
  }

  /**
   * Estimates CVT blanking pixel clock (MHz) and verifies against configured DAC frequency.
   */
  public computeModeline(width: number, height: number, refreshHz: number): VGAModelineSpec {
    const hTotal = Math.round(width * 1.145);
    const vTotal = Math.round(height * 1.042);
    const pixelClockMhz = Number(((hTotal * vTotal * refreshHz) / 1_000_000).toFixed(2));
    return {
      width,
      height,
      refreshHz,
      pixelClockMhz,
      fitsDacBandwidth: this.config.hSync && this.config.vSync && pixelClockMhz <= this.config.dacFrequencyMhz,
    };
  }
}

export const vgaOutputController = new VGAOutputController();
