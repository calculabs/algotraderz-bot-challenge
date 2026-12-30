// The bot, hangar and all renderers share this catalogue. A class is a pilot's
// cosmetic choice, never a deduction about their actual trading strategy.
export const hulls = {
  interceptor: ['Interceptor', 'Scalper', 'Compact hull with forked, forward-swept wingtips.'],
  vanguard: ['Vanguard', 'Trend follower', 'A long nose, small forewings and upswept crescent tips.'],
  phantom: ['Phantom', 'Mean reversion', 'Low manta wings with curved edges and raised tips.'],
  titan: ['Titan', 'Position trader', 'Broad armored shoulders and four engines.'],
  spectre: ['Spectre', 'Breakout', 'Three racing points with twin outer fins.'],
  oracle: ['Oracle', 'Adaptive', 'A tilted induction halo between curved sensor blades.'],
};
// Signature models can be displayed publicly. Keep them out of the hashed
// default pool, public slash-command choices and standard hull exporter.
export const frostOwner = '406645256063418383';
export const frostHull = 'frost-helix';
export const infinityHull = 'frost-infinity';
export const sovereignHull = 'glacial-sovereign';
export const sedoniaHull = 'sedonia';
const iceHulls = [frostHull, infinityHull, sovereignHull, sedoniaHull];
export const isIceHull = hull => iceHulls.includes(hull);
export const icePaint = (hull, key) => key === 'engine' || (key === 'canopy' && hull !== sovereignHull);
export const waveOwner = '512516249507463169';
export const waveHull = 'break-wav';
export const snailHull = 'snailboat';
export const tokoOwner = '277537751325343752';
export const nightfallHull = 'nightfall';
export const nightwatchOwner = '1071245860677099571';
export const nightwatchHull = 'nightwatch';
export const mochiOwner = '508582337156612096';
export const mochiHull = 'mochi';
export const patchHull = 'patch';
export const bobaHull = 'boba';
const pandaHulls = [mochiHull, patchHull, bobaHull];
export const pandaDefault = slot => pandaHulls[slot - 1] ?? mochiHull;
export const isPandaHull = hull => pandaHulls.includes(hull);
export const aevumHull = 'aevum';
export const mobiusHull = 'mobius';
export const fixedFinish = hull => hull === mobiusHull || hull === waveHull || hull === snailHull || isPandaHull(hull) || hull === nightwatchHull || hull === nightfallHull || hull === aevumHull;
export const evolvingOwner = '854502644382695425';
export const afterglowHull = 'afterglow';
export const validCloudIntensity = (value) => Number.isInteger(value) && value >= 0 && value <= 10;
// Reuse the saved paint channels. Stealthscape's accent and lights color the two cloud layers.
export const afterglowDefault = {
  hull: afterglowHull, primary: 'midnight', accent: 'solar', lights: 'graphite',
  canopy: 'violet', engine: 'rose', underbelly: 'plum', cloudIntensity: 4,
};
export const zandoHull = 'zandobot';
export const isZandobot = (owner, url) =>
  owner == null && url === 'https://calculabs.github.io/algotraderz-bot-challenge/share.html?feed=zandobot';
