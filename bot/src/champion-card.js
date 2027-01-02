import { banners, more } from "./orbit.js";
import { escape } from "./orbit-card.js";
import { championStyle } from "./champion-style.js";

const logo =
  '<svg viewBox="0 0 46 40" fill="none" stroke-width="1.9"><circle cx="23" cy="20" r="14" stroke="currentColor"/><path d="M28 9L17 25l6-2 6 2-1-16Z" fill="#cbaaff" transform="rotate(15 23 20)"/><path d="M9 21C-11 42 42 21 44 10Q45 5 33 9" stroke="currentColor"/></svg>';
const crown =
  '<svg class="crown" viewBox="0 0 52 38"><defs><linearGradient id="g" x1=".03" y1="0" x2=".84" y2=".95"><stop stop-color="#f59c2d"/><stop offset=".34" stop-color="#fff1a0"/><stop offset=".6" stop-color="#ffbc41"/><stop offset="1" stop-color="#ffe790"/></linearGradient></defs><path fill="url(#g)" d="M4 9 17 18 26 4 35 18 48 9 43 29H9Z M10 32H42L41 36H11Z"/><g fill="#ffdd78"><circle cx="4" cy="9" r="3"/><circle cx="48" cy="9" r="3"/><circle cx="26" cy="4" r="3.5"/></g><path d="M26 14l4 6-4 5-4-5Z" fill="#a3591c"/></svg>';
const wreath = (n) => {
  const leaves = Array.from(
    { length: 7 },
    (_, i) =>
      '<path transform="rotate(' +
      (i * 13 - 30) +
      ' 37 31)" d="M11 32Q4 27 6 20Q12 25 11 32Q12 25 16 23Q16 29 11 32Z"/>',
  ).join("");
  return (
    '<div class="medal"><svg viewBox="0 0 74 62" fill="currentColor"><defs><g id="leaves' +
    n +
    '"><path d="M32 58Q5 51 11 24" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
    leaves +
    '</g></defs><use href="#leaves' +
    n +
    '"/><use href="#leaves' +
    n +
    '" transform="translate(74 0) scale(-1 1)"/></svg><b>' +
    n +
    "</b></div>"
  );
};
function glitter(seed, x, y, w, h, n) {
  let s = seed;
  const random = () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
  return (
    '<svg class="glitter" viewBox="0 0 600 360">' +
    Array.from({ length: n }, (_, i) => {
      const a = x + w * random(),
        b = y + random() * h;
      const colors = ["#ffc44b", "#ffdd80", "#fff5c9", "#79c7ff", "#fff", "#ffa73b"];
      const color = colors[Math.floor(random() * colors.length)];
      const scale = 0.32 + random() * 0.68,
        alpha = 0.25 + random() * 0.75;
      const shape =
        i % 8 === 0
          ? '<path d="M0 -8 Q.6 -.7 6 0Q.6 .7 0 8Q-.6 .7 -6 0Q-.6 -.7 0 -8Z" style="filter:drop-shadow(0 0 3px ' +
            color +
            ')"/>'
          : i % 3 === 0
            ? '<path d="M0 0L2 -1 3 6H.2Z" transform="rotate(' + random() * 360 + ')"/>'
            : '<circle r="' + (0.45 + random() * 0.95) + '"/>';
      return (
        '<g fill="' +
        color +
        '" opacity="' +
        alpha +
        '" transform="translate(' +
        a +
        " " +
        b +
        ") scale(" +
        scale +
        ')">' +
        shape +
        "</g>"
      );
    }).join("") +
    "</svg>"
  );
}
// Relative to the mouth of Boba's straw. Let the trail rise into open sky.
function bubbles() {
  const trail = [
    [-2, 1, 2.3],
    [-9, 1.7, 4.6],
    [-15, -3.5, 1.8],
    [-11, -9, 3.3],
    [-5, -21, 8.1],
    [-18, -26, 2.1],
    [-16, -36, 5.6],
    [-5, -46, 2.5],
    [-32, -53, 11.4],
    [-46, -47, 2],
    [-25, -70, 3.3],
    [-52, -67, 5.2],
  ];
  return `<svg class="bubbles" viewBox="0 0 312 182.8125" aria-hidden="true">
   <defs>
    <radialGradient id="film">
     <stop stop-color="#ce93ff" stop-opacity=".06"/>
     <stop offset=".57" stop-color="#79b5fb" stop-opacity=".16"/>
     <stop offset=".83" stop-color="#ffa8d7" stop-opacity=".4"/>
     <stop offset="1" stop-color="#c6f9ff" stop-opacity=".75"/>
    </radialGradient>
    <linearGradient id="rim" x1="0" y1=".2" x2=".85" y2=".96">
     <stop stop-color="#fff"/><stop offset=".32" stop-color="#83ebff"/>
     <stop offset=".63" stop-color="#c396ff"/><stop offset=".85" stop-color="#ff90c7"/>
     <stop offset="1" stop-color="#ffe8b5"/>
    </linearGradient>
    <g id="bubble">
     <circle r="9.6" fill="url(#film)" stroke="url(#rim)" stroke-width=".85"/>
     <path d="M-7.3-2.4 Q-6.3-6.4 -2-7.4" fill="none" stroke="white" stroke-width="1.65" stroke-linecap="round"/>
     <circle cx="1" cy="-7.6" r=".83" fill="white"/>
     <path d="M-6 4 Q2 10 8 1 Q6 12 -6 4" fill="#ffa1db" opacity=".8"/>
     <path d="M2 8 Q6 7 7 4" fill="none" stroke="#fff7dc" stroke-width="1" stroke-linecap="round"/>
    </g>
   </defs>
   <g transform="translate(16.5 157.6)">
    ${trail.map(([x, y, r], i) => '<use href="#bubble" transform="translate(' + x + " " + y + ") scale(" + r / 10 + ") rotate(" + ((i % 4) * 12 - 18) + ')"/>').join("")}
   </g>
 </svg>`;
}

