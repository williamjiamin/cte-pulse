# CTE Pulse

**[creatortrendengine.com/extension](https://creatortrendengine.com/extension) · Chrome companion to [Creator Trend Engine](https://creatortrendengine.com)**

Real-time **trend score** badges on every X (Twitter) tweet you scroll past, plus one-click **Compose** that opens the tweet in CTE's multilingual thread composer.

## Features

- 🌱 / 🚀 / 🔥 inline trend-score badge next to every tweet's action row
- Hover any badge → full breakdown (impressions, likes, RT, replies, bookmarks, posted-when)
- Floating "Hot on this page" leaderboard, sortable, draggable
- "Copy as Markdown" added to X's native share menu
- "Repost graph" — animated particle viz of who reposted/quoted any thread
- AI comment candidates via X's built-in Grok (no API key, no third-party login)
- **"CTE" pill on every tweet → opens [creatortrendengine.com/compose](https://creatortrendengine.com/compose) with the tweet pre-filled, ready to translate and thread**
- **NEW in 1.1: Thread publisher — click "Publish to X via extension →" inside CTE's composer; the overlay walks you through your X session post-by-post (no $200/mo X API)**
- **NEW in 1.1: Plan-aware popup — pulls your CTE plan via your existing cookie, links straight to billing portal**

## Why install

You scroll X anyway. CTE Pulse turns that scroll into a creator workflow:

1. See which tweets are climbing live
2. One click → CTE picks up the thread → translate to EN/中文/日本語 → publish to Bluesky
3. No API keys, no copy-paste — all per-tweet data is read from your own X session

## Install

**Chrome Web Store** (preferred): *coming soon — pending review*

**Manual install** (latest unreleased build):

1. Download the `cte-pulse-vX.X.X.zip` from [Releases](../../releases) and unzip it.
2. Visit `chrome://extensions/` in Chrome.
3. Enable **Developer mode** in the top right.
4. Click **Load unpacked** and pick the unzipped folder.
5. Done — visit [x.com](https://x.com) and you'll see badges + the **CTE** pill on every tweet.

## How it works

The extension intercepts X's GraphQL responses to read per-tweet metrics (impressions, likes, RTs, replies, bookmarks, posted-at). Velocity = `total_impressions / hours_since_post`. The **CTE** pill links to `creatortrendengine.com/compose?summary=<tweet>&source=x.com/@user&url=...`, which puts you straight in CTE's composer.

Nothing leaves your browser to a third-party server. The Compose link opens in a new tab on your existing CTE session.

## Differences from upstream

This extension is a derivative work of [Icy-Cat/x-viral-monitor](https://github.com/Icy-Cat/x-viral-monitor), used under the MIT license. CTE Pulse adds:

- `cte.js` + `cte.css` — the **Compose in CTE** integration on every tweet
- Rebranded popup, copy, and color tokens (fuchsia → orange gradient)
- "Trend score" instead of "viral score" — same math, less spammy word
- New `manifest.json` `homepage_url` pointing at our /extension landing page

The upstream velocity engine, Markdown copy, leaderboard, repost graph, and Grok-based AI replies are kept intact and credited under MIT.

## License

MIT — see [`LICENSE`](./LICENSE).

© 2026 RippaX Labs, LLC. Derivative of MIT-licensed work; full attribution preserved.
