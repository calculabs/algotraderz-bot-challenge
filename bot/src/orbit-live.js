import config from "../../participants.json" with { type: "json" };
import { recordKey } from "../../src/fleet.mjs";
import { mergeRoster, eligibleForWeek } from "../../src/roster.mjs";
import { shareOf, shareAccountId } from "../../src/share.mjs";
import { fetchWeeklyStats } from "../../src/topstep-api.mjs";
import { feedStats } from "../../src/feed-api.mjs";
import { buildRow, computeMetrics } from "../../src/leaderboard.mjs";
import { prepareReport, suggestions, unavailable } from "./orbit.js";

import { renderCard, upload } from "./orbit-render.js";

async function participants(io) {
  const [fleet, designs] = await Promise.all([io.roster(io.schedule), io.designs()]);
  const seeds = (config.participants ?? config).map(p => ({ ...p, ship: designs[recordKey(p)] ?? p.ship }));
  return eligibleForWeek(mergeRoster(seeds, fleet), io.schedule);
}

async function liveBoard(io) {
  const { schedule } = io;
  const range = { start: schedule.weekStart, end: schedule.weekEnd };
  const fleet = await participants(io);
  // Four Topstep calls per ship. Leave room for KV, the fallback and Discord's edit.
  // Use one complete published field if the live field exceeds the Worker budget.
  if (fleet.filter(p => shareOf(p)?.kind === "topstepx").length > 9) return null;
  const rows = await Promise.all(fleet.map(async p => {
    const share = shareOf(p);
    try {
      const stats = share.kind === "feed"
        ? feedStats(share.id, range, await io.feed(share.id))
        : await fetchWeeklyStats(share.id, range);
      if (!stats.feed && !stats.accountName && !stats.daily.length && !stats.todaystats && !stats.trades)
        throw Error("No data");
      const metrics = computeMetrics(stats, schedule.days, {
        currentDay: schedule.currentDay, confirmedAccountSizes: config.challenge?.confirmedAccountSizes
      });
      return buildRow(p, shareAccountId(share), metrics, { source: "live" });
    } catch {
      return buildRow(p, null, {}, { source: "error" });
    }
  }));
  return { schedule, week: range, generated_at: new Date().toISOString(), rows };
}

export function deadline(job, delay) {
  let timer;
  return Promise.race([job, new Promise(resolve => { timer = setTimeout(resolve, delay, null); })])
    .finally(() => clearTimeout(timer));
}

export async function orbitBoard(io) {
  const s = io.schedule;
  const live = await deadline(liveBoard(io), 9500).catch(() => null);
  if (live?.rows.some(r => r.source !== "error")) return live;
  const published = await io.snapshot();
  if (published?.week?.start !== s.weekStart || published.schedule?.currentDay !== s.currentDay ||
      !Array.isArray(published.rows) || !Number.isFinite(Date.parse(published.generated_at))) return null;
  return { ...published, snapshot: true };
}

async function respond(interaction, io) {
  try {
    const s = io.schedule;
    const key = io.origin + "/_orbit/" + s.weekStart + "/" + s.currentDay;
    const cache = globalThis.caches?.default;
    const hit = await cache?.match(key).catch(() => null);
    const board = hit ? await hit.json() : await orbitBoard(io);
    if (board) {
      if (!hit && cache) await cache.put(key, Response.json(board, {
        headers: { "cache-control": "public, max-age=60" }
      })).catch(() => {});
      return prepareReport(interaction, board, io.site, io.origin);
    }
  } catch {
    console.warn("Orbit report unavailable");
  }
  return { message: unavailable(io.site) };
}

// Autocomplete does no score requests. Defer actual reports before the first
// network call. A command creates a public reply. A component interaction from
// any member updates that same message using the new interaction's token.
export async function handleOrbit(interaction, ctx, io) {
  if (interaction.type === 4) {
    const roster = await deadline(participants(io), 1900).catch(() => null);
    return Response.json({ type: 8, data: { choices: suggestions(roster ?? [], interaction.data.options) } });
  }
  ctx.waitUntil((async () => {
    const { message, view } = await respond(interaction, io);
    const url = "https://discord.com/api/v10/webhooks/" + interaction.application_id + "/" +
      encodeURIComponent(interaction.token) + "/messages/@original";
    if (view && io.browser) {
      try {
        const image = await deadline(renderCard(view, io.origin, io.browser, io.render), 12500);
        if (image) {
          const edit = await fetch(url, { method: "PATCH", body: upload(message, image) });
          if (edit.ok) return;
          console.warn("Orbit image edit failed", edit.status);
        }
      } catch {
        console.warn("Orbit image unavailable, using native controls");
      }
    }
    try {
      const res = await fetch(url, { method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...message, attachments: [] }) });
      if (!res.ok) console.warn("Orbit response failed", res.status);
    } catch {
      console.warn("Orbit response failed");
    }
  })());
  return Response.json(interaction.type === 3 ? { type: 6 } : { type: 5 });
}
