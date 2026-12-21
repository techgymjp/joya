// Google Play の 15 言語分のストア画像を作る
//   node scripts/store-l10n.js
// 入力：docs/store/images/{ja,en}-*.png（store-shots.js で撮ったゲーム画面）、docs/store/src/feature-bg.png（文字なしの景色）
// 出力：fastlane/metadata/android/<locale>/images/phoneScreenshots/1.png〜5.png（1920x1080）、featureGraphic.png（1024x500）
// ゲームは日本語・英語のみなので、ja-JP は日本語の画面、ほかは英語の画面にその言語のキャプションの帯を付ける。
// タイトルは Google Play に登録済みの各言語のタイトルをそのまま使う。
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const IMG = path.join(ROOT, 'docs', 'store', 'images');
const OUT = path.join(ROOT, 'fastlane', 'metadata', 'android');
const SHOTS = ['1-pull', '2-resonance', '3-countdown', '4-result', '5-title'];

// 1 撞木を引く / 2 共鳴 / 3 カウントダウン / 4 結果 / 5 タイトル
const L = {
  'ja-JP': { title: '除夜の鐘 - 大晦日の年越し鐘つき3Dゲーム', caps: [
    '長押しで撞木を引き、離して鐘をつく',
    '遠くのお寺と同時に鳴らして「共鳴」',
    '年越しのカウントダウン、最後の一打は新年に',
    '百八の煩悩を払って、新しい年を迎える',
    '雪のお寺で過ごす、大晦日の夜'] },
  'en-US': { title: 'Joya no Kane: Temple Bell 3D', caps: [
    'Hold to pull the striker, release to ring',
    'Ring with distant temples for a Resonance',
    'Count down to midnight, then strike in the new year',
    'Clear away 108 earthly desires and greet the new year',
    "New Year's Eve at a snowy temple, in 3D"] },
  'es-419': { title: 'Joya no Kane: Campana 3D', caps: [
    'Mantén pulsado para tirar del mazo y suelta para tocar',
    'Toca junto a templos lejanos para lograr una Resonancia',
    'Cuenta regresiva: el último golpe, ya en el año nuevo',
    'Libérate de 108 deseos y recibe el año nuevo',
    'Nochevieja en un templo nevado, en 3D'] },
  'pt-BR': { title: 'Joya no Kane: Sino do Templo', caps: [
    'Segure para puxar o batente e solte para tocar',
    'Toque junto com templos distantes para uma Ressonância',
    'Contagem regressiva: o último toque é no ano novo',
    'Liberte-se de 108 desejos e receba o ano novo',
    'Véspera de Ano-Novo em um templo nevado, em 3D'] },
  'de-DE': { title: 'Joya no Kane: Tempelglocke 3D', caps: [
    'Gedrückt halten zum Ausholen, loslassen zum Läuten',
    'Läute zeitgleich mit fernen Tempeln für eine Resonanz',
    'Countdown: Der letzte Schlag gehört dem neuen Jahr',
    'Befreie dich von 108 Begierden und begrüße das neue Jahr',
    'Silvester in einem verschneiten Tempel, in 3D'] },
  'fr-FR': { title: 'Joya no Kane : cloche 3D', caps: [
    'Maintenez pour tirer le battant, relâchez pour sonner',
    'Sonnez avec les temples lointains pour une Résonance',
    'Compte à rebours : le dernier coup sonne la nouvelle année',
    'Chassez 108 désirs et accueillez la nouvelle année',
    'Le réveillon dans un temple enneigé, en 3D'] },
  'it-IT': { title: 'Joya no Kane: campana 3D', caps: [
    'Tieni premuto per tirare il battente, rilascia per suonare',
    'Suona insieme ai templi lontani per una Risonanza',
    "Conto alla rovescia: l'ultimo rintocco è nel nuovo anno",
    "Libera 108 desideri terreni e accogli l'anno nuovo",
    'Capodanno in un tempio innevato, in 3D'] },
  'ko-KR': { title: '제야의 종: 3D 범종 타종', caps: [
    '길게 눌러 당목을 당기고, 놓으면 종이 울려요',
    '먼 절과 동시에 울리면 「공명」',
    '새해 카운트다운, 마지막 타종은 새해에',
    '108가지 번뇌를 씻고 새해를 맞이하세요',
    '눈 덮인 절에서 보내는 섣달그믐 밤, 3D'] },
  'zh-TW': { title: '除夜之鐘：3D寺院撞鐘', caps: [
    '長按拉動撞木，放開即可撞鐘',
    '與遠方寺院同時敲響，形成「共鳴」',
    '跨年倒數，最後一響在新年敲響',
    '消除一百零八種煩惱，迎接新年',
    '在雪中寺院度過除夕之夜，3D 呈現'] },
  'id': { title: 'Joya no Kane: Lonceng Kuil 3D', caps: [
    'Tahan untuk menarik pemukul, lepas untuk membunyikan lonceng',
    'Bunyikan bersama kuil di kejauhan untuk Resonansi',
    'Hitung mundur: pukulan terakhir di tahun baru',
    'Lepaskan 108 hawa nafsu dan sambut tahun baru',
    'Malam Tahun Baru di kuil bersalju, dalam 3D'] },
  'ru-RU': { title: 'Дзёя-но канэ: колокол 3D', caps: [
    'Удерживайте, чтобы оттянуть бревно, отпустите — удар',
    'Бейте вместе с дальними храмами, чтобы вызвать Резонанс',
    'Обратный отсчёт: последний удар — уже в новом году',
    'Избавьтесь от 108 страстей и встретьте Новый год',
    'Новогодняя ночь в заснеженном храме, в 3D'] },
  'vi': { title: 'Joya no Kane: Chuông chùa 3D', caps: [
    'Nhấn giữ để kéo chày, thả ra để đánh chuông',
    'Đánh cùng lúc với chùa xa để tạo Cộng hưởng',
    'Đếm ngược: tiếng chuông cuối cùng vang lên trong năm mới',
    'Rũ bỏ 108 phiền não và đón năm mới',
    'Đêm giao thừa ở ngôi chùa phủ tuyết, bằng 3D'] },
  'tr-TR': { title: 'Joya no Kane: Tapınak Çanı 3D', caps: [
    'Tokmağı çekmek için basılı tut, çalmak için bırak',
    'Uzak tapınaklarla aynı anda çal, Rezonans yakala',
    'Geri sayım: son vuruş yeni yılda',
    '108 dünyevi arzudan arın, yeni yılı karşıla',
    'Karlı bir tapınakta yılbaşı gecesi, 3D'] },
  'th': { title: 'Joya no Kane: ระฆังวัด 3D', caps: [
    'กดค้างเพื่อดึงไม้ตีระฆัง แล้วปล่อยเพื่อตี',
    'ตีพร้อมกับวัดที่อยู่ไกลออกไปเพื่อให้เกิด "เสียงประสาน"',
    'นับถอยหลัง ตีครั้งสุดท้ายในปีใหม่',
    'ขจัดกิเลส 108 ประการ แล้วต้อนรับปีใหม่',
    'คืนส่งท้ายปีเก่าที่วัดท่ามกลางหิมะ ในแบบ 3D'] },
  'ar': { title: 'جويا نو كانيه: جرس المعبد 3D', rtl: true, caps: [
    'اضغط مطولًا لسحب المِدق، ثم اترك لتقرع الجرس',
    'اقرع مع المعابد البعيدة في اللحظة نفسها لتحقيق «الرنين»',
    'العد التنازلي: الضربة الأخيرة في العام الجديد',
    'تخلّص من 108 رغبات دنيوية واستقبل العام الجديد',
    'ليلة رأس السنة في معبد مغطى بالثلج، بتقنية 3D'] },
};

