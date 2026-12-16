# PostYourGBGame
## One Post = One Game

Play homebrew Game Boy and Game Boy Color games right inside your Reddit Community.

Let your Redditors post a `.gb` / `.gbc` ROM **they made**, and the app turns it into a post your users can play! 

Play on the web or in the Reddit apps. Communities can also host patched games that require each player to supply the matching original ROM.

## Posting a ROM

1. Use the subreddit menu **Post a homebrew ROM**. A form asks for the post title and an optional short description, then creates the post in your name.
2. Open the post and tap **Upload ROM**. After the content warning, pick the `.gb`/`.gbc` file and choose the color mode. You can add a project website to share licensing details and other information about the game.
   You can preview a **post cover** before publishing. Choose a PNG, JPEG or WebP image up to 10 MB, or a GIF or MP4 up to 3 MB. GIFs keep their animation and MP4s loop without sound. If you skip the cover, ordinary games use an automatic screenshot when available and patched games use the GB placeholder.
   If **Require original ROM to play** is enabled, select the unmodified original ROM and a `.bps` patch. Describe the required game, region and revision in the post so players can select the right file. Confirm you have permission to upload the files and share the resulting game.
3. Once uploaded, the post is playable and **the ROM can't be changed**. 
To post a new version, delete the post and create a new one; deleting the post deletes its ROM.

Each member can have one post waiting for its ROM at a time. A post still without a ROM one hour after it was created is removed automatically.

## For moderators

1. Choose who can upload under **Settings**. The default is **moderators only**.
  * *Allowed uploaders*: comma-separated usernames, in addition to mods.
  * *Allow everyone to upload*: any member who can post (this ignores the list).
  * **Require original ROM to play** is off by default. Enable it to require an original ROM and BPS patch on every new upload. Each post keeps the playback rule in effect when its files were uploaded. The app applies the patch once and stores the resulting game. The commercial-ROM setting applies to the playable result. Moderator title and hash blocklists apply to both the original and patched game.

2. The **homebrew-roms** wiki page lists playable games newest first, with each game's title linked to its post, author, system, file size and posting date. You can change the page name in settings.

The app rewrites it whenever a ROM is posted or removed, and once a day. Manual edits are overwritten. Only moderators can edit it. The subreddit wiki must be enabled.

3. Moderate ROM posts like any other post. Removing or deleting a ROM post also deletes the ROM data and its saves, and drops it from the wiki page.

4. **ROM blocklist** (subreddit menu) edits the blocked header titles and ROM hashes, and shows how much of the 500 MB storage is used. Covers count toward that limit. A 3 MB animation takes about 4 MB of storage after encoding.

5. **Upload checks**

Every upload goes through a content warning and an author attestation. The server checks the files before publishing the game.

* **Structure**: `.gb`/`.gbc` extension; size between 32 KB and the limit, in 16 KB banks; Nintendo logo bytes present; correct header checksum; ROM-size byte matching the file; a known cartridge type that the player supports. Boot ROM / BIOS images are rejected.
* **Commercial-release heuristics**: commercial publisher licensee codes and a
  built-in list of commercial header titles. Moderators
  can turn both off for homebrew that trips them; matches are then accepted
  and reviewing those uploads is up to the community.
* **Moderator blocklists**: header titles and SHA-256 hashes added by the
  moderators, always enforced.
* **Duplicates**: a ROM that is already posted in the subreddit is refused,
  with a link to the existing post.

## Player

* If autoplay is blocked or you prefer reduced motion, choose **Play preview** on the cover to start the animation. **Retry preview** reloads a cover that failed to load.
* Choose **Play** to open the game. If the author provided a source or project link, **Website** opens it.
* On posts marked **Original ROM required**, select the matching unmodified file each time you open the player. The file picker shows the original ROM filename supplied by the author. The server checks the file contents, so renaming a matching ROM is fine. A different region, revision or already-patched file can fail the check.
* Controls: keyboard (remappable), on-screen D-pad / A / B / Start / Select on touch devices, and gamepads.
* Pause, mute, 2× speed, four DMG palettes, save states (stored on your device), and battery saves (stored per user, kept 180 days).
* No online features: no multiplayer, link cable, leaderboards or shared saves.

## Privacy

* For protected posts the app retains the patched game and private verification hashes. Large author uploads use temporary transfer parts that expire after five minutes and are cleared when publication completes. Player ROM bytes are checked in memory and discarded.
* Post is posted under username, it can be managed by the user himself.
* No share features is implemented, only default Reddit ones are available.
* All data stays in the app's Reddit-hosted storage for the installing subreddit. There are no third-party services, no tracking and no analytics.
* GIF and MP4 covers are shared as uploaded, including any embedded metadata and audio tracks. Remove private information and unwanted audio before uploading.
* When a ROM post is deleted or removed, its ROM, cover and saves are deleted and it leaves the wiki page. A daily job deletes the ROMs and saves of accounts that no longer exist. Uninstalling the app drops all of its data.
* Save states and key bindings are kept only in your browser's local storage.
* Emulator core: [binjgb](https://github.com/binji/binjgb) (MIT), vendored unmodified in [`public/core/`](public/core/). See [`CORE_VERSION.md`](public/core/CORE_VERSION.md). No boot ROM is bundled.

## App update notifications

The app checks for new releases daily. When an update is available, your mod team receives one modmail per announced version with release notes and a link to install it. To opt out, turn off **Notify moderators when updates are available** in this app's subreddit settings.

## You may also like

Other Reddit apps by the same author:

* [🥁 Rebbeat — A drum machine that lives right inside your subreddit.](https://developers.reddit.com/apps/rebbeat-app)
* [MIDI Mini Music — A playful musical instrument for your subreddit](https://developers.reddit.com/apps/midi-mini-music)

### Mod tools
* [FlairAndApprove — One-click user verification: flair, approve and welcome users](https://developers.reddit.com/apps/flairandapprove)
* [Ban Extended — Ban a user and remove all of their content](https://developers.reddit.com/apps/ban-extended)
* [El Commentator — Quick comment templates for moderators](https://developers.reddit.com/apps/el-commentator)
* [Contributors Tracker — Track your best contributors](https://developers.reddit.com/apps/contributorstracker)
* [Ratio Bot — Motivate users to contribute with post ratios](https://developers.reddit.com/apps/ratio-bobo)

### Community helpers
* [Community Links — Interactive link boards for your community](https://developers.reddit.com/apps/communitylinks-2)
* [Aye Aye Calendar — Display the upcoming events of your community](https://developers.reddit.com/apps/ayeayecalendar)
* [Shoppit — Interactive shopping posts with clickable product pins](https://developers.reddit.com/apps/shoppit-app)
