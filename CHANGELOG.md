# Changelog: CTE Pulse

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
