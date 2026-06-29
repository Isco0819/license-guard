#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { resolveStatus, STATUS_MESSAGES, loadRc } from "./compat.js";

const server = new McpServer({
  name: "license-guard",
  version: "0.1.0",
});

/**
 * Fetch license field from public npm registry (no auth required).
 * Returns the SPDX string or null if not found.
 */
async function fetchNpmLicense(packageName) {
  const url = `https://registry.npmjs.org/${encodeURIComponent(packageName)}/latest`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`npm registry returned ${res.status} for "${packageName}"`);
  const data = await res.json();
  // license field may be a string or { type: string }
  if (typeof data.license === "string") return data.license;
  if (data.license?.type) return data.license.type;
  return null;
}

server.tool(
  "check_license_compatibility",
  {
    packageName:    z.string().describe("npm package name (e.g. 'express')"),
    projectLicense: z.string().optional().describe("Your project's SPDX license (e.g. 'MIT'). Optional context."),
  },
  async ({ packageName, projectLicense }) => {
    const rc = await loadRc();
    let pkgLicense;
    try {
      pkgLicense = await fetchNpmLicense(packageName);
    } catch (err) {
      return {
        content: [{
          type: "text",
          text: JSON.stringify({ error: err.message }, null, 2),
        }],
        isError: true,
      };
    }

    if (!pkgLicense) {
      return {
        content: [{
          type: "text",
          text: JSON.stringify({
            package: packageName,
            license: null,
            status: "UNKNOWN",
            message: STATUS_MESSAGES.UNKNOWN,
          }, null, 2),
        }],
      };
    }

    const status = resolveStatus(pkgLicense, rc);
    const result = {
      package:        packageName,
      license:        pkgLicense,
      status,
      message:        STATUS_MESSAGES[status] ?? STATUS_MESSAGES.UNKNOWN,
      projectLicense: projectLicense ?? null,
    };

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }
);

server.tool(
  "batch_check_licenses",
  {
    packages:       z.array(z.string()).describe("List of npm package names"),
    projectLicense: z.string().optional(),
  },
  async ({ packages, projectLicense }) => {
    const rc = await loadRc();
    const results = await Promise.all(
      packages.map(async (packageName) => {
        try {
          const pkgLicense = await fetchNpmLicense(packageName);
          if (!pkgLicense) return { package: packageName, license: null, status: "UNKNOWN" };
          const status = resolveStatus(pkgLicense, rc);
          return { package: packageName, license: pkgLicense, status };
        } catch (err) {
          return { package: packageName, license: null, status: "ERROR", error: err.message };
        }
      })
    );

    const summary = { OK: 0, WARN: 0, BLOCK: 0, UNKNOWN: 0, ERROR: 0 };
    for (const r of results) summary[r.status] = (summary[r.status] ?? 0) + 1;

    return {
      content: [{
        type: "text",
        text: JSON.stringify({ summary, projectLicense: projectLicense ?? null, results }, null, 2),
      }],
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
