/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from './C/index';
export * from './CPP/index';
export * from './CSharp/index';
export * from './Web_Assembly/index';

import { CEngine } from './C/index';
import { CPPEngine } from './CPP/index';
import { CSharpEngine } from './CSharp/index';
import { WebAssemblyEngine } from './Web_Assembly/index';

export const ColorPaletteAssemblyKernels = {
  domain: 'Visuals/Animations/Color_Palette',
  C: CEngine,
  CPP: CPPEngine,
  CSharp: CSharpEngine,
  WebAssembly: WebAssemblyEngine
};

export default ColorPaletteAssemblyKernels;
