// /orbit is read-only. Every control carries the whole view state so it works
// across Worker instances, re-ranks and roster edits without a Discord session.
import { catalog, designOf } from "../../src/fleet.mjs";
import { fuelReserve, rankingFor } from "../../experiments/midnight-orbit/telemetry.mjs";

export const orbitCommand = {
  name: "orbit", description: "Post a shared fleet report, pilot card or matchup that anyone in the channel can explore",
  options: [
    { type: 3, name: "pilot", description: "Search by pilot, slot or ship to open a card", autocomplete: true },
    { type: 3, name: "duel", description: "Compare against this ship (defaults to racing the leader)", autocomplete: true }
  ]
};

const banners = new Set(["mobius", "afterglow", "aevum", "nightwatch", "nightfall", "frost-infinity",
  "glacial-sovereign", "sedonia", "patch", "mochi", "boba", "break-wav", "snailboat"]);
const clean = s => String(s).replace(/[\p{C}\r\n]/gu, "").trim().slice(0, 42);
const md = s => s.replace(/[\\*_~|`<>@\[\]()]/g, "\\$&");
const fold = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
function pct(v) {
  if (!Number.isFinite(v)) return "—";
  const precision = v && Math.abs(v) < 0.005 ? 4 : 2;
  return (v > 0 ? "+" : "") + v.toFixed(precision) + "%";
}
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const cash = (v, signed = false) => Number.isFinite(v) ? (signed && v > 0 ? "+" : "") + dollars.format(v) : "—";
const size = r => cash(r.account_size).replace(/\.00$/, "");
const fuel = r => {
  const f = fuelReserve(r);
  return f ? (100 * f.level).toFixed(1) + "%" : "—";
};

// Discord option values must fit 100 characters. Never echo share links or account IDs.
// Resolve against the current roster and reject ambiguous keys instead of using row indexes.
function entry(r) {
  const hull = designOf(r).hull;
  const ship = catalog[hull]?.[0] ?? "AlgoShip";
  const name = clean(r.name);
  let hash = 2166136261;
  for (const c of (r.owner ?? "") + "|" + r.url) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return { ...r, hull, ship, name, label: name + " · " + ship, key: "s" + (hash >>> 0).toString(36) };
}
function find(rows, query) {
  const q = fold(query);
  const exact = rows.filter(r => r.key === query || q && [r.name, r.ship, r.label].some(s => fold(s) === q));
  const matches = exact.length ? exact : rows.filter(r => q && fold(r.label).includes(q));
  return matches.length === 1 ? matches[0] : null;
}
export function suggestions(rows, options = []) {
  const focus = options.find(o => o.focused);
  const ships = rows.map(entry);
  const other = find(ships, options.find(o => !o.focused)?.value ?? "");
  const query = fold(focus?.value ?? "");
  return ships.filter(r => r.key !== other?.key && fold(r.label).includes(query))
    .slice(0, 25).map(r => ({ name: r.label, value: r.key }));
}
const text = content => ({ type: 10, content });
const row = (...components) => ({ type: 1, components });
const line = { type: 14, spacing: 1 };
const more = (n, word) => n + " " + word + (n === 1 ? "" : "s");
const score = r => pct(r.return_pct) + "  ·  " + cash(r.pnl, true);
function status(r, day) {
  if (r.source === "error") return "Feed unavailable";
  if (r.drawdown?.breached) return "Breached";
  if (!r.traded) return day && r.days_traded ? "No session trades" : "In hangar";
  return r.rank ? "#" + r.rank : "Unranked";
}
function lead(a, b, metric, fleet = false) {
  if (!a?.rank || !b?.rank) return "Both ships need a rank to compare.";
  const delta = metric === "pct" ? a.return_pct - b.return_pct : a.pnl - b.pnl;
  if (Math.abs(delta) < 1e-8) return fleet ? "Tied with " + md(b.name) : "Tied on this measure";
  const diff = Math.abs(delta);
  const gap = metric === "pct" ? (diff < .01 ? "<0.01" : diff.toFixed(2)) + " pp" : cash(diff);
  if (fleet) return "**" + gap + "** ahead of " + md(b.name);
  return "**" + md(delta > 0 ? a.name : b.name) + "** leads by **" + gap + "**";
}

function pilotStats(a, raw, total) {
  if (a.source === "error") return [text("## " + md(a.name) + "\nFeed unavailable. Check the live board for updates.")];
  const f = fuelReserve(a);
  const parts = [text("## " + md(a.name) + "  ·  " + md(a.ship) +
    "\n" + (a.rank ? "Week rank **#" + a.rank + " of " + total + "**" : status(a, false)) +
    "  ·  " + size(a) + " account\n### " + score(a) +
    "\nSession **" + cash(a.today_pnl, true) + "**  ·  " + more(a.today_trades, "trade") + "  ·  " + a.trades + " this week")];
  if (f) {
    const bars = Math.round(f.level * 18);
    const name = { low: "🟡 Low fuel", critical: "🔴 Critical fuel", nominal: "Fuel reserve", depleted: "Breached" }[f.state];
    parts.push(line, text("**" + name + "  ·  " + fuel(a) + "**\n`" + "▰".repeat(bars) + "▱".repeat(18 - bars) +
      "`\n" + (a.drawdown.breached ? "Loss limit hit" : cash(a.drawdown.cushion) + " to limit") +
      "  ·  Limit " + cash(a.drawdown.mll)));
  } else parts.push(text("Fuel reserve unavailable"));
  const peak = Math.max(1, ...Object.values(raw.days ?? {}).map(d => Math.abs(d?.pnl || 0)));
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"].map((label, i) => {
    const d = raw.days?.[i + 1];
    const value = d?.traded ? d.pnl : null;
    const bars = value ? Math.max(1, Math.round(9 * Math.abs(value) / peak)) : 0;
    return label + "  " + cash(value, true).padStart(12) + "  " + (value < 0 ? "░" : "█").repeat(bars);
  });
  parts.push(line, text("**Session P&L**\n```\n" + days.join("\n") + "\n```"));
  return parts;
}

