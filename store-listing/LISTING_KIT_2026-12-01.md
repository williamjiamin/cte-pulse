# Listing kit: CTE Pulse 1.5.0 (written 2026-12-01 for 1.4.1; permissions and texts unchanged)

Not on the Chrome Web Store yet (searched under the publisher name on 2026-12-01). Companion to
the paid site creatortrendengine.com. The extension itself is free; it has no in-extension
payments. The old draft in `store-assets/store-listing.md` makes claims that are no longer true
("no tokens stored", "no GraphQL on its own", repository under another account); use this kit
instead.

## Title (<= 75 chars)

```
CTE Pulse: Trend Scores for X and One-Click Drafts for Creator Trend Engine
```
(74 chars)

## Short description (<= 132 chars)

```
Live trend-score badges on X posts, plus one click to turn any X, LinkedIn or Bluesky post into a Creator Trend Engine draft.
```
(124 chars)

## Long description

```
CTE Pulse turns the feed you already scroll into a creator workflow, and hands the good finds to Creator Trend Engine.

ON X
• A trend-score badge on every post: views per hour since posting, marked Normal, Trending or Viral
• Hover a badge for the breakdown: views, likes, reposts, replies, bookmarks, posted-when
• A floating "Hot on this page" leaderboard you can sort, drag and resize
• "Copy as Markdown" in X's share menu
• A repost graph that shows who reposted or quoted a thread
• AI reply ideas from X's own Grok feature, in your own X session (no API key)
• CTE pill: open the post in the Creator Trend Engine composer, ready to translate and thread
• Draft button: save the post to your Creator Trend Engine drafts (needs your CTE API token)
• Thread publisher: from the CTE composer, walk a thread into X's composer post by post; you press Post yourself

ON LINKEDIN AND BLUESKY
• A "Compose in CTE" button on feed posts opens the Creator Trend Engine composer with the post filled in

INBOX AND CRM
• Replies, quotes and mentions from your X notifications collect in a local inbox (optional sync to your CTE account)
• Keep short notes on the people you talk to

PRIVACY
Trend scores are computed from data X's site already loads. Nothing goes to any server except Creator Trend Engine, and only for the actions above. Inbox sync is off until you turn it on. Full policy: see the privacy-policy link.

Creator Trend Engine is a separate paid service; the extension is free.
```

## Screenshots (1280x800)

| # | What to show | Caption |
|---|---|---|
| 1 | An X timeline with trend badges (one of each tier) and the hover breakdown open | See which posts are taking off, right in your feed |
| 2 | The "Hot on this page" leaderboard docked beside the timeline | The hottest posts on the page, ranked live |
| 3 | The CTE pill clicked: the CTE composer opened with the post pre-filled | One click from a post to a thread draft |
| 4 | The thread publisher overlay on x.com/compose with post 2 of 5 queued | Publish a whole thread, one post at a time |
| 5 | The popup: plan, daily hooks and trends, feature switches | Your plan, today's hooks and every switch in one place |

Ready since 2026-12-22, from the real 1.5.0 popup with sample data: `store-assets/popup-1.5/` (three pictures, tile, marquee).
The older pictures in `store-assets/` carry another product name ("X Viral Monitor"); do not upload them.
Pictures 1 to 4 of the table need a signed-in X page and are still to be taken.

## Privacy policy

Live: https://williamjiamin.github.io/chrome-extensions-privacy/cte-pulse.html (text: `store-assets/privacy-policy.md`).

## Permission justifications

| Permission | Justification |
|---|---|
| `storage` | Saves display settings, thresholds, the active thread queue, the local engagement inbox, CRM notes and the optional CTE API token. |
| host `creatortrendengine.com` (and `www.`) | Reads the signed-in user's plan and usage with their existing CTE session, and loads daily hooks and trends, from the companion service. All requests are made by the extension's service worker. |
| content scripts on `x.com`, `pro.x.com` | Draws trend badges and the leaderboard from data the page already loads, adds the CTE and Draft buttons, the thread publisher and the notifications inbox. |
| content script on `linkedin.com/feed` | Adds the "Compose in CTE" button to feed posts. |
| content script on `bsky.app` | Adds the "Compose in CTE" button on Bluesky. |

Remote code: No. (The extension downloads one of X's script files as TEXT to read numbers out of
it for X's request signature; it never executes it. Say so if the reviewer asks.)

## Chrome data-use answers

Collected (sent off the device, only on the user actions in the policy):
- Website content: post text and handles the user chooses to send to CTE; engagement entries if
  Inbox sync is on.
- Authentication information: the CTE API token the user pastes (stored locally, sent only to CTE);
  X request headers are kept locally for the Grok helper and sent only to X.
- Personally identifiable information: other accounts' handles and display names in engagement
  entries, only with Inbox sync on.
Not collected: health, financial, location, personal communications outside the above, web
history, user activity tracking.
Certify: not sold; not used or transferred for purposes unrelated to the single purpose; not used
for creditworthiness or lending.

## Single-purpose statement

Help creators find posts that are trending on X and turn posts they choose (from X, LinkedIn or
Bluesky) into Creator Trend Engine drafts and threads.

## Pricing and payments

The extension is free and has no payments. Plans are sold on creatortrendengine.com; the popup
only links to that site's account page. Do not tick "offers in-app purchases" unless the reviewer
counts the upgrade link (it is a link to an external site, so normally leave it unticked;
unverified against current store wording).

## Review risks to read before submitting

- Uses X's private Grok endpoint with the user's session and a reproduced request signature, and
  fills X's composer from a queue. Both are user-initiated, but X can break them with any deploy
  and a reviewer may question them. Consider shipping the first store version with the Grok reply
  helper switched off by default.
- The default Grok prompt is written in Chinese; set an English default before a store release.
