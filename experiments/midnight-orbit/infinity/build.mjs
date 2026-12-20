import { buildPreview } from '../showroom/build.mjs';
await buildPreview(import.meta.url, 'Frost-Infinity', {
  name: 'Frost Infinity',
  pilot: 'ChilledAffect',
  icon: '<svg viewBox="0 0 24 24"><path d="M12 1v22M2.47 6.5l19.06 11M2.47 17.5l19.06-11M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3.5-.6L6.4 6M20 14l-3.5.6 1.1 3.4M4 14l3.5.6L6.4 18M20 10l-3.5-.6L17.6 6"/></svg>',
  extra:
    '<button data-camera="aft">Rear</button><i></i><button id="flight" aria-pressed="false" title="Align the rings and engage thrusters">Boost</button>',
  style: `
 #flight {color:#ffd99c}
 #flight[aria-pressed=true]{background:#e8942f42;box-shadow:inset 0 0 0 1px #ffbb5c99}
 nav button{padding:0 12px}
 h1{font-size:clamp(33px,3.9vw,74px)}
 @media(max-width:1140px){nav button{padding:0 8px}h1{font-size:34px}}
 @media(max-width:980px){section{position:absolute;bottom:58px;right:0}nav button{padding:0 6px;min-width:25px}h1{font-size:28px}}
 @media(max-width:739px){section{position:static}nav button{padding:0 5px;min-width:22px}footer{gap:14px}nav i{margin:0 2px}#spin svg{display:none}}
 @media(max-width:420px){nav button{font-size:11px;padding:0 4px}h1{font-size:24px}section button{min-width:26px}}
 @media(max-width:355px){nav button{padding:0 3px;font-size:10px}}
 @media(max-height:480px){section{position:absolute}nav{bottom:0}nav button{padding:0 5px}}
 `,
});
