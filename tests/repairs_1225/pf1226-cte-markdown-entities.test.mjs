// Repair check: extractTweetData must decode HTML entities in post text once,
// before Copy as Markdown or the leaderboard preview uses that text.
// Run: node --test tests/repairs_1225/pf1226-cte-markdown-entities.test.mjs
//
// Stand-ins (none of these replace the code under test):
// - browserGlobals: window, document, location, navigator, timers, and DOM
//   constructors so content.js can load in Node. content.js is a page script
//   and expects a browser; this file does not install jsdom or playwright.
// - fakeArticle: a tweet article node with no User-Name block, so markdown
//   uses the stored post text and the fallback author label.
// No network, no database, no extra packages.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CONTENT_JS = path.join(ROOT, 'content.js');

function makeEl(tag = 'div') {
  const el = {
    tagName: String(tag).toUpperCase(),
    className: '',
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() { return false; },
    },
    style: {},
    dataset: {},
    children: [],
    parentElement: null,
    parentNode: null,
    isConnected: true,
    innerHTML: '',
    textContent: '',
    title: '',
    hidden: false,
    offsetWidth: 0,
    offsetHeight: 0,
    attributes: {},
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; },
    removeAttribute(k) { delete this.attributes[k]; },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); },
    appendChild(child) {
      this.children.push(child);
      child.parentElement = this;
      child.parentNode = this;
      return child;
    },
    insertBefore(child) { return this.appendChild(child); },
    remove() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    closest() { return null; },
    contains() { return false; },
    matches() { return false; },
    getBoundingClientRect() {
      return { left: 0, top: 0, right: 100, bottom: 20, width: 100, height: 20 };
    },
    cloneNode() { return makeEl(tag); },
  };
  return el;
}

