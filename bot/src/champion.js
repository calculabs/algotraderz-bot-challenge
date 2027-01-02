// One published board supplies the image, caption, links and text fallback.
// Replay is used only to describe a lead change, never to choose the winner.
import { catalog, designOf } from "../../src/fleet.mjs";
import { podiumOf } from "../../src/leaderboard.mjs";
import { shipHash } from "../../experiments/midnight-orbit/ship-link.mjs";
import { replayBoard } from "../../experiments/midnight-orbit/victory.mjs";
import { cash, clean, md, more, pct } from "./orbit.js";

function eligible(rows) {
  return rows
    .filter(
      (r) => !r.drawdown?.breached && Number(r.overall?.trades) > 0 && Number.isFinite(r.overall?.return_pct),
    )
    .sort((a, b) => b.overall.return_pct - a.overall.return_pct);
}

export function pickPodium(board) {
  return podiumOf(eligible(board?.rows ?? []), board?.challenge?.podiumMaxPerPerson ?? 1);
}

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const ordinal = [
  "",
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
];
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function leadChange(board, schedule, winner) {
  if (!winner.url || board.rows.some((r) => !r.days || (r.drawdown?.breached && !r.drawdown.breach_date)))
    return "";
  // Walk back through session closes while this ship held first outright.
  for (let day = schedule.totalDays - 1; day > 0; day--) {
    const ranked = eligible(replayBoard({ ...board, schedule }, day).rows);
    const rank = ranked.findIndex((r) => r.url === winner.url) + 1;
    if (!rank || ranked[0].overall.return_pct === ranked[1]?.overall.return_pct) return "";
    if (rank > 1) return ordinal[rank] ? `jumped from ${ordinal[rank]} to first on ${days[day]}` : "";
  }
  return "";
}

function entry(row, i) {
  const hull = designOf(row).hull;
  const pilot =
    clean(row.name)
      .replace(/ #\d+$/, "")
      .replaceAll("🧊", "")
      .trim() || clean(row.name);
  const size = row.account_size;
  return {
    pos: i + 1,
    hull,
    pilot,
    ship: catalog[hull][0],
    ret: pct(row.overall.return_pct),
    usd: cash(row.overall.pnl, true),
    loss: row.overall.return_pct < 0,
    trades: more(Number(row.overall.trades), "trade"),
    size: Number.isFinite(size) && size > 0 ? (size % 1000 ? cash(size) : "$" + size / 1000 + "K") : "",
  };
}

function story(board, schedule, podium, places, final) {
  const [w, second, third] = podium;
  const [a, b, c] = places;
  const name = md(a.pilot);
  const ship = "**" + a.ship + "**";
  if (!final) return [name + " leads this week’s challenge", ship + " is at **" + a.ret + "** so far."];
  const other = w.owner && (w.owner === second?.owner ? "silver" : w.owner === third?.owner ? "bronze" : "");
  const title = other ? name + " takes gold and " + other + "!" : name + " wins the Weekly Bot Challenge!";
  if (!second) return [title, ship + " finished at **" + a.ret + "** across " + a.trades + "."];
  const gap = w.overall.return_pct - second.overall.return_pct;
  if (!gap) return [title, ship + " and **" + b.ship + "** finished level at **" + a.ret + "**."];
  const move = leadChange(board, schedule, w);
  const margin = gap < 0.01 ? "less than 0.01" : gap.toFixed(2);
  const result =
    ship +
    (move ? " " + move + " and" : "") +
    " won by **" +
    margin +
    (margin === "1.00" ? " percentage point" : " percentage points") +
    "**.";
  const silver = "**" + md(b.pilot) + "** took silver with " + b.ship;
  const bronze = !c
    ? ""
    : other === "bronze"
      ? ", ahead of " + c.ship
      : ". **" + md(c.pilot) + "** took bronze with " + c.ship;
  return [title, result + " " + silver + bronze + "."];
}

export function championReport(board, schedule, podium, site) {
  const final = schedule.phase === "done";
  const places = podium.map(entry);
  const [winner] = podium;
  const [a] = places;
  const [title, summary] = story(board, schedule, podium, places, final);
  const first = schedule.days[0].date;
  const last = schedule.days.at(-1).date;
  const week = (
    date.format(Date.parse(first)) +
    " – " +
    date.format(Date.parse(last)) +
    ", " +
    last.slice(0, 4)
  ).toUpperCase();
  const green = schedule.days.filter((d) => {
    const result = winner.days?.[d.day];
    return result?.traded && result.pnl > 0;
  }).length;
  const stats = (green ? more(green, "green day") + " · " : "") + a.trades;
  const buttons = [{ type: 2, style: 5, label: "View leaderboard", url: site }];
  if (winner.url) {
    const fleet = board.rows.map((r) => ({ ...r, ship: designOf(r) }));
    const hash = shipHash(fleet[board.rows.indexOf(winner)], fleet);
    buttons.push({ type: 2, style: 5, label: "See " + a.ship + " in 3D", url: site + hash });
  }
  const scores = places.map((r) => [r.pilot, r.ship, r.ret, r.usd, r.trades].join(" · "));
  const description = ["Algo Galactic · " + week, ...scores.map((s, i) => i + 1 + ". " + s), stats].join(
    "\n",
  );
  const fallback = {
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: "🏆 " + title,
        color: 0xf4c04f,
        description:
          scores.map((s, i) => ["🥇", "🥈", "🥉"][i] + " " + md(s)).join("\n") +
          "\n\n[View leaderboard](" +
          site +
          ")",
      },
    ],
  };
  const filename = "algo-galactic-" + last + ".png";
  const message = {
    content: "## 🏆 " + title + "\n" + summary,
    allowed_mentions: { parse: [] },
    embeds: [],
    components: [{ type: 1, components: buttons }],
    attachments: [{ id: 0, filename, description }],
  };
  return { view: { places, week, final, green }, message, fallback };
}
