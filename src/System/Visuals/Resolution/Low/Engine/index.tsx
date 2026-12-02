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
import { LowResolutionAssemblyKernels } from './Assembly/index';

/**
 * Low-Power Retro Viewport Engine Facade.
 */
export const LowResolutionEngine = {
  C: CEngine,
  CPP: CPPEngine,
  CSharp: CSharpEngine,
  WebAssembly: WebAssemblyEngine,
  Python: PythonEngine,
  Assembly: LowResolutionAssemblyKernels,

  computeRetroPixelScale(containerWidth: number, containerHeight: number): number {
    const scaleX = Math.floor(containerWidth / 320);
    const scaleY = Math.floor(containerHeight / 180);
    return Math.max(1, scaleX < scaleY ? scaleX : scaleY);
  }
};

export default LowResolutionEngine;
