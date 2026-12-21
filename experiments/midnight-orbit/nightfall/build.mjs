import { buildPreview } from '../showroom/build.mjs';
await buildPreview(import.meta.url, 'Nightfall', {
  name: 'Nightfall',
  pilot: 'Toko',
  icon: '<svg viewBox="0 0 24 24"><path d="M9 2 3 12 2 20 8 17 12 22 16 17 22 20 21 12 15 2 15 9 9 9Z"/></svg>',
  extra:
    '<button data-camera="aft">Rear</button><i></i><button id="flight" aria-pressed="false">Deploy</button><button id="boost" aria-pressed="false">Boost</button>',
  style: `
  small,#flight,#boost{color:#d6b2ff}
  button[aria-pressed=true]{color:#fff;background:#9954ef47;box-shadow:inset 0 0 0 1px #ca97ff66}
  nav button{padding:0 12px}
  h1{font-size:clamp(28px,3.4vw,65px)}
  @media(max-width:1140px){nav button{padding:0 7px} section button{min-width:29px}}
  @media(max-width:960px){footer{display:grid;grid-template-columns:1fr auto;gap:13px}nav{grid-column:1/-1;position:static;transform:none;justify-self:center}section{grid-column:2;grid-row:1;position:static}}
  @media(max-width:550px){nav button{padding:0 4px;min-width:23px;font-size:11px}nav i,#spin svg{display:none}footer{left:10px;right:10px}}
  @media(max-width:390px){nav button{padding:0 3px;font-size:10px}}
  @media(max-height:480px){button{height:26px}footer{gap:4px}h1{font-size:20px}}
  `,
});
