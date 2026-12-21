import { buildPreview } from '../showroom/build.mjs';
await buildPreview(import.meta.url, 'Aevum', {
  name: 'Aevum',
  pilot: 'EverEvolving365',
  icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="11" ry="3.1" transform="rotate(-32 12 12)"/></svg>',
  extra:
    '<button data-camera="aft">Rear</button><i></i><button data-camera="core">Core</button><button id="boost" aria-pressed="false">Boost</button>',
  style: `
  small,#boost{color:#ffdba3}
  button[aria-pressed=true]{color:#fff;background:#d89a5940;box-shadow:inset 0 0 0 1px #ffe7bb66}
  nav button{padding:0 12px}
  h1{font-size:clamp(28px,3.4vw,65px)}
  @media(max-width:1140px){nav button{padding:0 7px} section button{min-width:29px}}
  @media(max-width:960px){footer{display:grid;grid-template-columns:1fr auto;gap:13px}nav{grid-column:1/-1;position:static;transform:none;justify-self:center}section{grid-column:2;grid-row:1;position:static}}
  @media(max-width:550px){nav button{padding:0 4px;min-width:23px;font-size:11px}nav i,#spin svg{display:none}footer{left:10px;right:10px}}
  @media(max-width:390px){nav button{padding:0 3px;font-size:10px}}
  @media(max-height:480px){button{height:26px}footer{gap:4px}h1{font-size:20px}}
  `,
});
