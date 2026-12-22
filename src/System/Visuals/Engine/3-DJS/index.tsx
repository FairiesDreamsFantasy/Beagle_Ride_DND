/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { ThreeJSConfig, DEFAULT_THREEJS_CONFIG } from "./General/index";

export interface ProjectedSpritePoint {
  screenX: number;
  screenY: number;
  scale: number;
  visible: boolean;
}

/**
 * 3D-to-2D Perspective Frustum & Screen-Space Projection Controller.
 */
export class ThreeJSController {
  private config: ThreeJSConfig = { ...DEFAULT_THREEJS_CONFIG };

  public getStatus() {
    return { module: "ThreeJS", active: true, config: this.config };
  }

  /**
   * Projects a camera-relative 3D coordinate into 2D virtual canvas space.
   */
  public projectCameraSpace(
    camX: number,
    camY: number,
    camZ: number,
    viewportWidth: number,
    viewportHeight: number,
    fovScale: number = 130,
    nearPlane: number = 0.5
  ): ProjectedSpritePoint {
    if (camZ <= nearPlane || !Number.isFinite(camZ)) {
      return { screenX: 0, screenY: 0, scale: 0, visible: false };
    }
    const invZ = 1 / camZ;
    const scale = fovScale * invZ;
    const screenX = viewportWidth * 0.5 + camX * scale;
    const screenY = viewportHeight * 0.5 - camY * scale;
    const margin = 128;
    const visible =
      screenX >= -margin &&
      screenX <= viewportWidth + margin &&
      screenY >= -margin &&
      screenY <= viewportHeight + margin;

    return { screenX, screenY, scale, visible };
  }
}

export const threeJSController = new ThreeJSController();
export default threeJSController;
