#!/usr/bin/env node
/* ヌスクァマのサイトを、リポジトリの Markdown から生成する。
 *
 *   node build.js            site/ に書き出す
 *
 * GitHub で読む文とサイトで読む文を同じにするため、サイトの頁はすべて Markdown から作る。
 * site/ は生成物で、手で直さない。依存は Node.js だけ。頁はほかのサーバーへ何も要求しない。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'site');
const BASE = 'https://nusquama.vercel.app/';
const REPO = 'https://github.com/cpsbvbng26-dotcom/nusquama';
const NAME = '無何有騎士王国ヌスクァマ';
/* Google Search Console の所有者の確認（URL プレフィックスのプロパティ、HTML タグの方法）。値は王から受け取ったもの。 */
const GOOGLE_SITE_VERIFICATION = 'UEPpX5mfnLlhOBTBTETu-PmRO_Y4L2SmjEiaq_U1Zf8';
/* IndexNow の鍵（2026-11-24 に Claude が乱数で作った 32 桁）。site/<鍵>.txt に、中身も鍵そのものとして書き出す（IndexNow の決まり）。
 * 鍵は秘密ではない。site/ は作るたびに消すので、鍵のファイルもここから作る。送るのは tools/indexnow.js。 */
const INDEXNOW_KEY = 'f271a28aafc29ebd52adf40dfbc6f4f8';

/* 頁の元。README がトップ、名簿、王の正誤表、規程。 */
const POLICIES = ['terms', 'disclaimer', 'privacy', 'knighting', 'requests', 'names', 'design', 'legality', 'exchange'];
/* 英語の訳がある規程。日本語の版を正とする。 */
const EN = ['terms', 'disclaimer', 'privacy', 'knighting', 'requests', 'names', 'design', 'legality', 'exchange'];
/* 英語の訳がある、トップ以外の頁。KNIGHTS.md には KNIGHTS.en.md が対になる。 */
const ROOT_EN = [['KNIGHTS', 'knights'], ['ERRATA', 'errata'], ['SYMBOLS', 'symbols'], ['CALENDAR', 'calendar'], ['GAZETTE', 'gazette'],
  ['STORY', 'story'], ['LEXICON', 'lexicon'], ['INSTITUTIONS', 'institutions'], ['PRESS', 'press'], ['PLAY', 'play'], ['MISSION', 'mission']];
/* 日本語の頁の下の欄に並べる短い名。 */
const SHORT = { knights: '騎士の名簿', errata: '王の正誤表', symbols: '国のしるし', calendar: '暦と祝日', gazette: '官報', story: '建国の物語', lexicon: '国の言葉', institutions: '国の仕組み', press: '紹介する人へ', play: '遊び', mission: '運営理念・声明' };
const SOURCES = [['README.md', 'index.html']].concat(ROOT_EN.map(([f, h]) => [f + '.md', h + '.html']))
  .concat(POLICIES.map((p) => ['policies/' + p + '.md', 'policies/' + p + '.html']))
  .concat(EN.map((p) => ['policies/' + p + '.en.md', 'policies/' + p + '.en.html']), [['founding.en.md', 'founding.en.html']], ROOT_EN.map(([f, h]) => [f + '.en.md', h + '.en.html']));
const ASSETS = ['emblem.svg', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'og.png', 'flag.svg'];
/* build.js が描く画像。版図の地図は正誤表から。 */
const DRAWN = ['territory.svg'];
/* build.js が作る頁と画像の所在。Markdown から指すときは、site/ を付けても付けなくても解ける。 */
const GENERATED = /^(territory(-\d{4})?\.svg|calendar\.ics|(errata|gazette|story)\/\d+(\.en)?\.html|monthly\/\d{4}-\d{2}(\.en)?\.html|(territory-years|symbols-construction)(\.en)?\.html|policies\/legality-\d+(\.en)?\.html)$/;

/* どの頁にも先頭に出す断り。README の冒頭と同じ内容である。 */
const NOTICE = 'これは創作であり、遊びです。ヌスクァマは国家ではなく、いかなる実在の国家・王室・騎士団・叙勲・称号とも関係がありません。ここで贈る騎士の呼び名は、勲章・栄典・騎士の位ではなく、法的な効力もありません。';
const NOTICE_EN = 'This is a work of fiction, written for fun. Nusquama is not a state and is not related to any real state, royal house, order of knighthood, honour or title. The knightly names it gives are not decorations, honours or ranks of knighthood, and have no legal effect.';

/* どの頁の下の欄にも出す一文。この国は運営者の研究とは別のもので、その一部ではない（免責事項「運営者の研究との関係」）。
 * 研究の系列の名もリンクも書かない（決めごと 4）。 */
const SEPARATE = 'ヌスクァマは、運営者の研究とは別のもので、その一部ではありません。';
const SEPARATE_EN = "Nusquama is separate from the operator's research and is not part of it.";
/* どの頁の下の欄にも出す SNS の断り（免責事項「SNS について」と同じ文）。SNS の名もリンクも書かない。2026-11-30 に利用者が求め、Claude が書いた。検査 103 が確かめる。 */
const SNS = 'SNS だけは、緩く運用しています。運営者の SNS の投稿は、このサイトの規程と検査の対象の外にあり、このサイトほど厳密には確かめていません。SNS の投稿とこのサイトの記載が食い違うときは、このサイトの記載が正です。SNS の投稿は、このサイトの規程や約束の一部ではありません。緩いのは確かめの厳密さのことで、法令は SNS でも守ります。';
const SNS_EN = "Only social media is run loosely. The operator's social media posts are outside this site's policies and checks, and are not verified as strictly as this site. Where a social media post and this site differ, this site prevails. Social media posts form no part of this site's terms or commitments. The looseness concerns only how strictly posts are checked; the law is observed on social media too.";

/* README の題のすぐ下の札。GitHub で読む人のための札で、サイトの頁には出さない（サイトでは、頁の上の欄と最初の画面が同じ役を務める）。 */
const LABEL = '種類：エンターテインメント　状態：運営中';
/* トップの最初の画面で、国の名の下に置く一文。README の断りの一文をそのまま使う。 */
const LEDE = 'ヌスクァマは、娯楽のために作った架空の国です。';

/* 頁の上の欄の案内。どの頁にも同じ七つを同じ順に置く（検査 59）。宣言と基本法は、トップ（英語は建国の宣言の訳の頁）の節を指す。 */
const NAV = [
  ['宣言', 'Declaration', 'index.html#declaration', 'founding.en.html#declaration'],
  ['基本法', 'Basic Law', 'index.html#law', 'founding.en.html#law'],
  ['制度', 'Institutions', 'institutions.html', 'institutions.en.html'],
  ['騎士名簿', 'Knights', 'knights.html', 'knights.en.html'],
  ['官報', 'Gazette', 'gazette.html', 'gazette.en.html'],
  ['暦', 'Calendar', 'calendar.html', 'calendar.en.html'],
  ['王の正誤表', 'Errata', 'errata.html', 'errata.en.html'],
];
/* 宣言と基本法の節に付ける id。トップと英語の訳の頁の見出しに付け、案内から指す。 */
const ANCHORS = [['<h2>建国の宣言</h2>', 'declaration'], ['<h2>王国基本法</h2>', 'law'], ['<h2>The founding declaration</h2>', 'declaration'], ['<h2>The Basic Law of the Kingdom</h2>', 'law']];

