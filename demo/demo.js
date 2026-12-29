// The page around the plugin's own code: rules, drawing and touch all come from bin/.
import { Deck } from "../com.undreamed.touchgrassng.sdPlugin/bin/deck.js";
import { DAY, Lawn, SPEEDS } from "../com.undreamed.touchgrassng.sdPlugin/bin/lawn.js";
import { timeLeft } from "./growth.js";

const TEXTS = {
  en: {
    intro: "Grass for your Stream Deck. Try it here, no Stream Deck needed.", get: "Get the plugin", other: "Deutsch", deck: "Deck", key: "Key", tools: "What to put on a key",
    grass: "Grass", soil: "Soil", button: "Button", remove: "Remove", touch: "Touch", empty: "empty", rush: "Full speed", example: "Show an example", clear: "Clear", night: "Night",
    start: "Pick something below, then tap or swipe over the keys.", bare: "Soil needs grass next to it.", day: (n) => `Day ${n}`, done: (n) => `All grown after ${n} days.`, rest: " The bare soil touches no grass.",
    note: "One second here is a little over three hours. On a real deck a key takes two days to fill, or as little as a minute if you like.",
  },
  de: {
    intro: "Gras für dein Stream Deck. Hier kannst du es ausprobieren, auch ohne Stream Deck.", get: "Zum Plugin", other: "English", deck: "Deck", key: "Taste", tools: "Was auf eine Taste soll",
    grass: "Gras", soil: "Erde", button: "Taste", remove: "Wegnehmen", touch: "Anfassen", empty: "leer", rush: "Volles Tempo", example: "Beispiel zeigen", clear: "Leeren", night: "Nacht",
    start: "Such dir unten etwas aus und tippe oder streiche über die Tasten.", bare: "Erde braucht Gras daneben.", day: (n) => `Tag ${n}`, done: (n) => `Alles zugewachsen nach ${n} Tagen.`, rest: " Die kahle Erde berührt kein Gras.",
    note: "Eine Sekunde sind hier gut drei Stunden. Auf dem echten Deck braucht eine Taste zwei Tage, oder auch nur eine Minute, wenn du magst.",
  },
};
const COLS = 5, ROWS = 3, FPS = 20;
const PACE = SPEEDS.cozy / 15, RUSH = PACE * 4, RUSH_LASTS = 22; // lawn time per second, and how many seconds full speed may take at most
const EXAMPLE = ["grass", "soil", "button", "soil", "button", "button", "soil", "soil", "soil", "button", "button", "button", "soil", "soil", "grass"];
const ICONS = [
  ["#3b5bdb", "M12 4a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0v-5A2.5 2.5 0 0 1 12 4ZM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3"], ["#c2410c", "M8 5.5v13l10.5-6.5Z"], ["#a16207", "M9.5 17h5M10.5 20h3M12 4a5.5 5.5 0 0 0-3 10l.5 1h5l.5-1a5.5 5.5 0 0 0-3-10Z"],
  ["#7e22ce", "M4 7.5h11v9H4ZM15 11l5-3v8l-5-3"], ["#0f766e", "M4 6.5h5.5l2 2.5H20v9H4Z"], ["#be185d", "M9 17.5V6l9-2v11.5M9 17.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM18 15.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z"],
];

const $ = (id) => document.getElementById(id), still = matchMedia("(prefers-reduced-motion: reduce)");
const deck = new Deck({ cols: COLS, rows: ROWS, type: 0 }), size = deck.meadow.key;
let lawn, now, grown, end, kinds, ids, icons, rushing, tool = "grass", text = TEXTS.en;

// --- The deck ---
const keys = Array.from({ length: COLS * ROWS }, (_, i) => {
  const key = document.createElement("button"), canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  key.append(canvas);
  key.onclick = ({ detail }) => { if (!detail) { use(i); setTimeout(() => deck.release(i), 150); } }; // by keyboard, pointers are handled below
  $("deck").append(key);
  return { key, canvas, context: canvas.getContext("2d") };
});
function put(i, kind) {
  if (kinds[i] === kind && kind !== "button") return;
  kinds[i] = kind;
  ids[i] = null;
  if (kind === "button") icons[i] = ICONS[icons.next++ % ICONS.length];
}
function sort() {
  const laid = kinds.flatMap((kind, i) => (kind === "grass" || kind === "soil" ? [{ context: `${i}`, id: ids[i], kind, col: i % COLS, row: Math.floor(i / COLS) }] : []));
  const { at, fresh } = lawn.places.arrange(laid, { cols: COLS, stays: true, before: keys.map((_, i) => `${i}`), now });
  for (const [context, id] of fresh) ids[context] = id;
  deck.tiles = new Map(laid.map(({ context }) => [Number(context), at.get(context)]));
  keys.forEach(({ key, context }, i) => {
    const kind = kinds[i], icon = kind === "button" && icons[i];
    key.className = kind ?? "empty";
    key.style.background = icon ? icon[0] : "";
    key.querySelector("svg")?.remove();
    if (icon) key.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon[1]}"/></svg>`);
    if (!deck.tiles.has(i)) context.clearRect(0, 0, size, size);
  });
  name();
  end = now + timeLeft(lawn);
}
const name = () => keys.forEach(({ key }, i) => key.setAttribute("aria-label", `${text.key} ${i + 1}: ${text[kinds[i] ?? "empty"]}`));
function use(i) {
  if (tool === "touch" || (tool === kinds[i] && tool !== "button")) { if (deck.tiles.has(i)) deck.press(i, lawn); return; }
  put(i, tool === "remove" ? null : tool);
  sort();
}
function reset(layout = []) {
  now = Date.now();
  Object.assign(deck, { touches: [], bits: [] });
  [lawn, grown, rushing, ids, kinds, icons] = [new Lawn(null, now), 0, false, [], keys.map(() => null), { next: 0 }];
  layout.forEach((kind, i) => put(i, kind));
  sort();
}

