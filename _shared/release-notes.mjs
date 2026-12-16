// Local only. The wiki contains just the released entries, never drafts.
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../release_note.json", import.meta.url);
const notes = JSON.parse(readFileSync(file, "utf8"));
const [, , command, appname, version] = process.argv;

function assertVersion(value) {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/.test(value)) {
    throw new Error(`Expected an approved Devvit version like 1.2.3, got ${value}`);
  }
}

function assertBullets(slug, lines) {
  if (!Array.isArray(lines) || lines.length > 12 || !lines.every((line) =>
    typeof line === "string" && line.trim() && line.length <= 300 && !/[\r\n]/.test(line)
  )) {
    throw new Error(`${slug} needs up to 12 nonempty, single-line notes of at most 300 characters each`);
  }
}

const releases = new Map();
for (const release of notes.releases) {
  const { appname, version, whatsNewBullets } = release;
  if (!Object.hasOwn(notes.pending, appname) || releases.has(appname)) {
    throw new Error(`Unknown or duplicate app in releases: ${appname}`);
  }
  assertVersion(version);
  assertBullets(appname, whatsNewBullets);
  releases.set(appname, { appname, version, whatsNewBullets });
}

if (command === "prepare" && process.argv.length === 5) {
  if (!Object.hasOwn(notes.pending, appname)) throw new Error(`Unknown app: ${appname}`);
  const whatsNewBullets = notes.pending[appname];
  assertBullets(appname, whatsNewBullets);
  if (!whatsNewBullets.length) throw new Error(`No pending notes for ${appname}`);
  assertVersion(version);
  const previous = releases.get(appname);
  if (previous && version.localeCompare(previous.version, "en", { numeric: true }) <= 0) {
    throw new Error(`Use a version higher than ${previous.version} for ${appname}`);
  }
  releases.set(appname, { appname, version, whatsNewBullets });
  notes.releases = [...releases.values()];
  notes.pending[appname] = [];
  writeFileSync(file, JSON.stringify(notes, null, 2) + "\n");
} else if (command !== "wiki" || process.argv.length !== 3) {
  throw new Error("Usage: node _shared/release-notes.mjs wiki | prepare <app-slug> <version>");
}

console.log(JSON.stringify([...releases.values()], null, 2));
