import { buildPreview } from '../showroom/build.mjs';
await buildPreview(import.meta.url, 'EventHorizon', {
  name: 'Event Horizon',
  pilot: 'EverEvolving365',
  icon: '<svg viewBox="0 0 24 24"><path d="M12 2L15 10L23 18L15 15L12 21L9 15L1 18L9 10Z" fill="currentColor"/></svg>',
  extra: '<button data-camera="aft">Rear</button><button data-camera="deck">Deck</button>',
  style: `
  small {color:#7bf9ec}
  small svg {color:#fd66ab}
  button[aria-pressed=true]{background:linear-gradient(115deg,#4dffdf30,#dc59ff25);color:#efffff;box-shadow:inset 0 0 0 1px #b2f8ff4f}
  @media(max-width:1330px){nav button{padding:0 11px}h1{font-size:40px}}
  @media(max-width:1110px){nav button{padding:0 7px}h1{font-size:33px}}
  @media(max-width:960px){section{position:absolute;right:0;bottom:64px}}
  @media(max-width:739px){section{position:static}nav button{padding:0 5px}h1{font-size:clamp(23px,6.8vw,34px)}footer{gap:14px}}
  @media(max-width:438px){nav button{padding:0 4px;min-width:23px}#spin svg{display:none}section button{min-width:27px}}
  @media(max-width:375px){nav button{font-size:11px;padding:0 3px}footer{gap:7px}}
  `,
});
