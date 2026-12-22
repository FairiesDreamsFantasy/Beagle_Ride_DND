/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { GOConfig, DEFAULT_GO_CONFIG } from "./General/index";

export interface InputChannelEvent {
  code: string;
  pressed: boolean;
  timestampMs: number;
}

/**
 * Go Buffered Input Event Channel Controller.
 * Enforces capacity-bounded non-blocking FIFO input event dispatch.
 */
export class GOController {
  private config: GOConfig = { ...DEFAULT_GO_CONFIG };
  private queue: InputChannelEvent[] = [];
  private capacity: number = 64;

  public getStatus() {
    return { module: "GO", active: true, config: this.config, pendingEvents: this.queue.length };
  }

  public setCapacity(capacity: number): void {
    this.capacity = Math.max(1, capacity | 0);
  }

  public enqueue(ev: InputChannelEvent): boolean {
    if (this.queue.length >= this.capacity) return false;
    this.queue.push(ev);
    return true;
  }

  public dequeue(): InputChannelEvent | null {
    return this.queue.shift() ?? null;
  }
}

export const gOController = new GOController();
export default gOController;
