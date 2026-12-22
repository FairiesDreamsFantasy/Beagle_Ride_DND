/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { ThreeJSConfig, DEFAULT_THREEJS_CONFIG } from "./General/index";

/**
 * ThreeJS Spatial & Matrix Engine Controller.
 * Provides deterministic 4x4 column-major transforms, perspective projection, and cross-product normals.
 */
export class ThreeJSController {
  private config: ThreeJSConfig = { ...DEFAULT_THREEJS_CONFIG };

  public getStatus() {
    return { module: "ThreeJS", active: true, config: this.config };
  }

  public multiplyMat4Into(out16: Float32Array, a: Float32Array, b: Float32Array): Float32Array {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4];
      const b1 = b[c * 4 + 1];
      const b2 = b[c * 4 + 2];
      const b3 = b[c * 4 + 3];
      out16[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out16[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out16[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out16[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out16;
  }

  public projectPoint(x: number, y: number, z: number, focalLength: number, cx: number, cy: number): { x: number; y: number; depth: number; visible: boolean } {
    if (z <= 0.1) return { x: 0, y: 0, depth: z, visible: false };
    const invZ = focalLength / z;
    return { x: cx + x * invZ, y: cy - y * invZ, depth: z, visible: true };
  }

  public computeFaceNormal(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number
  ): { nx: number; ny: number; nz: number } {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return { nx: 0, ny: 1, nz: 0 };
    const inv = 1 / len;
    return { nx: nx * inv, ny: ny * inv, nz: nz * inv };
  }
}

export const threeJSController = new ThreeJSController();
export default threeJSController;
