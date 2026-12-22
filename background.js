// All requests to creatortrendengine.com are made here.
//
// A content script's fetch is sent as x.com, and the CTE API answers without cross-origin headers,
// so Draft and Inbox sync could never succeed from the page. The service worker's requests are
// covered by host_permissions instead.
//
// Callers name a call below; they never pass a URL or a token. The token stays in
// chrome.storage.local and is read only here. Every reply is { ok, status, data }, status 0 meaning
// that nothing was sent or no answer came back.

const SITE = 'https://creatortrendengine.com';
const TIMEOUT_MS = 15000;
const NO_TOKEN = { ok: false, status: 0, data: null, error: 'no-token' };

async function request(path, { method = 'GET', body, token, session } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  try {
    const res = await fetch(SITE + path, {
      method,
      headers,
      credentials: session ? 'include' : 'omit',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return { ok: res.ok, status: res.status, data: await res.json().catch(() => null) };
  } catch (_) {
    return { ok: false, status: 0, data: null, error: 'network' };
  }
}

async function withToken(path, options) {
  const { cteApiToken } = await chrome.storage.local.get({ cteApiToken: '' });
  const token = String(cteApiToken || '').trim();
  return token ? request(path, { ...options, token }) : NO_TOKEN;
}

const text = (value, max) => String(value ?? '').slice(0, max);

// Used by the buttons and the notifications inbox on x.com.
const PAGE_CALLS = {
  saveDraft: ({ title, post }) =>
    withToken('/api/v1/drafts', {
      method: 'POST',
      body: { title: text(title, 120), posts: [{ text: text(post, 500) }] },
    }),

  async syncInbox({ events }) {
    const { featureInboxSync } = await chrome.storage.sync.get({ featureInboxSync: false });
    if (!featureInboxSync) return { ok: false, status: 0, data: null, error: 'sync-off' };
    const list = (Array.isArray(events) ? events : []).slice(0, 50).map((e) => ({
      platform: 'x',
      kind: ['reply', 'quote'].includes(e?.type) ? e.type : 'mention',
      actor: e?.actorName || e?.actor || null,
      text: e?.snippet || null,
      postUrl: e?.url || null,
    }));
    return withToken('/api/mobile/inbox', { method: 'POST', body: { events: list } });
  },
};

// Used by the popup only.
const POPUP_CALLS = {
  // The session reply also carries a session token; only the name and plan leave this file.
  async account() {
    const session = await request('/api/auth/get-session', { session: true });
    const user = session.data?.user;
    if (!user) return { ok: session.ok, status: session.status, data: null };
    const usage = await request('/api/usage', { session: true });
    return {
      ok: true,
      status: session.status,
      data: { name: user.email || user.name || '', plan: usage.data?.plan || 'free' },
    };
  },
  dailyHook: () => request('/api/mobile/hooks/daily'),
  trends: () => request('/api/mobile/trends'),
  listNotes: () => withToken('/api/mobile/crm'),
  saveNote: ({ handle, note }) =>
    withToken('/api/mobile/crm', { method: 'POST', body: { handle: text(handle, 100), note: text(note, 2000) } }),
  deleteNote: ({ handle }) =>
    withToken('/api/mobile/crm', { method: 'DELETE', body: { handle: text(handle, 100) } }),
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || typeof message?.cte !== 'string') return false;
  const fromPopup = (sender.url || '').startsWith(chrome.runtime.getURL(''));
  const calls = fromPopup ? { ...PAGE_CALLS, ...POPUP_CALLS } : PAGE_CALLS;
  const call = Object.hasOwn(calls, message.cte) ? calls[message.cte] : null;
  if (!call) {
    sendResponse({ ok: false, status: 0, data: null, error: 'unknown-call' });
    return false;
  }
  Promise.resolve(call(message)).then(sendResponse, () =>
    sendResponse({ ok: false, status: 0, data: null, error: 'failed' }));
  return true; // the answer comes later
});
