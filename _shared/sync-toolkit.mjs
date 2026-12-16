#!/usr/bin/env node
// Sync/drift-check the shared Devvit toolkit across the apps in this folder.
//
//   node _shared/sync-toolkit.mjs sync <AppDir> [file.ts]   copy all modules or one into the app
//   node _shared/sync-toolkit.mjs sync --all      re-sync every app that already adopted
//   node _shared/sync-toolkit.mjs check <AppDir>  report OK / DRIFTED per adopted file
//   node _shared/sync-toolkit.mjs check --all     check every app; exit 1 on any drift
//
// Destination: <App>/src/server/toolkit/ if <App>/src/server exists,
// otherwise <App>/src/toolkit/. Partial adoption is allowed: `check` only
// compares files the app actually has.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const sharedDir = dirname(fileURLToPath(import.meta.url));
const rootDir = dirname(sharedDir);
const toolkitDir = join(sharedDir, "toolkit");
const manifest = JSON.parse(readFileSync(join(sharedDir, "toolkit.manifest.json"), "utf8"));

function appToolkitDir(appDir) {
  return existsSync(join(appDir, "src", "server"))
    ? join(appDir, "src", "server", "toolkit")
    : join(appDir, "src", "toolkit");
}

function discoverApps() {
  return readdirSync(rootDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("_") && !d.name.startsWith("."))
    .map((d) => join(rootDir, d.name))
    .filter((dir) => existsSync(join(dir, "devvit.json")));
}

function resolveApp(name) {
  const dir = join(rootDir, name);
  if (!existsSync(join(dir, "devvit.json"))) {
    console.error(`Not a Devvit app (no devvit.json): ${dir}`);
    process.exit(2);
  }
  return dir;
}

function syncApp(appDir, fileName) {
  const dest = appToolkitDir(appDir);
  mkdirSync(dest, { recursive: true });
  for (const file of fileName ? [fileName] : manifest.files) {
    copyFileSync(join(toolkitDir, file), join(dest, file));
  }
  console.log(`synced  ${dest}`);
}

function checkApp(appDir) {
  const dest = appToolkitDir(appDir);
  if (!existsSync(dest)) {
    console.log(`-       ${appDir} (not adopted)`);
    return true;
  }
  let clean = true;
  for (const file of manifest.files) {
    const copy = join(dest, file);
    if (!existsSync(copy)) continue; // partial adoption
    const same = readFileSync(join(toolkitDir, file)).equals(readFileSync(copy));
    console.log(`${same ? "OK     " : "DRIFTED"} ${copy}`);
    if (!same) clean = false;
  }
  return clean;
}

const [, , command, target, fileName] = process.argv;

if (fileName && (command !== "sync" || !manifest.files.includes(fileName))) {
  console.error(`Expected a toolkit module from the manifest, got ${fileName}`);
  process.exit(2);
}

if (command === "sync" && target === "--all") {
  for (const app of discoverApps()) {
    if (existsSync(appToolkitDir(app))) syncApp(app, fileName);
  }
} else if (command === "sync" && target) {
  syncApp(resolveApp(target), fileName);
} else if (command === "check") {
  const apps = !target || target === "--all" ? discoverApps() : [resolveApp(target)];
  const allClean = apps.map(checkApp).every(Boolean);
  process.exit(allClean ? 0 : 1);
} else {
  console.error("Usage: sync-toolkit.mjs <sync|check> <AppDir|--all> [file.ts]");
  process.exit(2);
}
