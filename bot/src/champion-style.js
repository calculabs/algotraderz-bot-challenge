export const championStyle = (base) => `
@font-face{font-family:Race;src:url(${base}barlow-condensed-extrabold-italic.ttf)}
:root{--mint:#78f3ca;--sky:url(${base}sky.webp);--gold:#ffda79;--mono:"SFMono-Regular",Menlo,monospace}
*{box-sizing:border-box}
body{margin:0;background:#080e20;font:16px/1.25 -apple-system,BlinkMacSystemFont,Arial,sans-serif;color:#f6f8ff;font-variant-numeric:tabular-nums}
main{position:relative;width:600px;overflow:hidden}
img{display:block;object-fit:contain}
h1{margin:0}
.head,.head strong,.metrics,.eyebrow,.track,.streak,.runner{display:flex;align-items:center}
.head{height:51px;position:relative;z-index:4;padding:0 25px;gap:16px;color:#d4dff4}
.head strong{gap:8px;font-weight:750;color:#e0f6ff;font-size:12px;letter-spacing:2.3px}
.head strong b{color:#a7ccec;font-weight:500}
.head svg{width:30px;color:#9fddff}
.head>i{flex:1;height:1px;background:linear-gradient(90deg,#b3d3f843,transparent 95%)}
.when{font:600 12px var(--mono);letter-spacing:.7px;color:#ccdbed}
.glitter{position:absolute;top:0;left:0;width:600px}
.hero{position:relative;overflow:hidden;height:335px;background:linear-gradient(90deg,#060c1e 0%,#080f24ad 35%,transparent 68%),radial-gradient(ellipse 40% 64% at 79% 51%,#ffa11c78,#ff87612d 42%,transparent 77%),var(--sky) 55% 100%/cover}
.hero::after{content:"";height:1px;position:absolute;inset:auto 0 0;background:linear-gradient(90deg,#d39d5247 0%,#ffdc80 30%,#fdf2bc 67%,#cf893e80 100%);box-shadow:0 -1px 9px #ffb1477d}
.ring{position:absolute;width:304px;height:144px;top:112px;left:301px;transform:rotate(-24deg);border-radius:50%;border:1.5px solid #ffe99cc7;box-shadow:0 0 9px 1px #ffae4594,inset 0 0 9px #ffc5577a}
.ring:before,.ring:after{position:absolute;content:"";border-radius:50%;inset:-10px -12px;border:1px solid #ffc86785}
.ring:after{inset:9px;border-style:dashed;opacity:.65}
.winner{position:absolute;top:79px;right:-7px;width:312px;filter:drop-shadow(1px 7px 9px #170c20a8) drop-shadow(0 0 13px #ffb45260)}
.winner img{width:100%}
.bubbles{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 0 3px #9fd8ff52)}
.copy{position:relative;padding:21px 0 0 28px}
.eyebrow{gap:9px;text-transform:uppercase;font-size:13px;font-weight:750;letter-spacing:2px;color:var(--gold)}
.crown{width:26px;filter:drop-shadow(0 0 8px #ffbb385a)}
.eyebrow i{width:25px;height:11px;transform:skew(-28deg);background:repeating-linear-gradient(90deg,currentColor 0 4px,transparent 4px 7px);mask-image:linear-gradient(90deg,black,transparent)}
h1{font:45px/1.04 Race;text-transform:uppercase;letter-spacing:-.5px;text-shadow:0 4px 10px #030618;margin:11px 0 8px -1px}
.sub{display:flex;align-items:center;gap:7px;font-size:15px;color:#dce4f6;font-weight:500}
.sub strong{font:32px/1 Race;text-transform:uppercase;letter-spacing:1.2px;color:var(--gold);text-shadow:0 1px 9px #ffb4393d}
.sub i,.runner i,.track i{font-style:normal;color:#8195b6;margin:0 3px}
.metrics{margin-top:17px;gap:14px;align-items:flex-end}
.metrics div{position:relative}
.metrics div+div{padding-left:14px}
.metrics div+div:before{content:"";position:absolute;height:71%;bottom:5%;width:1px;left:0;background:#b2ceff45}
.metrics b{display:block;font:46px/.98 Race;color:var(--mint);letter-spacing:-.5px}
.metrics div+div b{font-size:34px;color:white}
.metrics small{display:block;margin-top:6px;font:bold 12px/1.1 var(--mono);color:#b0c2e0;letter-spacing:1.35px;text-transform:uppercase}
.track{position:absolute;bottom:27px;left:28px;gap:5px;font-size:14px;font-weight:540;color:#e5ecf7}
.streak{gap:3px;margin:0 6px 0 1px}
.streak em{width:6px;height:12px;transform:skew(-19deg);background:var(--mint);box-shadow:0 0 11px #75ffd641}
.p2{--tint:158,200,255;--metal:#d0e6ff}
.p3{--tint:255,143,87;--metal:#ffb382}
.places{background:linear-gradient(108deg,#161f34,#0a1121 85%);padding:0 24px 0 20px}
.runner{height:88px;position:relative;gap:7px}
.runner+.runner{border-top:1px solid #bfdfff26}
.medal{position:relative;width:53px;color:var(--metal);flex:none;display:grid;place-items:center;height:46px}
.medal svg{width:100%;position:absolute;inset:0}
.medal b{font:32px/1 Race;margin-top:-1px}
.runner img{width:116px;filter:drop-shadow(0 2px 9px rgba(var(--tint),.22))}
.runner .pilot{margin-left:9px}
.runner .pilot b{font-size:20px;letter-spacing:-.5px;display:block;line-height:1.45}
.runner .pilot span{font-size:14px;color:#b7c8e1;font-weight:500}
.runner .pilot strong{color:var(--metal)}
.amount{margin-left:auto;text-align:right}
.amount b{display:block;font:32px/1.18 Race;color:var(--mint)}
.amount span{font-size:15px;color:#d3dfef;font-weight:570}
h1,.sub,.metrics,.pilot b,.pilot span{white-space:nowrap}
h1{width:307px;line-height:46.8px}
.sub{height:32px;width:282px}
.sub strong{max-width:149px}
.metrics{width:265px;height:64px}
.metrics b{white-space:nowrap}
.metrics div{min-width:0}
.metrics small{white-space:nowrap}
.metrics .loss,.amount .loss{color:#ff98b1}
.runner .pilot{flex:1;min-width:0}
.runner .pilot span{display:block}
.amount{flex:none}
.runner img{flex:none}
.insignia{width:100%;height:183px;color:var(--gold)}
.runner .insignia{width:116px;height:63px;color:var(--metal)}
`;
