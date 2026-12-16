import type { IncomingMessage, ServerResponse } from "node:http";
import {
  context, media, type Post, reddit, redis, scheduler, settings, type TaskRequest,
} from "@devvit/web/server";
import type { PartialJsonValue, UiResponse } from "@devvit/web/shared";
import { once } from "node:events";
import {
  ApiEndpoint,
  type AnalyticsResponse,
  type Board,
  type BoardState,
  type Cell,
  type ClickRequest,
  type ClickResponse,
  type DeleteResponse,
  type ImpressionRequest,
  type ImpressionResponse,
  type InitResponse,
  type JoinResponse,
  type Page,
  type PageAnalytics,
  type ABTestInfo,
  type ABVariantInfo,
  type SaveRequest,
  type SaveResponse,
  type SettingsResponse,
  type SettingsUpdateRequest,
  type UploadImageRequest,
  type UploadImageResponse,
  type MigrateResponse,
} from "../shared/api.ts";
import { isLinkEmpty, newLink } from "../shared/links.ts";
import { checkForUpdates, ensureUpdateSchedule } from "./toolkit/updateNotifier.ts";

export async function serverOnRequest(
  req: IncomingMessage,
  rsp: ServerResponse,
): Promise<void> {
  try {
    await onRequest(req, rsp);
  } catch (err) {
    if (req.url === ApiEndpoint.Join) {
      console.error("[Join] Could not process POST /api/join", err instanceof Error ? err.message : err);
      writeJSON(500, { error: "Could not process the join request.", status: 500 }, rsp);
      return;
    }
    const msg = `server error; ${err instanceof Error ? err.stack : err}`;
    console.error(msg);
    writeJSON(500, { error: msg, status: 500 }, rsp);
  }
}

async function onRequest(
  req: IncomingMessage,
  rsp: ServerResponse,
): Promise<void> {
  const url = req.url;
  const method = req.method ?? "GET";

  if (!url || url === "/") {
    writeJSON(404, { error: "not found", status: 404 }, rsp);
    return;
  }

  let response: PartialJsonValue;

  if (method === "GET" && url === ApiEndpoint.Init) {
    response = await onInit();
  } else if (method === "POST" && url === ApiEndpoint.Save) {
    response = await onSave(req);
  } else if (method === "POST" && url === ApiEndpoint.Click) {
    response = await onClick(req);
  } else if (method === "POST" && url === ApiEndpoint.Join) {
    response = await onJoin(req);
  } else if (method === "GET" && url === ApiEndpoint.MemberCount) {
    response = { memberCount: await getMemberCount() };
  } else if (method === "POST" && url === ApiEndpoint.Impression) {
    response = await onImpression(req);
  } else if (method === "GET" && url === ApiEndpoint.Analytics) {
    response = await onAnalytics();
  } else if (method === "GET" && url === ApiEndpoint.Settings) {
    response = await onGetSettings();
  } else if (method === "POST" && url === ApiEndpoint.Settings) {
    response = await onUpdateSettings(req);
  } else if (method === "DELETE" && url === ApiEndpoint.DeleteBoard) {
    response = await onDeleteBoard();
  } else if (method === "POST" && url === ApiEndpoint.UploadImage) {
    response = await onUploadImage(req);
  } else if (method === "POST" && url === ApiEndpoint.OnPostCreate) {
    response = onMenuNewPost();
  } else if (method === "POST" && url === ApiEndpoint.OnFormCreateDashboard) {
    response = await onFormCreateDashboard(req);
  } else if (method === "POST" && url === ApiEndpoint.Migrate) {
    response = await onMigrate();
  } else if (method === "POST" && url === ApiEndpoint.OnModAction) {
    response = await onModAction(req);
  } else if (method === "POST" && (url === ApiEndpoint.OnAppInstall || url === ApiEndpoint.OnAppUpgrade)) {
    await ensureUpdateSchedule();
    response = url === ApiEndpoint.OnAppUpgrade ? await onAppUpgrade() : {};
  } else if (method === "POST" && url === ApiEndpoint.CheckForUpdates) {
    response = await checkForUpdates("Community Links");
  } else if (method === "POST" && url === ApiEndpoint.CheckRemovedBoard) {
    const { data } = await readJSON<TaskRequest<{ postId: string; dueAt: number }>>(req);
    if (isPostId(data?.postId) && Number.isFinite(data.dueAt)) {
      await checkRemovedBoard(data.postId, true, data.dueAt);
    }
    response = {};
  } else {
    response = { error: "not found", status: 404 };
  }

  const status =
    typeof response === "object" &&
    response !== null &&
    "status" in response &&
    typeof (response as Record<string, unknown>).status === "number"
      ? ((response as Record<string, unknown>).status as number)
      : 200;

  writeJSON(status, response, rsp);
}

