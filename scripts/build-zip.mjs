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
import { assertPackageFilesExist, packageFiles } from "./manifest-files.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DIST = resolve(ROOT, "dist");

const manifest = JSON.parse(readFileSync(resolve(ROOT, "manifest.json"), "utf8"));
const out = `cte-pulse-v${manifest.version}.zip`;

if (!existsSync(DIST)) mkdirSync(DIST, { recursive: true });
if (existsSync(resolve(DIST, out))) rmSync(resolve(DIST, out));

// Keep the core allow-list small, then automatically include every asset the
// manifest declares. This prevents a valid-looking ZIP from silently omitting
// newly added content scripts.
const include = packageFiles(manifest);
assertPackageFilesExist(ROOT, include);

const cmd = `cd "${ROOT}" && zip -r "${resolve(DIST, out)}" ${include.map((p) => `"${p}"`).join(" ")} -x "*.DS_Store" "*/node_modules/*"`;
execSync(cmd, { stdio: "inherit" });

console.log(`\n✓ Built ${DIST}/${out}`);
