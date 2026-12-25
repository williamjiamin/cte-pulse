import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const src = readFileSync(new URL('cte.js', root), 'utf8');

function createPage() {
  const observers = [];
  const rafQueue = [];
  let saveReply = { ok: true };
  const sent = [];

  class El {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.nodeType = 1;
      this.childNodes = [];
      this.parentNode = null;
      this.attrs = Object.create(null);
      this.listeners = Object.create(null);
      this.className = '';
      this._text = '';
      this._html = '';
      this.lookups = 0;
    }
    get parentElement() {
      return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
    }
    get isConnected() {
      let n = this;
      while (n) {
        if (n === document.body || n === document) return true;
        n = n.parentNode;
      }
      return false;
    }
    get textContent() {
      if (!this.childNodes.length) return this._text;
      return this.childNodes.map((n) => n.textContent).join('');
    }
    set textContent(v) {
      this.childNodes = [];
      this._text = String(v);
      notify({ type: 'characterData', target: this, addedNodes: [] });
    }
    get innerHTML() { return this._html; }
    set innerHTML(html) {
      this._html = html;
      this.childNodes = [];
      const re = /<span([^>]*)>([^<]*)<\/span>/g;
      let m;
      while ((m = re.exec(html))) {
        const span = new El('span');
        const cls = /class="([^"]+)"/.exec(m[1]);
        if (cls) span.className = cls[1];
        const style = /style="([^"]*)"/.exec(m[1]);
        if (style) span.setAttribute('style', style[1]);
        span._text = m[2];
        span.parentNode = this;
        this.childNodes.push(span);
      }
      notify({ type: 'childList', target: this, addedNodes: this.childNodes.slice() });
    }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'class') this.className = String(v);
      notify({ type: 'attributes', target: this, addedNodes: [], attributeName: k });
    }
    getAttribute(k) {
      if (k === 'class') return this.className || this.attrs.class || null;
      if (k === 'href' && this._href != null && this.attrs.href == null) return this._href;
      return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
    }
    set href(v) {
      this._href = String(v);
      this.attrs.href = String(v);
      notify({ type: 'attributes', target: this, addedNodes: [], attributeName: 'href' });
    }
    get href() { return this._href || this.attrs.href || ''; }
    appendChild(node) {
      if (node.parentNode) node.remove();
      node.parentNode = this;
      this.childNodes.push(node);
      notify({ type: 'childList', target: this, addedNodes: [node] });
      return node;
    }
    insertBefore(node, ref) {
      if (node.parentNode) node.remove();
      const i = this.childNodes.indexOf(ref);
      node.parentNode = this;
      if (i < 0) this.childNodes.push(node);
      else this.childNodes.splice(i, 0, node);
      notify({ type: 'childList', target: this, addedNodes: [node] });
      return node;
    }
    remove() {
      if (!this.parentNode) return;
      const p = this.parentNode;
      p.childNodes = p.childNodes.filter((n) => n !== this);
      this.parentNode = null;
      notify({ type: 'childList', target: p, addedNodes: [] });
    }
    contains(node) {
      let n = node;
      while (n) {
        if (n === this) return true;
        n = n.parentNode;
      }
      return false;
    }
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
    dispatch(type, evt = {}) {
      const pending = [];
      for (const fn of this.listeners[type] || []) {
        pending.push(fn({ preventDefault() {}, stopPropagation() {}, ...evt }));
      }
      return Promise.all(pending);
    }
    matches(sel) { return matchSel(this, sel); }
    closest(sel) {
      let n = this;
      while (n && n.nodeType === 1) {
        if (matchSel(n, sel)) return n;
        n = n.parentElement;
      }
      return null;
    }
    querySelector(sel) {
      this.lookups += 1;
      return this.querySelectorAll(sel)[0] || null;
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.childNodes) {
          if (c.nodeType === 1) {
            if (matchSel(c, sel)) out.push(c);
            walk(c);
          }
        }
      };
      walk(this);
      return out;
    }
  }

  function parseSimple(sel) {
    const parts = [];
    const re = /([a-zA-Z0-9-]+)|\.([a-zA-Z0-9_-]+)|#([a-zA-Z0-9_-]+)|\[([^\]]+)\]|:not\(([^)]+)\)/g;
    let m;
    while ((m = re.exec(sel))) parts.push(m);
    return parts;
  }

  function matchSel(el, sel) {
    sel = sel.trim();
    if (sel.includes(' ')) {
      const bits = sel.split(/\s+/);
      if (!matchSel(el, bits[bits.length - 1])) return false;
      let n = el.parentElement;
      for (let i = bits.length - 2; i >= 0; i--) {
        while (n && !matchSel(n, bits[i])) n = n.parentElement;
        if (!n) return false;
        n = n.parentElement;
      }
      return true;
    }
    const parts = parseSimple(sel);
    for (const m of parts) {
      if (m[1] && el.tagName !== m[1].toUpperCase()) return false;
      if (m[2] && !(el.className || '').split(/\s+/).includes(m[2])) return false;
      if (m[3] && el.getAttribute('id') !== m[3]) return false;
      if (m[4]) {
        const am = /^([^\^=\*]+)(?:([\^\*]?=)"([^"]*)")?$/.exec(m[4]);
        if (!am) return false;
        const val = el.getAttribute(am[1]);
        if (val == null) return false;
        if (am[2] === '=' && val !== am[3]) return false;
        if (am[2] === '^=' && !val.startsWith(am[3])) return false;
        if (am[2] === '*=' && !val.includes(am[3])) return false;
      }
      if (m[5] && matchSel(el, m[5])) return false;
    }
    return true;
  }

  function notify(rec) {
    for (const obs of observers) if (obs.observing) obs.callback([rec], obs);
  }

  class MutationObserver {
    constructor(cb) {
      this.callback = cb;
      this.observing = false;
      observers.push(this);
    }
    observe() { this.observing = true; }
    disconnect() { this.observing = false; }
  }

  const document = {
    readyState: 'complete',
    body: null,
    createElement: (tag) => new El(tag),
    addEventListener() {},
    querySelectorAll(sel) { return document.body ? document.body.querySelectorAll(sel) : []; },
    querySelector(sel) { return document.body ? document.body.querySelector(sel) : null; },
  };
  document.body = new El('body');
  document.body.parentNode = document;

  const chrome = {
    runtime: {
      sendMessage: async (msg) => {
        sent.push(msg);
        return saveReply;
      },
    },
  };

  vm.runInNewContext(src, {
    document,
    MutationObserver,
    chrome,
    URL,
    URLSearchParams,
    requestAnimationFrame: (fn) => { rafQueue.push(fn); return rafQueue.length; },
    setTimeout,
    console,
  }, { filename: 'cte.js' });

  async function flush() {
    for (let i = 0; i < 8; i++) {
      const batch = rafQueue.splice(0, rafQueue.length);
      for (const fn of batch) fn();
      await Promise.resolve();
      if (!rafQueue.length) break;
    }
  }

  function addPost({ text, href, handle = 'alice', id }) {
    const art = document.createElement('article');
    art.setAttribute('role', 'article');
    const name = document.createElement('div');
    name.setAttribute('data-testid', 'User-Name');
    const aUser = document.createElement('a');
    aUser.setAttribute('href', `/${handle}`);
    name.appendChild(aUser);
    const textEl = document.createElement('div');
    textEl.setAttribute('data-testid', 'tweetText');
    textEl.textContent = text;
    const status = document.createElement('a');
    status.setAttribute('href', href);
    const group = document.createElement('div');
    group.setAttribute('role', 'group');
    group.setAttribute('id', id);
    art.appendChild(name);
    art.appendChild(textEl);
    art.appendChild(status);
    art.appendChild(group);
    document.body.appendChild(art);
    return { art, textEl, status, group };
  }

  return {
    document,
    addPost,
    flush,
    sent,
    setSaveReply(reply) { saveReply = reply; },
    cte: (art) => art.querySelector('a.cte-pulse-compose-btn'),
    draft: (art) => art.querySelector('button.cte-pulse-compose-btn'),
    ctes: (art) => art.querySelectorAll('a.cte-pulse-compose-btn'),
    drafts: (art) => art.querySelectorAll('button.cte-pulse-compose-btn'),
  };
}