// ─── Storage helpers ──────────────────────────────────────────────────────────

function getBoardKey(postId: string): string {
  return `linker_${postId}`;
}

async function getBoardState(postId: string): Promise<BoardState | null> {
  let data: string | undefined;
  try {
    data = await redis.get(getBoardKey(postId));
  } catch (err) {
    if (err instanceof Error && err.message.includes("WRONGTYPE")) return null;
    throw err;
  }
  if (!data) return null;
  return JSON.parse(data) as BoardState;
}

async function saveBoardState(
  postId: string,
  boardState: BoardState,
): Promise<void> {
  await redis.set(getBoardKey(postId), JSON.stringify(boardState));
}

function getPostId(): string {
  if (!context.postId) throw new Error("no post ID");
  return context.postId;
}

// ─── Entity factories ─────────────────────────────────────────────────────────

function newId(): string {
  return crypto.randomUUID();
}

function newCell(): Cell {
  return {
    id: newId(),
    displayName: "",
    rotationEnabled: false,
    impressionCount: 0,
    variantImpressions: {},
    currentEditingIndex: 0,
    links: [newLink(newId())],
    weights: [1],
  };
}

function createBoardState(postId: string, title: string): BoardState {
  const cells: Cell[] = Array.from({ length: 16 }, () => newCell());
  const page: Page = {
    id: newId(),
    title,
    backgroundColor: "#000000",
    foregroundColor: "#FFFFFF",
    backgroundImage: "",
    columns: 4,
    cellIds: cells.map((c) => c.id),
  };
  const board: Board = {
    id: newId(),
    postId,
    pageIds: [page.id],
  };
  const pages: Record<string, Page> = { [page.id]: page };
  const cellsRecord: Record<string, Cell> = {};
  for (const cell of cells) {
    cellsRecord[cell.id] = cell;
  }
  return { board, pages, cells: cellsRecord };
}

// ─── Permission helpers ───────────────────────────────────────────────────────

async function checkEditorAccess(): Promise<{
  isEditor: boolean;
  isModerator: boolean;
}> {
  const username = context.username;
  if (!username) return { isEditor: false, isModerator: false };

  let isModerator = false;
  try {
    const mods = await reddit
      .getModerators({ subredditName: context.subredditName, username })
      .all();
    isModerator = mods.length > 0;
  } catch {
    // Mod check failed; assume not a mod
  }

  if (isModerator) return { isEditor: true, isModerator: true };

  try {
    const whitelist = (await settings.get<string>("editWhitelist")) ?? "";
    const whitelistNames = whitelist
      .split(";")
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0);
    const isWhitelisted = whitelistNames.includes(username.toLowerCase());
    return { isEditor: isWhitelisted, isModerator: false };
  } catch {
    return { isEditor: false, isModerator: false };
  }
}

// ─── Endpoint handlers ────────────────────────────────────────────────────────

async function getMemberCount(): Promise<number | null> {
  try {
    const info = await reddit.getSubredditInfoByName(context.subredditName);
    const count = info.subscribersCount;
    return typeof count === "number" && Number.isSafeInteger(count) && count >= 0 ? count : null;
  } catch {
    return null;
  }
}

