/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { PHPConfig, DEFAULT_PHP_CONFIG } from "./General/index";

/**
 * Associative Audio Patch Map & Parameter Serializer Controller.
 */
export class PHPController {
  private config: PHPConfig = { ...DEFAULT_PHP_CONFIG };
  private patches: Record<string, Record<string, string | number>> = {};

  public getStatus() {
    return {
      module: "PHP",
      active: true,
      patchCount: Object.keys(this.patches).length,
      config: this.config,
    };
  }

  public setPatch(id: string, params: Record<string, string | number>): void {
    this.patches[id] = { ...params };
  }

  public getPatch(id: string): Record<string, string | number> | null {
    return this.patches[id] ? { ...this.patches[id] } : null;
  }

  public parsePatchQuery(queryString: string): Record<string, string> {
    const clean = queryString.startsWith("?") ? queryString.slice(1) : queryString;
    const out: Record<string, string> = {};
    if (!clean) return out;
    for (const pair of clean.split("&")) {
      const idx = pair.indexOf("=");
      if (idx === -1) {
        out[decodeURIComponent(pair)] = "";
      } else {
        out[decodeURIComponent(pair.slice(0, idx))] = decodeURIComponent(pair.slice(idx + 1));
      }
    }
    return out;
  }
}

export const pHPController = new PHPController();
export default pHPController;
