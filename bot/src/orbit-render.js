import puppeteer from "@cloudflare/puppeteer";
import { cardHTML } from "./orbit-card.js";

// Capture the whole card at double resolution, including the rows below the fold.
export async function capture(page, html) {
  page.setDefaultTimeout(6500);
  await page.setViewport({ width: 600, height: 160, deviceScaleFactor: 2 });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    if (!document.fonts.check("48px Race")) throw Error("Display font unavailable");
    const sky = new Image();
    sky.src = document.querySelector('link[as="image"]')?.href ?? "sky.webp";
    await Promise.all([...document.images, sky].map(img => img.decode()));
    // Keep long names and unusual dollar amounts on a single line.
    for (const el of document.querySelectorAll("[data-fit],h2,.n span,.bar b,.leader>span:nth-child(4)")) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (el.scrollWidth > el.clientWidth && el.clientWidth)
        el.style.fontSize = Math.max(10, size * el.clientWidth / el.scrollWidth * .99) + "px";
    }
    // Flex items can redistribute width after their neighbours shrink. Account
    // for that second layout and the display font's fixed letter spacing.
    for (const el of document.querySelectorAll("[data-fit]")) {
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (el.scrollWidth > el.clientWidth && el.clientWidth)
        el.style.fontSize = Math.max(10, size * el.clientWidth / el.scrollWidth * .95) + "px";
    }
  });
  return page.screenshot({ type: "png", fullPage: true });
}

// Keep only our own remote session available during a burst of button clicks.
// Never borrow another app's browser. Each render uses its own page.
async function screenshot(binding, html, cache, origin) {
  const key = origin + "/_orbit/browser";
  const session = await cache?.match(key).catch(() => null);
  const prior = session && await puppeteer.connect(binding, await session.text()).catch(() => null);
  const browser = prior || await puppeteer.launch(binding, { keep_alive: 25000 });
  try {
    const page = await browser.newPage();
    try {
      return await capture(page, html);
    } finally {
      await page.close();
    }
  } finally {
    if (!cache) await browser.close();
    else {
      const id = browser.sessionId();
      await browser.disconnect();
      await cache.put(key, new Response(id, { headers: { "cache-control": "max-age=20" } })).catch(() => {});
    }
  }
}

export async function renderCard(view, origin, binding, render = screenshot) {
  return renderHTML(cardHTML(view, origin), origin, binding, render);
}

export async function renderHTML(html, origin, binding, render = screenshot) {
  const cache = globalThis.caches?.default;
  // HTML includes the source timestamp, scores, displayed page and asset origin.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(html));
  const key = origin + "/_orbit/cards/" + Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
  const hit = await cache?.match(key).catch(() => null);
  if (hit) return hit.blob();
  const image = new Blob([await render(binding, html, cache, origin)], { type: "image/png" });
  if (cache) await cache.put(key, new Response(image, { headers: { "cache-control": "max-age=120" } })).catch(() => {});
  return image;
}

// Explicitly replace attachments on every edit. Keep the accessible summary
// in the media description and the real Discord controls outside the artwork.
export function upload(message, image) {
  const [card, ...controls] = message.components;
  const description = card.components.map(c => c.content).filter(Boolean).join("\n")
    .replace(/[*`#]/g, "").replace(/<t:\d+:\w>/g, "").trim().slice(0, 1000);
  const filename = "orbit.png";
  const data = {
    ...message, attachments: [{ id: 0, filename, description }],
    components: [{ type: 12, items: [{ media: { url: "attachment://" + filename }, description }] }, controls.at(-1), ...controls.slice(0, -1)]
  };
  return attachPNG(data, image);
}

export function attachPNG(data, image) {
  const body = new FormData();
  body.append("payload_json", JSON.stringify(data));
  body.append("files[0]", image, data.attachments[0].filename);
  return body;
}
