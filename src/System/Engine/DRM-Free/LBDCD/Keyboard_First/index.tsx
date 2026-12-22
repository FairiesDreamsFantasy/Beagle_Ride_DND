/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './General/index';
import { KeyboardFirstConfig, DEFAULT_KEYBOARD_FIRST_CONFIG } from './General/index';

export interface KeyBindingRule {
  action: string;
  keyCode: string;
}

export class KeyboardFirstController {
  private config: KeyboardFirstConfig = { ...DEFAULT_KEYBOARD_FIRST_CONFIG };
  private bindings: Map<string, string> = new Map([
    ['SCREENSHOT', 'F12'],
    ['CAPTURE_TOGGLE', 'F9'],
    ['RIDE_FORWARD', 'KeyW'],
    ['RIDE_BACKWARD', 'KeyS'],
    ['TURN_LEFT', 'KeyA'],
    ['TURN_RIGHT', 'KeyD'],
  ]);

  public getStatus() {
    return {
      module: 'Keyboard_First',
      active: true,
      bindingCount: this.bindings.size,
      config: this.config,
    };
  }

  public rebindAction(action: string, keyCode: string): boolean {
    if (!this.config.unrestrictedKeyBinding || !action || !keyCode) return false;
    this.bindings.set(action, keyCode);
    return true;
  }

  public resolveKeyAction(keyCode: string): string | null {
    for (const [action, bound] of this.bindings.entries()) {
      if (bound === keyCode) return action;
    }
    return null;
  }

  public listBindings(): KeyBindingRule[] {
    return Array.from(this.bindings.entries()).map(([action, keyCode]) => ({ action, keyCode }));
  }
}

export const keyboardFirstController = new KeyboardFirstController();
