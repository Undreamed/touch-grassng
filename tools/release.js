// Puts the version from the manifest on GitHub as a release: npm run release. Stops if anything is unfinished or private.
// RELEASE.md holds the notes. It has to name the version and carry one sentence per language, the plugin shows them when it finds the update.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { FOLDER, UUID, at } from "./folder.js";

const run = (program, ...args) => execFileSync(program, args, { cwd: at("."), encoding: "utf8" }).trim(), stop = (text) => { console.error(text); process.exit(1); };
const tag = `v${JSON.parse(readFileSync(at(`${FOLDER}/manifest.json`), "utf8")).Version.split(".").slice(0, 3).join(".")}`;
const notes = readFileSync(at("RELEASE.md"), "utf8");
if (!notes.includes(`<!-- ${tag.slice(1)} -->`)) stop(`RELEASE.md is not about ${tag.slice(1)}. Describe the new version there and put <!-- ${tag.slice(1)} --> on top`);
for (const lang of ["en", "de"]) if (!new RegExp(`<!--\\s*${lang}:\\s*\\S.*-->`).test(notes)) stop(`RELEASE.md needs one sentence as <!-- ${lang}: … -->`);
if (run("git", "status", "--porcelain")) stop("Commit your changes first");
if (run("git", "tag", "--list", tag)) stop(`${tag} exists already. Raise the version in the manifest`);
const mails = [...new Set(run("git", "log", "--format=%ae%n%ce").split("\n"))].filter((mail) => !mail.endsWith("noreply.github.com"));
if (mails.length) stop(`Commits show a private address: ${mails.join(", ")}`);
const files = run("git", "ls-files").split("\n").filter((file) => !/\.(png|webp)$/.test(file)), names = [homedir(), homedir().replaceAll("\\", "/"), userInfo().username].map((one) => one.toLowerCase());
const leaks = files.filter((file) => { const text = readFileSync(at(file), "utf8").toLowerCase(); return names.some((name) => text.includes(name)); });
if (leaks.length) stop(`Your user name or home folder is in ${leaks.join(", ")}`);
execFileSync(process.execPath, [at("tools/build.js")], { stdio: "inherit" });
run("git", "push", "origin", "HEAD");
console.log(run("gh", "release", "create", tag, at(`dist/${UUID}.streamDeckPlugin`), "--target", run("git", "rev-parse", "HEAD"), "--title", tag.slice(1), "--notes-file", at("RELEASE.md")));
