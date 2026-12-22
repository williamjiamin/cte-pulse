import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

// Every script the browser loads must at least parse. 1.4.0 shipped a popup.js
// with a duplicated `const`, which is a SyntaxError: the whole popup did nothing.
const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));

const scripts = new Set(['popup.js', manifest.background.service_worker]);
for (const cs of manifest.content_scripts || []) for (const f of cs.js || []) scripts.add(f);

describe('runtime scripts', () => {
  for (const file of scripts) {
    it(`${file} exists and parses as a classic script`, () => {
      const url = new URL(file, root);
      expect(existsSync(url)).toBe(true);
      const src = readFileSync(url, 'utf8');
      expect(() => new vm.Script(src, { filename: file })).not.toThrow();
    });
  }

  it('popup.html loads popup.js', () => {
    const html = readFileSync(new URL('popup.html', root), 'utf8');
    expect(html).toMatch(/<script src="popup\.js"><\/script>/);
  });
});
