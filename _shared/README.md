# Shared Devvit Toolkit

Canonical implementations of the development rules for the apps in this
folder. Apps do **not** import from here — they hold a copy under
`src/server/toolkit/` (Devvit Web apps with a `src/server` dir) or
`src/toolkit/` (Hono apps). Never edit the copies; edit `_shared/toolkit/`
and run:

```
node _shared/sync-toolkit.mjs sync --all    # re-copy into every adopted app
node _shared/sync-toolkit.mjs check --all   # drift check (exit 1 on drift)
node _shared/sync-toolkit.mjs sync <App>    # first-time adoption
node _shared/sync-toolkit.mjs sync <App> updateNotifier.ts  # one module
```

Partial adoption is fine — an app copies only the modules it needs and may
delete the rest; `check` only compares files present in the app.

## Update notifications

Edit [the shared notifier](toolkit/updateNotifier.ts) here. Use `node _shared/sync-toolkit.mjs sync --all updateNotifier.ts` to copy only this module. Each app registers the `checkForUpdates` scheduler task, calls `ensureUpdateSchedule()` from both install and upgrade, and calls `checkForUpdates(displayName)` from the internal scheduler endpoint. The subreddit setting is `updateNotifications`.

Whenever an app changes, update its pending notes in [release_note.json](../release_note.json). See the [release workflow](../README.md#release-notes-and-update-modmail) for the shared wiki and approval steps.

## The rules → modules

| Rule | Module |
|---|---|
| 1. If a moderator removes an app-created post/comment, the app cleans up its own state too | `removalSync.ts` (+ `contentTracker.ts` to know what the app created) |
| 2. Never create a post at installation — only from a mod/menu action | convention (no `submitPost`/`submitCustomPost` in `onAppInstall`); helpers in `postCreation.ts` |
| 3. Post creation must ask the user for a title | `postCreation.ts` (`buildTitlePromptForm`, `extractTitle`) |
| 4. Mod tools must verify the moderator's actual permissions | `modPermissions.ts` |

## Permission mapping (Rule 4)

Devvit's `ModeratorPermission` enum has **no `'users'` value**. The mapping:

| Action | Required permission |
|---|---|
| Ban / unban / approve **users** | `access` |
| Remove / approve / spam **content** | `posts` |
| Set user or post flair | `flair` |
| Edit wiki pages | `wiki` |
| Change app/subreddit config | `config` |

`forUserType: "moderator"` on a menu item only checks that the actor is *a*
moderator — every destructive handler must additionally call
`checkModPermission([...])` and return `permissionDeniedResponse(check)` when
denied.

## Adoption cheat-sheet

All modules import only from `@devvit/web/server` and have no imports between
each other, so identical bytes compile in both app families.

**Rule 4 (both families identical):**

```ts
import { checkModPermission, permissionDeniedResponse } from "../toolkit/modPermissions.js"; // Hono: .js, raw-node: .ts

const check = await checkModPermission(["access"]);
if (!check.allowed) return c.json(permissionDeniedResponse(check), 200);
```

**Rule 1 — track what you create:**

```ts
import { trackPost, trackComment } from "./toolkit/contentTracker.ts";
const post = await reddit.submitCustomPost({ title });
await trackPost(post.id);
```

When the app comments under someone else's post, pass the parent post id so
the post→comment association is recorded (hashes `app:content:commentsByPost`
and `app:content:commentParent`; `untrack`/`pruneOlderThan` clean them up):

```ts
const comment = await reddit.submitComment({ id: postId, text });
await trackComment(comment.id, postId);
```

**Rule 1 — mirror removals.** devvit.json:

```json
"triggers": {
  "onModAction": "/internal/triggers/on-mod-action",
  "onCommentDelete": "/internal/triggers/on-comment-delete",
  "onPostDelete": "/internal/triggers/on-post-delete"
}
```

Handler (Hono family):

```ts
const sync = createRemovalSync({
  isAppContent: (e) => isTracked(e.targetId),
  cleanup: (e) => untrack(e.targetId),
  commentsUnderPost: (postId) => commentsUnderPost(postId), // optional, see below
});
triggers.post("/on-mod-action", async (c) => c.json(await sync.handleModAction(await c.req.json()), 200));
triggers.post("/on-post-delete", async (c) => c.json(await sync.handlePostDelete(await c.req.json()), 200));
```

**Orphaned comments under author-deleted posts.** With the optional
`commentsUnderPost` config (wire it to `contentTracker.commentsUnderPost`),
`handlePostDelete` also self-deletes the app's comments sitting under a
*third-party* post whose author deleted it — `comment.delete()` on the app's
own comment needs no mod permission. Only author deletion triggers this:
`onPostDelete` never fires for mod removals, and a mod removal is reversible
(the post can be re-approved), so the comment must survive it. Requires
`trackComment(commentId, parentPostId)` at creation time; comments tracked
before adoption have no mapping, and author deletions don't appear in the mod
log, so no backfill is possible.

Raw-node family: add a url-dispatch case that reads the JSON body, calls the
same handler, and writes the result with status 200. Apps with their own
per-content redis state (Linker/Shop/Calendar pattern) can use a state-key
existence check as `isAppContent` instead of the contentTracker.

`createRemovalSync` filters hard — `onModAction` fires for *every* mod action
in the subreddit: action allowlist, `isAppContent` gate, and it skips the
app's own mod actions (`getAppUser()` comparison) so enforcement apps don't
react to themselves. `handleAppUpgradeBackfill` can be wired to `onAppUpgrade`
to sweep the mod log for removals that happened while the old version had no
trigger.

## Reference implementations

- **Linker** `src/server/server.ts` — removal sync + on-upgrade backfill (raw-node family).
- **RedditRatio** `src/routes/triggers.ts` — mod-action handling with app-own-action guard (Hono family).
- **contributorstracker** `src/server/tracking/service.ts` — removal sync integrated with a larger domain.
