import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../cte-publish.js', import.meta.url), 'utf8');

// Runs the content script on a compose page and returns the queue it stored.
async function pickUp(posts) {
  // Exactly what the web app sends (Composer.tsx, publishViaExtension).
  const json = JSON.stringify({ v: 1, sessionId: 's', posts });
  const hash = '#cte_thread=' + encodeURIComponent(btoa(unescape(encodeURIComponent(json))));
  const store = {};
  const ctx = {
    atob, btoa, TextDecoder, Uint8Array, crypto, Event,
    location: { hash, pathname: '/compose/post', search: '' },
    history: { pushState() {}, replaceState() {} },
    window: { addEventListener() {}, dispatchEvent() {} },
    document: { readyState: 'complete', getElementById: () => null, createElement: () => { throw new Error('no page'); } },
    chrome: { storage: { local: {
      get: (k, cb) => cb({}),
      set: (v, cb) => { Object.assign(store, v); cb(); },
      remove: (k, cb) => cb(),
    } } },
    setTimeout,
  };
  vm.runInNewContext(src, ctx);
  await new Promise((r) => setTimeout(r, 0));
  return store.cteThreadQueue;
}

describe('thread handed over from the web app', () => {
  it('keeps accents, curly quotes, other scripts and emoji as written', async () => {
    const posts = ['café — “quoted” 🎉', '日本語の投稿'];
    expect((await pickUp(posts)).posts).toEqual(posts);
  });
  it('keeps a plain ASCII thread as written', async () => {
    expect((await pickUp(['one', 'two'])).posts).toEqual(['one', 'two']);
  });
});
