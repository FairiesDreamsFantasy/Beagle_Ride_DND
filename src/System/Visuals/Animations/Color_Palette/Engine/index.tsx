/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './Assembly/C/index';
export * from './Assembly/CPP/index';
export * from './Assembly/CSharp/index';
import { CEngine } from './Assembly/C/index';
import { CPPEngine } from './Assembly/CPP/index';
import { CSharpEngine } from './Assembly/CSharp/index';
import { WebAssemblyEngine } from './Assembly/Web_Assembly/index';
import { PythonEngine } from './Python/index';
import { ColorPaletteAssemblyKernels } from './Assembly/index';

export * from './Assembly/Web_Assembly/index';
export * from './Python/index';

export const ColorPaletteEngine = {
  C: CEngine,
  CPP: CPPEngine,
  CSharp: CSharpEngine,
  WebAssembly: WebAssemblyEngine,
  Python: PythonEngine,
  Assembly: ColorPaletteAssemblyKernels,

  packABGR32(r: number, g: number, b: number, a: number = 255): number {
    return WebAssemblyEngine.packABGR32(r, g, b, a);
  }
};

export default ColorPaletteEngine;