function duelStats(a, b, metric, day) {
  const pair = (label, fmt) => [fmt(a).padStart(11), label.padStart(8), fmt(b).padStart(11)].join(" ");
  return [text("## " + md(a.name) + "  vs  " + md(b.name) + "\n" + md(a.ship) + "  ·  " + md(b.ship) +
    "\n" + status(a, day) + "  /  " + status(b, day) + "\n" + lead(a, b, metric)), line,
    text("```\n" + [pair("Return", r => r.source === "error" ? "—" : pct(r.return_pct)), pair("P&L", r => r.source === "error" ? "—" : cash(r.pnl, true)),
      pair("Trades", r => r.source === "error" ? "—" : String(r.trades)), pair("Account", size), pair("Fuel", fuel)].join("\n") + "\n```")];
}

const PAGE = 10;
function fleetStats(rows, ranked, day, metric, list) {
  const first = ranked[0];
  const parts = [];
  if (first) {
    const green = ranked.filter(r => r.pnl > 0).length;
    const trades = ranked.reduce((n, r) => n + r.trades, 0);
    parts.push(text("## ♛  " + md(first.name) + "  ·  " + md(first.ship) + "\n### " + score(first) +
      "\n" + (ranked.length > 1 ? lead(first, ranked[1], metric, true) + "\n" : "") +
      green + " of " + ranked.length + " positive  ·  " + more(trades, "trade")));
  } else {
    parts.push(text(rows.every(r => !r.days_traded && r.source !== "error" && !r.drawdown?.breached)
      ? "## Awaiting launch\nThe first trade puts a ship in the race."
      : "## No ranked ships in this view"));
  }

  if (list.length) parts.push(line, text(list.map(r =>
    "**" + status(r, day) + "**  " + md(r.name) + (r.rank ? "  ·  " + score(r) + "  ·  " + more(r.trades, "trade") : "  ·  " + md(r.ship))
  ).join("\n")));
  return parts;
}

const button = (label, custom_id, style = 2) => ({ type: 2, style, label, custom_id });
export function unavailable(site, message = "Standings unavailable. Try again shortly.") {
  return { flags: 32768, allowed_mentions: { parse: [] }, components: [text(message), row(
    button("Retry fleet", "orbit:f:0:pct:0::"), { type: 2, style: 5, label: "Live board", url: site })] };
}

export { banners, cash, pct, size, fuel, status, more, clean, md };

