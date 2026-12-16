import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFileSync, existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, readdirSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  reddit, redis, runWithContext, scheduler, settings,
} from "../communitylinks-2/node_modules/@devvit/web/server/index.js";
import { serverOnRequest } from "../communitylinks-2/src/server/server.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => readFileSync(join(root, file), "utf8");
const config = JSON.parse(read("communitylinks-2/devvit.json"));
const release = {
  appname: config.name,
  version: "1.10.0",
  whatsNewBullets: ["New templates", "Faster loading"],
};

function setup(t) {
  const state = {
    ctx: { appVersion: "1.9.9", appSlug: config.name, subredditId: "t5_abc", subredditName: "Example" },
    enabled: true, jobs: [], keys: new Map(), wiki: JSON.stringify([release]), messages: [],
  };
  t.mock.method(console, "error", () => {});
  t.mock.method(scheduler, "listJobs", async () => state.jobs);
  t.mock.method(scheduler, "runJob", async (job) => state.jobs.push(job));
  t.mock.method(settings, "get", async (name) => name === "updateNotifications" && state.enabled);
  t.mock.method(reddit, "getModerationLog", () => ({ all: async () => [] }));
  t.mock.method(reddit, "getWikiPage", async () => ({ content: state.wiki }));
  t.mock.method(reddit, "getCurrentSubreddit", async () => ({ name: "Fallback" }));
  t.mock.method(redis, "get", async (key) => state.keys.get(key)?.value);
  t.mock.method(redis, "set", async (key, value, options) => {
    if (options?.nx && state.keys.has(key)) return "";
    state.keys.set(key, { value, expires: options?.expiration });
    return "OK";
  });
  t.mock.method(reddit.modMail, "createModNotification", async (message) => {
    if (state.unavailable) throw new Error("Modmail unavailable");
    state.messages.push(message);
    return "conversation";
  });
  state.call = async (url) => {
    const req = Object.assign(Readable.from(["{}"]), { method: "POST", url });
    const rsp = { writeHead(status) { this.status = status; }, end() {} };
    await runWithContext(state.ctx, () => serverOnRequest(req, rsp));
    assert.equal(rsp.status, 200);
  };
  state.check = () => state.call(config.scheduler.tasks.checkForUpdates.endpoint);
  state.nextDay = () => {
    for (const [key, record] of state.keys) {
      if (record.expires && record.expires.getTime() <= Date.now() + 86400000) state.keys.delete(key);
    }
  };
  return state;
}

test("install and upgrade reuse one daily schedule without sending anything", async (t) => {
  const s = setup(t);
  s.jobs.push({ name: "unrelated", cron: "1 1 * * *" });
  await s.call(config.triggers.onAppInstall);
  await s.call(config.triggers.onAppUpgrade);
  assert.equal(s.jobs.length, 2);
  assert.equal(s.jobs[1].name, "checkForUpdates");
  assert.match(s.jobs[1].cron, /^([0-5]?\d) ([01]?\d|2[0-3]) \* \* \*$/);
  assert.equal(reddit.getWikiPage.mock.callCount(), 0);
  assert.equal(s.messages.length, 0);
  assert.equal(console.error.mock.callCount(), 0);
});

test("a fresh upgrade schedules the check even without a previous install trigger", async (t) => {
  const s = setup(t);
  await s.call(config.triggers.onAppUpgrade);
  assert.equal(s.jobs[0].name, "checkForUpdates");
});

test("a newer release sends the current community a single linked modmail", async (t) => {
  const s = setup(t);
  s.wiki = JSON.stringify([{ ...release, appname: "other" }, release]);
  await Promise.all([s.check(), s.check()]);
  s.nextDay();
  await s.check();
  assert.deepEqual(reddit.getWikiPage.mock.calls[0].arguments, [
    "jackmg_sandbox", "upgrade-notifier", { wikiVersion: "v1" },
  ]);
  assert.equal(s.messages.length, 1);
  const [message] = s.messages;
  assert.equal(message.subredditId, s.ctx.subredditId);
  assert.equal(message.subject, "Community Links update available (v1.10.0)");
  assert.ok(message.bodyMarkdown.includes("- New templates\n- Faster loading"));
  assert.ok(message.bodyMarkdown.includes("(https://developers.reddit.com/r/Example/apps/communitylinks-2) for r/Example"));
  assert.equal(console.error.mock.callCount(), 0);

  s.wiki = JSON.stringify([{ ...release, version: "2.0.0" }]);
  await s.check();
  s.nextDay();
  s.wiki = JSON.stringify([release]);
  await s.check();
  assert.equal(s.messages.length, 2, "a rollback must not reannounce an old release");
});

