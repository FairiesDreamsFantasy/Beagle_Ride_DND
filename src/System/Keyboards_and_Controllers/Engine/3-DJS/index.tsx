/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { ThreeJSConfig, DEFAULT_THREEJS_CONFIG } from "./General/index";

/**
 * ThreeJS Controller (6-DOF / Orbit Input Vector Mapper).
 * Maps normalized keyboard/controller axes to yaw/pitch/forward directional vectors.
 */
export class ThreeJSController {
  private config: ThreeJSConfig = { ...DEFAULT_THREEJS_CONFIG };

  public getStatus() {
    return { module: "ThreeJS", active: true, config: this.config };
  }

  public mapAxesToDirectionVector(
    forwardAxis: number,
    strafeAxis: number,
    yawDeg: number
  ): { dx: number; dy: number } {
    const rad = (yawDeg * Math.PI) / 180;
    const cosY = Math.cos(rad);
    const sinY = Math.sin(rad);
    return {
      dx: sinY * forwardAxis + cosY * strafeAxis,
      dy: -cosY * forwardAxis + sinY * strafeAxis
    };
  }

  public applyRadialDeadzone(x: number, y: number, deadzone: number = 0.12): { x: number; y: number } {
    const mag = Math.hypot(x, y);
    if (mag <= deadzone || deadzone >= 1) return { x: 0, y: 0 };
    const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone)) / mag;
    return { x: x * scaled, y: y * scaled };
  }
}

export const threeJSController = new ThreeJSController();
export default threeJSController;
