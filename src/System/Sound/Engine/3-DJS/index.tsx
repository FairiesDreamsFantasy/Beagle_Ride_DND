/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { ThreeJSConfig, DEFAULT_THREEJS_CONFIG } from "./General/index";

export interface SpatialAudioSolution {
  distanceFeet: number;
  attenuation: number;
  leftGain: number;
  rightGain: number;
  azimuthRad: number;
}

/**
 * Spatial 3D Acoustic & Equal-Power Stereo Panning Controller.
 */
export class ThreeJSController {
  private config: ThreeJSConfig = { ...DEFAULT_THREEJS_CONFIG };

  public getStatus() {
    return { module: "ThreeJS", active: true, config: this.config };
  }

  /**
   * Computes inverse-distance attenuation and equal-power stereo panning
   * relative to listener position and forward yaw angle (radians).
   */
  public computeSpatialAudio(
    listenerX: number,
    listenerZ: number,
    listenerYawRad: number,
    sourceX: number,
    sourceZ: number,
    referenceDistanceFt: number = 20,
    maxDistanceFt: number = 400
  ): SpatialAudioSolution {
    const dx = sourceX - listenerX;
    const dz = sourceZ - listenerZ;
    const distanceFeet = Math.hypot(dx, dz);

    const ref = Math.max(1e-3, referenceDistanceFt);
    const maxDist = Math.max(ref + 1, maxDistanceFt);
    const clampedDist = Math.min(maxDist, Math.max(ref, distanceFeet));
    const attenuation = Math.max(0, 1 - (clampedDist - ref) / (maxDist - ref));

    // Listener forward vector (sin(yaw), cos(yaw)), right vector (cos(yaw), -sin(yaw))
    const rightX = Math.cos(listenerYawRad);
    const rightZ = -Math.sin(listenerYawRad);
    const fwdX = Math.sin(listenerYawRad);
    const fwdZ = Math.cos(listenerYawRad);

    const rightProj = dx * rightX + dz * rightZ;
    const fwdProj = dx * fwdX + dz * fwdZ;
    const azimuthRad = Math.atan2(rightProj, fwdProj);

    // Equal-power stereo panning law: pan in [-1, 1] -> angle in [0, pi/2]
    const pan = distanceFeet < 1e-4 ? 0 : Math.max(-1, Math.min(1, rightProj / distanceFeet));
    const panAngle = (pan + 1) * (Math.PI * 0.25);
    const leftGain = Math.cos(panAngle) * attenuation;
    const rightGain = Math.sin(panAngle) * attenuation;

    return {
      distanceFeet,
      attenuation,
      leftGain,
      rightGain,
      azimuthRad,
    };
  }
}

export const threeJSController = new ThreeJSController();
export default threeJSController;