// --- Pointers, also swiping over several keys ---
const fingers = new Map(); // pointer id -> { x, y, i: number of the key below, or -1 }
function move({ pointerId, clientX, clientY }) {
  const finger = fingers.get(pointerId) ?? { x: clientX, y: clientY }, { x, y } = finger, steps = Math.ceil(Math.hypot(clientX - x, clientY - y) / 20) || 1; // a fast finger must not skip keys
  fingers.set(pointerId, finger);
  for (let n = 1; n <= steps; n++) {
    const target = document.elementFromPoint(x + ((clientX - x) * n) / steps, y + ((clientY - y) * n) / steps), i = keys.findIndex(({ key }) => key.contains(target));
    if (i === finger.i) continue;
    deck.release(finger.i);
    finger.i = i;
    if (i >= 0) use(i);
  }
  Object.assign(finger, { x: clientX, y: clientY });
}
$("deck").addEventListener("pointerdown", (event) => { if (event.button === 0) { event.target.releasePointerCapture?.(event.pointerId); move(event); } });
addEventListener("pointermove", (event) => { if (fingers.has(event.pointerId)) move(event); });
for (const name of ["pointerup", "pointercancel"]) addEventListener(name, ({ pointerId }) => { deck.release(fingers.get(pointerId)?.i); fingers.delete(pointerId); });

// --- Controls ---
function speak(lang) {
  text = TEXTS[lang];
  document.documentElement.lang = lang;
  for (const part of document.querySelectorAll("[data-text]")) part.textContent = text[part.dataset.text];
  $("deck").setAttribute("aria-label", text.deck);
  $("tools").setAttribute("aria-label", text.tools);
  name();
}
$("language").onclick = () => { const lang = text === TEXTS.en ? "de" : "en"; history.replaceState(null, "", lang === "en" ? location.pathname : `#${lang}`); speak(lang); };
const choose = (value) => { tool = value; document.querySelector(`input[value=${value}]`).checked = true; };
$("tools").onchange = ({ target }) => choose(target.value);
$("rush").onclick = () => { rushing = true; };
$("example").onclick = () => { reset(EXAMPLE); choose("touch"); };
$("clear").onclick = () => { reset(); choose("grass"); };

// --- Time ---
function status() {
  if (!kinds.some(Boolean)) return text.start;
  const { laid } = lawn, days = Math.round(grown / DAY);
  if (!laid.length) return text.start;
  if (!laid.some(({ grass }) => grass)) return text.bare;
  return now < end ? text.day(Math.floor(grown / DAY)) : text.done(days) + (laid.some(({ grass }) => !grass) ? text.rest : "");
}
let before = 0;
function frame(time) {
  requestAnimationFrame(frame);
  const seconds = Math.min(2, (time - before) / 1000); // no leap after the page was hidden
  if (time - before < 1000 / FPS - 2) return;
  before = time;
  if (now < end) {
    if (rushing === true) rushing = Math.max(RUSH, (end - now) / RUSH_LASTS);
    const passed = Math.min(seconds * (rushing || PACE), end - now);
    now += passed;
    grown += passed;
    lawn.advance(now);
    if (now >= end) end = now + timeLeft(lawn); // the copy may have been a moment ahead
  } else rushing = false;
  $("status").textContent = status();
  $("rush").disabled = now >= end || Boolean(rushing);
  if (!deck.tiles.size) return;
  deck.paint(lawn, { light: $("night").checked ? "night" : "day", motion: still.matches ? "off" : "smooth" });
  const { pixels, pitch } = deck.meadow, picture = new ImageData(pixels.data, pixels.w, pixels.h);
  for (const i of deck.tiles.keys()) { const x = (i % COLS) * pitch, y = Math.floor(i / COLS) * pitch; keys[i].context.putImageData(picture, -x, -y, x, y, size, size); }
}
reset();
choose(tool);
speak(location.hash === "#de" ? "de" : "en");
requestAnimationFrame(frame);
