import { buildPreview } from '../showroom/build.mjs';
await buildPreview(import.meta.url, 'Boba', {
  name: 'Boba',
  pilot: 'Pandacham88888',
  icon: '<svg viewBox="0 0 24 24"><path d="M4 7h16l-2 14H6zm9 0 2-5h5"/><circle cx="10" cy="13" r="1"/><circle cx="14" cy="17" r="1"/></svg>',
  extra:
    '<button data-camera="aft">Rear</button><button data-camera="pilot">Pilot</button><button id="boost" aria-pressed="false">Boost</button>',
  style: `
  small,#boost{color:#ffacca}
  button[aria-pressed=true]{color:#c0fff6;background:#6be2cb29;box-shadow:inset 0 0 0 1px #82ead666}
  nav button{padding:0 12px}
  @media(max-width:1120px){nav button{padding:0 7px} section button{min-width:29px}}
  @media(max-width:960px){footer{display:grid;grid-template-columns:1fr auto;gap:13px}nav{grid-column:1/-1;position:static;transform:none;justify-self:center}section{grid-column:2;grid-row:1}h1{font-size:32px}}
  @media(max-width:550px){nav button{padding:0 4px;min-width:23px;font-size:11px}nav i,#spin svg{display:none}footer{left:10px;right:10px}}
  @media(max-width:390px){nav button{padding:0 3px;font-size:10px}}
  @media(max-height:480px){button{height:26px}footer{gap:4px}h1{font-size:20px}}
  `,
});
