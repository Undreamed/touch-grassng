// Looks for a newer release on GitHub, and installs it when asked to. The Stream Deck app does the installing itself and always asks the user first.
// GitHub is only asked for the latest release of the repository in the manifest. Nothing about the user or the deck is sent.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DAY = 24 * 3600e3, LARGEST = 100e6, HEADERS = { "User-Agent": "stream-deck-plugin", Accept: "application/vnd.github+json" };
const openFile = (file) => spawn("explorer.exe", [file], { detached: true, stdio: "ignore" }).unref();

// Is version a newer than b? "0.10.0" is newer than "0.9.0.0"
export function newer(a, b) {
  const [one, two] = [a, b].map((text) => String(text).split(".").map((part) => parseInt(part, 10) || 0));
  for (let i = 0; i < Math.max(one.length, two.length); i++) if ((one[i] ?? 0) !== (two[i] ?? 0)) return (one[i] ?? 0) > (two[i] ?? 0);
  return false;
}

export class Updates {
  step = null; // what is going on: "looking", "failed", "loading", "broken", "opened", or null

  // url: "https://github.com/owner/repo", version: the installed one, saved: from toJSON(), changed(): there is something new to show or to store
  constructor({ url, version, saved, changed = () => {}, fetch = globalThis.fetch, open = openFile }) {
    this.repo = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)\/?$/.exec(url)?.[1] ?? null;
    Object.assign(this, { version, changed, fetch, open, at: Number(saved?.at) || 0, latest: typeof saved?.latest?.version === "string" ? { version: saved.latest.version, news: { en: String(saved.latest.news?.en ?? ""), de: String(saved.latest.news?.de ?? "") } } : null });
  }
  toJSON() { return { at: this.at, latest: this.latest }; }
  get ready() { return this.latest !== null && newer(this.latest.version, this.version); }
  get page() { return this.repo && `https://github.com/${this.repo}/releases/latest`; }
  due(now = Date.now()) { return now - this.at >= DAY || now < this.at; }
  set(step) { this.step = step; this.changed(); }

  // A release may carry one sentence per language for the settings page: <!-- en: … --> and <!-- de: … -->
  async read() {
    const answer = await this.fetch(`https://api.github.com/repos/${this.repo}/releases/latest`, { headers: HEADERS, signal: AbortSignal.timeout(10e3) });
    if (!answer.ok) throw new Error(`GitHub answered ${answer.status}`);
    const { tag_name: tag, body, assets } = await answer.json(), file = assets?.find(({ name }) => String(name).endsWith(".streamDeckPlugin")), say = (lang) => (new RegExp(`<!--\\s*${lang}:\\s*(.+?)\\s*-->`).exec(body ?? "")?.[1] ?? "").slice(0, 240);
    if (!/^v?\d+(\.\d+){1,3}$/.test(tag) || !file) throw new Error("no usable release");
    this.latest = { version: tag.replace("v", ""), news: { en: say("en"), de: say("de") } };
    return file;
  }
  // Automatically at most once a day, whether it works or not. asked: the user wants to know now
  async look({ asked = false, now = Date.now() } = {}) {
    if (!this.repo || ["looking", "loading"].includes(this.step) || (!asked && !this.due(now))) return;
    this.at = now;
    this.set("looking");
    try { await this.read(); this.set(null); } catch { this.set(asked ? "failed" : null); }
  }
  async install() {
    if (!this.repo || !this.ready || ["looking", "loading"].includes(this.step)) return;
    this.set("loading");
    try {
      const { browser_download_url: from, digest, size } = await this.read(); // never trust what was stored
      if (!this.ready) return this.set(null);
      if (!String(from).startsWith(`https://github.com/${this.repo}/releases/download/`) || !/^sha256:[0-9a-f]{64}$/.test(digest) || !(size > 0 && size < LARGEST)) throw new Error("unexpected file");
      const answer = await this.fetch(from, { headers: { "User-Agent": HEADERS["User-Agent"] }, signal: AbortSignal.timeout(120e3) });
      if (!answer.ok) throw new Error(`GitHub answered ${answer.status}`);
      const data = Buffer.from(await answer.arrayBuffer());
      if (data.length !== size || `sha256:${createHash("sha256").update(data).digest("hex")}` !== digest) throw new Error("damaged on the way");
      const file = join(await mkdtemp(join(tmpdir(), "stream-deck-update-")), "update.streamDeckPlugin");
      await writeFile(file, data);
      await this.open(file);
      this.set("opened");
    } catch { this.set("broken"); }
  }
}
