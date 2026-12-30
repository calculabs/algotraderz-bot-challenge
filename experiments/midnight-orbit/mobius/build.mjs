import { bake } from './bake.mjs';
bake();
import { buildPreview } from '../showroom/build.mjs';

await buildPreview(import.meta.url, 'Mobius', {
  name: 'Foldwalker',
  extra:
    '<button data-camera="aft">Rear</button><button data-camera="guardian">Foldwalker</button><button id="boost" aria-pressed="false">Boost</button>',
  style: `
    header svg {color:#bb9cff}
    #boost {color:#d5ff80}
    button[aria-pressed=true] {color:#f2eaff;background:#9763ea42;box-shadow:inset 0 0 0 1px #cca5ff70}
    #boost[aria-pressed=true] {background:#bfff6022;box-shadow:inset 0 0 0 1px #ceff8177}
    nav button{padding:0 10px}
    @media(max-width:1110px){nav button{padding:0 8px}}
    @media(max-width:980px){section{position:absolute;right:0;bottom:62px}}
    @media(max-width:820px){nav button{padding:0 5px}}
    @media(max-width:739px){section{position:static}nav button{padding:0 6px}}
    @media(max-width:500px){body{--pad:9px}nav button{font-size:11px;padding:0 4px;min-width:20px}nav i,#spin svg{display:none}}
    @media(max-width:405px){nav button{font-size:10px;padding:0 3px}}
    @media(max-width:360px){nav button{font-size:9px;padding:0 2px}nav{padding:2px}}
    @media(max-height:480px){section{position:absolute}nav button{font-size:11px;padding:0 5px}}
  `,
});
