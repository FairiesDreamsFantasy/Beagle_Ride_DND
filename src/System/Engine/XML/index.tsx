/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { XMLConfig, DEFAULT_XML_CONFIG } from "./General/index";

export interface XMLNode {
  tag: string;
  attributes: Record<string, string>;
  children: XMLNode[];
  text?: string;
}

/**
 * XML Tree Parser & Serialization Controller.
 * Provides hierarchical node serialization and document tree building.
 */
export class XMLController {
  private config: XMLConfig = { ...DEFAULT_XML_CONFIG };

  public getStatus() {
    return { module: "XML", active: true, config: this.config };
  }

  private escapeText(value: string): string {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /**
   * Serializes an XMLNode hierarchy into a well-formed XML string.
   */
  public serialize(node: XMLNode, indent: number = 0): string {
    const spaces = " ".repeat(Math.max(0, indent));
    const safeTag = node.tag.replace(/[^A-Za-z0-9_.:-]/g, "_");
    const attrStr = Object.entries(node.attributes)
      .map(([k, v]) => ` ${k.replace(/[^A-Za-z0-9_.:-]/g, "_")}="${this.escapeText(v).replace(/"/g, "&quot;")}"`)
      .join("");

    if (node.children.length === 0 && !node.text) {
      return `${spaces}<${safeTag}${attrStr} />`;
    }

    if (node.children.length === 0 && node.text) {
      return `${spaces}<${safeTag}${attrStr}>${this.escapeText(node.text)}</${safeTag}>`;
    }

    const childLines = node.children.map(c => this.serialize(c, indent + 2)).join("\n");
    return `${spaces}<${safeTag}${attrStr}>\n${childLines}\n${spaces}</${safeTag}>`;
  }
}

export const xMLController = new XMLController();
export default xMLController;
