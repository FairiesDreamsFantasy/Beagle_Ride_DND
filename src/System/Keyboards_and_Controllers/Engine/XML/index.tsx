/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { XMLConfig, DEFAULT_XML_CONFIG } from "./General/index";

/**
 * XML Input Profile Serializer Controller.
 * Serializes key-binding entries into escaped XML configuration elements.
 */
export class XMLController {
  private config: XMLConfig = { ...DEFAULT_XML_CONFIG };

  public getStatus() {
    return { module: "XML", active: true, config: this.config };
  }

  private escapeAttr(val: string): string {
    return val.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  public serializeBindingProfile(bindings: readonly { action: string; key: string; modifier?: string }[]): string {
    const lines = ['<InputProfile version="1.0">'];
    for (const b of bindings) {
      const modAttr = b.modifier ? ` modifier="${this.escapeAttr(b.modifier)}"` : "";
      lines.push(`  <Binding action="${this.escapeAttr(b.action)}" key="${this.escapeAttr(b.key)}"${modAttr} />`);
    }
    lines.push("</InputProfile>");
    return lines.join("\n");
  }
}

export const xMLController = new XMLController();
export default xMLController;
