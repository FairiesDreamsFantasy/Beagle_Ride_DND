/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { CSVConfig, DEFAULT_CSV_CONFIG } from "./General/index";

export interface ResolutionPresetRow {
  label: string;
  width: number;
  height: number;
  pixelScale: number;
}

/**
 * Resolution & Palette Table CSV Serialization Controller.
 */
export class CSVController {
  private config: CSVConfig = { ...DEFAULT_CSV_CONFIG };

  public getStatus() {
    return { module: "CSV", active: true, config: this.config };
  }

  public parseResolutionTable(csvText: string): ResolutionPresetRow[] {
    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) return [];
    const rows: ResolutionPresetRow[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const cols = line.split(",").map(c => c.trim());
      if (cols.length < 4) continue;
      const width = Number(cols[1]) | 0;
      const height = Number(cols[2]) | 0;
      const pixelScale = Number(cols[3]);
      if (width <= 0 || height <= 0 || !Number.isFinite(pixelScale) || pixelScale <= 0) {
        continue;
      }
      rows.push({
        label: cols[0],
        width,
        height,
        pixelScale,
      });
    }
    return rows;
  }

  public serializeResolutionTable(rows: ResolutionPresetRow[]): string {
    const header = "label,width,height,pixelScale";
    const body = rows.map(r => `${r.label},${r.width},${r.height},${r.pixelScale.toFixed(2)}`);
    return [header, ...body].join("\n");
  }
}

export const cSVController = new CSVController();
export default cSVController;
