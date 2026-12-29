// Plays the part of the Stream Deck software and runs the real plugin against it.
import { spawn } from "node:child_process";
import { WebSocketServer } from "ws";
import { FOLDER, UUID, at } from "../tools/folder.js";

export const wait = (ms) => new Promise((done) => setTimeout(done, ms));
export async function fakeDeck({ settings = {}, env = {}, type = 0, cols = 5, rows = 3 } = {}) {
  const server = new WebSocketServer({ port: 0, host: "127.0.0.1" });
  await new Promise((done) => server.on("listening", done));
  const images = new Map(), kept = new Map(), pages = [], opened = [];
  let socket = null, saved = settings, trouble = "", sent = 0;
  const info = { application: { language: "en" }, devices: [{ id: "DECK", type, size: { columns: cols, rows } }] };
  const child = spawn(process.execPath, [at(`${FOLDER}/bin/plugin.js`), "-port", server.address().port, "-pluginUUID", "PLUGIN", "-registerEvent", "registerPlugin", "-info", JSON.stringify(info)], { env: { ...process.env, STREAMDECK_FILES: "none", STREAMDECK_UPDATES: "none", STREAMDECK_MCP: "none", ...env }, stdio: ["ignore", "ignore", "pipe"] });
  child.stderr.on("data", (text) => (trouble += text));
  await new Promise((done, fail) => { server.on("connection", (one) => { socket = one; done(); }); child.on("exit", (code) => fail(new Error(`plugin ended (${code}): ${trouble}`))); });
  const tell = (message) => socket.send(JSON.stringify(message));
  socket.on("message", (data) => {
    const { event, context, payload } = JSON.parse(data);
    if (event === "setImage") { images.set(context, payload.image); sent++; }
    else if (event === "getGlobalSettings") tell({ event: "didReceiveGlobalSettings", payload: { settings: saved } });
    else if (event === "setGlobalSettings") saved = payload;
    else if (event === "setSettings") kept.set(context, payload);
    else if (event === "openUrl") opened.push(payload.url);
    else if (event === "sendToPropertyInspector") pages.push(payload.page);
  });
  // spot: "col,row", on another page "page:col,row"
  const key = (spot) => { const [column, row] = spot.split(":").at(-1).split(",").map(Number); return { context: spot, device: "DECK", payload: { coordinates: { column, row }, settings: kept.get(spot) ?? {} } }; };
  const deck = {
    images, kept, opened, get saved() { return saved; }, get sent() { return sent; }, get alive() { return child.exitCode === null; },
    show(tiles) { for (const [spot, kind] of Object.entries(tiles)) tell({ event: "willAppear", action: `${UUID}.${kind}`, ...key(spot) }); },
    hide(...spots) { for (const spot of spots) tell({ event: "willDisappear", action: `${UUID}.grass`, ...key(spot) }); },
    down: (spot) => tell({ event: "keyDown", ...key(spot) }),
    up: (spot) => tell({ event: "keyUp", ...key(spot) }),
    press(spot) { deck.down(spot); deck.up(spot); },
    async page(payload) { const n = pages.length; tell({ event: "sendToPlugin", action: `${UUID}.grass`, context: "PAGE", payload }); await deck.until(() => pages.length > n, "settings page"); return pages.at(-1); },
    async until(test, what = "something", ms = 8000) { const end = Date.now() + ms; while (!test()) { if (!deck.alive || Date.now() > end) throw new Error(`waited in vain for ${what} ${trouble}`); await wait(30); } },
    async stop() { child.removeAllListeners("exit"); child.kill(); socket.terminate(); await new Promise((done) => server.close(done)); },
  };
  return deck;
}
