/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export * from "./General/index";
import { PHPConfig, DEFAULT_PHP_CONFIG } from "./General/index";

/**
 * PHP Associative Dictionary & Serialization Controller.
 * Provides deterministic query-string encoding/decoding and associative map merging.
 */
export class PHPController {
  private config: PHPConfig = { ...DEFAULT_PHP_CONFIG };

  public getStatus() {
    return { module: "PHP", active: true, config: this.config };
  }

  public httpBuildQuery(params: Record<string, string | number | boolean>): string {
    return Object.entries(params)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join("&");
  }

  public parseStr(query: string): Record<string, string> {
    const clean = query.startsWith("?") ? query.slice(1) : query;
    const out: Record<string, string> = {};
    if (!clean) return out;
    for (const pair of clean.split("&")) {
      if (!pair) continue;
      const eqIdx = pair.indexOf("=");
      if (eqIdx < 0) {
        out[decodeURIComponent(pair)] = "";
      } else {
        out[decodeURIComponent(pair.slice(0, eqIdx))] = decodeURIComponent(pair.slice(eqIdx + 1));
      }
    }
    return out;
  }

  public arrayMerge<T extends Record<string, unknown>>(base: T, override: Partial<T>): T {
    return { ...base, ...override };
  }
}

export const pHPController = new PHPController();
export default pHPController;
