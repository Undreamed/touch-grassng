// Packs dist/<uuid>.streamDeckPlugin. Double-clicking it installs the plugin.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { FOLDER, at } from "./folder.js";

rmSync(at("dist"), { recursive: true, force: true });
mkdirSync(at("dist"));
cpSync(at(FOLDER), at(`dist/${FOLDER}`), { recursive: true, filter: (path) => !/[\\/]logs([\\/]|$)/.test(path) });
execFileSync(process.execPath, [at("node_modules/@elgato/cli/bin/streamdeck.mjs"), "pack", at(`dist/${FOLDER}`), "--output", at("dist"), "--force"], { stdio: "inherit" });
