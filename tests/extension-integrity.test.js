import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import manifest from "../manifest.json";
import {
  assertPackageFilesExist,
  manifestAssetFiles,
  packageFiles,
} from "../scripts/manifest-files.mjs";

const ROOT = resolve(import.meta.dirname, "..");

describe("extension package integrity", () => {
  it("includes every file referenced by the manifest", () => {
    const files = packageFiles(manifest);
    expect(() => assertPackageFilesExist(ROOT, files)).not.toThrow();
    expect(files).toEqual(expect.arrayContaining(manifestAssetFiles(manifest)));
  });

  it("all packaged JavaScript is syntactically valid", () => {
    const scripts = packageFiles(manifest).filter((file) => file.endsWith(".js"));
    for (const script of scripts) {
      const source = readFileSync(resolve(ROOT, script), "utf8");
      expect(() => new vm.Script(source, { filename: script })).not.toThrow();
    }
  });
});
