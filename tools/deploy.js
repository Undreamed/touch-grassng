// For development on Windows: copies the code into the installed plugin and restarts just that plugin. A changed manifest needs the package.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { FOLDER, at } from "./folder.js";

const target = join(process.env.APPDATA, "Elgato/StreamDeck/Plugins", FOLDER), json = (path) => JSON.parse(readFileSync(path, "utf8"));
if (!existsSync(target)) throw new Error("Not installed yet. Run npm run build and open the file in dist");
if (!isDeepStrictEqual(json(at(`${FOLDER}/manifest.json`)), json(join(target, "manifest.json")))) throw new Error("The manifest changed. Run npm run build and open the file in dist");
for (const part of ["bin", "imgs", "ui"]) { rmSync(join(target, part), { recursive: true, force: true }); cpSync(at(`${FOLDER}/${part}`), join(target, part), { recursive: true }); }
execFileSync("powershell", ["-NoProfile", "-Command", `Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Replace('/', '\\').IndexOf($env:MAIN, [StringComparison]::OrdinalIgnoreCase) -ge 0 } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }`], { env: { ...process.env, MAIN: join(target, "bin", "plugin.js") } });
console.log("Deployed. Stream Deck restarts the plugin by itself.");
