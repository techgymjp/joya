// 文言の切り替え。各言語の文言は js/lang/<言語>.js（ja.js が基準。足りないキーは英語、その次に日本語で補う）
import ja from './lang/ja.js';
import en from './lang/en.js';
import es from './lang/es.js';
import pt from './lang/pt.js';
import de from './lang/de.js';
import fr from './lang/fr.js';
import it from './lang/it.js';
import ko from './lang/ko.js';
import zhTW from './lang/zh-TW.js';
import id from './lang/id.js';
import ru from './lang/ru.js';
import vi from './lang/vi.js';
import tr from './lang/tr.js';
import th from './lang/th.js';
import ar from './lang/ar.js';

const STR = { ja, en, es, pt, de, fr, it, ko, 'zh-TW': zhTW, id, ru, vi, tr, th, ar };
// 言語の選択肢（その言語での名前）
export const LANGS = [
  ['ja', '日本語'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'],
  ['fr', 'Français'], ['it', 'Italiano'], ['ko', '한국어'], ['zh-TW', '繁體中文'], ['id', 'Bahasa Indonesia'],
  ['ru', 'Русский'], ['vi', 'Tiếng Việt'], ['tr', 'Türkçe'], ['th', 'ไทย'], ['ar', 'العربية'],
];
const RTL = new Set(['ar']);

// アプリ（Capacitor）で動いているか。アプリでは操作の説明をタッチ向けにする
const cap = window.Capacitor;
export const NATIVE = !!(cap && cap.isNativePlatform && cap.isNativePlatform());

// 端末の言語から選ぶ（中国語は繁体字のみ。インドネシア語の旧コード in も拾う）
export function detectLang(list = navigator.languages?.length ? navigator.languages : [navigator.language || 'en']) {
  for (const raw of list) {
    const l = String(raw).toLowerCase();
    if (l.startsWith('zh')) {
      if (/hant|tw|hk|mo/.test(l)) return 'zh-TW';
      continue;
    }
    const base = l.split(/[-_]/)[0];
    if (base === 'in') return 'id';
    if (STR[base]) return base;
  }
  return 'en';
}

const KEY = 'joya-lang';
let lang = (() => {
  try {
    const v = localStorage.getItem(KEY);
    if (v && STR[v]) return v;
  } catch { /* 保存できない環境 */ }
  return detectLang();
})();

export const getLang = () => lang;
export function t(key, ...args) {
  const v = STR[lang][key] ?? STR.en[key] ?? STR.ja[key];
  return typeof v === 'function' ? v(...args) : v;
}

// data-i18n 属性のついた要素の中身を差し替える
export function applyStatic() {
  const root = document.documentElement;
  root.lang = lang;
  root.dir = RTL.has(lang) ? 'rtl' : 'ltr';
  document.title = t('pageTitle');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('pageDesc'));
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.dataset.i18n;
    el.innerHTML = t(NATIVE && STR.ja[`${k}App`] ? `${k}App` : k);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  document.querySelectorAll('[data-i18n-num]').forEach((el) => { el.textContent = t('nums')[Number(el.dataset.i18nNum)]; });
  document.querySelectorAll('select[data-lang-select]').forEach((el) => { el.value = lang; });
}

export function setLang(l) {
  if (!STR[l]) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* 保存できない環境 */ }
  applyStatic();
}
