/* Every Hebrew line the game can say, so that each has a clip. The lines are built
 * from the game's own data (js/data.js, hebrewLines()), so a new item or phrase
 * there is recorded on the next build.py run without listing it here.
 * Each line: { key, say, pack, title, after }, as the kit's tools expect. */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import vm from "node:vm";
import { keyOf } from "../../js/voice.js";

const TITLES = { main: "הוראות, מספרים ומחמאות", totals: "כמה יש", give: "תן לי…" };

function gameLines() {
  const window = {};
  vm.runInNewContext(readFileSync(new URL("../../js/data.js", import.meta.url), "utf8"), { window });
  return window.App.data.hebrewLines();
}

export function lines() {
  const out = new Map();
  for (const [pack, texts] of Object.entries(gameLines())) {
    for (const text of texts) {
      const key = keyOf(text);
      if (!key) throw new Error("empty line in " + pack);
      const had = out.get(key);
      if (had && had.say.replace(/[.!?:]$/, "") !== text.replace(/־/g, " ").replace(/[.!?:]$/, "")) console.error(`two readings of "${key}": the first is used`);
      // A number on its own is said as a count: short, with little air after it.
      const after = /[.!?:]$/.test(text) ? 0.22 : 0.06;
      // Numbers joined with a maqaf (שְׁבַע־עֶשְׂרֵה) get uneven stress from the voice:
      // it reads the two halves as two words, which it does the same way every time.
      if (!had) out.set(key, { key, say: text.replace(/־/g, " "), pack, title: TITLES[pack], after });
    }
  }
  return [...out.values()];
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(lines(), null, 1));
