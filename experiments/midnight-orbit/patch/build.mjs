import { buildPreview } from '../showroom/build.mjs';
await buildPreview(import.meta.url, 'Patch', {
  name: 'Patch',
  pilot: 'Pandacham88888',
  icon: '<svg viewBox="0 0 24 24"><path d="M12 21 3 12C-3 4 7-1 12 6 17-1 27 4 21 12Z" fill="currentColor"/></svg>',
  extra: '<button data-camera="aft">Rear</button><button data-camera="belly">Belly</button>',
  style: `
  small,header svg{color:#ffb39e}
  button[aria-pressed=true]{color:#ffe2f6;background:#f26cb129;box-shadow:inset 0 0 0 1px #ffadda66}
  small{font-family:Menlo,monospace;letter-spacing:.12em} small svg{width:14px} output{font-family:Menlo,monospace}
  @media(max-width:1150px){nav button{padding:0 10px}}
  @media(max-width:960px){nav button{padding:0 7px}}
  @media(max-width:470px){nav button{padding:0 4px;min-width:27px}}
  @media(max-width:360px){nav button{font-size:11px;padding:0 2px} small{font-size:8px;letter-spacing:.06em} section button{min-width:28px}#spin svg{display:none}}
  `,
});
