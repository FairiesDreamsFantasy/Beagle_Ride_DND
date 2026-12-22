/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { ArchConfig, DEFAULT_ARCH_CONFIG } from "./General/index";

export interface LinuxRuntimeProfile {
  distro: string;
  packageManager: string;
  audioBackend: "PipeWire" | "PulseAudio" | "ALSA";
  displayProtocol: "Wayland" | "X11";
  pageSizeBytes: number;
}

/**
 * Arch Controller.
 */
export class ArchController {
  private config: ArchConfig = { ...DEFAULT_ARCH_CONFIG };

  public getStatus() {
    return {
      module: "Arch",
      active: true,
      config: this.config,
      profile: this.getRuntimeProfile(),
    };
  }

  public getRuntimeProfile(): LinuxRuntimeProfile {
    return {
      distro: this.config.type,
      packageManager: "pacman",
      audioBackend: "PipeWire",
      displayProtocol: "Wayland",
      pageSizeBytes: 4096,
    };
  }

  public alignToPageSize(bytes: number): number {
    const page = 4096;
    const safeBytes = Math.max(0, bytes | 0);
    return Math.ceil(safeBytes / page) * page;
  }
}

export const archController = new ArchController();
export default archController;
