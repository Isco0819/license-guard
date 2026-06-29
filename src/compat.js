// Static SPDX compatibility matrix (v0 — hardcoded, no external lookup)
// Status: OK | WARN | BLOCK

export const COMPAT_MATRIX = {
  // Permissive — always OK
  "MIT":          "OK",
  "ISC":          "OK",
  "BSD-2-Clause": "OK",
  "BSD-3-Clause": "OK",
  "Apache-2.0":   "OK",
  "0BSD":         "OK",
  "Unlicense":    "OK",
  "CC0-1.0":      "OK",
  // Weak copyleft — warn, may require disclosure
  "LGPL-2.0-only":   "WARN",
  "LGPL-2.0-or-later":"WARN",
  "LGPL-2.1-only":   "WARN",
  "LGPL-2.1-or-later":"WARN",
  "LGPL-3.0-only":   "WARN",
  "LGPL-3.0-or-later":"WARN",
  "MPL-2.0":         "WARN",
  "CDDL-1.0":        "WARN",
  "EPL-1.0":         "WARN",
  "EPL-2.0":         "WARN",
  // Strong copyleft — block for proprietary use
  "GPL-2.0-only":    "BLOCK",
  "GPL-2.0-or-later":"BLOCK",
  "GPL-3.0-only":    "BLOCK",
  "GPL-3.0-or-later":"BLOCK",
  "AGPL-3.0-only":   "BLOCK",
  "AGPL-3.0-or-later":"BLOCK",
  "SSPL-1.0":        "BLOCK",
  "BUSL-1.1":        "BLOCK",
  // Legacy shorthand aliases
  "GPL-2.0":   "BLOCK",
  "GPL-3.0":   "BLOCK",
  "LGPL-2.1":  "WARN",
  "LGPL-3.0":  "WARN",
  "AGPL-3.0":  "BLOCK",
};

export const STATUS_MESSAGES = {
  OK:    "Compatible — permissive license, no restrictions.",
  WARN:  "Caution — weak copyleft. Review disclosure obligations before shipping.",
  BLOCK: "Incompatible — strong copyleft / non-commercial. Do NOT include in proprietary projects.",
  UNKNOWN: "Unknown license — manual review required.",
};

/**
 * Load .licenseguardrc overrides (allowlist / denylist).
 * Returns { allowlist: string[], denylist: string[] }
 */
export async function loadRc(rcPath = ".licenseguardrc") {
  try {
    const { readFile } = await import("fs/promises");
    const raw = await readFile(rcPath, "utf8");
    const cfg = JSON.parse(raw);
    return {
      allowlist: cfg.allowlist ?? [],
      denylist:  cfg.denylist  ?? [],
    };
  } catch {
    return { allowlist: [], denylist: [] };
  }
}

/**
 * Resolve status for a given SPDX identifier, applying rc overrides.
 */
export function resolveStatus(spdxId, { allowlist = [], denylist = [] } = {}) {
  if (denylist.includes(spdxId))  return "BLOCK";
  if (allowlist.includes(spdxId)) return "OK";
  return COMPAT_MATRIX[spdxId] ?? "UNKNOWN";
}