export const horizonFinish = 'event-horizon';
export const defaultFinish = horizonFinish;
export const horizonDefault = {
  hull: zandoHull, finish: defaultFinish, primary: 'midnight', accent: 'cobalt',
  underbelly: 'midnight-steel', canopy: 'smoke', engine: 'iris', lights: 'ice',
};
const aevumDefault = {
  hull: aevumHull, finish: defaultFinish, primary: 'pearl', accent: 'solar',
  underbelly: 'midnight-steel', canopy: 'violet', engine: 'solar', lights: 'lagoon',
};
export const evolvingDefault = slot => ({ ...(slot === 1 ? aevumDefault : horizonDefault) });
export const finishes = {
  [horizonFinish]: ['Event Horizon'],
  mercury: ['Liquid Mercury', 5],
  signature: ['Signature', 1],
  titanium: ['Black Titanium', 2],
  oil: ['Oil Slick', 3],
  carbon: ['Forged Carbon', 4],
  original: ['Original', 0],
};
export const catalog = {
  ...hulls,
  [waveHull]: ['BREAK.WAV', 'Signature AlgoShip', 'ridingthewave’s hydrofoil surfs a turquoise wave. Tap Boost to barrel roll and trace a waveform in the wake. Fixed finish.'],
  [snailHull]: ['Snailboat', 'Signature AlgoShip', 'A pearl shell, vinyl shades and a shimmering wake. Boost to call four companions out of the bubbles. Fixed finish.'],
  [aevumHull]: ['Aevum', 'Signature AlgoShip', 'A city of pearl and gold built around a black hole. Boost sends a wave of light through the city. Fixed finish.'],
  [zandoHull]: ['Event Horizon', 'Signature AlgoShip', 'Swept wings, twin ion wakes and a rounded aft deck.'],
  [mobiusHull]: ['Foldwalker', 'Signature AlgoShip', 'A single twisted loop. Hover or boost to meet the pilot’s gaze and leave an aurora in your wake. Fixed finish.'],
  [afterglowHull]: ['Stealthscape', 'Signature AlgoShip', 'Liquid wings, rolling clouds and twin comet trails.'],
  [nightfallHull]: ['Nightfall', 'Signature AlgoShip', 'Toko’s obsidian carrier with violet ion drives. Deploy three interceptors from its forward hangar. Fixed finish.'],
  [nightwatchHull]: ['Nightwatch', 'Signature AlgoShip', 'PhantomStiX’s swept wings, smoked canopy and triple red optics. Fixed black and red finish.'],
  [mochiHull]: ['Mochi', 'Signature AlgoShip', 'Pandacham’s pink panda with a bubble cockpit, neon ears and a fluffy tail. Fixed pink finish.'],
  [patchHull]: ['Patch', 'Signature AlgoShip', 'Pandacham’s stitched plush panda with button eyes, a wind-up key and spinning turbines. Fixed finish.'],
  [bobaHull]: ['Boba', 'Signature AlgoShip', 'Pandacham’s bubble tea ship. Boost makes the pilot smile and sends pearls flying from the spinning straw. Fixed finish.'],
  [infinityHull]: ['Frost Infinity', 'Signature AlgoShip', 'Twin rings orbit a crystal core. Boost aligns the rings for flight.'],
  [sovereignHull]: ['Glacial Sovereign', 'Signature AlgoShip', 'An ice carrier with a gold spiral deck. Launch six escorts from its AlgoShip viewer.'],
  [sedoniaHull]: ['Sedonia', 'Signature AlgoShip', 'A city of ice with five pairs of crystal crescents. Boost to launch three shuttles.'],
  [frostHull]: ['Frost Helix', 'Signature AlgoShip', 'ChilledAffect’s crystal spirals and gold trim. Choose a canopy and engine color.'],
};
const afterglowFleet = { ...hulls, [mobiusHull]: catalog[mobiusHull], [afterglowHull]: catalog[afterglowHull] };
const waveFleet = { ...hulls, [waveHull]: catalog[waveHull], [snailHull]: catalog[snailHull] };
const tokoFleet = { ...hulls, [nightfallHull]: catalog[nightfallHull] };
const nightwatchFleet = { ...hulls, [nightwatchHull]: catalog[nightwatchHull] };
const mochiFleet = { ...hulls, ...Object.fromEntries(pandaHulls.map(k => [k, catalog[k]])) };
const frostFleet = { ...hulls, ...Object.fromEntries(iceHulls.map(k => [k, catalog[k]])) };
const evolvingFleet = { ...hulls, [aevumHull]: catalog[aevumHull], [zandoHull]: catalog[zandoHull] };
export const hullsFor = (owner, url) =>
  owner === waveOwner ? waveFleet :
  isZandobot(owner, url) ? afterglowFleet : owner === frostOwner ? frostFleet : owner === mochiOwner ? mochiFleet :
  owner === evolvingOwner ? evolvingFleet : owner === nightwatchOwner ? nightwatchFleet : owner === tokoOwner ? tokoFleet : hulls;