/* 文書の安全のヘッダー。<meta> では出せない frame-ancestors などを Vercel に出させる。 */
const HEADERS = [{
  source: '/(.*)',
  headers: [
    { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'no-referrer' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
  ],
}];

const STYLE = `
:root { --bg: #f7f3ea; --fg: #1d1a16; --muted: #595246; --line: #d8cfbd; --accent: #1d3461; --gold: #7d620f; --notice: #efe6d2; --card: #fffcf4; --band: #14213d; --onband: #f3ecdb; --bandgold: #e8cf74; --bandmuted: #c5cbd8; --bandline: #2f3e63; --rule: #c9a227; --raised: #fffefa; --glow: #fffaf0; --bandtop: #1f3054; --e1: 1px 1px 0 rgba(74, 58, 30, 0.06), 1px 2px 5px rgba(74, 58, 30, 0.08); --e2: 1px 1px 0 rgba(74, 58, 30, 0.05), 2px 4px 10px rgba(74, 58, 30, 0.08), 6px 14px 32px rgba(74, 58, 30, 0.08); --e3: 1px 2px 0 rgba(74, 58, 30, 0.05), 4px 8px 16px rgba(74, 58, 30, 0.1), 10px 22px 48px rgba(74, 58, 30, 0.12); --hi: inset 1px 1px 0 rgba(255, 255, 255, 0.75); --shade: inset 0 8px 14px -8px rgba(0, 0, 0, 0.45); --drop: drop-shadow(2px 4px 6px rgba(20, 33, 61, 0.24)); --grid: rgba(29, 52, 97, 0.03); --lattice: rgba(232, 207, 116, 0.05); --s1: 4px; --s2: 8px; --s3: 12px; --s4: 16px; --s5: 24px; --s6: 32px; --s7: 48px; --r1: 2px; --r2: 4px; --r3: 8px; color-scheme: light; }
@media (prefers-color-scheme: dark) { :root { --bg: #0e1626; --fg: #ece6d8; --muted: #b5ad9c; --line: #2c3a55; --accent: #e8cf74; --gold: #e8cf74; --notice: #17223a; --card: #131d33; --band: #080d19; --onband: #ece6d8; --bandgold: #e8cf74; --bandmuted: #aab2c3; --bandline: #24304a; --rule: #c9a227; --raised: #1a2742; --glow: #16223b; --bandtop: #111b31; --e1: 0 1px 2px rgba(0, 0, 0, 0.3); --e2: 1px 2px 4px rgba(0, 0, 0, 0.28), 2px 6px 16px rgba(0, 0, 0, 0.22); --e3: 1px 3px 6px rgba(0, 0, 0, 0.3), 4px 12px 28px rgba(0, 0, 0, 0.28); --hi: inset 1px 1px 0 rgba(255, 255, 255, 0.07); --shade: inset 0 8px 14px -8px rgba(0, 0, 0, 0.6); --drop: drop-shadow(2px 3px 4px rgba(0, 0, 0, 0.5)); --grid: rgba(232, 207, 116, 0.025); --lattice: rgba(232, 207, 116, 0.035); color-scheme: dark; } }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: radial-gradient(1100px 620px at 12% -8%, var(--glow), transparent 72%) no-repeat var(--bg); color: var(--fg); font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", "Noto Serif CJK JP", "Source Han Serif JP", serif; font-kerning: normal; line-break: strict; text-spacing-trim: trim-start; hanging-punctuation: allow-end; line-height: 1.9; font-size: 17px; }
a { color: var(--accent); text-underline-offset: 3px; text-decoration-thickness: 1px; text-decoration-color: color-mix(in srgb, currentColor 55%, transparent); }
a:hover { text-decoration-thickness: 2px; text-decoration-color: currentColor; }
::selection { background: var(--band); color: var(--onband); }
li::marker { color: var(--gold); }
a:focus-visible { outline: 3px solid var(--gold); outline-offset: 2px; }
.skip { position: absolute; left: -9999px; top: 0; background: var(--bg); color: var(--accent); padding: 8px 12px; }
.skip:focus { left: 16px; z-index: 10; border-radius: var(--r2); box-shadow: var(--e3); }
.wrap, main { max-width: 46rem; margin: 0 auto; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
header { position: relative; z-index: 1; background: repeating-linear-gradient(45deg, var(--lattice) 0 1px, transparent 1px 10px), repeating-linear-gradient(-45deg, var(--lattice) 0 1px, transparent 1px 10px), linear-gradient(var(--bandtop), var(--band) 75%) var(--band); color: var(--onband); border-bottom: 4px double var(--rule); box-shadow: var(--e3); }
header .bar { display: flex; align-items: center; gap: 12px; padding-top: 14px; padding-bottom: 10px; }
header img { width: 40px; height: 48px; flex: none; filter: var(--drop); }
header a.home { display: flex; flex-direction: column; min-width: 0; color: var(--onband); text-decoration: none; line-height: 1.35; }
header .name { font-weight: 600; font-size: 1.05rem; letter-spacing: 0.06em; }
.la { font-variant: small-caps; letter-spacing: 0.16em; }
header .la { color: var(--bandgold); font-size: 0.85rem; }
header a.lang { margin-left: auto; flex: none; padding: 0 var(--s3); border: 1px solid var(--bandline); border-radius: var(--r2); background: linear-gradient(var(--bandtop), var(--band)) var(--band); box-shadow: var(--hi); color: var(--bandgold); font-size: 0.95rem; }
header nav ul { list-style: none; margin: 0; padding: 6px 0 8px; border-top: 1px solid var(--bandline); display: flex; flex-wrap: wrap; gap: 0 20px; }
header nav a { display: inline-block; padding: 4px 0; line-height: 1.6; white-space: nowrap; color: var(--onband); text-decoration: none; font-size: 0.95rem; letter-spacing: 0.04em; border-bottom: 2px solid transparent; }
header nav a:hover, header nav a[aria-current="page"] { border-bottom-color: var(--bandgold); }
@media (max-width: 639px) { header nav ul { gap: 0 14px; } html[lang="ja"] header nav ul { justify-content: space-between; gap: 0 8px; } header nav a { font-size: 0.875rem; letter-spacing: 0; } .hero + blockquote { padding: 12px 14px; } }
header a:focus-visible, footer a:focus-visible { outline-color: var(--bandgold); }
.notice { background: linear-gradient(var(--raised), var(--notice) 3em) var(--notice); border: 1px solid var(--line); border-left: 4px solid var(--rule); border-radius: 0 var(--r2) var(--r2) 0; box-shadow: var(--e1), var(--hi); padding: 10px 14px; margin: 24px 0; font-size: 15px; line-height: 1.75; color: var(--fg); }
main { padding-bottom: 40px; }
h1, h2, h3 { font-weight: 600; letter-spacing: 0.03em; }
html[lang="en"] h1, html[lang="en"] h2, html[lang="en"] h3 { letter-spacing: 0.01em; }
h1 { font-size: 1.75rem; line-height: 1.4; text-wrap: balance; margin: 0.9em 0 0.6em; }
h1::after { content: ""; display: block; height: 3px; margin-top: 0.35em; background: linear-gradient(90deg, var(--bandgold), var(--rule)) 0 0 / 3rem 3px no-repeat, linear-gradient(var(--line), var(--line)) 0 100% / 100% 1px no-repeat; }
h1, h2, h3 { word-break: auto-phrase; }
h1, h2, h3, header .name, header nav a, .entries b, .motto { font-feature-settings: "palt"; }
h2, h3 { text-wrap: balance; }
h2 { font-size: 1.3rem; line-height: 1.5; margin: 2.2em 0 0.7em; border-bottom: 1px solid var(--line); padding-bottom: 6px; }
h2::before { content: ""; display: inline-block; width: 0.4em; height: 0.4em; margin: 0 0.6em 0.2em 0.1em; background: linear-gradient(135deg, var(--bandgold), var(--rule) 60%) var(--rule); box-shadow: var(--e1); transform: rotate(45deg); vertical-align: middle; }
h3 { font-size: 1.08rem; margin: 1.6em 0 0.4em; }
p, li { overflow-wrap: anywhere; }
blockquote { margin: 1em 0; padding: 2px 16px; border-left: 3px solid var(--line); color: var(--muted); }
blockquote p { margin: 0.5em 0; }
details.source { margin: 0.6em 0 1.2em; }
details.source summary { cursor: pointer; color: var(--muted); }
details.source .cite { font-size: 0.9em; color: var(--muted); }
hr { border: 0; height: 12px; margin: 2.4em 0; overflow: visible; background: linear-gradient(90deg, var(--line) calc(50% - 18px), transparent 0 calc(50% + 18px), var(--line) 0) center / 100% 1px no-repeat; }
hr::after { content: ""; display: block; width: 7px; height: 7px; margin: 2.5px auto 0; background: var(--rule); transform: rotate(45deg); }
code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 0.9em; }
.emblem { display: block; width: 180px; max-width: 60%; height: auto; margin: 16px auto; filter: var(--drop); }
.hero { text-align: center; padding: 20px 0 4px; }
.hero h1 { margin: 0; font-size: 1.5rem; line-height: 1.35; letter-spacing: 0.04em; }
.hero h1::after { width: 14rem; max-width: 100%; margin: 0.45em auto 0; background: linear-gradient(90deg, var(--bandgold), var(--rule)) 50% 0 / 3rem 3px no-repeat, linear-gradient(90deg, transparent, var(--line), transparent) 0 100% / 100% 1px no-repeat; }
.hero h1 .la { display: block; margin-top: 0.2em; font-size: 0.55em; font-weight: 400; color: var(--gold); letter-spacing: 0.24em; }
.lede { margin: 0.7em 0 0; line-height: 1.7; }
.lede, .first figcaption { text-wrap: balance; word-break: auto-phrase; }
.first { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 8px 16px; margin: 14px 0 0; }
.first a { display: block; }
.first img { display: block; height: 80px; width: auto; }
.first a img { outline: 1px solid var(--line); outline-offset: 3px; box-shadow: var(--e2); }
.first a:hover img, .first a:focus-visible img { box-shadow: var(--e3); }
.first img.crest { height: 104px; }
.first img.crest { filter: var(--drop); }
.first figcaption { flex-basis: 100%; text-align: center; font-size: 14px; line-height: 1.6; color: var(--muted); }
@media (min-width: 640px) { .first img { height: 128px; } .first img.crest { height: 160px; } .first { gap: 10px 32px; } .hero h1 { font-size: 2.3rem; letter-spacing: 0.08em; } .lede { font-size: 1.05rem; } }
@media (min-width: 640px) and (max-height: 520px) { .first img { height: 80px; } .first img.crest { height: 96px; } .hero { padding-top: 10px; } .hero h1 { font-size: 1.5rem; } .lede { margin-top: 0.4em; } }
@media (max-height: 520px) { header .bar { padding-top: 8px; padding-bottom: 6px; } header nav ul { padding: 2px 0 4px; } }
.hero + blockquote { margin: 20px 0 0; padding: 14px 18px; background: linear-gradient(var(--raised), var(--card)) var(--card); border: 1px solid var(--line); border-top: 3px solid var(--rule); border-radius: 0 0 var(--r2) var(--r2); box-shadow: var(--e2), var(--hi); color: var(--fg); font-size: 15px; line-height: 1.8; }
.hero + blockquote p { margin: 0 0 0.6em; }
.hero + blockquote p:last-child { margin: 0; color: var(--muted); }
.motto::before, .motto::after { content: ""; display: inline-block; width: 0.4em; height: 0.4em; margin: 0 0.9em 0.18em; background: var(--rule); transform: rotate(45deg); vertical-align: middle; }
.motto { text-align: center; margin: 28px 0; padding: 12px 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); letter-spacing: 0.04em; background: linear-gradient(90deg, transparent, var(--raised), transparent); }
.entries ul { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
@media (min-width: 720px) { .entries ul { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.entries a { display: block; height: 100%; padding: 12px 16px 14px; background: linear-gradient(var(--raised), var(--card)) var(--card); border: 1px solid var(--line); border-top: 3px solid var(--rule); border-radius: 0 0 var(--r2) var(--r2); box-shadow: var(--e1), var(--hi); color: var(--fg); text-decoration: none; }
.entries a:hover { border-color: var(--gold); }
.entries a:hover, .entries a:focus-visible { box-shadow: var(--e3), var(--hi); }
.entries b { display: block; color: var(--accent); font-size: 1.05rem; letter-spacing: 0.04em; }
.entries span { display: block; margin-top: 4px; color: var(--muted); font-size: 14px; line-height: 1.7; word-break: auto-phrase; }
.table { overflow-x: auto; }
.table { box-shadow: var(--e1); }
table { border-collapse: collapse; width: 100%; font-size: 15px; background: var(--card); }
th, td { border: 1px solid var(--line); padding: 6px 8px; text-align: left; vertical-align: top; }
th { background: linear-gradient(var(--raised), var(--notice)) var(--notice); font-weight: 600; letter-spacing: 0.04em; }
th, td { font-variant-numeric: lining-nums tabular-nums; }
tr:nth-child(even) td { background: var(--glow); }
th:first-child, td:first-child { white-space: nowrap; }
footer { margin-top: 32px; background: repeating-linear-gradient(45deg, var(--lattice) 0 1px, transparent 1px 10px), repeating-linear-gradient(-45deg, var(--lattice) 0 1px, transparent 1px 10px), var(--band); color: var(--bandmuted); border-top: 4px double var(--rule); box-shadow: var(--shade); font-size: 14px; line-height: 1.8; }
footer .wrap { padding-top: 20px; padding-bottom: 40px; }
footer a { color: var(--bandgold); }
footer .seal { margin: 0 0 12px; color: var(--onband); text-align: center; font-size: 15px; }
footer .seal::before { content: ""; display: block; width: 7px; height: 7px; margin: 0 auto 12px; background: var(--bandgold); transform: rotate(45deg); }
footer ul { list-style: none; margin: 0 0 16px; padding: 0 0 16px; border-bottom: 1px solid var(--bandline); display: flex; flex-wrap: wrap; gap: 4px 18px; }
footer ul a { color: var(--onband); }
.map svg { display: block; width: 100%; max-width: 420px; height: auto; margin: 16px auto; box-shadow: var(--e2); }
.pager { display: flex; flex-wrap: wrap; gap: 4px 16px; }
.years { display: flex; flex-wrap: wrap; gap: 16px; justify-content: center; }
.years figure { margin: 0; flex: 1 1 200px; max-width: 320px; }
.years svg, .steps svg, .tile svg { display: block; width: 100%; height: auto; }
.years svg, .steps svg { box-shadow: var(--e1); }
figcaption { font-size: 15px; color: var(--muted); }
.steps { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
.steps li p { margin: 0.4em 0 0; font-size: 15px; }
.tile, .swatch { display: block; width: 40px; }
.swatch svg { display: block; width: 100%; height: auto; outline: 1px solid var(--line); box-shadow: var(--e1); }
@media (min-width: 840px) { body { background: radial-gradient(1100px 620px at 12% -8%, var(--glow), transparent 72%) no-repeat, linear-gradient(var(--grid) 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, var(--grid) 1px, transparent 1px) 0 0 / 32px 32px, var(--bg); } main { margin-top: var(--s6); padding: var(--s2) var(--s7) var(--s7); background: linear-gradient(var(--rule), var(--rule)) left 11px top 11px / 22px 2px no-repeat, linear-gradient(var(--rule), var(--rule)) left 11px top 11px / 2px 22px no-repeat, linear-gradient(var(--rule), var(--rule)) right 11px top 11px / 22px 2px no-repeat, linear-gradient(var(--rule), var(--rule)) right 11px top 11px / 2px 22px no-repeat, linear-gradient(var(--rule), var(--rule)) left 11px bottom 11px / 22px 2px no-repeat, linear-gradient(var(--rule), var(--rule)) left 11px bottom 11px / 2px 22px no-repeat, linear-gradient(var(--rule), var(--rule)) right 11px bottom 11px / 22px 2px no-repeat, linear-gradient(var(--rule), var(--rule)) right 11px bottom 11px / 2px 22px no-repeat, linear-gradient(var(--raised), var(--card) 320px) var(--card); outline: 1px solid var(--line); outline-offset: -12px; border: 1px solid var(--line); border-radius: var(--r3); box-shadow: var(--e2), var(--hi); } }
@media (prefers-reduced-motion: no-preference) { .entries a:hover, .entries a:focus-visible, .first a:hover, .first a:focus-visible { transform: translateY(-2px); } }
@media print { .skip, footer ul, .pager, header nav { display: none; } header, footer { background: none; color: inherit; border: 0; } header a.home, header a.lang, header .la, footer .seal { color: inherit; } body { font-size: 12pt; } .wrap, main { max-width: none; } a { text-decoration: none; } main a[href^="http"]::after { content: " <" attr(href) ">"; font-size: 0.85em; } .table { overflow: visible; } * { box-shadow: none !important; filter: none !important; transform: none !important; } body, main, header, header a.lang, .notice, .hero + blockquote, .entries a, .motto, th { background: none; } main { margin: 0; padding: 0; border: 0; outline: 0; } header a.lang { padding: 0; border: 0; } h1, h2, h3 { break-after: avoid; } tr, blockquote, figure, .notice { break-inside: avoid; } }
@page { margin: 16mm 14mm; }
`.trim();
const STYLE_HASH = 'sha256-' + crypto.createHash('sha256').update(STYLE, 'utf8').digest('base64');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* 元の Markdown の中のリンクを、生成した頁どうしのリンクに直す。 */
function mapHref(href, srcRel, outRel) {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const [p, hash] = href.split('#');
  const abs = path.posix.normalize(path.posix.join(path.posix.dirname(srcRel), p));
  let target = null;
  const hit = SOURCES.find(([s]) => s === abs);
  if (hit) target = hit[1];
  else if (abs === 'LICENSE') return REPO + '/blob/main/LICENSE';
  else if (abs.startsWith('assets/') && ASSETS.includes(abs.slice(7))) target = abs.slice(7);
  // 生成した site/ の中のもの（版図の地図・暦のファイル）は、GitHub でも開けるよう site/ から指し、頁では site/ を外す。
  else if (abs.startsWith('site/') && (fs.existsSync(path.join(ROOT, abs)) || GENERATED.test(abs.slice(5)))) target = abs.slice(5);
  else if (DRAWN.includes(abs) || GENERATED.test(abs)) target = abs;
  else return REPO + '/blob/main/' + abs;
  const rel = path.posix.relative(path.posix.dirname(outRel), target) || path.posix.basename(target);
  return rel + (hash ? '#' + hash : '');
}

/* 画像の縦横（SVG の viewBox）。img に width と height を書き、読み込む前から場所を取っておく（狭い画面で、読み込みのたびに文が動かない）。 */
function svgSize(rel) {
  const t = rel === 'site/territory.svg' ? territorySvg() : fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(t);
  if (!m) throw new Error(rel + ' に viewBox がない');
  return 'width="' + m[1] + '" height="' + m[2] + '"';
}

function inline(text, srcRel, outRel) {
  let s = esc(text);
  /* 文の中の画像は、どれも最初の画面より下にあるので、遅れて読む。 */
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, src) => `<img class="emblem" src="${esc(mapHref(src.replace(/&amp;/g, '&'), srcRel, outRel))}" alt="${alt}" ${svgSize(path.posix.normalize(path.posix.join(path.posix.dirname(srcRel), src)))} loading="lazy" decoding="async">`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, href) => `<a href="${esc(mapHref(href.replace(/&amp;/g, '&'), srcRel, outRel))}">${t}</a>`);
  s = s.replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g, (m, u) => `<a href="${u}">${u}</a>`);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s;
}

/* この頁群が使う分だけの Markdown：見出し・段落・引用・箇条・番号付き・表・区切り・画像。 */
/* 段落の中の行をつなぐ。英字どうしが接するときだけ空白を挟む（日本語の行の境には空白を入れない）。 */
function joinLines(parts) {
  const text = (h) => h.replace(/<[^>]*>/g, '').replace(/&[a-z]+;/g, 'x');
  return parts.reduce((acc, t, i) => (i && /[\x21-\x7e]$/.test(text(parts[i - 1])) && /^[\x21-\x7e]/.test(text(t)) ? acc + ' ' + t : acc + t), '');
}

