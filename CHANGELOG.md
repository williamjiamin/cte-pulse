# Changelog: CTE Pulse

## 1.5.3 (2026-12-24)

- X: after "Show more", the CTE button takes the whole post. Before, it kept the shortened text.
- X: a draft longer than 500 characters says "Saved first 500", so you know the rest was cut.

## 1.5.2 (2026-12-24)

- LinkedIn: posts that load in stages now get their button too. When LinkedIn reuses a place in the
  feed for another post, the button follows the new post.
- Bluesky: the button says what it does. It opens an empty composer.
- X: Draft on a post without words says "No text" instead of doing nothing.

## 1.5.1 (2026-12-23)

- The Grok reply helper is off until you turn it on in the popup. While it is off it adds no button,
  prepares no request and keeps no request signature.
- The store name and summary say what it does.
- Its prompts and messages are in English. Prompts you saved with the old placeholder still work;
  the new one is `[post]`.

## 1.5.0 (2026-12-22)

- Fix: Draft and Inbox sync now reach Creator Trend Engine. They were sent from the x.com page, which
  the browser blocks (the API sends no cross-origin headers), so Draft always ended in "Error". All API
  requests now go through a service worker, `background.js`.
- Fix: the popup shows your account and plan again. It still asked the site's old session address (404).
- Your API token is no longer read by any script on x.com; the worker accepts a short list of named
  calls and never a URL.
- Draft says what went wrong: "No token", "Bad token", or "Reload page" after an update.
- No new permissions.

## 1.4.1 (2026-12-01)

- Fix: the packaged zip was missing `cte-engagement.js`, `cte-linkedin.js` and `cte-bsky.js`,
  which manifest.json references, so the 1.4.0 zip could not be loaded. `scripts/build-zip.mjs`
  now includes them, fails if the manifest and the include list ever disagree, and falls back to
  python's zipfile where `zip` is not installed.
- Fix: `popup.js` declared `inboxSyncToggle` twice (and registered its change handler twice),
  which is a SyntaxError, so the whole popup (settings, plan, hooks, CRM) did nothing in 1.4.0.
  New test `tests/runtime-syntax.test.js` parses every script the manifest and popup load.
- Fix: `cte.js` ran in the page's MAIN world, where `chrome.storage` does not exist, so the Draft
  button on every tweet always showed "Error". It now runs as an isolated content script; the CTE
  compose pill behaves as before.
- Release workflow builds with `scripts/build-zip.mjs` (it still used the upstream file list and
  name).
- Privacy policy rewritten to match what the extension actually reads, stores and sends, with a
  Limited Use statement (the old text was the upstream project's).
- Store listing kit: `store-listing/LISTING_KIT_2026-12-01.md`.

## 1.4.0

- Bluesky "Compose in CTE" pill on bsky.app (and earlier: LinkedIn pill, engagement inbox, CRM
  panel, thread publisher, plan-aware popup). See `git log`.
