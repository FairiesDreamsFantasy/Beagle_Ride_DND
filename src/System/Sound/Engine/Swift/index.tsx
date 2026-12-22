/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { SwiftConfig, DEFAULT_SWIFT_CONFIG } from "./General/index";

/**
 * Crossfade Envelope & Smooth Gain Interpolation Controller.
 */
export class SwiftController {
  private config: SwiftConfig = { ...DEFAULT_SWIFT_CONFIG };

  public getStatus() {
    return { module: "Swift", active: true, config: this.config };
  }

  /**
   * Computes equal-power crossfade gains [fadeOut, fadeIn] for t in [0, 1].
   */
  public equalPowerCrossfade(t: number): [number, number] {
    const clamped = Math.max(0, Math.min(1, t));
    const angle = clamped * (Math.PI * 0.5);
    return [Math.cos(angle), Math.sin(angle)];
  }

  /**
   * Applies exponential smoothing step for click-free parameter ramping.
   */
  public smoothGain(current: number, target: number, deltaSec: number, tauSec: number = 0.015): number {
    if (tauSec <= 0 || deltaSec <= 0) return target;
    const alpha = 1 - Math.exp(-deltaSec / tauSec);
    return current + (target - current) * alpha;
  }
}

export const swiftController = new SwiftController();
export default swiftController;
