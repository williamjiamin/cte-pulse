// Prove truncate never splits a UTF-16 surrogate pair.
// Stand-ins (packages / host only; the cte.js and cte-linkedin.js bodies stay real):
//   document, MutationObserver, requestAnimationFrame, chrome.runtime
// truncate is reached by appending one assignment inside each file's IIFE at load time.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ROCKET = "🚀";
const RARE_HAN = "𠀀"; // U+20000, a surrogate pair

function hasLoneSurrogate(s) {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = s.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i += 1;
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function makeNode(init = {}) {
  const node = {
    nodeType: 1,
    className: "",
    href: "",
    title: "",
    target: "",
    rel: "",
    type: "",
    textContent: "",
    innerHTML: "",
    style: {},
    children: [],
    parent: null,
    isConnected: true,
    attrs: {},
    listeners: {},
    setAttribute(name, value) {
      this.attrs[name] = String(value);
      if (name === "href") this.href = String(value);
    },
    getAttribute(name) {
      if (name === "href") return this.href || this.attrs.href || null;
      return this.attrs[name] ?? null;
    },
    addEventListener(type, fn) {
      (this.listeners[type] ||= []).push(fn);
    },
    querySelector(sel) {
      return queryOne(this, sel);
    },
    querySelectorAll(sel) {
      return queryAll(this, sel);
    },
    contains(other) {
      if (other === this) return true;
      return this.children.some((child) => child.contains(other));
    },
    appendChild(child) {
      child.parent = this;
      this.children.push(child);
      return child;
    },
    insertBefore(child, ref) {
      child.parent = this;
      const i = this.children.indexOf(ref);
      if (i < 0) this.children.push(child);
      else this.children.splice(i, 0, child);
      return child;
    },
    remove() {
      if (!this.parent) return;
      this.parent.children = this.parent.children.filter((c) => c !== this);
      this.parent = null;
    },
    closest() {
      return null;
    },
    matches() {
      return false;
    },
    click() {
      for (const fn of this.listeners.click || []) fn({ preventDefault() {}, stopPropagation() {} });
    },
    ...init,
  };
  return node;
}

function walk(node, out = []) {
  out.push(node);
  for (const child of node.children || []) walk(child, out);
  return out;
}

function matchesSel(node, sel) {
  if (!node || node.nodeType !== 1) return false;
  if (sel === '[data-testid="tweetText"]') return node.attrs["data-testid"] === "tweetText";
  if (sel === '[data-testid="User-Name"] a[href^="/"]') {
    return node.tag === "a" && String(node.href || "").startsWith("/") && node._inUserName;
  }
  if (sel === 'a[href*="/status/"]') return node.tag === "a" && String(node.href || "").includes("/status/");
  if (sel === '[role="group"][id^="id__"]') {
    return node.attrs.role === "group" && String(node.attrs.id || "").startsWith("id__");
  }
  if (sel === "a.cte-pulse-compose-btn") {
    return node.tag === "a" && String(node.className).split(/\s+/).includes("cte-pulse-compose-btn");
  }
  if (sel === "button.cte-pulse-compose-btn") {
    return node.tag === "button" && String(node.className).split(/\s+/).includes("cte-pulse-compose-btn");
  }
  if (sel === ".cte-pulse-compose-label") {
    return String(node.className).split(/\s+/).includes("cte-pulse-compose-label");
  }
  if (sel === ".feed-shared-update-v2__description-wrapper") {
    return String(node.className).split(/\s+/).includes("feed-shared-update-v2__description-wrapper");
  }
  if (sel === ".feed-shared-actor__name") {
    return String(node.className).split(/\s+/).includes("feed-shared-actor__name");
  }
  if (sel === 'a[href*="/feed/update/"]') {
    return node.tag === "a" && String(node.href || "").includes("/feed/update/");
  }
  if (sel === ".feed-shared-social-action-bar") {
    return String(node.className).split(/\s+/).includes("feed-shared-social-action-bar");
  }
  if (sel === ".cte-linkedin-compose-btn") {
    return String(node.className).split(/\s+/).includes("cte-linkedin-compose-btn");
  }
  if (sel === 'article[role="article"]') return node.tag === "article" && node.attrs.role === "article";
  if (sel === ".feed-shared-update-v2") {
    return String(node.className).split(/\s+/).includes("feed-shared-update-v2");
  }
  return false;
}

function queryAll(root, sel) {
  return walk(root).filter((node) => node !== root && matchesSel(node, sel));
}

function queryOne(root, sel) {
  return queryAll(root, sel)[0] || null;
}

function makeDocument() {
  const body = makeNode({ tag: "body" });
  const document = {
    readyState: "complete",
    body,
    addEventListener() {},
    querySelectorAll(sel) {
      return walk(body).filter((node) => matchesSel(node, sel));
    },
    createElement(tag) {
      const el = makeNode({ tag });
      const originalInner = Object.getOwnPropertyDescriptor(el, "innerHTML");
      Object.defineProperty(el, "innerHTML", {
        configurable: true,
        get() {
          return this._innerHTML || "";
        },
        set(html) {
          this._innerHTML = String(html);
          this.children = [];
          if (String(html).includes("cte-pulse-compose-label")) {
            const label = makeNode({ tag: "span", className: "cte-pulse-compose-label", textContent: tag === "button" ? "Draft" : "CTE" });
            label.parent = this;
            this.children.push(label);
          }
        },
      });
      void originalInner;
      return el;
    },
  };
  return document;
}

function loadFile(rel, setup) {
  const file = path.join(ROOT, rel);
  let src = readFileSync(file, "utf8");
  if (!src.includes("function truncate(s, max)")) {
    throw new Error(`${rel} has no truncate(s, max); cannot test the real function.`);
  }
  if (!/\}\)\(\);\s*$/.test(src)) {
    throw new Error(`${rel} is not the expected IIFE; cannot expose truncate without changing its body.`);
  }
  src = src.replace(/\}\)\(\);\s*$/, "  globalThis.__cteTruncate = truncate;\n})();\n");

  const document = makeDocument();
  if (setup) setup(document);
  const sent = [];
  const sandbox = {
    document,
    MutationObserver: class {
      observe() {}
    },
    requestAnimationFrame(fn) {
      fn();
    },
    URL,
    URLSearchParams,
    chrome: {
      runtime: {
        sendMessage: async (msg) => {
          sent.push(msg);
          return { ok: true };
        },
      },
    },
    console,
    setTimeout(fn) {
      fn();
    },
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: file });
  if (typeof sandbox.__cteTruncate !== "function") {
    throw new Error(`${rel} ran, but truncate was not reached.`);
  }
  return { truncate: sandbox.__cteTruncate, document, sent, sandbox };
}

