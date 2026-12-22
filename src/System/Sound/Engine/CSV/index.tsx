/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { CSVConfig, DEFAULT_CSV_CONFIG } from "./General/index";

export interface SoundCuePreset {
  id: string;
  frequencyHz: number;
  durationSec: number;
  gain: number;
  waveform: string;
}

/**
 * Sound Cue Table CSV Serialization & Parsing Controller.
 */
export class CSVController {
  private config: CSVConfig = { ...DEFAULT_CSV_CONFIG };

  public getStatus() {
    return { module: "CSV", active: true, config: this.config };
  }

  public parseCueTable(csvText: string): SoundCuePreset[] {
    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) return [];
    const results: SoundCuePreset[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const cols = line.split(",").map(c => c.trim());
      if (cols.length < 5) continue;
      const frequencyHz = Number(cols[1]);
      const durationSec = Number(cols[2]);
      const gain = Number(cols[3]);
      if (!Number.isFinite(frequencyHz) || !Number.isFinite(durationSec) || !Number.isFinite(gain)) {
        continue;
      }
      results.push({
        id: cols[0],
        frequencyHz: Math.max(20, Math.min(20000, frequencyHz)),
        durationSec: Math.max(0.005, durationSec),
        gain: Math.max(0, Math.min(1, gain)),
        waveform: cols[4],
      });
    }
    return results;
  }

  public serializeCueTable(cues: SoundCuePreset[]): string {
    const header = "id,frequencyHz,durationSec,gain,waveform";
    const rows = cues.map(
      c => `${c.id},${c.frequencyHz.toFixed(2)},${c.durationSec.toFixed(4)},${c.gain.toFixed(3)},${c.waveform}`
    );
    return [header, ...rows].join("\n");
  }
}

export const cSVController = new CSVController();
export default cSVController;
