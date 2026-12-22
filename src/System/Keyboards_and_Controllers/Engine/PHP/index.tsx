/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { PHPConfig, DEFAULT_PHP_CONFIG } from "./General/index";

/**
 * PHP Controller Binding Map & Action Resolver.
 * Maps symbolic input bindings to canonical gameplay commands.
 */
export class PHPController {
  private config: PHPConfig = { ...DEFAULT_PHP_CONFIG };
  private bindingMap: Map<string, string> = new Map();

  public getStatus() {
    return { module: "PHP", active: true, config: this.config, bindingCount: this.bindingMap.size };
  }

  public registerBinding(keyCode: string, actionName: string): void {
    this.bindingMap.set(keyCode, actionName);
  }

  public resolveAction(keyCode: string): string | null {
    return this.bindingMap.get(keyCode) ?? null;
  }

  public serializeMap(): string {
    return JSON.stringify(Object.fromEntries(this.bindingMap));
  }
}

export const pHPController = new PHPController();
export default pHPController;
