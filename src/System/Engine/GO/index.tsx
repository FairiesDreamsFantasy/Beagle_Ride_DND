/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { GOConfig, DEFAULT_GO_CONFIG } from "./General/index";

/**
 * Go Concurrency & Channel Controller.
 * Implements non-blocking buffered channels and cooperative micro-task scheduling.
 */
export class GOController {
  private config: GOConfig = { ...DEFAULT_GO_CONFIG };
  private channels: Map<string, { queue: unknown[]; capacity: number }> = new Map();

  public getStatus() {
    return { module: "GO", active: true, config: this.config, activeChannels: this.channels.size };
  }

  /**
   * Make a buffered channel: make(chan T, capacity).
   */
  public makeChan(name: string, capacity: number = 16): string {
    this.channels.set(name, { queue: [], capacity: Math.max(1, capacity | 0) });
    return name;
  }

  /**
   * Non-blocking send: ch <- val.
   */
  public send<T>(name: string, val: T): boolean {
    const ch = this.channels.get(name);
    if (!ch || ch.queue.length >= ch.capacity) return false;
    ch.queue.push(val);
    return true;
  }

  /**
   * Non-blocking receive: <-ch.
   */
  public recv<T>(name: string): { val: T | null; ok: boolean } {
    const ch = this.channels.get(name);
    if (!ch || ch.queue.length === 0) {
      return { val: null, ok: false };
    }
    return { val: ch.queue.shift() as T, ok: true };
  }
}

export const gOController = new GOController();
export default gOController;
