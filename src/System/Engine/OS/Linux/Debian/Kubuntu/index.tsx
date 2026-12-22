/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { KubuntuConfig, DEFAULT_KUBUNTU_CONFIG } from "./General/index";

export interface KubuntuRuntimeProfile {
  distro: string;
  desktopEnvironment: string;
  packageManager: string;
  audioBackend: "PipeWire" | "PulseAudio" | "ALSA";
  pageSizeBytes: number;
}

/**
 * Kubuntu Controller.
 */
export class KubuntuController {
  private config: KubuntuConfig = { ...DEFAULT_KUBUNTU_CONFIG };

  public getStatus() {
    return {
      module: "Kubuntu",
      active: true,
      config: this.config,
      profile: this.getRuntimeProfile(),
    };
  }

  public getRuntimeProfile(): KubuntuRuntimeProfile {
    return {
      distro: this.config.type,
      desktopEnvironment: "KDE Plasma",
      packageManager: "apt",
      audioBackend: "PipeWire",
      pageSizeBytes: 4096,
    };
  }

  public alignToPageSize(bytes: number): number {
    const page = 4096;
    return Math.ceil(Math.max(0, bytes | 0) / page) * page;
  }
}

export const kubuntuController = new KubuntuController();
export default kubuntuController;
