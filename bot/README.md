# Algo Traderz roster bot

A Discord slash-command bot that owns the weekly challenge roster — **who's competing and their TopstepX share link** — keyed by Discord user id. It runs as a single **Cloudflare Worker** (free tier, no server, no card) and stores the roster in **Cloudflare KV**.

Discord identifies each competitor. The public board works signed out. Optional Hangar sign-in lets a competitor customize their own AlgoShips from the website.

```
Discord  →  Cloudflare Worker (this)  →  KV roster
                                            │
                    GitHub Pages site reads GET /roster and renders
```

## Algo Galactic reports

Run `/orbit` with no options to post the fleet report in the channel. Each new report stays in the conversation. Anyone who can interact with it can change its view for everyone. Earlier private reports remain private.

| Command | Report |
| --- | --- |
| `/orbit` | Weekly fleet. Switch to the session, sort by dollar P&L, expand the list or select a pilot. |
| `/orbit pilot:Boba` | A single ship’s weekly rank, P&L, trades, fuel and daily results. Autocomplete matches pilot, ship or numbered slot. |
| `/orbit pilot:Toko duel:Mochi` | Compare two entries. Change either ship or the scoring metric in the same reply. With only `duel`, the other side defaults to the highest available entry. |

The Worker reads the eligible roster and public scores, reuses the board’s ranking and fuel calculations, and caches reports at the edge for up to 60 seconds. The timestamp is the collection time. Missing sources are flagged. If live collection fails or more than nine Topstep accounts would exceed the request budget, the Worker uses a labeled published snapshot for the same week and session. No matching snapshot means a retry prompt.

