/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { BasicConfig, DEFAULT_BASIC_CONFIG } from "./General/index";

/**
 * BASIC Input Latch & Debounce Controller.
 * Implements deterministic edge-triggered key state latching (INKEY$-style buffer).
 */
export class BasicController {
  private config: BasicConfig = { ...DEFAULT_BASIC_CONFIG };
  private keyStates: Map<string, boolean> = new Map();

  public getStatus() {
    return { module: "Basic", active: true, config: this.config, activeKeys: this.keyStates.size };
  }

  public setKeyDown(code: string, isDown: boolean): boolean {
    const prev = this.keyStates.get(code) ?? false;
    this.keyStates.set(code, isDown);
    return isDown && !prev; // Rising-edge trigger
  }

  public isPressed(code: string): boolean {
    return this.keyStates.get(code) ?? false;
  }

  public clearAll(): void {
    this.keyStates.clear();
  }
}

export const basicController = new BasicController();
export default basicController;
