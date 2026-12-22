/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { CotlinConfig, DEFAULT_COTLIN_CONFIG } from "./General/index";

/**
 * Null-Safe Amplitude, Decibel, and ADSR Envelope Controller.
 */
export class CotlinController {
  private config: CotlinConfig = { ...DEFAULT_COTLIN_CONFIG };

  public getStatus() {
    return { module: "Cotlin", active: true, config: this.config };
  }

  public coerceGain(value: number | null | undefined, fallback: number = 0): number {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return Math.max(0, Math.min(1, fallback));
    }
    return Math.max(0, Math.min(1, value));
  }

  /**
   * Computes ADSR envelope amplitude at elapsed time t (seconds) after note-on,
   * with optional note-off release timestamp.
   */
  public evaluateADSR(
    tSec: number,
    attackSec: number,
    decaySec: number,
    sustainLevel: number,
    releaseSec: number,
    releaseAtSec: number | null = null
  ): number {
    if (tSec < 0) return 0;
    const sustain = this.coerceGain(sustainLevel, 0.7);
    const atk = Math.max(1e-4, attackSec);
    const dec = Math.max(1e-4, decaySec);
    const rel = Math.max(1e-4, releaseSec);

    if (releaseAtSec !== null && tSec >= releaseAtSec) {
      const preReleaseLevel =
        releaseAtSec < atk
          ? releaseAtSec / atk
          : releaseAtSec < atk + dec
          ? 1 - ((releaseAtSec - atk) / dec) * (1 - sustain)
          : sustain;
      const relElapsed = tSec - releaseAtSec;
      return Math.max(0, preReleaseLevel * (1 - relElapsed / rel));
    }

    if (tSec < atk) return tSec / atk;
    if (tSec < atk + dec) return 1 - ((tSec - atk) / dec) * (1 - sustain);
    return sustain;
  }
}

export const cotlinController = new CotlinController();
export default cotlinController;