function tweetArticle(text, handle = "author") {
  const article = makeNode({ tag: "article", attrs: { role: "article" } });
  const tweetText = makeNode({ tag: "div", attrs: { "data-testid": "tweetText" }, textContent: text });
  const user = makeNode({ tag: "div", attrs: { "data-testid": "User-Name" } });
  const handleLink = makeNode({ tag: "a", href: `/${handle}`, _inUserName: true });
  user.appendChild(handleLink);
  const status = makeNode({ tag: "a", href: `/${handle}/status/1` });
  const group = makeNode({ tag: "div", attrs: { role: "group", id: "id__1" } });
  article.appendChild(tweetText);
  article.appendChild(user);
  article.appendChild(status);
  article.appendChild(group);
  return article;
}

function linkedinPost(text, author = "Author") {
  const article = makeNode({ tag: "div", className: "feed-shared-update-v2" });
  const desc = makeNode({
    tag: "div",
    className: "feed-shared-update-v2__description-wrapper",
    textContent: text,
  });
  const name = makeNode({ tag: "span", className: "feed-shared-actor__name", textContent: author });
  const link = makeNode({ tag: "a", href: "/feed/update/urn:li:activity:1" });
  const bar = makeNode({ tag: "div", className: "feed-shared-social-action-bar" });
  article.appendChild(desc);
  article.appendChild(name);
  article.appendChild(link);
  article.appendChild(bar);
  return article;
}

function assertSafeCut(out, max, label) {
  assert.equal(hasLoneSurrogate(out), false, `${label}: result still holds half of a character: ${JSON.stringify(out)}`);
  assert.ok(out.length <= max, `${label}: length ${out.length} is over the limit ${max}`);
}

function casesFor(max) {
  const fill = (n) => "a".repeat(n);
  return {
    empty: "",
    shorter: "short text",
    exact: fill(max),
    honestLong: fill(max + 20),
    splitLeft: fill(max - 2) + ROCKET + " launch today",
    splitRight: fill(max - 1) + ROCKET + " launch today",
    pairKept: fill(max - 3) + ROCKET + " launch today",
    rareHanSplit: fill(max - 2) + RARE_HAN + " more",
  };
}

for (const file of ["cte.js", "cte-linkedin.js"]) {
  describe(file, () => {
    const loaded = loadFile(file);
    const { truncate } = loaded;

    for (const max of [120, 1500, 500]) {
      const c = casesFor(max);

      it(`empty text at limit ${max}`, () => {
        assert.equal(truncate(c.empty, max), "");
      });

      it(`shorter text at limit ${max}`, () => {
        assert.equal(truncate(c.shorter, max), c.shorter);
      });

      it(`text exactly at limit ${max}`, () => {
        assert.equal(truncate(c.exact, max), c.exact);
      });

      it(`honest long ASCII at limit ${max} keeps the old cut`, () => {
        const out = truncate(c.honestLong, max);
        assert.equal(out, c.honestLong.slice(0, max - 1) + "…");
        assert.equal(out.length, max);
      });

      it(`emoji on the kept side of limit ${max} is not split`, () => {
        const out = truncate(c.splitLeft, max);
        assertSafeCut(out, max, `${file} splitLeft ${max}`);
        assert.equal(out.endsWith("…"), true);
        assert.equal(out.includes("\ud83d") && !out.includes(ROCKET), false);
        assert.equal(out, "a".repeat(max - 2) + "…");
      });

      it(`emoji on the dropped side of limit ${max} is not split`, () => {
        const out = truncate(c.splitRight, max);
        assertSafeCut(out, max, `${file} splitRight ${max}`);
        assert.equal(out.endsWith("…"), true);
        assert.equal(out.includes(ROCKET), false);
        assert.equal(out.includes("\ud83d"), false);
      });

      it(`complete emoji just inside limit ${max} stays whole`, () => {
        const out = truncate(c.pairKept, max);
        assertSafeCut(out, max, `${file} pairKept ${max}`);
        assert.equal(out, "a".repeat(max - 3) + ROCKET + "…");
      });

      it(`rare Chinese pair split at limit ${max} is not left half-cut`, () => {
        const out = truncate(c.rareHanSplit, max);
        assertSafeCut(out, max, `${file} rareHan ${max}`);
        assert.equal(out.includes(RARE_HAN), false);
        assert.equal(out, "a".repeat(max - 2) + "…");
      });
    }
  });
}

