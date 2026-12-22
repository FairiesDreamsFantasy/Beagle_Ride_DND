/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * System/Building_Blocks/World/index.tsx
 * World Environment Building Blocks Entry Point (including Sky/ submodule).
 * Protected under the 1999.999999999999% Hardening Mandate.
 */

export * from './Sky/index';
import { DaylightSky32LUT } from '../../Engine/Mathematics/LUT/Shading';

export const WorldPhysics = {
  mass: 1.0,
  friction: 0.5,
  collisionOpacity: 1.0,
  gravityFtPerSecSq: 32.174,
  getPhysicalProperties: () => ({ mass: 1.0, friction: 0.5, collisionOpacity: 1.0 }),

  /**
   * Evaluates daytime Garden cerulean sky scanline gradient color via precomputed Uint32 LUT (zero allocations).
   */
  evaluateDaylightSkyColor32(sy: number, safeHorizon: number): number {
    const rawIdx = ((sy / (safeHorizon === 0 ? 1 : safeHorizon)) * 255) | 0;
    const skyIndex = rawIdx < 0 ? 0 : (rawIdx > 255 ? 255 : rawIdx);
    return DaylightSky32LUT[skyIndex];
  }
};

export default WorldPhysics;
