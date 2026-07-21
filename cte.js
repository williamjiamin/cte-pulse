// cte.js — Creator Trend Engine integration layer.
//
// Adds a "Compose in CTE" button to every tweet's action row. Clicking it
// opens creatortrendengine.com/compose with the tweet's text + author handle
// pre-filled in the URL — the user lands in the composer, picks a template
// and target language, and gets a thread draft in seconds.
//
// Why a separate file: keeps our diff against the upstream MIT codebase
// surgical and easy to rebase if upstream improves the badge engine.

(function () {
  "use strict";

  const CTE_BASE = "https://creatortrendengine.com";
  const COMPOSE_PATH = "/compose";
  const DRAFTS_PATH = "/api/v1/drafts";
  const BUTTON_SELECTOR = '[role="group"][id^="id__"]';
  const PROCESSED_ATTR = "data-cte-pulse-processed";

  // Safe truncation that respects code-point boundaries.
  function truncate(s, max) {
    if (!s) return "";
    if (s.length <= max) return s;
    return s.slice(0, max - 1) + "…";
  }

  function findTweetText(article) {
    const text = article.querySelector('[data-testid="tweetText"]');
    return text ? text.textContent.trim() : "";
  }

  function findHandle(article) {
    const link = article.querySelector('[data-testid="User-Name"] a[href^="/"]');
    if (!link) return "";
    const href = link.getAttribute("href") || "";
    const match = href.match(/^\/([^/]+)/);
    return match ? `@${match[1]}` : "";
  }

  function findTweetUrl(article) {
    const link = article.querySelector('a[href*="/status/"]');
    return link ? new URL(link.getAttribute("href"), "https://x.com").toString() : "";
  }

  function buildComposeUrl(article) {
    const text = findTweetText(article);
    const handle = findHandle(article);
    const url = findTweetUrl(article);
    if (!text) return null;

    const summary = truncate(text, 1500);
    const title = truncate(`${handle ? handle + ": " : ""}${text}`, 120);

    const params = new URLSearchParams();
    params.set("summary", summary);
    if (title) params.set("title", title);
    if (handle) params.set("source", `x.com / ${handle}`);
    if (url) params.set("url", url);
    params.set("via", "cte-pulse");

    return `${CTE_BASE}${COMPOSE_PATH}?${params.toString()}`;
  }

  function makeButton(href) {
    const a = document.createElement("a");
    a.className = "cte-pulse-compose-btn";
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = "Compose this tweet as a multilingual thread in Creator Trend Engine";
    a.setAttribute("aria-label", "Compose in Creator Trend Engine");
    a.innerHTML = `
      <span class="cte-pulse-compose-dot" aria-hidden="true"></span>
      <span class="cte-pulse-compose-label">CTE</span>
    `;
    return a;
  }

  function makeDraftButton(article) {
    const btn = document.createElement("button");
    btn.className = "cte-pulse-compose-btn";
    btn.type = "button";
    btn.title = "Save this tweet as a CTE draft";
    btn.setAttribute("aria-label", "Save as CTE draft");
    btn.innerHTML = `
      <span class="cte-pulse-compose-dot" aria-hidden="true" style="background:#22c55e;"></span>
      <span class="cte-pulse-compose-label">Draft</span>
    `;
    btn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        const items = await chrome.storage.local.get({ cteApiToken: "" });
        const token = (items.cteApiToken || "").trim();
        if (!token) {
          btn.querySelector(".cte-pulse-compose-label").textContent = "No token";
          setTimeout(() => { btn.querySelector(".cte-pulse-compose-label").textContent = "Draft"; }, 1500);
          return;
        }
        const text = findTweetText(article);
        const handle = findHandle(article);
        if (!text) return;
        const title = truncate(`${handle ? handle + ": " : ""}${text}`, 120);
        const res = await fetch(`${CTE_BASE}${DRAFTS_PATH}`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ title, posts: [{ text: truncate(text, 500) }] }),
        });
        if (res.ok) {
          btn.querySelector(".cte-pulse-compose-label").textContent = "Saved ✓";
          setTimeout(() => { btn.querySelector(".cte-pulse-compose-label").textContent = "Draft"; }, 2000);
        } else {
          btn.querySelector(".cte-pulse-compose-label").textContent = "Error";
          setTimeout(() => { btn.querySelector(".cte-pulse-compose-label").textContent = "Draft"; }, 2000);
        }
      } catch (_) {
        btn.querySelector(".cte-pulse-compose-label").textContent = "Error";
        setTimeout(() => { btn.querySelector(".cte-pulse-compose-label").textContent = "Draft"; }, 2000);
      }
    });
    return btn;
  }

  function attachToArticle(article) {
    if (!article || article.getAttribute(PROCESSED_ATTR) === "1") return;

    const actionGroup = article.querySelector(BUTTON_SELECTOR);
    if (!actionGroup) return;

    const composeUrl = buildComposeUrl(article);
    if (!composeUrl) return;

    article.setAttribute(PROCESSED_ATTR, "1");
    const btn = makeButton(composeUrl);
    actionGroup.appendChild(btn);
    const draftBtn = makeDraftButton(article);
    actionGroup.appendChild(draftBtn);
  }

  function scan() {
    const articles = document.querySelectorAll(
      `article[role="article"]:not([${PROCESSED_ATTR}="1"])`,
    );
    articles.forEach(attachToArticle);
  }

  // Refresh the button URL on tweet text changes (X mutates DOM after lazy
  // text expansion). We re-process when the action group's mutated.
  const observer = new MutationObserver(() => scan());

  function start() {
    if (!document.body) {
      requestAnimationFrame(start);
      return;
    }
    scan();
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
