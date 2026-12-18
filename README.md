# Algo Traderz — Bot Challenge

A weekly bot-trading leaderboard built from **public TopstepX share links**, served as a
static [GitHub Pages](https://pages.github.com/) site.

- **Rank:** highest **% return on account size** wins (`-$2,559 / $150,000 = -1.71%`).
- **Week:** every week resets to 0 and follows the futures session clock, **Sunday 3pm →
  Friday 2pm** (5 daily sessions of 3pm → 2pm).
- Anyone can click an AlgoShip to explore the fleet in 3D and see account stats. Only configuring AlgoShips in **Edit AlgoShip** requires Discord sign-in. Choose from six AlgoShip classes with separate primary, accent, underbelly, canopy, running light and engine colors. Class themes are cosmetic. Choose **Sign in with Discord**, select your entered account and click **Save design**. You can also use `/ship` in Discord. Both save to the same roster slot. The local preview uses a standalone demo AlgoShip. Test flight simulations never change stats or standings.
- **AlgoShip effects** use the selected period’s return for brighter exhaust or a soft flicker in the chosen engine color. A broken shield appears below 25% of the loss cushion. Breached accounts power down and remain accessible in Standings. A new trade count at refresh triggers ignition. A new weekly peak triggers a pulse, using trade history where available and observed weekly totals otherwise. Reduced motion disables automatic rotation and pulses.
- **Flight records** begin with the first clean Friday result after setup. Each weekly win adds gold bands (up to four), and two consecutive wins unlock permanent gold trim. Records follow the account and owner, including across inactive weeks.
- **Midnight Orbit** shows the weekly podium, respecting each player's podium limit. Use **Hangar** to visit the other competitors. Before the first eligible trade, the hangar shows the whole field. Use **Explore** to look around the city. Select any AlgoShip for its stats and **Venture out** link.
- **Full standings** opens from either scene. Expand a row for details and use **View AlgoShip** for a close-up. Changing the period or metric previews a new podium and reorders the hangar. Weekly percentage return still determines official winners.
- **Day navigation:** click any day to see that session's standings; the current, unfinished
  day updates **in motion**. Each expanded row shows **week-to-date** and **today's** P&L, and a session's
  **trades**, **MFE** and **MAE** (today's on Week, the day's on a day tab): the highest and lowest the running net P&L reached from that session's open, from the
  account's closed trades in order (realized only: TopstepX's public trades carry no prices, so an
  open position's swing isn't visible).
- **Rank by:** a toggle switches the ordering between **% return** and **raw $ P&L**, within
  whatever time window (Week or a single day) is selected.
- **Data:** read straight from TopstepX's public JSON API — no login, no browser, no
  password / API key / cookie. Only the numeric account id from a shared stats page is used.
- Each entry needs a share link and a name. If the account name omits its tier, the organizer can confirm it by account ID.

![Bot Challenge standings](preview.png)

Babylon.js renders the entire live fleet, including the editor. Standings also work without WebGL. See [Midnight Orbit](experiments/midnight-orbit/README.md) for controls and model authoring.

## How it works

A shared stats page — `https://topstepx.com/share/stats?share=24801853` — is backed by a
public API at `userapi.topstepx.com` keyed only by that `share` number (the trading account
id). Responses are CORS-open and unauthenticated, so the same code runs two ways:

- **Published board** — a GitHub Action runs the scrape server-side, generates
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
| `index.html` | Shared template for the live and simulation bundles. |

The live bundle imports the `src/*.mjs` modules, so the browser and the Node scrape
share the exact same math.

## Configure competitors

Edit `participants.json` for seed entries. Players enter through Discord.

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
(or `accountId`). The board computes return from net P&L and the account size.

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
to `challenge`. For an account marked **Size pending**, confirm its buying power with the trader.
In `participants.json`, set `challenge.confirmedAccountSizes` to a map of public TopstepX
account IDs to dollar amounts, for example `{"24800000": 50000}`. The confirmation
stays with that account across weeks. Switching accounts requires a separate size check.

## Run locally

```bash
npm ci --prefix experiments/midnight-orbit
npm run scrape   # fetch the public API -> data/leaderboard.json + .csv
npm run serve    # http://localhost:8787
```

The scrape uses Node’s built-in `fetch`. The server builds the Babylon bundle before starting.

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
board reads the tier from the account name and recognizes PRAC accounts as $150k.
If neither a tier nor a confirmation is available, dollar P&L remains visible while
percentage ranks and size-based loss limits stay pending.
The $25k Static Combine and XFA (LABS001) start each challenge week with a fixed $24,000
floor. Weekly gains increase the cushion. A realized loss that touches the floor breaches
the account for the week, even if it recovers. This is the board's weekly calculation.
The metric math lives in `src/leaderboard.mjs`; the trading calendar in `src/calendar.mjs`;
the endpoint list is documented atop `src/topstep-api.mjs` if TopstepX ever changes its API.
