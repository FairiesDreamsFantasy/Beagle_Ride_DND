/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WorldRegistry } from '../../Registry/Building_Blocks/World/index';

// Temple of Hayana Simple Room Set Generator
// Derived mathematically from WorldRegistry.rooms.TEMPLE (2000 x 2000 feet).
// Grid Pitch: 9 feet per cell (8 feet open floor, 1 foot stone masonry wall).
export const TEMPLE_CELL_PITCH_FT = 9;
export const TEMPLE_MAZE_SIZE = Math.floor(WorldRegistry.rooms.TEMPLE.width / TEMPLE_CELL_PITCH_FT); // 222
export const TEMPLE_MAZE_EXTENT_FT = TEMPLE_MAZE_SIZE * TEMPLE_CELL_PITCH_FT; // 1998
const MAZE_STRIDE = TEMPLE_MAZE_SIZE + 1; // 223
export const TEMPLE_H_WALL_BIT = 1;
export const TEMPLE_V_WALL_BIT = 2;

export interface TempleMazeData {
  wallBits: Uint8Array; // 223 x 223 packed bitfield (~48.6 KiB single contiguous buffer)
  stride: number;
}

export function generateTempleMaze(): TempleMazeData {
  const wallBits = new Uint8Array(MAZE_STRIDE * MAZE_STRIDE);
  wallBits.fill(TEMPLE_H_WALL_BIT | TEMPLE_V_WALL_BIT);

  const clearH = (cy: number, cx: number) => {
    wallBits[cy * MAZE_STRIDE + cx] &= ~TEMPLE_H_WALL_BIT;
  };
  const clearV = (cy: number, cx: number) => {
    wallBits[cy * MAZE_STRIDE + cx] &= ~TEMPLE_V_WALL_BIT;
  };
  const setH = (cy: number, cx: number, solid: boolean) => {
    const idx = cy * MAZE_STRIDE + cx;
    if (solid) wallBits[idx] |= TEMPLE_H_WALL_BIT;
    else wallBits[idx] &= ~TEMPLE_H_WALL_BIT;
  };
  const setV = (cy: number, cx: number, solid: boolean) => {
    const idx = cy * MAZE_STRIDE + cx;
    if (solid) wallBits[idx] |= TEMPLE_V_WALL_BIT;
    else wallBits[idx] &= ~TEMPLE_V_WALL_BIT;
  };

  // Helper to carve out an open rectangular chamber
  // x1, x2, y1, y2 are inclusive cell indices [0, TEMPLE_MAZE_SIZE]
  const carveRoom = (x1: number, x2: number, y1: number, y2: number) => {
    for (let cy = y1; cy <= y2; cy++) {
      for (let cx = x1; cx <= x2; cx++) {
        if (cx > x1) clearV(cy, cx);
        if (cy > y1) clearH(cy, cx);
      }
    }
  };

  // --- Carve out the Simple Set of 5 Grand Majestic Rooms ---
  // 1. North Entrance Hall (X: ~810 to 1188 ft, Y: ~9 to 360 ft)
  carveRoom(90, 132, 1, 40);
  // 2. Grand Central Sanctuary (X: ~540 to 1458 ft, Y: ~360 to 1260 ft)
  carveRoom(60, 162, 40, 140);
  // 3. West Hall of Wisdom (X: ~9 to 540 ft, Y: ~540 to 1080 ft)
  carveRoom(1, 60, 60, 120);
  // 4. East Gallery of Echoes (X: ~1458 to 1989 ft, Y: ~540 to 1080 ft)
  carveRoom(162, TEMPLE_MAZE_SIZE - 1, 60, 120);
  // 5. South Chamber of Quiet Reflection (X: ~675 to 1323 ft, Y: ~1260 to 1989 ft)
  carveRoom(75, 147, 140, TEMPLE_MAZE_SIZE - 1);

  // --- Connect the chambers with wide, unobstructed doorways ---
  // North Gate leading back to Front Porch derived from WorldRegistry.rooms.TEMPLE door geometry
  const templeSpec = WorldRegistry.rooms.TEMPLE;
  const gateCenterCell = Math.floor(templeSpec.doorCenterX / TEMPLE_CELL_PITCH_FT);
  const gateHalfCells = Math.max(2, Math.ceil(templeSpec.doorHalfWidth / TEMPLE_CELL_PITCH_FT));
  const gateMinCell = Math.max(1, gateCenterCell - gateHalfCells);
  const gateMaxCell = Math.min(TEMPLE_MAZE_SIZE - 1, gateCenterCell + gateHalfCells);

  for (let cx = gateMinCell; cx <= gateMaxCell; cx++) {
    clearH(0, cx);
    clearH(1, cx);
    if (cx > gateMinCell) clearV(0, cx);
    if (cx > gateMinCell) clearV(1, cx);
  }

  // Portal between North Entrance Hall and Grand Central Sanctuary (across cy=40)
  for (let cx = 105; cx <= 117; cx++) {
    clearH(40, cx);
  }

  // Archway between Grand Central Sanctuary and West Hall of Wisdom (across cx=60)
  for (let cy = 85; cy <= 95; cy++) {
    clearV(cy, 60);
  }

  // Archway between Grand Central Sanctuary and East Gallery of Echoes (across cx=162)
  for (let cy = 85; cy <= 95; cy++) {
    clearV(cy, 162);
  }

  // Portal between Grand Central Sanctuary and South Chamber (across cy=140)
  for (let cx = 105; cx <= 117; cx++) {
    clearH(140, cx);
  }

  // Ensure outer boundary perimeter walls [0, size] remain strictly solid
  for (let i = 0; i <= TEMPLE_MAZE_SIZE; i++) {
    setH(0, i, i < gateMinCell || i > gateMaxCell); // North gate open
    setH(TEMPLE_MAZE_SIZE, i, true);
    setV(i, 0, true);
    setV(i, TEMPLE_MAZE_SIZE, true);
  }

  return {
    wallBits,
    stride: MAZE_STRIDE
  };
}

