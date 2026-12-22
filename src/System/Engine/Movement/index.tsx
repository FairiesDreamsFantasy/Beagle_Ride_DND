/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WorldRegistry } from '../../Registry/Building_Blocks/World/index';
import { GameConfig } from '../../Registry/Config/index';
import { TempleMazeData, isTempleWallAt } from '../../UI/Play_Area/templeMaze';
import { TrigLUT } from '../Mathematics/LUT/Trig';
import { GeometryModule } from '../Mathematics/Geometry/index';

export * from './General/index';
export * from './Collision/index';

export interface MovementAttemptParams {
  currentX: number;
  currentY: number;
  nextX: number;
  nextY: number;
  room: 'FOYER' | 'GARDEN' | 'PORCH' | 'TEMPLE';
  templeMaze: TempleMazeData;
}

export interface MovementAttemptResult {
  allowed: boolean;
  transition: 'FOYER' | 'GARDEN' | 'PORCH' | 'TEMPLE' | null;
  rx: number;
  ry: number;
}

/**
 * High-Precision Deterministic Movement & Spatial Collision Engine.
 * Built with Continuous Collision Detection (CCD) ray-marching driven directly by WorldRegistry constants.
 * Room dimensions handled with absolute mathematical precision:
 * - Foyer: 800 x 800
 * - Garden: 800 x 800
 * - Porch: 800 x 200
 * - Temple: 2000 x 2000
 */
export const MovementEngine = {
  calculateForward: (x: number, y: number, angleDeg: number, distance: number) => {
    return {
      x: x + TrigLUT.cos(angleDeg) * distance,
      y: y + TrigLUT.sin(angleDeg) * distance
    };
  },

  /**
   * Evaluates spatial room transitions, boundary limits, and CCD obstacle physics.
   */
  tryMove: (params: MovementAttemptParams): MovementAttemptResult => {
    const out: MovementAttemptResult = { allowed: false, transition: null, rx: params.nextX, ry: params.nextY };
    return MovementEngine.tryMoveInto(
      out,
      params.currentX,
      params.currentY,
      params.nextX,
      params.nextY,
      params.room,
      params.templeMaze
    );
  },

  /**
   * Zero-allocation spatial movement, boundary, and CCD collision solver.
   */
  tryMoveInto: (
    out: MovementAttemptResult,
    currentX: number,
    currentY: number,
    nextX: number,
    nextY: number,
    room: 'FOYER' | 'GARDEN' | 'PORCH' | 'TEMPLE',
    templeMaze: TempleMazeData
  ): MovementAttemptResult => {
    const currentRoomData = WorldRegistry.rooms[room];
    const currentSizeX = currentRoomData.width;
    const currentSizeY = currentRoomData.height;
    const doorMinX = currentRoomData.doorCenterX - currentRoomData.doorHalfWidth;
    const doorMaxX = currentRoomData.doorCenterX + currentRoomData.doorHalfWidth;
    const wallMargin = GameConfig.spatial.wallMarginFeet;
    const portalOffset = GameConfig.spatial.portalEntryOffsetFeet;

    if (room === 'TEMPLE') {
      const distSq = GeometryModule.distanceSq2D(currentX, currentY, nextX, nextY);
      const steps = distSq > 0 ? Math.max(1, Math.ceil(Math.sqrt(distSq) / GameConfig.spatial.templeCcdStepFeet)) : 1;
      const invSteps = 1.0 / steps;
      const deltaX = nextX - currentX;
      const deltaY = nextY - currentY;

      for (let s = 1; s <= steps; s++) {
        const t = s * invSteps;
        if (isTempleWallAt(currentX + deltaX * t, currentY + deltaY * t, templeMaze)) {
          out.allowed = false;
          out.transition = null;
          out.rx = nextX;
          out.ry = nextY;
          return out;
        }
      }

      if (nextY < wallMargin && nextX >= doorMinX && nextX <= doorMaxX) {
        out.allowed = true;
        out.transition = 'PORCH';
        out.rx = WorldRegistry.rooms.PORCH.doorCenterX;
        out.ry = WorldRegistry.rooms.PORCH.height - portalOffset;
        return out;
      }

      if (nextX >= wallMargin && nextX <= currentSizeX - wallMargin && nextY >= wallMargin && nextY <= currentSizeY - wallMargin) {
        out.allowed = true;
        out.transition = null;
        out.rx = nextX;
        out.ry = nextY;
        return out;
      }
      out.allowed = false;
      out.transition = null;
      out.rx = nextX;
      out.ry = nextY;
      return out;
    }

    if (nextX >= wallMargin && nextX <= currentSizeX - wallMargin && nextY >= wallMargin && nextY <= currentSizeY - wallMargin) {
      out.allowed = true;
      out.transition = null;
      out.rx = nextX;
      out.ry = nextY;
      return out;
    }

    if (nextX >= doorMinX && nextX <= doorMaxX) {
      if (room === 'FOYER') {
        if (nextY < wallMargin) {
          out.allowed = true;
          out.transition = 'GARDEN';
          out.rx = nextX;
          out.ry = WorldRegistry.rooms.GARDEN.height - portalOffset;
          return out;
        }
        if (nextY > currentSizeY - wallMargin) {
          out.allowed = true;
          out.transition = 'PORCH';
          out.rx = nextX;
          out.ry = portalOffset;
          return out;
        }
      }
      if (room === 'GARDEN' && nextY > currentSizeY - wallMargin) {
        out.allowed = true;
        out.transition = 'FOYER';
        out.rx = nextX;
        out.ry = portalOffset;
        return out;
      }
      if (room === 'PORCH') {
        if (nextY < wallMargin) {
          out.allowed = true;
          out.transition = 'FOYER';
          out.rx = nextX;
          out.ry = WorldRegistry.rooms.FOYER.height - portalOffset;
          return out;
        }
        if (nextY > currentSizeY - wallMargin) {
          out.allowed = true;
          out.transition = 'TEMPLE';
          out.rx = WorldRegistry.rooms.TEMPLE.doorCenterX;
          out.ry = portalOffset;
          return out;
        }
      }
    }

    out.allowed = false;
    out.transition = null;
    out.rx = nextX;
    out.ry = nextY;
    return out;
  }
};

export default MovementEngine;
