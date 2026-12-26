// cte-publish.js — X (Twitter) thread publishing assistant.
//
// Picks up a thread payload that the web app passed in via the URL fragment
// (`#cte_thread=<base64-json>`), then walks the user through posting one
// tweet at a time using their existing X session. We never touch the X API
// directly — the extension only reads/writes the page's compose box DOM,
// then watches for the post to land before showing the next one.
//
// The flow:
//   1. User on creatortrendengine.com clicks "Publish to X via extension →"
//   2. Web app opens https://x.com/compose/post#cte_thread=<b64>
//   3. This script (a) decodes the fragment, stashes thread in
//      chrome.storage.local, (b) immediately strips the hash from the URL
//      so it doesn't leak into history/share, (c) renders an overlay panel.
//   4. Overlay shows current post + "Paste into X" button. User pastes,
//      hits Post manually (X gates auto-clicking).
//   5. After post lands, X navigates to the post URL; this script picks up
//      the thread state from storage on the next page load and either:
//        - opens a reply composer with post 2 prefilled, OR
//        - shows a "Reply to your last post" CTA.
//   6. Repeat until the queue is empty.

(function () {
  "use strict";

  const STORAGE_KEY = "cteThreadQueue";
  const HASH_PREFIX = "cte_thread=";

  // ---- Storage helpers (chrome.storage.local is async, wrap to promises) ----
  function getQueue() {
    return new Promise((resolve) => {
      chrome.storage.local.get(STORAGE_KEY, (data) => resolve(data[STORAGE_KEY] ?? null));
    });
  }
  function setQueue(value) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: value }, () => resolve());
    });
  }
  function clearQueue() {
    return new Promise((resolve) => {
      chrome.storage.local.remove(STORAGE_KEY, () => resolve());
    });
  }

  // ---- Hash payload pickup (runs once on page load) ----
  async function pickupHash() {
    const hash = location.hash || "";
    if (!hash.includes(HASH_PREFIX)) return;
    const start = hash.indexOf(HASH_PREFIX) + HASH_PREFIX.length;
    let raw = hash.slice(start);
    const amp = raw.indexOf("&");
    if (amp !== -1) raw = raw.slice(0, amp);
    let payload;
    try {
      // The web app sends UTF-8 text as base64; atob() alone gives one
      // character per byte and garbles everything outside ASCII.
      const bin = atob(decodeURIComponent(raw));
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      payload = JSON.parse(new TextDecoder("utf-8").decode(bytes));
    } catch {
      return;
    }
    if (!payload || !Array.isArray(payload.posts) || payload.posts.length === 0) return;
    const queue = {
      posts: payload.posts.filter((p) => typeof p === "string"),
      index: 0,
      sessionId: payload.sessionId || cryptoRandom(),
      startedAt: Date.now(),
    };
    await setQueue(queue);
    // Strip the fragment so the secret doesn't linger in URL bar / history.
    history.replaceState(null, "", location.pathname + location.search);
  }

  function cryptoRandom() {
    if (crypto?.randomUUID) return crypto.randomUUID();
    return Math.random().toString(36).slice(2);
  }

  // ---- Overlay UI ----
  let overlayEl = null;

  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    overlayEl = document.createElement("div");
    overlayEl.id = "cte-publish-overlay";
    overlayEl.innerHTML = `
      <div class="cte-publish-card">
        <div class="cte-publish-header">
          <span class="cte-publish-title">CTE: thread queue</span>
          <button type="button" class="cte-publish-close" aria-label="Close">×</button>
        </div>
        <div class="cte-publish-progress"></div>
        <div class="cte-publish-text"></div>
        <div class="cte-publish-actions">
          <button type="button" class="cte-publish-paste">Paste into X &raquo;</button>
          <button type="button" class="cte-publish-skip">Skip</button>
          <button type="button" class="cte-publish-edit">Edit</button>
        </div>
        <p class="cte-publish-help">
          Click Paste, then hit <strong>Post</strong> on X. After it lands, this panel will queue up the next reply.
        </p>
      </div>
    `;
    document.documentElement.appendChild(overlayEl);

    overlayEl.querySelector(".cte-publish-close").addEventListener("click", async () => {
      if (confirm("Discard the rest of this thread?")) {
        await clearQueue();
        overlayEl.remove();
        overlayEl = null;
      }
    });
    overlayEl.querySelector(".cte-publish-paste").addEventListener("click", onPasteClick);
    overlayEl.querySelector(".cte-publish-skip").addEventListener("click", onSkipClick);
    overlayEl.querySelector(".cte-publish-edit").addEventListener("click", onEditClick);
    return overlayEl;
  }

  function renderOverlay(queue) {
    const el = ensureOverlay();
    const total = queue.posts.length;
    const idx = queue.index;
    el.querySelector(".cte-publish-progress").textContent = `Post ${idx + 1} of ${total}`;
    const textEl = el.querySelector(".cte-publish-text");
    textEl.textContent = queue.posts[idx];
    textEl.contentEditable = "false";
  }

  // ---- Compose-box detection + paste ----
  // X's compose textarea is a contenteditable div with [data-testid="tweetTextarea_0"].
  function findComposer() {
    return document.querySelector('[data-testid^="tweetTextarea_"]');
  }

  function pasteIntoComposer(text) {
    const ta = findComposer();
    if (!ta) {
      alert("CTE: couldn't find the X compose box. Click the X compose icon and try again.");
      return false;
    }
    ta.focus();
    // X uses Draft.js / Lexical — the most reliable way to get text in is to
    // simulate a paste event with a proper DataTransfer payload.
    const dt = new DataTransfer();
    dt.setData("text/plain", text);
    const evt = new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true });
    ta.dispatchEvent(evt);
    // Fallback: if the editor didn't accept the paste event, write directly.
    setTimeout(() => {
      const ta2 = findComposer();
      if (!ta2) return;
      if (!ta2.textContent || ta2.textContent.length < 1) {
        // As a last resort, insertText via execCommand. Deprecated but Lexical/Draft both handle it.
        document.execCommand("insertText", false, text);
      }
    }, 60);
    return true;
  }

  async function onPasteClick() {
    const queue = await getQueue();
    if (!queue) return;
    const text = queue.posts[queue.index];
    pasteIntoComposer(text);
  }

  async function onSkipClick() {
    const queue = await getQueue();
    if (!queue) return;
    if (queue.index + 1 >= queue.posts.length) {
      await clearQueue();
      overlayEl?.remove();
      overlayEl = null;
      alert("CTE: thread complete.");
      return;
    }
    queue.index += 1;
    await setQueue(queue);
    renderOverlay(queue);
  }

  function onEditClick() {
    const textEl = overlayEl?.querySelector(".cte-publish-text");
    if (!textEl) return;
    textEl.contentEditable = "true";
    textEl.focus();
    textEl.addEventListener("blur", async function once() {
      textEl.removeEventListener("blur", once);
      const queue = await getQueue();
      if (!queue) return;
      queue.posts[queue.index] = textEl.textContent || "";
      await setQueue(queue);
    });
  }

  // ---- Detect "post landed" by watching URL changes + DOM ----
  // After a successful post, X navigates from /compose/post (or /home) to
  // /<handle>/status/<id>. We detect that transition and advance the queue.
  let lastPath = location.pathname;
  function onLocationChange() {
    const path = location.pathname;
    if (path === lastPath) return;
    const wasComposing = /\/compose\/post|^\/home/.test(lastPath);
    const isStatus = /\/status\/\d+/.test(path);
    lastPath = path;
    if (wasComposing && isStatus) {
      // Post landed → advance queue, then if more remain, click X's reply
      // composer (the input is on the status page) and paste post #2.
      advanceAfterPost().catch(() => {});
    }
  }

  async function advanceAfterPost() {
    const queue = await getQueue();
    if (!queue) return;
    queue.index += 1;
    if (queue.index >= queue.posts.length) {
      await clearQueue();
      overlayEl?.remove();
      overlayEl = null;
      flashToast("CTE: thread complete ✓");
      return;
    }
    await setQueue(queue);
    renderOverlay(queue);
    // Auto-focus the inline reply composer on the status page if present.
    setTimeout(() => {
      const replyOpener = document.querySelector('[data-testid="reply"]');
      if (replyOpener) replyOpener.scrollIntoView({ block: "center" });
    }, 600);
  }

  function flashToast(msg) {
    const el = document.createElement("div");
    el.className = "cte-publish-toast";
    el.textContent = msg;
    document.documentElement.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }

  // History API shim so we get notified on SPA nav.
  (function patchHistory() {
    const wrap = (name) => {
      const orig = history[name];
      history[name] = function (...args) {
        const r = orig.apply(this, args);
        window.dispatchEvent(new Event("cte:locationchange"));
        return r;
      };
    };
    wrap("pushState");
    wrap("replaceState");
    window.addEventListener("popstate", () => window.dispatchEvent(new Event("cte:locationchange")));
    window.addEventListener("cte:locationchange", onLocationChange);
  })();

  // ---- Boot ----
  async function boot() {
    await pickupHash();
    const queue = await getQueue();
    if (!queue || queue.index >= queue.posts.length) return;
    renderOverlay(queue);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
