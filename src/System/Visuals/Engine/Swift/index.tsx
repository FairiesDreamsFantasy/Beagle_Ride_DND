/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { SwiftConfig, DEFAULT_SWIFT_CONFIG } from "./General/index";

export interface AspectFitRect {
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
}

/**
 * Aspect-Fit Viewport Geometry & Hermite Smoothstep Controller.
 */
export class SwiftController {
  private config: SwiftConfig = { ...DEFAULT_SWIFT_CONFIG };

  public getStatus() {
    return { module: "Swift", active: true, config: this.config };
  }

  public smoothstep(edge0: number, edge1: number, x: number): number {
    const span = Math.max(1e-6, edge1 - edge0);
    const t = Math.max(0, Math.min(1, (x - edge0) / span));
    return t * t * (3 - 2 * t);
  }

  public computeAspectFit(
    sourceW: number,
    sourceH: number,
    targetW: number,
    targetH: number
  ): AspectFitRect {
    if (sourceW <= 0 || sourceH <= 0 || targetW <= 0 || targetH <= 0) {
      return { x: 0, y: 0, width: 0, height: 0, scale: 0 };
    }
    const scale = Math.min(targetW / sourceW, targetH / sourceH);
    const width = sourceW * scale;
    const height = sourceH * scale;
    return {
      x: (targetW - width) * 0.5,
      y: (targetH - height) * 0.5,
      width,
      height,
      scale,
    };
  }
}

export const swiftController = new SwiftController();
export default swiftController;
