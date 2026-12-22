/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { XMLConfig, DEFAULT_XML_CONFIG } from "./General/index";

export interface VisualLayerSpec {
  id: string;
  zIndex: number;
  width: number;
  height: number;
  opacity: number;
}

/**
 * XML Visual Layer & Viewport Scene Serialization Controller.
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

  public serializeLayerManifest(layers: VisualLayerSpec[]): string {
    const sorted = [...layers].sort((a, b) => a.zIndex - b.zIndex);
    const items = sorted.map(
      l =>
        `  <Layer id="${this.escapeAttr(l.id)}" zIndex="${l.zIndex}" width="${l.width}" height="${l.height}" opacity="${l.opacity.toFixed(3)}" />`
    );
    return ["<VisualLayers>", ...items, "</VisualLayers>"].join("\n");
  }
}

export const xMLController = new XMLController();
export default xMLController;
