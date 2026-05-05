// Build a Chrome-Web-Store-ready zip of the extension. Excludes dev-only
// files (tests, scripts, store-assets, .git, node_modules).
//
//   node scripts/build-zip.mjs
//
// Output: dist/cte-pulse-v<version>.zip

import { readFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DIST = resolve(ROOT, "dist");

const manifest = JSON.parse(readFileSync(resolve(ROOT, "manifest.json"), "utf8"));
const out = `cte-pulse-v${manifest.version}.zip`;

if (!existsSync(DIST)) mkdirSync(DIST, { recursive: true });
if (existsSync(resolve(DIST, out))) rmSync(resolve(DIST, out));

// Files to bundle. Listed explicitly to avoid surprise inclusion of
// large/private files. Add new top-level files here as needed.
const include = [
  "manifest.json",
  "bridge.js",
  "content.js",
  "starchart.js",
  "cte.js",
  "cte-publish.js",
  "popup.html",
  "popup.js",
  "styles.css",
  "cte.css",
  "cte-publish.css",
  "lib",
  "icons",
  "_locales",
  "LICENSE",
];

const cmd = `cd "${ROOT}" && zip -r "${resolve(DIST, out)}" ${include.map((p) => `"${p}"`).join(" ")} -x "*.DS_Store" "*/node_modules/*"`;
execSync(cmd, { stdio: "inherit" });

console.log(`\n✓ Built ${DIST}/${out}`);
