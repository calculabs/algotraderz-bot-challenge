import { banners, cash, pct, size, fuel, status, more } from "./orbit.js";
import { fuelReserve } from "../../experiments/midnight-orbit/telemetry.mjs";
import { css } from "./orbit-style.js";

// Only the public display values are interpolated. No scripts, share URLs,
// Discord IDs or user-controlled asset paths go to the renderer.
export const escape = s => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
function name(r) {
  const label = r.name.replaceAll("🧊", "").replace(/\s+/g, " ").trim();
  return escape(label || r.name);
}
const art = r => banners.has(r.hull) ? `<img src="${r.hull}.webp" alt="">` : '<span class="placeholder">✦</span>';
const color = v => v < 0 ? "loss" : v > 0 ? "gain" : "muted";
const score = (v, dollar = false) => `<span class="${color(v)}">${dollar ? cash(v, true) : pct(v)}</span>`;
const paths = {
  crown: "M2 6l5 5 5-8 5 8 5-5-3 11H5Z M6 21h12",
  pilot: "M4 21v-2c0-7 16-7 16 0v2 M12 11a4.5 4.5 0 1 0 0-9 4.5 4.5 0 1 0 0 9",
  fleet: "M3 19h18 M5 15V9h4v6 M10 15V4h4v11 M15 15v-4h4v4"
};
function hero(r, icon, tag, title, subtitle, metric) {
  const values = metric && r.source !== "error" ? [score(r.return_pct), score(r.pnl, true)] : [];
  if (metric === "pnl") values.reverse();
  return `<div class="hero">${art(r)}
    <div class="tag"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="${paths[icon]}"/></svg>${tag}</div>
    <h2>${title}</h2><div class="ship">${subtitle}</div>
    ${values.length ? `<div class="score"><b>${values[0]}</b>${values[1]}</div>` : ""}
  </div>`;
}

function gap(a, b, metric, duel = false) {
  if (!a.rank || !b.rank) return "Both ships need a rank to compare.";
  const pnl = metric === "pnl";
  const delta = pnl ? a.pnl - b.pnl : a.return_pct - b.return_pct;
  const diff = Math.abs(delta);
  if (diff < 1e-8) return duel ? "Even on this measure" : "Tied with " + name(b);
  const distance = pnl ? cash(diff) : (diff < .01 ? "&lt;0.01" : diff.toFixed(2)) + (duel ? " percentage points" : " pp");
  return duel ? `<b>${name(delta > 0 ? a : b)}</b> leads by ${distance}${pnl ? " in P&L" : ""}`
    : `<b>${distance}</b> ahead of ${name(b)}`;
}

function fleet({ list, ranked, idle, day, metric, total }) {
  const first = ranked[0];
  if (!first) {
    const banner = hero(list.find(r => r.hull === "boba") ?? list[0], "fleet",
      idle ? "Week open · Hangar" : day ? "Session" : "Week",
      idle ? "Ready to launch" : "No ranked ships", more(total, "ship"));
    return banner + `<div class="line">${idle ? "No trades yet. The first trade puts a ship on the board." : "Select a pilot to see their weekly results."}</div>
      <div class="fleet">${list.map(r => `<div>${art(r)}${escape(r.ship)}<small>${name(r)}${idle ? "" : " · " + status(r, day)}</small></div>`).join("")}</div>`;
  }
  const label = (day ? "Session" : "Weekly") + " leader · " + (metric === "pct" ? "return" : "P&L");
  const summary = [
    ranked[1] && gap(first, ranked[1], metric),
    `${ranked.filter(r => r.pnl > 0).length} of ${ranked.length} positive`,
    more(ranked.reduce((sum, r) => sum + r.trades, 0), "trade")
  ].filter(Boolean).join(" · ");
  const columns = ["#", "Pilot", "Return", "P&L", "Trades"];
  const header = columns.map((title, i) => `<span class="${i === (metric === "pct" ? 2 : 3) ? "active" : ""}">${title}</span>`).join("");
  const table = list.map(r => `<div class="leader">
    <span class="rank ${r.rank === 1 ? "first" : r.rank === 3 ? "third" : ""}">${r.rank ?? "–"}</span>
    <span class="n">${art(r)}<span>${name(r)}</span></span>
    ${r.rank ? score(r.return_pct) + score(r.pnl, true) + `<span>${r.trades}</span>` : `<span class="status">${status(r, day)}</span>`}
  </div>`).join("");
  return hero(first, "crown", label, name(first), escape(first.ship), metric) +
    `<div class="line">${summary}</div><div class="body"><div class="head">${header}</div>${table}</div>`;
}

