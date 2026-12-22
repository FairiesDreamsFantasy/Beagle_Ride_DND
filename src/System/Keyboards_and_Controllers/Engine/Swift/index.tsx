/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { SwiftConfig, DEFAULT_SWIFT_CONFIG } from "./General/index";

/**
 * Swift Key-Repeat & Hold Duration Evaluator.
 * Distinguishes short burst taps from sustained movement holds.
 */
export class SwiftController {
  private config: SwiftConfig = { ...DEFAULT_SWIFT_CONFIG };

  public getStatus() {
    return { module: "Swift", active: true, config: this.config };
  }

  public classifyHoldDuration(pressStartMs: number, releaseMs: number, shortTapThresholdMs: number = 200): 'TAP_BURST' | 'SUSTAINED' {
    const duration = Math.max(0, releaseMs - pressStartMs);
    return duration < shortTapThresholdMs ? 'TAP_BURST' : 'SUSTAINED';
  }

  public computeAxisSmoothing(current: number, target: number, alpha: number): number {
    const a = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
    return current + (target - current) * a;
  }
}

export const swiftController = new SwiftController();
export default swiftController;
