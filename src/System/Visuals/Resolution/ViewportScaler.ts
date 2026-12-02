/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * src/System/Visuals/Resolution/ViewportScaler.ts
 * Pure mathematical viewport projection, aspect-preserving containment,
 * integer pixel-art scaling, and mip-level selection.
 */

export interface ViewportBounds {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  uniformScale: number;
  aspectRatio: number;
  isLetterboxed: boolean;
  isPillarboxed: boolean;
}

export interface BackingBufferDimensions {
  width: number;
  height: number;
  dprApplied: number;
  pixelCount: number;
  virtualScaleX: number;
  virtualScaleY: number;
}

export const ViewportScaler = {
  /**
   * Computes exact aspect-preserving contain bounds inside an arbitrary container.
   */
  computeContainViewport(
    containerWidth: number,
    containerHeight: number,
    targetWidth: number = 320,
    targetHeight: number = 180
  ): ViewportBounds {
    const safeCW = Math.max(1, containerWidth);
    const safeCH = Math.max(1, containerHeight);
    const safeTW = Math.max(1, targetWidth);
    const safeTH = Math.max(1, targetHeight);

    const containerRatio = safeCW / safeCH;
    const targetRatio = safeTW / safeTH;

    let width: number;
    let height: number;
    let isLetterboxed = false;
    let isPillarboxed = false;

    if (containerRatio > targetRatio) {
      height = Math.floor(safeCH);
      width = Math.max(1, Math.floor(height * targetRatio));
      isPillarboxed = width < safeCW;
    } else {
      width = Math.floor(safeCW);
      height = Math.max(1, Math.floor(width / targetRatio));
      isLetterboxed = height < safeCH;
    }

    const offsetX = Math.floor((safeCW - width) * 0.5);
    const offsetY = Math.floor((safeCH - height) * 0.5);
    const scaleX = width / safeTW;
    const scaleY = height / safeTH;

    return {
      width,
      height,
      offsetX,
      offsetY,
      scaleX,
      scaleY,
      uniformScale: scaleX < scaleY ? scaleX : scaleY,
      aspectRatio: width / height,
      isLetterboxed,
      isPillarboxed
    };
  },

  /**
   * Computes crisp nearest-integer scale factor for retro pixel-art presentation.
   */
  computeIntegerScaleFactor(
    containerWidth: number,
    containerHeight: number,
    baseWidth: number = 320,
    baseHeight: number = 180
  ): number {
    const sx = Math.floor(Math.max(1, containerWidth) / Math.max(1, baseWidth));
    const sy = Math.floor(Math.max(1, containerHeight) / Math.max(1, baseHeight));
    return Math.max(1, sx < sy ? sx : sy);
  },

  /**
   * Computes even-aligned physical backing store dimensions bounded by maxPhysicalPixels.
   */
  computeDpiAlignedBuffer(
    cssWidth: number,
    cssHeight: number,
    devicePixelRatio: number = 1,
    maxPhysicalPixels: number = 129600
  ): BackingBufferDimensions {
    const safeDpr = Math.max(0.5, Math.min(4, devicePixelRatio));
    const safeW = Math.max(120, Math.floor(cssWidth * safeDpr));
    const safeH = Math.max(90, Math.floor(cssHeight * safeDpr));
    const rawPixels = safeW * safeH;
    const scale = rawPixels > maxPhysicalPixels ? Math.sqrt(maxPhysicalPixels / rawPixels) : 1.0;

    let width = Math.max(160, Math.floor(safeW * scale)) & ~1;
    let height = Math.max(90, Math.floor(safeH * scale)) & ~1;

    while (width * height > maxPhysicalPixels && width > 160 && height > 90) {
      height = (height - 2) & ~1;
      width = Math.max(160, Math.floor((height * safeW) / safeH) & ~1);
    }

    return {
      width,
      height,
      dprApplied: safeDpr,
      pixelCount: width * height,
      virtualScaleX: width / 320,
      virtualScaleY: height / 180
    };
  },

  /**
   * Selects mipmap level floor(log2(sourceDimension / targetDimension)) clamped >= 0.
   */
  selectMipLevel(sourceDimension: number, targetDimension: number): number {
    if (sourceDimension <= targetDimension || targetDimension <= 0) return 0;
    return Math.max(0, Math.floor(Math.log2(sourceDimension / targetDimension)));
  }
};

export default ViewportScaler;