function markdown(md, srcRel, outRel) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const il = (t) => inline(t, srcRel, outRel);
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = /^(#{1,3}) (.*)$/.exec(l))) { out.push(`<h${m[1].length}>${il(m[2])}</h${m[1].length}>`); i++; continue; }
    if (/^---+$/.test(l.trim())) { out.push('<hr>'); i++; continue; }
    if (l.startsWith('>')) {
      const block = [];
      while (i < lines.length && lines[i].startsWith('>')) { block.push(lines[i].replace(/^> ?/, '')); i++; }
      const paras = block.join('\n').split(/\n\s*\n/).map((p) => (/^English: /.test(p) ? '<p lang="en">' : '<p>') + joinLines(p.split('\n').map(il)) + '</p>');
      out.push('<blockquote>' + paras.join('') + '</blockquote>');
      continue;
    }
    if (/^\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(2).map(cells);
      out.push('<div class="table"><table><tr>' + head.map((c) => `<th scope="col">${il(c)}</th>`).join('') + '</tr>'
        + body.map((r) => '<tr>' + r.map((c) => `<td>${il(c)}</td>`).join('') + '</tr>').join('') + '</table></div>');
      continue;
    }
    if (/^- /.test(l)) {
      const items = [];
      while (i < lines.length && /^- /.test(lines[i])) { items.push(lines[i].slice(2)); i++; }
      out.push('<ul>' + items.map((t) => `<li>${il(t)}</li>`).join('') + '</ul>');
      continue;
    }
    if (/^\d+\. /.test(l)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) { items.push(lines[i].replace(/^\d+\. /, '')); i++; }
      out.push('<ol>' + items.map((t) => `<li>${il(t)}</li>`).join('') + '</ol>');
      continue;
    }
    if (/^!\[/.test(l)) { out.push(il(l)); i++; continue; }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3} |>|\||- |\d+\. |---+$|!\[)/.test(lines[i])) { para.push(lines[i]); i++; }
    /* 日本語の頁の中の英語の段落（「English: 」で始まるもの）には、読み上げのために言語を付ける（2026-11-19、トップの参加のハードルの注）。 */
    out.push((/^English: /.test(para[0]) ? '<p lang="en">' : '<p>') + joinLines(para.map(il)) + '</p>');
  }
  return out.join('\n');
}

/* 王の正誤表の行と、騎士の名簿の行。表の「番」の列が数字の行だけを数える。 */
function tableRows(rel) {
  const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  return fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n').filter((l) => /^\| \d+ \|/.test(l)).map(cells);
}
/* 版図（基本法第三条）：王が認めて正誤表に記した誤りの数。誤りを一つ認めるたびに広がる。 */
const domain = () => tableRows('ERRATA.md').length;
const DOMAIN_LINE = () => '版図のうち、王の正誤表に記した誤りは ' + domain() + ' 件です。基本法第三条により、版図は、王が誤りを一つ認めるたびに広がります。';

/* 王の正誤表と騎士の名簿の新着の配信（Atom）。どちらも表から作り、手で書かない。 */
/* 騎士の名簿の行のうち、辞退した騎士の行。行は消さず、騎士の欄を「辞退（辞退の日）」に替える（名簿の「記し方」）。 */
const WITHDRAWN = /^辞退（(\d{4}-\d{2}-\d{2})）$/;
const withdrawnOn = (r) => (WITHDRAWN.exec(r[1]) || [])[1] || null;
/* 年の終わり（y を渡さなければ、いま）に名簿に載っている騎士の数。辞退した騎士は、辞退の日から数えない。 */
const population = (y, rows = tableRows('KNIGHTS.md')) => rows.filter((r) => (!y || r[2].slice(0, 4) <= y) && !(withdrawnOn(r) && (!y || withdrawnOn(r).slice(0, 4) <= y))).length;

function atom(kind, rows = tableRows(kind === 'errata' ? 'ERRATA.md' : 'KNIGHTS.md')) {
  /* 配信の読み手は、項目の題だけを頁から離して並べる。題にも「（創作）」を付ける（2026-11-15 に利用者が決めた）。 */
  const title = kind === 'errata' ? NAME + '：王の正誤表（創作）' : NAME + '：正誤表騎士団 名簿';
  const page = kind === 'errata' ? 'errata.html' : 'knights.html';
  const entries = rows.map((r) => {
    /* 名簿の行は、番・騎士・叙任の日の順。日付は三つめの欄にある。 */
    const n = r[0], date = kind === 'errata' ? r[1] : r[2];
    const text = kind === 'errata' ? r[2] + '。正：' + r[4] : withdrawnOn(r) ? '辞退した騎士。名を外した。' : '騎士 ' + r[1] + '、正した誤り：' + r[3];
    return `  <entry>\n    <id>${BASE}${page}#${kind}-${esc(n)}</id>\n    <title>${esc(kind === 'errata' ? '王の正誤表（創作）第 ' + n + ' 件：' + r[2] : '第 ' + n + ' 番の騎士：' + r[1])}</title>\n    <link href="${BASE}${page}"/>\n    <updated>${esc(date)}T00:00:00+09:00</updated>\n    <summary>${esc(text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'))}</summary>\n  </entry>`;
  });
  const updated = rows.map((r) => (kind === 'errata' ? r[1] : r[2])).sort().pop() || '2026-11-07';
  return `<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n  <title>${esc(title)}</title>\n  <subtitle>${esc(NOTICE)}</subtitle>\n  <id>${BASE}${kind}.xml</id>\n  <link rel="self" href="${BASE}${kind}.xml"/>\n  <link href="${BASE}${page}"/>\n  <updated>${updated}T00:00:00+09:00</updated>\n  <author><name>騎士王ネモ一世（創作の中の王）</name></author>\n${entries.join('\n')}${entries.length ? '\n' : ''}</feed>\n`;
}

/* 正誤の分類。色は国章の三色に限るので、分類は区画の形で分ける。島の名は、分類のラテン語の属格と、
 * その分類の中での順のローマ数字で決まる（Insula Facti I など）。手で名付けない。 */
const KINDS = [
  { ja: '事実', en: 'Fact', la: 'Facti', shape: 'square', shapeJa: '正方形', shapeEn: 'square' },
  { ja: '語', en: 'Word', la: 'Verbi', shape: 'diamond', shapeJa: '菱形', shapeEn: 'diamond' },
  { ja: '法', en: 'Law', la: 'Legis', shape: 'triangle', shapeJa: '三角形', shapeEn: 'triangle' },
  { ja: '範囲', en: 'Scope', la: 'Finis', shape: 'hexagon', shapeJa: '六角形', shapeEn: 'hexagon' },
  { ja: '誤字', en: 'Typo', la: 'Litterae', shape: 'bar', shapeJa: '横長の長方形', shapeEn: 'wide rectangle' },
  { ja: '数', en: 'Number', la: 'Numeri', shape: 'pentagon', shapeJa: '五角形', shapeEn: 'pentagon' },
];
function roman(n) {
  const t = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, r] of t) while (n >= v) { out += r; n -= v; }
  return out;
}
/* 正誤表の行（日本語と英語）を、分類と島の名とともに返す。 */
function errataEntries() {
  const ja = tableRows('ERRATA.md'), en = tableRows('ERRATA.en.md');
  const seen = {};
  return ja.map((r, i) => {
    const kind = KINDS.find((k) => k.ja === r[6]);
    if (!kind) throw new Error('王の正誤表の第 ' + r[0] + ' 件の分類「' + r[6] + '」が KINDS にない');
    seen[kind.ja] = (seen[kind.ja] || 0) + 1;
    return { n: Number(r[0]), date: r[1], where: r[2], wrong: r[3], right: r[4], source: r[5], kind, written: r[7], place: 'Insula ' + kind.la + ' ' + roman(seen[kind.ja]), en: en[i] || [] };
  });
}

/* 区画の形。どれも金一色の一つの図形で、文字を描かない。 */
function tileShape(shape, x, y) {
  const f = (v) => v.toFixed(1);
  const poly = (k, r, rot) => Array.from({ length: k }, (_, j) => { const a = rot + (2 * Math.PI * j) / k; return f(x + r * Math.cos(a)) + ',' + f(y + r * Math.sin(a)); }).join(' ');
  if (shape === 'diamond') return `<polygon points="${poly(4, 16, -Math.PI / 2)}" fill="#c9a227"/>`;
  if (shape === 'triangle') return `<polygon points="${poly(3, 16, -Math.PI / 2)}" fill="#c9a227"/>`;
  if (shape === 'hexagon') return `<polygon points="${poly(6, 15, 0)}" fill="#c9a227"/>`;
  if (shape === 'pentagon') return `<polygon points="${poly(5, 15, -Math.PI / 2)}" fill="#c9a227"/>`;
  if (shape === 'bar') return `<rect x="${f(x - 15)}" y="${f(y - 8)}" width="30" height="16" fill="#c9a227"/>`;
  return `<rect x="${f(x - 13)}" y="${f(y - 13)}" width="26" height="26" fill="#c9a227"/>`;
}

/* 版図の地図（基本法第三条）。中央に王の本棚（三本の柱）、そのまわりに正誤表の誤り一件ごとの区画を、
 * ひまわりの種の並び（黄金角）で置く。区画が増えても重ならず、島は丸く広がる。書体を使わない。
 * 区画の形は分類による。links を渡すと、区画ごとにその正誤の頁へつなぐ（正誤表の頁に埋め込む地図）。 */
function territorySvg(n = domain(), opts = {}) {
  const entries = opts.entries || null;
  const step = 34, golden = Math.PI * (3 - Math.sqrt(5));
  /* opts.frame：この件数の地図と同じ広さの枠で描く（年ごとの地図を同じ縮尺で並べるため）。 */
  const reach = step * Math.sqrt(Math.max(n, opts.frame || 0) + 4) + 50;
  const size = Math.ceil(2 * reach), c = size / 2;
  const tiles = Array.from({ length: n }, (_, i) => {
    const r = step * Math.sqrt(i + 4), a = (i + 4) * golden;
    const e = entries && entries[i];
    const t = tileShape(e ? e.kind.shape : 'square', c + r * Math.cos(a), c + r * Math.sin(a));
    return opts.links && e ? `<a href="${opts.links(e)}" aria-label="${esc(opts.label(e))}">${t}</a>` : t;
  });
  const shelf = [-22, -4, 14].map((x) => `<rect x="${(c + x).toFixed(1)}" y="${(c - 30).toFixed(1)}" width="8" height="60" fill="#e8cf74"/>`);
  const title = opts.title || '版図の地図（創作）：中央に王の本棚、まわりに王の正誤表の誤り ' + n + ' 件の区画';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-labelledby="t">
<title id="t">${esc(title)}</title>
<rect width="${size}" height="${size}" fill="#14213d"/>
${shelf.join('\n')}
${tiles.join('\n')}
</svg>
`;
}
/* 年ごとの版図：その年の終わりまでに記した誤りで描く。 */
const errataYears = () => [...new Set(tableRows('ERRATA.md').map((r) => r[1].slice(0, 4)))].sort();
const DRAWN_YEARS = () => errataYears().map((y) => 'territory-' + y + '.svg');

/* 正誤表の頁に埋める三つ：区画ごとにつながる地図、日ごとの累計、年ごとの版図。 */
function errataMap(en = false) {
  const entries = errataEntries();
  const svg = territorySvg(entries.length, {
    entries, links: (e) => 'errata/' + e.n + (en ? '.en' : '') + '.html',
    label: (e) => (en ? 'Entry ' + e.n + ': ' : '第 ' + e.n + ' 件：') + e.place,
    title: en ? 'Map of the domain (fiction): the King\'s bookshelf in the centre, and around it one parcel for each of the ' + entries.length + ' mistakes in the errata. Each parcel links to its entry.'
      : '版図の地図（創作）：中央に王の本棚、まわりに王の正誤表の誤り ' + entries.length + ' 件の区画。区画ごとに、その正誤の頁へつながる',
  }).replace('aria-labelledby="t"', 'aria-labelledby="tm"').replace('<title id="t">', '<title id="tm">');
  return '<div class="map">' + svg.trim() + '</div>';
}
function errataGrowth(en = false) {
  const rows = tableRows('ERRATA.md');
  const days = [...new Set(rows.map((r) => r[1]))].sort();
  let total = 0;
  const pts = days.map((d) => { const k = rows.filter((r) => r[1] === d).length; total += k; return [d, k, total]; });
  const W = 420, H = 140, bw = Math.min(48, Math.floor((W - 20) / Math.max(1, pts.length)) - 8);
  const max = Math.max(1, total);
  const bars = pts.map(([, , t], i) => { const h = Math.round((H - 20) * t / max); return `<rect x="${10 + i * (bw + 8)}" y="${H - 10 - h}" width="${bw}" height="${h}" fill="#c9a227"/>`; });
  const svg = `<div class="map"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="tg"><title id="tg">${esc(en ? 'Cumulative number of mistakes recorded, by day (the table below gives the numbers)' : '記した誤りの累計の推移（数は下の表）')}</title><rect width="${W}" height="${H}" fill="#14213d"/>${bars.join('')}</svg></div>`;
  const head = en ? '<th scope="col">Day</th><th scope="col">Recorded that day</th><th scope="col">Total</th>' : '<th scope="col">日</th><th scope="col">その日に記した件数</th><th scope="col">累計</th>';
  return svg + '\n<div class="table"><table><tr>' + head + '</tr>' + pts.map(([d, k, t]) => `<tr><td>${d}</td><td>${k}</td><td>${t}</td></tr>`).join('') + '</table></div>';
}
function errataYearTable(en = false) {
  const rows = tableRows('ERRATA.md');
  const head = en ? '<th scope="col">Year</th><th scope="col">Recorded that year</th><th scope="col">Total at the end of the year</th><th scope="col">Map</th>'
    : '<th scope="col">年</th><th scope="col">その年に記した件数</th><th scope="col">年末の累計</th><th scope="col">地図</th>';
  return '<div class="table"><table><tr>' + head + '</tr>' + errataYears().map((y) => {
    const k = rows.filter((r) => r[1].startsWith(y)).length, t = rows.filter((r) => r[1].slice(0, 4) <= y).length;
    return `<tr><td>${y}</td><td>${k}</td><td>${t}</td><td><a href="territory-${y}.svg">territory-${y}.svg</a></td></tr>`;
  }).join('') + '</table></div>\n' + (en ? '<p><a href="territory-years.en.html">The maps of each year side by side</a></p>' : '<p><a href="territory-years.html">年ごとの地図を並べて比べる</a></p>');
}

/* 年ごとの版図を並べて比べる頁。どの年の地図も、いまの版図と同じ枠（同じ縮尺）で描く。数は正誤表から数える。 */
function territoryYears(en = false) {
  const entries = errataEntries(), years = errataYears();
  let prev = 0;
  const figs = years.map((y) => {
    const upTo = entries.filter((e) => e.date.slice(0, 4) <= y), added = upTo.length - prev;
    prev = upTo.length;
    const title = en ? 'Map of the domain (fiction) at the end of ' + y + ': ' + plural(upTo.length, 'parcel') + ', drawn at the same scale as the current map'
      : '版図の地図（創作）：' + y + ' 年の終わり。区画 ' + upTo.length + '。いまの版図と同じ縮尺';
    const svg = territorySvg(upTo.length, { entries: upTo, frame: entries.length, title }).trim().replace('aria-labelledby="t"', `aria-labelledby="ty${y}"`).replace('<title id="t">', `<title id="ty${y}">`);
    const cap = en ? `${y}: ${plural(upTo.length, 'parcel')} at the end of the year (${added} added that year). <a href="territory-${y}.svg">territory-${y}.svg</a>`
      : `${y} 年：年末の区画 ${upTo.length}（その年に ${added} 増えた）。<a href="territory-${y}.svg">territory-${y}.svg</a>`;
    return `<figure>${svg}<figcaption>${cap}</figcaption></figure>`;
  });
  return '<div class="years">' + figs.join('\n') + '</div>';
}
function territoryYearsMd(en = false) {
  if (en) return `# The domain, year by year\n\nThis is an English translation. The [Japanese version](territory-years.html) governs.\n\nThe maps of the domain at the end of each year, side by side. Each map is drawn at the same scale as the current map, so the growth of the domain can be compared. The maps and the numbers are made from the [King's errata](ERRATA.en.md), not by hand.\n\n<!-- yearmaps -->\n\nOne parcel is added each time the King admits a mistake (Article 3 of the Basic Law). The shapes of the parcels are explained in [Symbols](SYMBOLS.en.md) and the [construction of the symbols](symbols-construction.en.html).\n`;
  return `# 年ごとの版図\n\n年の終わりごとの版図の地図を、並べて比べる頁です。どの年の地図も、いまの版図と同じ縮尺で描きます。地図と数は[王の正誤表](ERRATA.md)から作り、手で書きません。\n\n<!-- yearmaps -->\n\n王が誤りを一つ認めるたびに、区画が一つ増えます（基本法第三条）。区画の形は、[国のしるし](SYMBOLS.md)と[しるしの作図](symbols-construction.html)にあります。\n`;
}