describe("cte.js callers", () => {
  it("compose title and summary do not keep half an emoji", () => {
    const titleText = "a".repeat(118 - "@author: ".length) + ROCKET + " launch today";
    const summaryText = "b".repeat(1498) + ROCKET + " more";

    const titled = loadFile("cte.js", (document) => {
      document.body.appendChild(tweetArticle(titleText, "author"));
    });
    const btn = titled.document.body.querySelector("a.cte-pulse-compose-btn");
    assert.ok(btn, "CTE button was not added");
    const title = new URL(btn.href).searchParams.get("title");
    assertSafeCut(title, 120, "compose title");
    assert.equal(title.includes("\ud83d") && !title.includes(ROCKET), false);
    assert.equal(/%EF%BF%BD/i.test(btn.href), false, `compose URL still encodes a replacement symbol: ${btn.href}`);

    const long = loadFile("cte.js", (document) => {
      document.body.appendChild(tweetArticle(summaryText, "author"));
    });
    const btn2 = long.document.body.querySelector("a.cte-pulse-compose-btn");
    assert.ok(btn2, "CTE button was not added for the long post");
    const summary = new URL(btn2.href).searchParams.get("summary");
    assertSafeCut(summary, 1500, "compose summary");
    assert.equal(summary, "b".repeat(1498) + "…");
  });

  it("saved draft post does not keep half an emoji", async () => {
    const post = "c".repeat(498) + ROCKET + " draft";
    const loaded = loadFile("cte.js", (document) => {
      document.body.appendChild(tweetArticle(post, "author"));
    });
    const draft = loaded.document.body.querySelector("button.cte-pulse-compose-btn");
    assert.ok(draft, "Draft button was not added");
    draft.click();
    await Promise.resolve();
    assert.equal(loaded.sent.length, 1, "saveDraft was not sent");
    const saved = loaded.sent[0].post;
    assertSafeCut(saved, 500, "saved draft");
    assert.equal(saved, "c".repeat(498) + "…");
  });

  it("honest compose title stays the same as the old cut", () => {
    const text = "We planted twelve apple trees today and watered every one of them before noon, then walked the lane.";
    const loaded = loadFile("cte.js", (document) => {
      document.body.appendChild(tweetArticle(text, "author"));
    });
    const btn = loaded.document.body.querySelector("a.cte-pulse-compose-btn");
    assert.ok(btn, "CTE button was not added");
    const title = new URL(btn.href).searchParams.get("title");
    const raw = `@author: ${text}`;
    const expected = raw.length <= 120 ? raw : raw.slice(0, 119) + "…";
    assert.equal(title, expected);
  });
});

describe("cte-linkedin.js callers", () => {
  it("compose title and summary do not keep half an emoji", () => {
    const titleText = "a".repeat(118 - "Author: ".length) + ROCKET + " launch today";
    const summaryText = "b".repeat(1498) + ROCKET + " more";
    const titled = loadFile("cte-linkedin.js", (document) => {
      document.body.appendChild(linkedinPost(titleText, "Author"));
    });
    const btn = titled.document.body.querySelector(".cte-linkedin-compose-btn");
    assert.ok(btn, "LinkedIn CTE button was not added");
    const title = new URL(btn.href).searchParams.get("title");
    assertSafeCut(title, 120, "linkedin title");
    assert.equal(/%EF%BF%BD/i.test(btn.href), false, `LinkedIn URL still encodes a replacement symbol: ${btn.href}`);

    const long = loadFile("cte-linkedin.js", (document) => {
      document.body.appendChild(linkedinPost(summaryText, "Author"));
    });
    const btn2 = long.document.body.querySelector(".cte-linkedin-compose-btn");
    assert.ok(btn2, "LinkedIn CTE button was not added for the long post");
    const summary = new URL(btn2.href).searchParams.get("summary");
    assertSafeCut(summary, 1500, "linkedin summary");
    assert.equal(summary, "b".repeat(1498) + "…");
  });
});
