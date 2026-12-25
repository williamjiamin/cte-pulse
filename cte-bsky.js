// Bluesky "New post in CTE" pill.
//
// Injects a small floating button on bsky.app that opens the Creator Trend
// Engine composer in a new tab. Purely a convenience launcher — no data is
// read from the page and no network calls are made. Fails silently so it can
// never break the host page.

(function () {
  const SITE = 'https://creatortrendengine.com';
  const PILL_ID = 'cte-bsky-pill';

  function safe(fn) {
    try {
      fn();
    } catch (_) {
      /* silent */
    }
  }

  function inject() {
    safe(() => {
      if (document.getElementById(PILL_ID)) return;
      const btn = document.createElement('button');
      btn.id = PILL_ID;
      btn.type = 'button';
      btn.textContent = '✍️ New post in CTE';
      btn.title = 'Opens an empty composer in Creator Trend Engine';
      btn.setAttribute(
        'style',
        [
          'position:fixed',
          'bottom:20px',
          'right:20px',
          'z-index:2147483647',
          'padding:8px 14px',
          'border:none',
          'border-radius:9999px',
          'background:linear-gradient(135deg,#a855f7,#f97316)',
          'color:#fff',
          'font:600 13px/1 system-ui,sans-serif',
          'cursor:pointer',
          'box-shadow:0 4px 12px rgba(0,0,0,0.25)',
        ].join(';'),
      );
      btn.addEventListener('click', () => {
        safe(() => window.open(`${SITE}/compose`, '_blank', 'noopener'));
      });
      document.body.appendChild(btn);
    });
  }

  function boot() {
    safe(() => {
      inject();
      const observer = new MutationObserver(() => inject());
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }

  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();
