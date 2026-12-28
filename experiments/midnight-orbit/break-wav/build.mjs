import { buildPreview } from '../showroom/build.mjs';
await buildPreview(import.meta.url, 'BreakWav', {
  name: 'Break.WAV',
  pilot: 'ridingthewave',
  icon: '<svg viewBox="0 0 24 24"><path d="M1 12h3l2-7 3 15 3-18 3 18 3-15 2 7h3"/></svg>',
  extra:
    '<button data-camera="aft">Rear</button><button data-camera="pilot">Rider</button><button id="boost" aria-pressed="false">Boost</button>',
  style: `
  small,#boost{color:#ffbb69}
  button[aria-pressed=true]{color:#c0fff6;background:#6be2cb29;box-shadow:inset 0 0 0 1px #82ead666}
  nav button{padding:0 12px}
  @media(max-width:1120px){nav button{padding:0 7px} section button{min-width:29px}}
  @media(max-width:960px){footer{display:grid;grid-template-columns:1fr auto;gap:13px}nav{grid-column:1/-1;position:static;transform:none;justify-self:center}section{grid-column:2;grid-row:1}h1{font-size:32px}}
  @media(max-width:550px){nav button{padding:0 4px;min-width:23px;font-size:11px}nav i,#spin svg{display:none}footer{left:10px;right:10px}}
  @media(max-width:390px){nav button{padding:0 3px;font-size:10px}}
  @media(max-height:480px){button{height:26px}footer{gap:4px}h1{font-size:20px}}
  `,
});