/* 一件ごとの頁の Markdown。前後の区画と正誤表へつなぐ。 */
function errataEntryMd(e, total, en = false) {
  const nav = (k, t) => (k >= 1 && k <= total ? `[${t}](errata/${k}${en ? '.en' : ''}.html)` : null);
  const pager = [nav(e.n - 1, en ? 'Previous parcel' : '前の区画'), en ? '[The King\'s errata](ERRATA.en.md)' : '[王の正誤表](ERRATA.md)', nav(e.n + 1, en ? 'Next parcel' : '次の区画')].filter(Boolean);
  if (en) {
    const r = e.en;
    return `# The King's errata, entry ${e.n}: ${e.place}\n\nThis is an English translation. The [Japanese version](errata/${e.n}.html) governs.\n\n| Item | Entry |\n| --- | --- |\n| Place name | ${e.place} |\n| Category | ${e.kind.en} (${e.kind.shapeEn} on the map) |\n| Recorded | ${r[1] || e.date} |\n| Where | ${r[2] || ''} |\n| Wrong | ${r[3] || ''} |\n| Right | ${r[4] || ''} |\n| Checked against | ${r[5] || ''} |\n\n${pager.join(' / ')}\n`;
  }
  return `# 王の正誤表 第 ${e.n} 件：${e.place}\n\n| 項目 | 記したこと |\n| --- | --- |\n| 地名 | ${e.place} |\n| 分類 | ${e.kind.ja}（地図では${e.kind.shapeJa}） |\n| 記した日 | ${e.date} |\n| 場所 | ${e.where} |\n| 誤 | ${e.wrong} |\n| 正 | ${e.right} |\n| 確かめた先 | ${e.source} |\n\n${pager.join(' / ')}\n`;
}

const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const plainText = (t) => String(t).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, '');

/* 官報。トップの頁の年表、王の正誤表、騎士の名簿から、日付の新しい順に作る。手で書かない。 */
function timelineRows() {
  const md = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const i = md.indexOf('\n## 年表\n');
  const part = md.slice(i, md.indexOf('\n## ', i + 5));
  return part.split('\n').filter((l) => /^\| \d{4}-\d{2}-\d{2}/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
}
/* 記念の号：王の正誤表が、この数の倍数の件数に達したときに置く（国の仕組み「記念の号」）。 */
const MILESTONE = 100;
/* 号の台帳。一度振った号を、行の鍵ごとに固定する。build.js が site/ を作るときに、新しい号だけを書き足す。手で直さない。 */
const LEDGER = path.join(ROOT, 'verification', 'gazette-numbers.json');
/* 日付を改めた年表の行。行の鍵は日付と文から作るので、日付を改めると鍵が変わる。ここに挙げた行は、改める前の鍵の号を、改めた日付の鍵へ引き継ぐ。
 * 号は動かさない（一度振った号は台帳が固める）。行を挙げるのは、日付が公開の日（日本時間）と違っていたときだけで、引き継いだあとも表から消さない。
 * 2026-11-13 に改めた。一行は日本時間の 2026-11-11 に、三行は 2026-11-13 に公開したが、どれも作業の時計（協定世界時）の日付を書いていた（王の正誤表 32）。 */
const REDATED = {
  'T:2026-11-10:0414e8d565ac': '2026-11-11',
  'T:2026-11-12:4392d7625560': '2026-11-13',
  'T:2026-11-12:58c6566ef566': '2026-11-13',
  'T:2026-11-12:753c5ea59987': '2026-11-13',
};
const redatedKey = (k) => 'T:' + REDATED[k] + ':' + k.split(':')[2];
/* 台帳を読む。日付を改めた行の古い鍵は、同じ号のまま新しい鍵に替える（build.js が site/ を作るときに、替えた台帳を書き戻す）。 */
function readLedger() {
  const raw = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, 'utf8')) : {};
  return Object.fromEntries(Object.entries(raw).map(([k, n]) => [Object.prototype.hasOwnProperty.call(REDATED, k) ? redatedKey(k) : k, n]));
}
/* 行の鍵。年表の行は日付と文から、正誤と叙任と記念の号は番から作る。年表の文を書き換えると鍵が変わり、検査が台帳との食い違いを見つける。 */
const timelineKey = (date, text) => 'T:' + date + ':' + crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 12);
/* のちに改めた年表の行（鍵 → 改めた行の鍵）。行の文は書き換えず、布告に「のちに改めた」の注を添える。辞退した騎士の号と同じく、鍵も号も動かさない。
 * 注の号は、改めた行の号を台帳から引く。README の行も同じ注を行の終わりに持ち、鍵は注を除いた文から作る。検査 78 が確かめる。
 * 2026-11-13 に足した（点検の記録「2026-11-13：十四度目の見落とし」）。第 48 号は 2026-11-22 0 時にひとりでに受付に戻ると布告したが、その日を待たずに、受付に戻る日を置かない形に改めた。 */
const LATER = { 'T:2026-11-12:d137857349df': 'T:2026-11-13:c3e520751428' };
const LATER_JA = /（のちに改めた：第 \d+ 号）$/, LATER_EN = / \(Later changed: No\. \d+\)$/;
const laterNote = (key, ledger, en) => (Object.prototype.hasOwnProperty.call(LATER, key) && ledger[LATER[key]] ? (en ? ' (Later changed: No. ' + ledger[LATER[key]] + ')' : '（のちに改めた：第 ' + ledger[LATER[key]] + ' 号）') : '');
/* のちに改めた王の正誤表の行（番 → 改めた正誤の番と、改めた年表の行の鍵）。行の文は書き換えず、「正」の欄の終わりに注を添える。
 * 注は ERRATA.md と ERRATA.en.md の行がそのまま持ち、正誤表の頁・一件ごとの頁・配信・llms-full.txt へ写る。注の号は、改めた行の号を台帳から引く。
 * build() は、行の注がここから作る注と違えば、頁を作らずに止まる。検査 79 が、2026-11-22 に受付に戻ると告げる行がどれも注を持つことを確かめる。
 * 2026-11-13 に足した（点検の記録「2026-11-13：十五度目の見落とし」）。正誤 25・26・30・33・34 は、2026-11-22 0 時に受付に戻る予定を書いたまま、
 * 正誤 37（年表の第 71 号）で改めたことを示していなかった。 */
const ERRATA_LATER = {
  25: { erratum: 37, key: 'T:2026-11-13:c3e520751428' },
  26: { erratum: 37, key: 'T:2026-11-13:c3e520751428' },
  30: { erratum: 37, key: 'T:2026-11-13:c3e520751428' },
  33: { erratum: 37, key: 'T:2026-11-13:c3e520751428' },
  34: { erratum: 37, key: 'T:2026-11-13:c3e520751428' },
};
const ERRATA_LATER_JA = /（のちに改めた：正誤 \d+・第 \d+ 号）$/, ERRATA_LATER_EN = / \(Later changed: erratum \d+, No\. \d+\)$/;
const errataLaterNote = (n, ledger, en) => {
  const x = ERRATA_LATER[n];
  if (!x || !ledger[x.key]) return '';
  return en ? ' (Later changed: erratum ' + x.erratum + ', No. ' + ledger[x.key] + ')' : '（のちに改めた：正誤 ' + x.erratum + '・第 ' + ledger[x.key] + ' 号）';
};
/* 王の正誤表の行の注が、ERRATA_LATER から作る注と同じか。違う行を返す。rows は { ja, en } で、検査が壊した行を渡せる。 */
function errataLaterProblems(rows = { ja: tableRows('ERRATA.md'), en: tableRows('ERRATA.en.md') }, ledger = readLedger()) {
  const bad = [];
  for (const [list, en] of [[rows.ja, false], [rows.en, true]]) {
    for (const r of list) {
      const right = r[4] || '', want = errataLaterNote(Number(r[0]), ledger, en), re = en ? ERRATA_LATER_EN : ERRATA_LATER_JA;
      const has = (re.exec(right) || [''])[0];
      if (has !== want) bad.push((en ? 'ERRATA.en.md' : 'ERRATA.md') + ' の第 ' + r[0] + ' 件の注' + (want ? 'が「' + want.trim() + '」でない' : 'は要らない'));
    }
  }
  for (const n of Object.keys(ERRATA_LATER)) if (!errataLaterNote(Number(n), ledger)) bad.push('正誤 ' + n + ' の注の号が台帳にない');
  return bad;
}

/* 官報の号。src で年表・正誤表・名簿の行と台帳を差し替えられる（検査が、まだない行で号の振り方を確かめるため）。
 * 号は古い順に 1 から振る。台帳にある行は台帳の号のまま、ない行は台帳の最後の号の次から、日付の古い順に振る。
 * 同じ日の行は、年表・正誤表・名簿の順に振る。同じ日に年表の行を後から足しても、台帳にある号は動かない。 */
