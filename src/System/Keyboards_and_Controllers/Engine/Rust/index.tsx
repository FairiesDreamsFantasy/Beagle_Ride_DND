/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { RustConfig, DEFAULT_RUST_CONFIG } from "./General/index";

export type KeyDispatchResult = { ok: true; action: string } | { ok: false; reason: 'UNBOUND' | 'BLOCKED' | 'DEBOUNCED' };

/**
 * Rust Deterministic Input Guard Controller.
 * Validates modifier/focus isolation and debounce state without exceptions.
 */
export class RustController {
  private config: RustConfig = { ...DEFAULT_RUST_CONFIG };
  private lastAcceptedMs: Map<string, number> = new Map();

  public getStatus() {
    return { module: "Rust", active: true, config: this.config, trackedKeys: this.lastAcceptedMs.size };
  }

  public tryDispatchKey(
    key: string,
    action: string | null,
    isMenuFocused: boolean,
    nowMs: number,
    debounceMs: number = 0
  ): KeyDispatchResult {
    if (isMenuFocused) return { ok: false, reason: 'BLOCKED' };
    if (!action) return { ok: false, reason: 'UNBOUND' };
    const prev = this.lastAcceptedMs.get(key) ?? -Infinity;
    if (debounceMs > 0 && nowMs - prev < debounceMs) {
      return { ok: false, reason: 'DEBOUNCED' };
    }
    this.lastAcceptedMs.set(key, nowMs);
    return { ok: true, action };
  }
}

export const rustController = new RustController();
export default rustController;
