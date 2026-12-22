/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { LubuntuConfig, DEFAULT_LUBUNTU_CONFIG } from "./General/index";

export interface LubuntuRuntimeProfile {
  distro: string;
  desktopEnvironment: string;
  packageManager: string;
  audioBackend: "PipeWire" | "PulseAudio" | "ALSA";
  pageSizeBytes: number;
}

/**
 * Lubuntu Controller.
 */
export class LubuntuController {
  private config: LubuntuConfig = { ...DEFAULT_LUBUNTU_CONFIG };

  public getStatus() {
    return {
      module: "Lubuntu",
      active: true,
      config: this.config,
      profile: this.getRuntimeProfile(),
    };
  }

  public getRuntimeProfile(): LubuntuRuntimeProfile {
    return {
      distro: this.config.type,
      desktopEnvironment: "LXQt",
      packageManager: "apt",
      audioBackend: "PulseAudio",
      pageSizeBytes: 4096,
    };
  }

  public alignToPageSize(bytes: number): number {
    const page = 4096;
    return Math.ceil(Math.max(0, bytes | 0) / page) * page;
  }
}

export const lubuntuController = new LubuntuController();
export default lubuntuController;
