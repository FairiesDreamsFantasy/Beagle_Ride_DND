/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { CSVConfig, DEFAULT_CSV_CONFIG } from "./General/index";

export interface KeyBindingRow {
  action: string;
  keyCode: string;
  modifier: string;
}

/**
 * CSV Key-Binding Serialization Controller.
 * Parses and formats RFC 4180 key-binding profiles.
 */
export class CSVController {
  private config: CSVConfig = { ...DEFAULT_CSV_CONFIG };

  public getStatus() {
    return { module: "CSV", active: true, config: this.config };
  }

  public exportBindings(bindings: readonly KeyBindingRow[]): string {
    const header = "action,keyCode,modifier";
    const rows = bindings.map(b => `${b.action},${b.keyCode},${b.modifier}`);
    return [header, ...rows].join("\n");
  }

  public importBindings(csv: string): KeyBindingRow[] {
    const lines = csv.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const out: KeyBindingRow[] = [];
    for (let i = 0; i < lines.length; i++) {
      if (i === 0 && lines[i].toLowerCase().startsWith("action,")) continue;
      const parts = lines[i].split(",");
      if (parts.length >= 2) {
        out.push({ action: parts[0], keyCode: parts[1], modifier: parts[2] ?? "NONE" });
      }
    }
    return out;
  }
}

export const cSVController = new CSVController();
export default cSVController;
