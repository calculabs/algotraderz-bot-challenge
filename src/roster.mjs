import { recordKey } from "./fleet.mjs";

// Self-serve roster, owned by the Discord bot (a Cloudflare Worker) and read here.
// The bot keys each competitor by Discord id and exposes the roster as public JSON
// at <worker>/roster. The site merges those entries over the committed
// participants.json seed. No Firebase, no anonymous auth, no per-browser identity —
// managing your link happens in Discord (/join, /link, /leave).

// Paste your deployed Worker's roster URL here once it's live, e.g.
//   "https://algotraderz-bot.<your-subdomain>.workers.dev/roster"
// Leave empty to run off participants.json alone (e.g. before the bot is deployed).
export const ROSTER_ENDPOINT = "https://algotraderz-bot.calculabs.workers.dev/roster";

// How many accounts one person can enter in a week. The bot enforces it on /join; the board
// states it in the Join panel.
export const MAX_ACCOUNTS_PER_PERSON = 3;

// Discord server invite — surfaced in the Manage panel so people know where to go.
export const DISCORD_INVITE = "https://discord.gg/rS75G8mbg";

// Fetch the bot-owned roster: one row per entered account ([{ name, url, joinedAt, owner }],
// owner = the Discord id that entered it; a person's extra accounts are named "alice #2").
// Older Workers return the array directly. Only the fleet response includes seed records.
// The browser can pass the in-flight seed request so both downloads run concurrently.
export async function fetchRoster(seed, endpoint = ROSTER_ENDPOINT, { strict = false, signal } = {}) {
  if (!endpoint) return mergeRoster(await seed);
  try {
    const url = new URL(endpoint);
    url.searchParams.set("fleet", "1");
    const [base, res] = await Promise.all([seed, fetch(url, { cache: "no-store", signal })]);
    if (!res.ok) throw new Error("Roster unavailable");
    const data = await res.json();
    const entries = (Array.isArray(data) ? data : data.roster || [])
      .map((e) => ({ name: e.name, url: e.url, ship: e.ship, slot: e.slot, record: e.record, joinedAt: e.joinedAt ?? null, owner: e.owner ?? null }))
      .filter((e) => e.name && e.url);
    return mergeRoster(base.map(p => ({
      ...p, ship: data.designs?.[recordKey(p)] ?? p.ship, record: data.seeds?.[recordKey(p)]
    })), entries);
  } catch (error) {
    if (strict) throw error;
    return mergeRoster(await seed);
  }
}

// You compete in a week only if you were on the roster before that week CLOSED. Otherwise
// someone who joins over the weekend — for the week that's about to start — gets scored on
// the week that just ended, using trade history from before they ever entered. That once
// crowned a different champion on the board than the one already announced in Discord.
//
// The rule handles every phase on its own: mid-week the close is still in the future, so
// everyone the bot admitted is in (the bot checks trades at registration); after Friday's
// close, weekend joiners drop out of the finished week; once the new week rolls over on
// Sunday they're in again. Seed entries from participants.json carry no joinedAt and are
// always eligible.
export function eligibleForWeek(participants = [], schedule = {}) {
  const close = schedule.close ? new Date(schedule.close).getTime() : null;
  if (!close) return participants;
  return participants.filter((p) => {
    if (!p.joinedAt) return true;
    const joined = new Date(p.joinedAt).getTime();
    return !Number.isFinite(joined) || joined <= close;
  });
}

// Merge the committed seed roster with self-serve (bot) entries. Deduped by name
// (case-insensitive); a bot entry replaces a same-named seed entry, which is exactly
// how a player swapping their own link updates in place. Seed order is preserved;
// brand-new players are appended.
export function mergeRoster(base = [], extra = []) {
  const byName = new Map();
  for (const p of [...base, ...extra]) {
    const name = String(p.name ?? p.discord ?? "").trim();
    if (!name) continue;
    byName.set(name.toLowerCase(), { ...p, name });
  }
  return [...byName.values()];
}
