/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { RustConfig, DEFAULT_RUST_CONFIG } from "./General/index";

export type SoundMixResult<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * Deterministic Ownership-Safe PCM Voice Mixer Controller.
 */
export class RustController {
  private config: RustConfig = { ...DEFAULT_RUST_CONFIG };

  public getStatus() {
    return { module: "Rust", active: true, config: this.config };
  }

  /**
   * Mixes source PCM buffer into destination PCM buffer with soft-clipping guard
   * and explicit bounds validation.
   */
  public mixInto(
    dst: Float32Array,
    src: Float32Array,
    gain: number
  ): SoundMixResult<number> {
    if (!Number.isFinite(gain) || gain < 0) {
      return { ok: false, error: "InvalidGain" };
    }
    if (src.length === 0 || dst.length === 0) {
      return { ok: false, error: "EmptyBuffer" };
    }

    const len = Math.min(dst.length, src.length);
    for (let i = 0; i < len; i++) {
      const mixed = dst[i] + src[i] * gain;
      dst[i] = Math.max(-1, Math.min(1, mixed));
    }
    return { ok: true, value: len };
  }
}

export const rustController = new RustController();
export default rustController;