test("disabled installations and playtests skip the wiki", async (t) => {
  const s = setup(t);
  s.enabled = false;
  await s.check();
  s.enabled = true;
  s.ctx.appVersion = "1.0.0.42";
  await s.call(config.triggers.onAppInstall);
  await s.check();
  assert.equal(s.jobs.length, 0);
  assert.equal(reddit.getWikiPage.mock.callCount(), 0);
  assert.equal(s.messages.length, 0);
});

test("invalid, ambiguous, unrelated, current and older releases cannot send", async (t) => {
  const s = setup(t);
  for (const content of [
    "invalid", "[]", read("release_note.json"), JSON.stringify([release, release]),
    ...[
      { appname: "other" }, { version: s.ctx.appVersion }, { version: "0.99.0" },
      { version: null }, { version: "2.0.0.5" }, { version: "2.0.0-beta" },
      { whatsNewBullets: [42] }, { whatsNewBullets: ["two\nlines"] },
    ].map((change) => JSON.stringify([{ ...release, ...change }])),
  ]) {
    s.wiki = content;
    await s.check();
  }
  assert.equal(s.messages.length, 0);
  assert.equal(s.keys.size, 0);
  s.wiki = JSON.stringify([release]);
  await s.check();
  assert.equal(s.messages.length, 1);
});

test("failed sends retry after the claim expires, with a subreddit name fallback", async (t) => {
  const s = setup(t);
  s.unavailable = true;
  s.ctx.subredditName = undefined;
  await s.check();
  assert.equal(console.error.mock.callCount(), 1);
  s.unavailable = false;
  s.nextDay();
  await s.check();
  assert.equal(s.messages.length, 1);
  assert.match(s.messages[0].bodyMarkdown, /\/r\/Fallback\/apps\//);
});

test("every Devvit manifest is valid and wired to the canonical notifier", async () => {
  const slugs = [];
  for (const dir of readdirSync(root)) {
    if (!existsSync(join(root, dir, "devvit.json"))) continue;
    const { parseAppConfig } = await import(`../${dir}/node_modules/@devvit/shared-types/schemas/config-file.v1.js`);
    const { json, permissions } = parseAppConfig(read(`${dir}/devvit.json`));
    slugs.push(json.name);
    assert.equal(permissions.redis, true);
    assert.equal(permissions.reddit.enable, true);
    assert.equal(json.settings.subreddit.updateNotifications.defaultValue, true);
    assert.ok(json.triggers.onAppInstall && json.triggers.onAppUpgrade);
    assert.deepEqual(json.scheduler.tasks.checkForUpdates, config.scheduler.tasks.checkForUpdates);
    const src = existsSync(join(root, dir, "src/server")) ? "src/server" : "src";
    assert.equal(read(`${dir}/${src}/toolkit/updateNotifier.ts`), read("_shared/toolkit/updateNotifier.ts"));
  }
  assert.deepEqual(slugs.sort(), Object.keys(JSON.parse(read("release_note.json")).pending).sort());
});

test("release preparation promotes only one app and never includes drafts in the wiki", (t) => {
  const tmp = mkdtempDisposableSync(join(tmpdir(), "release-notes-"));
  t.after(() => tmp.remove());
  mkdirSync(join(tmp.path, "_shared"));
  const cli = join(tmp.path, "_shared/release-notes.mjs");
  copyFileSync(join(root, "_shared/release-notes.mjs"), cli);
  const file = join(tmp.path, "release_note.json");
  const prior = { ...release, appname: "other" };
  const pending = { other: ["Private draft"], [config.name]: release.whatsNewBullets };
  writeFileSync(file, JSON.stringify({ releases: [prior], pending }));
  const run = (...args) => JSON.parse(execFileSync(process.execPath, [cli, ...args], { stdio: "pipe" }));
  assert.deepEqual(run("wiki"), [prior]);
  assert.throws(() => run("prepare", "other", "1.9.0"));
  assert.throws(() => run("prepare", config.name, "1.11.0.1"));
  assert.deepEqual(run("prepare", config.name, release.version), [prior, release]);
  assert.deepEqual(run("wiki"), [prior, release]);
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")).pending, { ...pending, [config.name]: [] });
});
