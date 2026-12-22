/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { XubuntuConfig, DEFAULT_XUBUNTU_CONFIG } from "./General/index";

export interface XubuntuRuntimeProfile {
  distro: string;
  desktopEnvironment: string;
  packageManager: string;
  audioBackend: "PipeWire" | "PulseAudio" | "ALSA";
  pageSizeBytes: number;
}

/**
 * Xubuntu Controller.
 */
export class XubuntuController {
  private config: XubuntuConfig = { ...DEFAULT_XUBUNTU_CONFIG };

  public getStatus() {
    return {
      module: "Xubuntu",
      active: true,
      config: this.config,
      profile: this.getRuntimeProfile(),
    };
  }

  public getRuntimeProfile(): XubuntuRuntimeProfile {
    return {
      distro: this.config.type,
      desktopEnvironment: "XFCE",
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

export const xubuntuController = new XubuntuController();
export default xubuntuController;
