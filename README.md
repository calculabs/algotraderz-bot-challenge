# Algo Traderz — Bot Challenge

A weekly bot-trading leaderboard built from **public TopstepX share links**, served as a
static [GitHub Pages](https://pages.github.com/) site.

- **Rank:** highest **% return on account size** wins (`-$2,559 / $150,000 = -1.71%`).
- **Week:** every week resets to 0 and follows the futures session clock, **Sunday 3pm →
  Friday 2pm** (5 daily sessions of 3pm → 2pm; the account size is snapped from the balance).
- Anyone can click a ship to explore the fleet in 3D and see account stats. Only configuring ships in **Hangar** requires Discord sign-in. Choose from six ship classes with separate primary, accent, underbelly, canopy, running light and engine colors. Class themes are cosmetic. Choose **Sign in with Discord**, select your entered account and click **Save design**. You can also use `/ship` in Discord. Both save to the same roster slot. The local preview uses a standalone demo ship. Test flight simulations never change stats or standings.
- **Ship effects** use weekly return for brighter exhaust or amber flicker. A broken shield appears below 25% of the loss cushion. Breached accounts power down and remain accessible through View stats in Standings. A new trade count at refresh triggers ignition. A new weekly peak triggers a pulse, using trade history where available and observed weekly totals otherwise. Reduced motion disables automatic rotation and pulses.
- **Flight records** begin with the first clean Friday result after setup. Each weekly win adds gold bands (up to four), and two consecutive wins unlock permanent gold trim. Records follow the account and owner, including across inactive weeks.
- **Launch Bay** shows registered ships during the countdown and until the first trade. After the first eligible result, a smaller bay below it holds the other contenders, including accounts that haven't traded. Changing the ranking updates both scenes. Hover to light the engines. Click or tap a ship to see its full stats, then choose **Venture out** to open the account’s share page. Cycle through fleets when there are more than nine ships. The standings still include every account, even after a loss-limit breach.
- **3D podium:** Each qualifying account flies its own ship on the podium. A gold card above the leader and smaller blue cards above second and third place show each account’s name, weekly P&L, and daily P&L. As you orbit, a lower-ranked card hides temporarily if it would overlap a higher-ranked card. Overall uses today’s P&L. A day tab uses that session’s P&L. On touchscreens, hold a ship to raise it above your finger and flare its engines. The leader carries persistent twin afterburners. Drag or swipe the arena, or use the arrow buttons, to orbit through 360°. Click or tap a ship for its weekly and session P&L. Select its nameplate beneath the arena for the full breakdown, including returns, MFE, MAE, trades, and room to the loss limit. Choose **Venture out** to open the trader’s share page. The illuminated inner ring shows the remaining loss cushion as a fraction of the account’s maximum loss allowance, capped at one full ring. Expand a standings row for session and drawdown details. From Friday’s close until the Sunday rollover, the winner’s circle takes over. The champion leaves the deck behind and blasts through open space at full afterburner, with endless star streaks rushing past. You can still orbit it through 360°. Hover or hold the ship to push the jump harder. Beneath it, second and third place chase in their own windows on slower lanes; select one for its full breakdown. Preview it any time with `?winner=1`.
- **Day navigation:** click any day to see that session's standings; the current, unfinished
  day updates **in motion**. Each expanded row shows **week-to-date** and **today's** P&L, and a session's
  **trades**, **MFE** and **MAE** (today's on Overall, the day's on a day tab): the highest and lowest the running net P&L reached from that session's open, from the
  account's closed trades in order (realized only: TopstepX's public trades carry no prices, so an
  open position's swing isn't visible).
- **Rank by:** a toggle switches the ordering between **% return** and **raw $ P&L**, within
  whatever time window (Overall or a single day) is selected.
- **Data:** read straight from TopstepX's public JSON API — no login, no browser, no
  password / API key / cookie. Only the numeric account id from a shared stats page is used.
- **Inputs:** literally just a **share link + name** per competitor. Everything else
  (account size, P&L, % return, which day it is) is derived.

![Bot Challenge standings](preview.png)

The podium loads the bundled Three.js 0.184.0 modules from `src/vendor/three/`. The standings and nameplates also work without WebGL.

## How it works

A shared stats page — `https://topstepx.com/share/stats?share=24801853` — is backed by a
public API at `userapi.topstepx.com` keyed only by that `share` number (the trading account
id). Responses are CORS-open and unauthenticated, so the same code runs two ways:

- **Published board** — a GitHub Action runs the scrape server-side, commits
  `data/leaderboard.json`, and deploys the static page.
- **Live "Manage" panel** — the page fetches the API directly in the browser, so anyone can
  paste a share link and see it ranked instantly (saved to their device + a shareable link).

