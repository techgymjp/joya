// Google Play の 15 言語分のストア画像を仕上げる（先に node scripts/store-shots.js で各言語のゲーム画面を撮る）
//   node scripts/store-l10n.js
// 入力：docs/store/raw/<言語>/*.png、docs/store/raw/feature-bg.png、docs/store/captions/<locale>.json（キャプション 5 文）
// 出力（play-publisher が読む場所）：
//   docs/store/play/<locale>/screenshots/1-resonance.jpg〜5-title.jpg（1920x1080、上にキャプションの帯）
//   docs/store/play/<locale>/feature-graphic.png（1024x500、透過なし）、docs/store/play/icon-512.png
// フィーチャーグラフィックのタイトルは Google Play に登録済みの各言語のタイトルをそのまま使う。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, 'docs', 'store', 'raw');
const CAPS = path.join(ROOT, 'docs', 'store', 'captions');
const OUT = path.join(ROOT, 'docs', 'store', 'play');
const SHOTS = ['resonance', 'pull', 'countdown', 'result', 'title']; // 1 枚目がいちばんの見どころ
// ストアの言語コード → ゲームの言語
const GAME = { 'ja-JP': 'ja', 'en-US': 'en', 'es-419': 'es', 'pt-BR': 'pt', 'de-DE': 'de', 'fr-FR': 'fr', 'it-IT': 'it',
  'ko-KR': 'ko', 'zh-TW': 'zh-TW', id: 'id', 'ru-RU': 'ru', vi: 'vi', 'tr-TR': 'tr', th: 'th', ar: 'ar' };

const L = {
  'ja-JP': { title: '除夜の鐘 - 大晦日の年越し鐘つき3Dゲーム' },
  'en-US': { title: 'Joya no Kane: Temple Bell 3D' },
  'es-419': { title: 'Joya no Kane: Campana 3D' },
  'pt-BR': { title: 'Joya no Kane: Sino do Templo' },
  'de-DE': { title: 'Joya no Kane: Tempelglocke 3D' },
  'fr-FR': { title: 'Joya no Kane : cloche 3D' },
  'it-IT': { title: 'Joya no Kane: campana 3D' },
  'ko-KR': { title: '제야의 종: 3D 범종 타종' },
  'zh-TW': { title: '除夜之鐘：3D寺院撞鐘' },
  'id': { title: 'Joya no Kane: Lonceng Kuil 3D' },
  'ru-RU': { title: 'Дзёя-но канэ: колокол 3D' },
  'vi': { title: 'Joya no Kane: Chuông chùa 3D' },
  'tr-TR': { title: 'Joya no Kane: Tapınak Çanı 3D' },
  'th': { title: 'Joya no Kane: ระฆังวัด 3D' },
  'ar': { title: 'جويا نو كانيه: جرس المعبد 3D', rtl: true },
};

const FONT = {
  'ja-JP': "'Noto Serif CJK JP','Noto Sans CJK JP'", 'ko-KR': "'Noto Serif CJK KR','Noto Sans CJK KR'",
  'zh-TW': "'Noto Serif CJK TC','Noto Sans CJK TC'", th: "'Noto Serif Thai','Noto Sans Thai'",
  ar: "'Noto Naskh Arabic','Noto Sans Arabic'",
};
const font = (loc) => `${FONT[loc] || "'Noto Serif','Noto Sans'"}, serif`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const dataUrl = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const caps = (loc) => JSON.parse(fs.readFileSync(path.join(CAPS, `${loc}.json`), 'utf8'));

// 1920x1080：上に帯（144px）、下にゲーム画面（1664x936）
const shotHtml = (loc, cap, img) => `<!doctype html><html lang="${loc}" dir="${L[loc].rtl ? 'rtl' : 'ltr'}"><meta charset="utf-8"><style>
html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:linear-gradient(#0d1430,#1a2446)}
.cap{height:144px;display:flex;align-items:center;justify-content:center;padding:0 80px;box-sizing:border-box;
 font-family:${font(loc)};font-weight:700;font-size:58px;color:#f4ead8;text-align:center;line-height:1.25;
 text-shadow:0 2px 10px rgba(0,0,0,.6)}
.cap b{color:#e8c27a;font-weight:700}
img{display:block;width:1664px;height:936px;margin:0 auto;border-radius:18px 18px 0 0;box-shadow:0 0 0 2px rgba(232,194,122,.55)}
</style><div class="cap"><span id="t">${esc(cap)}</span></div><img src="${img}"></html>`;

const fgHtml = (loc, title, bg) => `<!doctype html><html lang="${loc}" dir="${L[loc].rtl ? 'rtl' : 'ltr'}"><meta charset="utf-8"><style>
html,body{margin:0;width:1024px;height:500px;overflow:hidden;background:#0d1430 url(${bg}) center/cover}
.t{position:absolute;left:40px;right:40px;top:22px;text-align:center;font-family:${font(loc)};font-weight:700;
 font-size:56px;line-height:1.2;color:#f4ead8;text-shadow:0 0 24px rgba(0,0,0,.95),0 0 6px #000,0 0 2px #000}
</style><div class="t" id="t">${esc(title)}</div></html>`;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 1 });
  const bg = dataUrl(path.join(RAW, 'feature-bg.png'));
  fs.mkdirSync(OUT, { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'docs', 'store', 'images', 'icon-512.png'), path.join(OUT, 'icon-512.png'));
  for (const loc of Object.keys(L)) {
    const dir = path.join(OUT, loc, 'screenshots');
    fs.rmSync(dir, { recursive: true, force: true });
    const C = caps(loc);
    if (C.length !== SHOTS.length) throw new Error(`${loc}: captions must be ${SHOTS.length}`);
    fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < SHOTS.length; i++) {
      await p.setViewportSize({ width: 1920, height: 1080 });
      await p.setContent(shotHtml(loc, C[i], dataUrl(path.join(RAW, GAME[loc], `${SHOTS[i]}.png`))));
      await p.evaluate(() => document.fonts.ready);
      // 1 行に収まるまで文字を小さくする
      await p.evaluate(() => { const t = document.getElementById('t'); t.style.whiteSpace = 'nowrap'; });
      const s = await p.evaluate(() => { const t = document.getElementById('t'); const w = 1920 - 160; let s = 58; while (s > 34 && t.scrollWidth > w) { s -= 2; t.style.fontSize = s + 'px'; } return s; });
      if (s <= 34) await p.evaluate(() => { const t = document.getElementById('t'); t.style.whiteSpace = 'normal'; });
      await p.screenshot({ path: path.join(dir, `${i + 1}-${SHOTS[i]}.jpg`), type: 'jpeg', quality: 90 });
    }
    await p.setViewportSize({ width: 1024, height: 500 });
    await p.setContent(fgHtml(loc, L[loc].title, bg));
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() => { const t = document.getElementById('t'); t.style.whiteSpace = 'nowrap'; let s = 56; while (s > 30 && t.scrollWidth > 944) { s -= 2; t.style.fontSize = s + 'px'; } });
    await p.screenshot({ path: path.join(OUT, loc, 'feature-graphic.png') });
    console.log(loc, 'ok');
  }
  await b.close();
})();
