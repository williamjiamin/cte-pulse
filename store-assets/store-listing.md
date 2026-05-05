# Chrome Web Store Listing

## Short Description (132 chars max)
Trend-score badges on every X tweet + one-click thread publishing through your Creator Trend Engine drafts. No paid X API.

## Detailed Description

CTE Pulse turns X (Twitter) into a creator workflow. Trend-score badges on every tweet in your timeline, and a one-click handoff to publish multilingual thread drafts from Creator Trend Engine — all using your existing X session, no paid API needed.

WHAT IT DOES
• Shows views-per-hour velocity badges on every tweet (🌱 Normal / 🚀 Trending / 🔥 Viral)
• Hover any badge to see full breakdown: views, likes, RTs, replies, bookmarks, posted-when
• Floating "Hot on this page" leaderboard, sortable + draggable
• "Compose" pill on every tweet → opens Creator Trend Engine with the tweet pre-filled, ready to translate and thread
• NEW in 1.1: Walk-through thread publisher. From CTE's composer, click "Publish to X via extension →" and the panel guides you post-by-post through your X session — no Pro API, no copy-paste

WHY THIS EXISTS
The X API write tier costs $200/month. Most creators don't pay it. CTE Pulse skips it entirely: drafts live in Creator Trend Engine, the actual posting happens in your browser the same way you'd post manually — just smarter, with the next post auto-queued.

HOW IT WORKS
• Trend-score reading: intercepts X's existing GraphQL responses on pages you already visit. No new requests, no scraping.
• Thread publishing: Creator Trend Engine encodes your thread into a URL fragment (never sent to a server) and opens x.com/compose. The extension reads the fragment, queues the posts, and pastes them into your composer one at a time as you click Post on X.
• Plan sync: the popup fetches your CTE plan via your CTE cookie. No tokens stored.

PRIVACY
✓ Reads only from x.com pages you're already viewing — no GraphQL on its own
✓ No tweet content or X credentials are ever sent to any third-party server
✓ Thread payload travels in the URL fragment, which never reaches X servers
✓ Plan + handle are read from your existing creatortrendengine.com cookie (no tokens stored locally)
✓ chrome.storage.local holds only the active thread queue (cleared when complete)

PERMISSIONS EXPLAINED
• "storage" — saves your trend-score thresholds + active thread queue locally
• host_permissions for creatortrendengine.com — fetches your plan + handle from your CTE session
• content scripts on x.com — injects badges, the Compose pill, and the thread-publishing panel

OPEN SOURCE & ATTRIBUTION
Trend-score engine forked from MIT-licensed x-viral-monitor. The Creator Trend Engine integration (cte.js, cte-publish.js, plan-aware popup) is original. Repo: https://github.com/creator-trend-engine/cte-pulse

## Category
Productivity

## Language
English, Chinese (Simplified), Japanese

## Single Purpose
Help creators turn what they're already reading on X into multilingual threads, and publish those threads back to X without a paid API.
