const { chromium } = require('playwright'), fs = require('fs');
const font = fs.readFileSync(__dirname + '/../../src/assets/fonts/lilita-one-400.woff2').toString('base64');
const cap = (t) => `<div class="cap">${t}</div>`, name = (t, c) => `<div class="name"><span>${t}</span><i style="background:${c}"></i></div>`;
const mode = (t, c, sub) => `<div class="mode"><span>${t}</span><i style="background:${c}"></i><em>${sub}</em></div>`, up = (h) => `<div style="position:absolute;inset:-46px 0 46px 0">${h}</div>`;
const RED = '#d8453b', VIO = '#9a63c4', TEAL = '#2a9d94';
const T = { a01: cap('One small town by the sea.'), a04: cap('Three ways to live in it.'), a05: cap('Five couriers. And you.'),
  m1: mode('Rounds', RED, 'Five days. One courier.'), a07: cap('Pick a Stamp. Change how you play.'), n_kai: name('Kai', RED), n_wilma: name('Wilma', RED), n_bruno: name('Bruno', RED), n_siri: name('Siri', RED), a12: cap('Day five: the Festival.'),
  m2: up(mode('Origin stories', VIO, 'Five couriers. One story each.')), s_kai: up(name('Kai', VIO)), s_wilma: up(name('Wilma', VIO)), s_bruno: up(name('Bruno', VIO)), s_siri: up(name('Siri', VIO)), a18: up(cap('Hand it over? Open it? Keep it?')),
  m3: mode('Town life', TEAL, 'Stay as long as you like.'), a20: cap('Catch something.'), a21: cap('Grow something.'), a22: cap('Bake something.'), a23: cap('Learn from the neighbours.'), a24: cap('See who’s at the café.'), a25: cap('Make it. Give it away.'), a26: cap('Take the ferry.'), a27: cap('Make it yours.'), a28: cap('Ask someone to supper.'), a29: cap('Go out again after dark.'),
  w1: '<div class="big">Run.</div>', w2: '<div class="big">Choose.</div>', w3: '<div class="big">Stay.</div>',
  q1: name('Rounds', RED), q2: name('Origin stories', VIO), q3: name('Town life', TEAL),
  title: '<div class="title"><b>Onni town</b><u>Rounds · Origin stories · Town life</u><em>Play free in your browser</em></div>' };
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [k, h] of Object.entries(T)) { await p.setContent(`<style>@font-face{font-family:L;src:url(data:font/woff2;base64,${font})}*{margin:0}body{width:1920px;height:1080px;font-family:L;color:#fff8ea;position:relative;background:transparent}
.cap{position:absolute;left:0;right:0;bottom:104px;text-align:center;font-size:66px;letter-spacing:1px;text-shadow:0 3px 0 rgba(50,25,45,.55),0 0 26px rgba(40,15,45,.75),0 0 60px rgba(40,15,45,.5)}
.name{position:absolute;left:120px;bottom:104px;font-size:150px;line-height:1;text-shadow:0 6px 0 rgba(60,28,40,.6),0 0 40px rgba(50,20,40,.6)}.name i{display:block;height:14px;border-radius:9px;margin-top:12px;box-shadow:0 4px 0 rgba(60,28,40,.5)}
.mode{position:absolute;left:120px;bottom:104px;font-size:160px;line-height:1;text-shadow:0 6px 0 rgba(60,28,40,.6),0 0 40px rgba(50,20,40,.6)}.mode i{display:block;height:14px;width:100%;border-radius:9px;margin:12px 0 22px;box-shadow:0 4px 0 rgba(60,28,40,.5)}.mode em{font-style:normal;font-size:60px;letter-spacing:1px}
.big{position:absolute;left:0;right:0;bottom:150px;text-align:center;font-size:230px;line-height:1;text-shadow:0 8px 0 rgba(60,28,40,.6),0 0 60px rgba(50,20,40,.7)}.title u{display:block;text-decoration:none;font-size:56px;margin-top:30px;color:#ffe2a0;text-shadow:0 3px 0 rgba(50,20,50,.7)}
.title{position:absolute;left:760px;right:60px;top:300px;text-align:center}.title b{display:block;font-weight:400;font-size:216px;line-height:1;color:#fff3d6;text-shadow:0 8px 0 #7b2f45,0 0 70px rgba(255,206,120,.6)}.title em{display:block;font-style:normal;font-size:60px;margin-top:34px;letter-spacing:1px;text-shadow:0 3px 0 rgba(50,20,50,.7),0 0 26px rgba(30,10,50,.8)}
.thumb{position:absolute;left:760px;right:50px;top:170px;text-align:center}.thumb b{font-weight:400;font-size:230px;line-height:1;color:#fff3d6;text-shadow:0 9px 0 #7b2f45,0 0 70px rgba(255,206,120,.6)}</style>${h}`); await p.evaluate(() => document.fonts.load('20px L').then(() => document.fonts.ready)); await p.screenshot({ path: `work/txt/${k}.png`, omitBackground: true }); }
await b.close(); })();
