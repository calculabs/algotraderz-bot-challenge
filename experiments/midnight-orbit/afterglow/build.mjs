import { buildPreview } from '../showroom/build.mjs';
import { afterglowHull, catalog } from '../../../src/fleet.mjs';
const [name] = catalog[afterglowHull];
await buildPreview(import.meta.url, name, {
  name,
  pilot: 'Zandobot',
  icon: '<svg viewBox="0 0 24 24"><path d="M2 16h20M6 20h12M6 16a6 6 0 0 1 12 0M12 2v4M3 6l3 3m15-3-3 3"/></svg>',
  extra: '<button data-camera="aft">Rear</button><button data-camera="belly">Belly</button>',
  style: `
  small,header svg {color:#ffca95}
  button[aria-pressed=true]{color:#fff0da;background:#fc987229;box-shadow:inset 0 0 0 1px #ffbd8366}
  small{font-family:Menlo,monospace;letter-spacing:.12em}
  @media(max-width:1150px){nav button{padding:0 10px}}
  @media(max-width:995px){nav button{padding:0 6px} h1{font-size:34px}}
  @media(max-width:470px){nav button{padding:0 4px;min-width:27px}}
  @media(max-width:380px){nav button{font-size:11px;padding:0 2px} small{font-size:8px;letter-spacing:.06em} h1{font-size:27px} section button{min-width:28px}#spin svg{display:none}}
  `,
});
