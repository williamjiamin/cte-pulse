import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');

function createDomStub(initialItems = {}) {
  const byId = new Map();
  const makeEl = (id = '') => {
    const listeners = new Map();
    const el = {
      id,
      value: '',
      checked: false,
      hidden: false,
      disabled: false,
      textContent: '',
      innerHTML: '',
      dataset: {},
      style: {},
      children: [],
      classList: {
        add() {},
        remove() {},
        toggle() {},
        contains() { return false; },
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      dispatch(type, evt = {}) {
        for (const fn of listeners.get(type) || []) fn({ preventDefault() {}, ...evt });
      },
      appendChild(node) {
        this.children.push(node);
        return node;
      },
      querySelector() {
        return makeEl();
      },
      querySelectorAll() {
        return [];
      },
    };
    return el;
  };

  for (const id of [
    'settings-form', 'trending', 'viral', 'reset', 'status',
    'feat-leaderboard', 'feat-copy-md', 'feat-starchart', 'feat-inbox-sync',
    'lb-count', 'lb-col-list', 'feat-grok-reply', 'grok-template-select',
    'grok-template-name', 'grok-prompt', 'grok-prompt-save', 'grok-prompt-reset',
    'grok-prompt-add', 'grok-prompt-delete', 'grok-temp-chat',
    'grok-article-template-select', 'grok-article-template-name', 'grok-article-prompt',
    'grok-article-prompt-save', 'grok-article-prompt-reset', 'grok-article-prompt-add',
    'grok-article-prompt-delete', 'cte-api-token', 'range-green', 'range-orange', 'range-red',
    'cte-crm', 'cte-crm-list', 'cte-crm-handle', 'cte-crm-note', 'cte-crm-save',
  ]) {
    byId.set(id, makeEl(id));
  }

  const grokRows = [makeEl('grok-1'), makeEl('grok-2')];
  const leaderboardSettingsEl = { hidden: true };
  const syncWrites = [];

  const document = {
    getElementById: (id) => byId.get(id) || null,
    createElement: () => makeEl(),
    querySelectorAll: (selector) => {
      if (selector === '.grok-template') return grokRows;
      if (selector === '.leaderboard-settings') return [leaderboardSettingsEl];
      return [];
    },
  };

  const chrome = {
    i18n: { getMessage: () => '' },
    runtime: { sendMessage: async () => ({ ok: false, status: 0, data: null }) },
    storage: {
      sync: {
        get(defaults, cb) {
          queueMicrotask(() => cb({ ...defaults, ...initialItems }));
        },
        set(val, cb) {
          syncWrites.push(val);
          if (cb) queueMicrotask(cb);
        },
      },
      local: {
        get(defaults, cb) {
          queueMicrotask(() => cb({ ...defaults }));
        },
        set() {},
      },
    },
  };

  const src = read('popup.js');
  vm.runInNewContext(src, {
    document,
    chrome,
    setTimeout,
    clearTimeout,
    navigator: { clipboard: { writeText: async () => {} } },
    console,
  }, { filename: 'popup.js' });

  return { byId, leaderboardSettingsEl, syncWrites };
}

async function flushMicrotasks() {
  await Promise.resolve();
  await Promise.resolve();
}

describe('popup UI polish and collapsible leaderboard settings', () => {
  it('uses English metadata, responsive width, and i18n attribute on CRM save', () => {
    const html = read('popup.html');
    expect(html).toMatch(/<html lang="en">/);
    expect(html).toMatch(/<title>CTE Pulse<\/title>/);
    expect(html).toMatch(/body\s*\{[^}]*width:\s*320px;[^}]*max-width:\s*100%;/s);
    expect(html).toMatch(/\.leaderboard-settings\[hidden\]\s*\{\s*display:\s*none;\s*\}/);
    expect(html).toMatch(/<button[^>]*id="cte-crm-save"[^>]*data-i18n="btnSave"/);
    expect(html).toMatch(/<div class="leaderboard-settings" hidden>[\s\S]*class="ft-lb-count"[\s\S]*class="ft-lb-cols"[\s\S]*<\/div>/);
  });

  it('parses popup.js cleanly and collapses leaderboard settings by default', async () => {
    const src = read('popup.js');
    expect(() => new vm.Script(src, { filename: 'popup.js' })).not.toThrow();

    const { byId, leaderboardSettingsEl, syncWrites } = createDomStub();
    await flushMicrotasks();
    const toggle = byId.get('feat-leaderboard');

    expect(toggle.checked).toBe(false);
    expect(leaderboardSettingsEl.hidden).toBe(true);

    toggle.checked = true;
    toggle.dispatch('change');
    expect(leaderboardSettingsEl.hidden).toBe(false);
    expect(syncWrites.at(-1)).toEqual({ featureVelocityLeaderboard: true });

    toggle.checked = false;
    toggle.dispatch('change');
    expect(leaderboardSettingsEl.hidden).toBe(true);
    expect(syncWrites.at(-1)).toEqual({ featureVelocityLeaderboard: false });

    byId.get('reset').dispatch('click');
    expect(leaderboardSettingsEl.hidden).toBe(true);
  });

  it('shows leaderboard settings on load when featureVelocityLeaderboard is enabled', async () => {
    const { byId, leaderboardSettingsEl } = createDomStub({ featureVelocityLeaderboard: true });
    await flushMicrotasks();
    expect(byId.get('feat-leaderboard').checked).toBe(true);
    expect(leaderboardSettingsEl.hidden).toBe(false);
  });
});