function gazetteItems(src = {}) {
  const ledger = src.ledger || readLedger();
  const timeline = src.timeline || timelineRows(), errata = src.errata || tableRows('ERRATA.md'), knights = src.knights || tableRows('KNIGHTS.md');
  const items = timeline.map(([d, what, en]) => {
    const ja = plainText(what).replace(LATER_JA, ''), ena = plainText(en || '').replace(LATER_EN, ''), key = timelineKey(d.slice(0, 10), ja);
    return { date: d.slice(0, 10), kind: '年表', kindEn: 'Timeline', text: ja + laterNote(key, ledger), textEn: ena + laterNote(key, ledger, true), from: 'README.md', fromEn: 'founding.en.md', key };
  })
    .concat(errata.flatMap((r) => [{ date: r[1], kind: '王の正誤表', kindEn: "King's errata", text: '第 ' + r[0] + ' 件を記す（' + plainText(r[2]) + '）', textEn: 'Entry ' + r[0] + ' is recorded', from: 'errata/' + r[0] + '.html', fromEn: 'errata/' + r[0] + '.en.html', key: 'E:' + r[0] }]
      .concat(Number(r[0]) % MILESTONE === 0 ? [{ date: r[1], kind: '記念の号', kindEn: 'Commemorative issue', text: '王の正誤表が ' + r[0] + ' 件に達する', textEn: "The King's errata reach " + r[0] + ' entries', from: 'ERRATA.md', fromEn: 'ERRATA.en.md', key: 'M:' + r[0] }] : [])))
    .concat(knights.map((r) => ({ date: r[2], kind: '騎士の名簿', kindEn: 'Roll of knights', key: 'K:' + r[0], from: 'KNIGHTS.md', fromEn: 'KNIGHTS.en.md',
      text: withdrawnOn(r) ? '第 ' + r[0] + ' 番の騎士を叙任する（のちに辞退し、名を外した）' : '第 ' + r[0] + ' 番の騎士 ' + plainText(r[1]) + ' を叙任する',
      textEn: withdrawnOn(r) ? 'Knight no. ' + r[0] + ' is knighted (the knight later withdrew, and the name was taken off)' : plainText(r[1]) + ' is knighted as knight no. ' + r[0] })));
  const oldest = items.map((x, k) => Object.assign(x, { k })).sort((a, b) => (a.date === b.date ? a.k - b.k : a.date < b.date ? -1 : 1));
  let next = Math.max(0, ...Object.values(ledger));
  for (const x of oldest) x.no = Object.prototype.hasOwnProperty.call(ledger, x.key) ? ledger[x.key] : ++next;
  /* 布告の番号（法令番号）は、この号である。頁には日付の新しい順に、同じ日なら号の大きい順に並べる。 */
  return oldest.sort((a, b) => (a.date === b.date ? b.no - a.no : a.date < b.date ? 1 : -1));
}
/* 台帳に、まだない号を書き足す。すでにある号は書き換えない。 */
function ledgerWith(items, ledger = readLedger()) {
  const out = Object.assign({}, ledger);
  for (const x of items) if (!Object.prototype.hasOwnProperty.call(out, x.key)) out[x.key] = x.no;
  return Object.fromEntries(Object.entries(out).sort((a, b) => a[1] - b[1]));
}
/* 官報の表。年ごとに区切る（年代記）。 */
function gazetteTable(en = false) {
  const items = gazetteItems();
  const years = [...new Set(items.map((x) => x.date.slice(0, 4)))];
  const head = en ? '<th scope="col">Date</th><th scope="col">Issue</th><th scope="col">From</th><th scope="col">Proclamation</th>' : '<th scope="col">日付</th><th scope="col">号</th><th scope="col">もと</th><th scope="col">布告</th>';
  return years.map((y) => {
    const its = items.filter((x) => x.date.startsWith(y));
    return `<h2 id="y${y}">${en ? y + ' (' + its.length + ' issues)' : y + ' 年（' + its.length + ' 号）'}</h2>\n<div class="table"><table><tr>` + head + '</tr>'
      + its.map((x) => `<tr><td>${esc(x.date)}</td><td><a href="gazette/${x.no}${en ? '.en' : ''}.html">${en ? 'No. ' + x.no : '第 ' + x.no + ' 号'}</a></td><td>${esc(en ? x.kindEn : x.kind)}</td><td>${esc(en ? x.textEn : x.text)}</td></tr>`).join('') + '</table></div>';
  }).join('\n');
}
function gazetteAtom() {
  const items = gazetteItems();
  return `<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n  <title>${esc(NAME)}：官報（創作）</title>\n  <subtitle>${esc(NOTICE)}</subtitle>\n  <id>${BASE}gazette.xml</id>\n  <link rel="self" href="${BASE}gazette.xml"/>\n  <link href="${BASE}gazette.html"/>\n  <updated>${(items[0] || { date: '2026-11-07' }).date}T00:00:00+09:00</updated>\n  <author><name>騎士王ネモ一世（創作の中の王）</name></author>\n`
    + items.map((x) => `  <entry>\n    <id>${BASE}gazette.html#g${x.no}</id>\n    <title>${esc('官報（創作）第 ' + x.no + ' 号　' + x.kind + '：' + x.text)}</title>\n    <link href="${BASE}gazette/${x.no}.html"/>\n    <updated>${x.date}T00:00:00+09:00</updated>\n  </entry>\n`).join('') + '</feed>\n';
}
/* 月ごとの合本。その月の号を古い順にまとめる。号の番号は gazetteItems のまま使い、合本のために振り直さない。 */
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (m, en) => (en ? MONTHS_EN[Number(m.slice(5)) - 1] + ' ' + m.slice(0, 4) : m.slice(0, 4) + ' 年 ' + Number(m.slice(5)) + ' 月');
const gazetteMonths = () => [...new Set(gazetteItems().map((x) => x.date.slice(0, 7)))].sort();
function gazetteMonthMd(m, en = false) {
  const its = gazetteItems().filter((x) => x.date.startsWith(m)).sort((a, b) => a.no - b.no);
  const months = gazetteMonths(), i = months.indexOf(m);
  const cell = (t) => String(t).replace(/\|/g, '／');
  const link = (k, t) => (k ? `[${t}](monthly/${k}${en ? '.en' : ''}.html)` : null);
  const pager = [link(months[i - 1], en ? 'Previous month' : '前の月'), en ? '[Gazette](GAZETTE.en.md)' : '[官報](GAZETTE.md)', link(months[i + 1], en ? 'Next month' : '次の月')].filter(Boolean);
  if (en) return `# Gazette, ${monthName(m, true)}\n\nThis is an English translation. The [Japanese version](monthly/${m}.html) governs.\n\nThe ${plural(its.length, 'issue')} of this month, oldest first. The issue numbers are those of the single issues; they are not renumbered for this collection.\n\n| Issue | Date | From | Proclamation |\n| --- | --- | --- | --- |\n`
    + its.map((x) => `| [No. ${x.no}](gazette/${x.no}.en.html) | ${x.date} | [${x.kindEn}](${x.fromEn}) | ${cell(x.textEn)} |`).join('\n') + `\n\n${pager.join(' / ')}\n`;
  return `# 官報 ${monthName(m)}の合本\n\nこの月の ${its.length} 号を、古い順にまとめたものです。号の番号は一号ごとの頁と同じで、合本のために振り直しません。\n\n| 号 | 日付 | もと | 布告 |\n| --- | --- | --- | --- |\n`
    + its.map((x) => `| [第 ${x.no} 号](gazette/${x.no}.html) | ${x.date} | [${x.kind}](${x.from}) | ${cell(x.text)} |`).join('\n') + `\n\n${pager.join(' / ')}\n`;
}
/* 官報の頁に置く、月ごとの合本の一覧。 */
function gazetteMonthTable(en = false) {
  const items = gazetteItems();
  const head = en ? '<th scope="col">Month</th><th scope="col">Issues</th><th scope="col">Numbers</th>' : '<th scope="col">月</th><th scope="col">号の数</th><th scope="col">号</th>';
  return '<div class="table"><table><tr>' + head + '</tr>' + gazetteMonths().slice().reverse().map((m) => {
    const nos = items.filter((x) => x.date.startsWith(m)).map((x) => x.no);
    const lo = Math.min(...nos), hi = Math.max(...nos);
    return `<tr><td><a href="monthly/${m}${en ? '.en' : ''}.html">${esc(monthName(m, en))}</a></td><td>${nos.length}</td><td>${en ? 'No. ' + lo + (hi > lo ? ' to ' + hi : '') : '第 ' + lo + (hi > lo ? ' 号から第 ' + hi : '') + ' 号'}</td></tr>`;
  }).join('') + '</table></div>';
}

/* 一号ごとの頁の Markdown。 */
function gazetteIssueMd(x, total, en = false) {
  const nav = (k, t) => (k >= 1 && k <= total ? `[${t}](gazette/${k}${en ? '.en' : ''}.html)` : null);
  const pager = [nav(x.no - 1, en ? 'Previous issue' : '前の号'), en ? '[Gazette](GAZETTE.en.md)' : '[官報](GAZETTE.md)',
    `[${en ? 'The month of this issue' : 'この号の月の合本'}](monthly/${x.date.slice(0, 7)}${en ? '.en' : ''}.html)`, nav(x.no + 1, en ? 'Next issue' : '次の号')].filter(Boolean);
  if (en) return `# Gazette, No. ${x.no}\n\nThis is an English translation. The [Japanese version](gazette/${x.no}.html) governs.\n\n| Item | Entry |\n| --- | --- |\n| Issue | No. ${x.no} |\n| Date | ${x.date} |\n| From | [${x.kindEn}](${x.fromEn}) |\n| Proclamation | ${x.textEn} |\n\n${pager.join(' / ')}\n`;
  return `# 官報 第 ${x.no} 号\n\n| 項目 | 記したこと |\n| --- | --- |\n| 号 | 第 ${x.no} 号 |\n| 日付 | ${x.date} |\n| もと | [${x.kind}](${x.from}) |\n| 布告 | ${x.text} |\n\n${pager.join(' / ')}\n`;
}

/* 紹介する人のための事実と、年ごとの国勢。どれも正誤表・名簿・官報・頁の元から数え、手で書かない。 */
const FOUNDED = '2026-11-07';
function factsTable(en = false) {
  const knights = population(), issues = gazetteItems().length;
  const rows = en ? [['Founded', FOUNDED], ['Domain (mistakes in the King\'s errata)', domain() + ''], ['Population (knights of the Ordo Erratorum)', knights + ''], ['Gazette', issues + ' issues'],
    ['Pages (Japanese and English)', SOURCES.length + ''], ['Rules', POLICIES.length + ' (each with an English translation)'], ['Fees', 'None. Titles are not sold and no donations are taken']]
    : [['建国の日', FOUNDED], ['版図（王の正誤表の誤り）', domain() + ' 件'], ['人口（正誤表騎士団の騎士）', knights + ' 人'], ['官報', issues + ' 号'],
      ['頁（日本語と英語）', SOURCES.length + ''], ['規程', POLICIES.length + '（どれにも英語の訳がある）'], ['費用', 'なし。称号を売らず、寄付を受けない']];
  return '<div class="table"><table><tr>' + (en ? '<th scope="col">Fact</th><th scope="col">Value</th>' : '<th scope="col">事柄</th><th scope="col">値</th>') + '</tr>'
    + rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('') + '</table></div>';
}
function censusTable(en = false) {
  const errata = tableRows('ERRATA.md'), knights = tableRows('KNIGHTS.md'), items = gazetteItems();
  const years = [...new Set([FOUNDED.slice(0, 4)].concat(errata.map((r) => r[1].slice(0, 4)), knights.map((r) => r[2].slice(0, 4)), items.map((x) => x.date.slice(0, 4))))].sort();
  const head = en ? '<th scope="col">Year</th><th scope="col">Mistakes recorded</th><th scope="col">Knights dubbed</th><th scope="col">Gazette issues</th><th scope="col">Population at the end of the year</th>'
    : '<th scope="col">年</th><th scope="col">記した誤り</th><th scope="col">叙任した騎士</th><th scope="col">官報の号</th><th scope="col">年末の人口</th>';
  return '<div class="table"><table><tr>' + head + '</tr>' + years.map((y) => {
    const e = errata.filter((r) => r[1].startsWith(y)).length, k = knights.filter((r) => r[2].startsWith(y)).length, g = items.filter((x) => x.date.startsWith(y)).length;
    const pop = population(y, knights);
    return `<tr><td>${y}</td><td>${e}</td><td>${k}</td><td>${g}</td><td>${pop}</td></tr>`;
  }).join('') + '</table></div>';
}

/* 暦の iCalendar（RFC 5545）。暦の表から作る。毎年くり返す終日の記念日で、予定を塞がない（TRANSP:TRANSPARENT）。
 * 行は 75 オクテットで折る。中身が変わらない限り同じファイルになるよう、DTSTAMP は建国の日に固定する。 */
function calendarIcs() {
  const md = fs.readFileSync(path.join(ROOT, 'CALENDAR.md'), 'utf8');
  const rows = md.split('\n').filter((l) => /^\| \d+ 月 \d+ 日 \|/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  const fold = (line) => {
    const out = []; let cur = '';
    for (const ch of line) { if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) { out.push(cur); cur = ''; } cur += ch; }
    out.push(cur);
    return out.map((x, i) => (i ? ' ' : '') + x).join('\r\n');
  };
  const txt = (t) => plainText(t).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,');
  const events = rows.map(([day, name, why]) => {
    const [, m, d] = /^(\d+) 月 (\d+) 日$/.exec(day);
    const mm = m.padStart(2, '0'), dd = d.padStart(2, '0');
    return ['BEGIN:VEVENT', 'UID:' + mm + dd + '@nusquama.vercel.app', 'DTSTAMP:20261107T000000Z', 'DTSTART;VALUE=DATE:2026' + mm + dd, 'RRULE:FREQ=YEARLY',
      'SUMMARY:' + txt(name + '（ヌスクァマの創作の記念日）'), 'DESCRIPTION:' + txt(why + '。' + NOTICE + ' 実在の祝日ではありません。'), 'TRANSP:TRANSPARENT', 'END:VEVENT'];
  });
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Regnum Nusquamae//Calendar//JA', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:' + txt('ヌスクァマの暦（創作）')].concat(...events, ['END:VCALENDAR']);
  return lines.map(fold).join('\r\n') + '\r\n';
}