async function onInit(): Promise<InitResponse> {
  const postId = getPostId();
  const [boardState, { isEditor, isModerator }] = await Promise.all([
    getBoardState(postId),
    checkEditorAccess(),
  ]);
  let needsMigration = false;
  if (!boardState) {
    const keyType = await redis.type(getBoardKey(postId));
    needsMigration = keyType === "hash";
  }
  const needsCount = isEditor || Object.values(boardState?.cells ?? {}).some((cell) =>
    cell.links.some((link) => link.template === "join" && (link.memberGoal || link.description.includes("{members}"))));
  return {
    type: "init",
    boardState,
    username: context.username ?? "user",
    subredditName: context.subredditName,
    memberCount: needsCount ? await getMemberCount() : null,
    isEditor,
    isModerator,
    needsMigration,
  };
}

async function onJoin(req: IncomingMessage): Promise<JoinResponse | { status: number; error: string }> {
  if (!context.userId) {
    console.warn("[Join] POST /api/join requires a signed-in user (401)");
    return { status: 401, error: "Sign in to join this community." };
  }
  const { cellId, linkId } = await readJSON<ClickRequest>(req);
  const board = await getBoardState(getPostId());
  const link = board?.cells[cellId]?.links?.find((variant) => variant.id === linkId);
  if (link?.template !== "join") {
    console.warn("[Join] Saved Join variant unavailable (404)", { postId: context.postId, cellId, linkId });
    return { status: 404, error: "This Join cell is no longer available." };
  }

  try {
    await reddit.subscribeToCurrentSubreddit();
  } catch (err) {
    console.error("[Join] reddit.subscribeToCurrentSubreddit failed", err instanceof Error ? err.message : err);
    return { status: 503, error: "Reddit could not complete the join request." };
  }
  return { type: "joined", memberCount: await getMemberCount() };
}

async function onSave(req: IncomingMessage): Promise<SaveResponse> {
  const { isEditor } = await checkEditorAccess();
  if (!isEditor) throw new Error("not authorized");
  const { boardState } = await readJSON<SaveRequest>(req);
  await saveBoardState(getPostId(), boardState);
  return { type: "save" };
}

async function onClick(req: IncomingMessage): Promise<ClickResponse> {
  const { cellId, linkId } = await readJSON<ClickRequest>(req);
  const postId = getPostId();
  const boardState = await getBoardState(postId);
  if (!boardState) return { type: "click" };

  const cell = boardState.cells[cellId];
  if (cell) {
    cell.variantImpressions[linkId] =
      (cell.variantImpressions[linkId] ?? 0) + 1;
    const link = cell.links.find((l) => l.id === linkId);
    if (link) link.clickCount++;
    await saveBoardState(postId, boardState);
  }
  return { type: "click" };
}

async function onImpression(
  req: IncomingMessage,
): Promise<ImpressionResponse> {
  const { cellIds } = await readJSON<ImpressionRequest>(req);
  const postId = getPostId();
  const boardState = await getBoardState(postId);
  if (!boardState) return { type: "impression" };

  for (const cellId of cellIds) {
    const cell = boardState.cells[cellId];
    if (cell) cell.impressionCount++;
  }
  await saveBoardState(postId, boardState);
  return { type: "impression" };
}