// Checks if there's a wall at world coordinates rx, ry (in feet) in O(1) cache-contiguous memory
export function isTempleWallAt(rx: number, ry: number, maze: TempleMazeData): boolean {
  if (rx < 0 || rx >= TEMPLE_MAZE_EXTENT_FT || ry < 0 || ry >= TEMPLE_MAZE_EXTENT_FT) {
    return true;
  }

  const cx = (rx / TEMPLE_CELL_PITCH_FT) | 0;
  const cy = (ry / TEMPLE_CELL_PITCH_FT) | 0;
  const fx = rx - cx * TEMPLE_CELL_PITCH_FT;
  const fy = ry - cy * TEMPLE_CELL_PITCH_FT;

  if (fx >= 1.0 && fy >= 1.0) {
    return false;
  }

  const bits = maze.wallBits;
  const stride = maze.stride;
  const idx = cy * stride + cx;
  const cellBits = bits[idx];

  // Solid Corner Column/Pillar at grid intersection
  if (fx < 1.0 && fy < 1.0) {
    if (
      (cellBits & (TEMPLE_H_WALL_BIT | TEMPLE_V_WALL_BIT)) !== 0 ||
      (cx > 0 && (bits[idx - 1] & TEMPLE_H_WALL_BIT) !== 0) ||
      (cy > 0 && (bits[idx - stride] & TEMPLE_V_WALL_BIT) !== 0)
    ) {
      return true;
    }
  }

  if (fy < 1.0 && (cellBits & TEMPLE_H_WALL_BIT) !== 0) {
    return true;
  }

  if (fx < 1.0 && (cellBits & TEMPLE_V_WALL_BIT) !== 0) {
    return true;
  }

  return false;
}
