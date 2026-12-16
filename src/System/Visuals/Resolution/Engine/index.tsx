/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './Assembly/C/index';
export * from './Assembly/CPP/index';
export * from './Assembly/CSharp/index';
export * from './Assembly/Web_Assembly/index';
export * from './Python/index';

import { CEngine } from './Assembly/C/index';
import { CPPEngine } from './Assembly/CPP/index';
import { CSharpEngine } from './Assembly/CSharp/index';
import { WebAssemblyEngine } from './Assembly/Web_Assembly/index';
import { PythonEngine } from './Python/index';
import { ResolutionAssemblyKernels } from './Assembly/index';

/**
 * Unified Resolution Engine Facade.
 * Coordinates fixed-point grid snapping, WebAssembly page alignment, and viewport clamping.
 */
export const ResolutionEngine = {
  C: CEngine,
  CPP: CPPEngine,
  CSharp: CSharpEngine,
  WebAssembly: WebAssemblyEngine,
  Python: PythonEngine,
  Assembly: ResolutionAssemblyKernels,

  alignFramebufferBytes(width: number, height: number, bytesPerPixel: number = 4): { rawBytes: number; alignedBytes: number; wasmPages: number } {
    const rawBytes = Math.max(1, width | 0) * Math.max(1, height | 0) * Math.max(1, bytesPerPixel | 0);
    const alignedBytes = WebAssemblyEngine.alignBytes(rawBytes, 64);
    const wasmPages = WebAssemblyEngine.computePageCount(alignedBytes);
    return { rawBytes, alignedBytes, wasmPages };
  },

  quantizeViewportCoordinate(coord: number, gridUnit: number = CEngine.defaultUnit): number {
    return CEngine.snapToGrid(coord, gridUnit);
  },

  resetScratch(): void {
    CEngine.resetScratch();
  }
};

export default ResolutionEngine;