function firstParagraph(md) {
  const p = md.split('\n').find((l) => l.trim() && !/^(#|>|\||-|!|\d+\.|<!-- )/.test(l));
  return (p || '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, '').slice(0, 120);
}

/* 適法性の説明の、条文の引用（<!-- 条文 刑法 第77条、旅券法 第23条 --> の印）。
 * 日本の条文は、見張り（tools/statutes.js）が e-Gov 法令 API から取り寄せて記した文（verification/statutes-texts.json）を、そのまま引く。
 * 外国の一次資料は、tools/sources.js が取り寄せた文から選んだ引用（verification/sources.json）を引く。
 * 文には手を入れない。日本の条文は、項・号の境で行を改めるだけである。 */
const STATUTE_TEXTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'verification', 'statutes-texts.json'), 'utf8'));
const STATUTE_CONF = JSON.parse(fs.readFileSync(path.join(ROOT, 'verification', 'statutes.json'), 'utf8'));
const PRIMARY = JSON.parse(fs.readFileSync(path.join(ROOT, 'verification', 'sources.json'), 'utf8'));
const statuteLines = (t) => t.split(/ (?=(?:[０-９]+|[一二三四五六七八九十]+|[イロハニホヘトチリヌルヲワカヨタレソツネナラム]) )/);
function quoteOne(key, en) {
  const st = STATUTE_CONF.statutes.find((e) => e.name + ' ' + e.label === key);
  if (st) {
    const text = STATUTE_TEXTS[key];
    if (!text) throw new Error('条文 ' + key + ' の文が statutes-texts.json にない');
    const api = 'https://laws.e-gov.go.jp/api/1/lawdata/' + st.law_id;
    return `<details class="source"><summary>${en ? 'Text of ' : '条文　'}${esc(key)}${en ? ' (Japanese original)' : ''}</summary>`
      + `<blockquote lang="ja"><p>${statuteLines(text).map(esc).join('<br>\n')}</p></blockquote>`
      + `<p class="cite">${en
        ? `The current text as fetched from the <a href="${api}">e-Gov law API</a> on ${STATUTE_CONF.recorded} and kept by the weekly watch. Not translated; the Japanese text is authoritative.`
        : `${STATUTE_CONF.recorded} に <a href="${api}">e-Gov 法令 API</a> から取り寄せた現行の条文です。週に一度の見張りが、記した文と同じかを確かめています。`}</p></details>`;
  }
  const so = PRIMARY.sources[key];
  if (!so) throw new Error('条文 ' + key + ' を引くものがない');
  return `<details class="source"><summary>${en ? 'Text of ' : '原文　'}${esc(en ? so.name_en : so.name)}</summary>`
    + `<blockquote lang="${so.lang}"><p>${esc(so.quote)}</p></blockquote>`
    + `<p class="cite">${en
      ? `Quoted from <a href="${esc(so.url)}">${esc(so.name_en)}</a>, fetched on ${PRIMARY.fetched}.`
      : `<a href="${esc(so.url)}">${esc(so.name)}</a>から引きました（${PRIMARY.fetched} に取り寄せ）。訳は付けていません。`}</p></details>`;
}
const quoteBlock = (keys, en) => keys.split('、').map((k) => quoteOne(k.trim(), en)).join('\n');

/* 適法性の説明は、一つの Markdown（policies/legality.md と英語の訳）から、節の境で分けたいくつかの頁に作る。
 * 2026-11-16 に分けた。一つの頁が 128 KiB の上限の手前（130,976 バイト）まで来て、次の正誤が入らなかったため。上限は上げない。
 * 文には手を入れない。元の文を、見出しの順のまま、一字一句そのまま頁に配る。最初の頁は元の所在（policies/legality.html）のまま。
 * 分け目は見出しの行の始まりで指す。見出しが見つからないか、順が崩れれば、頁を作らずに止まる。
 * 節の途中（### の見出し）から始まる頁には、その節の ## の見出しを前に置く（見出しの段を飛ばさないため）。
 * どの頁の頭にも全部の頁の目次を、終わりに前後の頁へのリンクを置く。 */
