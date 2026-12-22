/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { UbuntuConfig, DEFAULT_UBUNTU_CONFIG } from "./General/index";

export interface UbuntuRuntimeProfile {
  distro: string;
  desktopEnvironment: string;
  packageManager: string;
  audioBackend: "PipeWire" | "PulseAudio" | "ALSA";
  pageSizeBytes: number;
}

/**
 * Ubuntu Controller.
 */
export class UbuntuController {
  private config: UbuntuConfig = { ...DEFAULT_UBUNTU_CONFIG };

  public getStatus() {
    return {
      module: "Ubuntu",
      active: true,
      config: this.config,
      profile: this.getRuntimeProfile(),
    };
  }

  public getRuntimeProfile(): UbuntuRuntimeProfile {
    return {
      distro: this.config.type,
      desktopEnvironment: "GNOME",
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

export const ubuntuController = new UbuntuController();
export default ubuntuController;
