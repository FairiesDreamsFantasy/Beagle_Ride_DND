/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { XLConfig, DEFAULT_XL_CONFIG } from "./General/index";

/**
 * XL Key-Mapping Matrix Controller.
 * Evaluates 2D key-modifier dispatch tables (keyIndex x modifierBitmask).
 */
export class XLController {
  private config: XLConfig = { ...DEFAULT_XL_CONFIG };
  private matrix: Map<number, string> = new Map();

  public getStatus() {
    return { module: "XL", active: true, config: this.config, mappedCells: this.matrix.size };
  }

  public setCell(scanCode: number, modifierMask: number, command: string): void {
    const cellKey = ((scanCode & 0xFFFF) << 8) | (modifierMask & 0xFF);
    this.matrix.set(cellKey, command);
  }

  public getCell(scanCode: number, modifierMask: number): string | null {
    const cellKey = ((scanCode & 0xFFFF) << 8) | (modifierMask & 0xFF);
    return this.matrix.get(cellKey) ?? null;
  }
}

export const xLController = new XLController();
export default xLController;
