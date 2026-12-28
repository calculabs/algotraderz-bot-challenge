// Shared layout for all /orbit attachments. Dimensions follow a 600px card at 2x.
export const css = `
@font-face{font-family:Race;src:url(barlow-condensed-extrabold-italic.ttf)}
:root{color-scheme:dark;--dim:#acb5c7;--mint:#70efd0;--cyan:#8ce7ff;--pink:#ff98b1;--edge:#ffffff18;--mono:ui-monospace,Menlo,monospace}
*{box-sizing:border-box}
body{margin:0;background:#10182a;color:#f5f6fa;font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}
h2{margin:0}
svg{vertical-align:middle;flex-shrink:0}
.between,.tag{display:flex;align-items:center}
.between{justify-content:space-between}
.tag,.head,.k,.bar small{font:700 11px/1.3 var(--mono);text-transform:uppercase;letter-spacing:.11em}
.card{border-radius:12px;overflow:hidden;background:linear-gradient(110deg,#111b2c,#0b1020);border:1px solid #43506b;container-type:inline-size}
.hero,.duo{position:relative;isolation:isolate;background:linear-gradient(95deg,#080d1f 2%,#080f23ba 42%,transparent 85%),url(sky.webp) center bottom/cover;padding:4.2% 4.5%;min-height:32cqw;display:flex;flex-direction:column;justify-content:center}
.hero img{z-index:-1;width:55%;position:absolute;right:-1%;top:50%;transform:translateY(-49%);filter:drop-shadow(0 0 17px #4fbfff55)}
.tag{color:var(--cyan);gap:6px;font-size:clamp(9px,1.8cqw,12px);letter-spacing:.15em}
.tag svg{width:1.25em;height:1.25em}
.hero h2,.duo h2,.metric{font:normal 7.25cqw/1 Race;text-transform:uppercase;margin:1.1cqw 0 .8cqw;text-shadow:0 2px 12px #050b19}
.hero h2{max-width:58%;overflow-wrap:anywhere}
.ship{color:#d3dbee;font-weight:520;font-size:clamp(11px,2.45cqw,16px)}
.hero .score{margin-top:2.3cqw;display:flex;align-items:center;gap:2.2cqw;font:600 clamp(11px,2.6cqw,18px) var(--mono)}
.score b{font:normal 5cqw/1 Race}
.gain{color:var(--mint)}
.loss{color:var(--pink)}
.muted{color:#98a8c5}
.gold{color:#ffcf79}
.line{font-size:clamp(11px,2.3cqw,15px);padding:2.3% 4.5%;border-bottom:1px solid #8bb4ff29;color:#dce6fc;background:#28395855}
.line b{color:var(--cyan)}
.body{padding:1% 4.5% 1.4%}
.leader,.head{display:grid;grid-template-columns:6% 40% 19% 23% 12%;width:100%;align-items:center;text-align:right;padding:0;line-height:1.15;font-variant-numeric:tabular-nums}
.head,.k,.bar small,.time{color:#aab8d3;font-size:clamp(9px,1.85cqw,11px);letter-spacing:.07em}
.head{padding:2% 0 1.8%}
.head span:nth-child(-n+2){text-align:left}
.active{color:var(--cyan)}
.leader{border-top:1px solid var(--edge);font-size:clamp(11px,2.46cqw,16px);font-weight:600;min-height:7.3cqw}
.rank{font:normal 3.7cqw Race;text-align:left;color:#aabeed}
.n{display:flex;align-items:center;text-align:left;gap:1.1cqw;min-width:0}
.n img{width:8.2cqw}
.n span{text-overflow:ellipsis;overflow:hidden;white-space:nowrap}
.foot{border-top:1px solid var(--edge);padding:2% 4.5%;font:600 clamp(9px,1.7cqw,11px) var(--mono);color:#a6b2cc;text-transform:uppercase;letter-spacing:.04em;display:flex;justify-content:space-between;align-items:center;gap:5px}
.foot span:first-child{color:#bed9ee}
.summary{display:grid;grid-template-columns:repeat(3,1fr);padding:3% 0}
.summary>div{padding:0 3.7cqw;border-right:1px solid var(--edge)}
.summary>div:last-child{border:none}
.metric{font-size:4.45cqw;display:block}
.fuel{padding:2.8% 4%;border-block:1px solid var(--edge);font-size:clamp(11px,2.25cqw,14px)}
.gauge{height:8px;background:#25344d;position:relative;margin:10px 0;border-radius:2px;overflow:hidden;mask:repeating-linear-gradient(to right,black 0 calc(5% - 2px),transparent 0 5%)}
.gauge i{display:block;height:100%;background:currentColor}
.bars{display:flex;gap:1.5%;margin:1.7% 0}
.bar{flex:1;min-width:0;display:grid;gap:6px}
.bar b{font:600 clamp(9px,1.8cqw,13px) var(--mono)}
.bar i{height:4px;border-radius:5px;background:currentColor;min-width:2px}
.sessions{padding:2% 4%}
.duo{display:grid;grid-template-columns:1fr 1fr;background:linear-gradient(113deg,#2d91ca44 49.8%,#b254e845 50%),url(sky.webp) center/cover;padding:2% 0 3%;text-align:center}
.duo img{width:90%;margin:0 auto;display:block}
.duo div:first-child img{transform:scaleX(-1)}
.duo h2{font-size:5.3cqw;margin:0}
.duo>b{position:absolute;left:50%;top:34%;transform:translate(-50%,-50%);font:italic 800 4.6cqw system-ui;text-shadow:0 0 16px black}
.vsrow{display:grid;grid-template-columns:1fr 1.3fr 1fr;align-items:center;text-align:center;border-bottom:1px solid var(--edge);padding:1.35% 0;font-weight:650;font-size:clamp(12px,2.9cqw,18px);font-variant-numeric:tabular-nums}
.vsrow:last-child{border:0}
.fleet{display:grid;grid-template-columns:repeat(3,1fr);padding:1% 2% 2%}
.fleet div{display:grid;justify-items:center;align-items:center;padding:2%;font-size:clamp(11px,2.25cqw,15px);font-weight:600}
.fleet img{width:68%}
.fleet div:hover{background:#ffffff0d}
.fleet small{color:#b5c3dc}
.hero h2,.duo h2,.ship,.fleet div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.duo{grid-template-columns:repeat(2,minmax(0,1fr))}
.duo h2{padding:0 5%}
.line,.ship{overflow-wrap:anywhere}
.leader .rank.first{color:#ffd492}
.leader .rank.third{color:#e3ae96}
.leader .n{padding-right:3px}
.leader>span:nth-child(4){font-size:2.35cqw}
.leader .status{grid-column:3 / -1;color:var(--dim)}
.fleet div{text-align:center}
.fleet img{display:block;margin:auto}
.fleet small{display:block;overflow:hidden;text-overflow:ellipsis}
.placeholder{color:#8ce7ff;display:inline-block;width:8.2cqw;text-align:center}
.hero .placeholder,.duo .placeholder{width:40%;font-size:70px}
.hero .placeholder{position:absolute;right:4%}
.gauge{display:flex}
.bar{grid-template-columns:minmax(0,1fr)}
`;
