// Draws the plugin's icons with its own meadow.
import { writeFileSync } from "node:fs";
import { FOLDER, at } from "./folder.js";

const { Meadow } = await import(`../${FOLDER}/bin/meadow.js`), { png } = await import(`../${FOLDER}/bin/png.js`);
function picture(name, grass, key, scale) {
  const meadow = new Meadow({ cols: 1, rows: 1, key });
  meadow.render([{ grass, dry: 0, from: grass ? [[0, 0, grass]] : [] }], 3, { seen: [0] });
  writeFileSync(at(`${FOLDER}/imgs/${name}.png`), png(meadow.pixels.cut(0, 0, key, scale), key * scale));
}
for (const [suffix, k] of [["", 1], ["@2x", 2]]) {
  picture(`grass${suffix}`, 0.3, 36, 2 * k);
  picture(`soil${suffix}`, 0, 36, 2 * k);
  picture(`plugin${suffix}`, 0.55, 32, 8 * k);
}
const svg = (name, body) => writeFileSync(at(`${FOLDER}/imgs/${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>\n`);
svg("icon", '<path d="M3 20h18M7 20C7 14 6 11 3.5 9M10 20c0-7 0-11 2-16M14 20c0-6 1-9 4-12M17.5 20c0-3 .8-5 3-7"/>');
svg("soil-icon", '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9h.01M12 8h.01M17 10h.01M9 13h.01M15 14h.01M7 16h.01M12 17h.01M17 17h.01"/>');
