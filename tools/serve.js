// Serves the repository like GitHub Pages does, to try the demo page locally.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, normalize } from "node:path";
import { at } from "./folder.js";

const PORT = 8123, TYPES = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png" };
createServer(async ({ url }, answer) => {
  let path = normalize(decodeURIComponent(new URL(url, "http://localhost").pathname));
  if (/[\\/]$/.test(path)) path += "index.html";
  try { const file = await readFile(at(`.${path.replaceAll("\\", "/")}`)); answer.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" }).end(file); }
  catch { answer.writeHead(404).end(); }
}).listen(PORT, "127.0.0.1", () => console.log(`http://localhost:${PORT}/demo/`));