const FONT = {
  'ja-JP': "'Noto Serif CJK JP','Noto Sans CJK JP'", 'ko-KR': "'Noto Serif CJK KR','Noto Sans CJK KR'",
  'zh-TW': "'Noto Serif CJK TC','Noto Sans CJK TC'", th: "'Noto Serif Thai','Noto Sans Thai'",
  ar: "'Noto Naskh Arabic','Noto Sans Arabic'",
};
const font = (loc) => `${FONT[loc] || "'Noto Serif','Noto Sans'"}, serif`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const dataUrl = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');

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
  const bg = dataUrl(path.join(ROOT, 'docs', 'store', 'src', 'feature-bg.png'));
  for (const loc of Object.keys(L)) {
    const dir = path.join(OUT, loc, 'images', 'phoneScreenshots');
    fs.mkdirSync(dir, { recursive: true });
    const src = loc === 'ja-JP' ? 'ja' : 'en';
    for (let i = 0; i < SHOTS.length; i++) {
      await p.setViewportSize({ width: 1920, height: 1080 });
      await p.setContent(shotHtml(loc, L[loc].caps[i], dataUrl(path.join(IMG, `${src}-${SHOTS[i]}.png`))));
      await p.evaluate(() => document.fonts.ready);
      // 1 行に収まるまで文字を小さくする
      await p.evaluate(() => { const t = document.getElementById('t'); t.style.whiteSpace = 'nowrap'; });
      const s = await p.evaluate(() => { const t = document.getElementById('t'); const w = 1920 - 160; let s = 58; while (s > 34 && t.scrollWidth > w) { s -= 2; t.style.fontSize = s + 'px'; } return s; });
      if (s <= 34) await p.evaluate(() => { const t = document.getElementById('t'); t.style.whiteSpace = 'normal'; });
      const f = path.join(dir, `${i + 1}.png`);
      await p.screenshot({ path: f });
      execFileSync('pngquant', ['--quality=85-98', '--speed', '1', '--force', '--skip-if-larger', '--ext', '.png', f]);
    }
    await p.setViewportSize({ width: 1024, height: 500 });
    await p.setContent(fgHtml(loc, L[loc].title, bg));
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() => { const t = document.getElementById('t'); t.style.whiteSpace = 'nowrap'; let s = 56; while (s > 30 && t.scrollWidth > 944) { s -= 2; t.style.fontSize = s + 'px'; } });
    await p.screenshot({ path: path.join(OUT, loc, 'images', 'featureGraphic.png') });
    console.log(loc, 'ok');
  }
  await b.close();
})();