function summaryOf(href) {
  return new URL(href).searchParams.get('summary');
}

function urlOf(href) {
  return new URL(href).searchParams.get('url');
}

describe('cte.js posts on X', () => {
  let page;
  beforeEach(() => {
    page = createPage();
  });

  it('updates the CTE address when the post text grows', async () => {
    const post = page.addPost({ text: 'Short teaser', href: '/alice/status/1', id: 'id__1' });
    await page.flush();
    expect(summaryOf(page.cte(post.art).href)).toBe('Short teaser');
    post.textEl.textContent = 'Short teaser plus the rest of the long post after Show more';
    await page.flush();
    expect(summaryOf(page.cte(post.art).href)).toBe('Short teaser plus the rest of the long post after Show more');
    expect(page.ctes(post.art)).toHaveLength(1);
    expect(page.drafts(post.art)).toHaveLength(1);
  });

  it('updates the CTE address when the post link changes', async () => {
    const post = page.addPost({ text: 'Hello', href: '/alice/status/1', id: 'id__1' });
    await page.flush();
    expect(urlOf(page.cte(post.art).href)).toBe('https://x.com/alice/status/1');
    post.status.setAttribute('href', '/alice/status/99');
    await page.flush();
    expect(urlOf(page.cte(post.art).href)).toBe('https://x.com/alice/status/99');
    expect(page.ctes(post.art)).toHaveLength(1);
  });

  it('puts each button back once when the action row is replaced', async () => {
    const post = page.addPost({ text: 'Hello', href: '/alice/status/1', id: 'id__1' });
    await page.flush();
    post.group.remove();
    const next = page.document.createElement('div');
    next.setAttribute('role', 'group');
    next.setAttribute('id', 'id__2');
    post.art.appendChild(next);
    post.group = next;
    await page.flush();
    expect(page.ctes(post.art)).toHaveLength(1);
    expect(page.drafts(post.art)).toHaveLength(1);
    expect(next.contains(page.cte(post.art))).toBe(true);
    expect(next.contains(page.draft(post.art))).toBe(true);
  });

  it('drops the CTE button when the text disappears and keeps Draft', async () => {
    const post = page.addPost({ text: 'Hello', href: '/alice/status/1', id: 'id__1' });
    await page.flush();
    const draft = page.draft(post.art);
    post.textEl.remove();
    await page.flush();
    expect(page.cte(post.art)).toBeNull();
    expect(page.drafts(post.art)).toHaveLength(1);
    expect(page.draft(post.art)).toBe(draft);
    post.art.appendChild(post.textEl);
    post.textEl.textContent = 'Hello again';
    await page.flush();
    expect(page.ctes(post.art)).toHaveLength(1);
    expect(page.drafts(post.art)).toHaveLength(1);
    const kids = post.group.childNodes.filter((n) => n.nodeType === 1);
    expect(kids[0]).toBe(page.cte(post.art));
    expect(kids[1]).toBe(page.draft(post.art));
  });

  it('does not look at an unchanged post when another post changes', async () => {
    const a = page.addPost({ text: 'First', href: '/alice/status/1', id: 'id__1' });
    const b = page.addPost({ text: 'Second', href: '/bob/status/2', handle: 'bob', id: 'id__2' });
    await page.flush();
    a.art.lookups = 0;
    b.art.lookups = 0;
    b.textEl.textContent = 'Second post grew';
    await page.flush();
    expect(a.art.lookups).toBe(0);
    expect(b.art.lookups).toBeGreaterThan(0);
    expect(summaryOf(page.cte(b.art).href)).toBe('Second post grew');
    expect(summaryOf(page.cte(a.art).href)).toBe('First');
  });

  it('keeps a Draft button that is saying Saved when the text changes', async () => {
    const post = page.addPost({ text: 'Hello', href: '/alice/status/1', id: 'id__1' });
    await page.flush();
    const draft = page.draft(post.art);
    await draft.dispatch('click');
    expect(draft.querySelector('.cte-pulse-compose-label').textContent).toBe('Saved ✓');
    post.textEl.textContent = 'Hello expanded';
    await page.flush();
    expect(page.draft(post.art)).toBe(draft);
    expect(draft.querySelector('.cte-pulse-compose-label').textContent).toBe('Saved ✓');
    expect(summaryOf(page.cte(post.art).href)).toBe('Hello expanded');
  });

  it('says Saved ✓ for 500 characters', async () => {
    const post = page.addPost({ text: 'a'.repeat(500), href: '/alice/status/1', id: 'id__1' });
    await page.flush();
    const draft = page.draft(post.art);
    await draft.dispatch('click');
    expect(page.sent.at(-1).post).toHaveLength(500);
    expect(draft.querySelector('.cte-pulse-compose-label').textContent).toBe('Saved ✓');
  });

  it('says Saved first 500 for 501 characters', async () => {
    const post = page.addPost({ text: 'b'.repeat(501), href: '/alice/status/1', id: 'id__1' });
    await page.flush();
    const draft = page.draft(post.art);
    await draft.dispatch('click');
    expect(page.sent.at(-1).post).toHaveLength(500);
    expect(draft.querySelector('.cte-pulse-compose-label').textContent).toBe('Saved first 500');
  });

  it('never says saved when the save failed', async () => {
    page.setSaveReply({ ok: false, error: 'no-token' });
    const post = page.addPost({ text: 'c'.repeat(501), href: '/alice/status/1', id: 'id__1' });
    await page.flush();
    const draft = page.draft(post.art);
    await draft.dispatch('click');
    const label = draft.querySelector('.cte-pulse-compose-label').textContent;
    expect(label).toBe('No token');
    expect(label).not.toBe('Saved ✓');
    expect(label).not.toBe('Saved first 500');
  });
});
