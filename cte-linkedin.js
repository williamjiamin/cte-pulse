// cte-linkedin.js — LinkedIn feed integration.
//
// Adds a "Compose in CTE" button to LinkedIn feed posts. Clicking opens
// creatortrendengine.com/compose with the post text pre-filled.

(function () {
  "use strict";

  const CTE_BASE = "https://creatortrendengine.com";
  const COMPOSE_PATH = "/compose";

  function truncate(s, max) {
    if (!s) return "";
    if (s.length <= max) return s;
    let end = max - 1;
    const last = s.charCodeAt(end - 1);
    if (last >= 0xd800 && last <= 0xdbff) end -= 1;
    return s.slice(0, end) + "…";
  }

  function findPostText(article) {
    const textEl = article.querySelector(".feed-shared-update-v2__description-wrapper");
    return textEl ? textEl.textContent.trim() : "";
  }

  function findAuthor(article) {
    const nameEl = article.querySelector(".feed-shared-actor__name");
    return nameEl ? nameEl.textContent.trim() : "";
  }

  function findPostUrl(article) {
    const link = article.querySelector('a[href*="/feed/update/"]');
    if (!link) return "";
    const href = link.getAttribute("href");
    return href.startsWith("http") ? href : `https://www.linkedin.com${href}`;
  }

  function buildComposeUrl(article) {
    const text = findPostText(article);
    const author = findAuthor(article);
    const url = findPostUrl(article);
    if (!text) return null;

    const summary = truncate(text, 1500);
    const title = truncate(`${author ? author + ": " : ""}${text}`, 120);

    const params = new URLSearchParams();
    params.set("summary", summary);
    if (title) params.set("title", title);
    if (author) params.set("source", `LinkedIn / ${author}`);
    if (url) params.set("url", url);
    params.set("via", "cte-pulse");

    return `${CTE_BASE}${COMPOSE_PATH}?${params.toString()}`;
  }

  function makeButton(href) {
    const a = document.createElement("a");
    a.className = "cte-linkedin-compose-btn";
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = "Compose this post as a multilingual thread in Creator Trend Engine";
    a.setAttribute("aria-label", "Compose in Creator Trend Engine");
    a.textContent = "CTE";
    a.style.cssText = `
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 8px;
      margin-left: 8px;
      font-size: 12px;
      font-weight: 600;
      color: #fff;
      background: linear-gradient(135deg, #d946ef 0%, #fb923c 100%);
      border-radius: 4px;
      text-decoration: none;
      transition: opacity 0.15s;
    `;
    a.addEventListener("mouseenter", () => (a.style.opacity = "0.85"));
    a.addEventListener("mouseleave", () => (a.style.opacity = "1"));
    return a;
  }

  // LinkedIn fills a post in stages and reuses the element for another post, so
  // the button follows the post: added once the text is there, corrected when it changes.
  function attachToPost(article) {
    const actionBar = article.querySelector(".feed-shared-social-action-bar");
    const existing = article.querySelector(".cte-linkedin-compose-btn");
    const href = actionBar && buildComposeUrl(article);
    if (!href) {
      existing?.remove();
      return;
    }
    if (existing && actionBar.contains(existing)) {
      if (existing.getAttribute("href") !== href) existing.href = href;
      return;
    }
    existing?.remove();
    actionBar.appendChild(makeButton(href));
  }

  const POST = ".feed-shared-update-v2";
  const pending = new Set();
  let queued = false;

  function flush() {
    queued = false;
    const posts = [...pending];
    pending.clear();
    for (const post of posts) if (post.isConnected) attachToPost(post);
  }

  // Only posts that changed are looked at again.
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

  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  document.querySelectorAll(POST).forEach(attachToPost);
})();
