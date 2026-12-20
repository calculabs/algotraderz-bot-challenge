import { buildPreview } from '../showroom/build.mjs';
await buildPreview(import.meta.url, 'Glacial-Sovereign', {
  name: 'Glacial Sovereign',
  pilot: 'ChilledAffect',
  icon: '<svg viewBox="0 0 24 24"><path d="M12 1v22M2.47 6.5l19.06 11M2.47 17.5l19.06-11M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3.5-.6L6.4 6M20 14l-3.5.6 1.1 3.4M4 14l3.5.6L6.4 18M20 10l-3.5-.6L17.6 6"/></svg>',
  extra:
    '<button data-camera="aft">Rear</button><i></i><button id="flight" aria-pressed="false" title="Launch or recall six escorts">Launch</button>',
  style: `
 #flight {color:#ffd99c}
 #flight[aria-pressed=true]{background:#e8942f42;box-shadow:inset 0 0 0 1px #ffbb5c99}
 nav button{padding:0 12px}
 h1{font-size:clamp(33px,3.32vw,74px)}
 @media(max-width:1230px){nav button{padding:0 8px}h1{font-size:29px}}
 @media(max-width:1040px){section{position:absolute;bottom:58px;right:0}nav button{padding:0 6px;min-width:25px}h1{font-size:25px}}
 @media(max-width:739px){section{position:static}nav button{padding:0 5px;min-width:22px}footer{gap:14px}nav i{margin:0 2px}#spin svg{display:none}}
 @media(max-width:420px){nav button{font-size:11px;padding:0 4px}h1{font-size:21px}section button{min-width:26px}}
 @media(max-width:355px){nav button{padding:0 3px;font-size:10px}}
 @media(min-width:740px) and (max-width:1040px){section{position:static}section button{min-width:27px}output{min-width:35px}nav button{padding:0 4px;font-size:12px}h1{font-size:23px}}
 @media(max-height:480px){footer{display:flex}section{position:static}nav{position:absolute;bottom:0;left:50%;transform:translateX(-50%)}nav button{padding:0 4px;font-size:11px}section button{min-width:25px}output{min-width:28px}h1{font-size:21px}}
 @media(max-height:480px) and (max-width:650px){footer{display:grid;gap:6px}nav{position:static;transform:none}h1{font-size:19px}button{height:26px}}
 `,
});
