/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { CotlinConfig, DEFAULT_COTLIN_CONFIG } from "./General/index";

/**
 * Cotlin Input Chord & Multi-Tap Timing Controller.
 * Detects deterministic double-tap / triple-tap windows (e.g., Shift-Z-Z, A-A-A).
 */
export class CotlinController {
  private config: CotlinConfig = { ...DEFAULT_COTLIN_CONFIG };
  private tapHistory: Map<string, number[]> = new Map();

  public getStatus() {
    return { module: "Cotlin", active: true, config: this.config, trackedKeys: this.tapHistory.size };
  }

  public recordTap(keyId: string, nowMs: number, requiredTaps: number, windowMs: number): boolean {
    const count = Math.max(1, requiredTaps | 0);
    let stamps = this.tapHistory.get(keyId);
    if (!stamps) {
      stamps = [];
      this.tapHistory.set(keyId, stamps);
    }
    stamps.push(nowMs);
    if (stamps.length > count) stamps.shift();
    if (stamps.length === count && nowMs - stamps[0] <= windowMs) {
      stamps.length = 0;
      return true;
    }
    return false;
  }
}

export const cotlinController = new CotlinController();
export default cotlinController;
