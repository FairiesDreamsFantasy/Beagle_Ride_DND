/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { BasicConfig, DEFAULT_BASIC_CONFIG } from "./General/index";

/**
 * Stepped Frequency & Sequential Tone Register Controller.
 */
export class BasicController {
  private config: BasicConfig = { ...DEFAULT_BASIC_CONFIG };
  private registers: Float64Array = new Float64Array(16);

  public getStatus() {
    return { module: "Basic", active: true, config: this.config };
  }

  public setRegister(slot: number, value: number): void {
    if (slot >= 0 && slot < this.registers.length && Number.isFinite(value)) {
      this.registers[slot] = value;
    }
  }

  public getRegister(slot: number): number {
    return slot >= 0 && slot < this.registers.length ? this.registers[slot] : 0;
  }

  /**
   * Computes 12-TET equal-temperament frequency (Hz) from MIDI note index (A4=69 -> 440Hz).
   */
  public midiToHz(midiNote: number, tuningA4Hz: number = 440): number {
    return tuningA4Hz * Math.pow(2, (midiNote - 69) / 12);
  }

  /**
   * Synthesizes a stepped square-wave PCM block for classic chiptune feedback.
   */
  public renderSteppedSquare(
    frequencyHz: number,
    sampleRateHz: number,
    sampleCount: number,
    amplitude: number = 0.25
  ): Float32Array {
    const count = Math.max(0, sampleCount | 0);
    const out = new Float32Array(count);
    const sr = Math.max(1, sampleRateHz);
    const freq = Math.max(1, frequencyHz);
    const amp = Math.max(0, Math.min(1, amplitude));
    for (let i = 0; i < count; i++) {
      const phase = ((i * freq) / sr) % 1;
      out[i] = phase < 0.5 ? amp : -amp;
    }
    return out;
  }
}

export const basicController = new BasicController();
export default basicController;
