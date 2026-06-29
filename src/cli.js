#!/usr/bin/env node
import { createRequire } from "module";
import { resolveStatus, STATUS_MESSAGES, loadRc } from "./compat.js";

const require = createRequire(import.meta.url);

const COLORS = {
  OK:      "\x1b[32m",  // green
  WARN:    "\x1b[33m",  // yellow
  BLOCK:   "\x1b[31m",  // red
  UNKNOWN: "\x1b[90m",  // grey
  RESET:   "\x1b[0m",
};

function colorize(status, text) {
  return `${COLORS[status] ?? ""}${text}${COLORS.RESET}`;
}

function printTable(rows) {
  const cols = ["Package", "Version", "License", "Status"];
  const widths = cols.map((c, i) =>
    Math.max(c.length, ...rows.map((r) => String(r[i] ?? "").length))
  );
  const sep = widths.map((w) => "-".repeat(w)).join("-+-");
  const header = cols.map((c, i) => c.padEnd(widths[i])).join(" | ");
  console.log(header);
  console.log(sep);
  for (const row of rows) {
    const status = row[3];
    const line = row.map((cell, i) => String(cell ?? "").padEnd(widths[i])).join(" | ");
    console.log(colorize(status, line));
  }
}

async function cmdAudit(args) {
  const startDir = args[0] ?? process.cwd();
  const rc = await loadRc();

  let licenseData;
  try {
    // license-checker-rseidelsohn uses CommonJS
    const licenseChecker = require("license-checker-rseidelsohn");
    licenseData = await new Promise((resolve, reject) => {
      licenseChecker.init({ start: startDir, production: false }, (err, data) => {
        if (err) reject(err);
        else resolve(data);
      });
    });
  } catch (err) {
    console.error(`Error running license-checker: ${err.message}`);
    console.error("Make sure node_modules exists in the target directory.");
    process.exit(1);
  }

  const rows = [];
  let blockCount = 0;
  let warnCount = 0;

  for (const [pkgAtVersion, info] of Object.entries(licenseData)) {
    // pkgAtVersion is "name@version"
    const atIdx = pkgAtVersion.lastIndexOf("@");
    const name    = pkgAtVersion.slice(0, atIdx);
    const version = pkgAtVersion.slice(atIdx + 1);
    const rawLicense = Array.isArray(info.licenses)
      ? info.licenses.join(", ")
      : info.licenses ?? "UNKNOWN";

    // Use primary token for matrix lookup
    const primarySpdx = rawLicense.split(/[,\s()/]+/)[0].trim();
    const status = resolveStatus(primarySpdx, rc);

    if (status === "BLOCK") blockCount++;
    if (status === "WARN")  warnCount++;

    rows.push([name, version, rawLicense, status]);
  }

  // Sort: BLOCK first, then WARN, then rest
  const ORDER = { BLOCK: 0, WARN: 1, UNKNOWN: 2, OK: 3 };
  rows.sort((a, b) => (ORDER[a[3]] ?? 9) - (ORDER[b[3]] ?? 9));

  console.log(`\nLicense Audit — ${startDir}\n`);
  printTable(rows);

  console.log(`\nTotal: ${rows.length} packages`);
  if (blockCount) console.log(colorize("BLOCK", `  BLOCK : ${blockCount}`));
  if (warnCount)  console.log(colorize("WARN",  `  WARN  : ${warnCount}`));
  console.log(colorize("OK", `  OK    : ${rows.filter((r) => r[3] === "OK").length}`));

  if (blockCount > 0) {
    console.error("\n[license-guard] BLOCKED licenses detected. Review required.");
    process.exit(1);
  }
}

async function cmdCheck(args) {
  const packageName = args[0];
  if (!packageName) {
    console.error("Usage: license-guard check <package-name>");
    process.exit(1);
  }

  const { fetchNpmLicense } = await import("./mcp.js").catch(() => null) ?? {};
  // Inline fetch to avoid importing the full MCP server
  const url = `https://registry.npmjs.org/${encodeURIComponent(packageName)}/latest`;
  let pkgLicense;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    pkgLicense = typeof data.license === "string" ? data.license : data.license?.type ?? null;
  } catch (err) {
    console.error(`Failed to fetch "${packageName}" from npm: ${err.message}`);
    process.exit(1);
  }

  const rc = await loadRc();
  const status = pkgLicense ? resolveStatus(pkgLicense, rc) : "UNKNOWN";
  const message = STATUS_MESSAGES[status] ?? STATUS_MESSAGES.UNKNOWN;

  console.log(`\nPackage : ${packageName}`);
  console.log(`License : ${pkgLicense ?? "not found"}`);
  console.log(`Status  : ${colorize(status, status)}`);
  console.log(`Message : ${message}\n`);

  if (status === "BLOCK") process.exit(1);
}

// --- entrypoint ---
const [, , command, ...rest] = process.argv;

switch (command) {
  case "audit":
    await cmdAudit(rest);
    break;
  case "check":
    await cmdCheck(rest);
    break;
  default:
    console.log(`
license-guard — OSS license compatibility checker

Commands:
  audit [dir]        Scan node_modules in [dir] (default: cwd)
  check <package>    Check a single npm package by name

Config:
  .licenseguardrc    JSON file with { "allowlist": [], "denylist": [] }
`);
    process.exit(0);
}