async function onAnalytics(): Promise<AnalyticsResponse> {
  const { isEditor } = await checkEditorAccess();
  if (!isEditor) throw new Error("not authorized");

  const boardState = await getBoardState(getPostId());
  if (!boardState) throw new Error("board not found");

  const { board, pages, cells } = boardState;

  let totalClicks = 0;
  let totalImpressions = 0;
  let activeABTests = 0;
  let mostClickedPageClicks = 0;
  let mostClickedPageTitle = "";
  let mostClickedCellClicks = 0;
  let mostClickedCellId = "";

  const pageAnalytics: PageAnalytics[] = [];
  const abTests: ABTestInfo[] = [];

  for (const pageId of board.pageIds) {
    const page = pages[pageId];
    if (!page) continue;
    if ((page.type ?? "grid") === "calendar") continue;

    let pageClicks = 0;
    let pageImpressions = 0;
    let activeCellCount = 0;
    const cellMetrics: {
      cellId: string;
      clicks: number;
      row: number;
      col: number;
    }[] = [];

    for (let i = 0; i < page.cellIds.length; i++) {
      const cellId = page.cellIds[i];
      if (!cellId) continue;
      const cell = cells[cellId];
      if (!cell) continue;

      const activeLinks = cell.links.filter((l) => !isLinkEmpty(l));
      if (activeLinks.length === 0) continue;
      activeCellCount++;

      const cellClicks = cell.links.reduce(
        (sum, l) => sum + (l.clickCount ?? 0),
        0,
      );
      const cellImpressions = cell.impressionCount ?? 0;
      pageClicks += cellClicks;
      pageImpressions += cellImpressions;
      totalClicks += cellClicks;
      totalImpressions += cellImpressions;

      const row = Math.floor(i / page.columns);
      const col = i % page.columns;
      cellMetrics.push({ cellId, clicks: cellClicks, row, col });

      if (cellClicks > mostClickedCellClicks) {
        mostClickedCellClicks = cellClicks;
        mostClickedCellId = cellId;
      }

      // A/B test analysis
      if (cell.rotationEnabled && activeLinks.length >= 2) {
        activeABTests++;
        const totalWeight = cell.weights.reduce((a, b) => a + b, 0);
        const variants: ABVariantInfo[] = cell.links.map((link, idx) => {
          const linkImpressions = cell.variantImpressions[link.id] ?? 0;
          const linkClicks = link.clickCount ?? 0;
          const weight = cell.weights[idx] ?? 1;
          const ctr =
            linkImpressions > 0 ? (linkClicks / linkImpressions) * 100 : 0;
          const weightRatio = totalWeight > 0 ? weight / totalWeight : 0;
          const actualShare =
            cellImpressions > 0 ? linkImpressions / cellImpressions : 0;
          return {
            linkId: link.id,
            title: link.title,
            impressions: linkImpressions,
            clicks: linkClicks,
            ctr,
            weight,
            weightRatio,
            actualShare,
            isBest: false,
          };
        });

        let bestIdx = 0;
        for (let vi = 1; vi < variants.length; vi++) {
          if ((variants[vi]?.ctr ?? 0) > (variants[bestIdx]?.ctr ?? 0))
            bestIdx = vi;
        }
        const bestVariant = variants[bestIdx];
        if (bestVariant) bestVariant.isBest = true;

        const isSignificant =
          (bestVariant?.impressions ?? 0) > 100 &&
          variants
            .filter((_, vi) => vi !== bestIdx)
            .every((o) => (bestVariant?.ctr ?? 0) > o.ctr * 1.1);

        abTests.push({ cellId, variants, isSignificant });
      }
    }

    if (pageClicks > mostClickedPageClicks) {
      mostClickedPageClicks = pageClicks;
      mostClickedPageTitle = page.title;
    }

    const numRows = Math.ceil(page.cellIds.length / page.columns);
    const heatmapRows = Array.from<number>({ length: numRows }).fill(0);
    const heatmapCols = Array.from<number>({ length: page.columns }).fill(0);
    for (const { clicks, row, col } of cellMetrics) {
      if (row < heatmapRows.length) heatmapRows[row] = (heatmapRows[row] ?? 0) + clicks;
      if (col < heatmapCols.length) heatmapCols[col] = (heatmapCols[col] ?? 0) + clicks;
    }

    const topCells = [...cellMetrics]
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, 3)
      .map(({ cellId, clicks }) => ({ cellId, clicks }));

    pageAnalytics.push({
      pageId,
      title: page.title,
      totalClicks: pageClicks,
      totalImpressions: pageImpressions,
      ctr:
        pageImpressions > 0 ? (pageClicks / pageImpressions) * 100 : 0,
      activeCellCount,
      topCells,
      heatmapRows,
      heatmapCols,
    });
  }

  return {
    type: "analytics",
    data: {
      totalClicks,
      totalImpressions,
      ctr:
        totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0,
      mostClickedPageTitle,
      mostClickedCellId,
      activeABTests,
      pages: pageAnalytics,
    },
    abTests,
  };
}

