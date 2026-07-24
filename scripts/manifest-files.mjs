import { existsSync } from "node:fs";
import { resolve } from "node:path";

const CORE_FILES = [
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

export function manifestAssetFiles(manifest) {
  const files = new Set();

  if (manifest.action?.default_popup) files.add(manifest.action.default_popup);
  for (const icon of Object.values(manifest.icons ?? {})) files.add(icon);

  for (const contentScript of manifest.content_scripts ?? []) {
    for (const script of contentScript.js ?? []) files.add(script);
    for (const stylesheet of contentScript.css ?? []) files.add(stylesheet);
  }

  return [...files];
}

export function packageFiles(manifest) {
  return [...new Set([...CORE_FILES, ...manifestAssetFiles(manifest)])];
}

export function assertPackageFilesExist(root, files) {
  const missing = files.filter((file) => !existsSync(resolve(root, file)));
  if (missing.length > 0) {
    throw new Error(`Extension package references missing files: ${missing.join(", ")}`);
  }
}
