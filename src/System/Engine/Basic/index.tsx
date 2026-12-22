/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { BasicConfig, DEFAULT_BASIC_CONFIG } from "./General/index";

/**
 * BASIC Sequential Logic & Register Evaluator.
 * Provides deterministic variable registers, FOR-STEP range synthesis, and linear interpolation.
 */
export class BasicController {
  private config: BasicConfig = { ...DEFAULT_BASIC_CONFIG };
  private registers: Map<string, number> = new Map();

  public getStatus() {
    return { module: "Basic", active: true, config: this.config, registerCount: this.registers.size };
  }

  public letVar(name: string, value: number): number {
    this.registers.set(name, value);
    return value;
  }

  public getVar(name: string, fallback: number = 0): number {
    return this.registers.get(name) ?? fallback;
  }

  public forStepSum(start: number, end: number, step: number, fn: (i: number) => number): number {
    if (step === 0) return 0;
    let acc = 0;
    if (step > 0) {
      for (let i = start; i <= end; i += step) acc += fn(i);
    } else {
      for (let i = start; i >= end; i += step) acc += fn(i);
    }
    return acc;
  }

  public lerp(a: number, b: number, t: number): number {
    const clampedT = t < 0 ? 0 : t > 1 ? 1 : t;
    return a + (b - a) * clampedT;
  }
}

export const basicController = new BasicController();
export default basicController;
