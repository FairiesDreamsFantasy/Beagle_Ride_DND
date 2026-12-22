/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { GOConfig, DEFAULT_GO_CONFIG } from "./General/index";

export interface AudioBusCommand {
  cueId: string;
  gain: number;
  pan: number;
  timestampMs: number;
}

/**
 * Bounded Concurrent Audio Bus Channel Controller.
 */
export class GOController {
  private config: GOConfig = { ...DEFAULT_GO_CONFIG };
  private queue: AudioBusCommand[] = [];
  private capacity: number = 64;

  public getStatus() {
    return {
      module: "GO",
      active: true,
      queued: this.queue.length,
      capacity: this.capacity,
      config: this.config,
    };
  }

  public setCapacity(capacity: number): void {
    this.capacity = Math.max(1, capacity | 0);
    if (this.queue.length > this.capacity) {
      this.queue.length = this.capacity;
    }
  }

  public send(cmd: AudioBusCommand): boolean {
    if (this.queue.length >= this.capacity) {
      return false;
    }
    this.queue.push(cmd);
    return true;
  }

  public drain(maxCount: number = this.capacity): AudioBusCommand[] {
    const n = Math.max(0, Math.min(this.queue.length, maxCount | 0));
    return this.queue.splice(0, n);
  }
}

export const gOController = new GOController();
export default gOController;