export const paints = {
  pearl: '#d4d6d5',
  graphite: '#39414e',
  cobalt: '#48648c',
  ice: '#91b4c6',
  lagoon: '#4f8983',
  iris: '#857ca5',
  rose: '#a86471',
  ember: '#bc704d',
  solar: '#c5a370',
};
// The second row mirrors the neutral, cool and warm families above it.
const darkPaints = {
  gunmetal: '#414448',
  obsidian: '#17191f',
  midnight: '#16294c',
  petrol: '#1c414e',
  spruce: '#183c34',
  plum: '#392947',
  oxblood: '#551f2c',
  bronze: '#5a3625',
  olive: '#404128',
};
const canopyTints = {
  silver: '#99a7b7',
  smoke: '#242329',
  sapphire: '#224e9b',
  ocean: '#103849',
  jade: '#197362',
  violet: '#674696',
  garnet: '#932f51',
  copper: '#b15c31',
  amber: '#ca943c',
};
export const jets = {
  ice: '#99c9e3',
  lagoon: '#79c2b3',
  iris: '#ac9acc',
  rose: '#d38b9a',
  solar: '#e3ac75',
};
export const lights = { pearl: paints.pearl, graphite: paints.graphite, ...jets };
export const options = {
  hull: hulls,
  primary: { ...paints, ...darkPaints },
  accent: paints,
  underbelly: {
    'midnight-steel': '#34455f',
    'brushed-titanium': '#929da8',
    'brushed-copper': '#bb8063',
    ...darkPaints,
  },
  canopy: canopyTints,
  lights,
  engine: jets,
};
export const titleCase = (s) => s.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');

export function designOf(row) {
  // Resolve pre-swap saves and cached fleet snapshots without rewriting either
  // pilot's roster entry. Preserve explicit standard hull choices.
  const seed = isZandobot(row.owner, row.url);
  if (seed && (!row.ship?.hull || row.ship.hull === zandoHull)) {
    return { ...afterglowDefault, cloudIntensity: 2 };
  }
  if (row.owner === evolvingOwner && row.ship?.hull === afterglowHull) return evolvingDefault(row.slot);
  if (seed && row.ship.hull === mobiusHull) {
    return { hull: mobiusHull, primary: 'midnight', accent: 'iris', lights: 'lagoon',
      canopy: 'violet', engine: 'lagoon', underbelly: 'midnight-steel' };
  }
  if (seed && row.ship.hull === afterglowHull) {
    const design = { ...afterglowDefault };
    if (validCloudIntensity(row.ship.cloudIntensity)) design.cloudIntensity = row.ship.cloudIntensity;
    for (const key of ['primary', 'accent', 'lights', 'canopy', 'engine']) {
      const value = row.ship[key];
      if (typeof value === 'string' && Object.hasOwn(options[key], value)) design[key] = value;
    }
    return design;
  }
  let hash = 0;
  for (const c of row.url || row.name || '') hash = (Math.imul(hash, 31) + c.codePointAt(0)) >>> 0;
  const classes = Object.keys(hulls);
  const hull = classes[(hash >>> 10) % classes.length];
  const [primary, accent, engine] = {
    interceptor: ['pearl', 'ice', 'ice'],
    vanguard: ['pearl', 'ember', 'solar'],
    phantom: ['graphite', 'iris', 'iris'],
    titan: ['ember', 'graphite', 'solar'],
    spectre: ['cobalt', 'solar', 'ice'],
    oracle: ['lagoon', 'pearl', 'lagoon'],
  }[hull];
  const design = { hull, primary, accent, underbelly: 'midnight-steel', canopy: 'ocean', engine };
  for (const key of Object.keys(options)) {
    const value = row.ship?.[key];
    if (typeof value === 'string' && Object.hasOwn(options[key], value)) design[key] = value;
  }
  if (row.owner === evolvingOwner) {
    if (row.ship?.hull === zandoHull) design.hull = zandoHull;
    if (row.ship?.hull === aevumHull) Object.assign(design, aevumDefault);
    const finish = row.ship?.finish;
    design.finish = typeof finish === 'string' && Object.hasOwn(finishes, finish) ? finish : defaultFinish;
  }
  if (row.owner === waveOwner && row.ship?.hull === waveHull) {
    Object.assign(design, { hull: waveHull, primary: 'pearl', accent: 'lagoon', lights: 'solar', engine: 'lagoon', canopy: 'amber', underbelly: 'obsidian' });
  }
  if (row.owner === waveOwner && row.ship?.hull === snailHull) {
    Object.assign(design, { hull: snailHull, primary: 'pearl', accent: 'lagoon', lights: 'iris', engine: 'lagoon', canopy: 'violet', underbelly: 'petrol' });
  }
  if (row.owner === tokoOwner && row.ship?.hull === nightfallHull) {
    Object.assign(design, { hull: nightfallHull, primary: 'obsidian', accent: 'graphite', lights: 'iris', engine: 'iris', canopy: 'violet', underbelly: 'gunmetal' });
  }
  if (row.owner === nightwatchOwner && row.ship?.hull === nightwatchHull) {
    Object.assign(design, { hull: nightwatchHull, primary: 'obsidian', accent: 'graphite', lights: 'rose', engine: 'rose', canopy: 'smoke', underbelly: 'gunmetal' });
  }
  if (row.owner === mochiOwner && isPandaHull(row.ship?.hull)) {
    Object.assign(design, { hull: row.ship.hull, primary: 'pearl', accent: 'rose', lights: 'rose', engine: 'rose', canopy: 'garnet', underbelly: 'plum' });
  }
  if (row.owner === frostOwner && isIceHull(row.ship?.hull)) {
    Object.assign(design, { hull: row.ship.hull, primary: 'ice', accent: 'pearl', lights: 'ice', underbelly: 'midnight-steel' });
  }
  // Older designs used the engine tint on the hull. Preserve that initial look
  // before the editor or /ship changes either channel independently.
  design.lights ??= design.engine;
  return design;
}

