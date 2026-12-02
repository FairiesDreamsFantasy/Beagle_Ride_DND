/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * src/System/Visuals/Animations/ColorSpace32.ts
 * Zero-allocation little-endian ABGR32 (0xAABBGGRR) color math,
 * sRGB/gamma linearization, and fixed-point integer blending.
 */

export interface UnpackedRGBA {
  r: number;
  g: number;
  b: number;
  a: number;
}

export const ColorSpace32 = {
  /**
   * Packs 8-bit channels into unsigned little-endian ABGR32 word.
   */
  packABGR32(r: number, g: number, b: number, a: number = 255): number {
    return (
      (((a & 0xff) << 24) |
        ((b & 0xff) << 16) |
        ((g & 0xff) << 8) |
        (r & 0xff)) >>>
      0
    );
  },

  /**
   * Unpacks ABGR32 word into an existing UnpackedRGBA structure with zero heap allocation.
   */
  unpackABGR32Into(out: UnpackedRGBA, color32: number): UnpackedRGBA {
    out.r = color32 & 0xff;
    out.g = (color32 >>> 8) & 0xff;
    out.b = (color32 >>> 16) & 0xff;
    out.a = (color32 >>> 24) & 0xff;
    return out;
  },

  /**
   * IEC 61966-2-1 sRGB byte [0..255] -> linear light [0..1].
   */
  srgbByteToLinear(channelByte: number): number {
    const c = (channelByte < 0 ? 0 : channelByte > 255 ? 255 : channelByte) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  },

  /**
   * Linear light [0..1] -> IEC 61966-2-1 sRGB byte [0..255].
   */
  linearToSrgbByte(linear: number): number {
    const clamped = linear < 0 ? 0 : linear > 1 ? 1 : linear;
    const srgb =
      clamped <= 0.0031308
        ? clamped * 12.92
        : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
    return Math.round(srgb * 255) & 0xff;
  },

  /**
   * Integer fixed-point blend [0..256] between c1 and c2 without floating-point allocations.
   */
  blendFixed256(c1: number, c2: number, weight256: number): number {
    const w = weight256 < 0 ? 0 : weight256 > 256 ? 256 : weight256 | 0;
    const inv = 256 - w;
    const r = (((c1 & 0xff) * inv + (c2 & 0xff) * w) >> 8) & 0xff;
    const g = ((((c1 >>> 8) & 0xff) * inv + ((c2 >>> 8) & 0xff) * w) >> 8) & 0xff;
    const b = ((((c1 >>> 16) & 0xff) * inv + ((c2 >>> 16) & 0xff) * w) >> 8) & 0xff;
    const a = ((((c1 >>> 24) & 0xff) * inv + ((c2 >>> 24) & 0xff) * w) >> 8) & 0xff;
    return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  },

  /**
   * Modulates brightness of an ABGR32 pixel by fixed-point gain (256 = 1.0x).
   */
  modulateLuma32(color32: number, gain256: number): number {
    const g256 = gain256 < 0 ? 0 : gain256 | 0;
    const r = Math.min(255, ((color32 & 0xff) * g256) >> 8);
    const g = Math.min(255, (((color32 >>> 8) & 0xff) * g256) >> 8);
    const b = Math.min(255, (((color32 >>> 16) & 0xff) * g256) >> 8);
    const a = (color32 >>> 24) & 0xff;
    return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
};

export default ColorSpace32;
