// Build a Chrome-Web-Store-ready zip of the extension. Excludes dev-only
// files (tests, scripts, store-assets, .git, node_modules).
//
//   node scripts/build-zip.mjs
//
// Output: dist/cte-pulse-v<version>.zip
//
// Fails closed when manifest.json references a file that is not in the
// include list (1.4.0 shipped a list that missed three content scripts, so
// the zip could not be loaded). Uses `zip` when present, else python's
// zipfile module (Windows Git Bash has no `zip`).

import { readFileSync, mkdirSync, existsSync, rmSync, statSync } from "node:fs";
import { execSync, spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const DIST = resolve(ROOT, "dist");

const manifest = JSON.parse(readFileSync(resolve(ROOT, "manifest.json"), "utf8"));
const out = `cte-pulse-v${manifest.version}.zip`;
const outPath = resolve(DIST, out);

// Files to bundle. Listed explicitly to avoid surprise inclusion of
// large/private files. Add new top-level files here as needed.
const include = [
  "manifest.json",
  "background.js",
  "bridge.js",
  "content.js",
  "starchart.js",
  "cte.js",
  "cte-publish.js",
  "cte-engagement.js",
  "cte-linkedin.js",
  "cte-bsky.js",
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

// Every file the manifest names must exist and be covered by `include`.
function manifestFiles(m) {
  const files = new Set();
  for (const cs of m.content_scripts || []) {
    for (const f of [...(cs.js || []), ...(cs.css || [])]) files.add(f);
  }
  for (const f of Object.values(m.icons || {})) files.add(f);
  if (m.action?.default_popup) files.add(m.action.default_popup);
  if (m.background?.service_worker) files.add(m.background.service_worker);
  if (m.default_locale) files.add(`_locales/${m.default_locale}/messages.json`);
  return [...files];
}

const problems = [];
for (const f of manifestFiles(manifest)) {
  if (!existsSync(resolve(ROOT, f))) problems.push(`missing on disk: ${f}`);
  const covered = include.some((p) => f === p || f.startsWith(p + "/"));
  if (!covered) problems.push(`not in include list: ${f}`);
}
for (const p of include) {
  if (!existsSync(resolve(ROOT, p))) problems.push(`include entry missing on disk: ${p}`);
}
if (problems.length) {
  console.error("build-zip: manifest and include list disagree:\n  " + problems.join("\n  "));
  process.exit(1);
}

if (!existsSync(DIST)) mkdirSync(DIST, { recursive: true });
if (existsSync(outPath)) rmSync(outPath);

const hasZip = spawnSync("zip", ["-v"], { stdio: "ignore" }).status === 0;
if (hasZip) {
  const cmd = `cd "${ROOT}" && zip -r "${outPath}" ${include.map((p) => `"${p}"`).join(" ")} -x "*.DS_Store" "*/node_modules/*"`;
  execSync(cmd, { stdio: "inherit" });
} else {
  const py = `
import os, sys, zipfile
root, out, items = sys.argv[1], sys.argv[2], sys.argv[3:]
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for item in items:
        p = os.path.join(root, item)
        paths = [p] if os.path.isfile(p) else [os.path.join(d, f) for d, _, fs in os.walk(p) for f in sorted(fs)]
        for f in paths:
            if f.endswith(".DS_Store") or "node_modules" in f:
                continue
            z.write(f, os.path.relpath(f, root).replace(os.sep, "/"))
`;
  let ok = false;
  for (const bin of ["python", "python3"]) {
    const r = spawnSync(bin, ["-c", py, ROOT, outPath, ...include], { stdio: "inherit" });
    if (r.status === 0) { ok = true; break; }
  }
  if (!ok) {
    console.error("build-zip: neither `zip` nor a working python was found");
    process.exit(1);
  }
}

console.log(`\n✓ Built ${outPath} (${statSync(outPath).size} bytes)`);
