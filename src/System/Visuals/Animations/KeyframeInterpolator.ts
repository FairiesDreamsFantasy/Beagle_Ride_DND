/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * src/System/Visuals/Animations/KeyframeInterpolator.ts
 * Zero-allocation spline, angular shortest-arc, and analytical spring-damper
 * animation interpolation kernels.
 */

export interface SpringState {
  value: number;
  velocity: number;
}

export const KeyframeInterpolator = {
  lerp(a: number, b: number, t: number): number {
    const ct = t < 0 ? 0 : t > 1 ? 1 : t;
    return a + (b - a) * ct;
  },

  inverseLerp(a: number, b: number, value: number): number {
    if (Math.abs(b - a) <= 1e-12) return 0;
    const t = (value - a) / (b - a);
    return t < 0 ? 0 : t > 1 ? 1 : t;
  },

  smoothstep(edge0: number, edge1: number, x: number): number {
    const t = this.inverseLerp(edge0, edge1, x);
    return t * t * (3 - 2 * t);
  },

  smootherstep(edge0: number, edge1: number, x: number): number {
    const t = this.inverseLerp(edge0, edge1, x);
    return t * t * t * (t * (t * 6 - 15) + 10);
  },

  /**
   * Shortest-arc angular interpolation in degrees [0..360).
   */
  lerpAngleDeg(fromDeg: number, toDeg: number, t: number): number {
    const ct = t < 0 ? 0 : t > 1 ? 1 : t;
    let delta = ((toDeg - fromDeg + 540) % 360) - 180;
    if (delta < -180) delta += 360;
    return (fromDeg + delta * ct + 360) % 360;
  },

  /**
   * Uniform Catmull-Rom cubic spline evaluation through p0, p1, p2, p3 at t in [0, 1].
   */
  catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
    const ct = t < 0 ? 0 : t > 1 ? 1 : t;
    const t2 = ct * ct;
    const t3 = t2 * ct;
    return (
      0.5 *
      (2 * p1 +
        (-p0 + p2) * ct +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
    );
  },

  /**
   * Cubic Hermite spline evaluation with explicit endpoint tangents m0, m1.
   */
  cubicHermite(p0: number, m0: number, p1: number, m1: number, t: number): number {
    const ct = t < 0 ? 0 : t > 1 ? 1 : t;
    const t2 = ct * ct;
    const t3 = t2 * ct;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + ct;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1;
  },

  /**
   * Analytical critically damped spring-damper step (unconditionally stable for any dt).
   */
  stepCriticallyDampedInto(
    state: SpringState,
    target: number,
    omegaRadPerSec: number,
    dtSec: number
  ): SpringState {
    const safeDt = dtSec > 0 ? dtSec : 0;
    const omega = omegaRadPerSec > 0.01 ? omegaRadPerSec : 0.01;
    const x0 = state.value - target;
    const v0 = state.velocity;
    const expTerm = Math.exp(-omega * safeDt);
    const c2 = v0 + omega * x0;
    state.value = target + (x0 + c2 * safeDt) * expTerm;
    state.velocity = (v0 - omega * c2 * safeDt) * expTerm;
    return state;
  }
};

export default KeyframeInterpolator;
