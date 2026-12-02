/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * src/System/Visuals/Resolution/PixelBudget.ts
 * Deterministic framebuffer memory budgeting, WebAssembly 64 KiB page alignment,
 * and hysteresis-stabilized dynamic resolution scaling.
 */

export interface FramebufferFootprint {
  width: number;
  height: number;
  pixelCount: number;
  rgbaBytes: number;
  depthBytes: number;
  doubleBufferBytes: number;
  wasmPages: number;
  alignedBytes: number;
  withinBudget: boolean;
}

export interface ResolutionTierCandidate {
  id: string;
  width: number;
  height: number;
  pixelCount: number;
  vramBytes: number;
}

const WASM_PAGE_BYTES = 65536;

const STANDARD_TIERS: readonly ResolutionTierCandidate[] = [
  { id: 'ULTRA_LOW', width: 160, height: 90, pixelCount: 14400, vramBytes: 57600 },
  { id: 'VERY_LOW', width: 256, height: 144, pixelCount: 36864, vramBytes: 147456 },
  { id: 'RETRO_PIXEL', width: 320, height: 180, pixelCount: 57600, vramBytes: 230400 },
  { id: 'OPTIMAL_129K', width: 480, height: 270, pixelCount: 129600, vramBytes: 518400 },
  { id: 'SD', width: 640, height: 360, pixelCount: 230400, vramBytes: 921600 },
  { id: 'MEDIUM_HIGH', width: 960, height: 540, pixelCount: 518400, vramBytes: 2073600 },
  { id: 'VERY_HIGH', width: 1280, height: 720, pixelCount: 921600, vramBytes: 3686400 },
  { id: 'HD', width: 1920, height: 1080, pixelCount: 2073600, vramBytes: 8294400 }
];

export const PixelBudgetAllocator = {
  wasmPageBytes: WASM_PAGE_BYTES,
  optimalPixelCeiling: 129600,

  /**
   * Computes exact RGBA32 + optional Float32 depth buffer memory layout and Wasm page alignment.
   */
  computeFootprint(
    width: number,
    height: number,
    includeDepthBuffer: boolean = false,
    doubleBuffered: boolean = false,
    maxBudgetBytes: number = 524288
  ): FramebufferFootprint {
    const safeW = Math.max(1, Math.floor(width));
    const safeH = Math.max(1, Math.floor(height));
    const pixelCount = safeW * safeH;
    const rgbaBytes = pixelCount * 4;
    const depthBytes = includeDepthBuffer ? pixelCount * 4 : 0;
    const totalPerFrame = rgbaBytes + depthBytes;
    const doubleBufferBytes = doubleBuffered ? totalPerFrame * 2 : totalPerFrame;
    const wasmPages = Math.max(1, Math.ceil(doubleBufferBytes / WASM_PAGE_BYTES));
    const alignedBytes = wasmPages * WASM_PAGE_BYTES;

    return {
      width: safeW,
      height: safeH,
      pixelCount,
      rgbaBytes,
      depthBytes,
      doubleBufferBytes,
      wasmPages,
      alignedBytes,
      withinBudget: doubleBufferBytes <= maxBudgetBytes
    };
  },

  /**
   * Selects the highest-clarity 16:9 tier whose pixel count stays within maxPhysicalPixels.
   */
  selectOptimalTierForBudget(maxPhysicalPixels: number = 129600): ResolutionTierCandidate {
    let best = STANDARD_TIERS[0];
    for (let i = 1; i < STANDARD_TIERS.length; i++) {
      if (STANDARD_TIERS[i].pixelCount <= maxPhysicalPixels) {
        best = STANDARD_TIERS[i];
      } else {
        break;
      }
    }
    return best;
  },

  /**
   * Evaluates bounded [0.5 .. 1.0] dynamic resolution scale with hysteresis deadband.
   */
  computeHysteresisQualityScale(
    emaFrameMs: number,
    currentScale: number,
    lowThresholdMs: number = 10.5,
    highThresholdMs: number = 20.0
  ): number {
    let next = currentScale;
    if (emaFrameMs > highThresholdMs) {
      next = currentScale - 0.1;
    } else if (emaFrameMs < lowThresholdMs) {
      next = currentScale + 0.05;
    }
    if (next < 0.5) return 0.5;
    if (next > 1.0) return 1.0;
    return Number(next.toFixed(3));
  }
};

export default PixelBudgetAllocator;
