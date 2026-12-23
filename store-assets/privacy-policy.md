# Privacy Policy: CTE Pulse

**Last updated:** 2026-12-22 (version 1.5.1)

CTE Pulse is the browser companion to Creator Trend Engine (creatortrendengine.com). This policy
describes exactly what the extension reads, stores and sends.

## What the extension reads on the pages you visit

- **x.com and pro.x.com:** tweet metrics (views, likes, reposts, replies, bookmarks, post time)
  from the responses X's own website already loads, to draw trend-score badges and the
  leaderboard. The text and author handle of a tweet are read only when you click the CTE or Draft
  button on that tweet.
- **x.com notifications:** reply, quote and mention entries addressed to your account (the other
  account's handle, a short text snippet and the post link) are recorded for the engagement inbox.
- **linkedin.com feed and bsky.app:** post text and author name are read only when you click the
  "Compose in CTE" button on a post.

## What is stored in your browser

`chrome.storage.sync` (synchronised by Chrome between your signed-in profiles): display settings,
thresholds, feature switches and prompt choices.

`chrome.storage.local` (this profile only): leaderboard position and size, the active thread
queue while you publish, up to 200 engagement-inbox entries, CRM notes you type, the Creator Trend
Engine API token you paste into the popup (if any), the addresses and the access header X's website
uses for its own repost and search lists (kept for the repost graph), and a request header for X's Grok
feature (kept only while you have the reply helper switched on; it is off by default).

Uninstalling the extension deletes all of it.

## What is sent, and to whom

- **Creator Trend Engine (creatortrendengine.com), the developer's service:**
  - when you open the popup: your existing creatortrendengine.com session cookie is used to read
    your plan and usage; public daily hooks and trends are fetched;
  - when you click CTE / Compose: the post text, author handle and link are put in the URL of the
    compose page that opens in a new tab;
  - when you click Draft on a tweet and have saved an API token: the tweet text and handle are sent
    to your Creator Trend Engine drafts;
  - only if you turn on **Inbox sync** and have saved an API token: engagement-inbox entries (type,
    the other account's display name, snippet, post link) are sent to your Creator Trend Engine
    inbox;
  - the popup's CRM panel reads and writes the notes you keep there.
  Creator Trend Engine's own privacy policy on creatortrendengine.com covers that data.
- **X (x.com, grok.x.com, abs.twimg.com):** only requests your own X session would make anyway:
  the repost graph asks X who reposted or quoted a post when you open it; the reply helper, off until
  you turn it on in the popup, sends the selected tweet and prompt to X's Grok feature when you ask for
  reply suggestions; and the thread publisher fills X's composer, where you press Post yourself.
- Nothing is sent to any other server. There is no advertising, analytics or tracking code.

## Chrome Web Store Limited Use

The use of information received from Chrome extension APIs adheres to the Chrome Web Store User
Data Policy, including the Limited Use requirements. Data is used only to provide the features
above. It is not sold, not used for advertising, not transferred except as described above, and
not used to determine creditworthiness or for lending.

## Your controls

Turn individual features off in the popup; leave Inbox sync off (the default) to keep the
engagement inbox local; clear the API token field to stop all token-based requests; uninstall to
remove all stored data.

## Open source

The trend-score engine is derived from the MIT-licensed x-viral-monitor project; its licence ships inside the extension.

## Contact

Privacy questions: email the developer address shown on this extension's Chrome Web Store page, or use its Support tab. Please do not include passwords or other sensitive data.