// Keep render inputs separate from the Discord payload and use the same
// ranking, selections and page for the image and the text fallback.
export function prepareReport(interaction, board, site, origin) {
  const { options = [], custom_id, values } = interaction.data;
  const cmd = key => options.find(o => o.name === key)?.value;
  const [, action, scope, order, index, left, right] = custom_id?.split(":") ?? [];
  const day = scope === "1" && board.schedule.currentDay > 0;
  const metric = order === "pnl" ? "pnl" : "pct";
  const mode = action ?? (cmd("duel") ? "d" : cmd("pilot") ? "p" : "f");
  const view = { scope: day ? board.schedule.currentDay : "overall", metric };
  const rows = rankingFor(board, mode === "p" ? { scope: "overall", metric: "pct" } : view).map(entry);
  if (!rows.length) return { message: unavailable(site, "No ships entered this week.") };
  const ranked = rows.filter(r => r.rank);
  const page = Math.min(Number(index) || 0, Math.ceil(rows.length / PAGE));
  const duel = ["d", "l", "r"].includes(mode);
  const pilot = mode === "p";
  const selected = values?.[0];
  const leftKey = (mode === "l" || (pilot && selected)) ? selected : left || cmd("pilot");
  const rightKey = mode === "r" ? selected : right || cmd("duel");
  const b = rightKey && find(rows, rightKey);
  const a = leftKey ? find(rows, leftKey) : rows.find(r => r.key !== b?.key);
  if ((pilot && !a) || (duel && (!a || !b || a.key === b.key))) {
    return { message: unavailable(site, "Choose distinct, current ships from the /orbit suggestions. Search by pilot, slot or ship name.") };
  }

  const id = (act, slot = "", vs = "", d = day, m = metric, n = 0) =>
    ["orbit", act, +d, m, n, slot, vs].join(":");
  const nav = (d, m, n = 0) => id(duel ? "d" : "f", duel ? a.key : "", duel ? b.key : "", d, m, n);
  const picks = [];
  function select(act, label, current, exclude) {
    const choices = rows.filter(r => r.key !== exclude?.key);
    if (!choices.length) return;
    const start = Math.min((page || 1) - 1, Math.floor((choices.length - 1) / PAGE)) * PAGE;
    const batch = choices.length > 25 ? choices.slice(start, start + PAGE) : choices;
    picks.push(row({ type: 3, custom_id: duel ? id(act, a.key, b.key, day, metric, page) : id(act),
      placeholder: label, options: batch.map(r => ({
        label: r.label, value: r.key, description: status(r, day), default: r.key === current?.key
      })) }));
  }
  const idle = rows.every(r => r.source !== "error" && !r.days_traded && !r.drawdown?.breached);
  const art = (r, vs = false) => ({
    media: { url: origin + "/orbit/" + (banners.has(r?.hull) ? r.hull + (vs ? "-vs" : "") :
      !r && idle ? "hangar" : "fleet") + ".jpg" + (vs ? "" : "?v=ag1") },
    description: r?.ship ?? "Algo Galactic fleet"
  });
  const actions = [];
  const list = page ? rows.slice((page - 1) * PAGE, page * PAGE)
    : ranked.length ? ranked.slice(0, 3) : rows.slice(0, PAGE);
  let items, body;
  if (pilot) {
    select("p", "Choose another pilot", a);
    items = [art(a)];
    body = pilotStats(a, board.rows[a.id], ranked.length);
    const rival = rows.find(r => r.key !== a.key);
    if (rival) actions.push(button("Compare ships", id("d", a.key, rival.key), 1));
  } else {
    if (duel) {
      select("l", "Left ship", a, b);
      select("r", "Right ship", b, a);
      items = [art(a, true), art(b, true)];
      body = duelStats(a, b, metric, day);
    } else {
      select("p", "Open a pilot card");
      items = [art(ranked[0])];
      body = fleetStats(rows, ranked, day, metric, list);
    }
    if (board.schedule.currentDay) {
      const session = board.schedule.phase === "done" ? "Friday" : "Today";
      actions.push(button(day ? "Week" : session, nav(!day, metric)));
    }
    actions.push(button((duel ? "Compare " : "Sort by ") + (metric === "pct" ? "P&L" : "%"), nav(day, metric === "pct" ? "pnl" : "pct")));
    if (!duel && ranked.length && rows.length > 3)
      actions.push(button(page ? "Top 3" : "All " + rows.length, nav(day, metric, page ? 0 : 1)));
  }
  if (pilot || duel) actions.push(button("Fleet report", id("f")));
  actions.push({ type: 2, style: 5, label: "Live board", url: site });
  const pages = Math.ceil(rows.length / PAGE);
  if ((page || rows.length > 25 || (!pilot && !duel && !ranked.length)) && pages > 1) {
    const next = ((page || 1) % pages) + 1;
    picks.push(row(button("Next page  ·  " + (page || 1) + "/" + pages, pilot ?
      id("p", a.key, "", day, metric, next) : nav(day, metric, next))));
  }
  const stamp = Math.floor(Date.parse(board.generated_at) / 1000);
  const title = pilot ? "Pilot card  ·  Week" :
    [duel ? "Head to head" : "Fleet report", day ? "Session" : "Week", metric === "pct" ? "Return" : "P&L"].join("  ·  ");
  const source = board.snapshot ? "Published snapshot" : "Updated";
  const missing = rows.filter(r => r.source === "error").length;
  const foot = "-# " + source + " <t:" + stamp + ":f> · <t:" + stamp + ":R>" +
    (missing ? " · " + missing + " unavailable" : "");
  const card = { type: 17, accent_color: duel ? 0xbb93ff : pilot && fuelReserve(a)?.level < .25 ? 0xffbf65 : 0x84e3ff,
    components: [text("**" + title + "**"), { type: 12, items }, ...body, text(foot)] };
  const message = { flags: 32768, allowed_mentions: { parse: [] }, components: [card, ...picks, row(...actions)] };
  return {
    message,
    view: { pilot, duel, a, b, list, ranked, idle, day: !pilot && day, metric: pilot ? "pct" : metric,
      sessions: pilot ? board.rows[a.id].days : null, total: rows.length, missing,
      timestamp: board.generated_at, snapshot: board.snapshot, replay: board.replay }
  };
}
