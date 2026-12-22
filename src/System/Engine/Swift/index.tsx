/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { SwiftConfig, DEFAULT_SWIFT_CONFIG } from "./General/index";

/**
 * Swift Value-Type Math & Stride Sequence Controller.
 * Provides deterministic closed-range clamping, stride iteration, and optional unwrapping.
 */
export class SwiftController {
  private config: SwiftConfig = { ...DEFAULT_SWIFT_CONFIG };

  public getStatus() {
    return { module: "Swift", active: true, config: this.config };
  }

  public clamp(value: number, lowerBound: number, upperBound: number): number {
    const lo = lowerBound <= upperBound ? lowerBound : upperBound;
    const hi = lowerBound <= upperBound ? upperBound : lowerBound;
    return value < lo ? lo : value > hi ? hi : value;
  }

  public strideThrough(from: number, through: number, by: number): number[] {
    if (by === 0) return [];
    const out: number[] = [];
    if (by > 0) {
      for (let v = from; v <= through; v += by) out.push(v);
    } else {
      for (let v = from; v >= through; v += by) out.push(v);
    }
    return out;
  }

  public compactMap<T, U>(items: readonly T[], transform: (item: T) => U | null | undefined): U[] {
    const out: U[] = [];
    for (let i = 0; i < items.length; i++) {
      const mapped = transform(items[i]);
      if (mapped !== null && mapped !== undefined) out.push(mapped);
    }
    return out;
  }
}

export const swiftController = new SwiftController();
export default swiftController;
