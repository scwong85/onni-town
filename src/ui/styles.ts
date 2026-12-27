import lilita from '../assets/fonts/lilita-one-400.woff2?url';
import nunito600 from '../assets/fonts/nunito-600.woff2?url';
import nunito800 from '../assets/fonts/nunito-800.woff2?url';

// Lilita One (chunky, for headings, buttons and numbers) and Nunito (rounded, for everything else): a playful pair.
// Lilita One has one weight, declared across the range so the browser never fakes a bold.
const FONTS = `
@font-face { font-family:'Lilita One'; font-style:normal; font-weight:400 900; font-display:swap; src:url(${lilita}) format('woff2'); }
@font-face { font-family:'Nunito'; font-style:normal; font-weight:400 600; font-display:swap; src:url(${nunito600}) format('woff2'); }
@font-face { font-family:'Nunito'; font-style:normal; font-weight:700 900; font-display:swap; src:url(${nunito800}) format('woff2'); }
`;

const CSS = `
body { font-family:var(--body); }
button, input, select, textarea { font-family:inherit; }
:root {
  /* Graphics PR 4: the colour tokens. UI files use these, not hexes. */
  --paper:#fffaf2; --paper-2:#f6efe3; --ink:#33415c; --ink-soft:#5d6b85; --line:rgba(51,65,92,.42);
  --card:rgba(255,250,242,.95); --accent:#f2a65a; --accent-ink:#c77a1c; --good:#3f8f5a; --bad:#b34a3c; --hot:#d9506a;
  --rar-common:#9fb4c7; --rar-uncommon:#6fa8dc; --rar-rare:#e0a030; --rar-legendary:#9b59b6;
  --display:'Lilita One', 'Nunito', ui-rounded, system-ui, sans-serif;
  --body:'Nunito', ui-rounded, system-ui, sans-serif;
}
.ui { position:fixed; font-family:var(--body); color:var(--ink); }
.screen { inset:0; display:flex; align-items:safe center; justify-content:safe center; overflow-y:auto; overscroll-behavior:contain; background:rgba(207,230,245,.82); z-index:20; }
.card { background:var(--card); border-radius:18px; padding:28px 36px; min-width:300px; max-width:460px; box-shadow:0 8px 30px rgba(51,65,92,.25); text-align:center; }
.card h1 { margin:0 0 4px; font-size:34px; } .card h2 { margin:0 0 8px; font-size:26px; }
.card p { margin:6px 0; } .muted { opacity:.7; font-size:14px; }
.btn { margin-top:16px; border:0; border-radius:12px; background:var(--accent); color:#fff; font:400 18px var(--display); letter-spacing:.3px; padding:10px 26px; cursor:pointer; }
.btn:hover { filter:brightness(1.07); }
.stars { color:var(--accent); letter-spacing:2px; } .stars .off { color:#c9ccd3; }
.row { display:flex; justify-content:space-between; gap:24px; margin:4px 0; }
#bus-veil { position:fixed; inset:0; z-index:8; pointer-events:none; opacity:0; transition:opacity .6s; background:radial-gradient(circle, rgba(232,238,242,.75), rgba(200,214,224,.96)); display:flex; align-items:center; justify-content:center; font:400 24px/1.2 var(--display); color:#3a4a5a; }
#bus-veil.on { opacity:1; }
#prompt { left:16px; bottom:56px; background:var(--card); padding:8px 16px; border-radius:12px; font-size:17px; z-index:16; display:none; max-width:min(340px, 28vw); box-shadow:0 4px 16px rgba(51,65,92,.2); }
#style-toast { left:50%; top:14px; transform:translateX(-50%); background:var(--card); padding:8px 16px; border-radius:12px; font-size:14px; z-index:30; max-width:min(560px,90vw); text-align:center; opacity:0; transition:opacity .4s; pointer-events:none; }
#style-toast.show { opacity:1; }
#settings-btn { right:12px; bottom:12px; width:38px; height:38px; border-radius:50%; border:0; background:var(--card); font-size:20px; cursor:pointer; z-index:31; }
/* UX: settings open front and centre over a dimmed game, not in a corner. */
#settings-panel { left:50%; top:50%; transform:translate(-50%,-50%); background:var(--paper); border:2px solid var(--line); padding:18px 24px 20px; border-radius:18px; font-size:15px; z-index:32; display:none; box-sizing:border-box; width:min(600px,94vw); max-height:min(88vh, 680px); overflow-y:auto; overscroll-behavior:contain; box-shadow:0 0 0 100vmax rgba(28,38,58,.45), 0 12px 40px rgba(20,28,48,.35); }
#rotate-cover { display:none; position:fixed; inset:0; z-index:10000; background:#cfe6f5; color:#2b3a55; flex-direction:column; align-items:center; justify-content:center; gap:12px; text-align:center; font-size:20px; padding:24px; pointer-events:auto; }
#rotate-cover .muted { font-size:15px; }
#rotate-cover .rot-phone { width:54px; height:92px; border:5px solid #2b3a55; border-radius:12px; position:relative; animation:rotPhone 2.2s ease-in-out infinite; }
#rotate-cover .rot-phone::after { content:''; position:absolute; left:50%; bottom:5px; width:14px; height:4px; margin-left:-7px; border-radius:2px; background:#2b3a55; }
@keyframes rotPhone { 0%, 25% { transform:rotate(0); } 55%, 100% { transform:rotate(-90deg); } }
@media (orientation: portrait) and (pointer: coarse) { #rotate-cover { display:flex; } }
#settings-panel.show { display:block; } #settings-panel.wide { width:min(720px,96vw); }
#settings-panel .ctl { width:100%; border-collapse:collapse; font-size:13px; } #settings-panel .ctl td, #settings-panel .ctl th { padding:2px 4px; text-align:left; }
#settings-panel .ctl-group { padding-top:8px; font-size:11px; text-transform:uppercase; letter-spacing:.05em; color:var(--muted, #667); }
.ctl-bind { min-width:64px; padding:3px 8px; border-radius:8px; border:1px solid var(--line, #ccd); background:#fff; font:inherit; font-weight:700; cursor:pointer; }
.ctl-bind.empty { color:var(--muted, #99a); font-weight:400; } .ctl-bind.listening { background:#fff3c4; border-color:#e0a800; } .ctl-bind.pad-focus, .ctl-bind:focus-visible { outline:2px solid var(--accent, #3b82f6); }
.ctl-note { min-height:1.2em; margin:4px 0; font-size:13px; color:#2a7a3a; }
#settings-panel label { display:block; margin:6px 0; cursor:pointer; }
#settings-panel b { display:block; margin-bottom:4px; }
#charge { left:50%; bottom:140px; transform:translateX(-50%); width:160px; height:10px; background:var(--card); border-radius:6px; overflow:hidden; z-index:10; display:none; }
#charge i { display:block; height:100%; background:var(--hot); }
#charge.aiming { outline:2px solid var(--ink, #333); }
#charge.aiming i { background:var(--cool, #3b7dd9); }
#charge.perfect i { background:#f5c542; box-shadow:0 0 8px #f5c542; }
#hint { left:12px; bottom:10px; font-size:13px; opacity:.8; z-index:10; }
#dialogue { left:50%; bottom:40px; transform:translateX(-50%); width:min(560px,90vw); background:var(--card); border-radius:16px; padding:16px 22px; box-shadow:0 6px 24px rgba(51,65,92,.25); z-index:15; display:none; }
#dialogue .name { font-weight:700; margin-bottom:4px; } #dialogue .text { font-size:19px; min-height:2.4em; }
#dialogue .next { text-align:right; font-size:13px; opacity:.7; margin-top:6px; }
#dialogue .name .muted { font-weight:500; font-size:13px; opacity:.65; margin-left:6px; }
#dialogue .you { font-size:14px; opacity:.7; font-style:italic; margin-bottom:4px; }
#dialogue .replies { display:flex; flex-direction:column; gap:6px; margin-top:8px; }
#dialogue .reply { background:rgba(51,65,92,.08); border-radius:10px; padding:6px 12px; cursor:pointer; pointer-events:auto; }
#dialogue .reply:hover { background:rgba(242,166,90,.25); }
#dialogue .key { display:inline-block; background:var(--ink); color:#fff; border-radius:6px; padding:0 7px; margin-right:4px; font-size:13px; }
#golden-banner { left:50%; top:28px; transform:translateX(-50%); background:#ffd9a0; color:#6a3d12; padding:10px 22px; border-radius:14px; font-weight:700; z-index:12; opacity:0; transition:opacity .6s; pointer-events:none; }
#golden-banner.show { opacity:1; }
#draft { left:50%; bottom:110px; transform:translateX(-50%); width:max-content; display:none; gap:10px; z-index:14; align-items:stretch; flex-wrap:wrap; justify-content:center; max-width:94vw; }
#draft .title { width:100%; text-align:center; font-weight:700; background:var(--card); border-radius:10px; padding:4px 10px; }
#draft .stamp { box-sizing:border-box; background:var(--card); border-radius:14px; padding:10px 12px; width:min(180px, 29vw); box-shadow:0 4px 16px rgba(51,65,92,.2); border-top:5px solid var(--rar-common); font-size:14px; }
#draft .stamp.uncommon { border-top-color:var(--rar-uncommon); } #draft .stamp.rare { border-top-color:var(--rar-rare); } #draft .stamp.legendary, .screen .stamp.legendary { border-top-color:var(--rar-legendary); background:#f6eefb; }
.chip.keepsake { background:#efe6d2; box-shadow:inset 0 0 0 1px #b99a5a; }
.round-log { max-height:50vh; overflow:auto; white-space:pre-wrap; font:12px/1.45 ui-monospace, monospace; background:#f6f1e7; padding:10px; border-radius:8px; text-align:left; user-select:text; }
#round-log { z-index:60; }
#draft .key { display:inline-block; background:var(--ink); color:#fff; border-radius:6px; padding:0 7px; margin-right:6px; }
#draft .n { display:inline; font-weight:700; } #draft .tags { font-size:11px; opacity:.6; margin-top:4px; }
#stamps { left:12px; top:12px; z-index:10; max-width:24vw; display:none; }
#stamps .chip, #stamps .syn { display:inline-block; background:var(--card); border-radius:10px; padding:2px 9px; margin:0 4px 4px 0; font-size:13px; }
.pips { white-space:nowrap; } .pips .pip { display:inline-block; width:8px; height:8px; margin:0 1px; border-radius:2px; background:#d6d9df; vertical-align:middle; }
.pips .pip.on { background:var(--courier, #e07a5f); } .pips .pip.over { box-shadow:inset 0 0 0 2px #c0392b; }
.asc-levels { display:flex; flex-wrap:wrap; gap:4px; align-items:center; } #asc-rules { font-size:13px; margin:6px 0; max-height:9em; overflow:auto; }
#stamps .chip.shared { box-shadow:inset 0 0 0 2px #6fa8dc; } #stamps .syn { background:#ffd9a0; font-weight:600; }
#toast { left:50%; top:12px; transform:translateX(-50%); background:var(--card); padding:8px 16px; border-radius:12px; z-index:13; opacity:0; transition:opacity .4s; pointer-events:none; max-width:min(420px,48vw); text-align:center; font-size:14px; }
#district-banner { left:50%; top:24%; transform:translateX(-50%); z-index:12; pointer-events:none; opacity:0; transition:opacity .5s; font-size:32px; font-weight:800; letter-spacing:.04em; color:#fff; text-shadow:0 2px 0 rgba(0,0,0,.35), 0 0 14px rgba(0,0,0,.45); white-space:nowrap; }
#district-banner.show { opacity:1; transition:opacity .15s; }
#mail-areas { left:50%; top:34%; transform:translateX(-50%); z-index:12; pointer-events:none; opacity:0; transition:opacity .6s; background:var(--card); padding:8px 18px; border-radius:14px; text-align:center; max-width:min(440px,80vw); }
#mail-areas.show { opacity:1; transition:opacity .2s; }
#mail-areas .ma-top { display:block; font-size:12px; opacity:.7; }
#mail-areas b { font-size:18px; }
body.touch #district-banner { top:30%; font-size:22px; } body.touch #mail-areas { top:40%; padding:5px 12px; } body.touch #mail-areas b { font-size:14px; }
#toast.show { opacity:1; } body.round #toast { top:48px; }
#purse { right:12px; top:100px; font-size:15px; background:var(--card); border-radius:10px; padding:4px 10px; z-index:10; display:none; min-width:110px; }
#deliveries { position:fixed; right:12px; top:150px; width:min(300px,34vw); background:var(--card); border-radius:12px; padding:6px 10px; z-index:9; font-family:var(--body); color:var(--ink); display:none; font-size:13px; pointer-events:none; box-shadow:0 4px 14px rgba(51,65,92,.18); }
#deliveries .head { font-weight:700; margin-bottom:2px; } #deliveries .head .muted { font-weight:400; font-size:11px; }
#deliveries .row { display:flex; align-items:center; gap:6px; padding:3px 0 3px 6px; border-left:4px solid var(--tint); margin:4px 0; opacity:.82; }
body.touch #deliveries .row { pointer-events:auto; cursor:pointer; }
#deliveries .row.follow { opacity:1; background:#ffd34d22; border-radius:0 6px 6px 0; }
#deliveries .ret { pointer-events:auto; border:0; background:#33415c18; color:var(--ink); border-radius:8px; width:22px; height:22px; font-size:12px; cursor:pointer; padding:0; flex:none; } #deliveries .ret:hover { background:var(--hot); color:#fff; }
#deliveries .ico { font-size:16px; display:inline-flex; } #deliveries .what { flex:1; line-height:1.25; }
#deliveries .dir { white-space:nowrap; color:var(--tint); font-weight:700; font-size:12px; } #deliveries .dir i { display:inline-block; font-style:normal; margin-right:3px; }
#edge-arrows { position:fixed; inset:0; pointer-events:none; z-index:8; }
#edge-arrows .edge { position:absolute; left:0; top:0; width:28px; height:28px; font-size:24px; line-height:28px; text-align:center; text-shadow:0 0 3px #fff, 0 1px 2px #0006; opacity:.8; }
#edge-arrows .edge.strong { opacity:1; }
/* M29 step 6: the ✨ arrow toward a surprise lying in town; the sparkle stays upright, the arrow turns. */
#find-arrow { position:fixed; left:0; top:0; width:32px; height:32px; pointer-events:none; z-index:8; }
#find-arrow i { position:absolute; inset:-9px; font:normal 16px/50px sans-serif; text-align:right; color:#e08a00; text-shadow:0 0 3px #fff; }
#find-arrow b { position:absolute; inset:0; border-radius:50%; background:#fffbe8; box-shadow:0 0 0 2px #f2b705, 0 2px 8px rgba(51,65,92,.3); font-size:17px; line-height:32px; text-align:center; animation:findTwinkle 1.2s ease-in-out infinite; }
@keyframes findTwinkle { 50% { transform:scale(1.15); } }
body.reduce-motion #find-arrow b { animation:none; }
#purse .muted { font-size:12px; opacity:.65; } #purse .chain { font-size:12px; margin-top:2px; }
#purse .bar { display:inline-block; width:46px; height:6px; background:#33415c33; border-radius:3px; vertical-align:middle; overflow:hidden; }
#purse .bar i { display:block; height:100%; background:var(--accent); }
#purse .pop { position:absolute; right:10px; top:-6px; font-weight:700; color:var(--accent-ink); animation:pop 1.4s ease-out forwards; pointer-events:none; }
@keyframes pop { from { transform:translateY(0); opacity:1; } to { transform:translateY(-26px); opacity:0; } }
#purse .chain .mult { font-size:15px; color:var(--accent-ink); } #purse .chain.full { color:#a8540c; }
#purse .chain.full .bar { box-shadow:0 0 6px 2px #ffc94d; } #purse .chain.full .bar i { background:linear-gradient(90deg,#ffb547,#ffe27a,#ffb547); background-size:200% 100%; animation:shine 1s linear infinite; }
#purse .chain.full .mult { text-shadow:0 0 6px #ffd34d, 0 0 12px #ffb547; }
@keyframes shine { from { background-position:0 0; } to { background-position:-200% 0; } }
#handoff { position:fixed; left:50%; top:34%; transform:translate(-50%,-50%); z-index:14; pointer-events:none; text-align:center; font-family:var(--body); display:none; }
#handoff.show, #handoff.fade { display:block; } #handoff.fade { opacity:0; transition:opacity .6s; }
#handoff .stamp { display:inline-block; padding:6px 18px 4px; border:5px solid #c8323c; border-radius:10px; color:#c8323c; transform:rotate(-8deg); background:#fffaf2d9; box-shadow:0 3px 12px #33415c33; animation:slam .26s cubic-bezier(.3,1.6,.6,1) both; }
#handoff .stamp.soft { border-color:#9a7fb5; color:#8a6fa8; transform:rotate(-5deg); }
#handoff .ink { font:900 42px/1 Georgia,'Times New Roman',serif; letter-spacing:4px; text-transform:uppercase; } #handoff .stamp.soft .ink { font-size:30px; letter-spacing:1px; text-transform:none; font-style:italic; }
#handoff .stars { font-size:28px; letter-spacing:4px; line-height:1.1; } #handoff .stars .bonus { color:#e0a520; font-size:22px; letter-spacing:0; font-weight:700; }
#handoff .lines { margin-top:10px; } #handoff .line { font-weight:800; font-size:20px; color:var(--ink); text-shadow:0 0 4px #fff, 0 0 8px #fff, 0 1px 0 #fff; opacity:0; animation:lineIn .3s ease-out forwards; }
#handoff-why { position:fixed; left:50%; top:58%; transform:translateX(-50%); z-index:27; width:max-content; max-width:min(340px,86vw); pointer-events:none; background:#fff; color:#2b2d3a; border:2px solid #c8323c; border-radius:12px; padding:5px 12px 7px; box-shadow:0 8px 26px rgba(51,65,92,.45); font-family:var(--body); animation:tipin .3s ease-out; }
#handoff-why .why-row { font-weight:700; font-size:15px; line-height:1.3; margin-top:2px; } #handoff-why .why-row::before { content:'✗ '; color:#c8323c; }
#handoff .line b { color:var(--accent-ink); font-size:16px; }
@keyframes slam { 0% { transform:rotate(-8deg) scale(2.6); opacity:0; } 60% { opacity:1; } 100% { transform:rotate(-8deg) scale(1); opacity:1; } }
@keyframes lineIn { from { opacity:0; transform:translateY(10px) scale(.8); } to { opacity:1; transform:none; } }
body.reduce-motion #handoff .stamp { animation:none; } body.reduce-motion #handoff .line { animation:lineFade .3s forwards; }
@keyframes lineFade { to { opacity:1; } }
#prompt .hud-chip { pointer-events:auto; cursor:pointer; font:inherit; color:inherit; background:rgba(51,65,92,.08); border:1px solid rgba(51,65,92,.18); border-radius:10px; padding:2px 10px; margin:2px 0; }
#prompt .hud-chip:hover { background:rgba(51,65,92,.16); }
#prompt .due { color:var(--hot); font-weight:600; font-size:14px; }
.route-no { display:inline-block; min-width:16px; height:16px; line-height:16px; border-radius:8px; background:#6f8f4e; color:#fffaf2; text-align:center; font-size:11px; }
#prompt .due.express { color:#fffaf2; background:#d9603b; border-radius:4px; padding:0 5px; font-variant-numeric:tabular-nums; }
#day-info { right:12px; top:72px; font-size:13px; background:var(--card); border-radius:10px; padding:3px 10px; z-index:10; display:none; }
.card.wide { max-width:560px; max-height:88vh; overflow:auto; text-align:left; } .card.wide h2 { text-align:center; }
/* Never taller than the screen it stands in: on a phone 100vh can be more than what is in view. (62px: its padding and border.) */
.screen > .card.wide { max-height:min(88vh, calc(100% - 62px)); }
.card h3 { margin:14px 0 4px; font-size:17px; } .card hr { border:0; border-top:1px solid #d8dbe2; margin:12px 0; }
.card .list { max-height:30vh; overflow:auto; }
.story { font-style:italic; font-size:14px; margin:2px 0 8px 12px; opacity:.85; }
.good { color:var(--good); } .btn.small { font-size:14px; padding:6px 14px; margin-top:6px; } .btn:disabled { opacity:.45; cursor:default; }
.shop .slot { margin:6px 0 10px; } .shop .slot > b { display:block; font-size:14px; margin-bottom:2px; }
.shop .item { display:flex; align-items:center; gap:8px; padding:2px 0; font-size:14px; } .shop .item > span:not(.art-btn) { flex:1; }
.shop .sw { display:inline-block; width:12px; height:12px; border-radius:50%; box-shadow:inset 0 0 0 1px #0002; }
/* UX: a walk-in shop fills the screen (the day waits); the header and Close stay put, the shelves scroll in columns. */
#shop { inset:0; padding:12px; box-sizing:border-box; background:rgba(207,230,245,.82); z-index:17; display:none; align-items:stretch; justify-content:stretch; pointer-events:auto; animation:scrIn .15s ease-out; }
#shop .shop-sheet { flex:1; min-width:0; min-height:0; display:flex; flex-direction:column; background:var(--paper); border:2px solid var(--line); border-radius:18px; padding:16px 24px; box-shadow:0 12px 40px rgba(20,28,48,.3); zoom:var(--ui-scale, 1); }
#shop .shop { flex:1; min-height:0; overflow:auto; overscroll-behavior:contain; display:grid; grid-template-columns:repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap:4px 28px; align-content:start; align-items:start; padding-right:4px; }
#shop .shop > p { grid-column:1 / -1; margin:2px 0; } #shop .shop > .item { align-self:stretch; }
#shop .shop-foot { display:flex; align-items:center; justify-content:flex-end; gap:12px; border-top:2px dotted var(--line); padding:8px 44px 0 0; margin-top:6px; } body.touch #shop .shop-foot { padding:6px 0 0 100px; } #shop .shop-foot p { flex:1; margin:0; } #shop .shop-foot .btn { margin:0; }
#shop .head { display:flex; justify-content:space-between; font-size:22px; } #shop .item { padding:4px 0; } #shop .good { color:#2e7a3c; font-size:14px; }
.btn.tiny { font-size:12px; padding:3px 10px; margin:0; border-radius:8px; } .btn.tiny.on { background:var(--good); }
/* ---- quests (M14): the log, and the button that opens it */
#quest-btn { position:fixed; right:58px; bottom:12px; width:38px; height:38px; border-radius:50%; padding:0; font-size:19px; z-index:31; display:none; pointer-events:auto; }
body.touch #quest-btn { right:auto; left:calc(58px + env(safe-area-inset-left)); bottom:calc(12px + env(safe-area-inset-bottom)); }
#map-btn { position:fixed; left:calc(104px + env(safe-area-inset-left)); bottom:calc(12px + env(safe-area-inset-bottom)); width:38px; height:38px; border-radius:50%; padding:0; z-index:31; display:flex; align-items:center; justify-content:center; pointer-events:auto; }
#map-btn .ic { width:22px; height:22px; }
#questlog { left:16px; top:150px; width:min(380px,42vw); max-height:calc(100vh - 230px); overflow:auto; background:var(--card); border-radius:16px; padding:14px 18px; box-shadow:0 6px 24px rgba(51,65,92,.25); z-index:17; display:none; pointer-events:auto; }
#questlog .head { display:flex; justify-content:space-between; align-items:center; font-size:18px; margin-bottom:6px; }
#questlog .quest { background:#f5efe6; border-radius:10px; padding:6px 10px; margin:6px 0; font-size:14px; } #questlog .quest.done { background:#e6f2e8; }
#questlog .sub { font-weight:700; margin-top:10px; font-size:13px; opacity:.75; } #questlog .small { font-size:12px; }
#questlog .letter { background:#fbf4dc; border-radius:10px; padding:6px 10px; margin:6px 0; font-size:14px; cursor:pointer; }
#questlog .letter-text { font-family:Georgia, serif; font-style:italic; margin:6px 0 2px; line-height:1.45; }
.qmark { color:var(--accent-ink); }
body.touch #questlog { width:min(440px,60vw); top:56px; max-height:calc(100vh - 140px); }
.project { background:#f5efe6; border-radius:12px; padding:8px 12px; margin:6px 0; }
/* ---- the map (M / Back), and the controller's focus in menus */
#map { left:50%; top:50%; transform:translate(-50%,-50%); background:var(--card); border-radius:16px; padding:10px 14px 8px; box-shadow:0 6px 24px rgba(51,65,92,.3); z-index:35; display:none; pointer-events:auto; }
#map .head { display:flex; justify-content:space-between; align-items:center; font-size:18px; margin-bottom:6px; gap:16px; }
#map canvas { display:block; border-radius:10px; }
#map .map-tabs { display:none; gap:6px; flex-wrap:wrap; margin-bottom:6px; }
#map .legend { display:flex; gap:14px; flex-wrap:wrap; font-size:12px; margin-top:6px; } #map .dot { display:inline-block; width:10px; height:10px; border-radius:50%; margin-right:4px; vertical-align:-1px; }
#map .board-list { display:none; flex-direction:column; gap:4px; max-height:22vh; overflow-y:auto; margin-top:6px; } #map.board canvas { max-height:60vh; } #map.board .board-list { display:flex; } #map.board .legend { display:none; } #map .board-list button { text-align:left; } #map .dot.you { background:#ff7a3d; } #map .dot.friend { background:#5b8def; } #map .star { color:#f2b705; }
.pad-focus { outline:3px solid #ffb62e !important; outline-offset:2px; box-shadow:0 0 0 6px rgba(255,182,46,.25) !important; }
/* ---- touch controls (phones and tablets) */
#touch { inset:0; pointer-events:none; z-index:16; display:none; }
body.touch #touch { display:block; } body.touch #hint { display:none; }
/* Graphics PR 1: the pads hide while a menu screen is open (they covered its buttons). */
body.touch:has(> .screen) #touch { display:none; }
body:not(.touch) #settings-panel .cam-touch { display:none; }
body.touch, body.touch canvas { touch-action:none; }
#touch .stick-base { position:absolute; width:112px; height:112px; border-radius:50%; background:rgba(255,252,247,.25); box-shadow:inset 0 0 0 3px rgba(51,65,92,.25); display:none; }
#touch .stick-base.on { display:block; }
#touch .stick-knob { position:absolute; left:31px; top:31px; width:50px; height:50px; border-radius:50%; background:rgba(255,252,247,.85); box-shadow:0 2px 8px rgba(51,65,92,.3); }
#touch .pads { position:absolute; right:calc(14px + env(safe-area-inset-right)); bottom:calc(16px + env(safe-area-inset-bottom)); width:220px; height:200px; }
#touch .pad { position:absolute; pointer-events:auto; touch-action:none; border-radius:50%; background:rgba(255,252,247,.78); color:var(--ink); font:400 16px var(--display); display:flex; align-items:center; justify-content:center; box-shadow:0 3px 10px rgba(51,65,92,.25); user-select:none; -webkit-user-select:none; }
#touch .pad.down { background:#ffd9a0; transform:scale(.94); }
#touch .pad-jump { right:0; bottom:0; width:84px; height:84px; font-size:17px; background:rgba(242,166,90,.88); color:#fff; }
#touch .pad-interact { right:94px; bottom:6px; width:64px; height:64px; font-size:26px; }
#touch .pad-throw { right:12px; bottom:96px; width:58px; height:58px; font-size:24px; }
#touch .pad-drop { right:162px; bottom:2px; width:50px; height:50px; font-size:22px; }
#touch .pad-sled { right:84px; bottom:86px; width:52px; height:52px; font-size:13px; }
#touch .pad-dash { right:146px; bottom:68px; width:52px; height:52px; font-size:13px; background:rgba(159,212,240,.9); }
.bargain { color:#b0432e; }
#touch .pad-hook { right:82px; bottom:144px; width:52px; height:52px; font-size:13px; background:rgba(244,197,120,.92); }
#touch .pad-hook.idle { opacity:.45; }
#touch .pad-jump.ready { box-shadow:0 0 0 4px #fff, 0 0 18px 7px rgba(255,196,61,.95); animation:hookready .35s ease-in-out infinite alternate; }
body.reduce-motion #touch .pad-jump.ready { animation:none; }
#touch .pad-hook.ready { background:#ffd34d; box-shadow:0 0 0 4px #fff, 0 0 18px 7px rgba(255,196,61,.95); animation:hookready .7s ease-in-out infinite alternate; }
@keyframes hookready { from { transform:scale(1); } to { transform:scale(1.14); } }
body.reduce-motion #touch .pad-hook.ready { animation:none; }
.mark { position:fixed; left:0; top:0; display:none; align-items:center; gap:6px; padding:3px 10px 3px 5px; border-radius:99px; background:#ffe08a; border:2px solid #8a6414; color:#4a3508; font:800 14px var(--body); white-space:nowrap; pointer-events:none; z-index:9; box-shadow:0 2px 8px rgba(51,65,92,.35); }
.mark.on { display:inline-flex; }
.mark i { font-style:normal; margin-left:4px; } .mark kbd { margin:0; }
body.touch .mark { font-size:11px; padding:2px 8px; }
body:has(> .screen) .mark { display:none; }
#touch .pad-send { right:196px; bottom:122px; width:48px; height:48px; font-size:22px; background:rgba(147,196,125,.9); }
body.touch #prompt { left:50%; transform:translateX(-50%); bottom:auto; top:64px; font-size:15px; max-width:70vw; text-align:center; }
body.touch #charge { bottom:auto; top:110px; }
body.touch #settings-btn { right:auto; left:calc(12px + env(safe-area-inset-left)); bottom:calc(12px + env(safe-area-inset-bottom)); }
body.touch #draft { bottom:auto; top:108px; } body.touch #draft .title { width:auto; flex-basis:100%; max-width:60vw; margin:0 auto; }
body.touch #draft .stamp { cursor:pointer; }
body.touch #dialogue { bottom:auto; top:64px; }
body.touch #stamps { top:126px; }
.card, .card.wide, #settings-panel { touch-action:pan-y; -webkit-user-select:text; user-select:text; }
@media (max-width: 760px), (max-height: 520px) {
  .card { padding:16px 18px; min-width:0; max-width:92vw; } .card h1 { font-size:26px; } .card h2 { font-size:21px; }
  .card.wide { max-height:92vh; } .screen > .card.wide { box-sizing:border-box; max-height:100%; } .btn { font-size:15px; padding:8px 20px; margin-top:10px; }
  #day-info { top:56px; } #purse { top:82px; font-size:13px; } #deliveries { top:124px; font-size:11px; width:46vw; }
  #draft .stamp { width:min(150px, 30vw); padding:6px 8px; font-size:12px; }
  #dialogue .text { font-size:16px; } #toast { max-width:70vw; font-size:13px; }
  #prompt { max-width:44vw; font-size:14px; bottom:48px; }
  #stamps { max-width:40vw; } #stamps .chip, #stamps .syn { font-size:11px; }
}
#fade { inset:0; background:#2a2a48; opacity:0; transition:opacity 1.4s; z-index:18; pointer-events:none; } #fade.on { opacity:.75; }
/* ---- rounds (M17): title, dawn pick, briefing, shop between days, in-day bar */
.screen .stamps { display:flex; flex-wrap:wrap; gap:10px; justify-content:center; margin:10px 0; }
.screen .stamp { box-sizing:border-box; background:var(--paper); border-radius:14px; padding:10px 12px; width:min(160px, 40vw); box-shadow:0 3px 12px rgba(51,65,92,.18); border-top:5px solid var(--rar-common); font-size:13px; text-align:left; display:flex; flex-direction:column; gap:4px; }
.screen .stamp.uncommon { border-top-color:var(--rar-uncommon); } .screen .stamp.rare { border-top-color:var(--rar-rare); } .screen .stamp.own, #draft .stamp.own { background:var(--courier-soft,#fbe1e6); border-top-color:var(--courier,var(--hot)); box-shadow:0 3px 12px rgba(51,65,92,.18), inset 0 0 0 2px var(--courier,var(--hot)); }
#stamps .chip.own, .screen .chip.own, .screen .item.own { background:var(--courier-soft,#fbe1e6); box-shadow:inset 0 0 0 2px var(--courier,var(--hot)); }
b.own-name { color:var(--courier,var(--hot)); } #prompt b.own { color:var(--courier,var(--hot)); }
.screen .couriers { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; margin:6px 0 10px; }
.screen .courier-card { font:inherit; cursor:pointer; border:0; border-radius:14px; padding:8px 10px; width:min(92px, 17vw); background:var(--paper); border-top:5px solid var(--c); box-shadow:0 3px 10px rgba(51,65,92,.16); display:flex; flex-direction:column; align-items:center; gap:2px; font-size:12px; color:inherit; }
.screen .courier-card .icon { font-size:26px; } .screen .courier-card .portrait { width:64px; height:64px; margin:-4px 0 -2px; border-radius:50%; background:radial-gradient(circle at 50% 40%, var(--cs) 0 60%, transparent 61%); } .screen .courier-card b { font-size:15px; }
.screen .courier-card.on { background:var(--cs); box-shadow:0 3px 10px rgba(51,65,92,.16), inset 0 0 0 3px var(--c); transform:translateY(-2px); }
.screen .courier-info { background:var(--cs); border-left:5px solid var(--c); border-radius:10px; padding:4px 12px; font-size:13px; } .screen .courier-info p { margin:6px 0; }
/* UX PR 2: courier select. UX: full screen, see the courier-select block at the end. */
.story-list { max-width:640px; } .story-card { display:flex; align-items:center; gap:12px; width:100%; margin:6px 0; padding:8px 12px; text-align:left; white-space:normal; background:var(--cs); color:var(--ink); border-left:6px solid var(--c); }
.story-pic { flex:none; width:52px; height:52px; display:grid; place-items:center; font-size:30px; } .story-pic img { width:52px; height:52px; object-fit:contain; } .story-words { display:grid; gap:1px; font-weight:500; line-height:1.25; }
.nr-head { display:flex; align-items:center; gap:10px; } .nr-head h2 { flex:1; margin:0; text-align:center; } .nr-head .nr-opt { max-width:40%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.nr-drawer { display:flex; flex-wrap:wrap; gap:4px 8px; align-items:center; background:var(--paper); border-radius:10px; padding:6px 12px; box-shadow:inset 0 0 0 1px rgba(51,65,92,.15); }
.nr-drawer h4 { width:100%; margin:4px 0 0; } .nr-drawer p { width:100%; margin:0 0 4px; } .nr-drawer[hidden] { display:none; }
.nr-who { display:flex; gap:12px; align-items:flex-start; } .nr-who p { margin:4px 0; }
.nr-name { margin:0; font-size:22px; } .nr-name span { font-size:14px; font-weight:400; opacity:.75; }
.nr-sig { display:flex; gap:8px; align-items:center; } .nr-small { font-size:12px; margin:4px 0; }
.nr-detail h4 { margin:8px 0 4px; }
.nr-subs { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.nr-sub { background:var(--paper); border-top:4px solid var(--style); border-radius:10px; padding:6px 10px; }
.nr-sub-head { display:flex; gap:8px; align-items:center; } .nr-sub-head p { margin:2px 0; font-size:12px; } .nr-sub-name { color:var(--style); font-size:15px; }
.nr-ranks { list-style:none; padding:0; margin:6px 0; font-size:12px; } .nr-ranks li { display:grid; grid-template-columns:24px 1fr; gap:0 6px; margin:3px 0; }
.nr-ranks .rk { grid-row:span 2; font-weight:800; color:var(--style); text-align:center; } .nr-ranks .need { font-size:11px; }
.nr-ranks li.cap { border-left:3px solid var(--style); padding-left:4px; margin-left:-7px; }
.nr-hybrid { font-size:12px; margin:8px 0 2px; }
.nr-aside { display:flex; flex-direction:column; gap:8px; } .nr-box { background:var(--paper); border-radius:10px; padding:6px 10px; box-shadow:0 2px 8px rgba(51,65,92,.12); } .nr-box h4 { margin:2px 0 4px; }
.nr-step { display:flex; align-items:center; justify-content:center; gap:10px; } .nr-level { font-size:24px; min-width:2.5em; text-align:center; }
.nr-aside .asc-levels { justify-content:center; margin:4px 0; }
.nr-rec { display:flex; justify-content:space-around; text-align:center; } .nr-rec > div { display:flex; flex-direction:column; } .nr-rec b { font-size:18px; } .nr-rec span { font-size:11px; }
.nr-keys { text-align:center; font-size:11px; margin:0; }
@media (max-width: 760px), (max-height: 520px) {
  .screen .nr-head h2 { font-size:18px; line-height:1.1; } .nr-keys { display:none; } .nr-name { font-size:18px; }
}
/* UX PR 3: the Tomorrow dialog over the shop. */
.tmr { position:fixed; inset:0; z-index:60; display:flex; align-items:center; justify-content:center; background:rgba(51,65,92,.4); animation:scrIn .15s ease-out; pointer-events:auto; }
.tmr-sheet { background:var(--paper); border:2px solid var(--line); border-radius:18px; padding:12px 18px 14px; width:min(640px, 94vw); max-height:94vh; overflow:auto; box-shadow:0 10px 30px rgba(51,65,92,.35); animation:cardIn .2s cubic-bezier(.2,.9,.3,1.2); }
.tmr-head { display:flex; align-items:center; gap:8px; } .tmr-head h2 { flex:1; margin:0; }
.tmr-sheet > p { margin:4px 0 8px; }
.tmr-cards { display:grid; grid-template-columns:1fr 1fr; gap:10px; } .tmr-cards .festival { grid-column:span 2; }
.screen .tmr-card { text-align:left; padding:10px 12px; display:flex; flex-direction:column; gap:2px; position:relative; min-height:150px; }
.tmr-card .tmr-name { font-family:var(--display); font-size:18px; } .tmr-card p { margin:2px 0 4px; font-size:13px; }
.tmr-card dl { display:grid; grid-template-columns:auto 1fr; gap:2px 8px; margin:0; font-size:12px; } .tmr-card dt { opacity:.65; } .tmr-card dd { margin:0; }
.tmr-on { position:absolute; top:8px; right:10px; font-size:12px; font-weight:700; color:var(--good, #2f8f5b); }
.tmr-foot { display:flex; justify-content:space-between; gap:8px; margin-top:12px; flex-wrap:wrap; } .tmr-foot #tmr-go { flex:1; max-width:60%; }
@media (max-width: 560px) { .tmr-cards { grid-template-columns:1fr; } .screen .tmr-card { min-height:0; } .tmr-foot { flex-direction:column-reverse; } .tmr-foot #tmr-go { max-width:none; } }
/* UX PR 4: the shop in two panes, the book as Stamp cards, the subclass card. */
.screen .shop2 { max-width:min(1180px, 97vw); width:min(1180px, 97vw); }
.shop-head { display:flex; flex-direction:column; align-items:center; gap:4px; } .shop-head h2 { margin:0; }
.shop-pills { display:flex; flex-wrap:wrap; gap:6px; align-items:center; justify-content:center; } .shop-pills .pill { font-size:13px; padding:2px 10px; }
.shop-tabs { display:none; gap:6px; justify-content:center; margin:6px 0 0; } .shop-tabs .btn.on { box-shadow:inset 0 0 0 3px var(--accent-ink, #33415c); }
.shop-panes { display:grid; grid-template-columns:minmax(0, 1.25fr) minmax(0, 1fr); gap:14px; align-items:start; margin-top:6px; }
.pane-head { display:flex; align-items:center; gap:8px; justify-content:space-between; border-bottom:2px dotted var(--line); padding-bottom:3px; margin-bottom:6px; } .pane-head h3 { margin:0; }
.counter-pane .shelves .shop-items { justify-content:flex-start; }
.book-pane { background:rgba(255,255,255,.45); border-radius:12px; padding:6px 10px 8px; }
.book-cards { display:grid; grid-template-columns:repeat(auto-fill, minmax(230px, 1fr)); gap:8px; }
.bcard { display:flex; gap:8px; align-items:flex-start; background:var(--paper); border-radius:10px; padding:6px 8px; border-top:4px solid var(--rar-common, #9aa); box-shadow:0 2px 8px rgba(51,65,92,.14); }
.bcard.uncommon { border-top-color:var(--rar-uncommon); } .bcard.rare { border-top-color:var(--rar-rare); } .bcard.legendary { border-top-color:var(--rar-legendary, #d9a400); }
.bcard.own { background:var(--courier-soft,#fbe1e6); } .bcard.styled { border-left:5px solid var(--style); }
.bcard.dormant { opacity:.6; filter:grayscale(.6); } .bcard .art-btn { flex:none; }
.bc-body { flex:1; min-width:0; display:flex; flex-direction:column; gap:1px; font-size:12px; } .bc-name { font-size:14px; } .bc-n { font-weight:700; color:var(--accent-ink); } .bc-dupe { font-size:12px; } .upgrade-note { margin:4px 0 0; font-size:12px; font-weight:700; } .gap-note { margin:3px 0 0; font-size:12px; font-weight:700; color:#2e7d57; } .stamp:has(.gap-note) { box-shadow:0 0 0 2px #7fcf9f; }
.bc-meta { font-size:11px; } .bc-blurb { font-size:12px; } .bc-asleep { font-size:11px; font-weight:700; }
.bcard .bc-remove { align-self:flex-start; margin-top:3px; opacity:.75; } .bcard:hover .bc-remove, .bcard:focus-within .bc-remove, .bcard .bc-remove.pad-focus { opacity:1; }
.sc-card, .sc-gen { margin:4px 0 8px; } .sc-top { display:flex; gap:10px; align-items:center; } .sc-top p { margin:2px 0; font-size:12px; }
.sc-badge { position:relative; } .sc-rank { position:absolute; right:-4px; bottom:-2px; background:var(--style); color:#fff; font-weight:800; font-size:11px; border-radius:10px; padding:0 6px; box-shadow:0 1px 3px rgba(0,0,0,.25); }
.sc-band { font-size:14px; } .sc-ladder .rk { align-self:start; line-height:18px; } .sc-ladder li.got .rk { background:var(--style); color:#fff; border-radius:6px; }
.sc-seals { display:grid; grid-template-columns:1fr 1fr; gap:6px; margin:6px 0; } .sc-seals > small { grid-column:1 / -1; text-transform:uppercase; font-size:10px; letter-spacing:.05em; }
.sc-seal { display:flex; gap:8px; align-items:flex-start; padding:6px; border-radius:10px; border:1px dashed var(--line); } .sc-seal.on { border:1px solid var(--style); background:color-mix(in srgb, var(--style) 10%, transparent); }
.sc-seal > svg { flex:none; width:34px; height:34px; } .sc-seal > div { display:flex; flex-direction:column; font-size:12px; } .sc-seal small { font-size:11px; } .sc-seal .blank-seal { flex:none; width:34px; height:34px; border-radius:50%; border:2px dashed var(--line); }
@media (max-width: 700px) { .sc-seals { grid-template-columns:1fr; } }
.shop2 .sticky-foot { z-index:5; } .sc-ladder li:not(.got) { opacity:.7; } .sc-ladder li.next { opacity:1; }
.sc-opts { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:4px; }
.sc-opt { border-top:4px solid var(--style); background:var(--paper); border-radius:10px; padding:4px 8px; font-size:12px; } .sc-opt.ready { box-shadow:inset 0 0 0 2px var(--style); }
.sc-opt-head { display:flex; align-items:center; gap:6px; } .sc-opt-head b { flex:1; color:var(--style); font-size:14px; }
.sc-bar { height:6px; border-radius:3px; background:rgba(51,65,92,.12); margin:4px 0; overflow:hidden; } .sc-bar span { display:block; height:100%; background:var(--style); }
@media (max-width: 760px), (max-height: 520px) {
  .shop-tabs { display:flex; } .shop-panes { grid-template-columns:1fr; }
  .shop2[data-tab="counter"] .book-pane, .shop2[data-tab="book"] .counter-pane { display:none; }
  .sc-opts { grid-template-columns:1fr; } .book-cards { grid-template-columns:1fr; }
}
/* UX PR 5: the wardrobe. */
.screen .wr { max-width:min(980px, 96vw); }
.wr-stage { display:flex; align-items:center; justify-content:center; gap:12px; background:var(--cs, var(--card)); border-radius:14px; padding:8px; margin:6px 0; }
.wr-who { display:flex; align-items:center; gap:10px; min-width:260px; } .wr-who > div { display:flex; flex-direction:column; } .wr-who b { font-size:20px; font-family:var(--display); }
.wr-who .wr-live { width:150px; height:170px; border-radius:14px; cursor:grab; background:radial-gradient(ellipse at 50% 62%, var(--cs, #fff8) 0 55%, transparent 70%); } .wr-who .wr-live:active { cursor:grabbing; }
.wr-who.trying .wr-live { outline:2px dashed var(--c, #c84); outline-offset:2px; } .wr-tile.armed { outline:2px dashed var(--c, #c84); }
.wr-who .wr-figure { width:120px; height:120px; border-radius:14px; background:radial-gradient(ellipse at 50% 60%, var(--cs, #fff8) 0 55%, transparent 70%); transition:transform .15s; }
.wr-who.trying .wr-figure { transform:scale(1.06); outline:2px dashed var(--c, #c84); outline-offset:2px; } .wr-who.trying #wr-trying { color:var(--ink, #333); }
.wr-who .portrait { width:84px; height:84px; border-radius:50%; background:radial-gradient(circle at 50% 40%, #fff8 0 60%, transparent 61%); } .wr-who .icon { font-size:48px; }
.wr-wearing { display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:6px; margin:6px 0 8px; }
.wr-slot { display:flex; flex-direction:column; align-items:center; text-align:center; gap:2px; background:var(--paper); border:2px dashed var(--line); border-radius:10px; padding:4px; font-size:12px; } .wr-slot.on { border-style:solid; border-color:var(--c, var(--accent)); }
.wr-slot small { font:600 10px var(--display); text-transform:uppercase; letter-spacing:.06em; opacity:.7; }
.wr-row { margin:6px 0; } .wr-row h4 { margin:2px 0 4px; font:600 13px var(--display); text-transform:uppercase; letter-spacing:.08em; color:var(--accent-ink); }
.wr-tiles { display:flex; flex-wrap:wrap; gap:6px; }
.wr-tile { font:inherit; color:inherit; cursor:pointer; border:0; background:var(--paper); border-radius:12px; padding:6px 10px; min-width:120px; display:flex; flex-direction:column; align-items:flex-start; gap:2px; box-shadow:0 2px 8px rgba(51,65,92,.14); font-size:13px; text-align:left; }
.wr-tile.on { box-shadow:0 2px 8px rgba(51,65,92,.14), inset 0 0 0 3px var(--c, var(--accent)); background:var(--cs, var(--card)); }
.wr-tile.sale { border-top:3px solid var(--accent); } .wr-tile.dear { opacity:.55; cursor:default; }
.wr-tile.locked { opacity:.6; cursor:default; border-top:3px dashed var(--c, #c84); } .wr-tile.locked .wr-state { font-size:11px; }
.wr-state { font-size:11px; font-weight:700; opacity:.8; }
.wr-sw { display:inline-flex; gap:2px; } .wr-sw i { width:14px; height:14px; border-radius:50%; box-shadow:inset 0 0 0 1px #0002; display:inline-block; }
.wr-sw i.own-sw { background:conic-gradient(var(--c, #d9506a) 0 50%, var(--cs, #fbe1e6) 0); }
.wr-tabs { display:flex; gap:6px; margin:4px 0 6px; } .wr-tabs .btn.on { box-shadow:inset 0 0 0 3px var(--accent-ink, #33415c); }
.wr-pets { display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:8px; }
.wr-pet { background:var(--paper); border-radius:12px; padding:6px 10px; display:flex; flex-direction:column; gap:3px; box-shadow:0 2px 8px rgba(51,65,92,.12); font-size:13px; }
.wr-pet.on { box-shadow:inset 0 0 0 2px var(--good, #2f8f5b); } .wr-pet.dim { opacity:.55; }
.wr-pet-head { display:flex; align-items:center; justify-content:space-between; gap:6px; }
.wr-coats { display:flex; flex-wrap:wrap; gap:4px; }
.wr-coat { font:inherit; cursor:pointer; border:0; background:var(--card); border-radius:8px; padding:3px 6px; display:flex; flex-direction:column; align-items:center; gap:1px; color:inherit; } .wr-coat small { font-size:10px; }
.wr-coat.on { box-shadow:inset 0 0 0 2px var(--accent-ink, #33415c); background:#fff; }
@media (max-width: 760px), (max-height: 520px) {
  .wr-wearing { grid-template-columns:repeat(3, minmax(0, 1fr)); } .wr-who { min-width:0; } .wr-who .portrait { width:56px; height:56px; } .wr-who .wr-figure { width:72px; height:72px; } .wr-who .wr-live { width:84px; height:96px; } .wr-who small { display:none; } .wr-who.trying small#wr-trying { display:block; }
  .wr-tile { min-width:100px; padding:4px 8px; }
}
.screen .stamp .own-tag, .screen .item .own-tag { color:var(--courier,var(--hot)); font-weight:700; font-size:11px; }
.style-tag { display:inline-block; padding:0 6px; border-radius:8px; background:var(--style); color:#fff; font-weight:700; font-size:10px; line-height:16px; vertical-align:middle; }
.syn.style { border-left:4px solid var(--style); }
.shop .item.dormant { opacity:.55; }
.chip.dormant { opacity:.45; filter:grayscale(1); text-decoration:line-through; }
#draft .stamp.subclass { width:min(260px, 44vw); border-top-color:var(--style); text-align:left; }
.terms { font-size:12px; line-height:1.35; margin-top:6px; } .terms > div { margin-top:4px; } .terms .gain > div { margin-top:2px; }
.subclass-panel { border-left:4px solid var(--style, var(--accent)); padding:6px 10px; margin:8px 0; background:var(--card); border-radius:10px; }
.style-note { font-size:11px; line-height:1.3; margin-top:4px; padding:2px 6px; border-left:3px solid var(--style); text-align:left; }
.owned-note { font-size:11px; font-weight:700; margin-top:4px; padding:2px 6px; border-radius:6px; background:#e3f4e8; color:#2d6a4f; }
.stack-tag { display:inline-block; font-size:10px; font-weight:700; margin-top:4px; padding:1px 6px; border-radius:999px; background:#e3f4e8; color:#2d6a4f; }
.stack-tag.no-stack { background:#ececec; color:#666; }
.owned-note.no-stack { background:#fdecd2; color:#9a5b13; }
.screen .shop .item .blurb { display:block; font-size:12px; opacity:.7; }
.screen .stamp .n { font-weight:700; font-size:15px; } .screen .stamp .kind { font-size:11px; text-transform:uppercase; letter-spacing:1px; }
.screen .stamp .btn { margin-top:auto; align-self:flex-start; } .screen .stamp.sold { opacity:.55; }
.screen .pick { all:unset; display:block; cursor:pointer; border-radius:14px; } .screen .pick:hover .stamp, .screen .pick:focus .stamp, .screen .pick.pad-focus .stamp { outline:3px solid var(--accent); }
.screen .stamp.buyable:not(.sold) { cursor:pointer; } .screen .stamp.buyable:not(.sold):hover { outline:3px solid var(--accent); }
.screen .chips .chip { display:inline-block; background:#eef2f6; border-radius:10px; padding:2px 9px; margin:0 4px 4px 0; font-size:13px; }
.screen .daycards { display:flex; gap:10px; flex-wrap:wrap; } .screen .daycard { flex:1 1 200px; text-align:left; background:var(--paper); border:2px solid #d8dbe2; border-radius:12px; padding:8px 10px; cursor:pointer; font:inherit; color:inherit; }
.screen .daycard.on { border-color:var(--good); box-shadow:0 0 0 2px #3f8f5a55; }
.bad { color:var(--bad); } .story { font-style:italic; }
#round-bar { top:10px; left:50%; transform:translateX(-50%); background:var(--card); border-radius:14px; padding:4px 14px; font-size:15px; box-shadow:0 3px 12px rgba(51,65,92,.2); white-space:nowrap; z-index:6; }
#round-bar .bar { display:inline-block; width:110px; height:9px; border-radius:6px; background:#dde3ea; vertical-align:middle; overflow:hidden; } #round-bar .bar i { display:block; height:100%; background:var(--accent); }
#round-bar.met .bar i { background:var(--good); }
@media (max-width: 900px) { body.round:not(.touch) #stamps { top:48px; } }
#prompt .tier { color:#c8323c; letter-spacing:1px; font-size:12px; }
body.touch #round-bar { top:calc(6px + env(safe-area-inset-top)); font-size:13px; } body.touch #round-bar .bar { width:70px; }
/* M17b surprises: happening banner, what is on now, Snack pockets, the shop's event card */
#happening { left:50%; top:118px; transform:translateX(-50%); background:#fff3c4; color:#5a3d12; padding:8px 20px; border-radius:14px; text-align:center; z-index:12; opacity:0; transition:opacity .5s; pointer-events:none; max-width:min(520px,90vw); }
#happening.show { opacity:1; } #happening .muted { font-size:13px; }
#live { right:12px; top:198px; z-index:6; display:none; pointer-events:none; text-align:right; max-width:40vw; }
#live .chip { display:inline-block; background:var(--card); border-radius:10px; padding:2px 9px; margin:0 0 4px 4px; font-size:13px; }
#pockets { right:12px; top:150px; z-index:17; display:none; gap:6px; }
#pockets .pocket { width:40px; height:40px; border-radius:12px; border:0; background:var(--card); font-size:22px; position:relative; box-shadow:0 2px 8px rgba(51,65,92,.2); pointer-events:auto; cursor:pointer; padding:0; }
#pockets .pocket.empty { display:inline-flex; align-items:center; justify-content:center; opacity:.45; box-shadow:none; }
#pockets .pocket .key { position:absolute; left:-4px; top:-6px; font-size:10px; background:var(--ink); color:#fff; border-radius:6px; padding:0 4px; }
body.touch #pockets { top:128px; } body.touch #live { top:174px; } body.touch #happening { top:96px; }
#prompt .seal { color:#a8740c; font-weight:600; font-size:13px; }
.screen .event-card { text-align:center; } .screen .event-card .choices { display:flex; flex-wrap:wrap; gap:8px; justify-content:center; margin:10px 0; }
.screen .pocket { font-size:18px; margin:0 2px; }
/* ---- Graphics PR 3: the phone HUD. Three rows at the top, inside the safe area, and the prompt by the thumb:
   row 1: the round bar (left), coins and the sun clock (right); row 2: the book chip and merged-note counter (left),
   the ticker (centre), what is on now (right); row 3: the delivery chip (right), which opens into a drawer.
   The prompt sits above the action pads. Nothing covers the middle of the screen, where the courier is. */
#toast.critical { background:#fff3c4; box-shadow:inset 0 0 0 2px #e0a030; color:#5a3d12; }
#notify-count, #book-chip { display:none; }
body.touch { --st:env(safe-area-inset-top); --sl:env(safe-area-inset-left); --sr:env(safe-area-inset-right); --sb:env(safe-area-inset-bottom); }
body.touch #round-bar, body.touch.round #round-bar { left:calc(8px + var(--sl)); top:calc(4px + var(--st)); transform:none; font-size:12px; padding:3px 10px; }
body.touch #round-bar .bar { width:56px; }
body.touch #purse { top:calc(4px + var(--st)); right:calc(64px + var(--sr)); font-size:12px; padding:2px 8px; min-width:0; }
body.touch #purse .chain { font-size:11px; margin-top:0; }
body.touch #day-info, body.touch #happening { display:none !important; }
body.touch #toast, body.touch.round #toast { top:calc(38px + var(--st)); max-width:min(52vw, 440px); font-size:13px; padding:4px 12px; border-radius:10px; transform:translate(-50%, -6px); transition:opacity .15s, transform .15s;
  overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
body.touch #toast.show { transform:translate(-50%, 0); }
body.touch.reduce-motion #toast { transform:translateX(-50%); transition:opacity .2s; }
body.touch #book-chip { left:calc(8px + var(--sl)); top:calc(38px + var(--st)); background:var(--card); border-radius:10px; padding:3px 10px; font-size:13px; z-index:11; pointer-events:auto; cursor:pointer; box-shadow:0 2px 8px rgba(51,65,92,.18); }
body.touch #notify-count { left:calc(66px + var(--sl)); top:calc(38px + var(--st)); background:var(--card); color:#c0506a; border-radius:10px; padding:3px 9px; font-size:12px; font-weight:700; z-index:11; pointer-events:none; }
body.touch #notify-count.show { display:block; }
body.touch #stamps:not(.open) { display:none !important; }
body.touch #stamps.open { top:calc(70px + var(--st)); left:calc(8px + var(--sl)); max-width:min(60vw, 420px); z-index:15; pointer-events:auto; }
body.touch #live { top:calc(38px + var(--st)); right:calc(8px + var(--sr)); max-width:22vw; max-height:28px; overflow:hidden; white-space:nowrap; }
body.touch #live .chip { font-size:11px; padding:2px 7px; }
body.touch #deliveries { top:calc(72px + var(--st)); right:calc(8px + var(--sr)); width:auto; max-width:min(320px, 46vw); padding:4px 10px; font-size:12px; pointer-events:auto; }
body.touch #deliveries .chip-head { cursor:pointer; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin:0; font-weight:600; }
body.touch #deliveries .chip-head i { display:inline-block; font-style:normal; color:var(--accent, var(--accent-ink)); }
body.touch #deliveries .chip-head .due { color:var(--hot); } body.touch #deliveries .caret { opacity:.6; margin-left:2px; }
body.touch #deliveries:not(.open) .row, body.touch #deliveries:not(.open) .help { display:none; }
body.touch #deliveries.open { max-height:calc(100vh - 72px - 200px - var(--st) - var(--sb)); overflow:auto; }
body.touch #deliveries .row { min-height:36px; } body.touch #deliveries .ret { width:30px; height:30px; font-size:14px; }
body.touch #deliveries .help { font-size:11px; margin-top:2px; }
body.touch #prompt { left:auto; right:calc(14px + var(--sr)); top:auto; bottom:calc(182px + var(--sb)); transform:none; max-width:240px; font-size:13px; text-align:left; padding:6px 12px; }
body.touch #pockets { top:auto; bottom:calc(16px + var(--sb)); right:calc(244px + var(--sr)); }
body.touch #charge { top:calc(110px + var(--st)); }
body.touch.drafting #prompt { display:none !important; }
body.touch #draft { top:calc(94px + var(--st)); gap:6px; max-width:calc(100vw - 16px - var(--sl) - var(--sr)); flex-wrap:nowrap; }
body.touch #draft .title { position:absolute; top:-26px; left:50%; transform:translateX(-50%); width:max-content; font-size:13px; padding:2px 10px; }
body.touch #draft .stamp { width:min(150px, 22vw); padding:6px 8px; font-size:12px; }
body.touch #draft .stamp .tags { display:none; }
body.touch.drawer-open #prompt { display:none !important; } body.touch #deliveries.open { z-index:17; }
/* ---- Graphics PR 4: the UI foundation. One card, three buttons, one chip; the display font for headings and numbers;
   icons; screens that fade in and out; the warmth bar's pulse. New screens follow these rules:
   - one card component (.card), three button styles (.btn, .btn.secondary, .btn.danger), one chip style (.chip);
   - rarity is always a rim colour (--rar-*) and a corner gem; the courier colour is always a left band or a tint;
   - numbers use the display font with tabular figures (.num). */
.ic { display:inline-block; width:1.15em; height:1.15em; vertical-align:-.22em; flex:none; }
.card { background-color:var(--paper); border:2px solid var(--line); border-radius:18px;
  background-image:radial-gradient(rgba(120,95,60,.05) 1px, transparent 1.2px), radial-gradient(rgba(120,95,60,.04) 1px, transparent 1.2px);
  background-size:7px 7px, 11px 11px; background-position:0 0, 3px 5px; }
.card h1, .card h2, .card h3, #round-bar, #draft .title, #dialogue .name, #deliveries .head, #settings-panel b, #shop .head, #questlog .head, #map .head { font-family:var(--display); font-weight:600; letter-spacing:.2px; }
.card h1 { font-size:34px; font-weight:700; } .card h2 { font-size:24px; } .card h3 { font-size:17px; }
.card h1::after, .card h2::after { content:''; display:block; width:min(60%, 220px); height:6px; margin:6px auto 2px;
  background:radial-gradient(circle at 3px 3px, var(--line) 1.6px, transparent 2px) 0 0 / 9px 6px repeat-x; }
.card.wide h2::after { margin-left:auto; margin-right:auto; }
.num, #round-warmth, #purse .coins b, #shop-coins, #res-coins, .stamp .n { font-family:var(--display); font-variant-numeric:tabular-nums; }
.btn { font:600 17px var(--display); letter-spacing:.3px; min-height:40px; border-radius:12px 12px 12px 12px; background:var(--accent); color:#fff;
  box-shadow:0 3px 0 var(--accent-ink), 0 4px 10px rgba(51,65,92,.18); transition:transform .08s, box-shadow .08s, filter .12s; position:relative; }
.btn:active:not(:disabled) { transform:translateY(2px); box-shadow:0 1px 0 var(--accent-ink), 0 2px 6px rgba(51,65,92,.18); }
.btn.secondary { background:var(--paper); color:var(--ink); box-shadow:inset 0 0 0 2px var(--line), 0 3px 0 rgba(51,65,92,.22); }
.btn.danger { background:var(--bad); box-shadow:0 3px 0 #7d2f25, 0 4px 10px rgba(51,65,92,.18); }
.btn.small { min-height:32px; } .btn.tiny { min-height:26px; box-shadow:0 2px 0 var(--accent-ink); }
.btn.tiny:disabled, .btn.small:disabled { box-shadow:none; }
body.touch .btn { min-height:44px; } body.touch .btn.tiny { min-height:34px; }
.chip { font-family:inherit; }
#settings-btn, #quest-btn { display:flex; align-items:center; justify-content:center; }
#settings-btn .ic { width:24px; height:24px; } #quest-btn .ic { width:22px; height:22px; }
#touch .pad .ic { width:28px; height:28px; } #touch .pad-send .ic { width:24px; height:24px; }
/* screens: in over 180 ms (cards stagger by 40 ms); out over 120 ms as a ghost (feel.ts leave()) */
.screen { animation:scrIn .18s ease-out both; } .screen > .card { animation:cardIn .18s cubic-bezier(.2,.9,.3,1.2) both; }
.screen .stamps > *, .screen .couriers > *, .screen .daycards > * { animation:cardIn .2s ease-out both; }
.screen .stamps > :nth-child(2), .screen .couriers > :nth-child(2), .screen .daycards > :nth-child(2) { animation-delay:.04s; }
.screen .stamps > :nth-child(3), .screen .couriers > :nth-child(3), .screen .daycards > :nth-child(3) { animation-delay:.08s; }
.screen .stamps > :nth-child(4), .screen .couriers > :nth-child(4), .screen .daycards > :nth-child(4) { animation-delay:.12s; }
.screen .stamps > :nth-child(n+5), .screen .couriers > :nth-child(n+5) { animation-delay:.16s; }
.screen-ghost { position:fixed; inset:0; display:flex; align-items:safe center; justify-content:safe center; overflow:hidden; background:rgba(207,230,245,.82); z-index:20; pointer-events:none; animation:scrOut .12s ease-in forwards; font-family:var(--body); color:var(--ink); }
@keyframes scrIn { from { opacity:0; } to { opacity:1; } }
@keyframes scrOut { to { opacity:0; transform:scale(.985); } }
@keyframes cardIn { from { opacity:0; transform:translateY(8px) scale(.97); } to { opacity:1; transform:none; } }
body.reduce-motion .screen, body.reduce-motion .screen > .card, body.reduce-motion .screen .stamps > *, body.reduce-motion .screen .couriers > *, body.reduce-motion .screen .daycards > * { animation:none; }
/* the warmth bar: a pulse when it goes up, a ✓ burst when the target is met */
#round-bar { position:fixed; } #round-bar.up .bar { animation:warmUp .45s ease-out; }
#round-bar .burst { position:absolute; right:-6px; top:-10px; font:700 18px var(--display); color:var(--good); pointer-events:none; animation:burst 1.1s ease-out forwards; }
#round-bar.burst .bar { box-shadow:0 0 0 0 rgba(63,143,90,.6); animation:metRing .9s ease-out; }
@keyframes warmUp { 0% { transform:scaleY(1); } 35% { transform:scaleY(1.7); box-shadow:0 0 8px 2px rgba(242,166,90,.7); } 100% { transform:scaleY(1); } }
@keyframes metRing { from { box-shadow:0 0 0 0 rgba(63,143,90,.7); } to { box-shadow:0 0 0 10px rgba(63,143,90,0); } }
@keyframes burst { 0% { opacity:0; transform:scale(.4); } 25% { opacity:1; transform:scale(1.4); } 100% { opacity:0; transform:translateY(-14px) scale(1); } }
body.reduce-motion #round-bar.up .bar, body.reduce-motion #round-bar.burst .bar { animation:none; }
/* ---- Graphics PR 5: Stamp art. Cards carry the stamp at the top; chips carry a small one before the name. */
.stamp .art { display:flex; justify-content:center; margin:-2px 0 4px; } .stamp .art svg { filter:drop-shadow(0 2px 3px rgba(51,65,92,.22)); }
#draft .stamp .art { float:left; margin:0 8px 2px 0; } #draft .stamp { min-height:84px; }
.chip svg.stampart, .item svg.stampart { vertical-align:-.3em; margin-right:2px; } .shop .item svg.stampart { flex:none; }
svg.stampart .foil { animation:foil 3.2s ease-in-out infinite; transform-box:fill-box; }
@keyframes foil { 0%, 100% { opacity:.25; } 50% { opacity:.95; } }
body.reduce-motion svg.stampart .foil { animation:none; opacity:.5; }
body.touch #draft .stamp .art svg { width:40px; height:48px; }
/* ---- Graphics PR 6: seals, the Stamp detail pop-up, the flight into the book */
[data-stamp], [data-seal] { cursor:pointer; } .art-btn { display:inline-flex; flex:none; }
#stamps .syn svg.seal, .screen svg.seal { vertical-align:-.3em; } #stamps .syn.combo { background:#ead9fb; }
#stamp-detail { inset:0; z-index:70; display:flex; align-items:center; justify-content:center; background:rgba(51,65,92,.35); animation:scrIn .15s ease-out; pointer-events:auto; }
#stamp-detail .sheet { background:var(--paper); border:2px solid var(--line); border-radius:18px; padding:16px 22px; width:min(320px, 86vw); text-align:center; box-shadow:0 10px 30px rgba(51,65,92,.35); animation:cardIn .2s cubic-bezier(.2,.9,.3,1.2); }
#stamp-detail .big svg { filter:drop-shadow(0 4px 8px rgba(51,65,92,.3)); transform:rotate(-3deg); }
#stamp-detail h3 { font-family:var(--display); font-size:22px; margin:8px 0 2px; } #stamp-detail p { margin:6px 0; font-size:14px; }
#stamp-detail .kind { font-family:var(--display); text-transform:uppercase; letter-spacing:1px; font-size:12px; }
body.touch #stamp-detail .big svg { width:140px; height:168px; }
.stamp-fly { z-index:80; pointer-events:none; filter:drop-shadow(0 6px 10px rgba(51,65,92,.35)); }
.stamp-ink { z-index:80; width:28px; height:28px; border-radius:50%; pointer-events:none; border:3px solid #c8323c; animation:ink .4s ease-out forwards; }
@keyframes ink { from { transform:scale(.4); opacity:.9; } to { transform:scale(1.8); opacity:0; } }
body.reduce-motion #stamp-detail, body.reduce-motion #stamp-detail .sheet { animation:none; }
#stamp-gallery { position:fixed; inset:0; overflow:auto; background:var(--paper-2); z-index:100; padding:16px; font-family:var(--body); color:var(--ink); }
#stamp-gallery h2 { font-family:var(--display); margin:16px 0 8px; } #stamp-gallery .grid { display:flex; flex-wrap:wrap; gap:14px; }
#stamp-gallery figure { margin:0; width:110px; text-align:center; font-size:11px; } #stamp-gallery figure.fallback figcaption { color:var(--bad); }
/* ---- Graphics PR 9: screens */
.sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); }
.sticky-foot { position:sticky; bottom:0; margin:12px 0 0; padding:12px 0 4px; background:linear-gradient(rgba(255,250,242,0), var(--paper) 30%); text-align:center; z-index:2; }
.sticky-foot .btn { margin:2px 4px; }
.brief { text-align:left; max-width:520px; } .brief .brief-top { text-align:center; }
.brief .block { border:2px solid var(--line); border-radius:12px; padding:8px 12px; margin:8px 0; background:var(--paper); }
.brief .block-head { font:600 13px/1 var(--display); text-transform:uppercase; letter-spacing:.08em; color:var(--accent-ink); display:flex; align-items:center; gap:6px; margin-bottom:6px; }
.brief .today-row { display:flex; gap:12px; align-items:flex-start; } .brief .today-row > div:first-child { flex:1; } .brief h2 { text-align:left; margin:0 0 4px; }
.brief .target { text-align:center; min-width:88px; background:var(--cs, #fff1dc); border-radius:10px; padding:6px 8px; } .brief .target .muted { display:block; font-size:11px; }
.brief .target b { display:block; font:700 34px/1.1 var(--display); font-variant-numeric:tabular-nums; color:var(--accent-ink); }
.brief .block.watch { border-color:#e5b4a4; background:#fff1ec; } .brief .block.watch .block-head { color:var(--bad); }
.brief details.rules { margin:6px 2px; font-size:13px; } .brief details.rules summary { cursor:pointer; opacity:.75; }
.postcard { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.1fr); gap:16px; max-width:760px; text-align:left; padding:20px; }
.postcard .pc-pic { position:relative; align-self:start; border:6px solid #fff; border-radius:4px; box-shadow:0 4px 14px rgba(51,65,92,.25); transform:rotate(-2deg); background:#e8dccb; aspect-ratio:4/3; overflow:hidden; }
.postcard .pc-pic img, .postcard .pc-blank { width:100%; height:100%; object-fit:cover; display:block; background:linear-gradient(#ffd8a8, #f2a65a 60%, #8a6a9a); }
.postcard .pc-stamp { position:absolute; right:6px; top:6px; width:38px; height:46px; background:var(--paper); border:2px dashed var(--accent); display:flex; align-items:center; justify-content:center; color:var(--accent-ink); }
.postcard .pc-mark { position:absolute; right:34px; top:30px; font:700 12px var(--display); color:#d9506a; border:2px solid #d9506a; border-radius:50%; padding:10px 6px; transform:rotate(-14deg); opacity:.8; }
.postcard .pc-body { border-left:2px dashed var(--line); padding-left:16px; } .postcard h2 { text-align:left; }
.warm-bar { height:10px; border-radius:5px; background:#33415c22; overflow:hidden; margin:2px 0 8px; }
.warm-bar i { display:block; height:100%; width:var(--w); background:var(--accent); border-radius:5px; animation:fillBar .9s cubic-bezier(.2,.8,.2,1) both; }
.warm-bar.met i { background:var(--good); }
@keyframes fillBar { from { width:0; } }
.postcard .stars span { display:inline-block; color:#f2b705; animation:starIn .35s ease-out both; animation-delay:var(--d); }
@keyframes starIn { from { transform:scale(0) rotate(-40deg); opacity:0; } 70% { transform:scale(1.35); opacity:1; } to { transform:none; opacity:1; } }
body.reduce-motion .warm-bar i, body.reduce-motion .postcard .stars span { animation:none; }
@media (max-width:640px) { .postcard { grid-template-columns:1fr; } .postcard .pc-pic { max-height:34vh; } .postcard .pc-body { border-left:0; padding-left:0; } }
.shelves .shelf-row { margin:6px 0 10px; } .shelves .shelf-name { font:600 13px var(--display); text-transform:uppercase; letter-spacing:.08em; color:var(--accent-ink); margin:4px 2px; border-bottom:2px dotted var(--line); padding-bottom:2px; }
.shop-items .stamp { position:relative; } .shop-items .icon-art { display:flex; align-items:center; justify-content:center; height:72px; color:var(--accent-ink); } .shop-items .icon-art .emoji { font-size:40px; }
.sold-mark { position:absolute; left:50%; top:38%; transform:translate(-50%,-50%) rotate(-16deg); font:700 22px var(--display); letter-spacing:.12em; color:#c23b57; border:3px double #c23b57; border-radius:8px; padding:2px 10px; background:#fffaf2cc; pointer-events:none; }
.stamp.sold > :not(.sold-mark) { opacity:.45; }
.price-tag:not(:disabled) { position:relative; padding-left:16px; border-radius:6px 10px 10px 6px; } .price-tag:not(:disabled)::before { content:''; position:absolute; left:6px; top:50%; width:5px; height:5px; margin-top:-2.5px; border-radius:50%; background:var(--paper); }

#shop .shop > .wr-row, #shop .shop > .shop-stage, #shop .shop > .shelf-row { grid-column:1 / -1; } #shop .item-card { width:min(180px,44vw); }
#shop .shop-stage { display:flex; justify-content:center; }
/* F2: the evening is a full page: a sticky header and a grid of panels. */
.evening-page { display:block !important; padding:0 0 24px; background:linear-gradient(#cfe6f5,#e9f3df); }
.evening-page .eve-top { position:sticky; top:0; z-index:3; display:flex; flex-wrap:wrap; align-items:center; gap:10px 18px; padding:10px calc(16px + var(--sl, 0px)) 10px; background:rgba(255,250,242,.96); box-shadow:0 2px 10px rgba(51,65,92,.18); }
.evening-page .eve-top h2 { margin:0; font-size:22px; flex:1 1 220px; }
.evening-page .eve-pills { display:flex; flex-wrap:wrap; gap:6px; }
.evening-page .eve-status { margin:6px 16px 0; }
.evening-page .eve-tabs { flex:1 0 100%; display:flex; flex-wrap:wrap; gap:6px; } .evening-page .eve-tabs .btn.on { box-shadow:inset 0 0 0 3px var(--accent-ink, #33415c); }
.evening-page .eve-page { padding:12px calc(14px + var(--sl, 0px)) 0; min-height:calc(100vh - 140px); } .evening-page .eve-page .eve-panel { max-width:1200px; margin:0 auto; }
.evening-page .stamp-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:8px; margin-top:8px; }
.evening-page .bcard.on { box-shadow:inset 0 0 0 2px var(--accent), 0 2px 8px rgba(51,65,92,.14); } .evening-page .bcard.empty { align-items:center; justify-content:center; min-height:72px; background:transparent; border:2px dashed var(--line); box-shadow:none; }
.evening-page .st-filters { display:flex; flex-wrap:wrap; align-items:center; gap:4px 6px; margin:6px 0; }
.evening-page .eve-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr)); gap:14px; padding:12px calc(14px + var(--sl, 0px)) 0; align-items:start; }
.evening-page .eve-panel { max-width:none; width:auto; margin:0; text-align:left; }
.evening-page .eve-panel h3 { margin-top:0; } .evening-page .eve-panel h4 { margin:10px 0 4px; }
.evening-page .book-list, .evening-page .hire-list { display:flex; flex-direction:column; gap:8px; margin-top:8px; }
.evening-page .hire { background:var(--paper); border-radius:12px; padding:8px 10px; box-shadow:0 2px 8px rgba(51,65,92,.14); }
.evening-page .hire p { margin:4px 0; }
.evening-page .pip { display:inline-block; width:14px; height:18px; margin:0 2px 3px 0; border:2px dashed var(--line); border-radius:3px; }
.evening-page .pip.full { border-style:solid; border-color:var(--accent); background:#fff; } .evening-page .pip.over { border-color:var(--bad,#d9506a); }
.evening-page .bcard { display:flex; gap:8px; background:var(--paper); border-radius:12px; padding:8px; box-shadow:0 2px 8px rgba(51,65,92,.14); }
.evening-page .bcard .art-btn { cursor:pointer; flex:none; }

.page-slots { display:flex; flex-wrap:wrap; gap:3px; margin:2px 0 8px; } .page-slots .slot { width:24px; height:28px; border:2px dashed var(--line); border-radius:4px; display:inline-flex; align-items:center; justify-content:center; }
.page-slots .slot.full { border-style:solid; border-color:var(--accent); background:#fff; cursor:pointer; }
.round-end { max-width:560px; } .end-banner { margin:0 0 10px; padding:14px 16px 8px; border-radius:12px; background:linear-gradient(135deg, #ffe6b0, #ffd18a); }
.end-banner.won { background:linear-gradient(135deg, #d9f2c8, #ffe6a0); } .end-banner.lost { background:linear-gradient(135deg, #f0e0d8, #e8e4dc); }
.day-strip { display:flex; gap:6px; overflow-x:auto; padding:4px 2px 8px; } .day-strip .day { flex:1 0 86px; background:var(--paper); border:2px solid var(--line); border-radius:10px; padding:6px; display:flex; flex-direction:column; align-items:center; font-size:12px; gap:2px; }
.day-strip .day.met { border-color:var(--good); } .day-strip .day .w { font:600 15px var(--display); font-variant-numeric:tabular-nums; } .day-strip .day .tick { font-weight:700; } .day-strip .day.met .tick { color:var(--good); } .day-strip .day:not(.met) .tick { color:var(--bad); }
.fb-pages { display:grid; grid-template-columns:repeat(auto-fill, minmax(250px, 1fr)); gap:10px; }
.fb-page { border:2px solid var(--line); border-radius:10px; padding:8px 10px; text-align:left; font-size:13px; } .fb-page h3 { margin:0 0 4px; font-size:16px; } .fb-page.unmet { border-style:dashed; } .fb-page.full { border-color:#e0a030; }
.fb-tasks { list-style:none; padding:0; margin:6px 0; } .fb-tasks li.done { font-weight:600; } .fb-name input { font:inherit; width:9em; margin:2px 6px 2px 4px; padding:2px 6px; border-radius:6px; border:2px solid var(--line); }
.fb-trick { margin:6px 0 4px; } .fb-teach { margin:6px 0; padding:6px 8px; border-radius:8px; background:#33415c10; } .fb-teach p { margin:0 0 4px; } .fb-teach .btn { display:block; width:100%; margin:4px 0; text-align:left; }
.fb-first { text-align:center; margin-bottom:10px; } .fb-first .btn { margin:4px; }
.fb-ask-row { display:flex; gap:10px; justify-content:center; flex-wrap:wrap; }
.ui.fb-ask { position:fixed; left:0; right:0; bottom:18vh; display:flex; justify-content:center; z-index:30; pointer-events:none; } .ui.fb-ask .card { pointer-events:auto; max-width:360px; text-align:center; }
.album { max-width:760px; } .album-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(84px, 1fr)); gap:8px; }
.album-cell { font:inherit; border:0; background:transparent; display:flex; flex-direction:column; align-items:center; gap:2px; font-size:11px; color:inherit; cursor:pointer; padding:4px; border-radius:8px; text-align:center; } .album-cell:hover, .album-cell:focus-visible { background:#33415c10; }
/* A6: courier story letters in the Album. */
.album-letters { margin:6px 0; } .album-letters .letter { margin:2px 0; } .album-letters summary { cursor:pointer; font-weight:600; } .album-letters .letter.locked { font-size:13px; }
/* A5: the Commissions board. */
.commission-list { display:flex; flex-direction:column; gap:6px; } .commission { display:flex; gap:10px; align-items:center; padding:8px 10px; border-radius:10px; background:rgba(255,255,255,.6); text-align:left; }
.commission .emoji { font-size:24px; } .commission > div:nth-child(2) { flex:1; } .commission.done { background:rgba(220,245,220,.7); } .commission.locked { opacity:.6; } .commission-state { white-space:nowrap; font-size:13px; }
/* M24: wax seals on Stamps that won a round, badges and milestones. */
.album-cell { position:relative; } .wax { position:absolute; top:44px; right:10px; width:20px; height:20px; border-radius:50%; box-shadow:inset 0 -2px 0 #0003, 0 1px 2px #0004; }
.wax::after { content:''; position:absolute; inset:5px; border-radius:50%; border:1.5px solid #fff8; }
.wax-plain { background:#b55a4a; } .wax-bronze { background:radial-gradient(circle at 35% 30%, #e7a76a, #9b5a2a); } .wax-silver { background:radial-gradient(circle at 35% 30%, #f4f6f8, #8d97a3); }
.wax-gold { background:radial-gradient(circle at 35% 30%, #ffe28a, #c8901a); } .wax-aurora { background:conic-gradient(#7fe3c4, #7b5cd6, #ff9fd0, #ffd166, #7fe3c4); }
.end-badges { display:flex; gap:8px; justify-content:center; flex-wrap:wrap; margin:6px 0; } .badge-chip { display:flex; flex-direction:column; align-items:center; min-width:96px; padding:6px 8px; border-radius:12px; background:var(--card, #fff); box-shadow:0 1px 3px #0002; }
.badge-chip .bi { font-size:24px; } .badge-chip b { font-size:12px; } .badge-chip small { font-size:10px; opacity:.75; text-align:center; } .badge-chip.r3 { outline:2px solid #e2b13c; } .badge-chip.r2 { outline:1px solid #9aa7b8; }
.badge-chip.locked { opacity:.45; } .milestone-line { font-size:12px; } .master-title { font-style:italic; color:var(--c, #c84); }
.album-cell.locked { cursor:default; } .album-cell.locked svg { filter:grayscale(1) brightness(1.6) contrast(.4); opacity:.45; }
.album-cell .blank-seal { width:56px; height:56px; border-radius:50%; border:3px dashed var(--line); }
.album .tabs { display:flex; flex-wrap:wrap; gap:4px; margin:4px 0 10px; border-bottom:2px solid var(--line); padding-bottom:6px; justify-content:center; }
.album .tab { font:600 13px var(--display); border:0; border-radius:8px; padding:6px 12px; background:#33415c12; color:var(--ink); cursor:pointer; min-height:34px; } .album .tab.on { background:var(--accent); color:#fff; }
.album .album-count { text-align:center; } .album h4 { margin:8px 0 2px; }
.album-cell.combo-hint .hint { font-size:10px; color:var(--muted, #6b7280); font-style:italic; max-width:110px; }
#album h4.album-sub { margin:10px 0 4px; font-size:13px; color:var(--style); }
.album-grid.parcels { grid-template-columns:repeat(auto-fill, minmax(112px, 1fr)); }
.album-cell.parcel { cursor:default; } .album-cell.parcel small { font-size:10px; } .album-cell .first { font-size:9.5px; opacity:.75; line-height:1.15; text-align:center; }
.album-cell .stars { color:#e2a92c; letter-spacing:1px; font-size:12px; }
.parcel-shot { width:96px; height:96px; background-size:800% 100%; background-repeat:no-repeat; background-position:0 0; image-rendering:auto; }
.parcel-shot.silhouette { filter:brightness(0); opacity:.28; } .parcel-shot.none { background:#33415c10; border-radius:10px; }
/* Play test: the parcels stand still on hover (the turning strip was busy). */
body.reduce-motion .parcel-shot { animation:none !important; }
.album-grid.days { grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); } .album-cell.day { cursor:default; align-items:flex-start; text-align:left; background:var(--paper); border:2px solid var(--line); border-radius:10px; padding:6px 8px; }
.album-cell.day.festival:not(.locked) { border-color:#e2a92c; } .album-cell.day.locked { opacity:.5; }
.album .story-chain ol, .album .giver ul { margin:2px 0 6px; padding-left:22px; } .album .chapter, .album .favour { margin:3px 0; } .album .chapter:not(.done), .album .favour:not(.done) { opacity:.6; }
.album .favour .tick { display:inline-block; width:1em; } .album .letter-text { white-space:pre-line; font-style:italic; }
.album-couriers { display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:10px; width:100%; }
.album-courier { display:flex; gap:10px; align-items:flex-start; background:var(--soft); border-radius:12px; padding:8px; } .album-courier.unplayed { opacity:.6; }
.album-courier img, .album-courier .emoji { width:72px; height:72px; flex:none; font-size:44px; text-align:center; } .album-courier dl { display:grid; grid-template-columns:auto auto; gap:0 8px; margin:4px 0 0; font-size:12px; } .album-courier dd { margin:0; font-weight:700; }
#settings-panel .set-head { text-align:center; padding:0 36px; } #settings-panel .set-head b { display:inline; font-size:24px; }
#settings-panel #settings-close { position:absolute; top:12px; right:12px; margin:0; width:36px; height:36px; min-height:36px; padding:0; border-radius:50%; font-size:16px; box-shadow:inset 0 0 0 2px var(--line); }
#settings-panel .tabs { justify-content:center; }
#settings-panel .tabs { display:flex; flex-wrap:wrap; gap:4px; margin:8px 0 10px; border-bottom:2px solid var(--line); padding-bottom:6px; }
#settings-panel .tab { font:600 13px var(--display); border:0; border-radius:8px; padding:6px 10px; background:#33415c12; color:var(--ink); cursor:pointer; min-height:32px; }
#settings-panel .tab.on { background:var(--accent); color:#fff; }
#settings-panel .seg { display:flex; gap:12px; margin:4px 0 10px; } #settings-panel .seg label { display:inline-block; }
body.touch #settings-panel .tab { min-height:40px; padding:8px 12px; }
#deliveries .row .num { font:700 11px var(--display); width:16px; height:16px; border-radius:50%; background:var(--tint); color:#fff; display:inline-flex; align-items:center; justify-content:center; flex:none; }
#edge-arrows .edge b { position:absolute; left:0; right:0; top:2px; font:700 11px/24px var(--display); color:#fff; text-shadow:0 0 2px #000; }
.screen > .card, #settings-panel, #deliveries, #purse, #prompt, #round-bar { zoom:var(--ui-scale, 1); }
.turf-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-weight: 700; font-size: 0.85em; }
.turf-badge.turf { background: color-mix(in srgb, var(--courier, #e8a33d) 22%, transparent); }
.turf-badge.tough { background: rgba(120, 90, 200, 0.18); }
.tmr-turf { display: block; margin: 4px 0; }
/* ---- UX: full-screen menus (courier select, wardrobe, Album, the round's shop, the briefing). The screen holds one
   card that fills it: a fixed head and foot, and panes inside that scroll on their own when they must. */
.screen.full, .screen-ghost.full { align-items:stretch; justify-content:stretch; padding:12px; box-sizing:border-box; overflow:hidden; }
.screen.full > .card, .screen-ghost.full > .card { flex:1; width:100%; max-width:none; max-height:none; min-width:0; min-height:0; box-sizing:border-box; display:flex; flex-direction:column; overflow:auto; overscroll-behavior:contain; padding:14px 22px 12px; text-align:left; }
.screen.full > .card > *, .screen-ghost.full > .card > * { flex-shrink:0; }
.screen.full .sticky-foot { margin-top:auto; padding-top:10px; }
.screen.full .card.wide h2::after { margin:4px auto 0; } .screen.full .nr-head h2::after { display:none; } .screen.full .nr-head h2 { font-size:28px; }
/* The live stage both screens share: the courier's colour as a soft spotlight on paper. */
.nr-stage, .screen.full .wr-stage { position:relative; min-width:0; min-height:0; border-radius:16px; overflow:hidden;
  background:radial-gradient(ellipse 60% 26% at 50% 84%, var(--cs, #fff1dc) 0 60%, transparent 100%), radial-gradient(ellipse at 50% 40%, #fff 0, var(--paper-2) 75%);
  box-shadow:inset 0 0 0 2px color-mix(in srgb, var(--c, #c84) 30%, transparent); }
/* Courier select: the courier on the left, live, with the strip and Start beneath; everything about them on the right. */
.screen.full .nr { gap:8px; }
.nr-main { flex:1 1 0; min-height:0; display:grid; grid-template-columns:minmax(260px, 30%) minmax(0, 1fr); grid-template-rows:minmax(0, 1fr) auto auto;
  grid-template-areas:"stage right" "strip right" "go right"; gap:10px 18px; }
.nr-stage { grid-area:stage; display:flex; flex-direction:column; }
.nr-stage .nr-live { flex:1; min-height:0; width:100%; display:block; }
.nr-stage .nr-figure { flex:1; min-height:0; width:100%; object-fit:contain; display:flex; align-items:center; justify-content:center; font-size:96px; }
.nr-stage .nr-figure.portrait { object-fit:contain; padding:20%; box-sizing:border-box; }
.nr-caption { position:absolute; left:0; right:0; top:10px; text-align:center; pointer-events:none; } .nr-caption b { font:700 26px var(--display); color:var(--c, var(--ink)); } .nr-caption .muted { display:block; font-size:13px; }
.screen .nr-strip { grid-area:strip; display:flex; flex-wrap:nowrap; gap:6px; justify-content:center; margin:0; padding:2px; overflow:visible; }
.screen .nr-strip .courier-card { flex:1 1 0; min-width:0; width:auto; padding:6px 2px 5px; }
.screen .nr-strip .courier-card .portrait { width:46px; height:46px; margin:-2px 0 0; } .screen .nr-strip .courier-card b { font-size:14px; } .screen .nr-strip .courier-card .muted { display:none; }
.nr-go { grid-area:go; } .nr-go .nr-start { width:100%; margin:0; font-size:19px; padding:10px; }
.nr-right { grid-area:right; min-width:0; min-height:0; overflow:auto; overscroll-behavior:contain; display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1.08fr); gap:12px; align-items:start; align-content:start; }
.nr-col { display:flex; flex-direction:column; gap:8px; min-width:0; } .nr-subclasses { min-width:0; } .nr-subclasses[hidden] { display:none; }
.nr-subclasses h4 { margin:2px 0 6px; } .nr-subclasses .nr-subs { grid-template-columns:minmax(0, 1fr); } .nr-subclasses .nr-ranks { margin:4px 0 2px; } .nr-subclasses .nr-ranks li { grid-template-columns:22px minmax(0, 1fr) auto; align-items:baseline; } .nr-subclasses .nr-ranks .rk { grid-row:auto; }
.nr-subclasses .nr-ranks .need { white-space:nowrap; padding-left:8px; } .nr-detail .nr-name { margin:0 0 2px; } .nr-detail .nr-who p:first-of-type { margin-top:0; }
.screen .nr-detail { max-height:none; overflow:visible; padding:10px 16px; }
.nr-detail .nr-name { font-size:26px; } .nr-detail .nr-who p { font-size:15px; } .nr-detail .nr-small { font-size:13px; }
/* Wardrobe: the courier on the left at all times; the clothes scroll on the right. */
.wr-main { flex:1 1 0; min-height:0; display:grid; grid-template-columns:minmax(260px, 34%) minmax(0, 1fr); gap:16px; margin-top:8px; }
.screen.full .wr-stage { margin:0; padding:10px; display:flex; flex-direction:column; align-items:stretch; justify-content:stretch; gap:6px; }
.screen.full .wr-who { flex:1; min-width:0; min-height:0; display:flex; flex-direction:column; align-items:stretch; gap:4px; }
.screen.full .wr-who .wr-live { flex:1; min-height:0; width:100%; height:auto; background:none; border-radius:12px; }
.screen.full .wr-who .wr-figure, .screen.full .wr-who .portrait, .screen.full .wr-who .icon { flex:1; min-height:0; width:100%; height:auto; object-fit:contain; border-radius:12px; background:none; text-align:center; font-size:96px; }
.screen.full .wr-who.trying .wr-figure { transform:none; }
.wr-name { display:flex; flex-direction:column; align-items:center; text-align:center; } .wr-name b { font-size:24px; color:var(--c, var(--ink)); }
.screen.full .wr-who small, .screen.full .wr-who.trying small#wr-trying { display:block; min-height:1.3em; }
.wr-nav { display:flex; align-items:center; justify-content:space-between; gap:8px; } .wr-nav .btn { margin:0; min-width:64px; }
.wr-right { min-width:0; min-height:0; overflow:auto; overscroll-behavior:contain; padding:0 6px 6px 2px; }
.wr-right .wr-wearing { margin-top:0; }
/* The Album: the tabs and Back stay put; the page scrolls. */
.screen.full .album { max-width:none; } .screen.full .album > h2 { text-align:center; }
.screen.full .album-body { flex:1 1 0; min-height:0; overflow:auto; overscroll-behavior:contain; padding:0 4px; }
.screen.full .album .sticky-foot { margin-top:0; padding-top:8px; background:none; }
.screen.full .album-grid { grid-template-columns:repeat(auto-fill, minmax(96px, 1fr)); }
/* Play test: day cards kept the Stamp grid's narrow columns on the full screen and overlapped. */
.screen.full .album-grid.days, .album-grid.days { grid-template-columns:repeat(auto-fill, minmax(200px, 1fr)); } .screen.full .album-grid.parcels { grid-template-columns:repeat(auto-fill, minmax(112px, 1fr)); }
.album-cell.day { min-width:0; overflow-wrap:anywhere; }
/* The round's shop: the counter and the book each scroll on their own. */
.screen.full .shop2 { width:auto; max-width:none; }
.screen.full .shop2 .shop-panes { flex:1 1 0; min-height:0; grid-template-rows:minmax(0, 1fr); align-items:stretch; }
.screen.full .shop2 .counter-pane, .screen.full .shop2 .book-pane { min-height:0; overflow:auto; overscroll-behavior:contain; padding-right:6px; }
.screen.full .shop2 .sticky-foot { margin-top:0; background:none; padding-top:8px; }
.screen.full .shop-event { justify-content:safe center; text-align:center; } .screen.full .shop-event .event-card { width:min(760px, 100%); margin:0 auto; }
/* The briefing: today (and what to watch out for) beside your book; Start always in view. */
.screen.full .brief { max-width:none; }
.brief-cols { flex:1 1 0; min-height:0; overflow:auto; overscroll-behavior:contain; display:grid; grid-template-columns:minmax(0, 1.2fr) minmax(0, 1fr); gap:6px 18px; align-items:start; align-content:center; width:min(1120px, 100%); margin:0 auto; }
.brief-cols .block { margin:6px 0; } .screen.full .brief .block { font-size:16px; }
.screen.full .brief .brief-top { margin:0 0 4px; font-size:15px; }
.screen.full .brief .sticky-foot { margin-top:0; background:none; }
.screen.full .brief .sticky-foot #start-day { min-width:min(320px, 60vw); font-size:20px; }
/* The title: the trailer's last picture, the name in the beam of the lighthouse, the three ways to play under it. */
.screen.title-screen { background:#2b1c4d; color:#fff1d6; align-items:safe center; justify-content:flex-end; padding:12px calc(4vw + env(safe-area-inset-right)) 12px 12px; box-sizing:border-box; }
.title-pic { position:fixed; inset:0; overflow:hidden; container-type:size; }
/* The picture covers the window and keeps its shape, so the lamp stays under the beam. */
.title-sky { position:absolute; top:50%; left:42%; width:max(100.4vw, 178.5vh); width:max(100.4cqw, 178.5cqh); aspect-ratio:16/9; transform:translate(-42%, -50%); background-size:100% 100%; }
.title-sky i { position:absolute; display:block; }
.t-glow { left:30.8%; top:47.9%; width:22%; aspect-ratio:1; margin:-11% 0 0 -11%; background:radial-gradient(circle, #fffbe0 0 6%, rgba(255,236,170,.85) 9%, rgba(255,214,150,.32) 24%, transparent 62%); animation:tGlow 14s linear infinite; }
.t-beam { left:30.8%; top:47.9%; width:90%; height:46%; margin-top:-12.94%; transform-origin:0 50%; background:conic-gradient(from 79deg at 0 50%, transparent, rgba(255,226,170,.28) 5deg, rgba(255,236,190,.85) 11deg, rgba(255,226,170,.28) 17deg, transparent 22deg); -webkit-mask-image:linear-gradient(90deg, #000, rgba(0,0,0,.55) 40%, transparent); mask-image:linear-gradient(90deg, #000, rgba(0,0,0,.55) 40%, transparent); animation:tBeam 14s linear infinite; }
.t-star { width:.5%; aspect-ratio:1; margin:-.25% 0 0 -.25%; border-radius:50%; background:#fff6dc; box-shadow:0 0 6px 1px rgba(255,240,200,.7); animation:tStar 4.2s ease-in-out infinite; }
/* Once round: along the picture, towards you (short and bright), the other way, and behind the tower. */
@keyframes tBeam { 0%, 30%, 100% { transform:rotate(-8deg) scaleX(1); opacity:.95; } 40% { transform:rotate(-5deg) scaleX(.5); opacity:.9; } 46% { transform:rotate(0) scaleX(.02); opacity:.6; } 54% { transform:rotate(5deg) scaleX(-.6); opacity:.6; } 66% { transform:rotate(8deg) scaleX(-1); opacity:.5; } 80% { transform:rotate(3deg) scaleX(-.4); opacity:.25; } 86% { transform:rotate(0) scaleX(.02); opacity:.15; } 93% { transform:rotate(-5deg) scaleX(.6); opacity:.6; } }
@keyframes tGlow { 0%, 34%, 56%, 100% { transform:scale(1); opacity:.9; } 46% { transform:scale(1.9); opacity:1; } 82% { transform:scale(.8); opacity:.7; } }
@keyframes tStar { 0%, 100% { opacity:.95; } 50% { opacity:.25; } }
body.reduce-motion .title-sky i { animation:none; }
.title-page { position:relative; width:min(660px, 56vw); display:flex; flex-direction:column; align-items:center; gap:clamp(8px, 2.4vh, 20px); text-align:center; }
.title-logo { margin:0; font:400 clamp(54px, min(9.6vw, 21vh), 150px)/1 var(--display); color:#fff1d6; text-shadow:0 .045em 0 #8a3a4c, 0 0 .35em rgba(255,214,150,.55); white-space:nowrap; }
.title-note { margin:0; font-size:14px; background:rgba(34,18,56,.72); border-radius:12px; padding:8px 14px; }
.title-menu { display:flex; flex-direction:column; gap:clamp(6px, 1.6vh, 14px); width:100%; }
.title-menu button { font-family:var(--display); color:#fff1d6; cursor:pointer; text-shadow:0 2px 3px rgba(30,12,44,.6); }
.title-menu span { font:600 13px var(--body); opacity:.92; }
#continue-run { margin:0 auto; min-width:60%; text-shadow:none; color:#3a2140; background:#ffd98f; } #continue-run span { margin-left:6px; }
.title-modes { display:grid; grid-auto-flow:column; grid-auto-columns:1fr; gap:10px; }
.title-menu .mode { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; min-height:clamp(52px, 11vh, 92px); padding:6px; background:rgba(44,22,66,.62); border:2px solid rgba(255,217,143,.55); border-radius:16px; }
.title-menu .mode b { font:400 clamp(17px, 2vw, 27px)/1.1 var(--display); color:#ffd98f; }
.menu-tiles { display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; }
.title-menu .tile { display:flex; flex-direction:column; align-items:center; gap:1px; min-height:44px; padding:6px 4px; background:rgba(44,22,66,.5); border:2px solid transparent; border-radius:12px; }
.title-menu .tile b { font:400 15px var(--display); } .title-menu .tile span { font-size:12px; }
.title-menu .mode:hover, .title-menu .mode:focus-visible, .title-menu .mode.pad-focus, .title-menu .tile:hover, .title-menu .tile:focus-visible, .title-menu .tile.pad-focus { background:#ffd98f; border-color:#fff1d6; text-shadow:none; outline:none; color:#3a2140; }
.title-menu .mode:hover b, .title-menu .mode:focus-visible b, .title-menu .mode.pad-focus b { color:#3a2140; }
.menu-foot { display:flex; flex-wrap:wrap; gap:4px 10px; justify-content:center; }
.title-menu .link { background:none; border:0; border-radius:10px; padding:8px 12px; min-height:36px; font-size:15px; }
.title-menu .link:hover, .title-menu .link:focus-visible, .title-menu .link.pad-focus { color:#ffd98f; background:rgba(44,22,66,.6); }
#title-best { font-size:13px; } #title-best[open] { background:rgba(34,18,56,.72); border-radius:12px; padding:8px 14px; } #title-best summary { cursor:pointer; text-align:center; text-shadow:0 1px 3px rgba(30,12,44,.8); }
@media (max-width: 760px) and (min-height: 521px) { .screen.title-screen { justify-content:safe center; padding:12px; } .title-page { width:100%; } }
@media (max-height: 520px) { .title-logo { font-size:min(9.4vw, 19vh); } .title-menu .btn { padding:6px 18px; font-size:16px; } .title-menu .tile b { font-size:14px; } .title-menu .link { padding:4px 10px; font-size:14px; } }
@media (max-width: 760px), (max-height: 520px) {
  .screen.full, .screen-ghost.full { padding:0; }
  .screen.full > .card, .screen-ghost.full > .card { border-radius:0; border-width:0; padding:8px calc(12px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left)); }
  .screen.full .card.wide h2::after, .screen.full .nr-head h2::after { display:none; } .screen.full .nr-head h2 { font-size:19px; }
  .nr-caption b { font-size:18px; } .nr-caption .muted { font-size:11px; } .nr-caption { top:4px; }
  .nr-right { gap:8px; }
  .nr-detail .nr-name { font-size:19px; } .nr-detail .nr-who p { font-size:13px; } .screen .nr-detail { padding:6px 10px; }
  .nr-go .nr-start { font-size:16px; padding:6px; }
  .wr-main { grid-template-columns:minmax(170px, 30%) minmax(0, 1fr); gap:10px; margin-top:4px; }
  .screen.full .wr-stage { padding:6px; } .wr-name b { font-size:17px; } .screen.full .wr-who small { font-size:11px; }
  .brief-cols { gap:0 12px; align-content:start; } .screen.full .brief .sticky-foot { padding-top:4px; } .screen.full .brief .sticky-foot #start-day { font-size:17px; }
  .screen.full .album-grid { grid-template-columns:repeat(auto-fill, minmax(84px, 1fr)); }
  #shop { padding:0; } #shop .shop-sheet { border-radius:0; border-width:0; padding:8px calc(14px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left)); }
  #settings-panel { padding:12px 16px 14px; max-height:94vh; } #settings-panel .set-head b { font-size:20px; }
}
/* On a touch screen the gear sits bottom left, over the menus' own buttons; a full-screen menu has its own way back. */
body.touch:has(> .screen.full:not(#briefing)) #settings-btn, body.touch:has(> .screen.full:not(#briefing)) #quest-btn, body.touch:has(> .screen.full:not(#briefing)) #map-btn { display:none !important; }
/* A short landscape phone: the strip runs along the top, the courier and Start on the left, the rest scrolls. */
@media (max-height: 520px) {
  .nr-main { grid-template-columns:minmax(150px, 25%) minmax(0, 1fr); grid-template-rows:auto minmax(0, 1fr) auto; grid-template-areas:"strip strip" "stage right" "go right"; gap:6px 10px; }
  .screen .nr-strip .courier-card { flex-direction:row; justify-content:center; gap:6px; padding:2px 6px; }
  .screen .nr-strip .courier-card .portrait { width:30px; height:30px; margin:0; } .screen .nr-strip .courier-card b { font-size:13px; }
  .screen.full .nr { gap:4px; }
  .brief-cols { grid-template-columns:minmax(0, 1.1fr) minmax(0, 1fr); }
}
/* A narrow window (taller than a phone held sideways): stack, the courier on top. */
@media (max-width: 760px) and (min-height: 521px) {
  .nr-main { grid-template-columns:minmax(0, 1fr); grid-template-rows:minmax(160px, 30vh) auto auto minmax(0, 1fr); grid-template-areas:"stage" "strip" "go" "right"; }
  .nr-right { grid-template-columns:minmax(0, 1fr); }
  .wr-main { grid-template-columns:minmax(0, 1fr); grid-template-rows:minmax(180px, 34vh) minmax(0, 1fr); }
  .brief-cols { grid-template-columns:minmax(0, 1fr); align-content:start; }
}

/* ---- Onboarding pass: the day clock and the "Deliver to" banner sit top centre, where the eye is. */
#hud-clock { left:50%; top:10px; transform:translateX(-50%); width:min(300px,44vw); background:var(--card); border-radius:14px; padding:5px 12px 8px; z-index:10; box-shadow:0 3px 12px rgba(51,65,92,.2); pointer-events:none; }
body.has-bar #hud-clock { top:48px; }
#hud-clock .ck-top { display:flex; align-items:center; gap:6px; font-size:14px; line-height:1.2; }
#hud-clock .ck-top b { font-family:var(--display); font-weight:600; font-size:16px; } #hud-clock #ck-left { margin-left:auto; font-size:12px; }
#hud-clock .ck-track { position:relative; height:12px; margin-top:4px; border-radius:8px; background:linear-gradient(90deg,#bfe3f7,#ffe9a8 55%,#f6a56a 85%,#5b5f9a); box-shadow:inset 0 0 0 1.5px #33415c55; }
#hud-clock .ck-fill { position:absolute; left:0; top:0; bottom:0; border-radius:8px; background:rgba(255,255,255,.28); }
#hud-clock #sun-dot { position:absolute; top:50%; width:20px; height:20px; margin:-10px 0 0 -10px; border-radius:50%; background:#ffd34d; box-shadow:0 0 0 2px #33415c, 0 0 10px 3px #ffe58a; }
#hud-clock .ck-end { position:absolute; right:-4px; top:-17px; display:none; }
#hud-clock .due-mark { position:absolute; top:-5px; width:4px; height:22px; margin-left:-2px; border-radius:2px; background:#d9506a; box-shadow:0 0 0 1.5px #fff; }
#hud-clock.late #sun-dot { background:#ff9a5c; box-shadow:0 0 0 2px #33415c, 0 0 12px 4px #ffb27a; }
#hud-clock.late #ck-name { color:#c4531f; }
#hud-clock.last { animation:clockpulse 1s ease-in-out infinite; }
@keyframes clockpulse { 50% { box-shadow:0 0 0 3px #d9506a88, 0 3px 12px rgba(51,65,92,.2); } }
#objective { position:fixed; left:50%; top:62px; transform:translateX(-50%); display:none; align-items:center; gap:12px; background:#fff8dc; border:3px solid var(--accent); border-radius:18px; padding:6px 16px 6px 12px; z-index:11; box-shadow:0 5px 18px rgba(51,65,92,.28); max-width:min(440px,70vw); cursor:default; font-family:var(--body); color:var(--ink); }
body.has-bar #objective { top:100px; }
#objective .ob-ico { font-size:34px; display:inline-flex; }
#objective .ob-main { display:flex; flex-direction:column; line-height:1.15; min-width:0; }
#objective .ob-top { font-size:12px; text-transform:uppercase; letter-spacing:.8px; opacity:.7; font-weight:700; } #objective .ob-more { text-transform:none; letter-spacing:0; margin-left:6px; background:#33415c18; border-radius:8px; padding:0 6px; }
#objective .ob-name { font:600 24px var(--display); letter-spacing:.2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } #objective .ob-name i { font:600 16px var(--body); }
#objective .ob-sub { font-size:12px; opacity:.75; }
#objective .ob-line { font-size:12px; font-weight:800; color:#4b5b86; white-space:nowrap; } #objective .ob-line.fine { color:#1f7d46; }
/* M29 step 4: what the parcel asks of you: puffs of heat or frost left, cracks, the verb it takes away. */
#objective .ob-care { display:flex; align-items:center; gap:4px; font-size:12px; font-weight:800; color:#8a4b14; }
#objective .ob-care .sep { opacity:.5; }
#objective .ob-puffs { display:inline-flex; gap:1px; margin-right:3px; }
#objective .ob-puffs i { font-style:normal; opacity:.22; filter:grayscale(1); }
#objective .ob-puffs i.on { opacity:1; filter:none; animation:puff 1.6s ease-in-out infinite; }
#objective .ob-puffs i.on:nth-child(2) { animation-delay:.25s; } #objective .ob-puffs i.on:nth-child(3) { animation-delay:.5s; }
#objective .ob-puffs.gone { opacity:.6; }
#objective .ob-cracks i { font-style:normal; color:#c0392b; margin-right:1px; }
@keyframes puff { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-2px); } }
body.reduce-motion #objective .ob-puffs i.on { animation:none; }
body.touch #objective .ob-care { font-size:10px; display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } body.touch #objective .ob-care ~ .ob-sub { display:none; }
#objective .ob-room { display:inline-flex; align-items:center; gap:7px; margin-top:3px; padding:2px 9px 2px 6px; border-radius:99px; background:#1f9d57; color:#fff; font-size:12px; font-weight:800; box-shadow:0 0 0 2px rgba(255,255,255,.85); }
#objective .ob-room .pips { display:inline-flex; gap:2px; }
#objective .ob-room .pips i { width:8px; height:8px; border-radius:2px; border:2px solid #fff; box-sizing:border-box; }
#objective .ob-room .pips i.on { background:#fff; }
body.touch #objective .ob-room, body.touch #objective .ob-line { font-size:10px; }
#objective .ob-dir { display:flex; flex-direction:column; align-items:center; min-width:54px; font-size:15px; }
#objective .ob-arrow { font-style:normal; font-size:32px; line-height:1; color:var(--accent); text-shadow:0 1px 2px #0003; }
#objective.near { background:#e6f7d9; border-color:var(--good); } #objective.near .ob-arrow { color:var(--good); }
#objective.urgent { border-color:var(--hot); animation:clockpulse 1s ease-in-out infinite; }
body.touch #hud-clock { top:calc(4px + var(--st)); width:min(190px,32vw); padding:3px 8px 5px; border-radius:11px; }
body.touch.has-bar #hud-clock { top:calc(4px + var(--st)); }
body.touch #hud-clock .ck-top { font-size:11px; } body.touch #hud-clock .ck-top b { font-size:12px; } body.touch #hud-clock #ck-left { font-size:10px; }
body.touch #hud-clock .ck-track { height:9px; margin-top:2px; } body.touch #hud-clock #sun-dot { width:15px; height:15px; margin:-7.5px 0 0 -7.5px; }
body.touch #hud-clock .due-mark { top:-3px; height:15px; }
body.touch #objective, body.touch.has-bar #objective { top:calc(46px + var(--st)); gap:8px; padding:4px 10px 4px 8px; border-width:2px; border-radius:14px; max-width:min(260px,40vw); }
body.touch #objective .ob-ico { font-size:24px; } body.touch #objective .ob-name { font-size:17px; } body.touch #objective .ob-top { font-size:10px; } body.touch #objective .ob-sub { font-size:10px; }
body.touch #objective .ob-dir { min-width:40px; font-size:12px; } body.touch #objective .ob-arrow { font-size:24px; }
#toast, body.round #toast { top:132px; } body.has-bar #toast { top:176px; }
body.touch #toast, body.touch.round #toast, body.touch.has-bar #toast { left:calc(8px + var(--sl)); top:calc(70px + var(--st)); max-width:min(28vw,230px); box-sizing:border-box; text-align:left; transform:translate(0, -6px); }
body.touch #toast.show { transform:none; } body.touch #toast.show { pointer-events:auto; touch-action:none; } body.touch #prompt, body.touch #tip { touch-action:none; } body.touch.reduce-motion #toast { transform:none; }
body.touch.drawer-open #objective { display:none !important; }

/* ---- Onboarding: the How to play guide and one-time tips. */
.tutorial .tut-card { max-width:min(640px,94vw); width:min(640px,94vw); text-align:left; padding:22px 28px 18px; max-height:calc(100vh - 24px); overflow-y:auto; box-sizing:border-box; }
.tutorial .tut-card h2 { text-align:left; margin:0 0 8px; font-size:28px; } .tutorial .tut-step { float:right; font-size:13px; }
.tutorial .tut-body { font-size:15px; line-height:1.45; min-height:220px; } .tutorial .tut-body p { margin:8px 0; }
.tutorial .tut-list { margin:8px 0; padding-left:22px; } .tutorial .tut-list li { margin:5px 0; }
.tutorial .tut-table { border-collapse:collapse; width:100%; margin:8px 0; } .tutorial .tut-table td { padding:4px 8px; border-bottom:1px solid #33415c22; vertical-align:top; } .tutorial .tut-table td:first-child { white-space:nowrap; width:1%; }
.tutorial .tut-controls { border-collapse:collapse; width:100%; margin-top:6px; } .tutorial .tut-controls th { text-align:left; white-space:nowrap; padding:4px 12px 4px 0; font-weight:700; vertical-align:top; width:1%; } .tutorial .tut-controls td { padding:4px 0; }
.tutorial kbd { display:inline-block; min-width:22px; text-align:center; padding:1px 7px; margin:0 1px; border-radius:7px; background:#fff; border:2px solid #33415c55; border-bottom-width:3px; font:700 13px var(--body); }
.tutorial kbd svg { vertical-align:-3px; }
.tutorial .tut-tabs { display:flex; gap:6px; flex-wrap:wrap; margin:0 0 4px; }
.tutorial .tut-dots { display:flex; justify-content:center; gap:7px; margin:10px 0 2px; } .tutorial .tut-dots i { width:9px; height:9px; border-radius:50%; background:#33415c33; cursor:pointer; } .tutorial .tut-dots i.on { background:var(--accent); transform:scale(1.25); }
.tutorial .tut-foot { position:sticky; bottom:-18px; background:var(--card); padding-bottom:2px; margin:0 -4px; } body.touch .tutorial .tut-foot { bottom:-10px; }
.tutorial .tut-nav { display:flex; align-items:center; gap:10px; margin-top:8px; } .tutorial .tut-nav .grow { flex:1; } .tutorial .tut-nav .btn { margin-top:0; }
.tut-screen { position:relative; aspect-ratio:16/9; width:100%; border-radius:12px; overflow:hidden; border:3px solid #33415c55; background:linear-gradient(#cfe6f5,#e8f1f6 60%,#dfe9ee); }
.tut-screen::after { content:''; position:absolute; left:0; right:0; bottom:0; height:34%; background:#f3f6f8; }
.tut-wrap { display:flex; gap:14px; align-items:flex-start; } .tut-wrap .tut-screen { flex:0 0 52%; width:52%; }
.tut-hero { position:absolute; left:50%; top:62%; width:7%; aspect-ratio:1/1.5; transform:translate(-50%,-50%); border-radius:40% 40% 20% 20%; background:#e8a05a; box-shadow:0 0 0 2px #33415c88; }
.tut-dot { position:absolute; z-index:2; transform:translate(-50%,-50%); display:inline-flex; align-items:center; gap:3px; background:var(--card); border-radius:9px; padding:1px 6px 1px 1px; font:600 10px/1.3 var(--body); white-space:nowrap; box-shadow:0 1px 4px #0004; color:var(--ink); }
.tut-dot b { width:15px; height:15px; border-radius:50%; background:var(--accent); color:#fff; display:inline-flex; align-items:center; justify-content:center; font:700 10px var(--display); }
.tut-dot.hot { box-shadow:0 0 0 2px #d9506a, 0 1px 4px #0004; } .tut-dot.hot b { background:#d9506a; }
.tut-legend { list-style:none; margin:0; padding:0; display:grid; grid-template-columns:1fr; gap:5px; font-size:13px; line-height:1.3; } .tut-legend li { display:flex; gap:7px; }
.tut-n { flex:none; width:20px; height:20px; border-radius:50%; background:var(--accent); color:#fff; display:inline-flex; align-items:center; justify-content:center; font:700 12px var(--display); }
#tip { position:fixed; left:50%; bottom:78px; transform:translateX(-50%); display:none; align-items:flex-start; gap:10px; background:#fff8dc; border:2px solid var(--accent); border-radius:14px; padding:8px 10px 8px 12px; max-width:min(460px,86vw); z-index:25; font-size:14px; line-height:1.35; color:var(--ink); box-shadow:0 5px 18px rgba(51,65,92,.3); animation:tipin .35s ease-out; }
#tip kbd { display:inline-block; min-width:18px; text-align:center; padding:0 6px; border-radius:6px; background:#fff; border:2px solid #33415c55; border-bottom-width:3px; font:700 12px var(--body); }
#tip .tip-ico { font-size:22px; flex:none; display:inline-flex; } #tip .tip-ok { flex:none; border:0; background:#33415c18; border-radius:50%; width:26px; height:26px; padding:4px; cursor:pointer; color:var(--ink); }
@keyframes tipin { from { opacity:0; transform:translate(-50%,10px); } }
body.touch #tip { bottom:calc(14px + var(--sb)); max-width:min(380px,50vw); font-size:12px; padding:6px 8px; }
body.touch .tutorial .tut-card { padding:12px 18px 10px; } body.touch .tutorial .tut-card h2 { font-size:21px; margin-bottom:4px; } body.touch .tutorial .tut-body { font-size:13px; min-height:0; }
body.touch .tut-legend { font-size:10.5px; gap:2px; } body.touch .tut-dot { font-size:8px; } body.touch .tut-dot b { width:12px; height:12px; font-size:8px; } body.touch .tutorial .tut-controls { font-size:12px; }
.tutorial.quick .tut-card { max-width:min(460px,92vw); width:min(460px,92vw); } .tutorial .tut-goal { margin:12px 0 4px; font-size:14px; }
#guide { position:fixed; left:50%; bottom:150px; transform:translateX(-50%); z-index:26; width:min(420px,88vw); pointer-events:none; }
#guide .guide-card { background:#fff8dc; border:2px solid var(--accent); border-radius:14px; padding:10px 14px; box-shadow:0 6px 22px rgba(51,65,92,.35); color:var(--ink); font-size:14px; line-height:1.4; animation:tipin .3s ease-out; }
#guide .guide-card p { margin:4px 0 6px; } #guide .guide-title { font-size:16px; }
#guide .guide-foot { display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:12px; } #guide #guide-skip { pointer-events:auto; }
#guide kbd { background:#fff; border:1px solid #c9ccd3; border-bottom-width:2px; border-radius:6px; padding:0 6px; font-weight:700; }
.coach-target { outline:3px solid #d9506a !important; outline-offset:4px; border-radius:14px; animation:coachpulse 1.2s ease-in-out infinite; }
@keyframes coachpulse { 50% { outline-color:#ffb3c0; outline-offset:7px; } }
@media (max-width:560px) and (orientation:portrait) { .tut-wrap { flex-direction:column; } .tut-wrap .tut-screen { flex:none; width:100%; } }

/* "How Wilma moves": a live little scene beside its words. */
.moves .mv-card { box-sizing:border-box; width:min(900px,94vw); max-width:min(900px,94vw); max-height:calc(100vh - 24px); overflow-y:auto; padding:16px 20px 14px; text-align:left; border-top:6px solid var(--c); }
.mv-head { display:flex; align-items:center; justify-content:space-between; gap:12px; } .moves .mv-head h2 { margin:0; font-size:26px; text-align:left; color:var(--c); } .mv-head .btn { margin:0; }
.mv-main { display:grid; grid-template-columns:minmax(0, 1.65fr) minmax(0, 1fr); gap:16px; margin:10px 0 12px; } .mv-main.plain { grid-template-columns:minmax(0, 1fr); } .mv-main.plain .mv-stage { display:none; }
.mv-stage { position:relative; aspect-ratio:16/10; border-radius:14px; overflow:hidden; background:linear-gradient(#cfe6f5, #eaf4f8 70%); box-shadow:inset 0 0 0 2px var(--line); }
.mv-canvas { position:absolute; inset:0; width:100%; height:100%; display:block; }
.mv-text { display:flex; flex-direction:column; gap:10px; min-width:0; } .mv-words h3 { margin:0 0 8px; font:400 22px var(--display); } .mv-words p { margin:10px 0 0; font-size:15.5px; line-height:1.42; }
.mv-btns { display:flex; flex-direction:column; gap:8px; } .mv-btn { display:flex; align-items:center; gap:10px; font-size:14.5px; line-height:1.25; }
.mv-keys { flex:none; display:inline-flex; flex-wrap:nowrap; gap:2px; }
.moves kbd { display:inline-flex; align-items:center; justify-content:center; min-width:24px; min-height:26px; box-sizing:border-box; padding:1px 7px; border-radius:8px; background:#fff; border:2px solid #33415c66; border-bottom-width:4px; font:800 14px var(--body); transition:transform .06s, background .06s; }
.moves .mv-keys kbd + kbd { padding:1px 4px; } .moves kbd.pic { min-width:36px; min-height:36px; border-radius:50%; padding:3px 8px; } .moves kbd.pic .ic { width:20px; height:20px; }
.moves .mv-btn.down kbd { background:var(--accent); border-color:var(--accent-ink); color:#fff; transform:translateY(2px); border-bottom-width:2px; margin-bottom:2px; }
.moves .mv-cost { margin:0; padding:8px 10px; border-radius:10px; background:#b34a3c1c; color:#8d3426; font-size:14px; line-height:1.35; }
.mv-foot { display:flex; align-items:center; gap:10px; } .mv-foot .btn { margin:0; } .mv-foot #mv-next { margin-left:auto; min-width:96px; } .mv-foot #mv-prev { order:1; } .mv-foot #mv-next { order:2; } .mv-dots { display:flex; gap:7px; flex:1; justify-content:center; }
.mv-foot [hidden] { display:none; } .mv-dots i { width:10px; height:10px; border-radius:50%; background:#33415c33; cursor:pointer; } .mv-dots i.on { background:var(--c); transform:scale(1.25); }
.nr-stage .nr-moves { position:absolute; left:50%; bottom:8px; transform:translateX(-50%); margin:0; white-space:nowrap; } .nr-stage .nr-moves:active:not(:disabled) { transform:translate(-50%, 2px); }
.nr-sub .nr-sub-move { margin:2px 0 4px; } .sc-card #see-move { margin:4px 0; }
@media (max-width: 760px), (max-height: 520px) {
  .moves .mv-card { width:100%; max-width:calc(100vw - 16px); max-height:calc(100vh - 8px); padding:6px calc(12px + env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom)) calc(12px + env(safe-area-inset-left)); border-top-width:4px; }
  .moves .mv-head h2 { font-size:19px; } .mv-main { gap:12px; margin:6px 0; } .mv-words h3 { font-size:17px; margin-bottom:4px; } .mv-words p { font-size:13px; line-height:1.32; margin-top:6px; }
  .mv-btn { font-size:12.5px; gap:8px; } .mv-btns { gap:5px; } .moves .mv-cost { font-size:12.5px; padding:5px 8px; } .mv-text { gap:6px; } .mv-stage { aspect-ratio:auto; height:min(62vh, 260px); }
  body.touch .mv-foot .btn { min-height:38px; padding:5px 16px; } .nr-stage .nr-moves, body.touch .nr-stage .nr-moves { bottom:5px; font-size:11px; padding:3px 9px; min-height:28px; } .nr-stage .nr-live { margin-bottom:30px; }
}
@media (max-width: 620px) and (orientation: portrait) { .mv-main { grid-template-columns:minmax(0, 1fr); } .mv-stage { height:auto; aspect-ratio:16/10; } }

/* The evening at home (prototype) */
#home, #tw-place { padding:0 !important; } #home .home-card, #tw-place .home-card { box-sizing:border-box; max-width:none; width:100vw; height:100vh; height:100dvh; max-height:none; margin:0; border-radius:0; text-align:left; overflow:auto; padding:14px max(16px, env(safe-area-inset-right)) 0 max(16px, env(safe-area-inset-left)); }
.home-chip { background:#7a8f6a; } .tmr-chip.home-chip { margin-right:6px; }
.hm-bag { display:flex; flex-wrap:wrap; gap:6px; align-items:center; justify-content:center; margin:6px 0 10px; min-height:30px; }
.hm-tabs { display:flex !important; justify-content:center; gap:6px; flex-wrap:wrap; } .hm-tabs .btn.on { background:var(--accent-ink); }
.hm-pane { margin-top:8px; min-height:240px; }
.hm-room { background:linear-gradient(#e9d9bf 0 58%, #c79a6a 58%); border-radius:14px; padding:14px; box-shadow:inset 0 0 0 3px rgba(51,65,92,.2); }
.hm-wall, .hm-floor { display:grid; gap:10px; } .hm-wall { grid-template-columns:repeat(4, 1fr); margin-bottom:46px; } .hm-floor { grid-template-columns:repeat(4, 1fr); }
.hm-slot { background:rgba(255,250,242,.55); border:2px dashed rgba(51,65,92,.35); border-radius:12px; min-height:84px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; cursor:pointer; font:600 13px var(--body); color:var(--ink); }
.hm-slot.full { background:rgba(255,250,242,.9); border-style:solid; } .hm-slot.pick { outline:3px solid var(--accent); } .hm-slot:hover { filter:brightness(1.05); }
.hm-slot .hm-ico { font-size:36px; line-height:1; } .hm-empty { opacity:.6; font-size:12px; }
.hm-cozy { text-align:center; } .hm-pick { margin-top:8px; text-align:center; } .hm-pick .btn { margin:3px; }
.hm-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(180px, 1fr)); gap:10px; }
.hm-card { background:var(--paper); border-radius:14px; padding:12px; text-align:center; box-shadow:0 2px 8px rgba(51,65,92,.12); display:flex; flex-direction:column; gap:4px; align-items:center; }
.hm-big { font-size:40px; line-height:1.1; } .hm-cost { display:inline-block; margin:0 3px; font-weight:700; } .hm-cost.short { color:var(--bad); } .hm-cost small { font-weight:400; }
.hm-pets { display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:10px; }
.hm-bond { color:var(--hot); font-size:22px; letter-spacing:2px; } .hm-bar { width:100%; height:8px; background:rgba(51,65,92,.15); border-radius:6px; overflow:hidden; } .hm-bar i { display:block; height:100%; background:var(--hot); }
.hm-pet-stage { position:relative; width:100%; height:170px; border-radius:12px; background:radial-gradient(ellipse at 50% 80%, #f3e3c8, #e8d3b0 70%); overflow:hidden; display:flex; align-items:center; justify-content:center; }
.hm-pet-canvas { width:100%; height:100%; display:block; }
.hm-emote { position:absolute; bottom:40%; font-size:28px; pointer-events:none; animation:hm-emote 1.5s ease-out forwards; opacity:0; }
@keyframes hm-emote { 0% { transform:translateY(10px) scale(.6); opacity:0; } 20% { opacity:1; transform:translateY(0) scale(1.15); } 100% { transform:translateY(-70px) scale(1); opacity:0; } }
body.reduce-motion .hm-emote { animation-duration:.01s; opacity:1; }
.hm-dot { display:inline-block; width:9px; height:9px; border-radius:50%; background:var(--hot); vertical-align:top; margin-left:2px; box-shadow:0 0 0 2px #fff; }
.hm-nopet { text-align:center; padding:30px 10px; }
.hm-card.pinned { box-shadow:0 0 0 3px var(--hot), 0 2px 8px rgba(51,65,92,.12); }
.pin-btn { min-width:0; padding:2px 8px; opacity:.6; } .pin-btn.on { opacity:1; background:var(--hot); color:#fff; }
#pin-chip { position:fixed; left:12px; top:calc(env(safe-area-inset-top) + 64px); z-index:5; background:rgba(255,250,242,.92); color:#33415c; border-radius:12px; padding:6px 10px; font-size:14px; box-shadow:0 2px 8px rgba(51,65,92,.18); pointer-events:auto; cursor:pointer; max-width:46vw; }
#pin-chip.flash { animation:chipFlash 1.1s ease-out; } @keyframes chipFlash { 0% { transform:scale(1.12); box-shadow:0 0 0 4px var(--hot); } 100% { transform:none; } }
#pin-chip > div + div { margin-top:2px; }
#pin-chip { max-width:min(46vw, calc(50vw - 120px)); } body.touch #pin-chip { font-size:12.5px; padding:5px 8px; } #pin-chip .muted { opacity:.75; }
#pin-chip .ok { color:#4f8a3a; } #pin-chip span { white-space:nowrap; margin-left:4px; }
.hm-wish { font-size:14px; } .hm-next { font-size:13px; font-style:italic; } .hm-card .btn.wish { box-shadow:0 0 0 2px var(--hot); }
.hm-3d .hm-bond { font-size:15px; letter-spacing:1px; }
.hm-note { text-align:center; min-height:22px; color:var(--good); font-weight:700; }
@media (max-width:720px) and (min-height:521px) { .hm-wall, .hm-floor { grid-template-columns:repeat(2, 1fr); } .hm-wall { margin-bottom:24px; } }
@media (max-height:520px) { .hm-pet-stage { height:120px; } .hm-room { padding:8px; } .hm-wall { margin-bottom:12px; gap:6px; } .hm-floor { gap:6px; } .hm-slot { min-height:46px; } .hm-slot .hm-ico { font-size:22px; } .hm-empty, .hm-name { font-size:11px; } }
/* M27: the Home screen as a place: the room fills the screen, the panels float over it. */
#home.hm-3d, #tw-place.hm-3d { background:#2f2a36; display:block; overflow:hidden; }
#home-room, #place-room { position:absolute; inset:0; width:100%; height:100%; display:block; touch-action:none; cursor:grab; }
#home-room:active, #place-room:active { cursor:grabbing; }
.hm-3d .hm-ui { position:absolute; inset:0; pointer-events:none; }
.hm-3d .hm-emotes { position:absolute; inset:0; pointer-events:none; z-index:2; }
.hm-3d .hm-emotes .hm-emote { bottom:auto; }
.hm-3d .home-card { position:absolute; inset:0; width:auto; height:auto; background:none; box-shadow:none; overflow:visible; padding:0; pointer-events:none; }
.hm-3d .home-card > * { pointer-events:auto; }
.hm-3d .shop-head { position:absolute; flex-direction:row; flex-wrap:nowrap; left:max(14px, env(safe-area-inset-left)); top:12px; display:flex; gap:10px; align-items:center; background:rgba(255,250,242,.92); border-radius:14px; padding:6px 14px; box-shadow:0 4px 14px rgba(0,0,0,.25); }
.hm-3d .shop-head h2 { margin:0; font-size:22px; } .hm-3d .shop-head .shop-pills { display:flex; gap:6px; margin:0; }
.hm-3d .hm-bag { position:absolute; left:max(14px, env(safe-area-inset-left)); top:66px; margin:0; max-width:calc(100vw - 460px); justify-content:flex-start; }
.hm-3d .hm-bag .chip { background:rgba(255,250,242,.92); box-shadow:0 2px 8px rgba(0,0,0,.2); }
.hm-3d .hm-bag > .muted { background:rgba(255,250,242,.85); border-radius:10px; padding:4px 10px; opacity:1; color:var(--ink); }
.hm-3d .hm-tabs { position:absolute; right:max(14px, env(safe-area-inset-right)); top:12px; width:400px; box-sizing:border-box; justify-content:flex-start !important; flex-wrap:nowrap; gap:4px; } .hm-3d .hm-tabs .btn { padding:6px 9px; font-size:13px; white-space:nowrap; }
.hm-3d .hm-pane { position:absolute; right:max(14px, env(safe-area-inset-right)); top:58px; bottom:70px; width:400px; box-sizing:border-box; margin:0; min-height:0; overflow:auto; background:rgba(255,250,242,.94); border-radius:16px; padding:12px; box-shadow:0 8px 26px rgba(0,0,0,.3); }
.hm-3d .hm-grid, .hm-3d .hm-pets { grid-template-columns:1fr 1fr; gap:8px; } .hm-3d .hm-pets { grid-template-columns:1fr; }
.hm-3d .hm-card { padding:8px; } .hm-3d .hm-big { font-size:30px; }
.hm-3d .hm-note { position:absolute; left:max(14px, env(safe-area-inset-left)); bottom:66px; margin:0; background:rgba(255,250,242,.9); border-radius:12px; padding:0 12px; min-height:0; }
.hm-3d .hm-note:empty { display:none; }
.hm-3d .sticky-foot { position:absolute; left:max(14px, env(safe-area-inset-left)); bottom:12px; background:none; box-shadow:none; padding:0; margin:0; }
.hm-spots { display:grid; grid-template-columns:1fr 1fr; gap:6px; }
.hm-spots .hm-slot { min-height:48px; flex-direction:row; justify-content:flex-start; gap:8px; padding:4px 10px; }
.hm-spots .hm-slot .hm-ico { font-size:24px; } .hm-spots .hm-empty { opacity:.75; }
@media (max-height:520px), (max-width:760px) {
  .hm-3d .shop-head { top:8px; padding:4px 10px; } .hm-3d .shop-head h2 { font-size:18px; }
  .hm-3d .hm-bag { top:50px; max-width:calc(100vw - 52vw - 30px); } .hm-3d .hm-bag .chip { font-size:12px; padding:2px 6px; }
  .hm-3d .hm-tabs, .hm-3d .hm-pane { width:min(400px, 50vw); } .hm-3d .hm-bag > .muted { display:none; }
  .hm-3d .hm-tabs { top:6px; gap:4px; } .hm-3d .hm-tabs .btn { padding:4px 8px; font-size:12px; }
  .hm-3d .hm-pane { top:44px; bottom:8px; padding:8px; } .hm-3d .sticky-foot { bottom:8px; } .hm-3d .sticky-foot .btn { padding:6px 12px; font-size:13px; }
  .hm-3d .hm-grid { grid-template-columns:1fr; } .hm-3d .hm-note { bottom:50px; font-size:13px; }
  .hm-spots .hm-slot { min-height:38px; } .hm-spots .hm-slot .hm-ico { font-size:18px; } .hm-spots .hm-empty, .hm-spots .hm-name { font-size:11px; }
}
/* Phones: the subclass offer is two wide cards (the blurb and terms are long) and a narrow "Not now"; they scroll if the screen is short. */
body.touch #draft:has(.stamp.subclass) { top:calc(60px + var(--st)); align-items:flex-start; max-width:calc(100vw - 12px - var(--sl) - var(--sr)); }
body.touch #draft:has(.stamp.subclass) .stamp:not(.subclass) { width:104px; font-size:11px; }
body.touch #draft .stamp.subclass { width:calc((100vw - 148px - var(--sl) - var(--sr)) / 2); max-width:380px; font-size:11.5px; line-height:1.25; padding:6px 8px; max-height:calc(100vh - 70px - var(--st)); overflow-y:auto; }
body.touch #draft .stamp.subclass .tags { display:block; }

/* ---- M29 (less is more): three kinds of message. A whisper floats up over the courier and fades; a note is the toast;
   a moment (golden hour, a happening, today's mail areas, a bottle's story) takes the one slot under the Deliver-to card,
   one at a time, and the note steps down below it meanwhile. */
#whispers { left:50%; top:34%; transform:translateX(-50%); z-index:12; pointer-events:none; display:flex; flex-direction:column; align-items:center; gap:2px; }
#whispers .w { font-size:15px; font-weight:800; color:#fff; white-space:nowrap; text-shadow:0 1px 0 rgba(0,0,0,.45), 0 0 8px rgba(30,40,60,.6); animation:whisperUp 1.8s ease-out forwards; }
#whispers .w .heart { color:#ff9db4; }
@keyframes whisperUp { 0% { opacity:0; transform:translateY(10px); } 12% { opacity:1; transform:none; } 70% { opacity:1; transform:translateY(-8px); } 100% { opacity:0; transform:translateY(-24px); } }
body.reduce-motion #whispers .w { animation-name:whisperFade; } @keyframes whisperFade { 0% { opacity:0; } 12%, 70% { opacity:1; } 100% { opacity:0; } }
body.touch #whispers { top:30%; } body.touch #whispers .w { font-size:13px; }
body:has(> .screen) #whispers { display:none; }
#golden-banner, #happening, #mail-areas { top:132px; bottom:auto; left:50%; transform:translateX(-50%); max-width:min(480px,80vw); text-align:center; }
body.has-bar #golden-banner, body.has-bar #happening, body.has-bar #mail-areas { top:176px; }
body.moment-on #toast, body.round.moment-on #toast { top:206px; } body.has-bar.moment-on #toast { top:250px; }
body.touch #golden-banner, body.touch #happening, body.touch #mail-areas { top:calc(98px + var(--st)); padding:5px 14px; font-size:13px; max-width:min(380px,50vw); }
body.touch #happening { display:block !important; } body.touch #happening .muted { font-size:11px; }
body:has(> .screen) #golden-banner, body:has(> .screen) #happening, body:has(> .screen) #mail-areas { visibility:hidden; }
/* M29: the quiet HUD. While the courier moves, what does not change the next step fades; it comes back when they stop. */
#purse, #day-info, #pin-chip, #stamps, #hint, #deliveries, #prompt, #book-chip, #quest-btn, #settings-btn, #map-btn { transition:opacity .45s; }
body.hud-quiet:not(.hud-always) #purse:not(.awake), body.hud-quiet:not(.hud-always) #day-info, body.hud-quiet:not(.hud-always) #pin-chip:not(.flash), body.hud-quiet:not(.hud-always) #stamps:not(.open) { opacity:.22; }
/* M29 step 8 (the screen budget): the delivery list repeats the Deliver-to card, a prompt with nothing to press only says
   what you carry, and the book, quest, map and settings buttons wait for a stop. On a phone the buttons stay half there. */
body.hud-quiet:not(.hud-always) #deliveries:not(.open), body.hud-quiet:not(.hud-always) #prompt.passive, body.hud-quiet:not(.hud-always) #book-chip,
body.hud-quiet:not(.hud-always) #quest-btn, body.hud-quiet:not(.hud-always) #settings-btn, body.hud-quiet:not(.hud-always) #map-btn { opacity:.22; }
body.touch.hud-quiet:not(.hud-always) #quest-btn, body.touch.hud-quiet:not(.hud-always) #settings-btn, body.touch.hud-quiet:not(.hud-always) #map-btn, body.touch.hud-quiet:not(.hud-always) #book-chip { opacity:.5; }
#hint.quiet { opacity:0; }

#task-line { top: 74px; left: 50%; transform: translateX(-50%); padding: 3px 12px; border-radius: 999px; background: rgba(255, 250, 242, .92); font-size: 13px; white-space: nowrap; pointer-events: none; }
#challenges .card { max-width: 560px; margin: auto; display: flex; flex-direction: column; gap: 10px; }
#challenges [data-challenge] { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; text-align: left; padding: 12px 14px; border: 2px solid #c9b79a; border-radius: 14px; background: #fffaf2; color: inherit; font: inherit; cursor: pointer; }
#challenges [data-challenge]:hover, #challenges [data-challenge]:focus-visible { border-color: #e8953c; }
`;

export function injectStyles(): void {
  const el = document.createElement('style');
  el.textContent = FONTS + CSS;
  document.head.appendChild(el);
  // Canvas text (name labels, the map) does not wait for web fonts: start loading both now.
  for (const f of ["400 20px 'Lilita One'", '600 20px Nunito', '800 20px Nunito']) void document.fonts?.load(f).catch(() => undefined);
}
