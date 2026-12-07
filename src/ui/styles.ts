const CSS = `
:root { --ink:#33415c; --card:rgba(255,252,247,.94); --accent:#f2a65a; }
.ui { position:fixed; font-family:system-ui,sans-serif; color:var(--ink); }
.screen { inset:0; display:flex; align-items:center; justify-content:center; background:rgba(207,230,245,.82); z-index:20; }
.card { background:var(--card); border-radius:18px; padding:28px 36px; min-width:300px; max-width:460px; box-shadow:0 8px 30px rgba(51,65,92,.25); text-align:center; }
.card h1 { margin:0 0 4px; font-size:34px; } .card h2 { margin:0 0 8px; font-size:26px; }
.card p { margin:6px 0; } .muted { opacity:.7; font-size:14px; }
.btn { margin-top:16px; border:0; border-radius:12px; background:var(--accent); color:#fff; font:600 17px system-ui; padding:10px 26px; cursor:pointer; }
.btn:hover { filter:brightness(1.07); }
.stars { color:#f2a65a; letter-spacing:2px; } .stars .off { color:#c9ccd3; }
.row { display:flex; justify-content:space-between; gap:24px; margin:4px 0; }
#hud-clock { right:16px; top:14px; width:96px; height:56px; z-index:10; }
#prompt { left:50%; bottom:90px; transform:translateX(-50%); background:var(--card); padding:8px 16px; border-radius:12px; font-size:17px; z-index:10; display:none; }
#style-toast { left:50%; top:14px; transform:translateX(-50%); background:var(--card); padding:8px 16px; border-radius:12px; font-size:14px; z-index:30; max-width:min(560px,90vw); text-align:center; opacity:0; transition:opacity .4s; pointer-events:none; }
#style-toast.show { opacity:1; }
#settings-btn { right:12px; bottom:12px; width:38px; height:38px; border-radius:50%; border:0; background:var(--card); font-size:20px; cursor:pointer; z-index:31; }
#settings-panel { right:12px; bottom:58px; background:var(--card); padding:12px 16px; border-radius:14px; font-size:14px; z-index:31; display:none; max-width:min(380px,90vw); }
#settings-panel.show { display:block; }
#settings-panel label { display:block; margin:6px 0; cursor:pointer; }
#settings-panel b { display:block; margin-bottom:4px; }
#charge { left:50%; bottom:140px; transform:translateX(-50%); width:160px; height:10px; background:var(--card); border-radius:6px; overflow:hidden; z-index:10; display:none; }
#charge i { display:block; height:100%; background:#d9506a; }
#thermo { right:16px; top:104px; background:var(--card); padding:6px 12px; border-radius:10px; font-size:14px; z-index:10; display:none; }
#thermo .bar { display:inline-block; width:70px; height:8px; background:#33415c33; border-radius:4px; vertical-align:middle; margin-left:6px; overflow:hidden; }
#thermo .bar i { display:block; height:100%; background:#e08a3c; }
#hint { left:12px; bottom:10px; font-size:13px; opacity:.8; z-index:10; }
#dialogue { left:50%; bottom:40px; transform:translateX(-50%); width:min(560px,90vw); background:var(--card); border-radius:16px; padding:16px 22px; box-shadow:0 6px 24px rgba(51,65,92,.25); z-index:15; display:none; }
#dialogue .name { font-weight:700; margin-bottom:4px; } #dialogue .text { font-size:19px; min-height:2.4em; }
#dialogue .next { text-align:right; font-size:13px; opacity:.7; margin-top:6px; }
#golden-banner { left:50%; top:28px; transform:translateX(-50%); background:#ffd9a0; color:#6a3d12; padding:10px 22px; border-radius:14px; font-weight:700; z-index:12; opacity:0; transition:opacity .6s; pointer-events:none; }
#golden-banner.show { opacity:1; }
#draft { left:50%; bottom:110px; transform:translateX(-50%); width:max-content; display:none; gap:10px; z-index:14; align-items:stretch; flex-wrap:wrap; justify-content:center; max-width:94vw; }
#draft .title { width:100%; text-align:center; font-weight:700; background:var(--card); border-radius:10px; padding:4px 10px; }
#draft .stamp { box-sizing:border-box; background:var(--card); border-radius:14px; padding:10px 12px; width:min(180px, 29vw); box-shadow:0 4px 16px rgba(51,65,92,.2); border-top:5px solid #9fb4c7; font-size:14px; }
#draft .stamp.uncommon { border-top-color:#6fa8dc; } #draft .stamp.rare { border-top-color:#f2a65a; }
#draft .key { display:inline-block; background:var(--ink); color:#fff; border-radius:6px; padding:0 7px; margin-right:6px; }
#draft .n { display:inline; font-weight:700; } #draft .tags { font-size:11px; opacity:.6; margin-top:4px; }
#stamps { left:12px; top:12px; z-index:10; max-width:24vw; display:none; }
#stamps .chip, #stamps .syn { display:inline-block; background:var(--card); border-radius:10px; padding:2px 9px; margin:0 4px 4px 0; font-size:13px; }
#stamps .chip.shared { box-shadow:inset 0 0 0 2px #6fa8dc; } #stamps .syn { background:#ffd9a0; font-weight:600; }
#toast { left:50%; top:12px; transform:translateX(-50%); background:var(--card); padding:8px 16px; border-radius:12px; z-index:13; opacity:0; transition:opacity .4s; pointer-events:none; max-width:min(420px,48vw); text-align:center; font-size:14px; }
#toast.show { opacity:1; }
#day-info { right:12px; top:72px; font-size:13px; background:var(--card); border-radius:10px; padding:3px 10px; z-index:10; display:none; }
.card.wide { max-width:560px; max-height:88vh; overflow:auto; text-align:left; } .card.wide h2 { text-align:center; }
.card h3 { margin:14px 0 4px; font-size:17px; } .card hr { border:0; border-top:1px solid #d8dbe2; margin:12px 0; }
.card .list { max-height:30vh; overflow:auto; }
.hearts { color:#e0607e; letter-spacing:1px; } .hearts .off { color:#d8d0d4; }
.story { font-style:italic; font-size:14px; margin:2px 0 8px 12px; opacity:.85; }
.good { color:#3f8f5a; } .btn.small { font-size:14px; padding:6px 14px; margin-top:6px; } .btn:disabled { opacity:.45; cursor:default; }
.project { background:#f5efe6; border-radius:12px; padding:8px 12px; margin:6px 0; }
#fade { inset:0; background:#2a2a48; opacity:0; transition:opacity 1.4s; z-index:18; pointer-events:none; } #fade.on { opacity:.75; }
`;

export function injectStyles(): void {
  const el = document.createElement('style');
  el.textContent = CSS;
  document.head.appendChild(el);
}