async function onGetSettings(): Promise<SettingsResponse> {
  const { isEditor } = await checkEditorAccess();
  if (!isEditor) throw new Error("not authorized");
  const editWhitelist = (await settings.get<string>("editWhitelist")) ?? "";
  return { type: "settings", editWhitelist };
}

async function onUpdateSettings(
  req: IncomingMessage,
): Promise<SettingsResponse> {
  const { isModerator } = await checkEditorAccess();
  if (!isModerator) throw new Error("not authorized");
  const { editWhitelist } = await readJSON<SettingsUpdateRequest>(req);
  // Settings are managed by Devvit's settings system; whitelist is stored in Redis
  // as a fallback since settings.set is not available in @devvit/settings
  const postId = getPostId();
  await redis.set(`whitelist_${postId}`, editWhitelist);
  return { type: "settings", editWhitelist };
}

async function onUploadImage(
  req: IncomingMessage,
): Promise<UploadImageResponse> {
  const { isEditor } = await checkEditorAccess();
  if (!isEditor) throw new Error("not authorized");
  const body = await readJSON<UploadImageRequest>(req);
  const type = body.type === "gif" ? "gif" : "image";
  try {
    const { mediaUrl } = await media.upload({ url: body.dataUrl, type });
    return { mediaUrl };
  } catch (err) {
    // A compressed JPEG is small enough to store inline; a raw GIF is not
    if (type === "gif") throw err;
    return { mediaUrl: body.dataUrl };
  }
}

async function onDeleteBoard(): Promise<DeleteResponse> {
  const { isModerator } = await checkEditorAccess();
  if (!isModerator) throw new Error("not authorized");
  const postId = getPostId();
  await redis.del(getBoardKey(postId), removalDeadlinesKey(postId));
  try {
    await reddit.remove(context.postId!, false);
  } catch {
    // Post removal failed; data already deleted
  }
  return { type: "delete" };
}

async function legacyIds(key: string, field: "pageIds" | "cellIds"): Promise<string[]> {
  return ((await redis.hGet(key, field)) ?? "").split(",").filter(Boolean);
}

async function onMigrate(): Promise<MigrateResponse> {
  const { isEditor } = await checkEditorAccess();
  if (!isEditor) throw new Error("not authorized");
  const postId = getPostId();
  const linkerKey = getBoardKey(postId);

  const boardId = (await redis.hGet(linkerKey, "id")) ?? newId();
  const pageIds = await legacyIds(linkerKey, "pageIds");

  const pages: Record<string, Page> = {};
  const cells: Record<string, Cell> = {};
  const allCellKeys: string[] = [];

  for (const pageId of pageIds) {
    const pageKey = `page_${postId}_${pageId}`;
    const cellIds = await legacyIds(pageKey, "cellIds");

    pages[pageId] = {
      id: pageId,
      title: (await redis.hGet(pageKey, "title")) ?? "",
      backgroundColor: (await redis.hGet(pageKey, "backgroundColor")) ?? "#000000",
      foregroundColor: (await redis.hGet(pageKey, "foregroundColor")) ?? "#FFFFFF",
      backgroundImage: (await redis.hGet(pageKey, "backgroundImage")) ?? "",
      columns: parseInt((await redis.hGet(pageKey, "columns")) ?? "4", 10),
      cellIds,
    };

    for (const cellId of cellIds) {
      const cellKey = `cell_${postId}_${cellId}`;
      allCellKeys.push(cellKey);
      cells[cellId] = {
        id: cellId,
        displayName: (await redis.hGet(cellKey, "displayName")) ?? "",
        rotationEnabled: (await redis.hGet(cellKey, "rotationEnabled")) === "true",
        impressionCount: parseInt((await redis.hGet(cellKey, "impressionCount")) ?? "0", 10),
        currentEditingIndex: parseInt((await redis.hGet(cellKey, "currentEditingIndex")) ?? "0", 10),
        links: JSON.parse((await redis.hGet(cellKey, "links")) ?? "[]"),
        weights: JSON.parse((await redis.hGet(cellKey, "weights")) ?? "[]"),
        variantImpressions: JSON.parse((await redis.hGet(cellKey, "variantImpressions")) ?? "{}"),
      };
    }
  }

  const board: Board = { id: boardId, postId, pageIds };
  const boardState: BoardState = { board, pages, cells };

  const pageKeys = pageIds.map((pid) => `page_${postId}_${pid}`);
  await redis.del(linkerKey, ...pageKeys, ...allCellKeys);
  await saveBoardState(postId, boardState);

  return { type: "migrate", boardState };
}