// Keep the illustration tied to the equipped hull. A missing portrait gets
// a medal instead of substituting a different pilot's signature ship.
function art(r, base) {
  if (!banners.has(r.hull))
    return `<svg class="insignia" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3">
    <path d="M17 7h20l13 24L63 7h20L66 39H34Z"/><circle cx="50" cy="61" r="30"/>
    <path fill="currentColor" stroke="none" d="m50 40 6 14 15 1-12 10 4 15-13-8-13 8 4-15-12-10 15-1Z"/></svg>`;
  return `<img src="${base}${r.hull}.webp" alt="">` + (r.pos === 1 && r.hull === "boba" ? bubbles() : "");
}

function runner(r, base) {
  return `<div class="runner p${r.pos}">${wreath(r.pos)}${art(r, base)}
    <div class="pilot"><b data-fit>${escape(r.pilot)}</b><span data-fit><strong>${escape(r.ship)}</strong> <i>·</i> ${r.trades}</span></div>
    <div class="amount"><b class="${r.loss ? "loss" : ""}">${r.ret}</b><span>${r.usd}</span></div></div>`;
}

export function championHTML({ places, week, final, green }, origin) {
  const [a, ...others] = places;
  const host = new URL(origin).origin;
  const base = host + "/orbit/card/";
  const account = a.size ? ` <i>·</i> ${a.size} account` : "";
  const days = green
    ? `<div class="streak">${"<em></em>".repeat(green)}</div>${more(green, "green day")} <i>·</i> `
    : "";
  return `<!doctype html><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${host}; font-src ${host}; style-src 'unsafe-inline'">
    <link rel="preload" as="image" href="${base}sky.webp">
    <style>${championStyle(base)}</style>
    <main><div class="hero">
      <div class="head"><strong>${logo}<span>ALGO <b>GALACTIC</b></span></strong><i></i><span class="when">${escape(week)}</span></div>
      <div class="ring"></div>${glitter(413, 299, 56, 300, 260, 149)}
      <div class="winner">${art(a, base)}</div>
      <div class="copy">
        <div class="eyebrow">${crown}${final ? "Weekly champion" : "Weekly leader"}<i></i></div>
        <h1 data-fit>${escape(a.pilot)}</h1>
        <div class="sub"><strong data-fit>${escape(a.ship)}</strong>${account}</div>
        <div class="metrics">
          <div><b data-fit class="${a.loss ? "loss" : ""}">${a.ret}</b><small>Return</small></div>
          <div><b data-fit>${a.usd}</b><small>Weekly P&amp;L</small></div>
        </div>
      </div>
      <div class="track">${days}${a.trades}</div>
    </div><div class="places">${others.map((r) => runner(r, base)).join("")}</div></main>`;
}
