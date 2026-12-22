/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { GOConfig, DEFAULT_GO_CONFIG } from "./General/index";

export interface DrawBatchCommand {
  layer: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color32: number;
}

/**
 * Bounded Draw-Command Channel Queue Controller.
 */
export class GOController {
  private config: GOConfig = { ...DEFAULT_GO_CONFIG };
  private queue: DrawBatchCommand[] = [];
  private capacity: number = 256;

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

  public enqueueDraw(cmd: DrawBatchCommand): boolean {
    if (this.queue.length >= this.capacity) {
      return false;
    }
    this.queue.push(cmd);
    return true;
  }

  public flushSortedByLayer(): DrawBatchCommand[] {
    const drained = this.queue.splice(0, this.queue.length);
    drained.sort((a, b) => a.layer - b.layer);
    return drained;
  }
}

export const gOController = new GOController();
export default gOController;
