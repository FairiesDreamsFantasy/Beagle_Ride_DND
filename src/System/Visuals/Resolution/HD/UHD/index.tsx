/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Ultra High-Definition (UHD) Visuals Module (3840x2160).
 */
export const UHDVisualsModule = {
  id: 'UHD' as const,
  resolution: '4K',
  width: 3840,
  height: 2160,
  aspectRatio: 16 / 9,
  hdr: true,
  refreshRate: 120,
  mipLevel: 3,

  virtualizeForBudget(maxPhysicalPixels: number = 230400): { width: number; height: number; virtualScale: number } {
    const total = 3840 * 2160;
    if (total <= maxPhysicalPixels) {
      return { width: 3840, height: 2160, virtualScale: 1.0 };
    }
    const ratio = Math.sqrt(maxPhysicalPixels / total);
    return {
      width: Math.max(160, Math.floor(3840 * ratio)),
      height: Math.max(90, Math.floor(2160 * ratio)),
      virtualScale: ratio
    };
  }
};

export default UHDVisualsModule;
