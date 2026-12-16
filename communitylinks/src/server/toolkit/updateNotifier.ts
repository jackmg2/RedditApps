// Copied from _shared/toolkit. Edit the canonical file and run the sync script.
import { context, reddit, redis, ScheduledActionManager, scheduler, settings } from "@devvit/web/server";

const taskName = "checkForUpdates";
const wikiSubreddit = "jackmg_sandbox";
const wikiPage = "upgrade-notifier";
const lastSentKey = "app:updates:lastSent";

// Public Devvit releases have three numeric components. Ignore playtest builds.
function isRelease(version: unknown): version is string {
  return typeof version === "string" && /^(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/.test(version);
}

function isNewer(version: string, previous: string): boolean {
  const parts = previous.split(".").map(Number);
  for (const [i, part] of version.split(".").entries()) {
    const difference = Number(part) - parts[i]!;
    if (difference !== 0) return difference > 0;
  }
  return false;
}

// Devvit preserves runtime cron jobs across upgrades. Spread installations
// over the day and keep the original schedule on subsequent deliveries.
export async function ensureUpdateSchedule(): Promise<void> {
  if (!isRelease(context.appVersion)) return;
  try {
    const jobs = await scheduler.listJobs([ScheduledActionManager.USER]);
    if (jobs.some((job) => job.name === taskName && "cron" in job)) return;
    const minute = Math.floor(Math.random() * 1440);
    await scheduler.runJob({
      name: taskName,
      cron: `${minute % 60} ${Math.floor(minute / 60)} * * *`,
    });
  } catch (error) {
    // A scheduler outage must not interrupt the app's other upgrade work.
    console.error("Could not schedule daily update checks", error);
  }
}

type Release = { version: string; whatsNewBullets: string[] };

function findRelease(content: string, slug: string): Release | undefined {
  const entries: unknown = JSON.parse(content);
  if (!Array.isArray(entries)) throw new Error("Expected an array of releases");
  const matches = entries.filter((entry) => entry?.appname === slug);
  if (matches.length === 0) return;
  const { version, whatsNewBullets } = matches[0];
  if (
    matches.length !== 1 ||
    !isRelease(version) ||
    !Array.isArray(whatsNewBullets) ||
    whatsNewBullets.length > 12 ||
    !whatsNewBullets.every((line) =>
      typeof line === "string" && line.trim() && line.length <= 300 && !/[\r\n]/.test(line)
    )
  ) {
    throw new Error(`Invalid or duplicate release for ${slug}`);
  }
  return { version, whatsNewBullets };
}

async function notifyIfNewer(displayName: string): Promise<void> {
  const { appVersion, appSlug, subredditId } = context;
  if (!isRelease(appVersion) || !appSlug || !subredditId) return;
  if (!(await settings.get<boolean>("updateNotifications"))) return;

  const page = await reddit.getWikiPage(wikiSubreddit, wikiPage, { wikiVersion: "v1" });
  const release = findRelease(page.content, appSlug);
  if (!release || !isNewer(release.version, appVersion)) return;
  const previous = await redis.get(lastSentKey);
  if (previous && isRelease(previous) && !isNewer(release.version, previous)) return;

  const subreddit = context.subredditName || (await reddit.getCurrentSubreddit()).name;
  const url = `https://developers.reddit.com/r/${subreddit}/apps/${appSlug}`;
  const paragraphs = [`A new version of ${displayName} is available to install.`];
  if (release.whatsNewBullets.length > 0) {
    paragraphs.push("Here's what's new:", release.whatsNewBullets.map((line) => `- ${line}`).join("\n"));
  }
  paragraphs.push(
    `To install this update, or to disable these notifications, visit the [${displayName} configuration page](${url}) for r/${subreddit}.`,
  );

  // An expiring claim prevents concurrent scheduler deliveries from sending
  // twice. A failed send can retry on the next daily run.
  const claim = await redis.set(`app:updates:claim:${release.version}`, "1", {
    nx: true,
    expiration: new Date(Date.now() + 60 * 60 * 1000),
  });
  if (claim !== "OK") return;
  await reddit.modMail.createModNotification({
    subredditId,
    subject: `${displayName} update available (v${release.version})`,
    bodyMarkdown: paragraphs.join("\n\n"),
  });
  await redis.set(lastSentKey, release.version);
}

export async function checkForUpdates(displayName: string): Promise<Record<string, never>> {
  try {
    await notifyIfNewer(displayName);
  } catch (error) {
    console.error(`Update check failed for ${context.appSlug} using r/${wikiSubreddit}/wiki/${wikiPage}`, error);
  }
  return {};
}
