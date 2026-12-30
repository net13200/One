/* Hands the recorded voice (hebrew-voice-kit's modules) to the classic scripts
 * as App.voice, unlocks sound on every touch, and brings the clips in the
 * background once the page has loaded. */
import { load } from "./voice.js";
import { say, hush, unlock } from "./player.js";

const App = (window.App = window.App || {});
App.voice = { say, hush, unlock };
for (const e of ["pointerdown", "click"]) addEventListener(e, unlock, { capture: true });

const start = () => setTimeout(() => load("main"), 300);
if (document.readyState === "complete") start();
else addEventListener("load", start, { once: true });
