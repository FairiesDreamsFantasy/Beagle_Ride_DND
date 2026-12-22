/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './General/index';
import { COMPortConfig, DEFAULT_COM_CONFIG } from './General/index';

export class COMPortOutputController {
  private config: COMPortConfig = { ...DEFAULT_COM_CONFIG };

  public getStatus() {
    return {
      port: 'COM',
      active: true,
      config: this.config,
      maxBytesPerSec: this.computeMaxThroughputBytesPerSec(),
    };
  }

  /**
   * Computes RS-232 byte throughput accounting for 1 start bit + dataBits + stopBits.
   */
  public computeMaxThroughputBytesPerSec(): number {
    const bitsPerFrame = 1 + this.config.dataBits + this.config.stopBits;
    return Math.floor(this.config.baudRate / bitsPerFrame);
  }

  /**
   * Frames a payload with a length header and XOR checksum byte for deterministic serial telemetry.
   */
  public framePacket(payload: Uint8Array): Uint8Array {
    const len = Math.min(255, payload.length);
    const frame = new Uint8Array(len + 3);
    frame[0] = 0xaa; // Sync preamble
    frame[1] = len;
    let checksum = len;
    for (let i = 0; i < len; i++) {
      frame[2 + i] = payload[i];
      checksum ^= payload[i];
    }
    frame[2 + len] = checksum & 0xff;
    return frame;
  }
}

export const comPortOutputController = new COMPortOutputController();
