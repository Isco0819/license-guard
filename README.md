# LicenseGuard

OSS license compatibility checker — MCP safety-gate server + CLI auditor.

## Features

- **MCP tool** `check_license_compatibility` — queries npm registry, classifies license as OK / WARN / BLOCK
- **MCP tool** `batch_check_licenses` — check multiple packages at once
- **CLI** `license-guard audit` — scans local `node_modules`, prints color-coded table
- **CLI** `license-guard check <pkg>` — one-off npm package check
- **`.licenseguardrc`** — custom allowlist / denylist overrides

## Compatibility Matrix

| Status | Licenses |
|--------|----------|
| ✅ OK | MIT, ISC, BSD-2/3-Clause, Apache-2.0, 0BSD, Unlicense, CC0-1.0 |
| ⚠️ WARN | LGPL-*, MPL-2.0, CDDL-1.0, EPL-1/2.0 |
| 🚫 BLOCK | GPL-2/3, AGPL-3.0, SSPL-1.0, BUSL-1.1 |

## Install

```bash
npm install
```

## CLI Usage

```bash
# Audit node_modules in current directory
npx license-guard audit

# Audit a specific directory
npx license-guard audit /path/to/project

# Check a single package
npx license-guard check express
npx license-guard check react
```

Exit code `1` if any BLOCK licenses are detected (safe for CI pipelines).

## MCP Server Usage

Add to your MCP client config (e.g. Claude Desktop `claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "license-guard": {
      "command": "node",
      "args": ["/path/to/license-guard/src/mcp.js"]
    }
  }
}
```

Then call from any MCP client:

```
check_license_compatibility("express", "MIT")
check_license_compatibility("mongoose", "Apache-2.0")

batch_check_licenses(["react", "lodash", "gpl-module"], "MIT")
```

## Config: `.licenseguardrc`

Place in your project root:

```json
{
  "allowlist": ["LicenseRef-custom-permissive"],
  "denylist":  ["BUSL-1.1", "CC-BY-NC-4.0"]
}
```

- **allowlist** — treat these SPDX IDs as OK regardless of matrix
- **denylist** — treat these SPDX IDs as BLOCK regardless of matrix

## Stack

- Node.js 18+
- `@modelcontextprotocol/sdk` — MCP server
- `license-checker-rseidelsohn` — local node_modules scanner
- No paid APIs — uses public `registry.npmjs.org` only