function pilot({ a, ranked, sessions }) {
  const title = a.rank ? `Week rank ${a.rank} of ${ranked.length}` : status(a, false);
  const banner = hero(a, "pilot", title, escape(a.ship), name(a) + " · " + size(a), "pct");
  if (a.source === "error") return banner + '<div class="line">Feed unavailable. Try again shortly.</div>';
  const stat = (label, value) => `<div><span class="k">${label}</span><span class="metric">${value}</span></div>`;
  const f = fuelReserve(a);
  const label = { depleted: "Breached", critical: "Critical fuel", low: "Low fuel", nominal: "Fuel reserve" };
  const tone = f?.level < .1 ? "loss" : f?.level < .25 ? "gold" : "active";
  const gauge = !f ? "Fuel reserve unavailable" : `
    <div class="between"><strong class="${tone}">${label[f.state]} · ${fuel(a)}</strong>
      <span>${a.drawdown.breached ? "Loss limit hit" : cash(a.drawdown.cushion) + " to limit"}</span></div>
    <div class="gauge ${tone}"><i style="width:${f.level * 100}%"></i></div>
    <div class="between muted"><span>Loss limit</span><span>${cash(a.drawdown.mll).replace(/\.00$/, "")}</span></div>`;
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const values = days.map((_, i) => sessions?.[i + 1]?.traded ? sessions[i + 1].pnl : null);
  const peak = Math.max(1, ...values.map(v => Math.abs(v || 0)));
  const bars = values.map((v, i) => `<div class="bar"><small>${days[i]}</small>
    <i class="${color(v)}" style="${Number.isFinite(v) ? "width:" + (100 * Math.abs(v) / peak) + "%" : "opacity:.2"}"></i>
    <b class="${color(v)}">${cash(v, true).replace("$", "")}</b></div>`).join("");
  return banner + `<div class="summary">${stat("Session P&L", score(a.today_pnl, true))}${stat("Trades today", a.today_trades)}${stat("Week trades", a.trades)}</div>
    <div class="fuel">${gauge}</div><div class="sessions"><span class="k">Session P&L · USD</span><div class="bars">${bars}</div></div>`;
}

function duel({ a, b, day, metric }) {
  const side = r => `<div>${art(r)}<h2>${name(r)}</h2><span class="ship">${escape(r.ship)}${r.rank ? "" : " · " + status(r, day)}</span></div>`;
  const stat = (label, value) => {
    const read = r => r.source === "error" ? "—" : value(r);
    return `<div class="vsrow"><div>${read(a)}</div><div class="k">${label}</div><div>${read(b)}</div></div>`;
  };
  return `<div class="duo">${side(a)}<b>VS</b>${side(b)}</div>
    <div class="line">${day ? "Session" : "Week"} · ${gap(a, b, metric, true)}</div>
    <div class="body">${stat("Return", r => score(r.return_pct))}${stat("P&L", r => score(r.pnl, true))}
      ${stat("Trades", r => r.trades)}${stat("Account", size)}${stat("Fuel reserve", fuel)}</div>`;
}

const stamp = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
export function cardHTML(view, origin) {
  const date = new Date(view.timestamp);
  const label = [view.replay ? "Replay" : view.snapshot ? "Snapshot" : "Updated", stamp.format(date), clock.format(date) + " ET"];
  if (view.missing) label.unshift(view.missing + " unavailable");
  const content = view.pilot ? pilot(view) : view.duel ? duel(view) : fleet(view);
  const base = new URL(origin).origin;
  return `<!doctype html><meta charset="utf-8"><base href="${base}/orbit/card/">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${base}; font-src ${base}; style-src 'unsafe-inline'">
    <style>${css}</style><div class="card">${content}
      <div class="foot"><span>Algo Galactic · ${view.day ? "Session" : "Week"}</span><span>${label.join(" · ")}</span></div>
    </div>`;
}
