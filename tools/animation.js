// Records media/demo.webp: a path between other keys, from the first blade to the last tile. Needs ffmpeg in the PATH.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { button } from "./button.js";
import { FOLDER, at } from "./folder.js";

const bin = `../${FOLDER}/bin`, { Lawn } = await import(`${bin}/lawn.js`), { Meadow } = await import(`${bin}/meadow.js`), { Preview } = await import(`${bin}/preview.js`);
const FPS = 12, FASTER = 3, COLS = 5, ROWS = 3, KEY = 72, PITCH = 96, EDGE = 24, W = COLS * PITCH - (PITCH - KEY) + EDGE * 2, H = ROWS * PITCH - (PITCH - KEY) + EDGE * 2;
const LAYOUT = [["grass", 0, 0], ["grass", 4, 2], ["soil", 1, 0], ["soil", 1, 1], ["soil", 2, 1], ["soil", 3, 1], ["soil", 3, 2], ["soil", 2, 2], ["soil", 3, 0]];
const now = Date.now(), lawn = new Lawn(null, now), keys = LAYOUT.map(([kind, col, row]) => ({ context: `${col},${row}`, id: null, kind, col, row }));
lawn.places.arrange(keys, { cols: COLS, now });
const preview = new Preview(lawn, now), meadow = new Meadow({ cols: COLS, rows: ROWS, key: 36 }), spots = new Map(LAYOUT.map(([, col, row], n) => [col + row * COLS, n]));
const others = new Map(Array.from({ length: COLS * ROWS }, (_, i) => i).filter((i) => !spots.has(i)).map((i, number) => [i, button(number, KEY)])); // the keys the grass grows between
const ffmpeg = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", FPS, "-i", "-", "-c:v", "libwebp", "-lossless", "0", "-quality", "62", "-loop", "0", at("media/demo.webp")], { stdio: ["pipe", "inherit", "inherit"] });
const corner = (x, y) => { const r = 9, dx = Math.max(r - x, x - (KEY - 1 - r), 0), dy = Math.max(r - y, y - (KEY - 1 - r), 0); return dx * dx + dy * dy > r * r; };
for (let frame = 0; preview.play((frame / FPS) * FASTER) && frame < FPS * 60; frame++) {
  meadow.render(Array.from({ length: COLS * ROWS }, (_, i) => { const tile = preview.lawn.tiles[spots.get(i)]; return { grass: tile?.grass ?? 0, dry: 0, from: tile?.from ?? [] }; }), frame / FPS, { seen: [...spots.keys()] });
  meadow.pixels.text(preview.label, 18, 26, [255, 246, 220], [36, 26, 20]);
  const picture = Buffer.alloc(W * H * 3, 26);
  for (let i = 0; i < COLS * ROWS; i++) {
    const raw = spots.has(i) ? meadow.pixels.cut((i % COLS) * meadow.pitch, Math.floor(i / COLS) * meadow.pitch, 36, 2, preview.bright) : others.get(i);
    for (let y = 0; y < KEY; y++) for (let x = 0; x < KEY; x++) if (!corner(x, y)) { const to = ((EDGE + Math.floor(i / COLS) * PITCH + y) * W + EDGE + (i % COLS) * PITCH + x) * 3; raw.copy(picture, to, y * (KEY * 3 + 1) + 1 + x * 3, y * (KEY * 3 + 1) + 4 + x * 3); }
  }
  if (!ffmpeg.stdin.write(picture)) await once(ffmpeg.stdin, "drain");
}
ffmpeg.stdin.end();
await once(ffmpeg, "close");
