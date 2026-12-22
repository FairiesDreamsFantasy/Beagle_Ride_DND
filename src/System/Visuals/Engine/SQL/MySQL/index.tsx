/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { MySQLConfig, DEFAULT_MYSQL_CONFIG } from "./General/index";

export interface IndexedSpriteEntry {
  id: string;
  width: number;
  height: number;
  paletteTag: string;
}

/**
 * Indexed Sprite & Palette Metadata Store Controller.
 */
export class MySQLController {
  private config: MySQLConfig = { ...DEFAULT_MYSQL_CONFIG };
  private sprites: Map<string, IndexedSpriteEntry> = new Map();

  public getStatus() {
    return {
      module: "MySQL",
      active: true,
      spriteCount: this.sprites.size,
      config: this.config,
    };
  }

  public registerSprite(entry: IndexedSpriteEntry): void {
    this.sprites.set(entry.id, entry);
  }

  public getSprite(id: string): IndexedSpriteEntry | null {
    return this.sprites.get(id) ?? null;
  }

  public queryByPalette(paletteTag: string): IndexedSpriteEntry[] {
    const out: IndexedSpriteEntry[] = [];
    for (const entry of this.sprites.values()) {
      if (entry.paletteTag === paletteTag) out.push(entry);
    }
    return out;
  }
}

export const mySQLController = new MySQLController();
export default mySQLController;