// ─── Mod-removal cleanup ────────────────────────────────────────────────────

type BoardModAction = {
  action?: string;
  actionedAt?: string;
  targetPost?: { id?: string };
};
type ModActionPayload = BoardModAction & { modAction?: BoardModAction };

// Mod-removal actions we mirror by permanently deleting our own post.
const REMOVAL_ACTIONS = new Set(["removelink", "spamlink"]);
const REMOVAL_GRACE_MS = 24 * 60 * 60 * 1000;

function isPostId(id: string | undefined): id is `t3_${string}` {
  return id?.startsWith("t3_") === true;
}

function removalDeadlinesKey(postId: string): string {
  return `removalDeadlines_${postId}`;
}

async function deleteLinkerPost(post: Post, boardType: string): Promise<void> {
  if (post.removedByCategory !== "deleted") await post.delete();
  const boardKey = getBoardKey(post.id);
  const keys = [boardKey, `whitelist_${post.id}`, removalDeadlinesKey(post.id)];
  if (boardType === "hash") {
    for (const pageId of await legacyIds(boardKey, "pageIds")) {
      const pageKey = `page_${post.id}_${pageId}`;
      const cellIds = await legacyIds(pageKey, "cellIds");
      keys.push(pageKey, ...cellIds.map((id) => `cell_${post.id}_${id}`));
    }
  }
  await redis.del(...keys);
}

async function scheduleRemovalCheck(postId: string, dueAt: number): Promise<void> {
  // Each removal keeps its own deadline so out-of-order triggers and upgrade
  // backfills cannot overwrite a newer grace period with an older one.
  await redis.zAdd(removalDeadlinesKey(postId), { member: String(dueAt), score: dueAt });
  await scheduler.runJob({
    name: "checkRemovedBoard",
    data: { postId, dueAt },
    runAt: new Date(dueAt),
  });
}

async function checkRemovedBoard(
  postId: `t3_${string}`,
  useGracePeriod: boolean,
  scheduledFor?: number,
): Promise<void> {
  const boardType = await redis.type(getBoardKey(postId));
  if (boardType !== "string" && !(useGracePeriod && boardType === "hash")) return;
  const deadlinesKey = removalDeadlinesKey(postId);
  const [latest] = await redis.zRange(deadlinesKey, -1, -1);
  const now = Date.now();
  if (scheduledFor !== undefined && latest?.score !== scheduledFor) return;
  if (latest && latest.score > now) {
    if (scheduledFor !== undefined) await scheduleRemovalCheck(postId, latest.score);
    return;
  }

  const post = await reddit.getPostById(postId);
  const removed = post.removed || post.spam || post.removedByCategory === "moderator";
  if (post.removedByCategory !== "deleted" && (post.approved || !removed)) {
    await redis.zRemRangeByScore(deadlinesKey, 0, now);
    return;
  }

  // Reddit may already know about a newer removal whose trigger is still in flight.
  const dueAt = post.bannedAtUtc * 1000 + REMOVAL_GRACE_MS;
  if (useGracePeriod && dueAt > now) {
    await scheduleRemovalCheck(postId, dueAt);
    return;
  }
  await deleteLinkerPost(post, boardType);
}

async function handleDelayedRemoval(postId: `t3_${string}`, removedAt: number): Promise<void> {
  const dueAt = removedAt + REMOVAL_GRACE_MS;
  if (dueAt > Date.now()) {
    await scheduleRemovalCheck(postId, dueAt);
  } else {
    await checkRemovedBoard(postId, true);
  }
}

