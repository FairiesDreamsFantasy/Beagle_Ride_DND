/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import {
  Sparkles,
  Dog,
  Keyboard
} from 'lucide-react';
import { soundEngine, SFX_VOICES, BGM_VOICES } from '../../Sound/index';
import KeyboardCommandsModal from '../Modal/Keyboard_Commands/index';
import { Position, HandState, GameSettings, BeagleId, RiderId } from '../../../types';
import { BeagleRegistry, CharacterInteractionEngine } from '../../Registry/Character/index';
import { RiderRegistry } from '../../Registry/Character/Rider/index';
import { GameConfig } from '../../Registry/Config/index';
import { TrigLUT } from '../../Engine/Mathematics/LUT/Trig';
import { MovementEngine, type MovementAttemptResult } from '../../Engine/index';
import { PhysicsEngine, type JumpArcResult, type StrideEvaluationResult } from '../../Engine/Science/Physics/index';
import { GraphicalRendererEngine } from '../../Engine/Science/Graphical_Renderer/index';
import { accessibilityGeneral } from '../../Accessibility/index';
import { WorldRegistry } from '../../Registry/Building_Blocks/World/index';
import { PlayAreaRegistry } from '../../Registry/Play_Area/index';
import { MenuBar } from '../../Components/Menu_Bar/index';
import { generateTempleMaze, type TempleMazeData } from './templeMaze';
import { HardwareVirtualization, cpuUnit, ramUnit } from '../../Hardware_Virtualization/index';
import { VisualsModule, type VisualPipelineMode } from '../../Visuals/index';
import { VisualAnimation2D } from '../../Visuals/Animations/2-D/index';
import { VisualAnimation3D, type ProjectedPoint2D } from '../../Visuals/Animations/3-D/index';
import { VisualAnimationPolygons } from '../../Visuals/Animations/Polygons/index';
import { VisualAnimationGeometry } from '../../Visuals/Animations/Geometry/index';
import { VisualAnimationEngine } from '../../Visuals/Animations/Engine/index';
import { VisualAnimationColorPalette } from '../../Visuals/Animations/Color_Palette/index';
import { InGameAIVisualsEngine, type VisualAIState } from '../../AI/in-Game/Category/Visuals/index';
import { visualsAssemblyWebAssemblyController } from '../../Visuals/Engine/Assembly/Web_Assembly/index';
import { webAssemblyController } from '../../Engine/Assembly/Web_Assembly/index';
import { basicController as inputBasicKernel } from '../../Keyboards_and_Controllers/Engine/Basic/index';
import { cotlinController as inputCotlinKernel } from '../../Keyboards_and_Controllers/Engine/Cotlin/index';
import { swiftController as inputSwiftKernel } from '../../Keyboards_and_Controllers/Engine/Swift/index';
import {
  PlayAreaTelemetryChannel,
  HeaderCompassDial,
  CompassStrip,
  TelemetryHud
} from './PlayAreaHud';

const coreWasmMath = webAssemblyController.getCoreMathExports();
const EMPTY_TEMPLE_MAZE: TempleMazeData = { wallBits: new Uint8Array(1), stride: 1 };

const FOV_SCALE = GameConfig.viewport.fovScale;
const VIRTUAL_WIDTH = PlayAreaRegistry.dimensions.renderWidth;
const VIRTUAL_HEIGHT = PlayAreaRegistry.dimensions.renderHeight;
const PORTAL_OVERLAY_COLORS = VisualAnimationColorPalette.portalOverlay;

function getBeagleSpecsById(id: BeagleId) {
  return BeagleRegistry.find(b => b.id === id) || BeagleRegistry[0];
}

function getRiderSpecsById(id: RiderId) {
  return RiderRegistry.find(r => r.id === id) || RiderRegistry[0];
}

interface PlayAreaProps {
  onBack: () => void;
  selectedBeagle: BeagleId;
  selectedRider: RiderId;
  settings: GameSettings;
  onUpdateSettings: React.Dispatch<React.SetStateAction<GameSettings>>;
  key?: string;
}

