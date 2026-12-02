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
import { MonochromeAssemblyKernels } from './Assembly/index';

export const MonochromeEngine = {
  C: CEngine,
  CPP: CPPEngine,
  CSharp: CSharpEngine,
  WebAssembly: WebAssemblyEngine,
  Python: PythonEngine,
  Assembly: MonochromeAssemblyKernels,

  computeLuminance(color32: number): number {
    return WebAssemblyEngine.computeRec601Luminance(color32);
  }
};

export default MonochromeEngine;