function loadContentScript() {
  const body = makeEl('body');
  const documentElement = makeEl('html');
  const document = {
    body,
    documentElement,
    createElement: (tag) => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    dispatchEvent() { return true; },
  };
  const location = { href: 'https://x.com/home', origin: 'https://x.com', pathname: '/home' };

  class MutationObserver {
    constructor() {}
    observe() {}
    disconnect() {}
  }
  class PointerEvent { constructor() {} }
  class MouseEvent { constructor() {} }
  class KeyboardEvent { constructor() {} }
  class ClipboardEvent { constructor() {} }
  class InputEvent { constructor() {} }
  class DataTransfer { setData() {} }

  const sandbox = {
    document,
    location,
    navigator: { clipboard: null },
    MutationObserver,
    PointerEvent,
    MouseEvent,
    KeyboardEvent,
    ClipboardEvent,
    InputEvent,
    DataTransfer,
    HTMLTextAreaElement: { prototype: {} },
    HTMLInputElement: { prototype: {} },
    CSS: { escape: (value) => String(value) },
    requestAnimationFrame: (fn) => { fn(); return 1; },
    cancelAnimationFrame() {},
    setInterval: () => 1,
    setTimeout: () => 1,
    console,
    chrome: { storage: { sync: { set() {} } } },
    addEventListener() {},
    postMessage() {},
    innerWidth: 1200,
    innerHeight: 800,
    scrollY: 0,
    scrollTo() {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(CONTENT_JS, 'utf8'), sandbox, { filename: 'content.js' });
  // Function declarations land on the VM global; const/let bindings do not.
  sandbox.tweetDataStore = vm.runInContext('tweetDataStore', sandbox);
  sandbox.LB_COLUMN_RENDERERS = vm.runInContext('LB_COLUMN_RENDERERS', sandbox);
  if (typeof sandbox.extractTweetData !== 'function') {
    throw new Error('content.js loaded, but extractTweetData is missing. The test cannot read post text.');
  }
  if (typeof sandbox.buildTweetMarkdown !== 'function') {
    throw new Error('content.js loaded, but buildTweetMarkdown is missing. The test cannot check Copy as Markdown.');
  }
  if (!sandbox.tweetDataStore || typeof sandbox.tweetDataStore.set !== 'function') {
    throw new Error('content.js loaded, but tweetDataStore is missing. The test cannot feed stored post text to Copy as Markdown.');
  }
  if (!sandbox.LB_COLUMN_RENDERERS || typeof sandbox.LB_COLUMN_RENDERERS.preview !== 'function') {
    throw new Error('content.js loaded, but the leaderboard preview renderer is missing.');
  }
  return sandbox;
}

function tweetResult({ id = '111', fullText = '', noteText = null, urls = [] } = {}) {
  const result = {
    views: { count: '42', state: 'EnabledWithCount' },
    legacy: {
      id_str: id,
      full_text: fullText,
      favorite_count: 1,
      retweet_count: 0,
      reply_count: 0,
      bookmark_count: 0,
      created_at: 'Wed Oct 10 20:19:24 +0000 2018',
      entities: { urls },
    },
  };
  if (noteText != null) {
    result.note_tweet = {
      note_tweet_results: {
        result: {
          text: noteText,
          entity_set: { urls },
        },
      },
    };
  }
  return result;
}

function fakeArticle() {
  return {
    querySelector(sel) {
      if (sel === '[data-testid="tweetText"]') return { textContent: '' };
      return null;
    },
    querySelectorAll() { return []; },
  };
}

function markdownBody(sandbox, data) {
  sandbox.tweetDataStore.set(data.id, data);
  const md = sandbox.buildTweetMarkdown({
    article: fakeArticle(),
    tweetId: data.id,
    permalink: `https://x.com/a/status/${data.id}`,
  });
  return md.split('\n\n— ')[0];
}

function previewHtml(sandbox, text) {
  return sandbox.LB_COLUMN_RENDERERS.preview({ text });
}

describe('pf1226 cte markdown entities', () => {
  let sandbox;

  before(() => {
    sandbox = loadContentScript();
  });

  it('decodes &amp; &lt; &gt; in full_text before Copy as Markdown', () => {
    const data = sandbox.extractTweetData(tweetResult({
      fullText: 'R&amp;D: if a &lt; b and c &gt; d',
    }));
    assert.equal(data.text, 'R&D: if a < b and c > d');
    assert.equal(markdownBody(sandbox, data), 'R&D: if a < b and c > d');
  });

  it('decodes long-post note text the same way as full_text', () => {
    const data = sandbox.extractTweetData(tweetResult({
      fullText: 'short &amp; ignored',
      noteText: 'Long post &amp; note: if a &lt; b and c &gt; d',
    }));
    assert.equal(data.text, 'Long post & note: if a < b and c > d');
    assert.equal(markdownBody(sandbox, data), 'Long post & note: if a < b and c > d');
  });

  it('decodes a literal &amp;lt; only once, leaving &lt;', () => {
    const data = sandbox.extractTweetData(tweetResult({
      fullText: 'keep &amp;lt; as typed',
    }));
    assert.equal(data.text, 'keep &lt; as typed');
    assert.equal(markdownBody(sandbox, data), 'keep &lt; as typed');
  });

  it('leaves emoji unchanged while decoding entities', () => {
    const data = sandbox.extractTweetData(tweetResult({
      fullText: 'Ship it 🚀 &amp; go',
    }));
    assert.equal(data.text, 'Ship it 🚀 & go');
    assert.equal(markdownBody(sandbox, data), 'Ship it 🚀 & go');
  });

  it('still replaces t.co links after decoding entities', () => {
    const data = sandbox.extractTweetData(tweetResult({
      fullText: 'See https://t.co/abc123 &amp; more',
      urls: [{ url: 'https://t.co/abc123', expanded_url: 'https://example.com/docs' }],
    }));
    assert.equal(data.text, 'See https://t.co/abc123 & more');
    assert.equal(markdownBody(sandbox, data), 'See https://example.com/docs & more');
  });

  it('keeps leaderboard preview escaped after the one decode', () => {
    const data = sandbox.extractTweetData(tweetResult({
      fullText: 'R&amp;D: if a &lt; b',
    }));
    const html = previewHtml(sandbox, data.text);
    assert.equal(
      html,
      '<span class="xvm-lb-preview" title="R&amp;D: if a &lt; b">R&amp;D: if a &lt; b</span>',
    );
    assert.equal(html.includes('&amp;amp;'), false);
    assert.equal(html.includes('&amp;lt;'), false);
  });

  it('honest user: plain text with no entities stays the same', () => {
    const data = sandbox.extractTweetData(tweetResult({
      fullText: 'We planted twelve apple trees today.',
    }));
    assert.equal(data.text, 'We planted twelve apple trees today.');
    assert.equal(markdownBody(sandbox, data), 'We planted twelve apple trees today.');
    const html = previewHtml(sandbox, data.text);
    assert.equal(
      html,
      '<span class="xvm-lb-preview" title="We planted twelve apple trees today.">We planted twelve apple trees today.</span>',
    );
  });
});
