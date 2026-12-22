/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './General/index';
import { PS2PortConfig, DEFAULT_PS2_CONFIG } from './General/index';

export interface PS2PacketState {
  buttonsMask: number;
  deltaX: number;
  deltaY: number;
  validSyncBit: boolean;
}

export class PS2OutputController {
  private config: PS2PortConfig = { ...DEFAULT_PS2_CONFIG };

  public getStatus() {
    return {
      port: 'PS2',
      active: true,
      config: this.config,
      packetLatencyMs: this.computePacketLatencyMs(),
    };
  }

  /**
   * Computes PS/2 3-byte stream packet duration (33 clock edges @ configured clock Hz).
   */
  public computePacketLatencyMs(): number {
    const hz = Math.max(1000, this.config.keyboardClockHz);
    return Number(((33 / hz) * 1000).toFixed(3));
  }

  /**
   * Decodes a standard 3-byte PS/2 mouse packet with two's-complement 9-bit deltas.
   */
  public decodeMousePacket(byte0: number, byte1: number, byte2: number): PS2PacketState {
    const validSyncBit = (byte0 & 0x08) !== 0;
    const xSign = (byte0 & 0x10) !== 0;
    const ySign = (byte0 & 0x20) !== 0;
    const deltaX = xSign ? byte1 - 256 : byte1;
    const deltaY = ySign ? byte2 - 256 : byte2;
    return {
      buttonsMask: byte0 & 0x07,
      deltaX,
      deltaY,
      validSyncBit,
    };
  }
}

export const ps2OutputController = new PS2OutputController();
