// Google Play 用のゲーム画面を 15 言語で撮る（Web 版をローカルで配信した状態で実行）
//   python3 -m http.server 8123  → node scripts/store-shots.js  → node scripts/store-l10n.js
// 出力：docs/store/raw/<言語>/{resonance,pull,countdown,result,title}.png（1920x1080、キャプションなし）
//       docs/store/raw/feature-bg.png（フィーチャーグラフィックの背景 1024x500、文字なし）
// 1 つのページで場面を進め、場面ごとに言語を切り替えて撮る（言語ごとに読み込み直すより速い）
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const RAW = path.join(__dirname, '..', 'docs', 'store', 'raw');
const URL = process.env.URL || 'http://localhost:8123/index.html?q=high';
const SCENES = new Set((process.env.SCENES || 'feature,title,pull,resonance,countdown,result').split(','));
const LANGS = (process.env.LANGS || 'ja,en,es,pt,de,fr,it,ko,zh-TW,id,ru,vi,tr,th,ar').split(',');

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const l of LANGS) fs.mkdirSync(path.join(RAW, l), { recursive: true });
  const shot = (p, file) => p.screenshot({ path: file, timeout: 240000 });
  const load = async (p) => {
    p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await p.goto(URL);
    await p.waitForFunction(() => document.getElementById('loading').classList.contains('hidden'), null, { timeout: 300000 });
    await p.waitForTimeout(1500);
  };
  const setLang = (p, l) => p.evaluate((l) => { window.__joya.setLang(l); window.__joya.applyLang(); }, l);
  const each = async (p, name, prep) => {
    if (!SCENES.has(name)) return;
    for (const l of LANGS) {
      await setLang(p, l);
      if (prep) await p.evaluate(prep, l);
      await p.waitForTimeout(300);
      await shot(p, path.join(RAW, l, `${name}.png`));
      console.log(name, l);
    }
  };

  // フィーチャーグラフィックの背景
  if (SCENES.has('feature')) {
  const fctx = await b.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  const f = await fctx.newPage();
  await load(f);
  await f.evaluate(() => document.getElementById('title').classList.add('hidden'));
  await f.waitForTimeout(1500);
  await shot(f, path.join(RAW, 'feature-bg.png'));
  await fctx.close();
  }

  const ctx = await b.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => { try { localStorage.setItem('joya-best-108', '11254'); } catch {} });
  const p = await ctx.newPage();
  await load(p);

  // タイトル
  await each(p, 'title');

  // ゲーム開始 → 3つの寺が鳴る段階へ
  await setLang(p, 'ja');
  await p.evaluate(() => document.getElementById('start').click());
  await p.waitForFunction(() => window.__joya.game.state === 'play', null, { timeout: 60000 });
  await p.evaluate(() => { const g = window.__joya.game; g.count = 60; g.score = 6120; g.combo = 4; });
  await p.mouse.move(480, 300); await p.mouse.down(); await p.waitForTimeout(200); await p.mouse.up();
  await p.waitForFunction(() => window.__joya.game.count >= 61, null, { timeout: 200000 });
  await p.evaluate(() => { document.getElementById('hint').classList.add('fade'); document.getElementById('popups').innerHTML = ''; });
  await p.waitForFunction(() => window.__joya.world.shumoku.ready, null, { timeout: 200000 });

  // 和尚が撞木を引く（引ききった状態で言語を切り替えて撮る）
  await p.mouse.down();
  await p.waitForFunction(() => document.getElementById('gaugeMarker').style.height === '100%', null, { timeout: 300000 });
  await each(p, 'pull');
  await p.mouse.up();
  await p.waitForFunction(() => window.__joya.game.count >= 62, null, { timeout: 200000 });

  // 共鳴：遠くの寺と同時に鳴り、自分の鐘が光る
  await p.evaluate(() => { const w = window.__joya.world; w.ringTemple(0, 0.9); w.ringTemple(1, 0.9); w.strike(1); w.glowBell(1); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { window.__joya.world.glowBell = () => {}; }); // 撮影中に光が消えないように
  await each(p, 'resonance', () => {
    const { tr } = window.__joya;
    const names = [tr('temples')[0], tr('temples')[1]].join(tr('joiner'));
    const el = document.getElementById('popups');
    el.innerHTML = `<div class="popup reso" style="animation:none;opacity:1"><div class="p-main">${tr('resoPop', tr('resoBig'), 5)}</div><div class="p-sub">${tr('resoSub', names, 160)}</div></div>`;
  });
  await p.evaluate(() => { document.getElementById('popups').innerHTML = ''; });

  // 年越しのカウントダウン（共鳴の光が消えるのを待ってから時計を止める）
  await p.waitForTimeout(6000);
  await p.evaluate(() => {
    const g = window.__joya.game;
    g.count = 107; g.state = 'countdown'; g.frozen = true; // 時計を止めて、年明けで帯が消えないようにする
    document.getElementById('clock').textContent = '23:59:57';
  });
  await each(p, 'countdown', () => {
    const { tr } = window.__joya;
    document.getElementById('count').textContent = '107';
    document.getElementById('bonnou').textContent = '';
    document.getElementById('bonnouCaption').textContent = '';
    document.getElementById('clock').textContent = '23:59:57';
    const bn = document.getElementById('banner');
    bn.innerHTML = `<div class="b-main">${tr('soon')}</div><div class="b-sub">${tr('soonSub')}</div>`;
    bn.classList.remove('hidden');
    bn.style.animation = 'none';
  });

  // 結果（新年）
  await p.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    $('banner').classList.add('hidden');
    $('hud').classList.add('hidden');
    window.__joya.world.dawn = 0.6;
    window.__joya.game.state = 'result';
  });
  await p.waitForTimeout(1000);
  await each(p, 'result', () => {
    const { tr } = window.__joya;
    const $ = (id) => document.getElementById(id);
    const [rank, msg] = tr('ranks')[1];
    $('resYear').textContent = tr('year', new Date().getFullYear() + 1);
    $('resRank').textContent = rank; $('resScore').textContent = 11254;
    $('resGreat').textContent = 71; $('resGood').textContent = 29; $('resOk').textContent = 6; $('resBad').textContent = 2;
    $('resReso').textContent = 64; $('resMaxCombo').textContent = 18; $('resMsg').textContent = msg;
    $('resBest').textContent = ''; $('resRedoRow').classList.add('hidden');
    $('result').classList.remove('hidden');
  });
  await b.close();
  console.log('done');
})();
