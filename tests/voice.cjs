/* The recorded voice in a real browser (hebrew-voice-kit, step 7).
 *
 *   npx http-server -p 8080 -c-1 -s &   (from the repo root)
 *   node tools/voice/missing.mjs && node tests/voice.cjs [chromium|webkit]
 *
 * A line plays after the first tap, a new line stops the old one, it speaks
 * offline, and listen.html shows new clips after an update. */
let pw;
try {
  pw = require("playwright");
} catch (_) {
  pw = require("/opt/node22/lib/node_modules/playwright");
}

const BASE = process.env.BASE || "http://localhost:8080/";
const ENGINE = process.argv[2] || "chromium";
const errors = [];
function check(cond, msg) {
  if (!cond) throw new Error("FAILED: " + msg);
  console.log("  ok -", msg);
}

// Counts the clips that start playing, and records the device voice if it is ever used for Hebrew.
const SPY = () => {
  window.__clips = 0;
  window.__deviceHe = 0;
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this.src.startsWith("blob:")) window.__clips++;
    return play.call(this);
  };
  const speak = speechSynthesis.speak.bind(speechSynthesis);
  speechSynthesis.speak = (u) => (/^he/.test(u.lang) && u.text.trim() && window.__deviceHe++, speak(u));
};

(async () => {
  const browser = await pw[ENGINE].launch();
  const ctx = await browser.newContext({ ...pw.devices["iPhone 12 Pro"] });
  await ctx.addInitScript(SPY);
  await ctx.addInitScript(() =>
    localStorage.setItem("one.v1", JSON.stringify({ settings: { name: "נועה", gender: "f", lang: "he", max: 5, rate: 0.85, voiceHe: "", voiceEn: "" } }))
  );
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => (m.type() === "error" || /no clip/.test(m.text())) && errors.push("console: " + m.text()));
  console.log(ENGINE);

  await page.goto(BASE);
  await page.click("#splash");
  await page.waitForSelector("#play");
  await page.waitForFunction(() => window.App.voice, null, { timeout: 5000 });
  await page.evaluate(() => (window.__clips = 0));
  await page.click("#guide");
  await page.waitForFunction(() => window.__clips > 0, null, { timeout: 10000 });
  check(true, "a line plays after the first tap");

  const results = await page.evaluate(async () => {
    // Through the game's own say(), which also ends the greeting still running from the tap.
    const A = window.App.audio;
    const first = A.say([{ text: "סִפְרִי אֶת הַתַּפּוּחִים. גְּעִי בְּכָל תַּפּוּחַ.", lang: "he" }]);
    await new Promise((r) => setTimeout(r, 400));
    const second = A.say([{ text: "נָכוֹן!", lang: "he" }]);
    return [await first, await second];
  });
  check(results[0] === false && results[1] === true, `a new line stops the old one (${results})`);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500); // the packs arrive in the background
  await ctx.setOffline(true);
  await page.reload();
  await page.click("#splash");
  await page.waitForSelector("#play", { timeout: 8000 });
  await page.waitForFunction(() => window.App.voice, null, { timeout: 5000 });
  await page.evaluate(() => (window.__clips = 0));
  await page.click("#guide");
  await page.waitForFunction(() => window.__clips > 0, null, { timeout: 10000 });
  check(true, "it speaks offline");
  await ctx.setOffline(false);
  check((await page.evaluate(() => window.__deviceHe)) === 0, "the device's Hebrew voice was not used");

  // An update: the site's clips.json gains a line. listen.html must show it at the top.
  const listen = await ctx.newPage();
  await listen.goto(BASE + "listen.html");
  await listen.waitForSelector(".line", { state: "attached", timeout: 15000 });
  const before = await listen.$$eval(".line", (r) => r.length);
  await listen.route(/clips\.json\?now$/, async (route) => {
    const res = await route.fetch();
    const list = await res.json();
    const [k, v] = Object.entries(list.clips)[0];
    list.clips["שׁוּרָה חֲדָשָׁה"] = [...v.slice(0, 3), "new00000"];
    await route.fulfill({ response: res, json: list });
  });
  await listen.reload();
  await listen.waitForSelector(".line", { state: "attached", timeout: 15000 });
  const after = await listen.$$eval(".line", (r) => r.length);
  const top = await listen.$eval("details summary", (s) => s.textContent);
  check(after === before + 1 && top.includes("תוקן או חדש"), `listen.html shows a new clip after an update (${before} → ${after})`);

  check(errors.length === 0, "no page or console errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
  console.log("ALL PASSED");
})().catch((e) => {
  console.error(e);
  if (errors.length) console.error(errors);
  process.exit(1);
});