The Worker uses its Cloudflare Browser Run binding to render a 1,200 px wide PNG. Each edit replaces the prior attachment in the same channel message. Identical renders are cached for two minutes. The browser disconnects between clicks and expires after 25 seconds of inactivity. If rendering is unavailable, rate limited or Discord rejects the upload, the bot retains its interactive text report. Check [Browser Run limits](https://developers.cloudflare.com/browser-run/limits/) before rollout.

The artwork in `assets/orbit` shows the signature models rendered from Algo Galactic. Other designs use the fleet banner. Earth lights courtesy NASA Earth Observatory, Black Marble 2016, Joshua Stevens, Suomi NPP VIIRS data from Miguel Román, NASA GSFC.

Deploy from `bot/` with the assets directory. With the registration environment below, `npm run register -- --orbit-only` upserts that single command. Run `node --test test/*.test.js` for local coverage.

## Roster commands

| Command | What it does |
| --- | --- |
| `/join [link]` | Enter up to 3 accounts, one public TopstepX Stats link at a time. Omit the link for private instructions. |
| `/link <share link> [replace]` | Swap an account; `replace` names which one if you have several |
| `/ship [slot] [hull] [primary] [accent] [underbelly] [canopy] [lights] [engine]` | View or change your AlgoShip. Select a slot if you have multiple accounts. |
| `/mylink` | Show the accounts on file for you |
| `/leave [link]` | Drop out, or drop just the account you link |
| `/leaderboard` | Link to the live board |
| `/remove <user>` | **Organizer only** — prune someone |
| `/announce` | **Organizer only** — post the current leader or repost the final champion in the announcements channel. |

Roster management replies remain **ephemeral**. Only the person running the command sees them.

## AlgoShip designs

After joining, select **Edit AlgoShip** and choose **Sign in with Discord**. Choose an account and click **Save design**, or use `/ship` directly in Discord. Both paths store the design on the same account in Cloudflare KV. Anyone can view AlgoShips, stats and 3D previews on the public board. Signing in lets players edit their own entries.

Set `HANGAR_OWNER_ID` to one verified Discord user ID to grant fleet-wide access in the Hangar. The Worker checks this ID separately from `ADMIN_IDS` on every targeted save. The fleet owner can also customize the fixed AlgoShips in `participants.json` through the Hangar. Their designs live in `fleet:seed-designs` in KV. Redeploy the Worker when changing the fixed roster. The `/ship` command always addresses the caller’s own slots.

In the Discord Developer Portal, register the exact `SITE_URL` including its trailing slash under OAuth2 → Redirects. Set `DISCORD_APP_ID` in `wrangler.toml` to that application’s public ID. The site uses the authorization code flow with S256 PKCE and the `identify` scope. The Worker exchanges the code and discards the Discord tokens after reading the user ID. The page keeps a one-hour Hangar session in memory. KV stores its digest, owner and expiration under `hangar:`. Sign out drops the session. Each save rechecks the owner’s current slot and share link and accepts only the seven design fields.

Use `primary` for the hull paint, `underbelly` for the lower hull and armor (Midnight Steel by default), and `canopy` for the cockpit glass tint (Ocean by default). Set `lights` for the thin lines and halo, and `engine` for the thrusters. Existing AlgoShips start with running lights that match their engine color. The design stays with the entry on rollover and follows its slot on a link swap. The account’s competition record stays with its original link and owner. Changing the design leaves eligibility and entry timestamps alone. Re-register the commands when deploying the Worker. The website reads `/roster?fleet=1` for designs and records. Plain `/roster` still returns an array.

## Registration windows

| When | State | What works |
| --- | --- | --- |
| Fri close → **Sun ~1pm PT** | 🧊 **Frozen** | Nothing changes. `/join`, `/link` and `/leave` all refuse. |
| Sun ~1pm → **3pm PT** (the rollover) | 🧹 **Open** | Entries carried over, idle accounts dropped. Join, add, swap and drop accounts freely. |
| Sun 3pm → Mon 2pm PT | 🏁 **Live** | Enter accounts even if they already traded. All P&L since Sunday’s open counts. |
| Mon 2pm PT → Fri close | 🏁 **Live** | Enter only accounts with zero trades this week, starting with the Monday maintenance break. |

**Entries carry over.** An entry stays on the board week to week. At the Sunday 1pm PT rollover every account that didn't trade in the week just finished drops off, and the bot treats it as gone from that instant: `/roster` stops serving it and the commands don't see it. Which accounts traded is recorded after Friday's close from the first clean post-close `data/leaderboard.json` (`active:<weekStart>` in KV); a scrape with any unread account is skipped, and if none lands all weekend nothing is pruned. A cron then prunes the keys and posts the weekly joining instructions. The prune is housekeeping, not the gate.

The Monday cutoff (5 PM ET) applies to first entries, additional entries and every replacement, including carried-over slots. During the live week the bot verifies public sharing on incoming accounts. From Monday close it also requires an empty weekly trade list and checks daily and current session activity. If verification fails, try again later.

Once a listed account trades, it cannot be swapped (`/link`) or dropped individually (`/leave` with its link). Dropping out entirely with `/leave` is allowed during the live week. Rejoining restores the same roster. The optional `LOCK_JOIN = "true"` override closes first joins during the live week. Leave it off for the standard rules.

**The weekend is frozen.** Freezing pins the finished week: the champion announced on Friday still matches the standings on Sunday, because no join, swap or leave can move them in between.

---

## One-time setup

Prereqs: a [Cloudflare account](https://dash.cloudflare.com/sign-up) and a Discord account. From this `bot/` directory:

```bash
npm install
```

### 1. Create the Discord application

1. Go to <https://discord.com/developers/applications> → **New Application**, name it (e.g. *Algo Traderz Bot*).
2. **General Information** → copy the **Application ID** and the **Public Key**.
3. **Bot** (left sidebar) → **Reset Token** → copy the **Bot Token** (you'll only use it in steps 3 & 5; it never goes into the Worker).

### 2. Create the KV namespace and fill `wrangler.toml`

```bash
npx wrangler login
npx wrangler kv namespace create ROSTER
```

Copy the printed `id` into `wrangler.toml`, then fill in the vars:

- `kv_namespaces[0].id` → the KV namespace id
- `DISCORD_PUBLIC_KEY` → your app's Public Key (step 1)
- `ADMIN_IDS` → your Discord user id (turn on Discord **Developer Mode** → right-click yourself → **Copy User ID**). Comma-separate for multiple organizers.
- `SITE_URL` → already set to the GitHub Pages board.

### 3. Deploy the Worker

```bash
npm run deploy
```

Copy the deployed URL it prints, e.g. `https://algotraderz-bot.<your-subdomain>.workers.dev`.

### 4. Point Discord at the Worker

Back in the Developer Portal → **General Information** → **Interactions Endpoint URL** → paste the Worker URL (the **root**, not `/roster`) → **Save**. Discord sends a signed PING; the Worker answers it, and the save succeeds. (If it fails, re-check `DISCORD_PUBLIC_KEY`.)

### 5. Register the slash commands

Run this again after deploying changes to `src/register.js`. Discord keeps its own copy of the command definitions. The optional `link` field for `/join` requires this update.

```bash
DISCORD_APP_ID=<app id> \
DISCORD_BOT_TOKEN=<bot token> \
DISCORD_GUILD_ID=<server id> \
npm run register
```

`DISCORD_GUILD_ID` (right-click the server → **Copy Server ID**) registers the commands to that one server so they appear **instantly**. Omit it to register globally (can take ~1h).

### 6. Add the bot to the server  ← the only thing you need from the server owner

Open this URL (fill in your Application ID) and authorize into the challenge server. **This requires "Manage Server" on the target server**, so either you have it, or the server owner (Scalpface) clicks it once:

```
https://discord.com/api/oauth2/authorize?client_id=<APP_ID>&scope=bot%20applications.commands&permissions=0
```

Slash commands use Discord interaction replies. The separate announcement permissions are described below.

### 7. Wire the site to the roster

In [`../src/roster.mjs`](../src/roster.mjs) set:

```js
export const ROSTER_ENDPOINT = "https://algotraderz-bot.<your-subdomain>.workers.dev/roster";
```

Commit + push. GitHub Pages redeploys, and both the live board and the 15-minute scrape now merge in everyone who ran `/join`. Done.

### 8. (Optional) Weekly champion announcement

Have the bot post the winner into a channel after Friday's close:

1. Right-click the target channel → **Copy Channel ID** → set `ANNOUNCE_CHANNEL_ID` in `wrangler.toml`.
2. Give the bot **View Channel**, **Send Messages**, **Attach Files** and **Embed Links** in that channel.
3. Store the bot token as a secret (used only for this POST):
   ```bash
   npx wrangler secret put DISCORD_BOT_TOKEN
   ```
4. `npm run deploy`.

A cron checks every 10 minutes after Friday's CME close. It waits for a clean post-close `data/leaderboard.json` for the current week and checks a per-week KV marker before posting. The organizer’s `/announce` posts a new message. A midweek preview leaves the Friday marker alone. A successful final post sets it. Leave `ANNOUNCE_CHANNEL_ID` and `ANNOUNCE_WEBHOOK_URL` unset to keep announcements off.

The Algo Galactic Spotlight uses the same Browser Run binding and public ship art as `/orbit`. It renders the winning ship, return, P&L, profitable sessions and trades, followed by the other eligible podium entries. Ships without a portrait get a medal. The caption uses the official podium and can describe lead changes from session closes. Board and ship buttons point to the live site. If rendering fails or Discord rejects the file, the bot can send the results as a text embed.

The same channel gets the Sunday joining instructions — the rollover happens whether or not a channel is configured, so a blank `ANNOUNCE_CHANNEL_ID` only costs the heads-up. `curl https://<worker>/health/discord` checks the stored bot token and channel access without posting.

### 9. The Sunday rollover

Nothing to configure — it rides the same cron as the champion post (`*/10 * * * *`). What drops idle accounts is the **clock plus the recorded activity**, not the cron: from the Sunday 1pm PT rollover on, every read and command hides an account that isn't in the finished week's `active:` record and wasn't entered since the rollover. The cron's job is the cleanup — prune those accounts and last week's `/leave` tombstones, then post the notice — on the first fire after the rollover that gets through, tracked by `cleared:<weekStart>` (holds how many accounts it pruned) and `noticed:<weekStart>` (the post). The prune is idempotent, so it can run late, run twice, or fail halfway and be retried. At steady state a fire costs two KV reads.

The board used to clear every Sunday, and before that a single wipe had to land inside the two-hour pre-open window. On 2026-08-16 it didn't: the roster carried into the live week, the swap lock froze it there, and a trader who'd reset their account over the weekend was stuck on a dead entry. Carry-over avoids that two ways: nothing waits on a cron fire, and an account with no trades yet can always be swapped or dropped.

Don't try to narrow that cron to Sundays: Cloudflare's day-of-week field is `1-7` or `SUN-SAT`, so `*/10 * * * 0` returns a **400 and the entire schedules update fails** — which deploys new code with no triggers behind it, the worst of both.

**Deploying mid-week** is safe: entries and accounts are unchanged, and pruning only ever applies at a rollover from a recorded week.

**There is no manual `/reset`.** Nothing needs one: idle accounts drop off at the rollover and the prune retries on its own. Use `/remove` to prune individuals — it also clears their `/leave` tombstone.

**Logs.** `[observability] enabled = true` in `wrangler.toml` turns on Workers Logs; every cron fire logs what it did (phase, entries swept, notice/champion posted or why not). Read them in the dashboard under the Worker → Logs when a Sunday looks wrong.

---

## The single ask of Scalpface (server owner)

> **Add the bot to the Discord server.** I'll send you a one-click authorize link (step 6) — it needs "Manage Server," which you have. That's it. Optionally, tell me your **Discord user ID** if you want organizer rights to `/remove` people, and the **Server ID** for instant command setup.

Nothing else: no Google/Firebase access, no hosting, no billing. The bot, its storage, and the site all live in accounts you control.

---

## Notes

- **Interaction replies need no bot token** — they verify Discord's Ed25519 request signature with the public key. Orbit defers the response and edits the original channel reply with the interaction token. The token (a secret) is only used to *register* commands and to *post* the weekly announcement.
- **Cost:** $0. Cloudflare's free tier covers this comfortably; no Blaze/credit card like Cloud Functions would need.
- **`/roster`** returns `[{ discordId, name, url, accountId, updatedAt }]` with `Access-Control-Allow-Origin: *`. The site reads `name` + `url`.
- **Local dev:** `npm run dev` runs the Worker locally (`wrangler dev`); use a tunnel (e.g. `cloudflared`) if you want to point Discord at it during development.
