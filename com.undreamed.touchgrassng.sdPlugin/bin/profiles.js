// Reads Stream Deck's own profile files, never writes them. They are undocumented, so everything here may come back empty and the plugin still works.
// Each page has a manifest.json with its keys as "col,row", each profile has one that lists its pages in order and names the one being shown.
// Changes arrive there within about 0.1 seconds.
import { watch } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const home = () => process.env.STREAMDECK_FILES ?? join(process.env.APPDATA ?? "", "Elgato/StreamDeck"); // tests bring their own folder
const low = (value) => String(value).toLowerCase();

// Returns null, or
//   ids       Set of all tiles of this plugin that still exist
//   order     per profile its pages in order, per page the tile ids on it. Folders are not listed
//   pages     per page { page, at: Map tile id -> [col, row], taken: Set of "col,row" used by anything at all }
//   profiles  per profile { list: page ids in order, current: the one being shown while that profile is open }
export async function readProfiles(uuid, folder = home()) {
  try {
    const roots = (await readdir(folder, { withFileTypes: true })).filter((one) => one.isDirectory() && /^Profiles/.test(one.name)), pages = new Map(), profiles = [];
    for (const { name } of roots) {
      const files = (await readdir(join(folder, name), { recursive: true })).filter((file) => /(^|[\\/])manifest\.json$/.test(file));
      await Promise.all(files.map(async (file) => {
        const value = JSON.parse(await readFile(join(folder, name, file), "utf8")), page = /[\\/]Profiles[\\/]([^\\/]+)[\\/]manifest\.json$/.exec(file)?.[1];
        if (page) pages.set(low(page), describe(low(page), value, uuid));
        else if (Array.isArray(value.Pages?.Pages)) profiles.push({ list: value.Pages.Pages.map(low), current: low(value.Pages.Current) });
      }));
    }
    if (!pages.size) return null;
    return { ids: new Set([...pages.values()].flatMap(({ at }) => [...at.keys()])), order: profiles.map(({ list }) => list.map((page) => [...(pages.get(page)?.at.keys() ?? [])])), pages: [...pages.values()], profiles };
  } catch { return null; } // a file is being written, or there is no such folder: better to know nothing than something wrong
}
function describe(page, { Controllers = [] }, uuid) {
  const keys = Controllers.filter(({ Type }) => !Type || Type === "Keypad").flatMap(({ Actions }) => Object.entries(Actions ?? {}));
  return { page, taken: new Set(keys.map(([spot]) => spot)), at: new Map(keys.filter(([, action]) => String(action?.UUID).startsWith(`${uuid}.`) && typeof action.Settings?.tile === "string").map(([spot, action]) => [action.Settings.tile, spot.split(",").map(Number)])) };
}

// Calls changed() shortly after any profile changed, which includes page flips. Returns a function that stops it.
export function followProfiles(changed, { folder = home(), calm = 300 } = {}) {
  let timer = null;
  try {
    const watcher = watch(folder, { recursive: true }, (_, file) => {
      if (!/^Profiles[^\\/]*[\\/].*manifest\.json$/.test(String(file))) return;
      clearTimeout(timer);
      timer = setTimeout(changed, calm);
    });
    watcher.on("error", () => watcher.close());
    return () => { clearTimeout(timer); watcher.close(); };
  } catch { return () => {}; }
}
