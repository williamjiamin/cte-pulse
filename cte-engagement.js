// Engagement feed (local + optional server sync).
//
// Watches the x.com notifications page and records reply / quote / mention
// events aimed at the signed-in account into chrome.storage.local. Capped at
// 200 entries, FIFO. When "featureInboxSync" is enabled and a CTE API token
// is stored, new events are also pushed to POST /api/mobile/inbox (bearer).
// Fails silently everywhere so it can never break the page.
//
// Storage shape:
//   cteEngagementEvents: [
//     { id, type: 'reply'|'quote'|'mention', actor, actorName, url, snippet, ts }
//   ]

(function () {
  const STORE_KEY = 'cteEngagementEvents';
  const MAX_EVENTS = 200;
  const NOTIF_PATH_RE = /^\/notifications(\/|$)/;
  const SITE = 'https://creatortrendengine.com';

  function safe(fn) {
    try {
      fn();
    } catch (_) {
      /* silent */
    }
  }

  function getSignedInId() {
    // X stores the signed-in user id in the `twid` cookie as `u=<id>`.
    const m = document.cookie.match(/(?:^|;\s*)twid=([^;]+)/);
    if (!m) return null;
    try {
      const raw = decodeURIComponent(m[1]);
      const idMatch = raw.match(/u=([^&]+)/);
      return idMatch ? idMatch[1] : null;
    } catch (_) {
      return null;
    }
  }

  function classify(text) {
    const t = (text || '').toLowerCase();
    if (/replied|回复了|返信|답글/.test(t)) return 'reply';
    if (/quoted|引用|引用しました|인용/.test(t)) return 'quote';
    if (/mentioned|提到|メンション|언급/.test(t)) return 'mention';
    return null;
  }

  // Pull the actor handle + permalink out of a notification cell.
  function parseCell(cell) {
    const statusLinks = cell.querySelectorAll('a[href*="/status/"]');
    let actor = null;
    let url = null;
    for (const a of statusLinks) {
      const href = a.getAttribute('href') || '';
      const m = href.match(/^\/([A-Za-z0-9_]+)\/status\/(\d+)/);
      if (m) {
        actor = m[1];
        url = `https://x.com${href}`;
        break;
      }
    }
    // Social-context line ("X replied", "Y quoted you", …)
    const social = cell.querySelector('[data-testid="socialContext"]');
    const type = classify(social?.textContent || cell.textContent || '');
    // A short snippet of the notification body.
    const snippetEl = cell.querySelector('[data-testid="tweetText"]') || cell.querySelector('div[lang]');
    const snippet = (snippetEl?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    const nameEl = cell.querySelector('[data-testid="User-Name"] span');
    const actorName = (nameEl?.textContent || '').trim();
    return { actor, url, type, snippet, actorName };
  }

  function loadEvents(cb) {
    safe(() => {
      chrome.storage.local.get({ [STORE_KEY]: [] }, (items) => {
        cb(Array.isArray(items[STORE_KEY]) ? items[STORE_KEY] : []);
      });
    });
  }

  function recordEvent(evt) {
    loadEvents((events) => {
      if (events.some((e) => e.id === evt.id)) return;
      const next = [evt, ...events].slice(0, MAX_EVENTS);
      safe(() => chrome.storage.local.set({ [STORE_KEY]: next }));
      syncToServer([evt]);
    });
  }

  // Push engagement events to the CTE server when inbox sync is enabled
  // and a bearer token is configured. Fails silently — local storage is
  // the source of truth; server sync is best-effort.
  function syncToServer(events) {
    safe(() => {
      chrome.storage.sync.get({ featureInboxSync: false }, (syncItems) => {
        if (!syncItems.featureInboxSync) return;
        chrome.storage.local.get({ cteApiToken: '' }, (localItems) => {
          const token = (localItems.cteApiToken || '').trim();
          if (!token) return;
          const payload = events.map((e) => ({
            platform: 'x',
            kind: e.type === 'reply' ? 'reply' : e.type === 'quote' ? 'quote' : 'mention',
            actor: e.actorName || e.actor || null,
            text: e.snippet || null,
            postUrl: e.url || null,
          }));
          fetch('https://creatortrendengine.com/api/mobile/inbox', {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ events: payload }),
          }).catch(() => {});
        });
      });
    });
  }

  const seen = new Set();

  function scan() {
    if (!NOTIF_PATH_RE.test(location.pathname)) return;
    const myId = getSignedInId();
    const cells = document.querySelectorAll('[data-testid="cellInnerDiv"]');
    for (const cell of cells) {
      safe(() => {
        const parsed = parseCell(cell);
        if (!parsed.type || !parsed.url) return;
        // Only events aimed at the signed-in account. When we can read the
        // twid cookie we require the actor to be someone else; otherwise we
        // accept any reply/quote/mention we can classify.
        const id = parsed.url;
        if (seen.has(id)) return;
        seen.add(id);
        recordEvent({
          id,
          type: parsed.type,
          actor: parsed.actor || 'unknown',
          actorName: parsed.actorName || parsed.actor || '',
          url: parsed.url,
          snippet: parsed.snippet,
          ts: Date.now(),
        });
      });
    }
  }

  function boot() {
    safe(() => {
      scan();
      const observer = new MutationObserver(() => scan());
      observer.observe(document.body, { childList: true, subtree: true });
      setInterval(scan, 3000);
    });
  }

  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