const LEGALITY_SPLITS = [
  { ja: '## 法令ごとの整理', en: '## Law by law' },
  { ja: '### 商標と表示', en: '### Trademarks and indications' },
  { ja: '### 国際法での立場', en: '### Status under international law' },
  { ja: '## 規程の外で、要件に近づく行い', en: "## Acts outside the rules that come near a law's elements" },
];
/* 適法性の説明の k 番目の頁の所在（site/ から）。 */
const legalityFile = (k, en = false) => 'policies/legality' + (k > 1 ? '-' + k : '') + (en ? '.en' : '') + '.html';
function legalityParts(en = false) {
  const md = fs.readFileSync(path.join(ROOT, 'policies', en ? 'legality.en.md' : 'legality.md'), 'utf8').replace(/\r\n/g, '\n');
  const lines = md.split('\n');
  const first = lines.findIndex((l) => l.startsWith('## '));
  const cuts = [first].concat(LEGALITY_SPLITS.map((s) => lines.findIndex((l) => l.startsWith(en ? s.en : s.ja))));
  if (cuts.some((c, i) => c < 0 || (i && c <= cuts[i - 1]))) throw new Error('適法性の説明の分け目の見出しが' + (en ? '英語の訳' : '') + 'に見つからないか、順が崩れている');
  const head = lines.slice(1, first).join('\n').trim();
  return cuts.map((c, i) => {
    const own = lines.slice(c, i + 1 < cuts.length ? cuts[i + 1] : lines.length);
    const lead = own[0].startsWith('### ') ? [lines.slice(0, c).reverse().find((l) => l.startsWith('## ')), ''] : [];
    const text = lead.concat(own).join('\n').trim();
    const heads = text.split('\n').filter((l) => /^#{2,3} /.test(l)).map((l) => ({ level: l.startsWith('### ') ? 3 : 2, text: l.replace(/^#+ /, '') }));
    return { n: i + 1, head, text, heads, led: lead.length > 0 };
  });
}
/* 目次の一行：## の見出しを並べ、### の見出しは条の括弧を外して「：」の後に並べる。 */
function legalityLabel(heads, en) {
  const cut = (t) => (en ? t.replace(/ \([^()]*\)$/, '') : t.replace(/（[^（）]*）$/, ''));
  const groups = [];
  for (const h of heads) {
    if (h.level === 2 || !groups.length) groups.push({ top: h.text, subs: [] });
    else groups[groups.length - 1].subs.push(cut(h.text));
  }
  const sep = en ? ' / ' : ' ／ ';
  return groups.map((g) => g.top + (g.subs.length ? (en ? ': ' : '：') + g.subs.join(sep) : '')).join(sep);
}
function legalityToc(k, en) {
  const parts = legalityParts(en);
  return `<nav aria-label="${en ? 'Pages of the Legality Statement' : '適法性の説明の頁'}"><ol>`
    + parts.map((p) => `<li><a href="${path.posix.basename(legalityFile(p.n, en))}"${p.n === k ? ' aria-current="page"' : ''}>${esc(legalityLabel(p.heads, en))}</a></li>`).join('') + '</ol></nav>';
}
function legalityPartMd(p, total, en = false) {
  const href = (k) => (k === 1 ? (en ? 'legality.en.md' : 'legality.md') : path.posix.basename(legalityFile(k, en)));
  const nav = (k, t) => (k >= 1 && k <= total ? `[${t}](${href(k)})` : null);
  const pager = [nav(p.n - 1, en ? 'Previous page' : '前の頁'), nav(p.n + 1, en ? 'Next page' : '次の頁')].filter(Boolean);
  const h1 = en ? `# Legality Statement (${p.n} of ${total})` : `# 適法性の説明（${p.n} / ${total}）`;
  return `${h1}\n\n${p.head}\n\n<!-- 適法性の頁 ${p.n} -->\n\n${p.text}\n\n${pager.join(' / ')}\n`;
}

/* 建国の物語の章。STORY.md の「## 」の節を、文に手を入れずにそのまま一章とする。 */
function storyChapters(en = false) {
  const md = fs.readFileSync(path.join(ROOT, en ? 'STORY.en.md' : 'STORY.md'), 'utf8');
  const parts = md.split(/\n(?=## )/).slice(1);
  return parts.map((text, i) => ({ n: i + 1, heading: text.split('\n')[0].slice(3), text: text.trim() }));
}
function storyChapterMd(c, total, en = false) {
  const nav = (k, t) => (k >= 1 && k <= total ? `[${t}](story/${k}${en ? '.en' : ''}.html)` : null);
  const pager = [nav(c.n - 1, en ? 'Previous chapter' : '前の章'), en ? '[The whole story](STORY.en.md)' : '[物語の全体](STORY.md)', nav(c.n + 1, en ? 'Next chapter' : '次の章')].filter(Boolean);
  if (en) return `# The story of the founding, chapter ${c.n} of ${total}\n\nThis is an English translation. The [Japanese version](story/${c.n}.html) governs.\n\n${c.text}\n\n${pager.join(' / ')}\n`;
  return `# 建国の物語　第 ${c.n} 章（全 ${total} 章）\n\n${c.text}\n\n${pager.join(' / ')}\n`;
}
/* 物語の頁の頭に置く、章ごとの頁への目次。 */
function storyToc(en = false) {
  const ch = storyChapters(en);
  return `<nav aria-label="${en ? 'Chapters' : '章'}"><p>${en ? 'Read chapter by chapter:' : '章ごとに読む：'}</p><ol>`
    + ch.map((c) => `<li><a href="story/${c.n}${en ? '.en' : ''}.html">${esc(c.heading)}</a></li>`).join('') + '</ol></nav>';
}

/* 国のしるしの作図の図解。手順の文は SYMBOLS.md の節から、図は assets の画像の要素から作る。
 * 手順ごとに、その手順までの要素だけで描き直す。色も形も画像のままで、新しいしるしを描かない。 */
const svgParts = (rel) => {
  const t = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  return { viewBox: /viewBox="([^"]+)"/.exec(t)[1], els: [...t.matchAll(/<(rect|polygon) ([^>]*)\/>/g)].map((m) => ({ tag: m[1], attrs: m[2], raw: m[0] })) };
};
const attr = (e, k) => (new RegExp('(?:^| )' + k + '="([^"]*)"').exec(e.attrs) || [])[1];
/* 国旗：地・縁・黄金比の矩形・切り出す正方形・角石の五つ。国章：盾・黄金比の矩形・角石・剣の四つ。 */
function flagGroups() {
  const { viewBox, els } = svgParts('assets/flag.svg');
  const g = (e) => (!attr(e, 'x') ? 0 : attr(e, 'stroke') === '#c9a227' ? 1 : attr(e, 'stroke') === '#e8cf74' ? (attr(e, 'width') === attr(e, 'height') ? 3 : 2) : 4);
  return { viewBox, groups: [0, 1, 2, 3, 4].map((k) => els.filter((e) => g(e) === k)) };
}
function emblemGroups() {
  const { viewBox, els } = svgParts('assets/emblem.svg');
  const g = (e) => (e.tag === 'polygon' && attr(e, 'points').split(' ').length >= 8 ? 0 : attr(e, 'stroke') === '#e8cf74' ? 1
    : e.tag === 'rect' && attr(e, 'fill') === '#c9a227' && attr(e, 'width') === attr(e, 'height') ? 2 : 3);
  return { viewBox, groups: [0, 1, 2, 3].map((k) => els.filter((e) => g(e) === k)) };
}
function listIn(rel, heading) {
  const md = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const i = md.indexOf('\n## ' + heading + '\n');
  if (i < 0) throw new Error(rel + ' に「' + heading + '」の節がない');
  const j = md.indexOf('\n## ', i + 5);
  return md.slice(i, j < 0 ? undefined : j).split('\n').filter((l) => /^\d+\. /.test(l)).map((l) => l.replace(/^\d+\. /, ''));
}
const STEP_HEADS = { flag: ['国旗の作図', 'How the flag is drawn'], emblem: ['国章の作図', 'How the emblem is drawn'] };
function constructionSteps(which, en = false) {
  const { viewBox, groups } = which === 'flag' ? flagGroups() : emblemGroups();
  const steps = listIn(en ? 'SYMBOLS.en.md' : 'SYMBOLS.md', STEP_HEADS[which][en ? 1 : 0]);
  if (steps.length !== groups.length) throw new Error(which + ' の作図の手順の数（' + steps.length + '）が、画像の要素の組の数（' + groups.length + '）と合わない');
  const name = which === 'flag' ? (en ? 'flag' : '国旗') : (en ? 'emblem' : '国章');
  return '<ol class="steps">' + steps.map((t, i) => {
    const id = which[0] + 's' + (i + 1);
    const title = en ? `Construction of the ${name} (fiction), up to step ${i + 1}` : `${name}の作図（創作）：手順 ${i + 1} まで`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-labelledby="${id}"><title id="${id}">${esc(title)}</title>${groups.slice(0, i + 1).flat().map((e) => e.raw).join('')}</svg>`;
    return `<li>${svg}<p>${i + 1}. ${inline(t, en ? 'SYMBOLS.en.md' : 'SYMBOLS.md', en ? 'symbols-construction.en.html' : 'symbols-construction.html')}</p></li>`;
  }).join('') + '</ol>';
}
function colorTable(en = false) {
  const md = fs.readFileSync(path.join(ROOT, en ? 'SYMBOLS.en.md' : 'SYMBOLS.md'), 'utf8');
  const rows = md.split('\n').filter((l) => /^\| [^|]+ \| `#[0-9a-f]{6}` \|/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  const head = en ? '<th scope="col">Name</th><th scope="col">Swatch</th><th scope="col">Colour code</th><th scope="col">Where it is used</th>'
    : '<th scope="col">名</th><th scope="col">見本</th><th scope="col">色番号</th><th scope="col">使うところ</th>';
  return '<div class="table"><table><tr>' + head + '</tr>' + rows.map(([n, c, use], i) => {
    const hex = c.replace(/`/g, ''), id = 'cs' + (i + 1);
    return `<tr><td>${esc(n)}</td><td><span class="swatch"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 24" role="img" aria-labelledby="${id}"><title id="${id}">${esc(en ? 'Swatch of ' + n + ' (' + hex + ')' : n + '（' + hex + '）の見本')}</title><rect width="40" height="24" fill="${hex}"/></svg></span></td><td><code>${hex}</code></td><td>${esc(use)}</td></tr>`;
  }).join('') + '</table></div>';
}
function tileTable(en = false) {
  const head = en ? '<th scope="col">Category</th><th scope="col">Parcel</th><th scope="col">Shape</th><th scope="col">Island</th>'
    : '<th scope="col">分類</th><th scope="col">区画</th><th scope="col">形</th><th scope="col">島の名</th>';
  return '<div class="table"><table><tr>' + head + '</tr>' + KINDS.map((k, i) => {
    const id = 'ks' + (i + 1);
    return `<tr><td>${esc(en ? k.en : k.ja)}</td><td><span class="tile"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" role="img" aria-labelledby="${id}"><title id="${id}">${esc(en ? 'Parcel for ' + k.en + ' (' + k.shapeEn + ')' : k.ja + 'の区画（' + k.shapeJa + '）')}</title><rect width="40" height="40" fill="#14213d"/>${tileShape(k.shape, 20, 20)}</svg></span></td><td>${esc(en ? k.shapeEn : k.shapeJa)}</td><td>Insula ${k.la}</td></tr>`;
  }).join('') + '</table></div>';
}
function constructionMd(en = false) {
  if (en) return `# How the symbols are drawn\n\nThis is an English translation. The [Japanese version](symbols-construction.html) governs.\n\nThe construction of the flag and the emblem, step by step, with the colours of the kingdom and the shapes of the parcels on the map. The steps are taken from [Symbols](SYMBOLS.en.md), and each drawing is made from the elements of the [flag image](assets/flag.svg) or the [emblem image](assets/emblem.svg), not drawn by hand. Where they differ, Symbols and the images apply.\n\n## The flag\n\n<!-- flagsteps -->\n\n## The emblem\n\n<!-- emblemsteps -->\n\n## Colours\n\n<!-- colors -->\n\n## Parcels of the map\n\nOn the map of the domain, the shape of a parcel shows the category of the mistake. All parcels are gold; categories are told apart by shape, not by colour.\n\n<!-- tiles -->\n\nThe maps of each year are compared in [The domain, year by year](territory-years.en.html).\n`;
  return `# しるしの作図\n\n国旗と国章を描く手順を、手順ごとの図と並べ、国の色と版図の区画の形を一枚にまとめた頁です。手順の文は[国のしるし](SYMBOLS.md)から取り、図は[国旗の画像](assets/flag.svg)と[国章の画像](assets/emblem.svg)の要素から作ります。手で描きません。食い違うときは、国のしるしの頁と画像に従います。\n\n## 国旗\n\n<!-- flagsteps -->\n\n## 国章\n\n<!-- emblemsteps -->\n\n## 国の色\n\n<!-- colors -->\n\n## 版図の区画\n\n版図の地図では、区画の形が誤りの分類を表します。区画はどれも金一色で、分類は色ではなく形で分けます。\n\n<!-- tiles -->\n\n年ごとの地図は、[年ごとの版図](territory-years.html)で並べて比べられます。\n`;
}

/* トップの最初の画面に置く、国旗と版図の地図。どちらも最初の画面に入るので、遅れて読まない。
 * 国旗は国のしるしへ、地図は王の正誤表へつなぐ。代替テキストは、つなぐ先と何の画像かを短く書く。 */
function firstScreen() {
  return '<figure class="first"><a href="symbols.html"><img src="flag.svg" alt="ヌスクァマの国旗（創作）" ' + svgSize('assets/flag.svg') + '></a>'
    + '<img class="crest" src="emblem.svg" alt="ヌスクァマの国章（創作）" ' + svgSize('assets/emblem.svg') + '>'
    + '<a href="errata.html"><img src="territory.svg" alt="ヌスクァマの版図の地図（創作）" ' + svgSize('site/territory.svg') + '></a>'
    + '<figcaption>国旗、国章、版図の地図。版図は、王が誤りを一つ認めるたびに広がります。</figcaption></figure>';
}

/* トップの主な頁への入口。題は下の欄の短い名、説明は各頁の冒頭の言い方から取る。数は名簿・正誤表・官報から数え、手で書かない。 */
function entries(en = false) {
  if (en) throw new Error('入口の一覧は日本語のトップだけに置く');
  const rows = [
    ['knights', '正誤表騎士団に叙任された騎士の名簿。人口 ' + population() + ' 人'],
    ['errata', '王が自らの誤りを消さず、日付を付けて記した表。' + domain() + ' 件'],
    ['gazette', '王国の出来事を、号を振って並べたもの。' + gazetteItems().length + ' 号'],
    ['calendar', '建国の日と、国の記念日'],
    ['institutions', '基本法と規程を、仕組みの面から並べ直したもの'],
    ['symbols', '国章と国旗と版図の地図'],
    ['story', '建国の宣言と基本法を、やさしく言い直した物語'],
    ['play', '自分の正誤表の雛形と、季節の問い'],
  ];
  return '<nav class="entries" aria-label="王国の案内"><ul>' + rows.map(([h, d]) => `<li><a href="${h}.html"><b>${esc(SHORT[h])}</b><span>${esc(d)}</span></a></li>`).join('') + '</ul></nav>';
}

/* トップの頁の頭。題と一文と最初の画面の図を一つの枠に収め、README の札は出さない。国章は最初の画面に出すので、README の国章の画像は繰り返さない。 */
function frontispiece(html) {
  const head = '<h1>' + NAME + '（Regnum Nusquamae）</h1>\n<p>' + LABEL + '</p>\n';
  if (!html.startsWith(head)) throw new Error('README が、題と種類の札で始まっていない');
  const rest = html.slice(head.length);
  const fig = /^<figure class="first">[\s\S]*?<\/figure>\n/.exec(rest);
  if (!fig) throw new Error('README の札のすぐ後に、最初の画面の印がない');
  const emblem = /<img class="emblem" src="emblem\.svg"[^>]*>\n/;
  const motto = '<p><strong>国是</strong>：';
  if (!emblem.test(rest) || !rest.includes(motto)) throw new Error('README の国章の画像か国是がない');
  return '<div class="hero">\n<h1>' + NAME + '<span class="la" lang="la">Regnum Nusquamae</span></h1>\n<p class="lede">' + LEDE + '</p>\n' + fig[0] + '</div>\n'
    + rest.slice(fig[0].length).replace(emblem, '').replace(motto, '<p class="motto"><strong>国是</strong>：');
}

/* Markdown の中の印（<!-- map --> など）を、表や図に置き換える。GitHub で読むときは印は見えない。 */
const FILLERS = { map: errataMap, growth: errataGrowth, years: errataYearTable, facts: (en) => factsTable(en), census: (en) => censusTable(en),
  months: gazetteMonthTable, yearmaps: territoryYears, flagsteps: (en) => constructionSteps('flag', en), emblemsteps: (en) => constructionSteps('emblem', en), colors: colorTable, tiles: tileTable, first: firstScreen, entries };
function fill(html, en) {
  html = html.replace(/<p>&lt;!-- 条文 (.+?) --&gt;<\/p>/g, (m, keys) => quoteBlock(keys, en));
  html = html.replace(/<p>&lt;!-- 適法性の頁 (\d+) --&gt;<\/p>/g, (m, k) => legalityToc(Number(k), en));
  return html.replace(/<p>&lt;!-- (\w+) --&gt;<\/p>/g, (m, k) => {
    if (!FILLERS[k]) throw new Error('印 ' + k + ' を置き換えるものがない');
    return FILLERS[k](en);
  });
}

/* トップの頁の頭を組み、宣言と基本法の節に id を付ける（英語の訳の頁も）。 */
function anchored(outRel, html) {
  if (outRel !== 'index.html' && outRel !== 'founding.en.html') return html;
  if (outRel === 'index.html') html = frontispiece(html);
  for (const [h, id] of ANCHORS.filter(([h]) => (outRel === 'index.html') === /[^\x00-\x7f]/.test(h))) {
    if (!html.includes(h)) throw new Error(outRel + ' に ' + h + ' がない');
    html = html.replace(h, h.replace('<h2>', '<h2 id="' + id + '">'));
  }
  return html;
}

/* opts.md：ファイルではなく、この関数に渡した Markdown から頁を作る（正誤一件・官報一号の頁）。opts.desc：頁の説明（適法性の説明の二つめからの頁）。
 * opts.en：英語の頁として作る。opts.twin：対になる頁。リンクの解き方は srcRel の位置による。 */
function page(srcRel, outRel, opts = {}) {
  const md = opts.md || fs.readFileSync(path.join(ROOT, srcRel), 'utf8');
  const h1 = (/^# (.*)$/m.exec(md) || [, NAME])[1];
  const up = path.posix.relative(path.posix.dirname(outRel), '.') ;
  const pre = up ? up + '/' : './';
  const title = outRel === 'index.html' ? NAME : h1 + ' | ' + NAME;
  const url = BASE + (outRel === 'index.html' ? '' : outRel);
  const desc = opts.desc ? opts.desc : outRel === 'index.html' ? 'どこにもない国の、誰でもない王。誤りは守り、己を治める。創作であり、遊びです。' : firstParagraph(md.replace(/^# .*$/m, '').replace(/^最終更新.*$/m, '')) || h1;
  const csp = `default-src 'none'; style-src '${STYLE_HASH}'; img-src 'self'; base-uri 'none'; form-action 'none'`;
  const en = opts.md ? !!opts.en : srcRel.endsWith('.en.md');
  const h1of = (rel) => (/^# (.*)$/m.exec(fs.readFileSync(path.join(ROOT, rel), 'utf8')) || [])[1];
  const slug = (/^policies\/(\w+)(?:\.en)?\.md$/.exec(srcRel) || [])[1];
  const root = ROOT_EN.find(([f]) => srcRel === f + '.md' || srcRel === f + '.en.md');
  const twin = opts.md ? opts.twin : slug && EN.includes(slug) ? 'policies/' + slug + (en ? '.html' : '.en.html') : root ? root[1] + (en ? '.html' : '.en.html') : null;
  const links = en
    ? [['index.html', 'Top (Japanese)'], ['founding.en.html', h1of('founding.en.md')]].concat(ROOT_EN.map(([f, h]) => [h + '.en.html', h1of(f + '.en.md')]), EN.map((p) => ['policies/' + p + '.en.html', h1of('policies/' + p + '.en.md')]))
    : [['index.html', 'トップ']].concat(ROOT_EN.map(([, h]) => [h + '.html', SHORT[h]]), POLICIES.map((p) => ['policies/' + p + '.html', h1of('policies/' + p + '.md')]));
  /* 言語の切り替えは、どの頁も頁の上の同じ場所（見出しの欄の右端）に置く。トップの頁の英語は、建国の宣言・基本法・十則の訳である。 */
  const other = twin || (outRel === 'index.html' ? 'founding.en.html' : outRel === 'founding.en.html' ? 'index.html' : null);
  const lang = other ? (en ? `<a class="lang" href="${pre}${other}" hreflang="ja" lang="ja">日本語</a>` : `<a class="lang" href="${pre}${other}" hreflang="en" lang="en">English</a>`) : '';
  const nav = '<nav aria-label="' + (en ? 'Main pages' : '主な頁') + '"><ul>' + NAV.map(([ja, eng, hj, he]) => {
    const href = en ? he : hj;
    return `<li><a href="${pre}${href}"${href === outRel ? ' aria-current="page"' : ''}>${en ? eng : ja}</a></li>`;
  }).join('') + '</ul></nav>';
  const alternate = twin ? `<link rel="alternate" hreflang="${en ? 'ja' : 'en'}" href="${BASE + twin}">\n` : '';
  return `<!doctype html>
<html lang="${en ? 'en' : 'ja'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}">
<link rel="canonical" href="${url}">
${alternate}${en ? '' : `<link rel="alternate" type="application/atom+xml" title="王の正誤表" href="${BASE}errata.xml">\n<link rel="alternate" type="application/atom+xml" title="騎士の名簿" href="${BASE}knights.xml">\n`}<link rel="icon" href="${pre}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${pre}favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" href="${pre}icon-192.png" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="${pre}apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${en ? 'Regnum Nusquamae' : NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}og.png">
<meta name="twitter:card" content="summary">
<style>${STYLE}</style>
</head>
<body>
<a class="skip" href="#main">${en ? 'Skip to content' : '本文へ'}</a>
<header><div class="wrap">
<div class="bar"><img src="${pre}emblem.svg" alt="" width="40" height="48"><a class="home" href="${pre}index.html"><span class="name"${en ? ' lang="ja"' : ''}>${NAME}</span><span class="la" lang="la">Regnum Nusquamae</span></a>${lang}</div>
${nav}
</div></header>
<main id="main">
${outRel === 'index.html' ? '' : `<p class="notice">${esc(en ? NOTICE_EN : NOTICE)}</p>\n`}${anchored(outRel, fill(markdown(md, srcRel, outRel), en)).replace(/<h2>/, (h) => (outRel === 'story.html' || outRel === 'story.en.html' ? storyToc(en) + '\n' + h : h)).replace(/(<\/blockquote>)/, outRel === 'index.html' ? '$1\n<p class="notice">' + esc(DOMAIN_LINE()) + ' <a href="errata.html">王の正誤表</a></p>' : '$1')}${outRel === 'errata.html' || outRel === 'knights.html' || outRel === 'gazette.html' ? `\n<p><a href="${outRel.replace('.html', '')}.xml">新着の配信（Atom）</a></p>` : ''}${outRel === 'gazette.html' ? '\n' + gazetteTable() : outRel === 'gazette.en.html' ? '\n' + gazetteTable(true) : ''}
</main>
<footer><div class="wrap">
<p class="seal"><span class="la" lang="la">Regnum Nusquamae</span> · <span lang="la">Errata servo, me ipsum rego.</span></p>
<ul>${links.map(([h, t]) => `<li><a href="${pre}${h}">${esc(t)}</a></li>`).join('')}<li><a href="${REPO}">GitHub</a></li></ul>
${en ? `<p>Operator: the individual who owns the GitHub account cpsbvbng26-dotcom, and who plays the King. Contact: <a href="${pre}policies/requests.en.html">Requests</a>, <a href="${REPO}/issues/new?template=error.yml">Report a mistake</a>, <a href="${REPO}/blob/main/SECURITY.md">Reporting a security issue</a>. Disclaimer: <a href="${pre}policies/disclaimer.en.html">Disclaimer</a>.</p>
<p>Text and emblem: CC BY 4.0. This page is generated from ${esc(srcRel)} in the repository. The Japanese version governs.</p>
<p>Written with Claude Code (Anthropic). The operator checked it and is responsible for it. Claude is neither a knight nor a king.</p>
<p>${SEPARATE_EN}</p>
<p>${esc(SNS_EN)}</p>` : `<p>運営者は、GitHub のアカウント cpsbvbng26-dotcom の持ち主である個人で、王の役を務めます。連絡は、<a href="${pre}policies/requests.html">削除・訂正・辞退の求め</a>、<a href="${REPO}/issues/new?template=error.yml">誤りの知らせ</a>、<a href="${REPO}/blob/main/SECURITY.md">安全の問題の知らせ方</a>で受けます。免責は、<a href="${pre}policies/disclaimer.html">免責事項</a>にあります。</p>
<p>文と国章は CC BY 4.0 です。この頁は、リポジトリの ${esc(srcRel)} から生成しています。</p>
<p>Claude Code（Anthropic）で書きました。運営者が確かめ、責任を負います。Claude は騎士でも王でもありません。</p>
<p>${SEPARATE}</p>
<p>${esc(SNS)}</p>`}
</div></footer>
</body>
</html>
`;
}

function notFound() {
  const html = page('README.md', 'index.html');
  const main = '<main id="main">\n<p class="notice">' + esc(NOTICE) + '</p>\n<h1>どこにもない頁</h1>\n<p>この頁はありません。ヌスクァマは、どこにもない国です。</p>\n<p><a href="/">トップへ</a></p>\n</main>';
  return html.replace(/<main id="main">[\s\S]*<\/main>/, main).replace(/<title>[^<]*<\/title>/, '<title>どこにもない頁 | ' + NAME + '</title>')
    .replace(/href="\.\//g, 'href="/').replace(/src="\.\//g, 'src="/').replace(/<link rel="canonical"[^>]*>\n/, '').replace('<meta name="description"', '<meta name="robots" content="noindex">\n<meta name="description"');
}

/* llms.txt と llms-full.txt（llms.txt の提案、https://llmstxt.org/）。言語モデルを通して調べる人に、規程を
 * そのままの言葉で渡す。llms.txt は断りと、願い出ることができる人・受付の停止・費用・称号の扱い・求め方の節（規程から一字一句そのまま）と、
 * すべての頁へのリンク。llms-full.txt は、すべての頁の元の Markdown を一字一句そのまま収める。どちらも手で書かない。 */
const h1 = (rel) => (/^# (.*)$/m.exec(fs.readFileSync(path.join(ROOT, rel), 'utf8')) || [])[1];
function section(rel, heading) {
  const md = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const i = md.indexOf('\n## ' + heading + '\n');
  if (i < 0) throw new Error(rel + ' に「' + heading + '」の節がない');
  const rest = md.slice(i + 1);
  const j = rest.indexOf('\n## ', 1);
  return absLinks((j < 0 ? rest : rest.slice(0, j)).trim(), rel);
}
/* 節の中の相対リンクを、サイトの頁の所在に直す。節だけを取り出しても、リンクが切れないように。 */
function absLinks(md, rel) {
  return md.replace(/\]\(([^)]+)\)/g, (m, href) => {
    if (/^(https?:|mailto:|#)/.test(href)) return m;
    const [p, hash] = href.split('#');
    const abs = path.posix.normalize(path.posix.join(path.posix.dirname(rel), p));
    const hit = SOURCES.find(([src]) => src === abs);
    if (!hit) throw new Error(rel + ' のリンク ' + href + ' がサイトの頁に当たらない');
    return '](' + BASE + (hit[1] === 'index.html' ? '' : hit[1]) + (hash ? '#' + hash : '') + ')';
  });
}
function llmsTxt() {
  const link = (d, t) => '- [' + t + '](' + BASE + (d === 'index.html' ? '' : d) + ')\n';
  return '# ' + NAME + '（Regnum Nusquamae）\n\n> ' + NOTICE + '\n\n'
    + 'English: ' + NOTICE_EN + '\n\n'
    + DOMAIN_LINE() + '\n\n'
    + '規程が決まりです。このファイルと規程が食い違うときは、規程に従います。日本語の版が正で、英語の頁は訳です。すべての頁の全文は [llms-full.txt](' + BASE + 'llms-full.txt) にあります。\n\n'
    + section('policies/knighting.md', '願い出ることができる人') + '\n\n'
    + section('policies/knighting.md', '受付の停止') + '\n\n'
    + section('policies/terms.md', '費用') + '\n\n'
    + section('policies/terms.md', '称号の扱い') + '\n\n'
    + section('policies/requests.md', '求め方') + '\n\n'
    + '## 頁\n\n'
    + link('index.html', 'トップ（建国の宣言と基本法）') + ROOT_EN.map(([f, h]) => link(h + '.html', h1(f + '.md'))).join('')
    + '\n## 規程\n\n' + POLICIES.map((x) => link('policies/' + x + '.html', h1('policies/' + x + '.md'))).join('')
    + '\n## English (translations; the Japanese version governs)\n\n' + link('founding.en.html', h1('founding.en.md')) + ROOT_EN.map(([f, h]) => link(h + '.en.html', h1(f + '.en.md'))).join('') + EN.map((x) => link('policies/' + x + '.en.html', h1('policies/' + x + '.en.md'))).join('')
    + '\n## その他\n\n- [サイトの元とすべての履歴](' + REPO + ')\n- [サイトマップ](' + BASE + 'sitemap.xml)\n- [王の正誤表の新着（Atom）](' + BASE + 'errata.xml)\n- [騎士の名簿の新着（Atom）](' + BASE + 'knights.xml)\n- [官報の新着（Atom）](' + BASE + 'gazette.xml)\n- [暦（iCalendar）](' + BASE + 'calendar.ics)\n';
}
function llmsFull() {
  return '# ' + NAME + '：すべての頁の全文\n\n> ' + NOTICE + '\n\n下の各部は、その所在の頁を作る元の Markdown を、一字一句そのまま収めたものです。\n\n'
    + SOURCES.map(([src, dst]) => '---\n\nSource: ' + BASE + (dst === 'index.html' ? '' : dst) + '\n\n' + fs.readFileSync(path.join(ROOT, src), 'utf8').trim() + '\n\n').join('');
}

function build(out = OUT) {
  const later = errataLaterProblems();
  if (later.length) throw new Error('王の正誤表の「のちに改めた」の注：' + later.join(' / '));
  const files = {};
  for (const [src, dst] of SOURCES) files[dst] = page(src, dst);
  /* 適法性の説明は、元の所在の頁を最初の頁とし、残りを policies/legality-<番>.html に作る。 */
  for (const en of [false, true]) {
    const parts = legalityParts(en), src = en ? 'policies/legality.en.md' : 'policies/legality.md';
    for (const p of parts) files[legalityFile(p.n, en)] = page(src, legalityFile(p.n, en), { md: legalityPartMd(p, parts.length, en), en, twin: legalityFile(p.n, !en), desc: p.n > 1 ? legalityLabel(p.heads, en).slice(0, 120) : null });
  }
  files['404.html'] = notFound();
  files['robots.txt'] = 'User-agent: *\nAllow: /\n\nSitemap: ' + BASE + 'sitemap.xml\n';
  files[INDEXNOW_KEY + '.txt'] = INDEXNOW_KEY;
  files['errata.xml'] = atom('errata');
  files['knights.xml'] = atom('knights');
  files['gazette.xml'] = gazetteAtom();
  const entries = errataEntries();
  files['territory.svg'] = territorySvg(entries.length, { entries });
  for (const y of errataYears()) {
    const upTo = entries.filter((e) => e.date.slice(0, 4) <= y);
    files['territory-' + y + '.svg'] = territorySvg(upTo.length, { entries: upTo, title: '版図の地図（創作）：' + y + ' 年の終わりの版図。王の正誤表の誤り ' + upTo.length + ' 件の区画' });
  }
  for (const e of entries) {
    files['errata/' + e.n + '.html'] = page('ERRATA.md', 'errata/' + e.n + '.html', { md: errataEntryMd(e, entries.length), twin: 'errata/' + e.n + '.en.html' });
    files['errata/' + e.n + '.en.html'] = page('ERRATA.en.md', 'errata/' + e.n + '.en.html', { md: errataEntryMd(e, entries.length, true), en: true, twin: 'errata/' + e.n + '.html' });
  }
  const issues = gazetteItems();
  for (const x of issues) {
    files['gazette/' + x.no + '.html'] = page('GAZETTE.md', 'gazette/' + x.no + '.html', { md: gazetteIssueMd(x, issues.length), twin: 'gazette/' + x.no + '.en.html' });
    files['gazette/' + x.no + '.en.html'] = page('GAZETTE.en.md', 'gazette/' + x.no + '.en.html', { md: gazetteIssueMd(x, issues.length, true), en: true, twin: 'gazette/' + x.no + '.html' });
  }
  for (const m of gazetteMonths()) {
    files['monthly/' + m + '.html'] = page('GAZETTE.md', 'monthly/' + m + '.html', { md: gazetteMonthMd(m), twin: 'monthly/' + m + '.en.html' });
    files['monthly/' + m + '.en.html'] = page('GAZETTE.en.md', 'monthly/' + m + '.en.html', { md: gazetteMonthMd(m, true), en: true, twin: 'monthly/' + m + '.html' });
  }
  for (const en of [false, true]) {
    const ch = storyChapters(en), x = en ? '.en' : '';
    for (const c of ch) files['story/' + c.n + x + '.html'] = page(en ? 'STORY.en.md' : 'STORY.md', 'story/' + c.n + x + '.html', { md: storyChapterMd(c, ch.length, en), en, twin: 'story/' + c.n + (en ? '' : '.en') + '.html' });
    files['territory-years' + x + '.html'] = page(en ? 'ERRATA.en.md' : 'ERRATA.md', 'territory-years' + x + '.html', { md: territoryYearsMd(en), en, twin: 'territory-years' + (en ? '' : '.en') + '.html' });
    files['symbols-construction' + x + '.html'] = page(en ? 'SYMBOLS.en.md' : 'SYMBOLS.md', 'symbols-construction' + x + '.html', { md: constructionMd(en), en, twin: 'symbols-construction' + (en ? '' : '.en') + '.html' });
  }
  files['calendar.ics'] = calendarIcs();
  files['llms.txt'] = llmsTxt();
  files['llms-full.txt'] = llmsFull();
  files['sitemap.xml'] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + SOURCES.map(([, d]) => d).concat(Object.keys(files).filter((f) => /\.html$/.test(f) && GENERATED.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })))
      .map((d) => '  <url><loc>' + BASE + (d === 'index.html' ? '' : d) + '</loc></url>').join('\n') + '\n</urlset>\n';
  /* 配信するのは main だけ。無料の枠はアカウント全体で一日 100 回で、2026-11-08 に作業の枝の配信で使い切り、
   * main を配信できなかった。枝が複数の決まりに当たるときは、どれか一つが許せば配信される。 */
  /* llms の二つは日本語を含む文字の文書。読む側が文字コードを取り違えないよう、UTF-8 と示す。 */
  const text = { source: '/(llms|llms-full)\\.txt', headers: [{ key: 'Content-Type', value: 'text/plain; charset=utf-8' }] };
  const ics = { source: '/calendar.ics', headers: [{ key: 'Content-Type', value: 'text/calendar; charset=utf-8' }] };
  files['vercel.json'] = JSON.stringify({ headers: HEADERS.concat([text, ics]), git: { deploymentEnabled: { '**': false, main: true } } }, null, 2) + '\n';
  for (const a of ASSETS) files[a] = fs.readFileSync(path.join(ROOT, 'assets', a));
  fs.rmSync(out, { recursive: true, force: true });
  for (const [rel, content] of Object.entries(files)) {
    const f = path.join(out, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, content);
  }
  /* site/ を作るときだけ、号の台帳に新しい号を書き足す（検査が一時の場所に作るときは書かない）。 */
  if (path.resolve(out) === OUT) fs.writeFileSync(LEDGER, JSON.stringify(ledgerWith(issues), null, 2) + '\n');
  return Object.keys(files).length;
}

module.exports = { LEGALITY_SPLITS, legalityFile, legalityParts, NAME, LABEL, LEDE, NAV, SEPARATE, SEPARATE_EN, page, STYLE, WITHDRAWN, withdrawnOn, population, MILESTONE, LEDGER, readLedger, ledgerWith, REDATED, redatedKey, timelineKey, LATER, LATER_JA, LATER_EN, laterNote, ERRATA_LATER, ERRATA_LATER_JA, ERRATA_LATER_EN, errataLaterNote, errataLaterProblems, GENERATED, gazetteMonths, gazetteMonthMd, storyChapters, flagGroups, emblemGroups, listIn, territoryYears, KINDS, roman, errataEntries, errataYears, calendarIcs, factsTable, censusTable, gazetteIssueMd, errataEntryMd, FOUNDED, SHORT, ROOT_EN, territorySvg, gazetteItems, timelineRows, DRAWN, tableRows, domain, DOMAIN_LINE, atom, GOOGLE_SITE_VERIFICATION, INDEXNOW_KEY, build, llmsTxt, llmsFull, section, SOURCES, POLICIES, EN, ASSETS, NOTICE, NOTICE_EN, HEADERS, STYLE_HASH, BASE, REPO };

if (require.main === module) {
  const out = process.argv[2] ? path.resolve(process.argv[2]) : OUT;
  console.log('生成しました: ' + path.relative(ROOT, out) + '/ (' + build(out) + ' ファイル)');
}
