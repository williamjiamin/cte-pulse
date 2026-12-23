// Browser check on a stand-in x.com page: the Grok reply helper adds nothing and fetches nothing until
// it is switched on in the popup, and is gone again after it is switched off.
//   CHROMIUM=<browser> node tests/reply_helper_browser.mjs <unpacked extension> <out_dir>
import { chromium } from "playwright";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
const [ext, out] = process.argv.slice(2).map((p) => path.resolve(p));
const profile = mkdtempSync(path.join(tmpdir(), "cte-"));
const ctx = await chromium.launchPersistentContext(profile, { executablePath: process.env.CHROMIUM, headless: false, locale: "en-US",
  ignoreDefaultArgs: ["--disable-extensions"], args: ["--mute-audio", "--headless=new", `--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
let failed = false;
const check = (ok, name, detail = "") => { console.log(ok ? "PASS" : "FAIL", name, detail); failed ||= !ok; };
const PAGE = `<!doctype html><title>X</title><main data-testid="primaryColumn"><article data-testid="tweet"><a href="/someone/status/1234567890123456789"><time datetime="2026-12-22T10:00:00.000Z">1h</time></a><div data-testid="tweetText">We planted twelve apple trees today.</div></article>
<form><div role="group"><div data-testid="tweetTextarea_0" role="textbox" contenteditable="true"></div><div data-testid="toolBar"><button type="button" data-testid="tweetButtonInline">Reply</button></div></div></form></main>`;
const wanted = [], errors = [];
await ctx.route(/^https?:/, (r) => {
  const url = r.request().url();
  if (url.startsWith("https://x.com/someone/status/")) return r.fulfill({ contentType: "text/html", body: PAGE });
  wanted.push(url);
  return r.abort();
});
try {
  const worker = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent("serviceworker");
  const root = worker.url().replace("background.js", "");
  const x = await ctx.newPage();
  x.on("pageerror", (e) => errors.push(String(e)));
  await x.goto("https://x.com/someone/status/1234567890123456789");
  await x.waitForTimeout(5000);
  const buttons = () => x.locator(".xvm-grok-generate-btn").count();
  const signature = () => wanted.filter((u) => /twimg|grok|x\.com\/?($|home)/.test(u));
  check(await buttons() === 0, "off by default: no button");
  check(signature().length === 0, "off by default: no request prepared", signature().join(" "));
  const popup = await ctx.newPage();
  popup.on("pageerror", (e) => errors.push(String(e)));
  await popup.setViewportSize({ width: 380, height: 900 });
  await popup.goto(root + "popup.html");
  await popup.waitForTimeout(800);
  check(!await popup.isChecked("#feat-grok-reply") && !await popup.isVisible("#grok-prompt"), "popup: switch off, prompts hidden");
  check(!/[\u4e00-\u9fff]/.test(await popup.innerText("body")), "popup: no Chinese text in English");
  await popup.locator("#feat-grok-reply").scrollIntoViewIfNeeded();
  await popup.screenshot({ path: path.join(out, "popup_off.png") });
  await popup.check("#feat-grok-reply");
  check(await popup.isVisible("#grok-prompt") && (await popup.inputValue("#grok-prompt")).startsWith("[post]"), "popup: prompts appear, in English");
  await popup.screenshot({ path: path.join(out, "popup_on.png") });
  await x.waitForSelector(".xvm-grok-generate-btn", { timeout: 6000 });
  check((await x.textContent(".xvm-grok-generate-btn")).includes("Reply ideas"), "on: the button appears without a reload");
  await popup.uncheck("#feat-grok-reply");
  await x.waitForTimeout(3000);
  check(await buttons() === 0, "off again: the button is gone");
  check(!errors.length, "no page errors", errors.join(" | "));
} catch (error) { check(false, "run", String(error).slice(0, 300)); } finally {
  await ctx.close(); rmSync(profile, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
