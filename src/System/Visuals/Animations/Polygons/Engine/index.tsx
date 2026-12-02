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
import { PolygonsAssemblyKernels } from './Assembly/index';

export const PolygonsEngine = {
  C: CEngine,
  CPP: CPPEngine,
  CSharp: CSharpEngine,
  WebAssembly: WebAssemblyEngine,
  Python: PythonEngine,
  Assembly: PolygonsAssemblyKernels,

  signedTriangleArea(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
    return PythonEngine.signedTriangleArea2D(ax, ay, bx, by, cx, cy);
  }
};

export default PolygonsEngine;