export default function PlayArea({ onBack: _onBack, selectedBeagle, selectedRider, settings, onUpdateSettings: setSettings }: PlayAreaProps) {
  const barkBeagle = () => {
    const state = stateRef.current;
    const specs = getBeagleSpecsById(state.selectedBeagle);
    const res = CharacterInteractionEngine.evaluateBark(specs);
    state.barkTimer = res.durationFrames;
    lastInputTimeRef.current = performance.now();
    wakeLoopRef.current?.();
    soundEngine.playSfx(res.sfxId, state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE'), state.room, res.pitchModifier);
    if (state.settings.barkNotificationsEnabled) {
      speak(res.text);
    }
  };

  const petBeagle = () => {
    const state = stateRef.current;
    const specs = getBeagleSpecsById(state.selectedBeagle);
    state.handState = 'PETTING';
    const res = CharacterInteractionEngine.evaluatePetting(specs);
    state.petTimer = res.durationFrames;
    lastInputTimeRef.current = performance.now();
    cpuUnit.schedule(syncUiState);
    wakeLoopRef.current?.();
    soundEngine.playSfx(res.sfxId, state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE'), state.room, res.pitchMultiplier);
    if (state.settings.pettingDescriptionsEnabled) {
      speak(res.text);
    }
  };

  const graspCollar = () => {
    const state = stateRef.current;
    const specs = getBeagleSpecsById(state.selectedBeagle);
    const res = CharacterInteractionEngine.evaluateCollarGrasp(specs, state.handState);
    state.handState = res.nextHandState;
    lastInputTimeRef.current = performance.now();
    cpuUnit.schedule(syncUiState);
    wakeLoopRef.current?.();
    soundEngine.playSfx(res.sfxId, state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE'), state.room);
    if (state.settings.collarGraspDescriptionsEnabled) {
      speak(res.text);
    }
  };

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const viewportSizeRef = useRef<{ width: number; height: number }>({ width: 640, height: 360 });
  const lastInputTimeRef = useRef<number>(performance.now());
  const wakeLoopRef = useRef<(() => void) | null>(null);

  const handleTakeScreenshot = useCallback((format: 'png' | 'jpg') => {
    const canvas = canvasRef.current || document.querySelector('canvas');
    if (!canvas) return;
    const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const ext = format === 'jpg' ? 'jpg' : 'png';
    const dataUrl = canvas.toDataURL(mimeType, 0.95);
    const link = document.createElement('a');
    link.download = `Beagle_Ride_DND_Screenshot.${ext}`;
    link.href = dataUrl;
    link.click();
  }, []);

  const telemetryChannel = useMemo(
    () =>
      new PlayAreaTelemetryChannel({
        position: { x: 400, y: 400, direction: 'NORTH', angle: 0 },
        handState: 'DEFAULT',
        isLeaning: false,
        room: 'FOYER'
      }),
    []
  );

  // Update isolated HUD display telemetry with integer change-detection (zero PlayArea parent re-renders)
  const lastSyncedState = useRef({
    x: 400,
    y: 400,
    angle: 0,
    handState: 'DEFAULT' as HandState,
    isLeaning: false,
    room: 'FOYER' as 'FOYER' | 'GARDEN' | 'PORCH' | 'TEMPLE'
  });
  const syncUiState = () => {
    const state = stateRef.current;
    const last = lastSyncedState.current;
    const rx = Math.round(state.x);
    const ry = Math.round(state.y);
    const rAngle = Math.round(state.currentAngle);

    if (
      last.x !== rx ||
      last.y !== ry ||
      last.angle !== rAngle ||
      last.handState !== state.handState ||
      last.isLeaning !== state.isLeaning ||
      last.room !== state.room
    ) {
      last.x = rx;
      last.y = ry;
      last.angle = rAngle;
      last.handState = state.handState;
      last.isLeaning = state.isLeaning;
      last.room = state.room;
      telemetryChannel.publish({
        position: {
          x: rx,
          y: ry,
          direction: getDirectionName(state.targetAngle) as Position['direction'],
          angle: rAngle
        },
        handState: state.handState,
        isLeaning: state.isLeaning,
        room: state.room
      });
    }
  };
  const [currentRoom, setCurrentRoom] = useState<'FOYER' | 'GARDEN' | 'PORCH' | 'TEMPLE'>('FOYER');
  const [isKeyboardModalOpen, setIsKeyboardModalOpen] = useState(false);
  const [visualMode, setVisualMode] = useState<VisualPipelineMode>(VisualsModule.defaultPipelineMode);

  // Lazy one-time Temple maze bitfield allocation (~48.6 KiB) created only when approaching/entering Temple
  const templeMazeRef = useRef<TempleMazeData | null>(null);
  const ensureTempleMaze = useCallback((): TempleMazeData => {
    if (!templeMazeRef.current) {
      templeMazeRef.current = generateTempleMaze();
    }
    return templeMazeRef.current;
  }, []);

  // Core physics & game state referenced inside requestAnimationFrame loop to prevent react lag
  const stateRef = useRef({
    frameCounter: 0,
    x: 400,
    y: 400,
    targetAngle: 0,
    currentAngle: 0,
    isMovingForward: false,
    isMovingBackward: false,
    isShiftPressed: false,
    upKeyStartTime: 0,
    isBursting: false,
    burstTimer: 0,
    isLeaning: false,
    jumpZ: 0,
    jumpVelocity: 0,
    bobFrame: 0,
    handState: 'DEFAULT' as HandState,
    barkTimer: 0,
    petTimer: 0,
    collarTimer: 0,
    lastZPressTime: 0,
    lastAPressTimes: [] as number[],
    room: 'FOYER' as 'FOYER' | 'GARDEN' | 'PORCH' | 'TEMPLE',
    templeMaze: EMPTY_TEMPLE_MAZE,
    selectedBeagle: selectedBeagle,
    selectedRider: selectedRider,
    viewMode: settings.viewMode,
    visualMode: VisualsModule.defaultPipelineMode as VisualPipelineMode,
    settings: {
      ...settings,
      selectedBeagle: selectedBeagle,
      selectedRider: selectedRider
    }
  });

  // Keep refs synchronized to prevent stale closures in event handlers and rAF loop
  useEffect(() => {
    stateRef.current.settings = settings;
    stateRef.current.selectedBeagle = settings.selectedBeagle;
    stateRef.current.selectedRider = settings.selectedRider;
    stateRef.current.viewMode = settings.viewMode;
    wakeLoopRef.current?.();
  }, [settings]);

  useEffect(() => {
    stateRef.current.visualMode = visualMode;
    wakeLoopRef.current?.();
  }, [visualMode]);

  // Pure built-in accessibility speech synthesizer
  const speak = (text: string, force = false) => {
    if (!stateRef.current.settings.ttsEnabled && !force) return;
    accessibilityGeneral.speak(text, force);
  };

  // Keyboard events
  useEffect(() => {
    const state = stateRef.current;

    const handleKeyDown = (e: KeyboardEvent) => {
      lastInputTimeRef.current = performance.now();
      // Ignore if focus is in menu bar or any input
      if (document.activeElement?.closest('#Menu_Bar') || ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName || '')) {
        return;
      }

      // Safely resume AudioContext on key press
      soundEngine.resume();

      // Screen-reader standard: Pressing Control immediately silences speech
      if (e.key === 'Control') {
        accessibilityGeneral.silence();
        return;
      }

      if (e.key === 'Shift') {
        state.isShiftPressed = true;
      }

      if (e.repeat) {
        e.preventDefault();
        return;
      }
      const key = e.key.toLowerCase();

      // Shift-Z-Z double tap toggles TTS on/off
      if (e.key === 'z' || e.key === 'Z') {
        if (e.shiftKey) {
          const now = Date.now();
          if (now - state.lastZPressTime < 1000) {
            setSettings(prev => {
              const newVal = !prev.ttsEnabled;
              // Play double beep chime to acknowledge state switch
              if (newVal) {
                soundEngine.playSfx(12);
              } else {
                soundEngine.playSfx(1);
              }
              setTimeout(() => {
                const speechText = newVal ? "Voice assistance enabled." : "Voice assistance disabled.";
                accessibilityGeneral.speak(speechText, true);
              }, 150);
              return { ...prev, ttsEnabled: newVal };
            });
            state.lastZPressTime = 0;
            e.preventDefault();
            return;
          } else {
            state.lastZPressTime = now;
          }
        }
      }

      // Wake render loop on any game interaction key
      wakeLoopRef.current?.();

      inputBasicKernel.setKeyDown(e.key, true);
      // Handle other main gameplay keys
      switch (e.key) {
        case 'ArrowUp':
          if (!state.isMovingForward) {
            state.upKeyStartTime = Date.now();
          }
          state.isMovingForward = true;
          e.preventDefault();
          break;
        case 'ArrowDown':
          state.isMovingBackward = true;
          e.preventDefault();
          break;
        case 'ArrowLeft': {
          // Turn left to previous cardinal direction
          state.targetAngle = (state.targetAngle - 90 + 360) % 360;
          if (state.settings.turningTonesEnabled) {
            soundEngine.playSfx(12, state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE'), state.room);
          }
          const rawDir = getDirectionName(state.targetAngle);
          speak(rawDir.charAt(0).toUpperCase() + rawDir.slice(1).toLowerCase());
          e.preventDefault();
          break;
        }
        case 'ArrowRight': {
          // Turn right to next cardinal direction
          state.targetAngle = (state.targetAngle + 90) % 360;
          if (state.settings.turningTonesEnabled) {
            soundEngine.playSfx(12, state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE'), state.room);
          }
          const rawDir = getDirectionName(state.targetAngle);
          speak(rawDir.charAt(0).toUpperCase() + rawDir.slice(1).toLowerCase());
          e.preventDefault();
          break;
        }
        case ' ': // Space jump
          if (state.jumpZ === 0) {
            state.jumpZ = 0.01;
            state.jumpVelocity = GameConfig.physics.jumpInitialVelocity;
            soundEngine.playSfx(3, state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE'), state.room); // Swoosh
          }
          e.preventDefault();
          break;
        case '!': { // Shift-1
          const nextVal = !state.settings.barkNotificationsEnabled;
          setSettings(prev => ({ ...prev, barkNotificationsEnabled: nextVal }));
          soundEngine.playSfx(12, state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE'), state.room);
          speak(`Bark notification is now ${nextVal ? 'on' : 'off'}.`, true);
          e.preventDefault();
          break;
        }
        case '@': { // Shift-2
          const nextVal = !state.settings.jumpNotificationsEnabled;
          setSettings(prev => ({ ...prev, jumpNotificationsEnabled: nextVal }));
          soundEngine.playSfx(12, state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE'), state.room);
          speak(`Jump notification is now ${nextVal ? 'on' : 'off'}.`, true);
          e.preventDefault();
          break;
        }
        case '&': { // Shift-7
          const nextVal = !state.settings.paused;
          setSettings(prev => ({ ...prev, paused: nextVal }));
          soundEngine.playSfx(12);
          speak(nextVal ? "Game Paused." : "Game Resumed.");
          e.preventDefault();
          break;
        }
        case '1':
        case '2':
        case '7':
          // Explicitly removed these as single-key commands per user request
          e.preventDefault();
          break;
        case 'l':
        case 'L': {
          const nextVal = !state.isLeaning;
          state.isLeaning = nextVal;
          cpuUnit.schedule(syncUiState);
          // Refined single tone lean sound
          soundEngine.playSfx(13);
          if (state.settings.leaningDescriptionsEnabled) {
            speak(nextVal ? "Leaning forward." : "Returned to upright position.");
          }
          e.preventDefault();
          break;
        }
        case 'a':
        case 'A': {
          const now = Date.now();
          if (inputCotlinKernel.recordTap('A', now, 3, 1000)) {
            state.lastAPressTimes = [];
            const placeName = state.room === 'FOYER' ? 'Foyer' : (state.room === 'GARDEN' ? 'Garden' : (state.room === 'PORCH' ? 'Front Porch' : 'Temple of Hayana'));
            const direction = getDirectionName(state.targetAngle);
            const dirTitleCase = direction.charAt(0).toUpperCase() + direction.slice(1).toLowerCase();
            speak(`You are at ${Math.round(state.x)}, ${Math.round(state.y)} of ${placeName}, facing ${dirTitleCase}.`, true);
          }
          e.preventDefault();
          break;
        }
        case 's':
        case 'S':
          barkBeagle();
          break;
        case 'p':
        case 'P':
          petBeagle();
          break;
        case 'c':
        case 'C':
          graspCollar();
          break;
        case 't':
        case 'T': {
          const nextViewMode = state.viewMode === 'POV' ? 'RIDER' : 'POV';
          state.viewMode = nextViewMode;
          setSettings(prev => ({ ...prev, viewMode: nextViewMode }));
          speak(`View switched to ${nextViewMode === 'POV' ? 'Scientific POV' : 'Rider View'}.`);
          break;
        }
        default:
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      // Ignore if focus is in menu bar or any input
      if (document.activeElement?.closest('#Menu_Bar') || ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName || '')) {
        return;
      }

      const state = stateRef.current;
      inputBasicKernel.setKeyDown(e.key, false);
      if (e.key === 'Shift') {
        state.isShiftPressed = false;
      }
      switch (e.key) {
        case 'ArrowUp':
          if (state.isMovingForward) {
            if (inputSwiftKernel.classifyHoldDuration(state.upKeyStartTime, Date.now(), 200) === 'TAP_BURST') {
              state.isBursting = true;
              state.burstTimer = 12; // 12 frames of precision burst
            }
          }
          state.isMovingForward = false;
          wakeLoopRef.current?.();
          e.preventDefault();
          break;
        case 'ArrowDown':
          state.isMovingBackward = false;
          wakeLoopRef.current?.();
          e.preventDefault();
          break;
        default:
          break;
      }
    };

    const handleWindowClick = () => {
      soundEngine.resume();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('click', handleWindowClick);

    speak(
      "Simulation initialized. RidePOV Active.",
      true
    );

    // Set up volume and master status
    soundEngine.setVolume(settings.volume);
    soundEngine.setMute(settings.isMuted);
    // soundEngine.startBGM(settings.activeBgmVoice); // Default BGM disabled: background music is not needed yet.

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('click', handleWindowClick);
      soundEngine.stopBGM();
    };
  }, []);

  // Update volume and instruments dynamically
  useEffect(() => {
    soundEngine.updateRoomAcoustics(currentRoom);
    soundEngine.setVolume(settings.volume);
    soundEngine.setMute(settings.isMuted);
    if (currentRoom === 'GARDEN' && !settings.isMuted) {
      soundEngine.startBGM(settings.activeBgmVoice);
    } else {
      soundEngine.stopBGM();
    }
  }, [settings.volume, settings.isMuted, currentRoom, settings.activeBgmVoice]);

  const changeBgmTrack = (id: number) => {
    setSettings(prev => {
      const updated = { ...prev, activeBgmVoice: id };
      soundEngine.stopBGM();
      if (!updated.isMuted && currentRoom === 'GARDEN') {
        soundEngine.startBGM(id);
      }
      return updated;
    });
    soundEngine.playSfx(12);
    const placeWord = currentRoom === 'GARDEN' ? 'playing in Garden' : 'selected; music is silent';
    speak(`Synthesizer background music changed to track ${id + 1}: ${BGM_VOICES[id].name} (${placeWord})`);
  };

  const triggerSfxDemo = (id: number) => {
    soundEngine.playSfx(id);
    setSettings(prev => ({ ...prev, activeSfxVoice: id }));
    speak(`Synth voice ${id + 1}: ${SFX_VOICES[id].name}.`);
  };

  function getDirectionName(deg: number): string {
    const norm = ((deg % 360) + 360) % 360;
    if (norm === 0) return 'NORTH';
    if (norm === 90) return 'EAST';
    if (norm === 180) return 'SOUTH';
    if (norm === 270) return 'WEST';
    return 'NORTH';
  }

  // Animation and rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const containerEl = canvasContainerRef.current;
    const measureContainer = () => {
      if (!containerEl) return;
      const rect = containerEl.getBoundingClientRect();
      if (rect.width >= 120 && rect.height >= 90) {
        const w = Math.floor(rect.width);
        const h = Math.floor(rect.height);
        if (Math.abs(w - viewportSizeRef.current.width) >= 2 || Math.abs(h - viewportSizeRef.current.height) >= 2) {
          viewportSizeRef.current.width = w;
          viewportSizeRef.current.height = h;
          wakeLoopRef.current?.();
        }
      }
    };
    measureContainer();

    let resizeObserver: ResizeObserver | null = null;
    if (containerEl && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        measureContainer();
      });
      resizeObserver.observe(containerEl);
    }
    window.addEventListener('resize', measureContainer);

    const initialViewport = HardwareVirtualization.videoCard.computeViewport(
      viewportSizeRef.current.width,
      viewportSizeRef.current.height
    );
    let renderWidth = initialViewport.renderWidth;
    let renderHeight = initialViewport.renderHeight;
    canvas.width = renderWidth;
    canvas.height = renderHeight;

    // Bind ONE zero-copy page-aligned WebAssembly.Memory slab upfront (~576 KiB) shared across ALL window sizes with 0 heap growth
    const maxSlabBytes = VisualAnimationEngine.WebAssembly.computePageAlignedBytes(129600, 4);
    const wasmSlab = visualsAssemblyWebAssemblyController.acquireSharedLinearBuffer(maxSlabBytes);
    const isWasmFramebuffer = wasmSlab !== null;
    const framebufferSlab = wasmSlab ?? ramUnit.acquire(maxSlabBytes);

    const bindFramebufferView = (w: number, h: number) => {
      const pixelCount = Math.min(w * h, Math.floor(framebufferSlab.byteLength / 4));
      const byteLength = pixelCount * 4;
      const clampedView = new Uint8ClampedArray(framebufferSlab, 0, byteLength);
      const image = new ImageData(clampedView, w, h);
      const u32View = new Uint32Array(framebufferSlab, 0, pixelCount);
      return { imgData: image, data32: u32View };
    };

    let { imgData, data32 } = bindFramebufferView(renderWidth, renderHeight);

    // Offscreen dirty-flagged world cache canvas: skips idle raycast + 512 KiB putImageData transfer when pose is unchanged
    const worldCacheCanvas = document.createElement('canvas');
    worldCacheCanvas.width = renderWidth;
    worldCacheCanvas.height = renderHeight;
    const worldCacheCtx = worldCacheCanvas.getContext('2d');
    let worldCacheValid = false;
    let cachedX = NaN;
    let cachedY = NaN;
    let cachedAngle = NaN;
    let cachedWalkBob = NaN;
    let cachedJumpZ = NaN;
    let cachedRoom = '';
    let cachedVisualMode = '';
    let cachedEyeHeight = NaN;
    let cachedRenderWidth = -1;
    let cachedRenderHeight = -1;

    // Cached offscreen procedural character sprite layers (eliminates per-frame CanvasGradient & static path rasterization)
    const torsoCacheCanvas = document.createElement('canvas');
    const torsoCacheCtx = torsoCacheCanvas.getContext('2d');
    let torsoCacheKey = '';

    const headCacheCanvas = document.createElement('canvas');
    const headCacheCtx = headCacheCanvas.getContext('2d');
    let headCacheKey = '';

    const riderLegsCacheCanvas = document.createElement('canvas');
    const riderLegsCacheCtx = riderLegsCacheCanvas.getContext('2d');
    let riderLegsCacheKey = '';

    let lastPresentedOverlayKey = '';

    // Pre-allocated zero-GC scratch structures reused across all frames
    const moveOutScratch: MovementAttemptResult = { allowed: false, transition: null, rx: 0, ry: 0 };
    const strideOutScratch: StrideEvaluationResult = {
      nextBobFrame: 0,
      walkBob: 0,
      isStepTransition: false,
      isLeftFoot: false,
      gallopCycleAdvanced: false
    };
    const jumpOutScratch: JumpArcResult = { nextZ: 0, nextVelocity: 0, hasLanded: false };
    const volLightScratch = { diffuse: 0.7, specular: 0.2, rim: 0.1 };
    const depthSimScratch = { scaleX: 1.0, scaleY: 1.0, zShift: 0 };
    const aiVisualScratch: VisualAIState = {
      earFlopFrequencyHz: 1.2,
      eyeBlinkPeriodFrames: 180,
      tailWagAmplitudeDeg: 8,
      furSheenFactor: 0.7,
      reinsTensionRatio: 0.4
    };
    const projLeftBase: ProjectedPoint2D = { screenX: 0, screenY: 0, depth: 0, isVisible: false };
    const projLeftTop: ProjectedPoint2D = { screenX: 0, screenY: 0, depth: 0, isVisible: false };
    const projRightBase: ProjectedPoint2D = { screenX: 0, screenY: 0, depth: 0, isVisible: false };
    const projRightTop: ProjectedPoint2D = { screenX: 0, screenY: 0, depth: 0, isVisible: false };

    // Constant volumetric sun light & Fairy-Rider verified triangle geometry
    const centerX = VIRTUAL_WIDTH / 2;
    VisualAnimation3D.evaluateVolumetricLightInto(volLightScratch, -0.35, -0.68, 0.64);
    const highlightMult = 1.0 + volLightScratch.diffuse * 0.14 + volLightScratch.specular * 0.16;
    const shadowMult = 0.74 + volLightScratch.rim * 0.10;
    const tiaraSimColor = VisualAnimation3D.shadeHexColor('#FFD700', highlightMult);
    const shoulderPuffSimColor = VisualAnimation3D.shadeHexColor('#F06292', highlightMult);

    const fairyLeftTri = [
      { x: centerX - 45, y: VIRTUAL_HEIGHT - 5 },
      { x: centerX - 35, y: VIRTUAL_HEIGHT - 5 },
      { x: centerX - 40, y: VIRTUAL_HEIGHT - 15 }
    ];
    const fairyRightTri = [
      { x: centerX + 35, y: VIRTUAL_HEIGHT - 5 },
      { x: centerX + 45, y: VIRTUAL_HEIGHT - 5 },
      { x: centerX + 40, y: VIRTUAL_HEIGHT - 15 }
    ];
    const fairyLeftTriValid = Math.abs(VisualAnimationPolygons.computeSignedArea2D(fairyLeftTri)) > 0;
    const fairyRightTriValid = Math.abs(VisualAnimationPolygons.computeSignedArea2D(fairyRightTri)) > 0;

    // Dynamic registry resolution
    let cachedBeagleSpecs = getBeagleSpecsById(stateRef.current.selectedBeagle);
    let cachedRiderSpecs = getRiderSpecsById(stateRef.current.selectedRider);

    let isRunning = true;
    let isLoopSleeping = false;
    let animFrameId = 0;
    let lastFrameTime = performance.now();
    let lastRamSweepTime = performance.now();
    let wasActivelyMoving = false;
    let lastWallHitTime = 0;

    const foyerData = WorldRegistry.rooms.FOYER;
    const gardenData = WorldRegistry.rooms.GARDEN;
    const porchData = WorldRegistry.rooms.PORCH;
    const doorMinX = foyerData.doorCenterX - foyerData.doorHalfWidth;
    const doorMaxX = foyerData.doorCenterX + foyerData.doorHalfWidth;

    const scheduleNextFrame = () => {
      if (!isRunning || animFrameId !== 0) return;
      animFrameId = requestAnimationFrame(updateAndDraw);
    };

    const wakeLoop = () => {
      if (!isRunning) return;
      if (isLoopSleeping) {
        isLoopSleeping = false;
        lastFrameTime = performance.now() - 1000 / 60;
      }
      scheduleNextFrame();
    };
    wakeLoopRef.current = wakeLoop;

    const updateAndDraw = () => {
      animFrameId = 0;
      if (!isRunning) return;

      const now = performance.now();
      const idleDuration = now - lastInputTimeRef.current;
      const currentMinInterval = idleDuration > 400 ? 66.6 : 13.5;

      const elapsed = now - lastFrameTime;
      if (elapsed < currentMinInterval) {
        scheduleNextFrame();
        return;
      }
      lastFrameTime = now;
      // Normalized frame delta (1.0 = 60Hz 16.6667ms; clamped to [0.25, 3.0] to prevent spiral-of-death)
      const rawDtScale = elapsed / (1000 / 60);
      const dtScale = rawDtScale < 0.25 ? 0.25 : (rawDtScale > 3.0 ? 3.0 : rawDtScale);

      if (now - lastRamSweepTime > 10000) {
        lastRamSweepTime = now;
        HardwareVirtualization.sweepRAM();
      }

      const frameWorkStart = now;
      const viewport = HardwareVirtualization.beginFrame(
        frameWorkStart,
        viewportSizeRef.current.width,
        viewportSizeRef.current.height
      );

      if (viewport.renderWidth !== renderWidth || viewport.renderHeight !== renderHeight) {
        renderWidth = viewport.renderWidth;
        renderHeight = viewport.renderHeight;
        canvas.width = renderWidth;
        canvas.height = renderHeight;
        worldCacheCanvas.width = renderWidth;
        worldCacheCanvas.height = renderHeight;
        worldCacheValid = false;
        lastPresentedOverlayKey = '';
        const rebound = bindFramebufferView(renderWidth, renderHeight);
        imgData = rebound.imgData;
        data32 = rebound.data32;
      }

      const state = stateRef.current;
      const currentRoomData = WorldRegistry.rooms[state.room] || foyerData;

      if (state.settings.paused) {
        isLoopSleeping = true;
        return;
      }

      // Resolve current character specs dynamically from stateRef
      if (cachedBeagleSpecs.id !== state.selectedBeagle) {
        cachedBeagleSpecs = getBeagleSpecsById(state.selectedBeagle);
      }
      if (cachedRiderSpecs.id !== state.selectedRider) {
        cachedRiderSpecs = getRiderSpecsById(state.selectedRider);
      }

      // 1. Interpolate current yaw angle smoothly towards target cardinal direction (frame-rate independent)
      let diff = state.targetAngle - state.currentAngle;
      while (diff < -180) diff += 360;
      while (diff > 180) diff -= 360;
      const isTurning = Math.abs(diff) >= 1e-3;
      if (isTurning || state.isMovingForward || state.isMovingBackward || state.jumpZ > 0 || state.isBursting || state.barkTimer > 0 || state.petTimer > 0) {
        lastInputTimeRef.current = now;
      }
      if (!isTurning) {
        state.currentAngle = state.targetAngle;
      } else {
        const turnAlpha = 1 - Math.pow(1 - 0.14, dtScale);
        state.currentAngle = coreWasmMath
          ? coreWasmMath.dampingStepF32(state.currentAngle, state.currentAngle + diff, turnAlpha)
          : state.currentAngle + diff * turnAlpha;
      }

      // Normalize currentAngle to 0-360
      state.currentAngle = ((state.currentAngle % 360) + 360) % 360;

      // 2. Physics & movement velocity updates (scaled by dtScale so movement & audio cadence never slow down)
      let speedValue = (state.isShiftPressed ? GameConfig.physics.gallopSpeed : GameConfig.physics.trotSpeed) * dtScale;
      if (state.isBursting) {
        speedValue = GameConfig.physics.burstSpeed * dtScale;
      }

      let moved = false;
      let walkBob = 0;

      if (state.isBursting) {
        state.burstTimer -= dtScale;
        if (state.burstTimer <= 0) {
          state.isBursting = false;
          state.burstTimer = 0;
        }
      }

      if (state.isMovingForward || state.isBursting) {
        const dirX = TrigLUT.sin(state.currentAngle);
        const dirY = -TrigLUT.cos(state.currentAngle);

        const nextX = state.x + dirX * speedValue;
        const nextY = state.y + dirY * speedValue;

        if (state.room === 'TEMPLE' && state.templeMaze === EMPTY_TEMPLE_MAZE) {
          state.templeMaze = ensureTempleMaze();
        }
        const res = MovementEngine.tryMoveInto(
          moveOutScratch,
          state.x,
          state.y,
          nextX,
          nextY,
          state.room,
          state.templeMaze
        );
        if (res.allowed) {
          if (res.transition) {
            if (res.transition === 'PORCH' || res.transition === 'TEMPLE') {
              state.templeMaze = ensureTempleMaze();
            }
            state.room = res.transition;
            state.x = res.rx;
            state.y = res.ry;
            moved = true;
            state.isBursting = false;
            setCurrentRoom(res.transition);
            soundEngine.playSfx(14, res.transition === 'TEMPLE' ? 'TEMPLE' : (res.transition === 'FOYER' ? 'HALLWAY' : 'NONE'), res.transition);
            const transitionText = WorldRegistry.rooms[state.room].portalTexts[res.transition] || `Entered ${WorldRegistry.rooms[state.room].name}.`;
            speak(transitionText);
          } else {
            state.x = nextX;
            state.y = nextY;
            moved = true;
          }
        } else {
          state.isMovingForward = false;
          state.isBursting = false;
          if (now - lastWallHitTime >= 350) {
            lastWallHitTime = now;
            soundEngine.playSfx(9, state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE'), state.room);
            speak(WorldRegistry.rooms[state.room].wallHitText);
          }
        }
      }

      if (state.isMovingBackward) {
        const dirX = TrigLUT.sin(state.currentAngle);
        const dirY = -TrigLUT.cos(state.currentAngle);

        const nextX = state.x - dirX * speedValue;
        const nextY = state.y - dirY * speedValue;

        if (state.room === 'TEMPLE' && state.templeMaze === EMPTY_TEMPLE_MAZE) {
          state.templeMaze = ensureTempleMaze();
        }
        const res = MovementEngine.tryMoveInto(
          moveOutScratch,
          state.x,
          state.y,
          nextX,
          nextY,
          state.room,
          state.templeMaze
        );
        if (res.allowed) {
          if (res.transition) {
            if (res.transition === 'PORCH' || res.transition === 'TEMPLE') {
              state.templeMaze = ensureTempleMaze();
            }
            state.room = res.transition;
            state.x = res.rx;
            state.y = res.ry;
            moved = true;
            setCurrentRoom(res.transition);
            soundEngine.playSfx(14, res.transition === 'TEMPLE' ? 'TEMPLE' : (res.transition === 'FOYER' ? 'HALLWAY' : 'NONE'), res.transition);
            const transitionText = WorldRegistry.rooms[state.room].portalTexts.BACK || `Entered ${WorldRegistry.rooms[state.room].name}.`;
            speak(transitionText);
          } else {
            state.x = nextX;
            state.y = nextY;
            moved = true;
          }
        } else {
          state.isMovingBackward = false;
          if (now - lastWallHitTime >= 350) {
            lastWallHitTime = now;
            soundEngine.playSfx(9, state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE'), state.room);
            speak(WorldRegistry.rooms[state.room].wallHitText);
          }
        }
      }

      // Bobbing & sample-accurate step/gallop audio via zero-alloc PhysicsEngine
      if (moved) {
        const isGalloping = state.isShiftPressed;
        const stride = PhysicsEngine.evaluateStrideInto(strideOutScratch, state.bobFrame, isGalloping, dtScale);
        state.bobFrame = stride.nextBobFrame;
        walkBob = stride.walkBob;

        const currentReverb = state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE');

        if (isGalloping) {
          if (stride.gallopCycleAdvanced) {
            soundEngine.playGallopCycle(currentReverb, state.room);
          }
        } else if (stride.isStepTransition) {
          soundEngine.playSfx(stride.isLeftFoot ? 1 : 2, currentReverb, state.room);
        }
      } else {
        state.bobFrame = 0;
      }

      // 3. Jump physics arc via zero-alloc PhysicsEngine
      if (state.jumpZ > 0) {
        const jumpRes = PhysicsEngine.evaluateJumpArcInto(jumpOutScratch, state.jumpZ, state.jumpVelocity, GameConfig.physics.gravity, dtScale);
        state.jumpZ = jumpRes.nextZ;
        state.jumpVelocity = jumpRes.nextVelocity;

        if (jumpRes.hasLanded) {
          const landReverb = state.room === 'TEMPLE' ? 'TEMPLE' : (state.room === 'FOYER' ? 'HALLWAY' : 'NONE');
          soundEngine.playSfx(4, landReverb, state.room);
          if (state.settings.jumpNotificationsEnabled) {
            if (state.room === 'TEMPLE') {
              speak("Landed paddingly on chiseled temple flooring.");
            } else {
              speak("Landed paddingly on royal checked floor.");
            }
          }
        }
      }

      if (state.barkTimer > 0) state.barkTimer = Math.max(0, state.barkTimer - dtScale);
      let handStateResetJustNow = false;
      if (state.petTimer > 0) {
        state.petTimer = Math.max(0, state.petTimer - dtScale);
        if (state.petTimer === 0) {
          state.handState = 'DEFAULT';
          handStateResetJustNow = true;
        }
      }

      const isActivelyMoving = moved || isTurning || state.jumpZ > 0;

      // Sync isolated React HUD telemetry at ~7.5 Hz during movement, or immediately when settling
      state.frameCounter++;
      if ((wasActivelyMoving && !isActivelyMoving) || handStateResetJustNow || ((state.frameCounter & 7) === 0)) {
        cpuUnit.schedule(syncUiState);
      }
      wasActivelyMoving = isActivelyMoving;

      const isPettingFace = state.petTimer > 0 && state.selectedBeagle !== 'TINA';
      const overlayKey = `${state.selectedBeagle}|${state.selectedRider}|${state.viewMode}|${state.visualMode}|${state.isLeaning ? 1 : 0}|${state.handState}|${isPettingFace ? 1 : 0}|${state.bobFrame.toFixed(3)}|${state.jumpZ.toFixed(3)}|${state.barkTimer > 0 ? 1 : 0}|${state.petTimer > 0 ? 1 : 0}|${renderWidth}x${renderHeight}`;

      // Early sleep check when world and character pose are completely settled
      const isIdleSettled =
        !isActivelyMoving &&
        !state.isBursting &&
        state.barkTimer === 0 &&
        state.petTimer === 0 &&
        worldCacheValid &&
        cachedRoom === state.room &&
        cachedVisualMode === state.visualMode &&
        cachedRenderWidth === renderWidth &&
        cachedRenderHeight === renderHeight &&
        Math.abs(cachedX - state.x) < 1e-4 &&
        Math.abs(cachedY - state.y) < 1e-4 &&
        Math.abs(cachedAngle - state.currentAngle) < 1e-4 &&
        lastPresentedOverlayKey === overlayKey;

      if (isIdleSettled) {
        cpuUnit.process(frameWorkStart);
        isLoopSleeping = true;
        return;
      }

      // --- 4. Mode-7 2.5D Perspective Floor and Ceiling Renderer ---
      const cosLook = TrigLUT.cos(state.currentAngle);
      const sinLook = TrigLUT.sin(state.currentAngle);
      const spriteScale = VisualAnimationGeometry.computeUniformSpriteFitScale(renderWidth, renderHeight, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

      const riderEyeHeight = cachedRiderSpecs.eyeHeight + (state.jumpZ * 0.45);

      const isWorldUnchanged =
        worldCacheValid &&
        cachedRoom === state.room &&
        cachedVisualMode === state.visualMode &&
        cachedRenderWidth === renderWidth &&
        cachedRenderHeight === renderHeight &&
        Math.abs(cachedX - state.x) < 1e-4 &&
        Math.abs(cachedY - state.y) < 1e-4 &&
        Math.abs(cachedAngle - state.currentAngle) < 1e-4 &&
        Math.abs(cachedWalkBob - walkBob) < 1e-4 &&
        Math.abs(cachedJumpZ - state.jumpZ) < 1e-4 &&
        Math.abs(cachedEyeHeight - riderEyeHeight) < 1e-4;

      const didRasterizeWorld = !(isWorldUnchanged && worldCacheCtx);
      if (!didRasterizeWorld && worldCacheCtx) {
        ctx.drawImage(worldCacheCanvas, 0, 0);
      } else {
        const horizon = VisualAnimationGeometry.computeHorizonRow(
          renderHeight,
          -walkBob + (state.jumpZ * 1.5),
          renderHeight / VIRTUAL_HEIGHT
        );
        const safeHorizon = horizon === 0 ? 1 : horizon;
        const useDepthFog = state.visualMode !== '2D_CLASSIC';

        if (state.room === 'TEMPLE' && state.templeMaze === EMPTY_TEMPLE_MAZE) {
          state.templeMaze = ensureTempleMaze();
        }

        GraphicalRendererEngine.renderWorldScanlines32({
          data32,
          renderWidth,
          renderHeight,
          horizon,
          safeHorizon,
          worldX: state.x,
          worldY: state.y,
          cosLook,
          sinLook,
          fovScale: FOV_SCALE,
          riderEyeHeight,
          ceilingHeight: currentRoomData.ceilingHeight,
          room: state.room,
          useDepthFog,
          templeMaze: state.templeMaze
        });

        const drawPortalOverlay = (targetCtx: CanvasRenderingContext2D) => {
          if (state.visualMode !== 'HYBRID_2D_3D') return;
          const focalPx = FOV_SCALE * (renderHeight / VIRTUAL_HEIGHT);
          let portalY = -1;
          const portalColor = PORTAL_OVERLAY_COLORS[state.room];
          if (state.room === 'FOYER') portalY = 0;
          else if (state.room === 'GARDEN') portalY = gardenData.height;
          else if (state.room === 'PORCH') portalY = porchData.height;

          if (portalY >= 0) {
            VisualAnimation3D.projectPerspectiveInto(projLeftBase, doorMinX, portalY, 0, state.x, state.y, riderEyeHeight, state.currentAngle, focalPx, renderWidth, renderHeight, horizon);
            VisualAnimation3D.projectPerspectiveInto(projLeftTop, doorMinX, portalY, 12, state.x, state.y, riderEyeHeight, state.currentAngle, focalPx, renderWidth, renderHeight, horizon);
            VisualAnimation3D.projectPerspectiveInto(projRightBase, doorMaxX, portalY, 0, state.x, state.y, riderEyeHeight, state.currentAngle, focalPx, renderWidth, renderHeight, horizon);
            VisualAnimation3D.projectPerspectiveInto(projRightTop, doorMaxX, portalY, 12, state.x, state.y, riderEyeHeight, state.currentAngle, focalPx, renderWidth, renderHeight, horizon);

            if (projLeftBase.depth > 2 && projRightBase.depth > 2 && (projLeftBase.isVisible || projRightBase.isVisible)) {
              targetCtx.save();
              targetCtx.strokeStyle = portalColor;
              targetCtx.globalAlpha = 0.28;
              targetCtx.lineWidth = Math.max(1.5, renderHeight / 150);
              targetCtx.beginPath();
              targetCtx.moveTo(projLeftBase.screenX, projLeftBase.screenY);
              targetCtx.lineTo(projLeftTop.screenX, projLeftTop.screenY);
              targetCtx.lineTo(projRightTop.screenX, projRightTop.screenY);
              targetCtx.lineTo(projRightBase.screenX, projRightBase.screenY);
              targetCtx.stroke();
              targetCtx.restore();
            }
          }
        };

        // Direct single blit while moving/turning/jumping; populate offscreen cache when stationary
        if (!isActivelyMoving && worldCacheCtx) {
          worldCacheCtx.putImageData(imgData, 0, 0);
          drawPortalOverlay(worldCacheCtx);
          ctx.drawImage(worldCacheCanvas, 0, 0);
          worldCacheValid = true;
          cachedX = state.x;
          cachedY = state.y;
          cachedAngle = state.currentAngle;
          cachedWalkBob = walkBob;
          cachedJumpZ = state.jumpZ;
          cachedRoom = state.room;
          cachedVisualMode = state.visualMode;
          cachedEyeHeight = riderEyeHeight;
          cachedRenderWidth = renderWidth;
          cachedRenderHeight = renderHeight;
        } else {
          ctx.putImageData(imgData, 0, 0);
          drawPortalOverlay(ctx);
          worldCacheValid = false;
        }
      }

      // --- 5. Draw Beagle & Rider Sprite Overlays (Cached Procedural Gradients + Clean Dynamic Limbs, Zero Text Noise) ---
      ctx.save();
      ctx.translate(renderWidth / 2, 0);
      ctx.scale(spriteScale, spriteScale);
      ctx.translate(-VIRTUAL_WIDTH / 2, 0);

      const useSim3D = state.visualMode !== '2D_CLASSIC';
      if (useSim3D) {
        VisualAnimation2D.calculateDepthForeshorteningInto(depthSimScratch, state.bobFrame, state.isLeaning);
        ctx.translate(centerX, VIRTUAL_HEIGHT);
        ctx.scale(depthSimScratch.scaleX, depthSimScratch.scaleY);
        ctx.translate(-centerX, -VIRTUAL_HEIGHT + depthSimScratch.zShift * 0.25);
      }

      const aiVisual = InGameAIVisualsEngine.evaluateCanineVisualStateInto(
        aiVisualScratch,
        cachedBeagleSpecs,
        moved,
        state.barkTimer > 0,
        state.petTimer > 0
      );

      const paletteEntry = VisualAnimationColorPalette.beaglePalette[state.selectedBeagle] || VisualAnimationColorPalette.beaglePalette.JETTA;
      const leanOffset = state.isLeaning ? 12 : 0;
      const barkHeadLift = state.barkTimer > 0 ? Math.sin((state.barkTimer / 25) * Math.PI) * 2.0 : 0;
      const baseHeadY = VIRTUAL_HEIGHT - cachedBeagleSpecs.spriteHeightPx - (walkBob * 0.95) + (state.jumpZ * 1.12) + leanOffset - barkHeadLift;

      const coatColor = paletteEntry.coat;
      const saddleColor = paletteEntry.saddle;
      const skinColor = paletteEntry.skin;
      const earColor = paletteEntry.ear;
      const eyeColor = paletteEntry.eye;
      const collarColor = paletteEntry.collar;
      const decorationColor = cachedBeagleSpecs.decorationColor || paletteEntry.decoration;
      const headRadius = cachedBeagleSpecs.headRadiusPx;
      const scaleKey = spriteScale.toFixed(4);

      // 5A. Bake Torso & Saddle procedural gradient layer once per Beagle/Mode/Scale
      const nextTorsoKey = `${state.selectedBeagle}|${useSim3D ? 1 : 0}|${scaleKey}`;
      if (torsoCacheCtx && torsoCacheKey !== nextTorsoKey) {
        torsoCacheKey = nextTorsoKey;
        const tw = Math.max(1, Math.ceil(VIRTUAL_WIDTH * spriteScale));
        const th = Math.max(1, Math.ceil(VIRTUAL_HEIGHT * spriteScale));
        if (torsoCacheCanvas.width !== tw || torsoCacheCanvas.height !== th) {
          torsoCacheCanvas.width = tw;
          torsoCacheCanvas.height = th;
        }
        torsoCacheCtx.setTransform(1, 0, 0, 1, 0, 0);
        torsoCacheCtx.clearRect(0, 0, tw, th);
        torsoCacheCtx.scale(spriteScale, spriteScale);

        let bodyFill: CanvasGradient | string = coatColor;
        let saddleFill: CanvasGradient | string = saddleColor;
        if (useSim3D) {
          const bodyGrad = torsoCacheCtx.createRadialGradient(centerX - 16, VIRTUAL_HEIGHT - 18, 6, centerX, VIRTUAL_HEIGHT + 8, 68);
          bodyGrad.addColorStop(0, VisualAnimation3D.shadeHexColor(coatColor, highlightMult));
          bodyGrad.addColorStop(0.55, coatColor);
          bodyGrad.addColorStop(1, VisualAnimation3D.shadeHexColor(coatColor, shadowMult));
          bodyFill = bodyGrad;

          const saddleGrad = torsoCacheCtx.createRadialGradient(centerX - 8, VIRTUAL_HEIGHT - 6, 3, centerX, VIRTUAL_HEIGHT + 6, 32);
          saddleGrad.addColorStop(0, VisualAnimation3D.shadeHexColor(saddleColor, highlightMult));
          saddleGrad.addColorStop(0.65, saddleColor);
          saddleGrad.addColorStop(1, VisualAnimation3D.shadeHexColor(saddleColor, shadowMult));
          saddleFill = saddleGrad;
        }

        torsoCacheCtx.fillStyle = bodyFill;
        torsoCacheCtx.strokeStyle = state.selectedBeagle === 'ELSA' ? '#E6EE9C' : '#E0DCD8';
        torsoCacheCtx.beginPath();
        torsoCacheCtx.arc(centerX - 35, VIRTUAL_HEIGHT + 5, 45, 0, Math.PI * 2);
        torsoCacheCtx.arc(centerX + 35, VIRTUAL_HEIGHT + 5, 45, 0, Math.PI * 2);
        torsoCacheCtx.arc(centerX, VIRTUAL_HEIGHT + 10, 50, 0, Math.PI * 2);
        torsoCacheCtx.fill();

        torsoCacheCtx.fillStyle = saddleFill;
        torsoCacheCtx.beginPath();
        torsoCacheCtx.ellipse(centerX, VIRTUAL_HEIGHT + 5, 30, 24, 0, 0, Math.PI * 2);
        torsoCacheCtx.fill();
      }

      // 5B. Bake Head, Collar, Mane, Tiara, Side Markings & Facial Expression once per Beagle/Mode/PetFace/Scale
      const nextHeadKey = `${state.selectedBeagle}|${useSim3D ? 1 : 0}|${isPettingFace ? 1 : 0}|${scaleKey}`;
      if (headCacheCtx && headCacheKey !== nextHeadKey) {
        headCacheKey = nextHeadKey;
        const hw = Math.max(1, Math.ceil(120 * spriteScale));
        const hh = Math.max(1, Math.ceil(104 * spriteScale));
        if (headCacheCanvas.width !== hw || headCacheCanvas.height !== hh) {
          headCacheCanvas.width = hw;
          headCacheCanvas.height = hh;
        }
        headCacheCtx.setTransform(1, 0, 0, 1, 0, 0);
        headCacheCtx.clearRect(0, 0, hw, hh);
        headCacheCtx.scale(spriteScale, spriteScale);
        headCacheCtx.translate(-(centerX - 60), 56);

        let collarFill: CanvasGradient | string = collarColor;
        let headFill: CanvasGradient | string = coatColor;
        if (useSim3D) {
          const collarGrad = headCacheCtx.createLinearGradient(centerX - 25, 7, centerX + 25, 21);
          collarGrad.addColorStop(0, VisualAnimation3D.shadeHexColor(collarColor, shadowMult));
          collarGrad.addColorStop(0.45, VisualAnimation3D.shadeHexColor(collarColor, highlightMult));
          collarGrad.addColorStop(1, VisualAnimation3D.shadeHexColor(collarColor, shadowMult));
          collarFill = collarGrad;

          const headGrad = headCacheCtx.createRadialGradient(centerX - 6, -16, 3, centerX, -10, headRadius + 2);
          headGrad.addColorStop(0, VisualAnimation3D.shadeHexColor(coatColor, highlightMult));
          headGrad.addColorStop(0.65, coatColor);
          headGrad.addColorStop(1, VisualAnimation3D.shadeHexColor(coatColor, shadowMult));
          headFill = headGrad;
        }

        // Neck skin peeking
        headCacheCtx.fillStyle = skinColor;
        headCacheCtx.beginPath();
        headCacheCtx.ellipse(centerX, 5, 12, 10, 0, 0, Math.PI * 2);
        headCacheCtx.fill();

        // Collar
        headCacheCtx.fillStyle = collarFill;
        headCacheCtx.lineWidth = 1;
        headCacheCtx.beginPath();
        headCacheCtx.ellipse(centerX, 14, 25, 7, 0, 0, Math.PI * 2);
        headCacheCtx.fill();
        headCacheCtx.strokeStyle = decorationColor;
        headCacheCtx.stroke();

        // Collar decorations
        headCacheCtx.fillStyle = decorationColor;
        for (let i = -3; i <= 3; i++) {
          const offset = i * 6;
          headCacheCtx.beginPath();
          if (state.selectedBeagle === 'ELSA') {
            headCacheCtx.moveTo(centerX + offset, 12);
            headCacheCtx.lineTo(centerX + offset + 2, 14);
            headCacheCtx.lineTo(centerX + offset, 16);
            headCacheCtx.lineTo(centerX + offset - 2, 14);
          } else if (state.selectedBeagle === 'THELMA') {
            headCacheCtx.moveTo(centerX + offset, 11);
            headCacheCtx.lineTo(centerX + offset + 1.5, 14);
            headCacheCtx.lineTo(centerX + offset, 17);
            headCacheCtx.lineTo(centerX + offset - 1.5, 14);
          } else if (state.selectedBeagle === 'TINA') {
            headCacheCtx.ellipse(centerX + offset, 14, 1.2, 2.5, 0, 0, Math.PI * 2);
          } else {
            headCacheCtx.arc(centerX + offset, 14, 2.0, 0, Math.PI * 2);
          }
          headCacheCtx.fill();
        }

        // Elsa's and Thelma's Mane
        if (state.selectedBeagle === 'ELSA' || state.selectedBeagle === 'THELMA') {
          headCacheCtx.fillStyle = state.selectedBeagle === 'ELSA' ? '#FBC02D' : '#FFFFFF';
          headCacheCtx.beginPath();
          const maneRadiusX = state.selectedBeagle === 'THELMA' ? 15 : 12;
          const maneRadiusY = state.selectedBeagle === 'THELMA' ? 20 : 16;
          headCacheCtx.ellipse(centerX, -18, maneRadiusX, maneRadiusY, 0, 0, Math.PI * 2);
          headCacheCtx.fill();
        }

        // Head
        headCacheCtx.fillStyle = headFill;
        headCacheCtx.beginPath();
        headCacheCtx.arc(centerX, -10, headRadius, 0, Math.PI * 2);
        headCacheCtx.fill();

        // Thelma's Tiara
        if (state.selectedBeagle === 'THELMA') {
          headCacheCtx.fillStyle = useSim3D ? tiaraSimColor : '#FFD700';
          headCacheCtx.beginPath();
          headCacheCtx.moveTo(centerX - 12, -28);
          headCacheCtx.lineTo(centerX - 6, -36);
          headCacheCtx.lineTo(centerX, -40);
          headCacheCtx.lineTo(centerX + 6, -36);
          headCacheCtx.lineTo(centerX + 12, -28);
          headCacheCtx.fill();

          headCacheCtx.fillStyle = '#4CAF50';
          headCacheCtx.beginPath();
          headCacheCtx.arc(centerX, -34, 3, 0, Math.PI * 2);
          headCacheCtx.fill();
        }

        // Side markings
        headCacheCtx.fillStyle = saddleColor;
        headCacheCtx.beginPath();
        headCacheCtx.ellipse(centerX - 12, -12, 11, 14, Math.PI / 12, 0, Math.PI * 2);
        headCacheCtx.ellipse(centerX + 12, -12, 11, 14, -Math.PI / 12, 0, Math.PI * 2);
        headCacheCtx.fill();

        // Facial Features (clean procedural geometry only)
        if (isPettingFace) {
          headCacheCtx.fillStyle = skinColor;
          headCacheCtx.beginPath();
          headCacheCtx.arc(centerX, -2, 8, 0, Math.PI * 2);
          headCacheCtx.fill();

          headCacheCtx.strokeStyle = eyeColor;
          headCacheCtx.lineWidth = 1.5;
          headCacheCtx.beginPath();
          headCacheCtx.arc(centerX - 8, -2, 4, Math.PI, 0, false);
          headCacheCtx.arc(centerX + 8, -2, 4, Math.PI, 0, false);
          headCacheCtx.stroke();

          headCacheCtx.fillStyle = saddleColor;
          headCacheCtx.beginPath();
          headCacheCtx.arc(centerX, 3, 5, 0, Math.PI * 2);
          headCacheCtx.fill();

          headCacheCtx.fillStyle = 'rgba(255, 99, 132, 0.4)';
          headCacheCtx.beginPath();
          headCacheCtx.arc(centerX - 13, 4, 3, 0, Math.PI * 2);
          headCacheCtx.arc(centerX + 13, 4, 3, 0, Math.PI * 2);
          headCacheCtx.fill();
        } else {
          headCacheCtx.fillStyle = saddleColor;
          headCacheCtx.beginPath();
          headCacheCtx.ellipse(centerX, 5, 6, 4, 0, 0, Math.PI * 2);
          headCacheCtx.fill();

          headCacheCtx.fillStyle = eyeColor;
          headCacheCtx.beginPath();
          headCacheCtx.arc(centerX - 14, -4, 2.5, 0, Math.PI * 2);
          headCacheCtx.arc(centerX + 14, -4, 2.5, 0, Math.PI * 2);
          headCacheCtx.fill();
        }
      }

      // 5C. Bake Rider Legs, Triangles, Puffy Shoulders & Apron once per Rider/Mode/Scale
      const nextRiderLegsKey = `${state.selectedRider}|${useSim3D ? 1 : 0}|${scaleKey}`;
      if (riderLegsCacheCtx && riderLegsCacheKey !== nextRiderLegsKey) {
        riderLegsCacheKey = nextRiderLegsKey;
        const rw = Math.max(1, Math.ceil(150 * spriteScale));
        const rh = Math.max(1, Math.ceil(80 * spriteScale));
        if (riderLegsCacheCanvas.width !== rw || riderLegsCacheCanvas.height !== rh) {
          riderLegsCacheCanvas.width = rw;
          riderLegsCacheCanvas.height = rh;
        }
        riderLegsCacheCtx.setTransform(1, 0, 0, 1, 0, 0);
        riderLegsCacheCtx.clearRect(0, 0, rw, rh);
        riderLegsCacheCtx.scale(spriteScale, spriteScale);
        riderLegsCacheCtx.translate(-(centerX - 75), -(VIRTUAL_HEIGHT - 40));

        let legFill: CanvasGradient | string = cachedRiderSpecs.primaryColor;
        if (useSim3D) {
          const legGrad = riderLegsCacheCtx.createLinearGradient(centerX - 55, VIRTUAL_HEIGHT - 20, centerX + 55, VIRTUAL_HEIGHT + 35);
          legGrad.addColorStop(0, VisualAnimation3D.shadeHexColor(cachedRiderSpecs.primaryColor, highlightMult));
          legGrad.addColorStop(0.5, cachedRiderSpecs.primaryColor);
          legGrad.addColorStop(1, VisualAnimation3D.shadeHexColor(cachedRiderSpecs.primaryColor, shadowMult));
          legFill = legGrad;
        }

        riderLegsCacheCtx.fillStyle = legFill;
        riderLegsCacheCtx.beginPath();
        riderLegsCacheCtx.ellipse(centerX - 40, VIRTUAL_HEIGHT + 10, 15, 30, Math.PI / 6, 0, Math.PI * 2);
        riderLegsCacheCtx.ellipse(centerX + 40, VIRTUAL_HEIGHT + 10, 15, 30, -Math.PI / 6, 0, Math.PI * 2);
        riderLegsCacheCtx.fill();

        if (cachedRiderSpecs.hasTrianglesOnLegs) {
          riderLegsCacheCtx.fillStyle = '#4CAF50';
          riderLegsCacheCtx.strokeStyle = '#000000';
          riderLegsCacheCtx.lineWidth = 0.5;
          if (fairyLeftTriValid) {
            riderLegsCacheCtx.beginPath();
            riderLegsCacheCtx.moveTo(fairyLeftTri[0].x, fairyLeftTri[0].y);
            riderLegsCacheCtx.lineTo(fairyLeftTri[1].x, fairyLeftTri[1].y);
            riderLegsCacheCtx.lineTo(fairyLeftTri[2].x, fairyLeftTri[2].y);
            riderLegsCacheCtx.closePath();
            riderLegsCacheCtx.fill();
            riderLegsCacheCtx.stroke();
          }
          if (fairyRightTriValid) {
            riderLegsCacheCtx.beginPath();
            riderLegsCacheCtx.moveTo(fairyRightTri[0].x, fairyRightTri[0].y);
            riderLegsCacheCtx.lineTo(fairyRightTri[1].x, fairyRightTri[1].y);
            riderLegsCacheCtx.lineTo(fairyRightTri[2].x, fairyRightTri[2].y);
            riderLegsCacheCtx.closePath();
            riderLegsCacheCtx.fill();
            riderLegsCacheCtx.stroke();
          }
        }

        if (cachedRiderSpecs.hasPuffyShoulders) {
          riderLegsCacheCtx.fillStyle = useSim3D ? shoulderPuffSimColor : '#F06292';
          riderLegsCacheCtx.beginPath();
          riderLegsCacheCtx.arc(centerX - 50, VIRTUAL_HEIGHT - 20, 12, 0, Math.PI * 2);
          riderLegsCacheCtx.arc(centerX + 50, VIRTUAL_HEIGHT - 20, 12, 0, Math.PI * 2);
          riderLegsCacheCtx.fill();

          riderLegsCacheCtx.fillStyle = '#FAFAFA';
          riderLegsCacheCtx.beginPath();
          riderLegsCacheCtx.ellipse(centerX, VIRTUAL_HEIGHT + 20, 30, 20, 0, 0, Math.PI * 2);
          riderLegsCacheCtx.fill();
        }
      }

      // Composite cached torso + head layers
      if (torsoCacheCtx) {
        ctx.drawImage(torsoCacheCanvas, 0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
      }
      if (headCacheCtx) {
        ctx.drawImage(headCacheCanvas, centerX - 60, baseHeadY - 56, 120, 104);
      }

      // D. Dynamic animated Ears
      ctx.fillStyle = earColor;
      const leftEarBob = VisualAnimation2D.calculateEarBob(state.bobFrame, aiVisual.earFlopFrequencyHz, 2.0) - barkHeadLift * 0.5;
      ctx.beginPath();
      ctx.ellipse(centerX - 22, baseHeadY - 2 + leftEarBob, 11, 20, Math.PI / 10, 0, Math.PI * 2);
      ctx.fill();

      const rightEarBob = -VisualAnimation2D.calculateEarBob(state.bobFrame, aiVisual.earFlopFrequencyHz, 2.0) - barkHeadLift * 0.5;
      ctx.beginPath();
      ctx.ellipse(centerX + 22, baseHeadY - 2 + rightEarBob, 11, 20, -Math.PI / 10, 0, Math.PI * 2);
      ctx.fill();

      // Tina's indigo ear tips & earrings
      if (state.selectedBeagle === 'TINA') {
        ctx.fillStyle = '#303F9F';
        ctx.beginPath();
        ctx.ellipse(centerX - 22, baseHeadY + 10 + leftEarBob, 8, 8, Math.PI / 10, 0, Math.PI);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(centerX + 22, baseHeadY + 10 + rightEarBob, 8, 8, -Math.PI / 10, 0, Math.PI);
        ctx.fill();

        ctx.strokeStyle = '#B71C1C';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(centerX - 28, baseHeadY + 5 + leftEarBob, 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(centerX + 28, baseHeadY + 5 + rightEarBob, 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // D2. Dynamic animated Tail
      ctx.strokeStyle = coatColor;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const isTinaPetting = state.selectedBeagle === 'TINA' && state.petTimer > 0;
      const tailBob = VisualAnimation2D.calculateTailSwing(state.bobFrame, isTinaPetting, aiVisual.tailWagAmplitudeDeg * 0.35);
      ctx.moveTo(centerX, VIRTUAL_HEIGHT + 10);
      ctx.quadraticCurveTo(centerX + 15 + tailBob, VIRTUAL_HEIGHT - 15, centerX + 20 + tailBob, VIRTUAL_HEIGHT - 45);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(centerX + 20 + tailBob, VIRTUAL_HEIGHT - 45, 4, 0, Math.PI * 2);
      ctx.fill();

      // Composite cached Rider legs in RIDER mode
      if (state.viewMode === 'RIDER' && riderLegsCacheCtx) {
        ctx.drawImage(riderLegsCacheCanvas, centerX - 75, VIRTUAL_HEIGHT - 40, 150, 80);
      }

      // G. Dynamic Player's hands (pure procedural geometry — zero visual text or emoji noise)
      const handBobY = VisualAnimation2D.calculateHandBob(state.bobFrame, 1.2);
      const riderSkinColor = cachedRiderSpecs.skinColor;

      if (state.handState === 'PETTING') {
        ctx.fillStyle = riderSkinColor;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.0;

        ctx.beginPath();
        ctx.arc(centerX - 24 + handBobY, baseHeadY - 14, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(centerX + 24 - handBobY, baseHeadY - 14, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (state.handState === 'GRASPING') {
        ctx.fillStyle = riderSkinColor;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.0;

        ctx.beginPath();
        ctx.roundRect(centerX - 12, baseHeadY + 12 + handBobY, 8, 8, 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(centerX + 4, baseHeadY + 12 + handBobY, 8, 8, 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#FF3366';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(centerX - 8, baseHeadY + 14 + handBobY);
        ctx.lineTo(centerX - 22, VIRTUAL_HEIGHT);
        ctx.moveTo(centerX + 8, baseHeadY + 14 + handBobY);
        ctx.lineTo(centerX + 22, VIRTUAL_HEIGHT);
        ctx.stroke();
      } else {
        ctx.fillStyle = riderSkinColor;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.0;

        ctx.beginPath();
        ctx.arc(centerX - 35, baseHeadY + 28, 6, 0, Math.PI * 2);
        ctx.arc(centerX + 35, baseHeadY + 28, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 99, 132, 0.45)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(centerX - 35, baseHeadY + 28);
        ctx.bezierCurveTo(centerX - 20, baseHeadY + 18, centerX - 12, baseHeadY + 14, centerX - 12, baseHeadY + 14);
        ctx.moveTo(centerX + 35, baseHeadY + 28);
        ctx.bezierCurveTo(centerX + 20, baseHeadY + 18, centerX + 12, baseHeadY + 14, centerX + 12, baseHeadY + 14);
        ctx.stroke();
      }

      ctx.restore();
      lastPresentedOverlayKey = overlayKey;
      VisualAnimationEngine.resetFrameTemporaries();
      HardwareVirtualization.endFrame(performance.now() - frameWorkStart, didRasterizeWorld);

      scheduleNextFrame();
    };

    scheduleNextFrame();

    return () => {
      isRunning = false;
      wakeLoopRef.current = null;
      if (animFrameId !== 0) {
        cancelAnimationFrame(animFrameId);
      }
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', measureContainer);
      inputBasicKernel.clearAll();
      if (!isWasmFramebuffer) {
        ramUnit.release(framebufferSlab);
      }
    };
  }, []); // Stable mount lifecycle: reads live settings via stateRef without rebuilding canvas/RAM slab

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans relative overflow-hidden">
      
      {/* 1. Header Area with exact specified content */}
      <header className="bg-slate-950 border-b border-slate-800 py-3 px-6 flex justify-between items-center shadow-md relative z-10">
        <div className="flex items-center gap-3">
          <Dog className="w-8 h-8 text-pink-400" />
          <h1 className="text-sm font-bold tracking-wider leading-tight uppercase text-transparent bg-clip-text bg-gradient-to-r from-pink-400 via-rose-300 to-indigo-400">
            Beagle Ride<br />D&D
          </h1>
        </div>

        {/* Display Current Cardinal Compass Dial */}
        <HeaderCompassDial channel={telemetryChannel} />

        {/* Action Controls Header */}
        <div className="flex items-center gap-3">
          {/* Action controls moved to Menu_Bar below */}
        </div>
      </header>

      {/* 2. Main Play Section */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-4 gap-6 items-stretch relative z-10">
        
        {/* Playfield Frame (Left 3 columns) */}
        <div className="lg:col-span-3 flex flex-col justify-between gap-4">
          
          {/* Compass Strip overlay (controlled by View -> Compass toggle) */}
          {settings.compassEnabled && <CompassStrip channel={telemetryChannel} />}

          <MenuBar settings={settings} onUpdateSettings={setSettings} onTakeScreenshot={handleTakeScreenshot} />
          <div id="HUD_Controls" className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-end gap-3 shadow-lg mb-4">
            <button
              onClick={() => {
                const modes = VisualsModule.supportedModes;
                const next = modes[(modes.indexOf(visualMode) + 1) % modes.length];
                setVisualMode(next);
                soundEngine.playSfx(12);
                const label = next === 'HYBRID_2D_3D' ? 'Hybrid 2-D and 3-D' : (next === 'SIMULATED_3D' ? 'Simulated 3-D' : '2-D Classic');
                speak(`Visual pipeline set to ${label}.`);
              }}
              className="cursor-pointer px-3 py-1.5 rounded-md text-xs font-mono flex items-center gap-1.5 border border-indigo-500/40 bg-slate-900 text-indigo-300 hover:border-indigo-400 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {visualMode === 'HYBRID_2D_3D' ? '2-D + 3-D' : (visualMode === 'SIMULATED_3D' ? 'Sim 3-D' : '2-D Classic')}
            </button>
            <button
              onClick={() => setIsKeyboardModalOpen(true)}
              className="cursor-pointer px-3 py-1.5 rounded-md text-xs font-mono flex items-center gap-1.5 border border-slate-800 bg-slate-800 text-slate-400 hover:border-slate-600 transition-all"
            >
              <Keyboard className="w-3.5 h-3.5" />
              Commands
            </button>
          </div>

          <TelemetryHud channel={telemetryChannel} />

          {/* Core Interactive Canvas Wrapper */}
          <div className="bg-slate-950/80 border-2 border-slate-800 rounded-2xl p-4 md:p-6 flex flex-col items-center justify-center relative group shadow-2xl overflow-hidden">
            
            {settings.paused && (
              <div className="absolute inset-0 z-40 bg-black/60 backdrop-blur-md flex items-center justify-center">
                <div className="text-center">
                  <h2 className="text-4xl font-black text-white tracking-widest uppercase mb-2">Paused</h2>
                  <p className="text-pink-400 font-mono text-sm uppercase tracking-widest">Shift-7 to Resume</p>
                </div>
              </div>
            )}

            {/* HTML5 canvas dynamically sized to ANY screen via ResizeObserver + HardwareVirtualization */}
            <div ref={canvasContainerRef} className="w-full min-h-[260px] h-[52vh] lg:h-[60vh] flex items-center justify-center">
              <canvas
                ref={canvasRef}
                style={{
                  backgroundColor: '#000000',
                  imageRendering: 'pixelated',
                }}
                className="w-full h-full rounded-lg shadow-xl border-4 border-slate-950"
                aria-label="Beagle Ride D&D Game View"
                role="img"
              />
            </div>
          </div>

          {/* Quick HUD controller bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              onClick={barkBeagle}
              className="cursor-pointer bg-gradient-to-r from-pink-600 to-pink-700 hover:from-pink-500 hover:to-pink-600 text-white py-2.5 px-3 rounded-xl border border-pink-500/40 text-xs font-semibold tracking-wider uppercase transition-all shadow-md flex items-center justify-center gap-1.5"
            >
              🐕 Bark (S)
            </button>
            <button
              onClick={petBeagle}
              className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-emerald-300 py-2.5 px-3 rounded-xl border border-slate-700 text-xs font-semibold tracking-wider uppercase transition-all flex items-center justify-center gap-1.5"
            >
              💖 Pet Beagle (P)
            </button>
            <button
              onClick={graspCollar}
              className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-pink-300 py-2.5 px-3 rounded-xl border border-slate-700 text-xs font-semibold tracking-wider uppercase transition-all flex items-center justify-center gap-1.5"
            >
              ⚓ Hold Collar (C)
            </button>
            <button
              onClick={() => {
                if (stateRef.current.jumpZ === 0) {
                  stateRef.current.jumpZ = 0.01;
                  stateRef.current.jumpVelocity = GameConfig.physics.jumpInitialVelocity;
                  lastInputTimeRef.current = performance.now();
                  wakeLoopRef.current?.();
                  soundEngine.playSfx(3);
                }
              }}
              className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-indigo-300 py-2.5 px-3 rounded-xl border border-slate-700 text-xs font-semibold tracking-wider uppercase transition-all flex items-center justify-center gap-1.5"
            >
              🚀 Jump (Space)
            </button>
          </div>
        </div>
      </main>

      <KeyboardCommandsModal isOpen={isKeyboardModalOpen} onClose={() => setIsKeyboardModalOpen(false)} />

      {/* Decorative environment branding floor coordinates at bottom */}
      <footer className="bg-slate-950 py-3 text-center border-t border-slate-800/60 relative z-10">
        <p className="text-xxs font-mono text-slate-500 tracking-wider uppercase">
          ESTABLISHED IN {currentRoom === 'FOYER' ? 'HOUSE/FOYER' : (currentRoom === 'GARDEN' ? 'HOUSE/GARDEN' : (currentRoom === 'PORCH' ? 'HOUSE/FRONT_PORCH' : 'LEVELS/TEMPLE_OF_HAYANA'))} &bull; {currentRoom === 'FOYER' ? 'FOYER' : (currentRoom === 'GARDEN' ? 'GARDEN' : (currentRoom === 'PORCH' ? 'FRONT PORCH' : 'TEMPLE OF HAYANA'))} SURFACE AREA: {currentRoom === 'TEMPLE' ? '2000 X 2000 FT' : (currentRoom === 'PORCH' ? '800 X 200 FT' : '800 X 800 FT')} &bull; {currentRoom === 'FOYER' ? 'CEILING HEIGHT: 30 FT' : (currentRoom === 'GARDEN' ? 'OPEN SUNNY SKY' : (currentRoom === 'PORCH' ? 'CEILING HEIGHT: 9 FT' : 'CEILING HEIGHT: 15 FT (REVERBERANT)'))}
        </p>
      </footer>
    </div>
  );
}
