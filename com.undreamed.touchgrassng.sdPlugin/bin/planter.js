// Puts a tile on an empty key by itself. The plugin API cannot do that, but Stream Deck 8 ships an official interface for other programs (MCP),
// and it talks to plugins as well: streamdeck-mcp.exe, one JSON message per line. It refuses occupied keys and pages that are not being shown.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

const program = () => process.env.STREAMDECK_MCP ?? join(process.env.ProgramFiles ?? "C:/Program Files", "Elgato/StreamDeck/streamdeck-mcp.exe");
const PATIENCE = 8000;
const PURPOSE = "A plugin lets its meadow grow: place one tile of its own on an empty key next to its other tiles."; // the interface asks for one

// page: a page id from readProfiles(). Returns "" on success, otherwise what went wrong
export async function plant({ action, page, col, row }, path = program()) {
  if (!existsSync(path)) return "missing";
  const script = path.endsWith(".mjs"), child = spawn(script ? process.execPath : path, script ? [path] : [], { stdio: ["pipe", "pipe", "ignore"], windowsHide: true }), waiting = new Map();
  let count = 0;
  const fail = (error) => { for (const { reject } of waiting.values()) reject(error); waiting.clear(); };
  child.on("error", fail);
  child.on("exit", () => fail(new Error("closed")));
  child.stdin.on("error", () => {});
  createInterface({ input: child.stdout }).on("line", (line) => { try { const message = JSON.parse(line); waiting.get(message.id)?.resolve(message); waiting.delete(message.id); } catch { /* not for us */ } });
  const timer = setTimeout(() => fail(new Error("timeout")), PATIENCE), say = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  const ask = (method, params) => new Promise((resolve, reject) => { waiting.set(++count, { resolve, reject }); say({ id: count, method, params }); });
  const call = async (name, args) => {
    const { result, error } = await ask("tools/call", { name, arguments: args }), text = result?.content?.[0]?.text ?? "";
    if (error || result?.isError) throw new Error(error?.message ?? text);
    return JSON.parse(text);
  };
  try {
    const { error } = await ask("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: action, version: "1" } });
    if (error) throw new Error(error.message);
    say({ method: "notifications/initialized" });
    const { generation_id } = await call("generation_start", { task_description: PURPOSE });
    await call("action_place", { generation_id, layer_id: page, col, row, action_type: action });
    return "";
  } catch (error) { return error.message || "failed"; } finally {
    clearTimeout(timer);
    child.stdin.end();
    setTimeout(() => child.kill(), 2000).unref();
  }
}