```
participants.json ──> src/scrape-shares.mjs ──> data/leaderboard.json ──> index.html
     (config)          (fetch public API)          (committed data)        (static page)
```

| File | Role |
| --- | --- |
| `src/topstep-api.mjs` | Fetch client: `parseAccountId`, `fetchAccountStats`, `fetchWeeklyStats`. |
| `src/calendar.mjs` | Futures trading calendar → current day, session window (`weekSchedule`). |
| `src/leaderboard.mjs` | Per-day + overall metrics, ranking, scope flattening. |
| `src/scrape-shares.mjs` | Reads config, ranks everyone, writes `data/leaderboard.json`. |
| `src/serve.mjs` | Tiny local preview server (`npm run serve`). |
| `index.html` | The static standings page (day tabs + Manage panel). |

`index.html` imports the `src/*.mjs` modules directly, so the browser and the Node scrape
share the exact same math.

## Configure competitors

Edit `participants.json` (or use the ⚙ **Manage** button on the page):

```json
{
  "challenge": {
    "title": "Bot Challenge",
    "org": "Algo Traderz",
    "rules": ["Highest % return wins", "No manual trades", "Max loss limit"]
  },
  "participants": [
    { "name": "alice", "url": "https://topstepx.com/share/stats?share=24801853" },
    { "name": "bob",   "url": "https://topstepx.com/share/stats?share=24800000" }
  ]
}
```

Each competitor is just a **name** (their Discord username) and a public share **url**
(or `accountId`). Account size, P&L and % return are all pulled from the share.

### Players add themselves in Discord (no login, no maintainer)

On your TopstepX **Stats** page, enable **Share** and copy the public link. In Discord,
select **`/join`**, paste the URL into the **link** field and send. Run `/join` without
a link for private instructions.

A Cloudflare Worker bot ([`bot/`](bot/)) keys each entry to their Discord id and stores it,
so managing a link works from any device with nothing to install — `/link` to update,
`/mylink` to check, `/leave` to drop out. Both the live board and the Node scrape merge
that roster over the `participants.json` seed via `src/roster.mjs` (set `ROSTER_ENDPOINT`
to the deployed Worker's `/roster` URL). The **Join challenge** panel shows instructions,
the current entry rules and the roster. See [`bot/README.md`](bot/README.md) for setup.

**Entries carry over.** Once you're in, you stay in from week to week. At the Sunday
rollover (1pm PT, 2h before the open) an account that didn't trade in the week just finished
drops off; `/join` brings it back. One person can enter up to 3 accounts, each ranked on its
own, and hold at most `challenge.podiumMaxPerPerson` podium spots (2 for now).

**Monday close is the deadline for accounts that already traded.** Before Monday at
5 PM ET (2 PM PT), you can enter any of your three accounts even if it has traded.
The entire week counts from Sunday’s open. From Monday close until Friday close, only
accounts with zero trades this week can enter. This applies to first entries, extra
accounts and replacements. You can swap or individually remove a listed account only
while it has zero trades this week.

Between Friday's close and the rollover the board is **frozen** — `/join`, `/link` and
`/leave` all refuse, because the finished week has to keep matching the champion already
announced from it.

To pin a fixed competition window instead of the live week, add ISO `weekStart` / `weekEnd`
to `challenge`. Override the account-size tiers with `challenge.accountSizes` if needed.

## Run locally

```bash
npm run scrape   # fetch the public API -> data/leaderboard.json + .csv
npm run serve    # http://localhost:8787
```

No dependencies to install — everything uses Node's built-in `fetch`.

## Deploy to GitHub Pages

1. Push this folder to a GitHub repo.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. `.github/workflows/leaderboard.yml` re-runs the scrape every 15 minutes (and on push),
   rebuilds `data/leaderboard.json`, and deploys the static site. Tune the `cron` to taste.

```bash
git init && git add -A && git commit -m "Bot Challenge leaderboard"
git branch -M main
git remote add origin git@github.com:<you>/algotraderz-bot-challenge.git
git push -u origin main
```

## Scoring & schedule

```text
Day 1  Sun 3pm -> Mon 2pm      Day 4  Wed 3pm -> Thu 2pm
Day 2  Mon 3pm -> Tue 2pm      Day 5  Thu 3pm -> Fri 2pm (close)
Day 3  Tue 3pm -> Wed 2pm

week_pnl   = sum of daily P&L for the current Sun 3pm -> Fri 2pm week (resets to 0)
return_pct = week_pnl / account_size * 100     # highest wins
```

Times follow the CME futures session (anchored to US Pacific, never shown to users). The
account size is snapped from the balance to Topstep's nearest tier (50k / 100k / 150k).
The metric math lives in `src/leaderboard.mjs`; the trading calendar in `src/calendar.mjs`;
the endpoint list is documented atop `src/topstep-api.mjs` if TopstepX ever changes its API.
