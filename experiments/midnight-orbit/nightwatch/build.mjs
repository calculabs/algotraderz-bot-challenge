import { buildPreview } from '../showroom/build.mjs';
await buildPreview(import.meta.url, 'Nightwatch', {
  name: 'Nightwatch',
  pilot: 'PhantomStiX',
  icon: '<svg viewBox="0 0 24 24"><path d="M12 1 16 8 23 5 18 15 14 14 12 22 10 14 6 15 1 5 8 8Z" fill="currentColor"/></svg>',
  extra: '<button data-camera="aft">Rear</button>',
  style: `
    small {color:#ff9796}
    small svg {color:#ff3442}
    button[aria-pressed=true]{background:#d0304144;color:#fff;box-shadow:inset 0 0 0 1px #ff697b77}
    @media(max-width:1160px){nav button{padding:0 11px}h1{font-size:40px}}
    @media(max-width:970px){nav button{padding:0 7px}h1{font-size:33px}section{position:absolute;right:0;bottom:64px}}
    @media(max-width:739px){section{position:static}nav button{padding:0 7px}h1{font-size:clamp(23px,7.2vw,34px)}footer{gap:14px}}
    @media(max-width:438px){nav button{padding:0 4px;min-width:23px}#spin svg{display:none}section button{min-width:27px}}
    @media(max-width:375px){nav button{font-size:11px;padding:0 3px}footer{gap:7px}}
    @media(max-height:480px){section{position:absolute}}
  `,
});
