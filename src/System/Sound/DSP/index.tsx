/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './General/index';

import { calculateHighPassCoefficients } from './General/index';
import { soundAssemblyWebAssemblyController } from '../Engine/Assembly/Web_Assembly/index';
import { soundAssemblyCController } from '../Engine/Assembly/C/index';

/**
 * Digital Signal Processing Engine.
 * Executes DC-blocking high-pass filtering, linear gain scaling, and soft-knee limiting
 * via the compiled native WebAssembly audio DSP kernel with fixed-point C gain fallback.
 */
export class DSPEngine {
  private lastX1 = 0;
  private lastY1 = 0;

  public process(input: Float32Array, gain: number = 1.0, sampleRate: number = 48000): Float32Array {
    if (!input || input.length === 0) return input;
    const output = new Float32Array(input.length);
    const hp = calculateHighPassCoefficients(20, sampleRate, 0.707);
    const r = Math.min(0.999, Math.max(0.9, 1 - (hp.a0 - 1)));

    // Primary execution path: compiled native WebAssembly linear-memory DSP kernel
    if (soundAssemblyWebAssemblyController.processDcBlockAndLimitInto(input, output, gain, r)) {
      return output;
    }

    // Deterministic TypeScript + C fixed-point fallback
    let x1 = this.lastX1;
    let y1 = this.lastY1;
    for (let i = 0; i < input.length; i++) {
      const x = input[i];
      const y = x - x1 + r * y1;
      x1 = x;
      y1 = y;
      output[i] = y;
    }
    this.lastX1 = x1;
    this.lastY1 = y1;
    soundAssemblyCController.applyGain(output, gain);
    for (let i = 0; i < output.length; i++) {
      const s = output[i];
      if (s > 1 || s < -1) {
        output[i] = Math.tanh(s);
      }
    }
    return output;
  }

  public measureRmsPeak(samples: Float32Array): { rms: number; peak: number } {
    return soundAssemblyWebAssemblyController.measureRmsPeak(samples);
  }

  public reset(): void {
    this.lastX1 = 0;
    this.lastY1 = 0;
    soundAssemblyWebAssemblyController.resetDspState();
  }
}

export const dspEngine = new DSPEngine();
