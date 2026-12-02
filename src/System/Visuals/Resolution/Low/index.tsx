/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LowResolutionEngine } from './Engine/index';

/**
 * Low Resolution Preset (640x360) with retro pixel scale virtualization.
 */
export const LowResolution = {
  id: 'LOW' as const,
  label: 'Low' as const,
  width: 640,
  height: 360,
  aspectRatio: 16 / 9,
  scaleFactor: 2,
  mipLevel: 0,
  aliasing: true,
  Engine: LowResolutionEngine,

  virtualizeForBudget(maxPhysicalPixels: number = 230400): { width: number; height: number; virtualScale: number } {
    const total = 640 * 360;
    if (total <= maxPhysicalPixels) {
      return { width: 640, height: 360, virtualScale: 1.0 };
    }
    const ratio = Math.sqrt(maxPhysicalPixels / total);
    return {
      width: Math.max(160, Math.floor(640 * ratio)),
      height: Math.max(90, Math.floor(360 * ratio)),
      virtualScale: ratio
    };
  }
};

export default LowResolution;
