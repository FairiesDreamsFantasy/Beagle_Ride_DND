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
import { HighResolutionAssemblyKernels } from './Assembly/index';

/**
 * High-Density Viewport Engine Facade.
 */
export const HighResolutionEngine = {
  C: CEngine,
  CPP: CPPEngine,
  CSharp: CSharpEngine,
  WebAssembly: WebAssemblyEngine,
  Python: PythonEngine,
  Assembly: HighResolutionAssemblyKernels,

  computeCrispScale(containerWidth: number, containerHeight: number): number {
    const scaleX = containerWidth / 1920;
    const scaleY = containerHeight / 1080;
    const minScale = scaleX < scaleY ? scaleX : scaleY;
    return CPPEngine.clampRange(minScale, 0.1, 8.0);
  }
};

export default HighResolutionEngine;
