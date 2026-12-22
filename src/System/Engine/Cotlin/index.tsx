/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { CotlinConfig, DEFAULT_COTLIN_CONFIG } from "./General/index";

/**
 * Cotlin Null-Safe Scope & State Machine Controller.
 * Provides deterministic null-safe transforms, coerceIn bounds clamping, and transition validation.
 */
export class CotlinController {
  private config: CotlinConfig = { ...DEFAULT_COTLIN_CONFIG };

  public getStatus() {
    return { module: "Cotlin", active: true, config: this.config };
  }

  public coerceIn(value: number, min: number, max: number): number {
    const lo = min <= max ? min : max;
    const hi = min <= max ? max : min;
    return value < lo ? lo : value > hi ? hi : value;
  }

  public mapNullable<T, R>(value: T | null | undefined, transform: (v: T) => R, fallback: R): R {
    return value === null || value === undefined ? fallback : transform(value);
  }

  public runCatching<T>(block: () => T): { isSuccess: true; value: T } | { isSuccess: false; error: unknown } {
    try {
      return { isSuccess: true, value: block() };
    } catch (error) {
      return { isSuccess: false, error };
    }
  }

  public chunked<T>(items: readonly T[], size: number): T[][] {
    const step = Math.max(1, size | 0);
    const out: T[][] = [];
    for (let i = 0; i < items.length; i += step) {
      out.push(items.slice(i, i + step));
    }
    return out;
  }
}

export const cotlinController = new CotlinController();
export default cotlinController;