async function onModAction(
  req: IncomingMessage,
): Promise<{ status: number }> {
  const body = await readJSON<ModActionPayload>(req);
  // Payload may arrive flattened or wrapped under `modAction`.
  const event = body.modAction ?? body;
  const action = event.action;
  const postId = event.targetPost?.id;

  // This trigger fires for every mod action in the subreddit, so filter hard.
  if (!action || !REMOVAL_ACTIONS.has(action) || !isPostId(postId)) {
    return { status: 200 };
  }

  // Only act on our own Linker posts (those with a board in Redis).
  const boardType = await redis.type(getBoardKey(postId));
  if (boardType !== "string" && boardType !== "hash") return { status: 200 };

  if (await settings.get<boolean>("delayBoardDeletion")) {
    const removedAt = Date.parse(event.actionedAt ?? "");
    await handleDelayedRemoval(postId, Number.isFinite(removedAt) ? removedAt : Date.now());
  } else if (boardType === "string") {
    await deleteLinkerPost(await reddit.getPostById(postId), boardType);
  }
  return { status: 200 };
}

// Backfill sweep run on app upgrade: the live trigger only catches removals
// going forward, so this catches posts moderators removed beforehand. Redis has
// no global key scan, so we discover past removals via the subreddit mod log.
async function onAppUpgrade(): Promise<{ status: number }> {
  const subredditName = context.subredditName;
  if (!subredditName) return { status: 200 };

  const removals = new Map<`t3_${string}`, number>();
  for (const type of ["removelink", "spamlink"] as const) {
    try {
      const actions = await reddit
        .getModerationLog({ subredditName, type, limit: 1000 })
        .all();
      for (const a of actions) {
        const id = a.target?.id;
        if (isPostId(id)) {
          removals.set(id, Math.max(removals.get(id) ?? 0, a.createdAt.getTime()));
        }
      }
    } catch (err) {
      console.error(`onAppUpgrade: mod log fetch failed (${type});`, err);
    }
  }

  const delayed = await settings.get<boolean>("delayBoardDeletion");
  for (const [postId, removedAt] of removals) {
    try {
      if (delayed) {
        const boardType = await redis.type(getBoardKey(postId));
        if (boardType === "string" || boardType === "hash") {
          await handleDelayedRemoval(postId, removedAt);
        }
      } else {
        await checkRemovedBoard(postId, false);
      }
    } catch (err) {
      console.error(`onAppUpgrade: could not process removal for ${postId}`, err);
    }
  }

  return { status: 200 };
}

function onMenuNewPost(): UiResponse {
  return {
    showForm: {
      name: "createDashboard",
      form: {
        title: "Create Community Dashboard",
        acceptLabel: "Create",
        fields: [
          {
            type: "string",
            name: "title",
            label: "Post title",
            helpText: "Used as the post title and the first page title.",
            required: true,
            defaultValue: "Community Links",
          },
        ],
      },
    },
  };
}

async function onFormCreateDashboard(req: IncomingMessage): Promise<UiResponse> {
  const body = await readJSON<{
    title?: string;
    values?: { title?: string };
    results?: Record<string, { stringValue?: string }>;
  }>(req);
  const raw = (
    body.title ??
    body.values?.title ??
    body.results?.title?.stringValue ??
    ""
  ).trim();
  const title = raw.length > 0 ? raw : "Community Links";

  const post = await reddit.submitCustomPost({ title });
  const boardState = createBoardState(post.id, title);
  await saveBoardState(post.id, boardState);
  return {
    showToast: { text: "Community Links board created!", appearance: "success" },
    navigateTo: post.url,
  };
}

// ─── HTTP helpers ─────────────────────────────────────────────────────────────

function writeJSON<T extends PartialJsonValue>(
  status: number,
  json: Readonly<T>,
  rsp: ServerResponse,
): void {
  const body = JSON.stringify(json);
  const len = Buffer.byteLength(body);
  rsp.writeHead(status, {
    "Content-Length": len,
    "Content-Type": "application/json",
  });
  rsp.end(body);
}

async function readJSON<T>(req: IncomingMessage): Promise<T> {
  const chunks: Uint8Array[] = [];
  req.on("data", (chunk: Uint8Array) => chunks.push(chunk));
  await once(req, "end");
  return JSON.parse(`${Buffer.concat(chunks)}`) as T;
}
