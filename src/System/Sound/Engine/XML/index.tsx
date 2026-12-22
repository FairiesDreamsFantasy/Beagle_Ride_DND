/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { XMLConfig, DEFAULT_XML_CONFIG } from "./General/index";

export interface AcousticProfileSpec {
  roomId: string;
  reverbDecaySec: number;
  lowPassHz: number;
  masterGain: number;
}

/**
 * XML Acoustic Profile Serialization Controller.
 */
export class XMLController {
  private config: XMLConfig = { ...DEFAULT_XML_CONFIG };

  public getStatus() {
    return { module: "XML", active: true, config: this.config };
  }

  private escapeAttr(value: string): string {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  public serializeAcousticProfile(profiles: AcousticProfileSpec[]): string {
    const nodes = profiles.map(
      p =>
        `  <Room id="${this.escapeAttr(p.roomId)}" reverbDecaySec="${p.reverbDecaySec.toFixed(2)}" lowPassHz="${p.lowPassHz.toFixed(0)}" masterGain="${p.masterGain.toFixed(3)}" />`
    );
    return ["<AcousticProfiles>", ...nodes, "</AcousticProfiles>"].join("\n");
  }
}

export const xMLController = new XMLController();
export default xMLController;