export const craftKey = (row) => [row.name, row.url, row.ship, row.record?.wins, row.record?.best];
export const recordKey = (row) => JSON.stringify([row.owner ?? null, row.url]);

// Only compare successive, valid weekly observations. Day tabs and ranking
// changes reuse the event timestamp so switching views cannot replay a trade.
export function trackFlights(data, previous, now = Date.now()) {
  const prior = new Map(
    previous?.week.start === data.week.start ? previous.rows.map((r) => [recordKey(r), r.flight]) : [],
  );
  for (const row of data.rows) {
    const old = prior.get(recordKey(row));
    if (row.source === 'error') {
      row.flight = old;
      continue;
    }
    const { trades, pnl, mfe } = row.overall;
    const peak = Math.max(0, old?.peak ?? 0, mfe ?? pnl, pnl);
    const newTrade = old && trades > old.trades;
    row.flight = {
      trades,
      peak,
      ignition: newTrade ? now : old?.ignition,
      pulse: newTrade && peak > old.peak ? now : old?.pulse,
    };
  }
}

// One record per account, idempotent across Friday cron retries. The maximum
// streak unlocks the paint permanently, even after the streak ends.
export function awardWeek(records, rows, winner, week) {
  const next = { ...records };
  for (const row of rows) {
    if (!row.url || !row.overall?.trades || row.source === 'error') continue;
    const key = recordKey(row),
      last = next[key];
    if (last?.week >= week) continue;
    const won = row === winner;
    const days = (Date.parse(week) - Date.parse(last?.week)) / 86400000;
    const streak = won ? 1 + (Math.round(days) === 7 ? last.streak : 0) : 0;
    next[key] = {
      week,
      weeks: (last?.weeks ?? 0) + 1,
      wins: (last?.wins ?? 0) + Number(won),
      streak,
      best: Math.max(last?.best ?? 0, streak),
    };
  }
  return next;
}
