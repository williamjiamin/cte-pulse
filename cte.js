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
  const BUTTON_SELECTOR = '[role="group"][id^="id__"]';
  const CTE_BTN = "a.cte-pulse-compose-btn";
  const DRAFT_BTN = "button.cte-pulse-compose-btn";
  const POST = 'article[role="article"]';

  // Safe truncation that respects code-point boundaries.
  function truncate(s, max) {
    if (!s) return "";
    if (s.length <= max) return s;
    let end = max - 1;
    const last = s.charCodeAt(end - 1);
    if (last >= 0xd800 && last <= 0xdbff) end -= 1;
    return s.slice(0, end) + "…";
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
      const label = btn.querySelector(".cte-pulse-compose-label");
      const show = (message) => {
        label.textContent = message;
        setTimeout(() => { label.textContent = "Draft"; }, 2000);
      };
      const post = findTweetText(article);
      if (!post) return show("No text");
      const handle = findHandle(article);
      const title = truncate(`${handle ? handle + ": " : ""}${post}`, 120);
      const cut = post.length > 500;
      let reply = null;
      try {
        reply = await chrome.runtime.sendMessage({ cte: "saveDraft", title, post: truncate(post, 500) });
      } catch (_) {
        // The extension was updated while this tab was open.
      }
      if (reply?.ok) show(cut ? "Saved first 500" : "Saved ✓");
      else if (reply?.error === "no-token") show("No token");
      else if (reply?.status === 401) show("Bad token");
      else show(reply ? "Error" : "Reload page");
    });
    return btn;
  }

  // X fills a post in stages, reuses the element for another post, and rebuilds
  // the action row. The buttons follow the post: CTE tracks text and link, Draft
  // stays put so a "Saved" label is not thrown away.
  function attachToArticle(article) {
    if (!article) return;

    const actionGroup = article.querySelector(BUTTON_SELECTOR);
    let cteBtn = article.querySelector(CTE_BTN);
    let draftBtn = article.querySelector(DRAFT_BTN);
    const href = actionGroup && buildComposeUrl(article);

    if (!href) {
      cteBtn?.remove();
      if (draftBtn && actionGroup && !actionGroup.contains(draftBtn)) {
        draftBtn.remove();
        draftBtn = null;
      }
      return;
    }

    if (cteBtn && actionGroup.contains(cteBtn)) {
      if (cteBtn.getAttribute("href") !== href) cteBtn.href = href;
    } else {
      cteBtn?.remove();
      cteBtn = makeButton(href);
      if (draftBtn && actionGroup.contains(draftBtn)) actionGroup.insertBefore(cteBtn, draftBtn);
      else actionGroup.appendChild(cteBtn);
    }

    if (draftBtn && actionGroup.contains(draftBtn)) return;
    draftBtn?.remove();
    actionGroup.appendChild(makeDraftButton(article));
  }

  const pending = new Set();
  let queued = false;

  function flush() {
    queued = false;
    const posts = [...pending];
    pending.clear();
    for (const post of posts) if (post.isConnected) attachToArticle(post);
  }

  // Only posts that changed are looked at again. Our own buttons also change
  // the page; attachToArticle leaves a finished row alone, so this does not loop.
  const observer = new MutationObserver((records) => {
    for (const { target, addedNodes } of records) {
      const post = (target.nodeType === 1 ? target : target.parentElement)?.closest(POST);
      if (post) pending.add(post);
      for (const node of addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(POST)) pending.add(node);
        node.querySelectorAll(POST).forEach((el) => pending.add(el));
      }
    }
    if (pending.size && !queued) {
      queued = true;
      requestAnimationFrame(flush);
    }
  });

  function start() {
    if (!document.body) {
      requestAnimationFrame(start);
      return;
    }
    document.querySelectorAll(POST).forEach(attachToArticle);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributeFilter: ["href"] });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
