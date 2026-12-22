import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const POPUP = 'chrome-extension://me/popup.html';
const PAGE = 'https://x.com/home';

let requests, answers, local, sync, ask;
beforeEach(() => {
  requests = [];
  answers = {};
  local = { cteApiToken: ' secret ' };
  sync = { featureInboxSync: true };
  let listener;
  const area = (store) => ({ get: async (defaults) => ({ ...defaults, ...store() }) });
  vm.runInNewContext(read('background.js'), {
    AbortSignal,
    fetch: async (url, init) => {
      requests.push({ url, ...init, body: init.body && JSON.parse(init.body) });
      const a = answers[new URL(url).pathname] ?? { status: 200, json: {} };
      if (a.throws) throw new TypeError('Failed to fetch');
      return { ok: a.status < 400, status: a.status, json: async () => a.json };
    },
    chrome: {
      runtime: { id: 'me', getURL: (p) => `chrome-extension://me/${p}`, onMessage: { addListener: (fn) => { listener = fn; } } },
      storage: { local: area(() => local), sync: area(() => sync) },
    },
  });
  ask = (message, sender = {}) => new Promise((resolve) => {
    if (!listener(message, { id: 'me', url: PAGE, ...sender }, resolve)) setTimeout(resolve, 0, undefined);
  });
});

describe('service worker', () => {
  it('saves a draft with the stored token', async () => {
    answers['/api/v1/drafts'] = { status: 201, json: { id: 'd' } };
    expect(await ask({ cte: 'saveDraft', title: 'T', post: 'x'.repeat(900) })).toMatchObject({ ok: true, status: 201 });
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      url: 'https://creatortrendengine.com/api/v1/drafts', method: 'POST', credentials: 'omit',
      headers: { authorization: 'Bearer secret' }, body: { title: 'T' },
    });
    expect(requests[0].body.posts[0].text).toHaveLength(500);
  });

  it('sends nothing without a token, or with Inbox sync off', async () => {
    sync.featureInboxSync = false;
    expect((await ask({ cte: 'syncInbox', events: [{ type: 'reply' }] })).error).toBe('sync-off');
    local.cteApiToken = '';
    expect((await ask({ cte: 'saveDraft', title: 'T', post: 'p' })).error).toBe('no-token');
    expect((await ask({ cte: 'listNotes' }, { url: POPUP })).error).toBe('no-token');
    expect(requests).toEqual([]);
  });

  it('shapes inbox events for the API', async () => {
    await ask({ cte: 'syncInbox', events: [{ type: 'quote', actor: 'a', actorName: 'A', snippet: 's', url: 'u' }] });
    expect(requests[0].body).toEqual({ events: [{ platform: 'x', kind: 'quote', actor: 'A', text: 's', postUrl: 'u' }] });
  });

  it('gives the popup a name and plan, never the session token', async () => {
    answers['/api/auth/get-session'] = { status: 200, json: { user: { email: 'a@b.c' }, session: { token: 'hush' } } };
    answers['/api/usage'] = { status: 200, json: { plan: 'pro' } };
    const reply = await ask({ cte: 'account' }, { url: POPUP });
    expect(reply.data).toEqual({ name: 'a@b.c', plan: 'pro' });
    expect(JSON.stringify(reply)).not.toContain('hush');
    answers['/api/auth/get-session'] = { status: 200, json: null };
    expect((await ask({ cte: 'account' }, { url: POPUP })).data).toBeNull();
  });

  it('keeps popup calls away from web pages, and strangers away from everything', async () => {
    for (const cte of ['account', 'listNotes', 'deleteNote', 'constructor']) {
      expect((await ask({ cte })).error).toBe('unknown-call');
    }
    expect(await ask({ cte: 'saveDraft' }, { id: 'other' })).toBeUndefined();
    expect(requests).toEqual([]);
  });

  it('reports a lost connection instead of throwing', async () => {
    answers['/api/mobile/trends'] = { throws: true };
    expect(await ask({ cte: 'trends' }, { url: POPUP })).toMatchObject({ ok: false, status: 0, error: 'network' });
  });
});

it('no other script calls the CTE API itself', () => {
  for (const f of readdirSync(root).filter((n) => n.endsWith('.js') && !['background.js', 'vitest.config.js'].includes(n))) {
    expect(read(f), f).not.toMatch(/fetch\(\s*[`'"](\$\{(SITE|CTE_BASE)\}|https:\/\/creatortrendengine)/);
  }
});
