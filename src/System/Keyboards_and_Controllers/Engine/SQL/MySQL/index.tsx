/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { MySQLConfig, DEFAULT_MYSQL_CONFIG } from "./General/index";

export interface StoredKeyCommand {
  commandId: string;
  keyStroke: string;
  category: string;
}

/**
 * MySQL Key Command Indexed Store.
 * Provides O(1) indexed lookup by keystroke and category filtering.
 */
export class MySQLController {
  private config: MySQLConfig = { ...DEFAULT_MYSQL_CONFIG };
  private byKey: Map<string, StoredKeyCommand> = new Map();

  public getStatus() {
    return { module: "MySQL", active: true, config: this.config, commandCount: this.byKey.size };
  }

  public upsertCommand(row: StoredKeyCommand): void {
    this.byKey.set(row.keyStroke, { ...row });
  }

  public findByKeyStroke(keyStroke: string): StoredKeyCommand | null {
    return this.byKey.get(keyStroke) ?? null;
  }

  public selectByCategory(category: string): StoredKeyCommand[] {
    const out: StoredKeyCommand[] = [];
    for (const cmd of this.byKey.values()) {
      if (cmd.category === category) out.push(cmd);
    }
    return out;
  }
}

export const mySQLController = new MySQLController();
export default mySQLController;
