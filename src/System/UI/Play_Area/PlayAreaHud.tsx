/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Compass as CompassIcon, MapPin } from 'lucide-react';
import { HandState, Position } from '../../../types';

export interface PlayAreaTelemetrySnapshot {
  position: Position;
  handState: HandState;
  isLeaning: boolean;
  room: 'FOYER' | 'GARDEN' | 'PORCH' | 'TEMPLE';
}

export class PlayAreaTelemetryChannel {
  private snapshot: PlayAreaTelemetrySnapshot;
  private listeners: Set<(snap: PlayAreaTelemetrySnapshot) => void> = new Set();

  constructor(initial: PlayAreaTelemetrySnapshot) {
    this.snapshot = initial;
  }

  public getSnapshot(): PlayAreaTelemetrySnapshot {
    return this.snapshot;
  }

  public publish(next: PlayAreaTelemetrySnapshot): void {
    this.snapshot = next;
    this.listeners.forEach(listener => listener(next));
  }

  public subscribe(listener: (snap: PlayAreaTelemetrySnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

function useTelemetry(channel: PlayAreaTelemetryChannel): PlayAreaTelemetrySnapshot {
  const [snap, setSnap] = useState<PlayAreaTelemetrySnapshot>(() => channel.getSnapshot());
  useEffect(() => {
    setSnap(channel.getSnapshot());
    return channel.subscribe(setSnap);
  }, [channel]);
  return snap;
}

export const HeaderCompassDial: React.FC<{ channel: PlayAreaTelemetryChannel }> = React.memo(({ channel }) => {
  const { position } = useTelemetry(channel);
  return (
    <div className="hidden md:flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-full px-4 py-1">
      <CompassIcon className="w-4 h-4 text-emerald-400" />
      <span className="text-xs font-mono font-bold uppercase tracking-widest text-slate-300">
        COMPASS HEADING: <span className="text-pink-400">{position.direction}</span>
      </span>
    </div>
  );
});

export const CompassStrip: React.FC<{ channel: PlayAreaTelemetryChannel }> = React.memo(({ channel }) => {
  const { position } = useTelemetry(channel);
  return (
    <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between shadow-lg">
      <div className="flex items-center gap-2">
        <CompassIcon className="w-5 h-5 text-pink-400" />
        <div className="font-mono text-xs">
          <span className="text-slate-500">Angle:</span> <span className="text-slate-200">{Math.round(position.angle)}°</span>
        </div>
      </div>

      {/* Simulated moving horizontal navigation tape */}
      <div className="relative w-48 h-6 bg-slate-900 border border-slate-800 rounded-md overflow-hidden flex items-center justify-center font-mono">
        <div
          className="absolute flex gap-12 text-xxs font-bold text-slate-500"
          style={{
            transform: `translateX(${-((position.angle % 360) / 360) * 120 + 40}px)`,
            whiteSpace: 'nowrap'
          }}
        >
          <span className={position.direction === 'NORTH' ? 'text-pink-400' : ''}>N</span>
          <span className={position.direction === 'EAST' ? 'text-pink-400' : ''}>E</span>
          <span className={position.direction === 'SOUTH' ? 'text-pink-400' : ''}>S</span>
          <span className={position.direction === 'WEST' ? 'text-pink-400' : ''}>W</span>
          <span className={position.direction === 'NORTH' ? 'text-pink-400' : ''}>N</span>
        </div>
        <div className="absolute top-0 bottom-0 w-0.5 bg-rose-500 left-1/2 -translate-x-1/2"></div>
      </div>

      <div className="flex items-center gap-4 text-xs font-mono">
        <div className="flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-indigo-400" />
          <span className="text-slate-400">X:</span> <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-indigo-300 font-bold">{Math.round(position.x)}ft</span>
        </div>
        <div className="flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-indigo-400" />
          <span className="text-slate-400">Y:</span> <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 to-indigo-300 font-bold">{Math.round(position.y)}ft</span>
        </div>
      </div>
    </div>
  );
});

export const TelemetryHud: React.FC<{ channel: PlayAreaTelemetryChannel }> = React.memo(({ channel }) => {
  const { position, handState, isLeaning, room } = useTelemetry(channel);
  return (
    <div id="HUD" className="bg-slate-950 border border-slate-800 rounded-xl p-4 mb-4 shadow-inner">
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-1">
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-500 uppercase">Location</span>
            <span className="text-xs font-mono text-pink-400">{room}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-500 uppercase">Coordinates</span>
            <span className="text-xs font-mono text-emerald-400">{Math.round(position.x)}X, {Math.round(position.y)}Y</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-500 uppercase">Heading</span>
            <span className="text-xs font-mono text-indigo-400">{position.direction}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-500 uppercase">Status</span>
            <span className="text-xs font-mono text-slate-300">
              {handState} {isLeaning ? '(LEANING)' : ''}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
