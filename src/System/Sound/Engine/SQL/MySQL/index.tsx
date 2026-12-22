/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { MySQLConfig, DEFAULT_MYSQL_CONFIG } from "./General/index";

export interface IndexedAudioCue {
  id: string;
  category: "SFX" | "BGM" | "AMBIENT";
  frequencyHz: number;
  gain: number;
}

/**
 * Indexed Audio Cue Store & O(1) Category Lookup Controller.
 */
export class MySQLController {
  private config: MySQLConfig = { ...DEFAULT_MYSQL_CONFIG };
  private byId: Map<string, IndexedAudioCue> = new Map();
  private byCategory: Map<string, IndexedAudioCue[]> = new Map();

  public getStatus() {
    return {
      module: "MySQL",
      active: true,
      cueCount: this.byId.size,
      config: this.config,
    };
  }

  public upsertCue(cue: IndexedAudioCue): void {
    const prev = this.byId.get(cue.id);
    if (prev) {
      const list = this.byCategory.get(prev.category);
      if (list) {
        this.byCategory.set(
          prev.category,
          list.filter(item => item.id !== cue.id)
        );
      }
    }
    this.byId.set(cue.id, cue);
    const catList = this.byCategory.get(cue.category) ?? [];
    catList.push(cue);
    this.byCategory.set(cue.category, catList);
  }

  public selectById(id: string): IndexedAudioCue | null {
    return this.byId.get(id) ?? null;
  }

  public selectByCategory(category: IndexedAudioCue["category"]): IndexedAudioCue[] {
    return [...(this.byCategory.get(category) ?? [])];
  }
}

export const mySQLController = new MySQLController();
export default mySQLController;
