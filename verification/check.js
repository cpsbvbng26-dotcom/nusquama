#!/usr/bin/env node
/* ヌスクァマの検査。site/ が Markdown から作ったものそのままであること、どの頁も創作だと断っていること、
 * 規程の約束が消えていないこと、頁が外へ何も要求しないこと、安全のヘッダー、叙任の様式の誓い。
 *
 *   node verification/check.js
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const B = require('../build.js');

const ROOT = path.join(__dirname, '..');
const read = (r) => fs.readFileSync(path.join(ROOT, r), 'utf8');
let pass = 0; const fails = [];
/* 非同期の確かめ。[見出し, 理由を返す関数（通れば null）] を積み、終わりの集計の前に動かす。 */
const PENDING = [];
function ok(label, cond, detail) {
  if (cond) { pass++; console.log('  通  ' + label); return; }
  console.log('  落  ' + label + (detail ? ' —— ' + detail : '')); fails.push(label);
}
function walk(dir, rel = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name), rel + e.name + '/') : [rel + e.name]);
}

console.log('\n1. site/ は Markdown から作ったものそのまま');
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nusquama-'));
  B.build(tmp);
  const a = walk(tmp).sort(), b = walk(path.join(ROOT, 'site')).sort();
  const diff = a.filter((f) => !b.includes(f) || !fs.readFileSync(path.join(tmp, f)).equals(fs.readFileSync(path.join(ROOT, 'site', f)))).concat(b.filter((f) => !a.includes(f)));
  ok('site/ が build.js の出力と一致する（手で直していない）', diff.length === 0, diff.join(', '));
}

console.log('\n2. どの頁も創作だと断る');
{
  const readme = read('README.md');
  ok('README の冒頭が、創作であること・無関係であること・効力がないことを断る',
    readme.indexOf('> これは創作であり、遊びです。') > 0 && readme.indexOf('> これは創作であり、遊びです。') < readme.indexOf('## ')
    && readme.includes('いかなる実在の国家・王室・騎士団・叙勲・称号とも関係がなく') && readme.includes('> ここで贈る騎士の呼び名は、勲章・栄典・騎士の位ではなく、法的な効力もありません。') && !readme.includes('ここで授ける称号') && readme.includes('> 悪意はなく、法令を守って運営しています。'));
  for (const [src, dst] of B.SOURCES.concat([['', '404.html']])) {
    const html = read('site/' + dst);
    const has = dst === 'index.html' ? html.includes('これは創作であり、遊びです。') : html.includes('<p class="notice">' + (dst.endsWith('.en.html') ? B.NOTICE_EN : B.NOTICE) + '</p>');
    ok(dst + ' に創作だという断りがある', has);
  }
  ok('KNIGHTS.md の冒頭も断る', read('KNIGHTS.md').includes('> これは創作であり、遊びです。'));
}

console.log('\n3. 規程の約束（消せば落ちる）');
{
  const must = {
    'policies/terms.md': ['国家ではありません。領土・国民・政府・通貨・旅券・国籍を持たず、主権も領有も主張しません。', 'どの国の法令に定められた称号でもなく、法的な効力も、身分も、特典もありません。',
      '官公職・位階勲等・学位・その他法令により定められた称号と誤認されるように使うことは、してはいけません。', 'ヌスクァマは、誰からも料金を取りません。', '称号を売らず、寄付を受けず、広告を出さず、何も販売しません。', 'この規約は日本法に準拠します。',
      '紛争は、示談による解決を優先します。', '相手方から示談の申し出があれば、運営者は誠実に応じます。',
      '叙任の願い出の様式でこの規約に同意した人との間では、訴額に応じて、宇都宮地方裁判所または宇都宮簡易裁判所を、第一審の合意管轄裁判所とします。\nこの合意は専属的なものではありません。\nそれ以外の紛争と、様式で同意していない人との間の紛争は、法令の定める裁判所が管轄します。',
      '運営者がこの規約の及ぶ人に訴えを起こすときは、宇都宮地方裁判所・宇都宮簡易裁判所か、訴える相手の普通裁判籍の所在地を管轄する裁判所にだけ起こします。',
      '相手方が宇都宮地方裁判所または宇都宮簡易裁判所に訴えを起こしたときは、運営者は、どの紛争でも管轄を争いません。', '裁判所の合意は、叙任の願い出の様式で同意した人との間にだけ置きます（「準拠法と紛争」）。'],
    'policies/disclaimer.md': ['国際法上の国家ではなく、国家としての承認を求めず、どの国の領土も主張しません。', '叙任は、現実の栄誉の授与ではありません。', 'アーサー王伝説を題材とする小説・映画・ゲーム・アニメなどの作品と、その権利者', 'Claude は騎士でも王でもなく、ヌスクァマの著者でもありません。',
      '## 研究との関係\n\n' + B.SEPARATE + '\n', 'ヌスクァマの頁と学術の研究の頁は、どちらの向きにもつなぎません。'],
    'policies/privacy.md': ['サイトは、cookie を使わず、アクセス解析も広告も置いていません。', '本名・住所・所属・連絡先は求めません。', '16 歳未満の人は、叙任を願い出ることができません。',
      'ただし、訂正へのリンクの先に本名や所属が書かれている場合は、名簿と issue によって、アカウント名とその人が結び付いて公開されます。',
      '米国には、日本の個人情報保護法に当たる、個人情報を包括して扱う連邦の法律はありません。',
      '保有個人データの開示と利用停止にも応じます。',
      'issue は、削除の求めがあれば、運営者が issue を削除するか、本文を空にしたうえで編集の履歴からも前の版を消します。'],
    'policies/knighting.md': ['叙任は無償です。', '騎士は、いつでも名簿からの辞退を求めることができます。理由は要りません。', '運営者は、訂正の中身が正しいかどうかを判断しません。'],
    'policies/requests.md': ['名簿からの辞退は、理由を問わず応じます。', '費用はかかりません。'],
    'policies/names.md': ['特定の作品・団体・人物の名を借りたものではありません。', '実在の国家・王室・騎士団・勲章・大学・企業の紋章や記章を写したものではありません。'],
    'policies/legality.md': ['この頁は、運営者の理解を書いたもので、法的な助言でも保証でもありません。', '弁護士の確認は受けていません。',
      '運営者の整理では、上のどの法令についても、要件に当たる事実がありません。',
      '要旨は、2026-11-08 に e-Gov 法令 API から取り寄せた現行の条文と突き合わせました。突き合わせた条は、各節の見出しに挙げています。',
      '読むだけの人とは書面の合意がなく、ほかの紛争とあわせて、法令の定める裁判所が管轄する。', 'ただし、これは法的な保証ではありません。前提となる事実が変われば、結論も変わります。'],
  };
  must['policies/terms.md'].push('通貨・点数・引換券・電子的な価値・旅券・身分証・証明書のどれも発行しません。', 'ヌスクァマは、勲章・記章・制服・証書などの物を作らず、配りません。');
  for (const f of ['policies/terms.md', 'policies/legality.md']) must[f].push('ヌスクァマに悪意はありません。人をだますことも、誰かを害することも、目的にしていません。', '運営者は、日本の法令と、使っているサービスの規約を守って運営します。', '適法かどうか迷う事柄は、行わないほうを選びます。');
  must['policies/disclaimer.md'].push('ヌスクァマに悪意はありません。人をだますことも、誰かを害することも、目的にしていません。');
  must['policies/disclaimer.md'].push('この頁は、[利用規約](./terms.md)の一部です。',
    '日本の消費者契約法が適用される場合は、前の文を適用しません。そのときは、軽過失による損害を含め、同法と民法の定めるとおり責任を負います。',
    '法令が免除や制限を認めない責任を、免除したり制限したりするものではありません。');
  must['policies/terms.md'].push('これは、消費者や日本国外の人が、法令によって別の裁判所で訴える権利を奪うものではありません。',
    'この規約のどの定めも、法令が制限を認めない権利を制限しません。',
    '読む人や騎士に不利になる変更は、変える内容と効力の生じる日を、効力の生じる前にこの頁で示します。');
  must['policies/legality.md'].push('- 16 歳未満の人と、住んでいる国の法令が私人の授ける騎士の称号を禁じている人の願い出は受けない。',
    '- お金や品物を受け取らない。何も売らず、寄付を受けず、広告を出さない。', '- 通貨・旅券・身分証・証明書を発行しない。');
  must['policies/knighting.md'].push('16 歳未満の人は願い出ることができません。', '- 様式の誓いのすべてに印があること。',
    '住んでいる国の法令が、私人の授ける騎士の称号を受けることや使うことを禁じている人も、願い出ることができません。');
  must['policies/knighting.md'].push('叙任では、任命書・証書・記章などの書面や物を発行しません。名簿にアカウント名を載せるだけです。');
  /* 2026-11-22 から、願い出は日本に住む人に限る。国籍は、イタリアの国籍を持つ人を除いて問わない。利用規約で効力の前に示し、2026-11-22 に効力を生じた。 */
  must['policies/knighting.md'].push('2026-11-22 から、願い出ることができるのは、日本に住んでいて、願い出のときに日本にいる人に限ります。イタリアの国籍を持つ人と、「外国の称号を縛る国」の国籍を持つ人を除き、国籍は問いません。', '2026-11-22 から、日本の外に住む人は、国籍を問わず願い出ることができません。日本の外の法令を、国ごとに確かめきれないためです。',
    '2026-11-22 から、日本に住んでいても、旅行・出張・留学などで日本の外にいるあいだは、願い出ることができません。外国の法令には、そこに住む人だけでなく、そこにいる人に及ぶものがあるためです。', '旅行などで日本に短く滞在しているだけの人は、日本に住んでいる人に当たりません。');
  must['policies/terms.md'].push('2026-11-22 から、叙任を願い出ることができるのは、日本に住んでいて、願い出のときに日本にいる人に限ります。イタリアの国籍を持つ人と、外国の称号を縛る国の国籍を持つ人を除き、国籍は問いません');
  must['policies/legality.md'].push('- 2026-11-22 から、願い出は日本に住み、願い出のときに日本にいる人に限る。', '旅行・出張・留学などで日本の外にいるあいだの願い出も受けない');
  /* 2026-11-22 から、イタリアの国籍を持つ人（重国籍を含む）の願い出を受けない。理由は、常識に照らして場違いであることが先で、イタリアの 1951 年法律第 178 号第 8 条が次。
   * 限っても、及ぶおそれは減るだけで、なくならない。2026-11-12 に利用者が決めた。 */
  must['policies/knighting.md'].push('2026-11-22 から、イタリアの国籍を持つ人は、日本に住んでいても、ほかの国籍と重ねて持っていても、願い出ることができません。理由は二つです。',
    '一つめに、イタリアの国民が日本のミクロネーションの騎士になることは、常識に照らして、そもそも場違いです。', '二つめに、イタリアの 1951 年法律第 178 号第 8 条は、称号を使う者も罰し、使う者の罰は授けたのが国外であっても及ぶとしています。',
    '同条の授けた者の罰が運営者に及ぶかは、取り寄せた条文からは決まりません。運営者は、そのために受付を止めています（「受付の停止」、[適法性の説明](./legality.md)「日本の外の法令」）。');
  must['policies/terms.md'].push('2026-11-22 から、イタリアの国籍を持つ人は、日本に住んでいても、ほかの国籍と重ねて持っていても、叙任を願い出ることができません');
  must['policies/legality.md'].push('- 2026-11-22 から、イタリアの国籍を持つ人（重国籍を含む）の願い出も受けない。理由は、イタリアの国民が日本のミクロネーションの騎士になるのは常識に照らして場違いであることと、上の条が使う者も罰することである。同条の終わりの段落が国外として挙げるのは授けた場所で、使う場所は書いていない。イタリアの外で使う国民に使う者の罰が及ぶかは、取り寄せた条文からは決まらない。除くのは運営者の決めで、同条の及ぶ範囲を述べるものではない。',
    '- これらの限定のもとでも、日本の外の法令が叙任にどう及ぶかは、取り寄せた条文からは決まらない。運営者は、受付を止めている（叙任の規程「受付の停止」）。');
  /* 良識の前提。2026-11-22 から、称号を遊びとして扱う人を前提とし、既にある禁止を守ることを指す。当たらなければ叙任せず、既にある取り消しの定めで取り消す。 */
  must['policies/knighting.md'].push('2026-11-22 から、叙任は、願い出る人が、称号を遊びとして扱う良識ある人であることを前提とします。',
    'この前提は、称号を創作の中でだけ使い、次の決まりを守ることを指します。', '- 称号を、人をだますために使わない。',
    '願い出た人が書いたことや訂正のリンク先から、この前提に当たらないことがはっきり分かったときは、叙任しません（「断ること」）。',
    '叙任した後に分かったときは、「辞退と取り消し」の定めにより、叙任を取り消します。', '取り消すときは、願い出の issue に、当たらなかった決まりだけを短く書き、人を評しません。',
    '- 2026-11-22 から、「良識の前提」に当たらないことが、願い出た人が書いたことや訂正のリンク先からはっきり読めるもの。');
  must['policies/terms.md'].push('2026-11-22 から、叙任は、願い出る人が称号を遊びとして扱う良識ある人であることを前提とし、様式でこの前提に印のない願い出は受けません');
  must['policies/legality.md'].push('[叙任の規程](./knighting.md)「良識の前提」。', '良識の前提（叙任の規程）も同じである。');
  /* 気づくことができた事柄を見落とさない。リンク先にはっきり書かれた住む国や年齢は、尋ねてから決める。 */
  must['policies/knighting.md'].push('- 訂正のリンク先に、願い出た人が日本の外に住んでいることや、願い出のときに日本の外にいること、イタリアや「外国の称号を縛る国」の国籍を持つこと、16 歳未満であることが、はっきり書かれていないこと。', 'ただし、訂正のリンク先にはっきり書かれていることは、見落としません。',
    '- 願い出の条件（年齢・住んでいる国・願い出のときにいる国・国籍）に当たらないことが、訂正のリンク先からはっきり読めるもの。');
  must['policies/legality.md'].push('- 本人の申告は確かめないが、願い出の条件に当たらないことが訂正のリンク先にはっきり書かれていれば、本人に尋ね、条件に当たると確かめられなければ叙任しない。');
  /* 事実でない印。してはいけないことに挙げ、知った時点で名簿から外し、信頼して受けたこと・公開に残ること・違約金を求めないことを書く。 */
  must['policies/terms.md'].push('- 願い出の様式で、事実でないことに印を付けること。', '印が事実でないと分かったときは、運営者は、知った時点で名簿から名を外します。',
    '運営者は、印を信頼して受け、確かめません。', '願い出た人に、違約金や、法令が定める以上の損害の賠償を求めることはありません。',
    '2026-11-22 から、事実でない印を付けた GitHub アカウントからのその後の願い出を断ることがあります');
  // 確かめないことを確かめていると読ませない。国籍・年齢・住む国は本人の申告で、身分証は取らない。
  /* 2026-11-26 に、国籍は受付に戻ったあとの書類の確かめでだけ見ると改めた（検査 100）。確かめていると読ませない範囲は、文で固めたまま。 */
  must['policies/knighting.md'].push('運営者は、住んでいる国・年齢・本名を確かめません。顔の写真の付いた身分証も求めません。', '国籍は、受付に戻ったあとに、「日本の国籍の書類による確かめ」の形でだけ確かめます。',
    'ヌスクァマは国籍を与えません。騎士は国民ではありません。', '年齢・住んでいる国・願い出のときにいる国・イタリアと「外国の称号を縛る国」の国籍を持たないことは、様式の誓いへの印による本人の申告で受けます。');
  must['policies/legality.md'].push('- 年齢・住んでいる国・本名を確かめる書類を取らない。年齢・住んでいる国・願い出のときにいる国・国籍は、様式の誓いによる本人の申告で受ける。国籍は、受付に戻ったあと、日本の国籍の書類による確かめの形でだけ書類を見て、書類も画像も残さない。');
  // 国際法上の国家ではないこと。国籍を与えないので、誰の国籍も変えないこと。
  must['policies/terms.md'].push('国際法上の国家ではなく、国家としての承認を求めず、どの国とも外交の関係を結びません。');
  must['policies/legality.md'].push('- **当てはまらない理由**：取る「外国の国籍」がないので、叙任によって誰の国籍も変わらない。どの国の国籍法についても同じである。');
  // 16 歳未満と分かったら、求めを待たずに消す。CC BY 4.0 は著作権の外に及ばない。
  must['policies/knighting.md'].push('16 歳未満の人の願い出だったときは、求めがなくても、その issue も削除します。');
  must['policies/privacy.md'].push('16 歳未満の人の願い出だと分かったときは、求めがなくても、名簿から名を外し、その issue を削除します。');
  must['policies/names.md'].push('CC BY 4.0 が許すのは、著作権の及ぶ範囲のことだけです。商標などのほかの権利や、ほかの法令による制限には及びません。');
  must['policies/legality.md'].push('- **他人が書いたもの**：issue には、願い出た人や求めた人が文を書く。他人の名誉や個人情報を害する記載が書かれたときは、判断の前にただちに外す。');
  must['policies/disclaimer.md'].push('法令ごとの整理は[適法性の説明](./legality.md)にあります。弁護士の確認は受けていません。');
  /* 読むことを同意とみなさない。同意は願い出の様式で得る（民法第548条の2）。 */
  must['policies/terms.md'] = (must['policies/terms.md'] || []).concat(['サイトやリポジトリを読むことを、何かへの同意とはみなしません。']);
  /* 運営者の GitHub アカウントの二段階認証。運営者が 2026-11-08 に確かめた。 */
  must['policies/privacy.md'] = (must['policies/privacy.md'] || []).concat(['名簿とサイトを変えられるのは、リポジトリの持ち主である運営者の GitHub アカウントだけです。\nそのアカウントは、二段階認証を使っています。']);
  /* README「ほかの場所」に挙げていない投稿や発言は、この国の中に入らない。運営者のほかの活動とも関係がない。 */
  must['policies/disclaimer.md'].push('そこに挙げていない投稿や発言は、運営者が書いたものでも、この国の中に入りません。', 'ヌスクァマの規程はそこに及ばず、そこでの言葉はヌスクァマの約束ではありません。', 'その活動の中で、ヌスクァマの称号を使うことはありません。ヌスクァマも、その活動を推薦しません。');
  // 同じ名を使う者と紛れさせない。名は一般の語に由来し、誰かの名を借りていない。
  must['policies/disclaimer.md'].push('- 「ヌスクァマ」「Nusquama」「ネモ」「Nemo」など、同じ名や似た名を使う音楽グループ・作品・団体・人・商品');
  /* 独自のドメインを取る予定はない。ほかのドメインで名乗るサイトとは関係がない。 */
  must['policies/disclaimer.md'].push('ヌスクァマは、独自のドメインを取る予定がありません。サイトは https://nusquama.vercel.app/ だけです。', 'ほかのドメインにある、ヌスクァマや Nusquama を名乗るサイトは、この国の中に入らず、運営者とも関係がありません。');
  for (const [f, list] of Object.entries(must)) {
    const t = read(f);
    const miss = list.filter((x) => !t.includes(x));
    ok(f + ' の約束がそろっている（' + list.length + ' 文）', miss.length === 0, miss.join(' / '));
    ok(f + ' に最終更新の日がある', /^最終更新：\d{4}-\d{2}-\d{2}。$/m.test(t));
  }
  const readme = read('README.md');
  ok('README が、独自のドメインを取る予定がないと書く', readme.includes('独自のドメインを取る予定はありません。ヌスクァマのサイトは、この所在だけです。'));
  ok('README が規程のすべてへつなぐ', B.POLICIES.every((p) => readme.includes('(policies/' + p + '.md)')));
  ok('基本法の第一条・第六条・第八条が残り、改正で削らないと書いてある',
    readme.includes('**第一条（創作であること）**') && readme.includes('**第六条（叙任）**') && readme.includes('**第八条（称号を使う場所）**') && readme.includes('ただし、第一条・第六条・第八条は削らない。'));
}

console.log('\n4. 頁は外へ何も要求しない');
for (const f of walk(path.join(ROOT, 'site')).filter((x) => x.endsWith('.html'))) {
  const html = read('site/' + f);
  const csp = (/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html) || [])[1] || '';
  const loads = [...html.matchAll(/<(?:img|script|link|iframe|source)\b[^>]*(?:src|href)="(https?:)?\/\/[^"]*"/g)].map((m) => m[0])
    .filter((t) => !/<link rel="(?:canonical|alternate)"/.test(t) && !/<a /.test(t));
  ok(f + '：CSP が default-src none で、unsafe-inline を使わず、外から何も読み込まない',
    csp.startsWith("default-src 'none'") && !csp.includes('unsafe-inline') && !/<script/.test(html) && loads.length === 0, loads.join(' '));
}

console.log('\n5. 安全のヘッダー');
{
  const cfg = JSON.parse(read('site/vercel.json'));
  const h = Object.fromEntries((cfg.headers[0] || { headers: [] }).headers.map((x) => [x.key, x.value]));
  ok('vercel.json はヘッダーと、main だけを配信する決まりを持つ', Object.keys(cfg).join() === 'headers,git' && cfg.headers[0].source === '/(.*)'
    && JSON.stringify(cfg.git) === JSON.stringify({ deploymentEnabled: { '**': false, main: true } }));
  ok('枠を二通りで断り、型の推測・参照元・機能・窓・HTTPS を押さえる',
    h['Content-Security-Policy'] === "frame-ancestors 'none'" && h['X-Frame-Options'] === 'DENY' && h['X-Content-Type-Options'] === 'nosniff'
    && h['Referrer-Policy'] === 'no-referrer' && /camera=\(\)/.test(h['Permissions-Policy'] || '') && h['Cross-Origin-Opener-Policy'] === 'same-origin' && /^max-age=\d{8,}/.test(h['Strict-Transport-Security'] || ''));
}

console.log('\n6. 叙任の様式の誓い');
{
  const y = read('tools/knighting-form.yml');
  const oaths = ['訂正したのは、自分自身の誤りです。', '称号に法的な効力も現実の栄誉もないことを分かっています。', '履歴書・論文・名刺・公的な書類には書きません（基本法第八条）。',
    '叙任のために、誰にも何も支払いません（基本法第六条）。', '16 歳以上です。', '住んでいる国の法令は、私人の授ける騎士の称号を受けることや使うことを禁じていません。', '利用規約・免責事項・個人情報の取り扱い・叙任の規程を読み、願い出の日の版に同意します'];
  const miss = oaths.filter((x) => !y.includes(x));
  ok('様式が、日本に住んでいて、いま日本にいることの印を求め、印のない願い出を受けないことと、イタリアの国籍を持つ人を除いて国籍を問わないことを書く', y.includes('- label: 日本に住んでいて、いま日本にいます（旅行・出張・留学などで日本の外にいるあいだは願い出られません。この印のない願い出は受けません。イタリアと、叙任の規程「外国の称号を縛る国」の国籍を持つ人を除き、国籍は問いません。2026-12-15 から、日本の国籍を持つ人に限ります）。'));
  ok('誓いがそろい、どれも必須である', miss.length === 0 && (y.match(/required: true/g) || []).length >= oaths.length + 2, miss.join(' / '));
  ok('本名・住所・所属・連絡先を書かないよう求め、リンクの先から身元が分かることを知らせる', y.includes('本名・住所・所属・連絡先は書かないでください。') && y.includes('訂正へのリンクの先に本名や所属が書かれていると、このアカウントとその人が結び付いて公開されます。'));
}

console.log('\n7. アイコン');
{
  const sizes = { 'apple-touch-icon.png': 180, 'icon-192.png': 192, 'icon-512.png': 512 };
  for (const [f, s] of Object.entries(sizes)) {
    const b = fs.readFileSync(path.join(ROOT, 'assets', f));
    ok(f + ' が ' + s + ' px の正方形の PNG', b.readUInt32BE(16) === s && b.readUInt32BE(20) === s);
  }
  const ico = fs.readFileSync(path.join(ROOT, 'assets', 'favicon.ico'));
  ok('favicon.ico が 16・32・48 px を収める', ico.readUInt16LE(4) === 3 && [0, 1, 2].map((i) => ico.readUInt8(6 + 16 * i)).join() === '16,32,48');
  const F = require('../tools/favicon.js');
  const fav = read('assets/favicon.svg');
  ok('favicon.svg は正方形で、国章から tools/favicon.js が作ったものそのまま（Google の検索結果は正方形を求める）',
    fav.includes('viewBox="0 0 ' + F.SIDE + ' ' + F.SIDE + '"') && fav === F.square(read('assets/emblem.svg')));
  ok('どの頁も 48 の倍数の正方形の PNG（192 px）を指し、サイト名を og:site_name で出す',
    B.SOURCES.every(([s, d]) => read('site/' + d).includes('icon-192.png" sizes="192x192" type="image/png">')
      && read('site/' + d).includes('<meta property="og:site_name" content="' + (s.endsWith('.en.md') ? 'Regnum Nusquamae' : '無何有騎士王国ヌスクァマ') + '">')));
  ok('どの頁もアイコンを指す', B.SOURCES.every(([, d]) => /rel="icon" href="[^"]*favicon\.svg"/.test(read('site/' + d)) && /rel="apple-touch-icon"/.test(read('site/' + d))));
  /* 国の名は「無何有騎士王国ヌスクァマ」一つにそろえる。国章の画像の題も、その名で呼ぶ（2026-11-12 にそろえた）。 */
  const EMBLEM_TITLE = '<title id="t">' + B.NAME + 'の国章（創作）</title>';
  const texts = walk(ROOT).filter((f) => !f.startsWith('.git/') && /\.(md|svg|js|json|yml|html|txt|xml)$/.test(f) && f !== 'verification/check.js');
  const reversed = texts.filter((f) => read(f).includes('ヌスクァマ' + '騎士王国'));
  ok('国章とファビコンの題は国の名（' + B.NAME + '）で国章を呼び、名を前後に入れ替えた形はどのファイルにもない',
    B.NAME === '無何有騎士王国ヌスクァマ' && ['assets/emblem.svg', 'assets/favicon.svg', 'site/emblem.svg', 'site/favicon.svg'].every((f) => read(f).split('<title').length === 2 && read(f).includes(EMBLEM_TITLE))
    && read('tools/favicon.js').includes(EMBLEM_TITLE) && reversed.length === 0, reversed.join(', '));
}

console.log('\n8. Search Console の所有者の確認');
ok('トップの頁に google-site-verification の meta がある（受け取った値のまま）',
  read('site/index.html').includes('<meta name="google-site-verification" content="UEPpX5mfnLlhOBTBTETu-PmRO_Y4L2SmjEiaq_U1Zf8">') && B.GOOGLE_SITE_VERIFICATION === 'UEPpX5mfnLlhOBTBTETu-PmRO_Y4L2SmjEiaq_U1Zf8');

console.log('\n9. 適法性の説明が指す先は実在し、前提の事実は崩れていない');
{
  const t = read('policies/legality.md');
  const readme = read('README.md');
  const refs = [...t.matchAll(/\]\(\.\/(\w+)\.md\)(?:「([^」]+)」)?/g)];
  const bad = refs.filter(([, f, sec]) => !fs.existsSync(path.join(ROOT, 'policies', f + '.md')) || (sec && !read('policies/' + f + '.md').includes('\n## ' + sec + '\n')))
    .map(([m]) => m);
  ok('規程への参照（' + refs.length + ' 件）が、実在する頁と節を指す', refs.length > 0 && bad.length === 0, bad.join(' / '));
  const lawArts = [...t.matchAll(/王国基本法((?:第[一二三四五六七八九十]+条・?)+)/g)].flatMap((m) => [...m[1].matchAll(/第([一二三四五六七八九十]+)条/g)].map((x) => x[1]));
  ok('引いた基本法の条（' + new Set(lawArts).size + ' 条）が README にある', lawArts.length > 0 && lawArts.every((a) => readme.includes('**第' + a + '条（')), lawArts.join(','));
  ok('引いた十則の五が README にある', !t.includes('十則の五') || readme.includes('五　金を取るな。'));
  const pay = /paypal|stripe\.com|patreon|ko-fi|buymeacoffee|fanbox|gumroad|opencollective|github\.com\/sponsors|booth\.pm/i;
  const files = ['README.md', 'KNIGHTS.md', ...B.POLICIES.map((p) => 'policies/' + p + '.md'), 'tools/knighting-form.yml',
    ...walk(path.join(ROOT, 'site')).filter((x) => x.endsWith('.html')).map((x) => 'site/' + x)];
  const hit = files.filter((f) => pay.test(read(f)));
  ok('お金を受け取る導線がどこにもない（' + files.length + ' ファイル）', hit.length === 0 && !fs.existsSync(path.join(ROOT, '.github', 'FUNDING.yml')), hit.join(', '));
  ok('利用規約と免責事項が適法性の説明へつなぐ', read('policies/terms.md').includes('[適法性の説明](./legality.md)') && read('policies/disclaimer.md').includes('[適法性の説明](./legality.md)'));
}

console.log('\n10. 王の正誤表');
{
  const t = read('ERRATA.md');
  const readme = read('README.md');
  const rows = t.split('\n').filter((l) => /^\| \d+ \|/.test(l)).map((l) => l.split(' | ').map((c) => c.replace(/^\| |\s\|$/g, '')));
  ok('冒頭で創作だと断る', t.includes('> これは創作であり、遊びです。'));
  ok('番が 1 から欠けずに続き（' + rows.length + ' 件）、どれにも記した日がある',
    rows.length > 0 && rows.every((r, i) => r[0] === String(i + 1) && /^\d{4}-\d{2}-\d{2}$/.test(r[1])));
  const frozen = rows.filter((r) => r[2].startsWith('建国の宣言'));
  const gone = frozen.filter((r) => !readme.includes(r[3]));
  ok('建国の宣言の誤り（' + frozen.length + ' 件）は、宣言の中にそのまま残っている（凍った文を書き換えていない）', gone.length === 0, gone.map((r) => r[0]).join(','));
  ok('README と名称と権利が正誤表へつなぐ', readme.includes('[王の正誤表](ERRATA.md)') && read('policies/names.md').includes('[王の正誤表](../ERRATA.md)'));
}

console.log('\n11. 配色（WCAG の比）');
{
  const css = (/<style>([\s\S]*?)<\/style>/.exec(read('site/index.html')) || [])[1] || '';
  const tok = (s) => Object.fromEntries([...(s || '').matchAll(/--(\w+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  const light = tok((/^:root \{([^}]*)\}/m.exec(css) || [])[1]);
  const dark = tok((/prefers-color-scheme: dark\) \{ :root \{([^}]*)\}/.exec(css) || [])[1]);
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  /* 頁の上と下の欄は紺の帯（band）、トップの入口と断りの枠は札の地（card）。国名のラテン語は金（gold）の文字で書く。
   * 2026-11-23 に奥行きを足した。浮いた面（raised）、地の左上の明かり（glow）、帯の上の端（bandtop）の上にも文字が載るので、組に足す。 */
  const TEXT = [['fg', 'bg'], ['muted', 'bg'], ['accent', 'bg'], ['gold', 'bg'], ['fg', 'notice'], ['accent', 'notice'], ['muted', 'notice'],
    ['fg', 'card'], ['muted', 'card'], ['accent', 'card'], ['onband', 'band'], ['bandgold', 'band'], ['bandmuted', 'band'],
    ['gold', 'card'], ['fg', 'raised'], ['muted', 'raised'], ['accent', 'raised'], ['gold', 'raised'], ['fg', 'glow'], ['muted', 'glow'], ['accent', 'glow'], ['gold', 'glow'], ['onband', 'bandtop'], ['bandgold', 'bandtop']];
  const RING = [['gold', 'bg'], ['gold', 'notice'], ['gold', 'card'], ['bandgold', 'band'], ['gold', 'raised'], ['gold', 'glow'], ['bandgold', 'bandtop']];
  for (const [name, t] of [['明るい配色', light], ['暗い配色', dark]]) {
    const low = TEXT.filter(([f, b]) => !(t[f] && t[b] && ratio(t[f], t[b]) >= 4.5)).map(([f, b]) => f + '/' + b);
    ok(name + '：文字と背景の組（' + TEXT.length + ' 組）がどれも 4.5:1 以上', Object.keys(t).length > 0 && low.length === 0, low.join(', '));
    const lowRing = RING.filter(([f, b]) => !(t[f] && t[b] && ratio(t[f], t[b]) >= 3)).map(([f, b]) => f + '/' + b);
    ok(name + '：フォーカスの枠と背景の組（' + RING.length + ' 組）がどれも 3:1 以上', lowRing.length === 0, lowRing.join(', '));
  }
  const literal = css.replace(/^:root \{[^}]*\}/m, '').replace(/prefers-color-scheme: dark\) \{ :root \{[^}]*\}/, '').match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  ok('色はすべて二つの配色の変数から取る（地の色を書き込んでいない）', literal.length === 0, literal.join(' '));
}

console.log('\n12. 受付と安全の知らせ');
{
  const cfg = read('.github/ISSUE_TEMPLATE/config.yml');
  const req = read('.github/ISSUE_TEMPLATE/request.yml');
  const labels = read('.github/workflows/labels.yml');
  ok('GitHub の画面の選び場に白紙の issue を置かない（ほかの道で開かれた issue の扱いは検査 79）', /^blank_issues_enabled: false$/m.test(cfg));
  /* 受付を止めているあいだ、叙任の願い出の様式の定義は tools/knighting-form.yml にある（検査 78）。そのラベルも、ラベルの workflow がそろえる。 */
  const used = fs.readdirSync(path.join(ROOT, '.github', 'ISSUE_TEMPLATE')).filter((f) => f !== 'config.yml').map((f) => '.github/ISSUE_TEMPLATE/' + f).concat(['tools/knighting-form.yml']).flatMap((f) => JSON.parse((/^labels: (\[.*\])$/m.exec(read(f)) || [, '[]'])[1]));
  ok('様式が使うラベル（' + used.length + ' 個）を、ラベルの workflow がそろえる', used.length > 0 && used.every((l) => labels.includes('gh label create "' + l + '"')), used.join(','));
  const rq = read('policies/requests.md');
  const kinds = ((/## 求めることができるもの\n\n([\s\S]*?)\n\n/.exec(rq) || [])[1] || '').split('\n').filter((l) => l.startsWith('- '));
  const opts = [...req.matchAll(/^        - (.+)$/gm)].map((m) => m[1]);
  ok('求めの様式の種類が、規程の「求めることができるもの」（' + kinds.length + ' 件）と非公開の連絡を覆う', kinds.length === 7 && opts.length === kinds.length + 1 && opts.includes('非公開の連絡を求める'), opts.join(' / '));
  const sec = read('SECURITY.md');
  ok('SECURITY.md が冒頭で創作だと断り、GitHub の非公開の報告が有効でないことと、プロフィールの連絡先へだけ非公開で答える手順へ案内する', sec.includes('> これは創作であり、遊びです。') && sec.includes('template=request.yml') && sec.includes('「非公開の連絡を求める」')
    && sec.includes('GitHub の非公開の脆弱性の報告（private vulnerability reporting）は、このリポジトリで有効になっていません') && sec.includes('自分の GitHub のプロフィールに連絡先を公開しているときだけ'));
  const days = (s) => (/(\d+) 日以内に答える/.exec(s) || [])[1];
  ok('答えるまでの日数が、SECURITY.md と規程で同じ（' + days(rq) + ' 日）', days(rq) && days(sec) === days(rq));
  ok('求めの規程が様式と SECURITY.md へつなぐ', rq.includes('template=request.yml') && rq.includes('[安全の問題の知らせ方](../SECURITY.md)'));
}

console.log('\n13. リンク切れ（リポジトリの中を指すもの）');
{
  const docs = [...fs.readdirSync(ROOT).filter((f) => f.endsWith('.md') && f !== 'CLAUDE.md'), ...fs.readdirSync(path.join(ROOT, 'policies')).filter((f) => f.endsWith('.md')).map((f) => 'policies/' + f)];
  const ymls = fs.readdirSync(path.join(ROOT, '.github', 'ISSUE_TEMPLATE')).map((f) => '.github/ISSUE_TEMPLATE/' + f).concat(['tools/knighting-form.yml']);
  const heads = (f) => read(f).split('\n').filter((l) => /^#{2,3} /.test(l)).map((l) => l.replace(/^#+ /, ''));
  const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
  const bad = [];
  let n = 0;
  const absolute = (u, from) => {
    let m;
    if ((m = /^https:\/\/github\.com\/cpsbvbng26-dotcom\/nusquama\/blob\/main\/([^?#)\s]+)/.exec(u))) { n++; if (!exists(decodeURIComponent(m[1]))) bad.push(from + ' → ' + u); }
    else if ((m = /^https:\/\/github\.com\/cpsbvbng26-dotcom\/nusquama\/issues\/new\?template=([\w.-]+)/.exec(u))) { n++; if (!exists('.github/ISSUE_TEMPLATE/' + m[1])) bad.push(from + ' → ' + u); }
    else if ((m = /^https:\/\/nusquama\.vercel\.app\/([^?#)\s]*)/.exec(u))) { n++; if (!exists('site/' + (m[1] || 'index.html'))) bad.push(from + ' → ' + u); }
  };
  for (const f of docs) {
    const t = read(f);
    for (const m of t.matchAll(/\]\(([^)\s]+)\)(?:の?「([^」]+)」)?/g)) {
      const [, href, sec] = m;
      if (/^https?:/.test(href)) { absolute(href, f); continue; }
      if (/^(mailto:|#)/.test(href)) continue;
      n++;
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(f), href.split('#')[0]));
      /* build.js が描くもの（版図の地図・暦）は、site/ にあることを見る。 */
      if (!exists(target) && !(/^(territory(-\d{4})?\.svg|calendar\.ics)$/.test(target) && exists('site/' + target))) { bad.push(f + ' → ' + href); continue; }
      if (sec && target.endsWith('.md') && !heads(target).includes(sec)) bad.push(f + ' → ' + href + '「' + sec + '」');
    }
    for (const m of t.matchAll(/<(https:\/\/[^>\s]+)>/g)) absolute(m[1], f);
  }
  for (const f of ymls) for (const m of read(f).matchAll(/https:\/\/[^\s"')]+/g)) absolute(m[0], f);
  ok('リポジトリの中とサイトを指すリンクと節（' + n + ' 件）が、どれも実在する', n > 0 && bad.length === 0, bad.join(' / '));
}

console.log('\n14. GitHub Actions の版');
{
  const wf = fs.readdirSync(path.join(ROOT, '.github', 'workflows')).map((f) => read('.github/workflows/' + f)).join('\n');
  /* 版は、コミットの値で固めた行の後ろの注釈（# v7.0.1 など）から読む。 */
  const uses = [...wf.matchAll(/uses: (\S+)(.*)$/gm)];
  const loose = uses.filter((m) => !/^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/.test(m[1]) || !/^ # v\d+(?:\.\d+){0,2}$/.test(m[2])).map((m) => m[1] + m[2]);
  ok('外のアクション（' + uses.length + ' 行）は、どれもコミットの値（40 桁）で固め、版を注釈に書く', uses.length > 0 && loose.length === 0, loose.join(', '));
  const old = uses.filter((m) => /^actions\/(?:checkout|setup-node)@/.test(m[1]) && Number((/# v(\d+)/.exec(m[2]) || [])[1] || 0) < 5).map((m) => m[1] + m[2]);
  ok('checkout と setup-node は Node.js 24 で動く v5 以上', old.length === 0, old.join(', '));
  const pins = new Map();
  for (const m of uses) { const k = m[1].split('@')[0]; pins.set(k, (pins.get(k) || new Set()).add(m[1] + m[2])); }
  ok('同じアクションは、どのワークフローでも同じコミットの値を使う', [...pins.values()].every((v) => v.size === 1), [...pins].filter(([, v]) => v.size > 1).map(([k]) => k).join(', '));
  ok('Dependabot が GitHub Actions の版を見る', /package-ecosystem: github-actions/.test(read('.github/dependabot.yml')));
}

console.log('\n15. 規程の英語版（日本語の版を正とする訳）');
{
  const date = (s, re) => (re.exec(s) || [])[1];
  const count = (s, re) => (s.match(re) || []).length;
  for (const p of B.EN) {
    const ja = read('policies/' + p + '.md'), en = read('policies/' + p + '.en.md');
    const html = read('site/policies/' + p + '.en.html'), jaHtml = read('site/policies/' + p + '.html');
    ok(p + '.en.md：日本語の版を正とすると断り、その版へつなぐ', en.includes('This is an English translation. The [Japanese version](./' + p + '.md) governs; if the two differ, the Japanese version applies.'));
    const dj = date(ja, /^最終更新：(\d{4}-\d{2}-\d{2})。$/m), de = date(en, /^Last updated: (\d{4}-\d{2}-\d{2})\.$/m);
    ok(p + '.en.md：最終更新の日が日本語の版と同じ（' + dj + '）', dj && dj === de, de);
    ok(p + '.en.md：節の数が日本語の版と同じ（## ' + count(ja, /^## /gm) + '、### ' + count(ja, /^### /gm) + '）',
      count(ja, /^## /gm) === count(en, /^## /gm) && count(ja, /^### /gm) === count(en, /^### /gm));
    ok(p + '.en.html：lang が en で、日本語の頁と互いに hreflang で指し合う',
      html.includes('<html lang="en">') && html.includes('hreflang="ja" href="' + B.BASE + 'policies/' + p + '.html"') && jaHtml.includes('hreflang="en" href="' + B.BASE + 'policies/' + p + '.en.html"'));
  }
  const mustEn = {
    'policies/terms.en.md': ['- Ticking a box in the application form for something that is not true', 'The operator relies on the ticked boxes in good faith and does not check them.', 'Nothing here asks an applicant for a penalty, or for damages beyond what the law provides.', 'From 2026-11-22, only people who live in Japan and are in Japan when they apply may apply for knighthood; nationality does not matter, except that people who hold Italian nationality, or the nationality of a country that restricts foreign titles, are excluded', 'From 2026-11-22, people who hold Italian nationality may not apply for knighthood, even if they live in Japan, and even if they also hold another nationality', 'From 2026-11-22, knighting presumes that the applicant is a person of good sense who treats the title as play', 'It is not a state. It has no territory, people, government, currency, passports or nationality, and it claims no sovereignty and no land.',
      'Nusquama charges no one anything.', 'Nusquama means no harm. It does not aim to deceive anyone or to hurt anyone.', 'Disputes are to be settled by agreement first.',
      'as the court of first instance by agreement, for a person who has agreed to these terms in the application form for knighting, and only for suits based on these terms or on that person\'s own application for knighting, listing on the roll of knights or withdrawal.\nThis agreement is not exclusive.\nAny other dispute, and any dispute with a person who has not agreed in the form, goes to the court that the law sets.',
      'the operator brings it only in the Utsunomiya District Court or the Utsunomiya Summary Court, or in the court with jurisdiction over the place of that person\'s general forum.',
      'the operator does not contest jurisdiction, whatever the dispute.', 'The agreement on courts is made only with those who agreed in the application form for knighting ("Governing law and disputes").'],
    'policies/disclaimer.en.md': ['Nusquama has no plan to obtain a domain of its own. Its only site is https://nusquama.vercel.app/.', 'A site under another domain that calls itself Nusquama is outside the kingdom and has no relation to the operator.', 'A post or statement not listed there is outside the kingdom, even if the operator wrote it.', 'The titles of Nusquama are not used in those activities, and Nusquama does not recommend them.', 'Where the Japanese Consumer Contract Act applies, the previous sentence does not apply.', 'Knighting is not the award of a real honour.', 'Claude is neither a knight nor a king, and is not an author of Nusquama.',
      '## Research\n\n' + B.SEPARATE_EN + '\n', 'The pages of Nusquama and the pages of academic research do not link to each other, in either direction.'],
    'policies/legality.en.md': ['This page sets out the operator\'s understanding; it is neither legal advice nor a guarantee.', 'It has not been reviewed by a lawyer.', 'This is not a legal guarantee. If the facts relied on change, so does the conclusion.',
      'It collects no documents to check age, country of residence or real name.', 'For nationality, a document is looked at only after applications reopen, in the form of the document check of Japanese nationality, and neither the document nor the image is kept.'],
  };
  for (const [f, list] of Object.entries(mustEn)) {
    const miss = list.filter((x) => !read(f).includes(x));
    ok(f + ' の約束がそろっている（' + list.length + ' 文）', miss.length === 0, miss.join(' / '));
  }
  ok('README が英語版のすべてへつなぐ', B.EN.every((p) => read('README.md').includes('(policies/' + p + '.en.md)')));
}

console.log('\n16. 適法性の論理式・網羅・無矛盾・残る危険');
{
  const M = JSON.parse(read('verification/legal-matrix.json'));
  const leg = read('policies/legality.md');
  /* 法令の見出しは「法令ごとの整理」の中の ### だけ。表と行列の鍵が、一つ残らず一致すること。 */
  const part = leg.split('\n## 法令ごとの整理\n')[1].split('\n## ')[0];
  const heads = [...part.matchAll(/^### (.+)$/gm)].map((m) => m[1]);
  const keys = Object.keys(M.laws);
  ok('論理式の行列が、適法性の説明の法令の見出しと一つ残らず一致する（' + heads.length + ' 項）',
    heads.length > 0 && heads.length === keys.length && heads.every((h) => keys.includes(h)),
    heads.filter((h) => !keys.includes(h)).concat(keys.filter((k) => !heads.includes(k))).join(' / '));
  /* 選言のどの連言でも、否定した要件がその連言の要件の一つで、否定する文が実在すること。
   * 義務の法令は、義務ごとに、それを満たす文が実在すること。 */
  const bad = [];
  let forms = 0, duties = 0;
  for (const [law, d] of Object.entries(M.laws)) {
    if (!(d.forms || []).length && !(d.duties || []).length) bad.push(law + '：要件も義務もない');
    for (const f of d.forms || []) {
      forms++;
      if (!f.elements.includes(f.denied)) bad.push(law + '：否定した要件が要件の中にない（' + f.denied + '）');
      if (!(f.by || []).length) bad.push(law + '：否定する文がない（' + f.denied + '）');
      for (const b of f.by || []) if (!read(b.file).includes(b.text)) bad.push(law + '：' + b.file + ' に文がない —— ' + b.text);
    }
    for (const u of d.duties || []) {
      duties++;
      if (!(u.by || []).length) bad.push(law + '：義務を満たす文がない（' + u.duty + '）');
      for (const b of u.by || []) if (!read(b.file).includes(b.text)) bad.push(law + '：' + b.file + ' に文がない —— ' + b.text);
    }
  }
  ok('どの連言でも要件の一つが否定され、どの義務にも満たす文がある（連言 ' + forms + '、義務 ' + duties + '）', bad.length === 0, bad.join(' / '));
  /* 網羅：行う者と行いのすべての組に、項か「起こらない」理由がある。 */
  const holes = [];
  for (const a of M.actors) for (const v of M.acts) {
    const c = (M.coverage[a] || {})[v];
    if (Array.isArray(c)) { if (!c.length || c.some((h) => !keys.includes(h))) holes.push(a + '×' + v); }
    else if (!(c && typeof c['起こらない'] === 'string' && c['起こらない'].length)) holes.push(a + '×' + v);
  }
  ok('行う者と行いの組 ' + M.actors.length * M.acts.length + ' 通りのすべてに、項か起こらない理由がある', holes.length === 0, holes.join(' / '));
  /* 無矛盾：「この国の中」を定めるのは利用規約の一か所だけ。括弧で範囲を言い直す書き方を残さない。 */
  const pol = B.POLICIES.map((p) => 'policies/' + p + '.md').concat(B.EN.map((p) => 'policies/' + p + '.en.md'));
  const redef = pol.filter((f) => /この国（[^）]*）の外|outside the kingdom \(/.test(read(f)));
  ok('「この国の中」の範囲を、頁ごとに言い直していない', redef.length === 0, redef.join(', '));
  ok('「この国の中」を利用規約の一か所で定めている',
    read('policies/terms.md').split('この国の中とは、').length === 2 && pol.filter((f) => read(f).includes('この国の中とは、')).length === 1);
  /* 残る危険の表：積が掛け算どおりで、積の大きい順に並び、英語の訳と数が同じ。 */
  const rows = (t, head) => {
    const sec = t.split(head)[1].split('\n## ')[0];
    return [...sec.matchAll(/^\| (\d+) \| [^|]+ \| (\d) \| (\d) \| (\d) \|/gm)].map((m) => m.slice(1, 5).map(Number));
  };
  const rj = rows(leg, '\n## 審査の方法と、前提が崩れる道\n'), re = rows(read('policies/legality.en.md'), '\n## How this was reviewed, and how the premises could fail\n');
  ok('残る危険の表がある（' + rj.length + ' 行）', rj.length >= 5);
  ok('残る危険の表：番が 1 から続き、起こりやすさと重さが 1〜3、積が掛け算どおり',
    rj.every(([n, l, s, x], i) => n === i + 1 && l >= 1 && l <= 3 && s >= 1 && s <= 3 && x === l * s),
    rj.filter(([n, l, s, x], i) => !(n === i + 1 && x === l * s)).map((r) => r.join(',')).join(' / '));
  ok('残る危険の表：積の大きい順に並んでいる', rj.every((r, i) => i === 0 || rj[i - 1][3] >= r[3]));
  ok('残る危険の表：英語の訳と、行の数も数もすべて同じ', JSON.stringify(rj) === JSON.stringify(re), JSON.stringify(re));
}

console.log('\n17. 条文と規約の見張り');
{
  const S = JSON.parse(read('verification/statutes.json'));
  const leg = read('policies/legality.md');
  /* 適法性の説明が「〇〇法第N条」と挙げた条は、一つ残らず見張りの表にあること。 */
  const cited = new Set();
  /* 法令の名は、見張りの表の名を長い順に先に当てる（「情報流通プラットフォーム対処法」のように仮名を含む名、「〇〇法施行規則」も拾う）。
   * 表にない名は、漢字の並びに「法」が続くものとして拾う。2026-11-12 に広げた。 */
  const names17 = [...new Set(S.statutes.map((e) => e.name))].sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re17 = new RegExp('(' + names17.join('|') + '|[一-龥]+法)((?:・?第\\d+条(?:の\\d+)?(?:第\\d+項)?(?:第\\d+号)?)+)', 'g');
  for (const m of leg.matchAll(re17)) {
    if (m[1] === '同法') continue; // 直前に挙げた法を指す。その法の条として、すでに数えている。
    for (const a of m[2].matchAll(/第(\d+)条(?:の(\d+))?/g)) cited.add(m[1] + ' ' + a[1] + (a[2] ? '_' + a[2] : ''));
  }
  const have = new Set(S.statutes.map((e) => e.name + ' ' + e.article));
  const miss = [...cited].filter((c) => !have.has(c));
  ok('適法性の説明が挙げた条（' + cited.size + '）は、すべて見張りの表にある', cited.size >= 20 && miss.length === 0, miss.join(' / '));
  const unrec = S.statutes.filter((e) => !/^[0-9a-f]{64}$/.test(e.sha256 || '') || !e.title || !/^\d{3}(?:AC\d{10}|CO\d{10}|M\d{11}|DF\d{10}|CONSTITUTION)$/.test(e.law_id)).map((e) => e.name + ' ' + e.label);
  ok('見張りの表のすべての条（' + S.statutes.length + '）に、法令番号・法令名・条文の SHA-256 が記してある', unrec.length === 0, unrec.join(' / '));
  ok('GitHub の規約（' + S.policies.length + '）に、最新のコミットが記してある', S.policies.length >= 2 && S.policies.every((p) => /^[0-9a-f]{40}$/.test(p.commit || '')));
  const wf = read('.github/workflows/statutes.yml');
  ok('見張りは週に一度走り、issue を開く権限を持ち、PR でも走る',
    /cron: '\d+ \d+ \* \* \d'/.test(wf) && wf.includes('issues: write') && wf.includes('pull_request:') && wf.includes('node tools/statutes.js'));
  ok('見張りが開く issue のラベルを、ラベルの仕事が作る', S.labels.every((l) => read('.github/workflows/labels.yml').includes('gh label create "' + l + '"')));
  ok('適法性の説明が、見張りのことを書いている（日本語と英語）',
    leg.includes('審査は一度きりではありません。') && read('policies/legality.en.md').includes('The review is not done once only.'));
}

console.log('\n18. 義務を項ごとに規程の文と結ぶ表');
{
  const T = JSON.parse(read('verification/duties.json'));
  const S = JSON.parse(read('verification/statutes.json'));
  const miss = [];
  for (const u of T.duties) {
    if (!(u.by || []).length) miss.push(u.law + '第' + u.article + '条：結ぶ文がない');
    for (const b of u.by || []) if (!read(b.file).includes(b.text)) miss.push(u.law + '第' + u.article + '条' + (u.paragraph ? '第' + u.paragraph + '項' : '') + '：' + b.file + ' に文がない —— ' + b.text);
  }
  ok('どの義務（' + T.duties.length + '）にも、それを満たす文が規程や様式にある', T.duties.length >= 30 && miss.length === 0, miss.join(' / '));
  /* 表の条はどれも見張られ、見張っている個人情報保護法とその施行令・施行規則の条は、どれも表にある。 */
  const watched = new Set(S.statutes.map((e) => e.name + ' ' + e.article));
  const unwatched = [...new Set(T.duties.map((u) => u.law + ' ' + u.article))].filter((k) => !watched.has(k));
  ok('表の条は、どれも条文の見張りの表にある', unwatched.length === 0, unwatched.join(' / '));
  const inTable = new Set(T.duties.map((u) => u.law + ' ' + u.article));
  const orphan = S.statutes.filter((e) => /^個人情報保護法/.test(e.name) && !inTable.has(e.name + ' ' + e.article)).map((e) => e.name + ' ' + e.article);
  ok('見張っている個人情報保護法の条は、どれも表で規程の文と結ばれている', orphan.length === 0, orphan.join(' / '));
}

console.log('\n19. 見張りが PR を作り、ラベル「記す」で検査を通してから記す。公開中のサイトを main と照らす');
{
  const St = require('../tools/statutes.js');
  const Rc = require('../tools/record.js');
  const Lv = require('../tools/live.js');
  const S = JSON.parse(read('verification/statutes.json'));
  ok('変わった条文を、文ごとの差分で示す', St.diff('第一条 A。第二条 B。', '第一条 A。第二条 C。') === '  第一条 A。\n- 第二条 B。\n+ 第二条 C。');
  const res = [{ kind: 'statute', i: 0, label: 'X 1', state: 'changed', value: 'h2', title: 'T', text: '甲。乙。' }, { kind: 'policy', i: 0, label: 'P', state: 'same' }];
  const conf = { statutes: [{ sha256: 'h1', title: 'T' }], policies: [{ commit: 'c1' }], recorded: '2026-11-08' };
  const pr = St.proposal(res, conf, { 'X 1': '甲。' }, '2026-11-20');
  ok('提案は新しい値と条文を記し、差分を示し、ラベル「記す」を案内する。新しいものが無ければ何も作らない',
    pr.changed === 1 && pr.conf.statutes[0].sha256 === 'h2' && pr.conf.recorded === '2026-11-20' && pr.body.includes('```diff\n  甲。\n+ 乙。\n```') && pr.body.includes('ラベル「記す」')
    && St.proposal([Object.assign({}, res[0], { state: 'same' })], conf, { 'X 1': '甲。乙。' }, '2026-11-20') === null && S.text.prFoot.includes('マージのボタンは使いません'));
  ok('「記す」は見張りの枝の、見張りが書くファイルだけを取り込み、マージの題をこのリポジトリの形にし、ワークフローを共著者として名乗る',
    Rc.allowed('statutes/record', ['verification/statutes.json', 'verification/statutes-texts.json']) && !Rc.allowed('statutes/record', ['verification/statutes.json', 'policies/terms.md'])
    && Rc.mergeTitle(31, '記す') === 'Merge pull request #31: 記す' && read('tools/record.js').includes("Co-authored-by: ' + BOT"));
  ok('PR を作れないリポジトリでは、提案を issue に置き、PR を一押しで作るリンクを添える。記せばその issue も閉じる',
    read('tools/statutes.js').includes("if (!/HTTP 403/.test(e.message)) throw e;") && S.text.openPr.includes('{link}') && S.text.openPr.includes('ラベル「記す」')
    && St.PROPOSAL === '<!-- statutes-proposal -->' && read('tools/record.js').includes("startsWith('<!-- statutes-proposal -->')"));
  const rw = read('.github/workflows/record.yml');
  ok('ラベルの仕事は、持ち主の付けた「記す」に、見張りの枝でだけ応じる。ラベルはラベルの仕事が作る',
    rw.includes("github.event.label.name == '記す'") && rw.includes('github.event.sender.login == github.repository_owner') && rw.includes("github.event.pull_request.head.ref == 'statutes/record'")
    && read('.github/workflows/labels.yml').includes('gh label create "記す"') && read('.github/workflows/statutes.yml').includes('pull-requests: write'));
  const files = Lv.served(fs.readdirSync(path.join(ROOT, 'site'), { recursive: true }).filter((f) => fs.statSync(path.join(ROOT, 'site', f)).isFile()).map((f) => f.split(path.sep).join('/')));
  ok('公開中のサイトの照合は、site/ のファイル（' + files.length + ' 件）を Vercel の設定を除いてすべて取り寄せる',
    files.length >= 20 && files.every((x) => x.url.startsWith('https://nusquama.vercel.app/')) && !files.some((x) => x.file === 'vercel.json') && read('.github/workflows/live.yml').includes('node tools/live.js'));
  ok('適法性の説明が、PR とラベル「記す」のことを書いている（日本語と英語）',
    read('policies/legality.md').includes('ラベル「記す」を付けます') && read('policies/legality.en.md').includes('adds the label 記す'));
}

console.log('\n20. 言語モデルを通して調べる人に、規程をそのままの言葉で渡す（llms.txt と llms-full.txt）');
{
  const lt = read('site/llms.txt'), lf = read('site/llms-full.txt');
  const links = [...lt.matchAll(/\]\((https:\/\/nusquama\.vercel\.app\/[^)#]*)/g)].map((m) => m[1].replace(B.BASE, ''));
  const missing = links.filter((u) => u !== '' && !fs.existsSync(path.join(ROOT, 'site', u)));
  ok('llms.txt は題・断り・節・リンクの形で、規程が優先すると書き、日本語の版が正と書く',
    lt.startsWith('# 無何有騎士王国ヌスクァマ（Regnum Nusquamae）\n\n> ' + B.NOTICE + '\n') && lt.includes(B.NOTICE_EN)
    && lt.includes('このファイルと規程が食い違うときは、規程に従います。') && lt.includes('日本語の版が正で、英語の頁は訳です。'));
  ok('願い出ることができる人・受付の停止・費用・称号の扱い・求め方の節を、規程から一字一句そのまま収める（リンクだけをサイトの所在に直す）',
    [['policies/knighting.md', '願い出ることができる人'], ['policies/knighting.md', '受付の停止'], ['policies/terms.md', '費用'], ['policies/terms.md', '称号の扱い'], ['policies/requests.md', '求め方']]
      .every(([f, h]) => lt.includes(B.section(f, h)) && B.section(f, h).startsWith('## ' + h + '\n'))
    && lt.includes('2026-11-22 から、願い出ることができるのは、日本に住んでいて、願い出のときに日本にいる人に限ります。'));
  ok('リンクする頁はどれも作られていて、すべての頁と llms-full.txt にリンクする（' + links.length + ' 件）', missing.length === 0
    && B.SOURCES.every(([, d]) => links.includes(d === 'index.html' ? '' : d)) && links.includes('llms-full.txt'), missing.join(', '));
  ok('llms-full.txt は、すべての頁の元の Markdown を、所在とともに一字一句そのまま収める（' + B.SOURCES.length + ' 件）',
    B.SOURCES.every(([s, d]) => lf.includes('Source: ' + B.BASE + (d === 'index.html' ? '' : d) + '\n\n' + read(s).trim() + '\n')) && (lf.match(/^Source: /gm) || []).length === B.SOURCES.length);
  /* 2026-11-14：叙任の規程が、受付に戻すときの場所の確かめとして、願い出る人の ORCID iD を求める（突き合わせの受付）。
   * 語の「ORCID」は書くので、ORCID の記録へのリンク（orcid.org）と運営者の iD の数字を止める。研究の系列へつながないことは変わらない。 */
  /* 2026-11-15 から、プレプリントの場の名はこのリポジトリのどこにも書かない（検査 85）。ここでも、名を部分から組み立てて探す。 */
  const SX = new RegExp(['soph', 'axis'].join('') + '|researcher-profile|cpsbvbng26-dotcom\\.vercel|trinity|orcid\\.org|0009-0000-1406-0547', 'i');
  ok('研究の系列の名もリンクも、どちらにも書かない', !SX.test(lt + lf));
  const vj = JSON.parse(read('site/vercel.json'));
  ok('どちらも UTF-8 の文字の文書として配り、robots.txt はすべてのクローラーに読ませる',
    vj.headers.some((h) => h.source === '/(llms|llms-full)\\.txt' && h.headers.some((x) => x.key === 'Content-Type' && x.value === 'text/plain; charset=utf-8')) && read('site/robots.txt').startsWith('User-agent: *\nAllow: /\n'));
  ok('README が二つのファイルのことを書く', read('README.md').includes('[llms.txt](https://nusquama.vercel.app/llms.txt)') && read('README.md').includes('食い違うときは規程に従います。'));
}

console.log('\n21. GitHub と Vercel の規約が定めることを、原文で読んだ日・各文書の日付・条とともに書く');
{
  const tj = read('policies/terms.md'), te = read('policies/terms.en.md'), pj = read('policies/privacy.md');
  const links = ['https://docs.github.com/en/site-policy/github-terms/github-terms-of-service', 'https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies',
    'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement', 'https://vercel.com/legal/terms', 'https://vercel.com/legal/acceptable-use-policy', 'https://vercel.com/legal/privacy-notice'];
  ok('利用規約（日本語と英語）が、六つの文書をリンクとともに挙げ、読んだ日と各文書の日付を書く', [tj, te].every((t) => links.every((u) => t.includes('(' + u + ')')) && t.includes('2026-11-09')
    && ['2026-04-27', '2026-10-19', '2026-04-21', '2026-06-01'].every((d) => t.includes(d))) && tj.includes('\n## GitHub と Vercel の規約\n') && te.includes("\n## GitHub's and Vercel's terms\n"));
  const facts = [['（GitHub の利用規約 B.3）', '(GitHub Terms, B.3)'], ['（GitHub の利用規約 C）', '(GitHub Terms, C)'], ['（GitHub の利用規約 D.2・M.3）', '(GitHub Terms, D.2 and M.3)'],
    ['（GitHub の利用規約 D.4）', '(GitHub Terms, D.4)'], ['（GitHub の利用規約 J.3）', '(GitHub Terms, J.3)'], ['（Vercel の利用規約 第 4 条）', '(Vercel Terms, section 4)'],
    ['（Vercel の利用規約 第 3 条）', '(Vercel Terms, section 3)'], ['（Vercel の利用規約 第 3 条・第 8 条）', '(Vercel Terms, sections 3 and 8)'],
    ['（GitHub の利用規約 O・P、Vercel の利用規約 第 20 条・第 21 条）', '(GitHub Terms, O and P; Vercel Terms, sections 20 and 21)'], ['（GitHub の利用規約 S.1、Vercel の利用規約 第 23 条）', '(GitHub Terms, S.1; Vercel Terms, section 23)']];
  const miss = facts.filter(([j, e]) => !tj.includes(j) || !te.includes(e)).map(([j]) => j);
  ok('年齢・内容の決まり・削除・公開の内容と AI の学習・Hobby プラン・モデルの学習・許容される利用・現状のまま・準拠法を、条とともに書く（' + facts.length + ' 件、日本語と英語）', miss.length === 0, miss.join(' / '));
  ok('非商用であること、サイトが予告なく見られなくなりうること、モデルの学習はチームの設定で止めない限り行われることを書く',
    tj.includes('ヌスクァマは非商用です。') && tj.includes('サイトが予告なく見られなくなることがあります。') && tj.includes('アカウントのチームの設定でこれを止めたときは別です')
    && te.includes('Nusquama is non-commercial.') && te.includes('so the site can go offline without warning') && te.includes('unless the account turns this off in its team settings'));
  ok('個人情報の取り扱いが、GitHub と Vercel が自ら公開の内容を使う二つの場合を書く',
    pj.includes('AI の機能と関連会社のモデルの学習に使うことを認めています（D.4）') && pj.includes('アカウントのチームの設定でこれを止めたときは別です（第 3 条）'));
  ok('AI の学習への利用で個人情報が心配な方は願い出ないよう、叙任の規程と個人情報の取り扱いで断り、辞退できることを書く',
    read('policies/knighting.md').includes('個人情報が心配な方は、願い出ないでください。') && pj.includes('これらの利用で個人情報が心配な方は、願い出ないでください。') && pj.includes('いつでも名簿からの辞退を求めることができ'));
  ok('運営者が Vercel のモデルの学習を止めたとは、確かめるまで書かない', ![tj, te, pj].some((t) => /止めています|止めました|has turned (this|it) off|opted out/.test(t)));
  ok('免責事項（日本語と英語）が、二つのサービスが現状のままであることを書き、利用規約を指す', read('policies/disclaimer.md').includes('サービスを「現状のまま」保証なしに提供し')
    && read('policies/disclaimer.en.md').includes('GitHub and Vercel each provide their services "as is"'));
}

console.log('\n22. 版図の広さと、王の正誤表・騎士の名簿の新着の配信');
{
  const B = require('../build.js');
  const errata = read('ERRATA.md').split('\n').filter((l) => /^\| \d+ \|/.test(l));
  const knights = read('KNIGHTS.md').split('\n').filter((l) => /^\| \d+ \|/.test(l));
  const line = '版図のうち、王の正誤表に記した誤りは ' + errata.length + ' 件です。基本法第三条により、版図は、王が誤りを一つ認めるたびに広がります。';
  ok('版図のうち、王の正誤表に記した誤りの数（' + errata.length + ' 件）を、正誤表の表から数えてトップと llms.txt に出す',
    B.domain() === errata.length && errata.length >= 9 && read('build.js').includes("const domain = () => tableRows('ERRATA.md').length;") && read('site/index.html').includes('<p class="notice">' + line + ' <a href="errata.html">王の正誤表</a></p>') && read('site/llms.txt').includes(line)
    && read('README.md').includes('**第三条（版図）**　王国の版図は、王の本棚と、王が公にした正誤表とする。版図は、王が誤りを一つ認めるたびに広がる。'));
  const ex = read('site/errata.xml'), kx = read('site/knights.xml');
  ok('王の正誤表の新着の配信は、表の行ごとに一つの項目を持ち、日付と番号で引け、断りを添える',
    (ex.match(/<entry>/g) || []).length === errata.length && errata.every((r) => ex.includes('<id>' + B.BASE + 'errata.html#errata-' + r.split('|')[1].trim() + '</id>'))
    && ex.includes('<subtitle>' + B.NOTICE + '</subtitle>') && ex.includes('<link rel="self" href="' + B.BASE + 'errata.xml"/>') && ex.includes('<author><name>騎士王ネモ一世（創作の中の王）</name></author>'));
  ok('騎士の名簿の新着の配信は、名簿の行と同じ数の項目を持つ（いま ' + knights.length + ' 件）', (kx.match(/<entry>/g) || []).length === knights.length && kx.includes('<subtitle>' + B.NOTICE + '</subtitle>'));
  ok('日本語の頁は二つの配信を head で示し、正誤表と名簿の頁と README と llms.txt がリンクする',
    read('site/index.html').includes('<link rel="alternate" type="application/atom+xml" title="王の正誤表" href="' + B.BASE + 'errata.xml">')
    && read('site/errata.html').includes('<a href="errata.xml">新着の配信（Atom）</a>') && read('site/knights.html').includes('<a href="knights.xml">新着の配信（Atom）</a>')
    && read('README.md').includes('[errata.xml](https://nusquama.vercel.app/errata.xml)') && read('site/llms.txt').includes(B.BASE + 'knights.xml)'));
}

console.log('\n23. 叙任の願い出の自動の確認（何も決めない）');
{
  const K = require('../tools/knighting.js');
  const oaths = K.requiredOaths();
  const tpl = read('tools/knighting-form.yml');
  ok('必ず印を付ける誓いを、様式の定義から読む（' + oaths.length + ' 件）。日本にいる印は、そのうちに入らない',
    oaths.length === (tpl.match(/required: true\n/g) || []).length - 2 - K.DATED.filter((d) => d.from === '2026-11-22').length && oaths.every((o) => tpl.includes('- label: ' + o + '\n')) && !oaths.some((o) => o.includes(K.PRESENCE)));
  const body = (ticks, link, what) => '### 訂正への公開のリンク\n\n' + link + '\n\n### 何を誤り、どう正したか\n\n' + what + '\n\n### 誓い\n\n' + ticks.join('\n') + '\n';
  const dated = ['- [X] ' + K.PRESENCE + '（旅行・出張・留学などで日本の外にいるあいだは願い出られません。）', '- [X] ' + K.NATIONALITY + '（ほかの国籍と重ねて持つ場合も含みます。）', '- [X] ' + K.PREMISE + '。', '- [X] ' + K.FOREIGN + 'アイルランド、アメリカ合衆国。'];
  const all = oaths.map((o) => '- [X] ' + o).concat(dated);
  const without = (x) => all.filter((l) => !l.includes(x));
  const f = K.parse(body(all, 'https://example.org/erratum', 'ブログの記事で年を誤り、追記で正しました。'));
  const r = (form, opened) => K.check(form, opened, oaths);
  ok('印がすべてあり、リンクが https の URL で、説明があれば通る。11 月 22 日（日本時間）からは、日本にいる印・イタリアの国籍を持たない印・良識の前提の印・外国の称号を縛る国の国籍を持たない印も見る', r(f, '2026-11-22T00:00:00Z').ok === true && r(f, '2026-11-21T00:00:00Z').rows.length === 3 && r(f, '2026-11-21T15:00:00Z').rows.length === 7);
  const noHere = K.parse(body(without(K.PRESENCE), 'https://example.org/erratum', 'ブログの記事で年を誤り、追記で正しました。'));
  const noNat = K.parse(body(without(K.NATIONALITY), 'https://example.org/erratum', 'ブログの記事で年を誤り、追記で正しました。'));
  const noPremise = K.parse(body(without(K.PREMISE), 'https://example.org/erratum', 'ブログの記事で年を誤り、追記で正しました。'));
  const noForeign = K.parse(body(without(K.FOREIGN), 'https://example.org/erratum', 'ブログの記事で年を誤り、追記で正しました。'));
  const unticked = K.parse(body(all.map((l) => (l.includes(K.NATIONALITY) ? l.replace('- [X] ', '- [ ] ') : l)), 'https://example.org/erratum', 'ブログの記事で年を誤り、追記で正しました。'));
  ok('11 月 22 日（日本時間）からは、イタリアの国籍を持たない印・良識の前提の印・外国の称号を縛る国の国籍を持たない印のどれかがない、または印を付けていない願い出は通らない。その前の日は通る',
    [noNat, noPremise, noForeign, unticked].every((x) => r(x, '2026-11-21T15:00:00Z').ok === false && r(x, '2026-11-21T14:59:00Z').ok === true)
    && r(noNat, '2026-11-22T00:00:00Z').rows.some((row) => !row[1] && row[0].includes('イタリアの国籍')) && r(noPremise, '2026-11-22T00:00:00Z').rows.some((row) => !row[1] && row[0].includes('良識の前提')) && r(noForeign, '2026-11-22T00:00:00Z').rows.some((row) => !row[1] && row[0].includes('外国の称号を縛る国')));
  const oneOff = K.parse(body(all.slice(1), 'https://example.org/erratum', 'ブログの記事で年を誤り、追記で正しました。'));
  ok('一つでも誓いの印がない、日本にいる印がない、リンクが http・受けない先、説明が空、のどれでも通らない',
    r(oneOff, '2026-11-22T00:00:00Z').ok === false && r(noHere, '2026-11-22T00:00:00Z').ok === false && r(noHere, '2026-11-20T00:00:00Z').ok === true
    && r(K.parse(body(all, 'http://example.org/erratum', 'ブログの記事で年を誤り、追記で正しました。')), '2026-11-22T00:00:00Z').ok === false
    && r(K.parse(body(all, 'https://localhost/erratum', 'ブログの記事で年を誤り、追記で正しました。')), '2026-11-22T00:00:00Z').ok === false
    && r(K.parse(body(all, 'https://example.org/erratum', '_No response_')), '2026-11-22T00:00:00Z').ok === false);
  const c = K.comment(r(f, '2026-11-22T00:00:00Z'));
  const src = read('tools/knighting.js'), wf = read('.github/workflows/knighting.yml');
  ok('コメントは、何も決めないこと、決めるのは運営者であること、リンクを開かないこと、創作であることを書く。リンクは開かず、何も残さない',
    c.startsWith(K.MARK) && c.includes('この確認は何も決めません。叙任を決めるのは運営者です。この確認は、訂正へのリンクを開きません。') && c.includes('これは創作であり、遊びです。称号に法的な効力はありません。')
    && !/writeFileSync|appendFileSync/.test(src));
  /* issue の文は、シェルにも環境変数にも入れない。環境変数は実行の記録に写るので、出来事のファイルから読む（2026-11-13 に改めた。検査 78）。 */
  /* 2026-11-13 から、仕事はどの issue でも動き、扱うかは自動の確認が決める（叙任のラベル、または受付の停止のあいだの様式の目印。検査 79）。 */
  ok('仕事は issue の出来事で動き、叙任のラベルの issue と、停止のあいだの様式の目印を持つラベルのない issue だけを扱い、コードを読んで issue に書くことしかできず、issue の文を環境変数にもシェルにも入れず、出来事のファイルから読む',
    /^on:\n  issues:\n    types: \[opened, edited, reopened\]\n/m.test(wf) && !/^\s+if:/m.test(wf) && src.includes('const kind = target(issue, opened, reopen);\n  if (!kind) {') && /permissions:\n  contents: read\n  issues: write\n/.test(wf) && !/github\.event\.issue\.(body|title)/.test(wf)
    && src.includes("const event = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));") && src.includes('const form = parse(issue.body);') && !/process\.env\.ISSUE_(BODY|TITLE)/.test(src)
    && [...wf.matchAll(/^\s*- run: (.*)$/gm)].map((m) => m[1]).join() === 'node tools/knighting.js');
  ok('叙任の規程と個人情報の取り扱いが、自動の確認と、リンクの扱いを書く',
    read('policies/knighting.md').includes('自動の確認は何も決めません。叙任を決めるのは運営者です。')
    && read('policies/privacy.md').includes('自動の確認は、訂正へのリンクを開きません。リンク先へは何も要求せず、リンク先の中身はどこにも残しません。'));
}

console.log('\n24. 建国の宣言・基本法・十則の英訳（日本語の版が正）');
{
  const B = require('../build.js');
  const ja = read('README.md'), en = read('founding.en.md');
  const jaArticles = (ja.match(/^\*\*第[一二三四五六七八九十]+条（[^）]+）\*\*/gm) || []).length;
  const enArticles = (en.match(/^\*\*Article \d+ \([^)]+\)\*\*/gm) || []).length;
  const jaPrecepts = (ja.match(/^[一二三四五六七八九十]　/gm) || []).length;
  const enPrecepts = (en.match(/^(I|II|III|IV|V|VI|VII|VIII|IX|X)\. /gm) || []).length;
  ok('基本法の条（' + jaArticles + '）と十則（' + jaPrecepts + '）を、同じ数だけ同じ順に訳す', jaArticles === 10 && enArticles === 10 && jaPrecepts === 10 && enPrecepts === 10
    && [...en.matchAll(/^\*\*Article (\d+) /gm)].map((m) => m[1]).join() === '1,2,3,4,5,6,7,8,9,10');
  ok('日本語の版が正であること、宣言は日付の付いた凍った文で書き換えないこと、正誤表の 1 と 3 が直すことを書く',
    en.includes('The [Japanese version](./README.md) governs; if the two differ, the Japanese version applies.') && en.includes('The declaration is a dated text, and it is not rewritten (Ten Precepts, II).')
    && en.includes('in entries 1 and 3 of [the King\'s errata](./ERRATA.en.md)') && en.includes('Nemo I, the Knight-King, 7 November 2026') && ja.includes('―― 騎士王ネモ一世　2026年11月7日'));
  ok('第一条・第六条・第八条の要と、第十条の削らない条を、日本語のとおりに訳す',
    en.includes('This country is a work of fiction. It is not related to any real state, royal house, order of knighthood, honour or title, and it has no territory, people, currency or passports.')
    && en.includes('Knighting is free of charge. It is not given in exchange for money, goods or services.') && en.includes('The titles of this country are used only within this country.')
    && en.includes('Articles 1, 6 and 8, however, are never removed.') && ja.includes('ただし、第一条・第六条・第八条は削らない。'));
  const html = read('site/founding.en.html');
  ok('英語の頁は英語の断りを先頭に出し、英語の頁どうしと README と llms.txt がつなぐ', /<html lang="en"/.test(html) && html.includes('<p class="notice">' + B.NOTICE_EN + '</p>')
    && read('site/policies/terms.en.html').includes('founding.en.html') && ja.includes('[Founding Declaration, Basic Law and Ten Precepts](founding.en.md)')
    && read('site/llms.txt').includes(B.BASE + 'founding.en.html)') && B.SOURCES.some(([s2]) => s2 === 'founding.en.md'));
}

console.log('\n25. 国のしるし（国旗・版図の地図）は国章の色だけで描き、書体を使わない');
{
  const COLORS = ['#14213d', '#c9a227', '#e8cf74'];
  const svgs = { flag: read('assets/flag.svg'), territory: read('site/territory.svg') };
  const colors = (t) => [...new Set((t.match(/#[0-9a-f]{6}/gi) || []).map((c) => c.toLowerCase()))];
  ok('二つとも国章の三色だけを使い、文字を描かず、題に創作であることを書く', Object.values(svgs).every((t) => colors(t).every((c) => COLORS.includes(c)) && !/<text|font-family/.test(t) && /<title id="t">[^<]*（創作/.test(t))
    && COLORS.every((c) => read('assets/emblem.svg').toLowerCase().includes(c)));
  /* 帯の形（幅いっぱいで高さの半分に満たない塗りの矩形）を取らない。実在の国旗の多くが帯でできているため。 */
  const fills = [...svgs.flag.matchAll(/<rect ([^>]*)\/>/g)].map((m) => m[1]).filter((a) => !/fill="none"/.test(a));
  const W = Number((/viewBox="0 0 (\d+) (\d+)"/.exec(svgs.flag) || [])[1]), H = Number((/viewBox="0 0 (\d+) (\d+)"/.exec(svgs.flag) || [])[2]);
  const stripes = fills.filter((a) => { const w = Number((/width="([\d.]+)"/.exec(a) || [])[1]), h = Number((/height="([\d.]+)"/.exec(a) || [])[1]); return w >= W * 0.9 && h < H * 0.5; });
  ok('国旗は 3:2 で、帯の形を取らない', W / H === 1.5 && stripes.length === 0 && read('SYMBOLS.md').includes('帯を横や縦に並べる形は取りません。'));
  const tiles = (t) => (t.match(/fill="#c9a227"/g) || []).length;
  ok('版図の地図は、正誤表の誤りの数（' + B.domain() + ' 件）だけの区画と、中央の本棚の三本の柱を描き、誤りが増えれば区画も増える',
    tiles(svgs.territory) === B.domain() && (svgs.territory.match(/fill="#e8cf74"/g) || []).length === 3 && tiles(B.territorySvg(12)) === 12 && tiles(B.territorySvg(0)) === 0
    && svgs.territory.includes('王の正誤表の誤り ' + B.domain() + ' 件の区画'));
  const sym = read('SYMBOLS.md');
  ok('国のしるしの頁が、どれも実在の旗や記章ではないと断り、徽章や叙任状は作らないと書く。徽章・叙任状を描く画像もコードもない',
    sym.includes('ここに挙げるしるしは、どれも実在の国家・王室・騎士団・叙勲の旗や記章ではなく、それらに代わるものでもありません。')
    && sym.includes('騎士にも、徽章や叙任状は出しません。') && !fs.existsSync(path.join(ROOT, 'assets', 'insignia.svg')) && !fs.existsSync(path.join(ROOT, 'site', 'certificates'))
    && !/certificate|insignia|叙任状を描/.test(read('build.js')));
}

console.log('\n26. 官報');
{
  const items = B.gazetteItems();
  const n = B.timelineRows().length + B.tableRows('ERRATA.md').length + Math.floor(B.tableRows('ERRATA.md').length / B.MILESTONE) + B.tableRows('KNIGHTS.md').length;
  const g = read('site/gazette.html'), x = read('site/gazette.xml');
  ok('官報は、年表・正誤表・名簿のすべての行と記念の号（' + n + ' 件）を、日付の新しい順に、頁と配信の両方に載せる',
    items.length === n && items.every((it, i) => i === 0 || items[i - 1].date >= it.date) && (x.match(/<entry>/g) || []).length === n
    && (g.match(/<tr><td>\d{4}-\d{2}-\d{2}<\/td>/g) || []).length === n && g.includes('href="gazette.xml"') && read('GAZETTE.md').includes('実在の官報ではありません。'));
}

console.log('\n27. 暦と祝日、交流の規程');
{
  const cal = read('CALENDAR.md'), ex = read('policies/exchange.md');
  const first = B.tableRows('ERRATA.md')[0][1];
  ok('記念日は、建国の宣言の日と、正誤表に最初の誤りを記した日に合い、実在の祝日ではなく誰にも義務を生じないと断る',
    read('README.md').includes('―― 騎士王ネモ一世　2026年11月7日') && cal.includes('| 11 月 7 日 | 建国の日 | 2026 年のこの日に') && first === '2026-11-08' && cal.includes('| 11 月 8 日 | 正誤の日 |')
    && cal.includes('実在の祝日ではなく、誰にも休みや義務を生じません。') && cal.includes('騎士にも誰にも、何かをする決まりはありません。'));
  ok('交流は挨拶とリンクに留め、条約・同盟・承認の文書を結ばず、称号を授け合わず、金銭を伴わず、称号を売るものと交わらない',
    ['- 交流は、挨拶と、互いの頁へのリンクに留めます。', '- 条約・同盟・相互の承認の文書は結びません。', '- 称号・勲章・位を、相手と授け合いません。',
      '- 金銭・物品・役務の受け渡しを伴う交流はしません。', '- 実在の国家・王室・騎士団を名乗るもの、称号を売るもの、人を欺くものとは交流しません。'].every((t) => ex.includes(t))
    && read('README.md').includes('- [交流の規程](policies/exchange.md)'));
}

console.log('\n28. トップ以外のすべての頁の英語版（日本語の版を正とする訳）');
{
  const count = (t, re) => (t.match(re) || []).length;
  const rows = (t) => count(t, /^\| \d+ \|/gm);
  for (const [f, h] of B.ROOT_EN) {
    const ja = read(f + '.md'), en = read(f + '.en.md');
    const html = read('site/' + h + '.en.html'), jaHtml = read('site/' + h + '.html');
    ok(f + '.en.md：日本語の版を正とすると断り、創作であると断り、節と表の行の数が日本語の版と同じ（## ' + count(ja, /^## /gm) + '、行 ' + rows(ja) + '）',
      en.includes('This is an English translation. The [Japanese version](' + f + '.md) governs; if the two differ, the Japanese version applies.') && /^> This is a work of fiction, written for fun\./m.test(en)
      && count(ja, /^## /gm) === count(en, /^## /gm) && rows(ja) === rows(en));
    ok(h + '.en.html：lang が en で、日本語の頁と互いに hreflang で指し合う',
      html.includes('<html lang="en">') && html.includes('hreflang="ja" href="' + B.BASE + h + '.html"') && jaHtml.includes('hreflang="en" href="' + B.BASE + h + '.en.html"'));
  }
  const tl = B.timelineRows();
  const g = read('site/gazette.en.html');
  ok('年表のどの行にも英語の欄があり（' + tl.length + ' 行）、英語の官報はそれと、正誤表・名簿から英語で作る',
    tl.every((r) => r[2] && /[A-Za-z]/.test(r[2])) && (g.match(/<tr><td>\d{4}-\d{2}-\d{2}<\/td>/g) || []).length === B.gazetteItems().length && !/<td>[^<]*[ぁ-んァ-ン一-龥][^<]*<\/td>/.test(g.split('<table>')[1] || ''));
  const readme = read('README.md');
  ok('すべての規程と、トップ以外のすべての頁に英語版があり、README がそのすべてへつなぐ',
    B.EN.length === B.POLICIES.length && B.POLICIES.every((p) => B.EN.includes(p))
    && B.EN.every((p) => readme.includes('(policies/' + p + '.en.md)')) && B.ROOT_EN.every(([f]) => readme.includes('(' + f + '.en.md)'))
    && B.SOURCES.filter(([s]) => !s.endsWith('.en.md') && s !== 'README.md').every(([s]) => B.SOURCES.some(([t]) => t === s.replace(/\.md$/, '.en.md'))));
}

console.log('\n29. 王の正誤表の分類・地名・一件ごとの頁・地図');
{
  const E = B.errataEntries();
  const cells = (f) => read(f).split('\n').filter((l) => /^\| \d+ \|/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  const ja = cells('ERRATA.md'), en = cells('ERRATA.en.md');
  ok('どの行にも分類と地名があり、地名は分類と順から決まるものと同じ（日本語と英語、' + E.length + ' 件）',
    E.length === B.domain() && E.every((e, i) => ja[i][7] === e.place && en[i][7] === e.place && en[i][6] === e.kind.en)
    && E.map((e) => e.place).length === new Set(E.map((e) => e.place)).size,
    E.filter((e, i) => ja[i][7] !== e.place || (en[i] || [])[7] !== e.place).map((e) => e.n + ':' + e.place).join(', '));
  const legend = (f, en2) => B.KINDS.every((k) => read(f).includes(en2 ? '| ' + k.en + ' | ' + k.shapeEn + ' | Insula ' + k.la + ' |' : '| ' + k.ja + ' | ' + k.shapeJa + ' | Insula ' + k.la + ' |'));
  ok('分類の表（' + B.KINDS.length + ' 分類）が、地図の形と島の名を build.js と同じに書く（日本語と英語）。ローマ数字が正しい',
    legend('ERRATA.md') && legend('ERRATA.en.md', true) && B.roman(1) === 'I' && B.roman(4) === 'IV' && B.roman(9) === 'IX' && B.roman(14) === 'XIV' && B.roman(40) === 'XL' && B.roman(1999) === 'MCMXCIX');
  const t = read('site/territory.svg');
  const shapes = { square: (x) => (x.match(/<rect x="[\d.]+" y="[\d.]+" width="26" height="26" fill="#c9a227"\/>/g) || []).length, bar: (x) => (x.match(/width="30" height="16" fill="#c9a227"/g) || []).length,
    polys: (x) => (x.match(/<polygon points="[^"]+" fill="#c9a227"\/>/g) || []).length };
  const want = (k) => E.filter((e) => e.kind.shape === k).length;
  ok('版図の地図の区画の形が、分類ごとの件数と合う', shapes.square(t) === want('square') && shapes.bar(t) === want('bar') && shapes.polys(t) === E.length - want('square') - want('bar'));
  const eh = read('site/errata.html'), ee = read('site/errata.en.html');
  const links = (h) => [...h.matchAll(/<a href="(errata\/\d+(?:\.en)?\.html)" aria-label="[^"]+">/g)].map((m) => m[1]);
  ok('正誤表の頁の地図は、区画ごとに一件の頁へつなぐ（日本語と英語、' + E.length + ' 区画）',
    JSON.stringify(links(eh)) === JSON.stringify(E.map((e) => 'errata/' + e.n + '.html')) && JSON.stringify(links(ee)) === JSON.stringify(E.map((e) => 'errata/' + e.n + '.en.html'))
    && eh.includes('<title id="tm">') && eh.includes('href="territory.svg"'));
  const pages = fs.readdirSync(path.join(ROOT, 'site', 'errata'));
  ok('一件ごとの頁が、日本語と英語で一件に一つずつあり、断りと対の頁と地名を持つ',
    pages.length === 2 * E.length && E.every((e) => {
      const j = read('site/errata/' + e.n + '.html'), g = read('site/errata/' + e.n + '.en.html');
      return j.includes('<p class="notice">' + B.NOTICE + '</p>') && g.includes('<p class="notice">' + B.NOTICE_EN + '</p>') && j.includes('hreflang="en" href="' + B.BASE + 'errata/' + e.n + '.en.html"')
        && g.includes('hreflang="ja" href="' + B.BASE + 'errata/' + e.n + '.html"') && j.includes('<h1>王の正誤表 第 ' + e.n + ' 件：' + e.place + '</h1>') && g.includes('<html lang="en">');
    }));
  const years = B.errataYears();
  const tilesIn = (x) => (x.match(/fill="#c9a227"/g) || []).length;
  ok('年ごとの版図の地図（' + years.length + ' 年）は、その年の終わりまでの件数だけの区画を持ち、表の累計と合う',
    years.every((y) => { const n = E.filter((e) => e.date.slice(0, 4) <= y).length; return tilesIn(read('site/territory-' + y + '.svg')) === n && eh.includes('<td>' + y + '</td><td>' + E.filter((e) => e.date.startsWith(y)).length + '</td><td>' + n + '</td>'); })
    && (eh.match(/<tr><td>\d{4}-\d{2}-\d{2}<\/td><td>\d+<\/td><td>(\d+)<\/td><\/tr>/g) || []).pop().includes('<td>' + E.length + '</td></tr>'));
  ok('他人の文の誤りは記さず、記した行が誤りでも消さないと書き、最古の区画は第 1 件の地名を挙げる',
    read('ERRATA.md').includes('他人の文の誤りは記しません。') && read('ERRATA.md').includes('記した正誤そのものが誤りだったと分かったときも、前の行は消しません。')
    && read('ERRATA.md').includes('最古の区画は、第 1 件の ' + E[0].place + ' です。') && read('ERRATA.en.md').includes('The oldest parcel is entry 1, ' + E[0].place + '.'));
}

console.log('\n30. 官報の号と一号ごとの頁');
{
  const items = B.gazetteItems();
  const g = read('site/gazette.html'), x = read('site/gazette.xml');
  ok('号は古い順に 1 から欠けずに振られ、頁の表と配信が号の頁へつなぐ（' + items.length + ' 号）',
    items.map((it) => it.no).sort((a, b) => a - b).every((n, i) => n === i + 1) && items.every((it, i) => i === 0 || items[i - 1].no === it.no + 1)
    && items.every((it) => g.includes('<a href="gazette/' + it.no + '.html">第 ' + it.no + ' 号</a>') && x.includes('<link href="' + B.BASE + 'gazette/' + it.no + '.html"/>')));
  const files = fs.readdirSync(path.join(ROOT, 'site', 'gazette'));
  ok('一号ごとの頁が日本語と英語で一号に一つずつあり、断りを持つ', files.length === 2 * items.length
    && items.every((it) => read('site/gazette/' + it.no + '.html').includes('<h1>官報 第 ' + it.no + ' 号</h1>') && read('site/gazette/' + it.no + '.en.html').includes('<p class="notice">' + B.NOTICE_EN + '</p>')));
  const heads = [...g.matchAll(/<h2 id="y(\d{4})">\d{4} 年（(\d+) 号）<\/h2>/g)];
  ok('官報は年ごとに区切られ（年代記）、年の号の数を足すと全体になる', heads.length > 0 && heads.reduce((a, m) => a + Number(m[2]), 0) === items.length);
  const first = items.find((it) => it.no === 1);
  ok('国の仕組みが挙げる「官報第 1 号」は、基本法と十則を定めた布告である', read('INSTITUTIONS.md').includes('基本法と十則を定めた布告は、官報第 1 号です。') && first.text.startsWith('建国。基本法と十則を定め'));
}

console.log('\n31. 暦の iCalendar');
{
  const ics = read('site/calendar.ics');
  const rows = read('CALENDAR.md').split('\n').filter((l) => /^\| \d+ 月 \d+ 日 \|/.test(l));
  const lines = ics.split('\r\n');
  ok('行は CRLF で区切られ、どの行も 75 オクテット以下で、記念日（' + rows.length + ' 日）ごとに毎年くり返す終日の項目を持つ',
    !/[^\r]\n/.test(ics) && lines.every((l) => Buffer.byteLength(l) <= 75) && ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n') && ics.endsWith('END:VCALENDAR\r\n')
    && (ics.match(/BEGIN:VEVENT/g) || []).length === rows.length && (ics.match(/RRULE:FREQ=YEARLY/g) || []).length === rows.length && (ics.match(/TRANSP:TRANSPARENT/g) || []).length === rows.length
    && ics.includes('DTSTART;VALUE=DATE:20261107') && ics.includes('DTSTART;VALUE=DATE:20261108'));
  const unfolded = ics.replace(/\r\n /g, '');
  ok('どの項目も、創作の記念日で実在の祝日ではないと書き、text/calendar で配る',
    (unfolded.match(/実在の祝日ではありません。/g) || []).length === rows.length && JSON.parse(read('site/vercel.json')).headers.some((h) => h.source === '/calendar.ics' && h.headers[0].value === 'text/calendar; charset=utf-8'));
  const cal = read('CALENDAR.md');
  ok('祝日を足すのは王で、実在の祝日や実在の人の日を祝日にせず、誰にも義務を生じないと書く（日本語と英語）',
    cal.includes('- 実在の祝日や、実在の人の誕生日・命日を、祝日にしません。') && cal.includes('- 祝日を足しても、誰にも休みや義務を生じません。')
    && read('CALENDAR.en.md').includes('- Real public holidays and the birthdays or death days of real people are not made days of the kingdom.'));
}

console.log('\n32. 物語・言葉・仕組み・紹介・遊び・しるし');
{
  const press = read('site/press.html'), knights = B.population(), dubbed = B.tableRows('KNIGHTS.md').length, items = B.gazetteItems().length;
  ok('紹介の事実の表は、正誤表・名簿・官報・頁の元から数える（版図 ' + B.domain() + '、人口 ' + knights + '、官報 ' + items + '、頁 ' + B.SOURCES.length + '）',
    press.includes('<td>版図（王の正誤表の誤り）</td><td>' + B.domain() + ' 件</td>') && press.includes('<td>人口（正誤表騎士団の騎士）</td><td>' + knights + ' 人</td>')
    && press.includes('<td>官報</td><td>' + items + ' 号</td>') && press.includes('<td>頁（日本語と英語）</td><td>' + B.SOURCES.length + '</td>') && press.includes('<td>建国の日</td><td>' + B.FOUNDED + '</td>')
    && read('README.md').includes('―― 騎士王ネモ一世　' + B.FOUNDED.replace(/^(\d+)-(\d+)-(\d+)$/, (m, y, mo, d) => y + '年' + Number(mo) + '月' + Number(d) + '日')));
  const census = [...press.matchAll(/<tr><td>(\d{4})<\/td><td>(\d+)<\/td><td>(\d+)<\/td><td>(\d+)<\/td><td>(\d+)<\/td><\/tr>/g)];
  ok('年ごとの国勢の表を足すと、正誤・叙任・官報の全体になる', census.length > 0 && census.reduce((a, m) => a + Number(m[2]), 0) === B.domain()
    && census.reduce((a, m) => a + Number(m[3]), 0) === dubbed && census.reduce((a, m) => a + Number(m[4]), 0) === items && Number((census[census.length - 1] || [])[5]) === B.population(census.length ? census[census.length - 1][1] : '0'));
  {
    const paras = (t, h) => { const i = t.indexOf('\n## ' + h + '\n'); const j = t.indexOf('\n## ', i + 5); return i < 0 ? [] : t.slice(i + h.length + 5, j < 0 ? undefined : j).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean); };
    const pj = paras(read('PRESS.md'), '添える文'), pe = paras(read('PRESS.en.md'), 'Sentences to add');
    const mj = /^紹介には、次の([一二三四五])つの段落を添えます。$/.exec(pj[0] || ''), me = /^An introduction carries these (one|two|three|four|five) passages?\.$/.exec(pe[0] || '');
    const nj = mj ? ' 一二三四五'.indexOf(mj[1]) : -1, ne = me ? ['', 'one', 'two', 'three', 'four', 'five'].indexOf(me[1]) : -2;
    ok('紹介に添える段落の数（' + (pj.length - 1) + '）が、文に書いた数と同じ（日本語と英語）', nj > 0 && nj === pj.length - 1 && ne === pe.length - 1 && nj === ne, mj ? mj[1] : '数が見つからない');
  }
  ok('紹介に添える文は、創作であることと、運営者のほかの活動と関係がないことを書く（日本語と英語）',
    read('PRESS.md').includes('これは創作であり、遊びです。ヌスクァマは国家ではなく、ここで贈る騎士の呼び名は、勲章・栄典・騎士の位ではなく、法的な効力もありません。') && !read('PRESS.md').includes('ここで授ける称号') && read('PRESS.md').includes('ヌスクァマは遊びの創作です。運営者のほかの活動とは関係がありません。')
    && read('PRESS.en.md').includes('Nusquama is a playful fiction. It has no connection with the operator\'s other activities.'));
  const inst = read('INSTITUTIONS.md');
  const sec = (h) => { const i = inst.indexOf('\n## ' + h + '\n'); return i < 0 ? '' : inst.slice(i + 1, inst.indexOf('\n## ', i + 5) < 0 ? undefined : inst.indexOf('\n## ', i + 5)); };
  ok('国の仕組みが、凍結・解散・終わりの言葉・十年の見通しを持ち、解散は求めに応じる期間を 30 日以上置き、リポジトリを消さない',
    ['凍結', '解散', '終わりの言葉', '十年の見通し', '恩赦', '改めるとき'].every((h) => sec(h)) && sec('解散').includes('少なくとも 30 日') && sec('解散').includes('リポジトリは消さず')
    && sec('十年の見通し').includes('- 土地・通貨・旅券・証書・物は作りません。'));
  const R = require('../tools/review.js');
  const bullets = sec('年一回の総点検').split('\n').filter((l) => l.startsWith('- '));
  const wf = read('.github/workflows/review.yml');
  ok('年一回の総点検は、建国の日に issue を開き、本文は国の仕組みの箇条（' + bullets.length + ' 項）そのまま。同じ年に二度開かない',
    /cron: '17 0 7 11 \*'/.test(wf) && wf.includes('node tools/review.js') && wf.includes('grep -qxF') && /issues: write/.test(wf)
    && bullets.length >= 5 && bullets.every((b) => R.body('2026').includes('- [ ] ' + b.slice(2))) && R.body('2026').startsWith('> これは創作であり、遊びです。'));
  const lex = read('LEXICON.md');
  ok('国の言葉は、正誤表の島の名のもとの語（' + B.KINDS.length + '）を持ち、誤りを含む二文をラテン語に移さない',
    ['factum', 'verbum', 'lex', 'finis', 'littera', 'numerus'].every((w) => lex.includes('| ' + w + ' |')) && !/Morus|Thomas|Utopia|locus/i.test(lex.slice(lex.indexOf('## 建国の宣言のラテン語')))
    && lex.includes('辞書では確かめていません'));
  const flag = read('assets/flag.svg'), sym = read('SYMBOLS.md');
  const r = [...flag.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map((m) => m.slice(1).map(Number));
  ok('国旗の作図の数は、国旗の画像の座標そのまま（黄金比の矩形・切り出す正方形・角石）',
    r.some(([x, y, w, h]) => x === 183 && y === 155 && w === 534 && h === 330) && sym.includes('左上の角は (183, 155)') && sym.includes('横 534、縦 330')
    && ['330', '204', '126', '77.9', '48.1', '29.8'].every((v) => r.some(([, , w]) => w.toFixed(1).replace(/\.0$/, '') === v || String(w) === v)) && sym.includes('330、204、126、77.9、48.1、29.8')
    && r.filter(([, y, w]) => y === 99 && w === 24).length === 3 && sym.includes('上の端は 99'));
  const emblemColors = [...new Set((read('assets/emblem.svg').match(/#[0-9a-f]{6}/gi) || []).map((c) => c.toLowerCase()))];
  ok('国の色の表が、国章の色（' + emblemColors.length + ' 色）をすべて挙げ、商標に出願しないと書く', emblemColors.every((c) => sym.includes('`' + c + '`'))
    && sym.includes('運営者は、国の名・国章・国旗を、商標として出願しません。') && sym.includes('国旗と版図の地図も、文と国章と同じく CC BY 4.0 です。'));
  ok('叙任の規程が、騎士の呼び方に飾りの語を足さないと書く（日本語と英語）', read('policies/knighting.md').includes('呼ぶときは「騎士 アカウント名」とし、ほかの呼び名や飾りの語を足しません。')
    && read('policies/knighting.en.md').includes('with no other title or adornment added.'));
  const play = read('PLAY.md');
  const listIn = (h) => { const i = play.indexOf('\n## ' + h + '\n'); const j = play.indexOf('\n## ', i + 5); return play.slice(i, j < 0 ? undefined : j).split('\n').filter((l) => /^\d+\. /.test(l)); };
  const tri = B.KINDS.find((k) => k.shape === 'triangle');
  ok('遊びの問いと答えの数がそろい、答えが国の決まりと合う（地図の三角形・正誤の日）',
    listIn('誤り探しの練習').length === listIn('練習の答え').length && listIn('国の仕組みの問い').length === listIn('問いの答え').length && listIn('問いの答え').length === 10
    && listIn('問いの答え')[9].startsWith('10. ' + tri.ja + '（') && listIn('問いの答え')[8].startsWith('9. 11 月 8 日') && read('CALENDAR.md').includes('| 11 月 8 日 | 正誤の日 |'));
}

console.log('\n33. 頁の形（読み上げと印刷）');
{
  const html = walk(path.join(ROOT, 'site')).filter((f) => f.endsWith('.html'));
  const bad = [];
  for (const f of html) {
    const t = read('site/' + f);
    const main = (/<main id="main">([\s\S]*)<\/main>/.exec(t) || [])[1] || '';
    const levels = [...main.matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]));
    if (!/<html lang="(ja|en)">/.test(t)) bad.push(f + '：lang');
    if ((t.match(/<h1[ >]/g) || []).length !== 1) bad.push(f + '：h1');
    if (levels.some((l, i) => i > 0 && l > levels[i - 1] + 1)) bad.push(f + '：見出しの段を飛ばす');
    if ((t.match(/<img /g) || []).length !== (t.match(/<img [^>]*alt="[^"]*"/g) || []).length) bad.push(f + '：alt');
    if ((main.match(/<svg /g) || []).length !== (main.match(/<svg [^>]*aria-labelledby="(\w+)"[^>]*>\s*<title id="\1">/g) || []).length) bad.push(f + '：svg の題');
    if (f.endsWith('.en.html') && /<p>[^<]*[a-z][.?!]["”)]?[A-Z][a-z]/.test(main.replace(/<a [^>]*>|<\/a>/g, ''))) bad.push(f + '：英文の文がつながっている');
  }
  ok('どの頁（' + html.length + '）も lang と h1 を一つ持ち、見出しの段を飛ばさず、画像に alt、図に題があり、英文の文と文の間が空く', bad.length === 0, bad.slice(0, 8).join(' / '));
  ok('印刷のときは、案内と下の欄を隠し、外へのリンクの所在を書き出す', /@media print \{[^}]*\.skip, footer ul/.test(read('site/index.html')) && read('site/index.html').includes('content: " <" attr(href) ">"'));
}

console.log('\n34. 条文の引用と、規程の外の行い');
{
  const crypto = require('crypto');
  const conf = JSON.parse(read('verification/statutes.json'));
  const texts = JSON.parse(read('verification/statutes-texts.json'));
  const prim = JSON.parse(read('verification/sources.json'));
  const raw = JSON.parse(read('verification/sources-raw.json'));
  const unhtml = (x) => x.replace(/<br>\n?/g, ' ').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  // 引く日本の条文は、見張りが記した文そのもの（SHA-256 が記した値と同じ）。
  const badHash = conf.statutes.filter((e) => !texts[e.name + ' ' + e.label] || crypto.createHash('sha256').update(texts[e.name + ' ' + e.label], 'utf8').digest('hex') !== e.sha256).map((e) => e.name + ' ' + e.label);
  ok('引く日本の条文（' + conf.statutes.length + '）は、見張りが記した値と同じ文', badHash.length === 0, badHash.join(' / '));
  // 外国の一次資料の引用は、取り寄せた文にそのまま現れる（閉じ括弧と句読点の前の空白だけを詰める）。
  const squeeze = (x) => x.replace(/ ([).,;])/g, '$1');
  // 窓（法令・条約と国の機関の文）か、抜き出した箇所（それ以外の文。引いた箇所と検査が拠る箇所だけ）に現れ、
  // 引用に記した全文の SHA-256 が、いま取り寄せた全文の SHA-256 と同じ。取り寄せ直して文が変わっていれば落ちる。
  const badQuote = Object.entries(prim.sources).filter(([k, v]) => !raw.sources[v.from] || !(raw.sources[v.from].windows || []).concat(raw.sources[v.from].spans || []).some((w) => squeeze(w).includes(v.quote))
    || !/^[0-9a-f]{64}$/.test(v.sha256_full || '') || raw.sources[v.from].sha256_full !== v.sha256_full).map(([k]) => k);
  ok('外国の一次資料の引用（' + Object.keys(prim.sources).length + '）は、取り寄せた文にそのまま現れ、記した全文の SHA-256 が取り寄せた全文と同じで、取り寄せた日が頁の断りと同じ',
    badQuote.length === 0 && prim.fetched === raw.fetched && read('policies/legality.md').includes(prim.fetched + ' に取り寄せた文から引き') && read('policies/legality.en.md').includes('fetched on ' + prim.fetched), badQuote.join(' / '));
  // 見出しに挙げた条は、その節の終わりにすべて引く。英語の頁も同じ印を持つ。
  const leg = read('policies/legality.md'), legEn = read('policies/legality.en.md');
  const marks = (t) => [...t.matchAll(/<!-- 条文 (.+?) -->/g)].map((m) => m[1]);
  const missing = [];
  for (const sec of leg.split('\n### ').slice(1)) {
    const head = sec.split('\n')[0];
    const cited = ((/（([^）]*第[^）]*)）/.exec(head) || [])[1] || '').split('、').filter((x) => /第/.test(x)).flatMap((part) => {
      const m = /^(.+?)(第.+)$/.exec(part);
      const pieces = m[2].split('・');
      return pieces.every((x) => /^第.+条(?:の\d+)?$/.test(x)) ? pieces.map((x) => m[1] + ' ' + x) : [m[1] + ' ' + m[2]];
    });
    const quoted = marks(sec.split('\n## ')[0]).join('、').split('、');
    for (const c of cited) if (!quoted.includes(c)) missing.push(c);
  }
  ok('見出しに挙げた条は、その節の終わりにすべて引き、英語の頁も同じ印を持つ', missing.length === 0 && marks(leg).join('|') === marks(legEn).join('|') && marks(leg).length >= 16, missing.join(' / '));
  // 生成された頁の引用は、記した文と同じ（行を改めただけ）。2026-11-16 から、適法性の説明は頁を分けて作るので、分けた頁をすべて合わせて見る（検査 87）。
  const page = B.legalityParts().map((x) => read('site/' + B.legalityFile(x.n))).join('\n');
  const blocks = [...page.matchAll(/<summary>条文　(.+?)<\/summary><blockquote lang="ja"><p>([\s\S]*?)<\/p><\/blockquote>/g)];
  const badPage = blocks.filter(([, k, b]) => unhtml(b) !== texts[unhtml(k)]).map(([, k]) => k);
  const foreign = [...page.matchAll(/<summary>原文　[\s\S]*?<blockquote lang="(?:en|it)"><p>([\s\S]*?)<\/p><\/blockquote>/g)].map((m) => unhtml(m[1]));
  const allKeys = marks(leg).join('、').split('、');
  ok('生成された頁は、日本の条文（' + blocks.length + '）と外国の文（' + foreign.length + '）を、記した文のまま引く',
    badPage.length === 0 && blocks.length + foreign.length === allKeys.length && foreign.every((q) => Object.values(prim.sources).some((v) => v.quote === q)), badPage.join(' / '));
  // 規程の外の行いの表と、責任の文。
  const rowsIn = (t, h) => { const i = t.indexOf('\n## ' + h + '\n'); const j = t.indexOf('\n## ', i + 5); return t.slice(i, j).split('\n').filter((l) => /^\| [^-]/.test(l)).length - 1; };
  const nJa = rowsIn(leg, '規程の外で、要件に近づく行い'), nEn = rowsIn(legEn, 'Acts outside the rules that come near a law\'s elements');
  ok('規程の外で要件に近づく行いの表（' + nJa + ' 行）が日本語と英語でそろい、責任は行った本人にあり、法令が運営者に責任を負わせる場合を除かない',
    nJa >= 8 && nJa === nEn
    && leg.includes('規程に反して、または規程の外で行われた行いの責任は、行った本人にあります。') && leg.includes('ただし、法令が運営者に責任を負わせる場合は、この限りではありません')
    && legEn.includes('The responsibility for an act done against the rules, or outside them, lies with the person who did it.') && legEn.includes('This does not apply where the law makes the operator responsible')
    && read('policies/disclaimer.md').includes('運営者は、法令が責任を負わせる場合を除き、そうした行いについて責任を負いません。')
    && read('policies/disclaimer.en.md').includes('Except where the law makes the operator responsible, the operator is not responsible for such acts.'));
}

console.log('\n35. 法令の引用は、すべて取り寄せた条文に拠る');
{
  // 日本語の頁が挙げる「〇〇法第N条」「同法第N条」を拾い、見張りの表（verification/statutes.json）にあることを確かめる。
  // 外国の条約・法令の条は、選んだ一次資料（verification/sources.json）にあることを確かめる。
  // 無い条を挙げれば落ちる。言語モデルが条を作り出したときに、ここで止める。
  const conf = JSON.parse(read('verification/statutes.json'));
  const prim = JSON.parse(read('verification/sources.json'));
  const have = new Set(conf.statutes.map((e) => e.name + ' ' + e.article.replace('_', 'の')));
  const laws = [...new Set(conf.statutes.map((e) => e.name))].sort((a, b) => b.length - a.length);
  const files = walk(ROOT).filter((f) => f.endsWith('.md') && !f.endsWith('.en.md') && !f.startsWith('site/') && !f.startsWith('node_modules/'));
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('(同法施行規則|同法施行令|同法|' + laws.map(esc).join('|') + '|[一-龥]+法)((?:第[0-9]+条(?:の[0-9]+)?(?:第[0-9]+項)?(?:第[0-9]+号)?[・、]?)+)', 'g');
  const cited = new Map();
  for (const f of files) {
    let last = null;
    for (const m of read(f).matchAll(re)) {
      let law = m[1];
      if (law === '同法') law = last;
      else if (law.startsWith('同法施行')) law = (last || '').replace(/施行(令|規則)$/, '') + law.slice(2);
      else last = law;
      for (const a of m[2].matchAll(/第([0-9]+)条(?:の([0-9]+))?/g)) {
        const k = law + ' ' + a[1] + (a[2] ? 'の' + a[2] : '');
        if (!cited.has(k)) cited.set(k, new Set());
        cited.get(k).add(f);
      }
    }
  }
  const missing = [...cited.keys()].filter((k) => !have.has(k));
  ok('日本語の頁が挙げる日本の法令の条（' + cited.size + '）は、すべて見張りの表にある', missing.length === 0 && cited.size >= 40,
    missing.map((k) => k + '（' + [...cited.get(k)].join('・') + '）').join(' / '));
  // 外国の条：GDPR・モンテビデオ条約・イタリアの 1951 年法律第 178 号。
  const keys = Object.keys(prim.sources).map((k) => k.replace(/\s+/g, ''));
  const foreign = [];
  for (const f of files) {
    const t = read(f).replace(/<!--[\s\S]*?-->/g, '');
    for (const m of t.matchAll(/(GDPR|モンテビデオ条約|条約|法律第 ?178 ?号) ?第 ?([0-9]+) ?条( ?第 ?[0-9]+ ?項)?/g)) {
      const name = m[1] === '条約' ? 'モンテビデオ条約' : m[1].replace(/\s+/g, '');
      foreign.push([f, (name + '第' + m[2] + '条' + (m[3] || '')).replace(/\s+/g, '')]);
    }
  }
  const strayForeign = foreign.filter(([, k]) => !keys.some((x) => x.endsWith(k) || x === k));
  ok('日本語の頁が挙げる外国の条（' + foreign.length + ' か所）は、すべて取り寄せた一次資料にある', strayForeign.length === 0 && foreign.length >= 4,
    strayForeign.map(([f, k]) => k + '（' + f + '）').join(' / '));
}

console.log('\n36. GitHub で読んでもリンクが切れない');
{
  // Markdown の相対のリンクは、リポジトリの中のファイルを指す。GitHub で開くと、そのまま辿れる。
  const files = walk(ROOT).filter((f) => f.endsWith('.md') && !f.startsWith('site/') && !f.startsWith('node_modules/'));
  const broken = [];
  let n = 0;
  for (const f of files) {
    const t = read(f).replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
    for (const m of t.matchAll(/\]\(([^)\s]+)\)/g)) {
      const u = m[1];
      if (/^([a-z]+:|#|\/\/)/.test(u)) continue;
      n++;
      const p = decodeURIComponent(u.split('#')[0]);
      if (p && !fs.existsSync(path.join(ROOT, path.dirname(f), p))) broken.push(f + ' → ' + u);
    }
  }
  ok('Markdown の相対のリンク（' + n + '）は、どれもリポジトリの中のファイルを指す', broken.length === 0 && n > 200, broken.slice(0, 8).join(' / '));
}

console.log('\n37. 種類と状態の札（README だけ）、娯楽の創作だという断り（トップ）');
{
  const readme = read('README.md');
  const lines = readme.split('\n');
  const h = lines.findIndex((l) => l.startsWith('# '));
  const next = lines.slice(h + 1).find((l) => l.trim());
  const LABEL = '種類：エンターテインメント　状態：運営中';
  ok('README の題のすぐ下に、種類と状態の札がある（' + LABEL + '）', h === 0 && next === LABEL && B.LABEL === LABEL, next);
  /* 札は GitHub で読む人のためのもの。サイトでは頁の上の欄と最初の画面が同じ役を務めるので、どの頁にも出さない。 */
  const shown = walk(path.join(ROOT, 'site')).filter((f) => f.endsWith('.html') && read('site/' + f).includes(LABEL));
  ok('種類と状態の札は、サイトのどの頁にも出さない', shown.length === 0, shown.slice(0, 8).join(', '));
  const top = readme.slice(0, readme.indexOf('\n## '));
  const JA = '> ヌスクァマは、娯楽のために作った架空の国です。学術の研究ではなく、研究の成果を示すものでもありません。';
  const EN = '> English: This is a work of fiction, made for entertainment. Nusquama is an imaginary kingdom. It is not a state, and it is not academic research.';
  ok('トップの冒頭の断りが、娯楽の創作で研究ではないことを日本語と英語で書き、英語の段落に lang を付ける',
    top.includes(JA) && top.includes(EN) && top.indexOf(JA) < top.indexOf('](policies/terms.md)')
    && read('site/index.html').includes('<p lang="en">' + EN.slice(2) + '</p></blockquote>'));
}

console.log('\n38. 遊びの季節の問い');
{
  const subs = (t, h) => {
    const i = t.indexOf('\n## ' + h + '\n'); if (i < 0) return [];
    const j = t.indexOf('\n## ', i + 5);
    return t.slice(i, j < 0 ? undefined : j).split('\n### ').slice(1).map((b) => ({ head: b.split('\n')[0], n: b.split('\n').filter((l) => /^\d+\. /.test(l)).length }));
  };
  const cal = (f) => read(f).split('\n').filter((l) => /^\| \d+ (月 \d+ 日|[A-Z][a-z]+) \|/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  const pj = read('PLAY.md'), pe = read('PLAY.en.md');
  const qj = subs(pj, '季節の問い'), aj = subs(pj, '季節の問いの答え'), qe = subs(pe, 'Seasonal questions'), ae = subs(pe, 'Answers to the seasonal questions');
  const wantJ = cal('CALENDAR.md').map(([d, n]) => n + '（' + d + '）'), wantE = cal('CALENDAR.en.md').map(([d, n]) => n + ' (' + d + ')');
  ok('季節の問いは、暦の記念日（' + wantJ.length + ' 日）ごとに一つずつ節を持ち、問いと答えの数がそろう（日本語と英語）',
    wantJ.length > 0 && JSON.stringify(qj.map((x) => x.head)) === JSON.stringify(wantJ) && JSON.stringify(aj.map((x) => x.head)) === JSON.stringify(wantJ)
    && JSON.stringify(qe.map((x) => x.head)) === JSON.stringify(wantE) && JSON.stringify(ae.map((x) => x.head)) === JSON.stringify(wantE)
    && qj.every((x, i) => x.n > 0 && x.n === aj[i].n && x.n === qe[i].n && x.n === ae[i].n),
    qj.map((x) => x.head + ':' + x.n).join(', '));
  ok('季節の問いの答えが拠る文が、国の頁に残っている（国是・十年の見通し・総点検・最初の誤り・単位・恩赦）',
    read('README.md').includes('**国是**：Errata servo, me ipsum rego.') && pj.includes('2. Errata servo, me ipsum rego.')
    && read('INSTITUTIONS.md').includes('2036 年 11 月 7 日に、この見通しと実際を比べて、官報に載せます。') && read('INSTITUTIONS.md').includes('毎年 11 月 7 日（建国の日）に、点検の issue が自動で開きます。')
    && read('STORY.md').includes('それは、国の名の由来についての誤りでした。') && read('SYMBOLS.md').includes('版図の広さは「誤」で数えます。王の正誤表の一件が一誤です。')
    && read('INSTITUTIONS.md').includes('そのため、恩赦を求めると、版図はかえって一区画広がります。'));
  const practice = { 'PLAY.md': ['1. 一週間は八日である。', '2. 水は、1 気圧のもとで、およそ 50 ℃ で沸騰する。', '3. 平面の三角形の内角の和は 360 度である。', '4. この文には誤字がありまさん。', '5. ヌスクァマの騎士の位は三つある。'],
    'PLAY.en.md': ['1. A week has eight days.', '2. At a pressure of one atmosphere, water boils at about 50 °C.', '3. The angles of a triangle in a plane add up to 360 degrees.', '4. There are no speling mistakes in this sentence.', '5. The knights of Nusquama have three ranks.'] };
  const fixed = Object.entries(practice).flatMap(([f, l]) => l.filter((x) => !read(f).includes('\n' + x + '\n')).map((x) => f + '：' + x));
  ok('誤り探しの練習の文は、わざと置いた誤りを残している（日本語と英語、直さない）', fixed.length === 0, fixed.join(' / '));
}

console.log('\n39. 官報の月ごとの合本（号は振り直さない）');
{
  const items = B.gazetteItems(), months = B.gazetteMonths();
  const g = read('site/gazette.html'), ge = read('site/gazette.en.html');
  const seen = [];
  const bad = [];
  for (const m of months) {
    const want = items.filter((x) => x.date.startsWith(m)).map((x) => x.no).sort((a, b) => a - b);
    for (const en of [false, true]) {
      const f = 'site/monthly/' + m + (en ? '.en' : '') + '.html';
      if (!fs.existsSync(path.join(ROOT, f))) { bad.push(f + ' がない'); continue; }
      const t = read(f);
      const got = [...t.matchAll(en ? /<a href="\.\.\/gazette\/(\d+)\.en\.html">No\. (\d+)<\/a>/g : /<a href="\.\.\/gazette\/(\d+)\.html">第 (\d+) 号<\/a>/g)];
      if (got.some((x) => x[1] !== x[2])) bad.push(f + '：号の名と所在が食い違う');
      if (JSON.stringify(got.map((x) => Number(x[1]))) !== JSON.stringify(want)) bad.push(f + '：号の並び');
      if (!t.includes('<p class="notice">' + (en ? B.NOTICE_EN : B.NOTICE) + '</p>')) bad.push(f + '：断り');
      if (!t.includes(en ? 'they are not renumbered' : '合本のために振り直しません。')) bad.push(f + '：振り直さない旨');
      if (!(en ? ge : g).includes('<a href="monthly/' + m + (en ? '.en' : '') + '.html">')) bad.push(f + '：官報の頁から指していない');
    }
    seen.push(...want);
  }
  ok('月ごとの合本（' + months.length + ' 月）は、その月の号だけを古い順に、一号ごとの頁と同じ番号で載せ、官報の頁から指される（日本語と英語）', months.length > 0 && bad.length === 0, bad.join(' / '));
  ok('合本の号を合わせると、号は 1 から ' + items.length + ' まで欠けず重ならない。合本の数は月の数の二倍', JSON.stringify(seen.slice().sort((a, b) => a - b)) === JSON.stringify(items.map((x) => x.no).sort((a, b) => a - b))
    && fs.existsSync(path.join(ROOT, 'site', 'monthly')) && fs.readdirSync(path.join(ROOT, 'site', 'monthly')).length === 2 * months.length);
  const rows = [...g.matchAll(/<tr><td><a href="monthly\/(\d{4}-\d{2})\.html">[^<]+<\/a><\/td><td>(\d+)<\/td>/g)];
  ok('官報の頁の合本の表の号の数は、月ごとに数えたものと同じで、足すと全体になる', rows.length === months.length && rows.every(([, m, n]) => Number(n) === items.filter((x) => x.date.startsWith(m)).length)
    && rows.reduce((a, r) => a + Number(r[2]), 0) === items.length);
  ok('一号ごとの頁は、その号の月の合本を指す', items.every((x) => read('site/gazette/' + x.no + '.html').includes('<a href="../monthly/' + x.date.slice(0, 7) + '.html">')
    && read('site/gazette/' + x.no + '.en.html').includes('<a href="../monthly/' + x.date.slice(0, 7) + '.en.html">')));
}

console.log('\n40. 年ごとの版図を並べて比べる頁');
{
  const E = B.errataEntries(), years = B.errataYears();
  const vb = (t) => (/viewBox="([^"]+)"/.exec(t) || [])[1];
  const now = vb(read('site/territory.svg'));
  const bad = [];
  for (const en of [false, true]) {
    const t = read('site/territory-years' + (en ? '.en' : '') + '.html');
    const svgs = [...t.matchAll(/<svg [^>]*viewBox="([^"]+)"[^>]*aria-labelledby="ty(\d{4})">([\s\S]*?)<\/svg>/g)];
    if (JSON.stringify(svgs.map((m) => m[2])) !== JSON.stringify(years)) bad.push((en ? 'en' : 'ja') + '：年の並び');
    for (const [, box, y, body] of svgs) {
      const n = E.filter((e) => e.date.slice(0, 4) <= y).length;
      if (box !== now) bad.push(y + '：縮尺がいまの地図と違う');
      if ((body.match(/fill="#c9a227"/g) || []).length !== n) bad.push(y + '：区画の数');
      if (!t.includes('<a href="territory-' + y + '.svg">territory-' + y + '.svg</a>')) bad.push(y + '：年の地図へのリンク');
    }
    if (!t.includes('<p class="notice">' + (en ? B.NOTICE_EN : B.NOTICE) + '</p>')) bad.push('断り');
  }
  ok('年ごとの版図の頁は、どの年（' + years.length + ' 年）の地図も、いまの地図と同じ縮尺で、その年の終わりまでの件数だけの区画を描く（日本語と英語）', bad.length === 0, bad.join(' / '));
  const wide = B.territorySvg(3, { frame: 40 }), own = B.territorySvg(3);
  ok('同じ縮尺の枠は、件数の少ない年の地図を小さく描く（枠の幅は件数の多いほうに合う）', vb(wide) === vb(B.territorySvg(40)) && vb(own) !== vb(wide) && (wide.match(/fill="#c9a227"/g) || []).length === 3);
  ok('国のしるしと正誤表の頁が、年ごとの版図の頁を指す', read('SYMBOLS.md').includes('[年ごとの版図](site/territory-years.html)') && read('SYMBOLS.en.md').includes('(site/territory-years.en.html)')
    && read('site/errata.html').includes('<a href="territory-years.html">') && read('site/errata.en.html').includes('<a href="territory-years.en.html">'));
}

console.log('\n41. 建国の物語の章ごとの頁（文に手を入れない）');
{
  const bad = [];
  let total = 0;
  for (const en of [false, true]) {
    const src = read(en ? 'STORY.en.md' : 'STORY.md');
    const ch = B.storyChapters(en);
    total = ch.length;
    if (ch.length !== (src.match(/^## /gm) || []).length || src.slice(src.indexOf('\n## ') + 1).trim() !== ch.map((c) => c.text).join('\n\n')) bad.push((en ? 'en' : 'ja') + '：章を合わせても元の文にならない');
    for (const c of ch) {
      const f = 'site/story/' + c.n + (en ? '.en' : '') + '.html';
      if (!fs.existsSync(path.join(ROOT, f))) { bad.push(f + ' がない'); continue; }
      const main = ((/<main id="main">([\s\S]*)<\/main>/.exec(read(f)) || [])[1] || '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      const lines = c.text.split('\n').filter((l) => l.trim()).map((l) => l.replace(/^## /, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'));
      const miss = lines.filter((l) => !main.includes(l));
      if (miss.length) bad.push(f + '：' + miss[0]);
      if (!read(f).includes('<h2>' + c.heading + '</h2>') || !read(f).includes('<p class="notice">' + (en ? B.NOTICE_EN : B.NOTICE) + '</p>')) bad.push(f + '：見出しか断り');
      if (!read('site/story' + (en ? '.en' : '') + '.html').includes('<a href="story/' + c.n + (en ? '.en' : '') + '.html">' + c.heading + '</a>')) bad.push(f + '：目次から指していない');
    }
  }
  ok('物語の章（' + total + ' 章）は、元の文の節をそのまま一頁ずつに収め、物語の頁の目次から指される（日本語と英語）',
    total > 0 && bad.length === 0 && fs.existsSync(path.join(ROOT, 'site', 'story')) && fs.readdirSync(path.join(ROOT, 'site', 'story')).length === 2 * total, bad.join(' / '));
}

console.log('\n42. しるしの作図の頁（手順の文は国のしるしから、図は画像の要素から）');
{
  const all = (rel) => [...read(rel).matchAll(/<(rect|polygon) [^>]*\/>/g)].map((m) => m[0]);
  const fg = B.flagGroups(), eg = B.emblemGroups();
  const covers = (gs, rel) => gs.groups.every((g) => g.length > 0) && JSON.stringify(gs.groups.flat().map((e) => e.raw).sort()) === JSON.stringify(all(rel).sort());
  ok('国旗の要素は五つの組に、国章の要素は四つの組に、欠けず重ならずに分かれる', covers(fg, 'assets/flag.svg') && covers(eg, 'assets/emblem.svg') && fg.groups.length === 5 && eg.groups.length === 4);
  const COLORS = ['#14213d', '#c9a227', '#e8cf74', '#0b1428'];
  const bad = [];
  for (const en of [false, true]) {
    const t = read('site/symbols-construction' + (en ? '.en' : '') + '.html');
    const steps = [...t.matchAll(/<svg [^>]*aria-labelledby="([fe])s(\d+)">[\s\S]*?<\/svg>/g)];
    const sym = en ? 'SYMBOLS.en.md' : 'SYMBOLS.md';
    const nf = B.listIn(sym, en ? 'How the flag is drawn' : '国旗の作図').length, ne = B.listIn(sym, en ? 'How the emblem is drawn' : '国章の作図').length;
    if (steps.filter((m) => m[1] === 'f').length !== nf || steps.filter((m) => m[1] === 'e').length !== ne) bad.push((en ? 'en' : 'ja') + '：手順の図の数');
    const last = (k, n) => (steps.find((m) => m[1] === k && Number(m[2]) === n) || [''])[0];
    if (JSON.stringify(all('assets/flag.svg').sort()) !== JSON.stringify([...last('f', nf).matchAll(/<(rect|polygon) [^>]*\/>/g)].map((m) => m[0]).sort())) bad.push('国旗の最後の図が国旗の画像と違う');
    if (JSON.stringify(all('assets/emblem.svg').sort()) !== JSON.stringify([...last('e', ne).matchAll(/<(rect|polygon) [^>]*\/>/g)].map((m) => m[0]).sort())) bad.push('国章の最後の図が国章の画像と違う');
    const main = (/<main id="main">([\s\S]*)<\/main>/.exec(t) || [])[1] || '';
    if (/<text|font-family/.test(main) || [...new Set((main.match(/#[0-9a-f]{6}/gi) || []).map((c) => c.toLowerCase()))].some((c) => !COLORS.includes(c))) bad.push('国章の色のほかの色か文字');
    for (const l of B.listIn(sym, en ? 'How the flag is drawn' : '国旗の作図').concat(B.listIn(sym, en ? 'How the emblem is drawn' : '国章の作図'))) if (!t.includes(l.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'))) bad.push('手順の文：' + l.slice(0, 20));
    const swatches = (t.match(/<span class="swatch">/g) || []).length, tiles = (t.match(/<span class="tile">/g) || []).length;
    const colorRows = read(sym).split('\n').filter((l) => /^\| [^|]+ \| `#[0-9a-f]{6}` \|/.test(l)).length;
    if (swatches !== colorRows || colorRows !== COLORS.length || tiles !== B.KINDS.length) bad.push('色（' + swatches + '）か区画（' + tiles + '）の数');
    if (!t.includes('<p class="notice">' + (en ? B.NOTICE_EN : B.NOTICE) + '</p>')) bad.push('断り');
  }
  ok('作図の頁は、手順ごとに図を一つ持ち、最後の図は画像そのもので、国の色（' + COLORS.length + '）と区画の形（' + B.KINDS.length + '）を挙げ、文字を描かない（日本語と英語）', bad.length === 0, bad.join(' / '));
  const em = read('assets/emblem.svg');
  const r = [...em.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"([^>]*)\/>/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]), a: m[5] }));
  const golden = r.filter((q) => /stroke="#e8cf74"/.test(q.a));
  const gx = Math.min(...golden.map((q) => q.x)), gy = Math.min(...golden.map((q) => q.y));
  const gw = Math.max(...golden.map((q) => q.x + q.w)) - gx, gh = Math.max(...golden.map((q) => q.y + q.h)) - gy;
  const stones = r.filter((q) => /fill="#c9a227"/.test(q.a) && q.w === q.h);
  const polys = [...em.matchAll(/<polygon points="([^"]+)"/g)].map((m) => m[1].split(' ').map((p) => p.split(',').map(Number)));
  const outer = polys[0], inner = polys[1], blade = polys.find((p) => p.length < 8);
  const nums = { vb: /viewBox="0 0 (\d+) (\d+)"/.exec(em).slice(1).join(','), corner: gx + ',' + gy, size: gw + ',' + gh, sides: golden.map((q) => String(q.w)).join('、'),
    stone: stones.length + ',' + [...new Set(stones.map((q) => q.w))].join('/') + ',' + [...new Set(stones.slice(1).map((q, i) => q.x - stones[i].x - stones[i].w))].join('/') + ',' + [...new Set(stones.map((q) => q.y))].join('/'), border: (inner[0][1] - outer[0][1]) + ',' + (inner[0][0] - outer[0][0]), point: Math.max(...blade.map((p) => p[1])) };
  const sj = read('SYMBOLS.md'), se = read('SYMBOLS.en.md');
  ok('国章の作図の数は、国章の画像の座標そのまま（枠・縁・黄金比の矩形・正方形・角石・切っ先）（日本語と英語）',
    nums.vb === '600,720' && nums.border === '20,20' && nums.corner === '120,112' && nums.size === '360,222.5' && nums.sides === '222.5、137.5、85、52.5、32.5、20.1' && nums.stone === '3,18,10,76' && nums.point === 632
    && sj.includes('横 600、縦 720 の枠') && sj.includes('太さ 20 の金の縁') && sj.includes('左上の角は (120, 112)') && sj.includes('横 360、縦 222.5') && sj.includes('正方形の辺は ' + nums.sides + ' と')
    && sj.includes('辺 18 の金の正方形（角石）を三つ、間を 10 空けて並べる。上の端は 76 に置く。') && sj.includes('切っ先は 632 に届く。')
    && se.includes('600 wide and 720 high') && se.includes('A gold border 20 thick') && se.includes('top-left corner at (120, 112)') && se.includes('360 wide and 222.5 high') && se.includes(nums.sides.replace(/、/g, ', '))
    && se.includes('sides of 18, 10 apart, their top edge at 76') && se.includes('The point reaches 632.'), JSON.stringify(nums));
  ok('国のしるしの頁が、作図の頁を指す（日本語と英語）', sj.includes('[しるしの作図](site/symbols-construction.html)') && se.includes('(site/symbols-construction.en.html)'));
}

console.log('\n43. ミクロネーションの界隈へ向けた英語の紹介');
{
  const para = (f, h) => { const t = read(f); const i = t.indexOf('\n## ' + h + '\n'); const j = t.indexOf('\n## ', i + 5); return i < 0 ? [] : t.slice(i + h.length + 5, j).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean); };
  const pj = para('PRESS.md', 'ミクロネーションの界隈へ向けた紹介'), pe = para('PRESS.en.md', 'For the micronation community');
  const d = B.FOUNDED.split('-').map(Number);
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  ok('紹介の文は、最初の文で創作だと断り、建国の日は FOUNDED と同じで、願い出の限りを規程と同じ言葉で書く（日本語と英語）',
    pj.length === 2 && pe.length === 2 && pj[1].startsWith('これは創作であり、') && pe[1].startsWith('This is a work of fiction,')
    && pj[1].includes(d[0] + ' 年 ' + d[1] + ' 月 ' + d[2] + ' 日に建国を宣した') && pe[1].includes('declared on ' + d[2] + ' ' + months[d[1] - 1] + ' ' + d[0])
    && pj[1].includes('2026-11-22 から、願い出ることができるのは、日本に住んでいて、願い出のときに日本にいる人に限ります。') && read('policies/knighting.md').includes('2026-11-22 から、願い出ることができるのは、日本に住んでいて、願い出のときに日本にいる人に限ります。')
    && pe[1].includes('only people who live in Japan and are in Japan when they apply may apply') && read('policies/terms.en.md').includes('only people who live in Japan and are in Japan when they apply may apply'));
  ok('紹介の文は、称号に効力がないこと、条約・称号の授け合い・金銭のやりとりをしないことを書き、交流の規程と合う',
    pj[1].includes('称号に法的な効力はなく') && pj[1].includes('条約を結ばず、称号を授け合わず、金銭のやりとりをしません。') && pe[1].includes('The titles have no legal effect')
    && pe[1].includes('Nusquama makes no treaties, gives no titles in exchange, and handles no money.') && read('policies/exchange.md').includes('- 交流は、挨拶と、互いの頁へのリンクに留めます。'));
}

console.log('\n44. 外のパッケージに頼らない');
{
  const { builtinModules } = require('module');
  /* playwright を読むのは、手で走らせるアイコンの作図と、CI の別の job で走らせるはみ出しの検査だけ。 */
  const ALLOW = { 'tools/icons.js': ['playwright'], 'verification/check_layout.js': ['playwright'] };
  const list = (dir, rel = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (['.git', 'node_modules', 'site'].includes(e.name) ? []
    : e.isDirectory() ? list(path.join(dir, e.name), rel + e.name + '/') : [rel + e.name]));
  const js = list(ROOT).filter((f) => /\.(c|m)?js$/.test(f));
  const bad = [];
  for (const f of js) {
    const t = read(f);
    const ids = [...t.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g), ...t.matchAll(/\bimport\s[^;'"]*?from\s+['"]([^'"]+)['"]/g), ...t.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
    for (const id of ids) if (!id.startsWith('.') && !builtinModules.includes(id.replace(/^node:/, '')) && !(ALLOW[f] || []).includes(id)) bad.push(f + '：' + id);
  }
  ok('どのスクリプト（' + js.length + '）も、Node.js に備わるモジュールとリポジトリの中のファイルだけを読む（playwright は、手で走らせる icons.js と、別の job の check_layout.js だけ）', js.length > 0 && bad.length === 0, bad.join(', '));
  const lock = ['package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'node_modules', '.npmrc', 'requirements.txt'].filter((f) => fs.existsSync(path.join(ROOT, f)));
  ok('package.json も lock のファイルも node_modules もない', lock.length === 0, lock.join(', '));
  const wfs = fs.readdirSync(path.join(ROOT, '.github', 'workflows'));
  const installs = wfs.flatMap((f) => read('.github/workflows/' + f).split('\n').filter((l) => /\b(npm|npx|yarn|pnpm|pip3?)\b/.test(l)).map((l) => f + '：' + l.trim()));
  const allowed = ['check.yml：npm install -g playwright@1.56.1', 'check.yml：npx playwright install --with-deps chromium', 'check.yml：run: NODE_PATH="$(npm root -g)" node verification/check_layout.js'];
  ok('ワークフローがパッケージを入れるのは、はみ出しの job の playwright（版を固める）だけ', installs.length === allowed.length && installs.every((l) => allowed.includes(l)), installs.filter((l) => !allowed.includes(l)).join(' / '));
}

console.log('\n45. ワークフローの権限は、要るものだけ');
{
  /* 書き込みが要る理由：issue へのコメントと issue を開く（issues）、PR を作る（pull-requests）、枝に push する（contents）。
   * ワークフローを足したら、ここに足す。権限を広げるときも、ここを直す。 */
  const PERM = {
    'check.yml': { contents: 'read' },
    /* 突き合わせの受付（2026-11-14）：誤りの知らせにラベルを付け、通らなければ閉じる。 */
    'checked-intake.yml': { contents: 'read', issues: 'write' },
    /* 本文の空の issue に答える（2026-11-19）：ラベルとコメントを付けるだけで、リポジトリの中身は読まない。閉じず、鍵も掛けず、消さない。
     * 15 のリポジトリで同じファイルで、cpsbvbng26-dotcom の check_ecosystem.js（13f）が中身を固めている。 */
    'empty-issue.yml': { issues: 'write' },
    /* IndexNow に変わった頁を知らせる（2026-11-24）：リポジトリを読み、外へは api.indexnow.org にだけ送る。書く権限は持たない。 */
    'indexnow.yml': { contents: 'read' },
    'knighting.yml': { contents: 'read', issues: 'write' },
    'labels.yml': { issues: 'write' },
    'live.yml': { contents: 'read', issues: 'write' },
    'personal.yml': { contents: 'read', issues: 'write' },
    /* 2026-11-15：record.yml と statutes.yml の先頭は読むだけにし、書く権限は仕事ごとに渡す（下の JOBS）。statutes.yml の PR の仕事は読むだけである。 */
    'record.yml': { contents: 'read' },
    'review.yml': { contents: 'read', issues: 'write' },
    /* 誤りの知らせを日本にいる人からだけ受ける（2026-11-15）：ラベルとコメントを付ける。閉じない。 */
    'reporter.yml': { contents: 'read', issues: 'write' },
    'sources.yml': { contents: 'write' },
    'statutes.yml': { contents: 'read' },
    /* Internet Archive に写しを頼む（2026-11-24）：手で起こすときだけ動き、リポジトリを読むだけ。 */
    'wayback.yml': { contents: 'read' },
    'world.yml': { contents: 'write' },
  };
  /* 仕事ごとの権限は、この表の仕事だけに置く。表にない仕事の権限も、表の仕事の権限の欠けも落とす。 */
  const JOBS = {
    'record.yml': { record: { contents: 'write', issues: 'write', 'pull-requests': 'write' } },
    'statutes.yml': { compare: { contents: 'read' }, watch: { contents: 'write', issues: 'write', 'pull-requests': 'write' } },
  };
  const jobPerms = (t) => Object.fromEntries((t.split(/^jobs:\n/m)[1] || '').split(/\n(?=  [a-z][a-z0-9_-]*:\n)/).map((b) => [(/^  ([a-z][a-z0-9_-]*):/.exec(b) || [])[1],
    (/\n    permissions:\n((?:      [\w-]+: \w+\n)+)/.exec(b + '\n') || [])[1]]).filter(([k, v]) => k && v).map(([k, v]) => [k, Object.fromEntries(v.trim().split('\n').map((l) => l.trim().split(': ')))]));
  const wfs = fs.readdirSync(path.join(ROOT, '.github', 'workflows')).sort();
  const bad = [];
  for (const f of wfs) {
    const t = read('.github/workflows/' + f);
    const m = /^permissions:\n((?: {2}[\w-]+: \w+\n)+)/m.exec(t);
    const got = m ? Object.fromEntries(m[1].trim().split('\n').map((l) => l.trim().split(': '))) : null;
    if (!PERM[f]) bad.push(f + '：表にない');
    else if (!got || JSON.stringify(got) !== JSON.stringify(PERM[f])) bad.push(f + '：' + JSON.stringify(got));
    if (JSON.stringify(jobPerms(t)) !== JSON.stringify(JOBS[f] || {}) || /write-all|read-all/.test(t)) bad.push(f + '：job ごとの権限が表と違うか、まとめた権限');
  }
  ok('どのワークフロー（' + wfs.length + '）も、先頭で権限を挙げ、表のとおり要るものだけを持つ', wfs.length === Object.keys(PERM).length && bad.length === 0, bad.join(' / '));
}

console.log('\n46. 秘密情報と連絡先の走査');
{
  const S = require('../tools/scan.js');
  const r = S.scan(ROOT);
  ok('リポジトリの ' + r.files + ' ファイルに、秘密情報も、許したもののほかの連絡先もない', r.files > 100 && r.hits.length === 0, r.hits.join(' / '));
  /* 鍵や宛先の形は、ここで組み立てる。そのまま書くと、このファイル自身が走査に掛かる。 */
  const fake = ['-----BEGIN ' + 'RSA PRIVATE KEY-----', 'gh' + 'p_' + 'a1'.repeat(18), 'AK' + 'IA' + 'ABCDEFGHIJKLMNOP', 'token: "' + 'x1'.repeat(8) + '"', 'someone' + '@' + 'example.org', '03' + '-1234-5678', '〒' + '100-0001'];
  ok('走査は、鍵・token・代入・メールアドレス・電話番号・郵便番号の形を一つずつ見つけ、許した noreply・暦の UID・日付は見逃す',
    fake.every((t) => S.scanText(t).length === 1) && S.scanText('UID:1107' + '@nusquama.vercel.app').length === 0 && S.scanText('noreply' + '@anthropic.com').length === 0 && S.scanText('2026-11-11 と 03-12').length === 0);
  const wf = read('.github/workflows/check.yml');
  ok('検査（走査を含む）は、push と PR のほか、週に一度も回る', /\n {2}schedule:\n {4}- cron: '\d+ \d+ \* \* \d'\n/.test(wf) && wf.includes('run: node verification/check.js'));
}

console.log('\n47. 頁の形（言語の切り替え・下の欄・代替テキスト・重さ・索引）');
{
  const html = walk(path.join(ROOT, 'site')).filter((f) => f.endsWith('.html'));
  const bad = { lang: [], foot: [], alt: [], weight: [], canon: [], dims: [] };
  const KIB = 1024, PAGE = 128 * KIB, WITH_IMAGES = 160 * KIB;
  for (const f of html) {
    const t = read('site/' + f);
    const en = /<html lang="en">/.test(t);
    const head = (/<header>([\s\S]*?)<\/header>/.exec(t) || [])[1] || '';
    const lang = [...t.matchAll(/<a class="lang" href="([^"]+)" hreflang="(\w+)" lang="(\w+)">([^<]+)<\/a>/g)];
    const target = lang[0] && (f === '404.html' ? lang[0][1].replace(/^\//, '') : path.posix.normalize(path.posix.join(path.posix.dirname(f), lang[0][1])));
    if (lang.length !== 1 || !head.includes(lang[0][0]) || (en ? lang[0][4] !== '日本語' || lang[0][2] !== 'ja' : lang[0][4] !== 'English' || lang[0][2] !== 'en') || !fs.existsSync(path.join(ROOT, 'site', target))) bad.lang.push(f);
    const foot = (/<footer>([\s\S]*?)<\/footer>/.exec(t) || [])[1] || '';
    /* 運営者・連絡・免責の欄は、下の欄の頁の一覧とは別の一文で書く（一覧の中のリンクでは足りない）。 */
    const need = en ? [/<p>Operator: an individual, who plays the King\. Contact: <a href="[^"]*policies\/requests\.en\.html">Requests<\/a>, <a href="[^"]*\?template=error\.yml">Report a mistake<\/a>, <a href="[^"]*SECURITY\.md">Reporting a security issue<\/a>\. Disclaimer: <a href="[^"]*policies\/disclaimer\.en\.html">Disclaimer<\/a>\.<\/p>/, /Written with Claude Code \(Anthropic\)\./, new RegExp('<p>' + B.SEPARATE_EN + '</p>')]
      : [/<p>運営者は個人で、王の役を務めます。連絡は、<a href="[^"]*policies\/requests\.html">削除・訂正・辞退の求め<\/a>、<a href="[^"]*\?template=error\.yml">誤りの知らせ<\/a>、<a href="[^"]*SECURITY\.md">安全の問題の知らせ方<\/a>で受けます。免責は、<a href="[^"]*policies\/disclaimer\.html">免責事項<\/a>にあります。<\/p>/, /Claude Code（Anthropic）で書きました。/, new RegExp('<p>' + B.SEPARATE + '</p>')];
    if (!need.every((x) => x.test(foot)) || /github\.com\/cpsbvbng26-dotcom\/(?!nusquama[/"])|cpsbvbng26-dotcom\.github\.io/.test(t)) bad.foot.push(f);
    const imgs = [...t.matchAll(/<img ([^>]*)>/g)].map((m) => m[1]);
    const deco = imgs.filter((a) => /alt=""/.test(a));
    if (deco.length !== 1 || !head.includes('<img src="' + (/src="([^"]*emblem\.svg)" alt=""/.exec(head) || [, '?'])[1] + '" alt="" width="40" height="48">')) bad.alt.push(f + '：飾り');
    /* 画像は縦横を書いて場所を取っておく。縦横は SVG の viewBox と同じ。最初の画面より下の、文の中の画像だけを遅れて読む。 */
    const first = (/<figure class="first">([\s\S]*?)<\/figure>/.exec(t) || [])[1] || '';
    for (const a of imgs) {
      const src = (/src="([^"]+)"/.exec(a) || [])[1] || '';
      const file = path.join(ROOT, 'site', f === '404.html' ? src.replace(/^\//, '') : path.posix.normalize(path.posix.join(path.posix.dirname(f), src)));
      const vb = fs.existsSync(file) ? /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(fs.readFileSync(file, 'utf8')) : null;
      const inHead = head.includes('<img ' + a + '>'), inFirst = first.includes('<img ' + a + '>');
      const w = (/ width="([\d.]+)"/.exec(a) || [])[1], h = (/ height="([\d.]+)"/.exec(a) || [])[1];
      const sized = inHead ? w === '40' && h === '48' : !!vb && w === vb[1] && h === vb[2];
      const lazy = / loading="lazy"/.test(a);
      if (!sized || (inHead || inFirst ? lazy : !lazy || !/ decoding="async"/.test(a))) bad.dims.push(f + '：' + src);
    }
    for (const a of imgs.filter((x) => !/alt=""/.test(x))) {
      const alt = (/alt="([^"]*)"/.exec(a) || [])[1] || '';
      if (/\.(svg|png)|^(画像|image)/i.test(alt) || !(en ? alt.endsWith('(fiction)') : alt.endsWith('（創作）'))) bad.alt.push(f + '：' + alt);
    }
    const size = Buffer.byteLength(t);
    const imgBytes = imgs.map((a) => (/src="([^"]+)"/.exec(a) || [])[1]).filter(Boolean).map((s) => (f === '404.html' ? s.replace(/^\//, '') : path.posix.normalize(path.posix.join(path.posix.dirname(f), s))))
      .reduce((n, p) => n + (fs.existsSync(path.join(ROOT, 'site', p)) ? fs.statSync(path.join(ROOT, 'site', p)).size : Infinity), 0);
    if (size > PAGE || size + imgBytes > WITH_IMAGES) bad.weight.push(f + '：' + size + '+' + imgBytes);
    const canon = (/<link rel="canonical" href="([^"]+)">/.exec(t) || [])[1];
    if (f === '404.html' ? canon || !t.includes('<meta name="robots" content="noindex">') : canon !== B.BASE + (f === 'index.html' ? '' : f)) bad.canon.push(f);
  }
  ok('どの頁（' + html.length + '）も、言語の切り替えを頁の上の欄の右端に一つだけ置き、日本語の頁は「English」、英語の頁は「日本語」と書き、指す先がある', bad.lang.length === 0, bad.lang.slice(0, 8).join(', '));
  ok('どの頁の下の欄も、運営者・連絡（求め・誤りの知らせ・安全の知らせ）・免責・開示と、研究とは別のもので、その一部ではないという一文をそろえ、研究の系列へつながない', bad.foot.length === 0, bad.foot.slice(0, 8).join(', '));
  ok('代替テキスト：頁の上の国章だけが飾りで空にし、中身の画像は何の画像かを書いて（創作）・(fiction) を添え、ファイル名を書かない', bad.alt.length === 0, bad.alt.slice(0, 8).join(', '));
  ok('どの頁も 128 KiB 以下で、読む画像を足しても 160 KiB 以下', bad.weight.length === 0, bad.weight.join(', '));
  ok('どの画像も縦横（SVG の viewBox と同じ）を書いて場所を取り、頁の上の国章とトップの最初の画面の図のほかは遅れて読む', bad.dims.length === 0, bad.dims.slice(0, 8).join(', '));
  const vp = html.map((f) => (/<meta name="viewport" content="([^"]+)">/.exec(read('site/' + f)) || [])[1]);
  ok('拡大を止めない（viewport に user-scalable も maximum-scale もない）。表は枠の中で横に送り、長い語は折り返す', vp.every((v) => v === 'width=device-width, initial-scale=1, viewport-fit=cover')
    && /\.table \{ overflow-x: auto; \}/.test(read('site/index.html')) && /p, li \{ overflow-wrap: anywhere; \}/.test(read('site/index.html')));
  const lay = read('verification/check_layout.js'), cy = read('.github/workflows/check.yml');
  ok('はみ出しの検査は、360 px と、1280 px の 200% に当たる 640 px を含む幅で、どの頁も描いて測り、CI の別の job で走る',
    /const WIDTHS = \[[^\]]*\b640\b[^\]]*\b360\b[^\]]*\];/.test(lay) && cy.includes('node verification/check_layout.js') && /\n {2}layout:\n/.test(cy));
  const robots = read('site/robots.txt'), sm = read('site/sitemap.xml');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const want = html.filter((f) => f !== '404.html').map((f) => B.BASE + (f === 'index.html' ? '' : f)).sort();
  ok('robots.txt はサイトマップを指し、サイトマップは 404 のほかのすべての頁（' + want.length + '）を一度ずつ挙げる', robots.includes('Allow: /') && robots.includes('Sitemap: ' + B.BASE + 'sitemap.xml')
    && locs.length === want.length && JSON.stringify(locs.slice().sort()) === JSON.stringify(want));
  ok('どの頁も、自分の所在を正の URL（canonical）に持ち、404 の頁は持たずに noindex とする', bad.canon.length === 0, bad.canon.slice(0, 8).join(', '));
}

console.log('\n48. 誤りの知らせの様式（ラテン語の誤りも）');
{
  const y = read('.github/ISSUE_TEMPLATE/error.yml');
  const opts = (((/id: kind[\s\S]*?options:\n((?: {8}- .+\n)+)/.exec(y)) || [])[1] || '').split('\n').filter(Boolean).map((l) => l.trim().slice(2));
  ok('様式の分類は、王の正誤表の分類（' + B.KINDS.length + '）と同じ並びで、ラテン語は「語」に入る', opts.length === B.KINDS.length && opts.every((o, i) => o.replace(/（.*）$/, '') === B.KINDS[i].ja) && opts.includes('語（ラテン語を含む）'), opts.join(' / '));
  ok('様式は、公開されることと書かないことを知らせ、使い道を一つに限り、知らせた人の名を正誤表に書かず、叙任にならないと書く',
    /^labels: \["誤り"\]$/m.test(y) && ['この issue は公開されます。本名・住所・所属・連絡先は書かないでください。', '書いたものは、知らされた誤りを確かめ、王の正誤表に記すことにだけ使います。',
      '知らせた人の名は、正誤表に書きません。', '王の誤りを知らせることは、叙任の条件（自分の誤りを一つ、公に訂正したこと）には当たりません。', 'ラテン語の誤り（語形・格・綴り・文法）は、分類で「語」を選びます。'].every((x) => y.includes(x)));
  const pj = read('policies/privacy.md'), pe = read('policies/privacy.en.md');
  const old = '叙任を判断すること、名簿を載せること、求めに応じること。これ以外には使いません。';
  ok('個人情報の取り扱いが、利用の目的に誤りの知らせを足し、扱うものの節を持ち（日本語と英語）、改める前の文を王の正誤表に残す',
    pj.includes('叙任を判断すること、名簿を載せること、求めに応じること、知らされた誤りを確かめて王の正誤表に記すこと、2026-12-01 からは誤りを知らせる人が日本にいることを確かめること。これ以外には使いません。') && !pj.includes(old) && pj.includes('\n## 誤りの知らせで扱うもの\n')
    && pe.includes('to check reported mistakes and record them in the King\'s errata, and, from 2026-12-01, to check that a person who reports a mistake is in Japan. Nothing else.') && pe.includes('\n## What a report of a mistake involves\n')
    && B.tableRows('ERRATA.md').some((r) => r[2] === '個人情報の取り扱い「利用の目的」' && r[3] === old));
  const form = 'https://github.com/cpsbvbng26-dotcom/nusquama/issues/new?template=error.yml';
  ok('王の正誤表と国の言葉（日本語と英語）が、様式へつなぎ、ラテン語の誤りを分類「語」で記すと書く', ['ERRATA.md', 'ERRATA.en.md', 'LEXICON.md', 'LEXICON.en.md', 'policies/privacy.md'].every((f) => read(f).includes('(' + form + ')'))
    && read('LEXICON.md').includes('\n## ラテン語の誤りの知らせ\n') && read('LEXICON.md').includes('分類「語」で記します。') && read('LEXICON.en.md').includes('under the category Word.'));
}

console.log('\n49. 言語モデルの使い方の開示の表');
{
  const t = read('README.md');
  const i = t.indexOf('\n## ライセンスと開示\n');
  const part = i < 0 ? '' : t.slice(i);
  const rows = part.split('\n').filter((l) => /^\| (?!---|道具 )/.test(l));
  ok('README の開示に、道具・使ったこと・確かめた人の表があり、Claude Code の行の確かめた人は運営者', part.includes('| 道具 | 使ったこと | 確かめた人 |') && rows.length === 1
    && rows[0].startsWith('| Claude Code（Anthropic） |') && rows[0].endsWith('| 運営者（王の役） |') && part.includes('Claude は騎士でも王でもありません。'));
}

console.log('\n50. 散文に書いた数（決めごと 5）');
{
  const KJ = ' 一二三四五六七八九十', KE = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const numJ = (t, re) => KJ.indexOf((re.exec(t) || [])[1] || '?');
  const numE = (t, re) => KE.indexOf(((re.exec(t) || [])[1] || '?').toLowerCase());
  const listAfter = (t, s) => { const i = t.indexOf(s); if (i < 0) return -1; const lines = t.slice(i + s.length).split('\n').slice(1); let n = 0; for (const l of lines) { if (/^\d+\. /.test(l)) n++; else if (n && l.trim() === '') break; else if (n) break; } return n; };
  const ej = read('ERRATA.md'), ee = read('ERRATA.en.md');
  const kindRows = (t) => { const i = t.indexOf('\n| ' + (t === ej ? '分類' : 'Category') + ' |'); if (i < 0) return -1; const rest = t.slice(i + 1).split('\n').slice(2); const n = rest.findIndex((l) => !l.startsWith('| ')); return n < 0 ? rest.length : n; };
  ok('王の正誤表の分類の数（' + B.KINDS.length + '）を、文（六つ・six）と表の行で同じに書く', numJ(ej, /誤りは、次の(.)つに分けます。/) === B.KINDS.length && numE(ee, /sorted into (\w+) categories/) === B.KINDS.length
    && kindRows(ej) === B.KINDS.length && kindRows(ee) === B.KINDS.length && numJ(read('CLAUDE.md'), /`KINDS` の(.)つ/) === B.KINDS.length);
  const lj = read('policies/legality.md'), le = read('policies/legality.en.md');
  ok('適法性の説明の審査の方法の数を、文と並べた箇条で同じに書く（日本語と英語）', numJ(lj, /次の(.)つの方法で確かめました。/) === listAfter(lj, 'この頁の結論は、次の') && numE(le, /checked in the (\w+) ways below/) === listAfter(le, 'The conclusion of this page was checked in the') && listAfter(lj, 'この頁の結論は、次の') === 5);
  const plj = read('PLAY.md'), ple = read('PLAY.en.md');
  ok('遊びの雛形の決まりの数と、練習の文の数を、文と箇条で同じに書く（日本語と英語）', numJ(plj, /使うときの決まりは(.)つです。/) === listAfter(plj, '使うときの決まりは') && numE(ple, /^(\w+) rules go with it\./m) === listAfter(ple, 'rules go with it.')
    && numJ(plj, /次の(.)つの文には/) === B.listIn('PLAY.md', '誤り探しの練習').length && numE(ple, /Each of these (\w+) sentences/) === B.listIn('PLAY.en.md', 'Practice: find the mistake').length);
  const stones = [...read('assets/emblem.svg').matchAll(/<rect [^>]*width="18" height="18"/g)].length;
  ok('国章の角石の数（' + stones + '）を、トップと国のしるしの文で同じに書く', stones === 3 && numJ(read('README.md'), /\*\*(.)つの角石\*\*/) === stones && numJ(read('SYMBOLS.md'), /矩形の上に、(.)つの角石を並べます。/) === stones);
  const fe = read('founding.en.md');
  const frozen = B.tableRows('ERRATA.md').filter((r) => r[2].startsWith('建国の宣言')).map((r) => r[0]);
  ok('建国の宣言の英訳が書く部分の数と、宣言の誤りの数と番（' + frozen.join('・') + '）が、頁と正誤表に合う', numE(fe, /translation of (\w+) parts of the top page/) === (fe.match(/^## /gm) || []).length
    && numE(fe, /correct (\w+) of its statements, in entries/) === frozen.length && fe.includes('in entries ' + frozen.join(' and ') + ' of') && read('LEXICON.md').includes('第 ' + frozen.join(' 件と第 ') + ' 件のとおり')
    && read('LEXICON.en.md').includes('entries ' + frozen.join(' and ') + ' of'));
  const tj = read('policies/terms.md'), te = read('policies/terms.en.md');
  const services = ((/\n## (.+) の規約\n/.exec(tj) || [])[1] || '').split('と').length;
  ok('利用規約が挙げるサービスの数（' + services + '）を、文に同じに書く（日本語と英語）', services === 2 && numJ(tj, /米国の(.)つのサービスの上で動いています。/) === services && numJ(tj, /\n(.)つのサービスの規約は、/) === services && numE(te, /runs on (\w+) services in the United States/) === services);
  const pj = read('policies/privacy.md'), pe = read('policies/privacy.en.md');
  const para = (t, s) => (t.split('\n').find((l) => l.includes(s)) || '');
  const cj = para(pj, '自ら公開の内容を使う場合が').split('。').filter((x) => /^(GitHub|Vercel) の利用規約は/.test(x)).length;
  const ce = para(pe, 'There are two cases').split('. ').filter((x) => /^(GitHub|Vercel)'s Terms of Service allow/.test(x)).length;
  ok('個人情報の取り扱いが挙げる、GitHub と Vercel が公開の内容を使う場合の数（' + cj + '）を、文に同じに書く（日本語と英語）', cj === 2 && ce === cj && numJ(pj, /使う場合が(.)つあり/) === cj && numE(pe, /There are (\w+) cases in which/) === ce);
}

console.log('\n51. 官報の号の台帳・記念の号・騎士の号');
{
  const items = B.gazetteItems(), ledger = B.readLedger();
  const nos = Object.values(ledger).sort((a, b) => a - b);
  ok('号の台帳は、いまのすべての号（' + items.length + '）を同じ番号で持ち、消えた行の鍵を持たず、番号は 1 から欠けず重ならない',
    items.every((x) => ledger[x.key] === x.no) && Object.keys(ledger).length === items.length && nos.every((n, i) => n === i + 1));
  const base = { timeline: B.timelineRows(), errata: B.tableRows('ERRATA.md'), knights: B.tableRows('KNIGHTS.md'), ledger };
  const same = (got) => items.every((x) => (got.find((y) => y.key === x.key) || {}).no === x.no);
  const chain = (got) => got.every((x, i) => i === 0 || got[i - 1].no === x.no + 1);
  const last = items[0].date;
  const t1 = B.gazetteItems(Object.assign({}, base, { timeline: base.timeline.concat([[last + '（日本時間）', '試しの行', 'A trial row']]) }));
  ok('同じ日に後から年表の行を足しても、いまの号は動かず、新しい行は次の号（' + (items.length + 1) + '）になり、日付の順と号の順がそろう', same(t1) && t1[0].no === items.length + 1 && t1[0].text === '試しの行' && chain(t1));
  const t2 = B.gazetteItems(Object.assign({}, base, { timeline: base.timeline.concat([['2026-11-08（日本時間）', '過去の日付の行', 'A past row']]) }));
  ok('過去の日付の行を後から足すと、日付の順と号の順が食い違い、号の並びの検査（30）が落ちる', same(t2) && !chain(t2));
  /* 試しの行の日付は、いまの最も新しい号の日に合わせる。日付を固定すると、それより新しい年表の行ができた日に並びが崩れる（2026-12-03）。 */
  const fill = (n) => Array.from({ length: n }, (_, i) => base.errata[i] || [String(i + 1), last.slice(0, 10), '試し', '誤', '正', '先', '数', '']);
  const e99 = B.gazetteItems(Object.assign({}, base, { errata: fill(99) })), e100 = B.gazetteItems(Object.assign({}, base, { errata: fill(100) }));
  const m = e100.find((x) => x.key === 'M:100'), at = e100.find((x) => x.key === 'E:100');
  ok('王の正誤表が ' + B.MILESTONE + ' 件に達すると、記念の号がその件の号のすぐ後に一つでき、99 件ではできない。いまの号は動かない',
    B.MILESTONE === 100 && !e99.some((x) => x.kind === '記念の号') && e100.filter((x) => x.kind === '記念の号').length === 1 && m && at && m.no === at.no + 1 && m.text === '王の正誤表が 100 件に達する'
    && m.textEn === "The King's errata reach 100 entries" && same(e100) && chain(e100));
  const ij = read('INSTITUTIONS.md'), ie = read('INSTITUTIONS.en.md');
  ok('国の仕組みの記念の号は、' + B.MILESTONE + ' の倍数で、物・記章・証書を作らず、称号を授けないと書く（日本語と英語）', ij.includes('王の正誤表の件数が ' + B.MILESTONE + ' の倍数に達したときは、官報に記念の号を一つ載せます。')
    && ij.includes('記念に、物・記章・証書を作りません。称号も授けず、祝日も足しません。') && ie.includes('reaches a multiple of ' + B.MILESTONE + ', one commemorative issue') && ie.includes('No object, badge or certificate is made for it.'));
  /* 次の騎士は、いまの名簿の次の番（名簿が空なら第 1 番）。本物の騎士が載ったあとも同じ形を確かめる（叙任の通し稽古で見つけた）。 */
  const N = base.knights.length + 1, as1 = (t) => t.replace(/^第 \d+ 番/, '第 1 番').replace(/no\. \d+/, 'no. 1');
  const k1 = [String(N), 'アカウント名', '2026-12-01', '要約', '願い出'];
  const g1 = B.gazetteItems(Object.assign({}, base, { knights: base.knights.concat([k1]) }));
  const kn = g1.find((x) => x.key === 'K:' + N);
  const kj = read('KNIGHTS.md'), ke = read('KNIGHTS.en.md');
  ok('最初の騎士の号は、名簿の「記し方」に書いた形（ほかの騎士と同じ形）で、次の号になり、人口は 1 になる（日本語と英語）', kn && kn.no === items.length + 1 && same(g1)
    && kj.includes('官報の布告は「' + as1(kn.text) + '」の形になります。') && ke.includes('The gazette proclaims "' + as1(kn.textEn).replace('アカウント名', 'Account-name') + '".') && B.population(undefined, [k1]) === 1
    && B.population(undefined, base.knights.concat([k1])) === B.population() + 1);
  const cols = (t) => { const l = t.split('\n').find((x) => /^\| (番|No\.) \|/.test(x)); return l ? l.split('|').map((c) => c.trim()).filter(Boolean) : []; };
  const bul = (t, h) => { const i = t.indexOf('\n## ' + h + '\n'); return t.slice(i).split('\n').filter((l) => /^- [^：:]+[：:]/.test(l)).map((l) => l.slice(2).split(/[：:]/)[0]); };
  ok('名簿の「記し方」は、表の欄（' + cols(kj).length + '）を一つずつ、同じ名で説明する（日本語と英語）', JSON.stringify(bul(kj, '記し方')) === JSON.stringify(cols(kj)) && JSON.stringify(bul(ke, 'How entries are recorded')) === JSON.stringify(cols(ke)));
  const led1 = B.ledgerWith(g1, ledger);
  const k1w = [String(N), '辞退（2027-01-05）', '2026-12-01', '', ''];
  const gw = B.gazetteItems(Object.assign({}, base, { knights: base.knights.concat([k1w]), ledger: led1 })).find((x) => x.key === 'K:' + N);
  ok('辞退した騎士の号は、同じ番号のまま名を外した形になり、その年から人口に数えない（名簿の「辞退したとき」の形のまま）', gw && gw.no === kn.no && !gw.text.includes('アカウント名')
    && kj.includes('名を外した形（' + as1(gw.text) + '）') && ke.includes('("' + as1(gw.textEn) + '")') && B.population('2026', [k1w]) === 1 && B.population('2027', [k1w]) === 0);
  const ax = B.atom('knights', [k1]);
  ok('騎士の名簿の新着の配信は、叙任の日の欄から日付を取る', ax.includes('<updated>2026-12-01T00:00:00+09:00</updated>\n    <summary>') && (ax.match(/<updated>2026-12-01T/g) || []).length === 2);
}

console.log('\n52. 交流の申し出を受けたとき');
{
  const ej = read('policies/exchange.md'), ee = read('policies/exchange.en.md');
  const steps = (t, h) => { const i = t.indexOf('\n## ' + h + '\n'); const j = t.indexOf('\n## ', i + 5); return t.slice(i, j < 0 ? undefined : j).split('\n').filter((l) => /^\d+\. /.test(l)); };
  ok('交流の規程は、申し出を届いた場所で受けて答え、確かめることを箇条で挙げ、断るときも答える（日本語と英語で箇条の数がそろう）',
    ['交流の申し出は、届いた場所で受け、同じ場所で答えます。申し出のための様式は置きません。', '断るときも、答えを返します。断る理由には、この規程のどの決まりに当たるかだけを書きます。',
      '条約・同盟・承認・大使の交換を求められたときは、それを断り、挨拶とリンクだけなら受けると答えます。', '- 称号のほか、国籍・旅券・土地・位を売るものとも交流しません。', '- 大使・領事などの役を置かず、相手の大使や領事も受け入れません。',
      '相手が、ヌスクァマとの間に条約・同盟・承認があるように書いたときは、訂正を頼みます。訂正されないときは、交流を終えます。', '相手が、ヌスクァマの王や騎士に称号や勲章を授けたと書いたときは、受けないと答え、その記載を外すよう頼みます。',
      '始めた日も、年表に残します。'].every((x) => ej.includes(x)) && steps(ej, '申し出を受けたとき').length === 4 && steps(ee, 'When an offer is received').length === steps(ej, '申し出を受けたとき').length);
}

console.log('\n53. 解散の通し稽古（実行していない）');
{
  const ij = read('INSTITUTIONS.md'), ie = read('INSTITUTIONS.en.md');
  const stepsOf = (t, h) => { const i = t.indexOf('\n## ' + h + '\n'); const j = t.indexOf('\n## ', i + 5); return t.slice(i, j).split('\n').filter((l) => /^\d+\. /.test(l)).map((l) => l.replace(/^\d+\. /, '')); };
  const rowsOf = (t, h) => { const i = t.indexOf('\n## ' + h + '\n'); const j = t.indexOf('\n## ', i + 5); return t.slice(i, j < 0 ? undefined : j).split('\n').filter((l) => /^\| (\d+|ほか|Other) \|/.test(l)).map((l) => l.split(' | ')); };
  const sj = stepsOf(ij, '解散'), se = stepsOf(ie, 'Dissolution'), rj = rowsOf(ij, '解散の通し稽古'), re = rowsOf(ie, 'A dry run of dissolution');
  ok('通し稽古の表は、解散の段（' + sj.length + '）を一つずつ、段の文のままに通し、日本語と英語で行の数がそろう',
    sj.length === 6
    // 段 1〜3 は、いまの段の文のまま通す。段 4・5 は 2026-11-11 に改めたので、通し稽古の行は改める前の文（王の正誤表に残した文）を引く。
    && [0, 1, 2].every((i) => rj[i] && rj[i][0] === '| ' + (i + 1) && rj[i][1] === sj[i].replace(/。$/, '') && re[i] && re[i][1] === se[i])
    && [3, 4].every((i) => rj[i] && rj[i][0] === '| ' + (i + 1) && read('ERRATA.md').includes(rj[i][1] + '。') && re[i] && read('ERRATA.en.md').includes('"' + re[i][1] + '"')) && rj.length === re.length && rj.length > sj.length);
  ok('通し稽古では何も止めず消しておらず、終わりの言葉はトップに掲げていない', ij.includes('2026-11-11 に、解散の手順を、実行せずに一度通して確かめました。何も止めず、何も消していません。')
    && !read('README.md').includes('どこにもない国は、どこにもない所へ帰ります。') && fs.existsSync(path.join(ROOT, 'tools', 'knighting-form.yml')) && fs.existsSync(path.join(ROOT, '.github', 'workflows', 'review.yml')));
}

console.log('\n54. ミクロネーションの界隈の言い回しとの対応');
{
  const rows = (f, h) => { const t = read(f); const i = t.indexOf('\n## ' + h + '\n'); const j = t.indexOf('\n## ', i + 5); return t.slice(i, j).split('\n').filter((l) => /^\| (?!---)/.test(l)).slice(1).map((l) => l.split(' | ').map((c) => c.replace(/^\| |\s\|$/g, ''))); };
  const rj = rows('PRESS.md', '界隈の言い回しとの対応'), re = rows('PRESS.en.md', 'Terms used in the micronation community');
  ok('紹介の頁の言い回しの表（' + rj.length + ' 行）は、日本語と英語で同じ界隈の語を同じ順に挙げ、持たないものは両方で「なし」「none」とする',
    rj.length >= 8 && rj.length === re.length && rj.every((r, i) => r[0] === re[i][0] && (r[1] === 'なし') === (re[i][1] === 'none'))
    && rj.some((r) => r[0].includes('mutual recognition') && r[1] === 'なし') && rj.some((r) => r[0].startsWith('citizens') && r[1] === 'なし'));
}

console.log('\n55. 規程の分かりにくい文の言い直し（王の正誤表の手順）');
{
  /* 言い直しも、文を置き換えることなので、国の仕組み「改めるとき」の順による。改める前の文を王の正誤表に残し、
   * 日本語と英語の最終更新を同じ日に改め、年表に一行を足す。言い直した行は、正の欄をこの一文で始める。 */
  const REWORD = '誤りではなく、分かりにくい文を言い直した。', REWORD_EN = 'Not a mistake; an unclear sentence was reworded.';
  const E = B.errataEntries().filter((e) => e.right.startsWith(REWORD));
  const titleOf = (rel) => (/^# (.*)$/m.exec(read(rel)) || [])[1];
  const policy = (where) => B.POLICIES.find((p) => where.startsWith(titleOf('policies/' + p + '.md') + '「'));
  const day = (t, re) => (re.exec(t) || [])[1];
  const timeline = B.timelineRows();
  const bad = [];
  for (const e of E) {
    const p = policy(e.where);
    if (!p) { bad.push(e.n + '：場所が規程の名で始まらない'); continue; }
    const ja = read('policies/' + p + '.md'), en = read('policies/' + p + '.en.md');
    const wrongEn = (e.en[3] || '').replace(/^"|"$/g, '');
    if (ja.includes(e.wrong) || !wrongEn || en.includes(wrongEn)) bad.push(e.n + '：改める前の文が規程に残る');
    if (!(e.en[4] || '').startsWith(REWORD_EN) || e.kind.ja !== '語') bad.push(e.n + '：英語の正の欄か分類');
    if (day(ja, /^最終更新：(\d{4}-\d{2}-\d{2})。$/m) < e.date || day(en, /^Last updated: (\d{4}-\d{2}-\d{2})\.$/m) !== day(ja, /^最終更新：(\d{4}-\d{2}-\d{2})。$/m)) bad.push(e.n + '：最終更新');
    if (!timeline.some((r) => r[0].startsWith(e.date) && r[1].includes(titleOf('policies/' + p + '.md')) && r[1].includes('言い直す') && r[2].includes('reworded'))) bad.push(e.n + '：年表');
  }
  ok('言い直した文（' + E.length + ' 件）は、改める前の文を日本語と英語の正誤表に残して規程から外し、最終更新を日本語と英語で同じ日に改め、年表に行がある', E.length >= 2 && bad.length === 0, bad.join(', '));
  const xj = read('policies/exchange.md'), xe = read('policies/exchange.en.md'), pj = read('policies/privacy.md'), pe = read('policies/privacy.en.md');
  /* 2026-11-12 に改めた（王の正誤表 29）。非公開の窓口はなく、氏名と住所は、求めた人がプロフィールに公開した連絡先へ知らせる。前の文の約束は 67 が外れていることを確かめる。 */
  ok('交流の規程は相手の国を相手が作ったものとして尊重し、その主張を認めも否みもしない。運営者の氏名と住所は、求めた人がプロフィールに公開した連絡先へ知らせ、連絡先がなければ非公開の道はないと書き、求め方は求めの頁の手順による（日本語と英語）',
    xj.includes('- 相手の国は、相手が自ら作ったものとして尊重します。その国の主張を、ヌスクァマは認めも否みもしません。')
    && xe.includes("- The other party's country is respected as the other party's own creation. Nusquama neither accepts nor denies that country's claims.")
    && pj.includes('運営者の氏名と住所は、ヌスクァマが個人データを持つ本人から求めがあれば、その人が自分の GitHub のプロフィールに公開している連絡先へ、遅滞なく知らせます。\n求めるときは、[削除・訂正・辞退の求め](./requests.md)の様式の種類で「非公開の連絡を求める」を選びます。\nそうした連絡先がない人も、連絡先を自分のプロフィールに一時的に公開すれば、そこで受け取れます。')
    && pe.includes("The operator's name and address are given without delay to a person whose personal data Nusquama holds, on their request, at a contact that person has made public on their own GitHub profile.")
    && pe.includes('A person with no such contact can receive them by making a contact public on their own GitHub profile for a while.')
    && read('policies/requests.md').includes('様式の種類で「非公開の連絡を求める」を選び') && read('.github/ISSUE_TEMPLATE/request.yml').includes('        - 非公開の連絡を求める\n'));
}

console.log('\n56. 休止の告知（下書き。いまは掲げていない）');
{
  const ij = read('INSTITUTIONS.md'), ie = read('INSTITUTIONS.en.md');
  const part = (t, h) => { const i = t.indexOf('\n## ' + h + '\n'); if (i < 0) return ''; const j = t.indexOf('\n## ', i + 5); return t.slice(i + 1, j < 0 ? undefined : j); };
  const quote = (t) => t.split('\n').filter((l) => l.startsWith('> ')).map((l) => l.slice(2));
  const nj = quote(part(ij, '休止の告知')), ne = quote(part(ie, 'Notice of suspension'));
  const fj = part(ij, '凍結'), fe = part(ie, 'Freezing');
  /* 告知の文は、凍結の箇条（願い出を受けない・そのまま公開に残す・求めにはできる限り応える）を、そのまま言い換えたものに限る。 */
  ok('休止の告知の下書きは、日本語と英語で同じ行の数（' + nj.length + '）を持ち、日付を空けておき、凍結の箇条と同じことだけを告げ、創作だと断る',
    nj.length === 6 && ne.length === nj.length && nj[0].includes('（日付）から休止しています（国の仕組み「凍結」）') && ne[0].includes('suspended since (date) (Institutions, "Freezing")')
    && fj.includes('- 叙任の願い出を受けません。') && nj.includes('叙任の願い出は、受けていません。')
    && fj.includes('- 名簿・正誤表・規程は、そのときのまま公開に残します。') && nj.includes('騎士の名簿・王の正誤表・規程は、休止したときのまま公開しています。')
    && fj.includes('- 削除・訂正・辞退の求めには、できる限り応えます。') && nj.some((l) => l.startsWith('削除・訂正・辞退の求めは、') && l.endsWith('できる限り応えます。') && l.includes('?template=request.yml'))
    && nj[nj.length - 1] === 'これは創作であり、遊びです。' && ne[ne.length - 1] === 'This is a work of fiction, written for fun.'
    && fj.includes('そのとき、下の「休止の告知」も添えます。') && fe.includes('The "Notice of suspension" below is put up with them.'));
  const live = B.SOURCES.filter(([src]) => !/^INSTITUTIONS(\.en)?\.md$/.test(src) && /から休止しています|has been suspended since/.test(read(src))).map(([src]) => src)
    .concat(['site/index.html', 'site/founding.en.html', 'site/llms.txt'].filter((f) => /から休止しています|has been suspended since/.test(read(f))));
  ok('休止の告知は下書きのままで、トップの頁にも、ほかのどの頁にも掲げていない（国の仕組みの頁だけにある）', live.length === 0, live.join(', '));
}

console.log('\n57. 叙任の通し稽古（本物の issue を開かず、試しの一件を様式から名簿まで通す）');
{
  const K = require('../tools/knighting.js');
  const tpl = read('tools/knighting-form.yml');
  /* 段 1：様式の定義から、GitHub が issue に書く形（### 題、空行、答え）で本文を組む。印はすべて付ける。 */
  const fields = tpl.split(/\n  - type: /).slice(1).map((b) => ({ type: b.split('\n')[0].trim(), label: (/\n      label: (.+)/.exec(b) || [])[1],
    options: [...b.matchAll(/\n        - label: (.+)\n          required: (?:true|false)/g)].map((m) => m[1]) })).filter((f) => f.type !== 'markdown');
  /* 叙任の日は、日本にいる印を見始める 2026-11-22 と、いまの官報の最後の号の日の、遅いほう。 */
  const lastDay = [K.PRESENCE_FROM].concat(B.gazetteItems().map((x) => x.date)).sort().pop();
  const TRIAL = { link: 'https://example.org/erratum', what: 'ブログの記事で年を誤り、追記で正しました。', account: 'アカウント名', day: lastDay, opened: lastDay + 'T00:00:00Z' };
  const answer = (f) => (f.type === 'checkboxes' ? f.options.map((o) => '- [X] ' + o).join('\n') : f.type === 'input' ? TRIAL.link : TRIAL.what);
  const body = fields.map((f) => '### ' + f.label + '\n\n' + answer(f)).join('\n\n') + '\n';
  const form = K.parse(body);
  ok('段 1：様式の定義（' + fields.length + ' 項）から組んだ本文を、自動の確認が同じ題で読む', fields.length >= 3 && fields.every((f) => f.label && form[f.label] === answer(f))
    && ['訂正への公開のリンク', '何を誤り、どう正したか', '誓い'].every((h) => fields.some((f) => f.label === h)));
  /* 段 2：様式が付けるラベルを、ラベルの workflow が作り、確認の workflow が待つ。 */
  const label = (/\nlabels: \["([^"]+)"\]/.exec(tpl) || [])[1];
  /* 2026-11-13 から、確認の workflow はどの issue でも動き、自動の確認がラベルと様式の目印で扱うかを決める（検査 79）。 */
  ok('段 2：様式が付けるラベル（' + label + '）を、ラベルの workflow が作り、自動の確認がそのラベルの issue を扱う', !!label && read('.github/workflows/labels.yml').includes('gh label create "' + label + '"')
    && K.LABEL === label && K.target({ labels: [{ name: label }] }, '2026-11-01T00:00:00Z', null) === 'label');
  /* 段 3：自動の確認。リンクは開かない（2026-11-12 から、自動の確認そのものが外へ何も要求しない）。 */
  const result = K.check(form, TRIAL.opened), c = K.comment(result);
  /* 行の数は、必ず付ける誓い・リンク・説明の三行に、その日に効いている日付の印（DATED）の行と、2026-12-15 からの行を足した数（2026-11-24 に、決まった 7 から数える形に改めた。
   * 日本の外に出たことがない印は 2026-11-24 から見るので、官報の最後の号が 2026-11-24 になると、行が一つ増える）。 */
  ok('段 3：試しの一件は自動の確認を通り（' + result.rows.length + ' 行）、コメントは整っていると書いて何も決めない。日本にいる印がなければ通らない',
    result.ok && result.rows.length === 3 + K.DATED.filter((d) => d.from <= TRIAL.day).length + (TRIAL.day >= K.HURDLE_FROM ? 1 : 0) + (TRIAL.day >= K.STRICT_FROM ? 2 : 0) && c.startsWith(K.MARK) && c.includes('様式は整っています。') && c.includes('この確認は何も決めません。')
    && !K.check(K.parse(body.replace('- [X] ' + K.PRESENCE, '- [ ] ' + K.PRESENCE)), TRIAL.opened).ok);
  /* 試しの一件は、イタリアの国籍を持たない印と良識の前提の印も付けて願い出る。どちらかを外せば通らない。 */
  ok('段 3：試しの一件は、イタリアの国籍を持たない印・良識の前提の印・外国の称号を縛る国の国籍を持たない印を付けて通り、どれかの印を外すと通らない',
    [K.NATIONALITY, K.PREMISE, K.FOREIGN].every((x) => body.includes('- [X] ' + x) && !K.check(K.parse(body.replace('- [X] ' + x, '- [ ] ' + x)), TRIAL.opened).ok));
  /* 段 5：記し方のとおりに、日本語と英語の名簿の終わりへ一行ずつ足す（ファイルは書き換えない）。番は、いまの名簿の次の番。 */
  const issue = B.REPO + '/issues/0';
  const kj = read('KNIGHTS.md'), ke = read('KNIGHTS.en.md');
  const rowsOf = (t) => t.split('\n').filter((l) => /^\| \d+ \|/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split('|').map((x) => x.trim()));
  const n = rowsOf(kj).length + 1;
  const append = (t, row) => { const ls = t.split('\n'); let k = ls.indexOf('| --- | --- | --- | --- | --- |'); while (/^\| \d+ \|/.test(ls[k + 1] || '')) k++; ls.splice(k + 1, 0, row); return ls.join('\n'); };
  const mdJ = append(kj, '| ' + n + ' | ' + TRIAL.account + ' | ' + TRIAL.day + ' | ブログの記事の年の誤りを、追記で正した（[訂正](' + TRIAL.link + ')） | [願い出](' + issue + ') |');
  const mdE = append(ke, '| ' + n + ' | ' + TRIAL.account + ' | ' + TRIAL.day + ' | Corrected a wrong year in a blog post with an addendum ([correction](' + TRIAL.link + ')) | [Application](' + issue + ') |');
  /* 英語の名簿は、番・騎士・叙任の日・願い出を日本語の名簿とそろえ、正した誤りの欄の空き方もそろえる（通し稽古で見つけた抜け）。 */
  const href = (x) => (/\]\(([^)]+)\)/.exec(x || '') || [, x || ''])[1];
  const twin = (a, b) => a.length === b.length && a.every((r, i) => b[i] && [0, 1, 2].every((k) => r[k] === b[i][k]) && href(r[4]) === href(b[i][4]) && !r[3] === !b[i][3]);
  const rows = rowsOf(mdJ);
  const html = B.page('KNIGHTS.md', 'knights.html', { md: mdJ, twin: 'knights.en.html' });
  ok('段 5：記し方のとおりに足した行（第 ' + n + ' 番）が名簿の頁の表に出て、日本語と英語の名簿の行がそろう。英語の行を足し忘れると、そろわない',
    rows.length === n && rows[n - 1][0] === String(n) && twin(rows, rowsOf(mdE)) && !twin(rows, rowsOf(ke)) && html.includes('<td>' + n + '</td><td>' + TRIAL.account + '</td><td>' + TRIAL.day + '</td>') && html.includes('<p class="notice">' + B.NOTICE + '</p>'));
  /* 段 6：官報の号・人口・新着の配信。 */
  const items = B.gazetteItems();
  const base = { timeline: B.timelineRows(), errata: B.tableRows('ERRATA.md'), ledger: B.readLedger() };
  const g = B.gazetteItems(Object.assign({}, base, { knights: rows })), kn = g.find((x) => x.key === 'K:' + n);
  const ax = B.atom('knights', rows);
  ok('段 6：試しの騎士は次の号（' + (items.length + 1) + '）に記し方の形で載り、人口は一人増え、新着の配信に叙任の日で出る。いまの号は動かない',
    kn && kn.no === items.length + 1 && kn.date === TRIAL.day && kj.includes('官報の布告は「' + kn.text.replace(TRIAL.account, 'アカウント名').replace(/^第 \d+ 番/, '第 1 番') + '」の形になります。')
    && items.every((x) => (g.find((y) => y.key === x.key) || {}).no === x.no) && B.population(undefined, rows) === B.population() + 1
    && ax.includes('<title>第 ' + n + ' 番の騎士：' + TRIAL.account + '</title>') && ax.includes('<updated>' + TRIAL.day + 'T00:00:00+09:00</updated>') && !/\]\(https:/.test(ax));
  const late = B.gazetteItems(Object.assign({}, base, { knights: rows.map((r, i) => (i === n - 1 ? r.map((x, k) => (k === 2 ? '2026-11-07' : x)) : r)) }));
  /* 通し稽古で見つけた二つの抜けは、2026-11-12 に決めて埋めた。抜けの文を表に残し、決めたことを記し方と叙任の規程に書く（日本語と英語）。 */
  ok('ほか：年表の最後の行より前の日を叙任の日にすると、号の並びが日付の順から外れる（通し稽古の表に、抜けとして書き、名簿の記し方で、行を決めた日のうちに足すと決めた）',
    !late.every((x, i) => i === 0 || late[i - 1].no === x.no + 1) && read('INSTITUTIONS.md').includes('叙任を決めた日より後の日付の行が年表にあると')
    && kj.includes('- 叙任の日：王が叙任を決めた日（日本時間）です。名簿の行は、決めたその日のうちに足します。')
    && kj.includes('官報の号は、年表と名簿に行を足した順に振ります。叙任の日は行を足す日と同じなので、古い日付の号が、新しい日付の号の後に来ることはありません。')
    && ke.includes('- Knighted: the day the King decided on the knighting (Japan time). The row is added on that same day.')
    && ke.includes('Gazette issues are numbered in the order rows are added to the timeline and the roll. As the day of knighting is the day the row is added, an older date never comes after a newer one.')
    && kj.includes('\n2026-11-12 に Claude が決めました。叙任の通し稽古で') && ke.includes('\nDecided by Claude on 2026-11-12, after the dry run of knighting'));
  ok('ほか：叙任したときは、願い出の issue に名簿の行へのリンクを添えて答え、issue を完了として閉じる（叙任の規程「名簿」、日本語と英語）。通し稽古の表は、二つの抜けを埋めたと書き、王に委ねる文を残さない',
    read('policies/knighting.md').includes('叙任したときは、運営者が願い出の issue に、名簿の行へのリンクを添えたコメントを書き、issue を「完了」として閉じます。')
    && read('policies/knighting.en.md').includes('On knighting, the operator posts a comment on the application issue with a link to the row of the roll, and closes the issue as completed.')
    && read('INSTITUTIONS.md').includes('叙任の日と号の並びの抜けと、願い出の issue への答えの抜けは、2026-11-12 に Claude が決めて埋めました。')
    && read('INSTITUTIONS.en.md').includes('were filled by decisions Claude made on 2026-11-12.')
    && (read('INSTITUTIONS.md').match(/。2026-11-12 に Claude が決めて、/g) || []).length === 2 && (read('INSTITUTIONS.en.md').match(/\. Decided by Claude on 2026-11-12 and written in/g) || []).length === 2
    && !/埋めるかどうかは、王が決めます|is for the King to decide/.test(read('INSTITUTIONS.md') + read('INSTITUTIONS.en.md')));
  ok('いまの名簿は、日本語と英語で行がそろう（' + B.tableRows('KNIGHTS.md').length + ' 行）', twin(rowsOf(kj), rowsOf(ke)));
  const ij = read('INSTITUTIONS.md'), ie = read('INSTITUTIONS.en.md');
  const tab = (t, h) => { const i = t.indexOf('\n## ' + h + '\n'); const j = t.indexOf('\n## ', i + 5); return i < 0 ? [] : t.slice(i, j < 0 ? undefined : j).split('\n').filter((l) => /^\| (\d+|ほか|Other) \|/.test(l)).map((l) => l.split(' | ')[0].slice(2)); };
  const tj = tab(ij, '叙任の通し稽古'), te = tab(ie, 'A dry run of knighting');
  ok('国の仕組みの叙任の通し稽古の表は、段 1 から 6 とほかの行を持ち、日本語と英語で行がそろい、本物の issue を開いていないと書く',
    JSON.stringify(tj.filter((x) => /^\d+$/.test(x))) === JSON.stringify(['1', '2', '3', '4', '5', '6']) && tj.length === te.length && tj.length > 6
    && ij.includes('本物の issue は開いていません。') && ie.includes('No real issue was opened.'));
}

console.log('\n58. トップの最初の画面と、狭い画面での読みやすさ');
{
  const idx = read('site/index.html');
  const fig = (/<figure class="first">([\s\S]*?)<\/figure>/.exec(idx) || [])[0] || '';
  const readme = read('README.md');
  const hero = (/<main id="main">\n<div class="hero">\n([\s\S]*?)\n<\/div>\n<blockquote>/.exec(idx) || [])[1] || '';
  ok('トップの最初の画面に、国の名（題）・一文・国旗（国のしるしへ）・国章・版図の地図（王の正誤表へ）を一つの枠に収め、創作の断りをそのすぐ後に置く。GitHub では印だけで見えない',
    !!fig && hero.startsWith('<h1>' + B.NAME + '<span class="la" lang="la">Regnum Nusquamae</span></h1>\n<p class="lede">' + B.LEDE + '</p>\n') && hero.endsWith(fig)
    && read('README.md').includes('\n> ' + B.LEDE)
    && /^<a href="symbols\.html"><img src="flag\.svg" alt="ヌスクァマの国旗（創作）"[^>]*><\/a><img class="crest" src="emblem\.svg" alt="ヌスクァマの国章（創作）"[^>]*><a href="errata\.html"><img src="territory\.svg" alt="ヌスクァマの版図の地図（創作）"/.test(fig.replace(/^<figure class="first">/, ''))
    && (idx.match(/src="emblem\.svg"/g) || []).length === 1
    && (idx.match(/<figure class="first">/g) || []).length === 1 && B.SOURCES.filter(([, d]) => d !== 'index.html').every(([, d]) => !read('site/' + d).includes('<figure class="first">'))
    && readme.indexOf('\n<!-- first -->\n') > 0 && readme.indexOf('\n<!-- first -->\n') < readme.indexOf('\n> これは創作であり、遊びです。'));
  ok('最初の画面の図の題は、地図が王の誤りで広がることを書き、色・形・数は代替テキストに書かない',
    fig.includes('<figcaption>国旗、国章、版図の地図。版図は、王が誤りを一つ認めるたびに広がります。</figcaption>') && !/alt="[^"]*(紺|金|\d)/.test(fig));
  ok('見出しは、日本語の語の途中で折り返さない（word-break: auto-phrase）。最初の画面の図は、狭い画面で低くし、640 px から高くする（国章は旗と地図より高く）',
    B.STYLE.includes('h1, h2, h3 { word-break: auto-phrase; }') && B.STYLE.includes('.first img { display: block; height: 80px; width: auto; }') && B.STYLE.includes('.first img.crest { height: 104px; }')
    && B.STYLE.includes('@media (min-width: 640px) { .first img { height: 128px; } .first img.crest { height: 160px; }'));
}

console.log('\n59. 頁の上の欄（国章・国の名・ラテン語の名・案内・言語の切り替え）と、どの頁にも同じ様式');
{
  const html = walk(path.join(ROOT, 'site')).filter((f) => f.endsWith('.html'));
  const WANT = { ja: ['宣言', '基本法', '制度', '騎士名簿', '官報', '暦', '王の正誤表'], en: ['Declaration', 'Basic Law', 'Institutions', 'Knights', 'Gazette', 'Calendar', 'Errata'] };
  const bad = { bar: [], nav: [], link: [], style: [] };
  for (const f of html) {
    const t = read('site/' + f);
    const en = /<html lang="en">/.test(t);
    const head = (/<header>([\s\S]*?)<\/header>/.exec(t) || [])[1] || '';
    /* 欄の形：国章（飾り）、国の名とラテン語の名のリンク、右端に言語の切り替え。その下に案内。 */
    const m = /^<div class="wrap">\n<div class="bar">([\s\S]*?)<\/div>\n<nav aria-label="([^"]+)"><ul>([\s\S]*?)<\/ul><\/nav>\n<\/div>$/.exec(head) || [];
    if (!new RegExp('^<img src="[^"]*emblem\\.svg" alt="" width="40" height="48"><a class="home" href="[^"]*index\\.html"><span class="name"' + (en ? ' lang="ja"' : '') + '>' + B.NAME + '</span><span class="la" lang="la">Regnum Nusquamae</span></a><a class="lang" [^>]+>[^<]+</a>$').test(m[1] || '')) bad.bar.push(f);
    const items = [...(m[3] || '').matchAll(/<li><a href="([^"]+)"( aria-current="page")?>([^<]+)<\/a><\/li>/g)];
    if (m[2] !== (en ? 'Main pages' : '主な頁') || items.map((x) => x[0]).join('') !== (m[3] || '') || JSON.stringify(items.map((x) => x[3])) !== JSON.stringify(WANT[en ? 'en' : 'ja'])) bad.nav.push(f);
    for (const [, href, cur] of items) {
      const [p, hash] = href.split('#');
      const target = f === '404.html' ? p.replace(/^\//, '') : path.posix.normalize(path.posix.join(path.posix.dirname(f), p));
      if (!fs.existsSync(path.join(ROOT, 'site', target))) { bad.link.push(f + ' → ' + href); continue; }
      const there = read('site/' + target);
      /* 案内は頁と同じ言語の頁を指し、節を指すときはその節の id が一つだけある。いまの頁を指す項にだけ aria-current を付ける。 */
      if (en !== target.endsWith('.en.html') || (hash && there.split(' id="' + hash + '"').length !== 2) || !!cur !== (!hash && target === f)) bad.link.push(f + ' → ' + href);
    }
    if ((/<style>([\s\S]*?)<\/style>/.exec(t) || [])[1] !== B.STYLE || (t.match(/<style>/g) || []).length !== 1) bad.style.push(f);
  }
  ok('どの頁（' + html.length + '）も、頁の上の欄に国章・国の名・ラテン語の名（Regnum Nusquamae）を並べ、言語の切り替えを右端に置く', bad.bar.length === 0, bad.bar.slice(0, 8).join(', '));
  ok('どの頁も、案内に宣言・基本法・制度・騎士名簿・官報・暦・王の正誤表の七つを、この順に、頁の言語で置く', bad.nav.length === 0, bad.nav.slice(0, 8).join(', '));
  ok('案内のリンクは、どれも同じ言語の頁（宣言と基本法はその節の id）を指し、いまの頁を指す項にだけ aria-current を付ける', bad.link.length === 0, bad.link.slice(0, 8).join(', '));
  ok('どの頁も、同じ一つの様式（build.js の STYLE）を持つ', bad.style.length === 0, bad.style.slice(0, 8).join(', '));
  ok('案内は狭い画面で折り返し、印刷では隠す', /header nav ul \{[^}]*flex-wrap: wrap;/.test(B.STYLE) && /@media print \{[^}]*header nav[^}]*\{ display: none; \}/.test(B.STYLE));
}

console.log('\n60. 法令の点検の記録（2026-11-12）');
{
  /* 点検の記録は、箇所・法令と条・要件・事実・判定・対応の表で、判定は五つのどれか。散文に書いた数（判定ごとの件数、問いの肢の数）は、
   * 表から数えた数と同じ（決めごと 5）。終わりに、調べた法令・取り寄せられなかった文・弁護士の確認を受けていないことを置く。
   * 表の「法令と条」に挙げた条は、見張りの表か一次資料の表にある。正した文は、正した形で頁に残る。 */
  const F = 'docs/legal-audit-2026-11-12.md';
  const a = fs.existsSync(path.join(ROOT, F)) ? read(F) : '';
  const part = (h) => { const i = a.indexOf('\n## ' + h + '\n'); if (i < 0) return ''; const j = a.indexOf('\n## ', i + 5); return a.slice(i + 1, j < 0 ? undefined : j); };
  const table = part('判定の表');
  const KINDS60 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const rows = table.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 |') && !l.startsWith('| --- |')).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
  ok('点検の記録の表は、箇所・法令と条・要件・事実・判定・対応の六つの欄を持ち、どの行の判定も五つのどれか（' + rows.length + ' 行）',
    table.includes('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n') && rows.length >= 40 && rows.every((r) => r.length === 6 && KINDS60.includes(r[4])),
    rows.filter((r) => r.length !== 6 || !KINDS60.includes(r[4])).map((r) => r[0]).join(' / '));
  const count = (k) => rows.filter((r) => r[4] === k).length;
  const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(table) || [])[1]);
  ok('判定ごとの件数と合計を、表から数えた数のとおりに書く（' + KINDS60.map((k) => k + ' ' + count(k)).join('、') + '）',
    KINDS60.every((k) => said(k) === count(k)) && Number((/合わせて (\d+) 件です。/.exec(table) || [])[1]) === rows.length);
  const S = JSON.parse(read('verification/statutes.json'));
  const P = JSON.parse(read('verification/sources.json'));
  const have = new Set(S.statutes.map((e) => e.name + ' ' + e.article.replace('_', 'の')));
  const names = [...new Set(S.statutes.map((e) => e.name))].sort((x, y) => y.length - x.length);
  const foreignKeys = Object.keys(P.sources).map((k) => k.replace(/\s+/g, ''));
  const strays = [];
  let cited = 0;
  for (const r of rows) {
    if (r[1].startsWith('なし')) continue;
    for (const piece of r[1].split('、')) {
      const law = names.find((n) => piece.startsWith(n));
      if (law) {
        for (const m of piece.slice(law.length).matchAll(/第(\d+)条(?:の(\d+))?/g)) { cited++; if (!have.has(law + ' ' + m[1] + (m[2] ? 'の' + m[2] : ''))) strays.push(r[0] + '：' + piece); }
      } else if (!foreignKeys.some((k) => k.endsWith(piece.replace(/（[^）]*）/g, '').replace(/\s+/g, '')))) strays.push(r[0] + '：' + piece);
    }
  }
  ok('表の「法令と条」に挙げた日本の条（' + cited + '）は見張りの表に、外国の条は一次資料の表にある', cited >= 60 && strays.length === 0, strays.join(' / '));
  const quiz = part('適法性の説明の問い 38 肢');
  const qs = [...quiz.matchAll(/^\| (\d+) \| (.) \| (.+) \|$/gm)];
  const qc = (m) => qs.filter((q) => q[2] === m).length;
  ok('問いの 38 肢は、1 から欠けずに並び、どれにも ○・×・？ と理由があり、肢の数を表から数えたとおりに書く（○ ' + qc('○') + '、× ' + qc('×') + '、？ ' + qc('？') + '）',
    qs.length === 38 && qs.every((q, i) => Number(q[1]) === i + 1 && '○×？'.includes(q[2]) && q[3].length > 4)
    && quiz.includes('問いの判定の数は、○ ' + qc('○') + ' 肢、× ' + qc('×') + ' 肢、？ ' + qc('？') + ' 肢です。'));
  const decided = part('決めたこと');
  const nDecided = decided.split('2026-11-12 に Claude が決めました。').length - 1;
  ok('決めたことの数（' + nDecided + '）を、文に同じに書き、どれにも理由を添える', nDecided === 3 && decided.includes('点検で選ぶところが三つありました。') && decided.split('2026-11-12 に Claude が決めました。').slice(1).every((x) => /ためです。/.test(x.split('\n\n')[0])));
  const heads = [...a.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  ok('記録は、調べた法令・取り寄せられなかった文・弁護士の確認の順で終わり、弁護士の確認を受けていないと書く',
    heads.slice(-3).join('|') === '調べた法令|取り寄せられなかった文|弁護士の確認' && part('弁護士の確認').includes('この点検は、弁護士の確認を受けていません。')
    && part('取り寄せられなかった文').split('\n').filter((l) => l.startsWith('- ')).length >= 5);
  const lj = read('policies/legality.md'), le = read('policies/legality.en.md');
  const URL60 = 'https://github.com/cpsbvbng26-dotcom/nusquama/blob/main/docs/legal-audit-2026-11-12.md';
  ok('適法性の説明は、点検の記録へつなぎ、言い切りすぎた結論・事業・写しの文を正した形で持つ（日本語と英語）',
    lj.includes('(' + URL60 + ')') && le.includes('(' + URL60 + ')') && !lj.includes('きわめて小さい') && !le.includes('very small')
    && lj.includes('条文からは決まらない点は、運営者の扱いを各節に書いています。\nただし、これは法的な保証ではありません。')
    && le.includes('Where the text does not settle a point, each section says how the operator treats it.\nThis is not a legal guarantee.')
    && lj.includes('- **ヌスクァマの事実**：何も売らず、広告を出さず、営利の事業を営まない。') && !lj.includes('広告を出さず、事業を営まない。')
    && lj.includes('他人の著作物は、この頁の「条文」と「原文」の欄に条約・法令・規約・説明の文を引くほかは、写していない。') && !lj.includes('他人の著作物を写していない。'));
  /* 2026-11-13 に改めた（王の正誤表 41）：限定のもとでも、日本の外の法令がどう及ぶかは条文から決まらず、運営者は受付を止めている。 */
  ok('日本の外の法令は、限定のもとでも叙任にどう及ぶかが条文から決まらず、受付を止めていること、イタリアの条は受ける人の住む国を要件にしないこと、GDPR の代理人を Claude が決めたことを書く（日本語と英語）',
    lj.includes('- これらの限定のもとでも、日本の外の法令が叙任にどう及ぶかは、取り寄せた条文からは決まらない。運営者は、受付を止めている（叙任の規程「受付の停止」）。') && le.includes('- Even under these limits, how laws outside Japan reach knighting is not settled by the fetched texts. The operator keeps applications paused (Rules on Knighting, "Pause in receiving applications").')
    && lj.includes('同条が禁じるのは、私人や団体が授けることで、受ける人の住む国を要件にしていない。') && le.includes("the recipient's country of residence is not an element")
    && lj.includes('代理人は指名していない。2026-11-12 に Claude が決めました。') && le.includes('Claude decided this on 2026-11-12'));
  ok('電気通信事業と定型約款の節を持ち、どちらも日本語と英語にある',
    lj.includes('\n### 電気通信事業（電気通信事業法第164条）\n') && le.includes('\n### Telecommunications business (Telecommunications Business Act, Article 164)\n')
    && lj.includes('\n### 定型約款（民法第548条の2・第548条の3・第548条の4）\n') && le.includes('\n### Standard terms (Civil Code, Articles 548-2, 548-3 and 548-4)\n'));
}

console.log('\n61. イタリアの国籍を持つ人の願い出と、良識の前提（2026-11-22 から）');
{
  /* 2026-11-12 に利用者が決めた。2026-11-22 から、イタリアの国籍を持つ人（重国籍を含む）の願い出を受けず、叙任は称号を遊びとして扱う良識ある人を前提とする。
   * 条件は、日本語と英語の規程・利用規約の予告・適法性の説明・様式の印・受付のコードのすべてに現れ、効力の日がそろう。
   * 理由は、常識に照らした場違いが先で、イタリアの 1951 年法律第 178 号第 8 条が後。どちらでも、及ぶおそれは減るだけでなくならないと書く。
   * 確かめる関数に、印を外した様式と前の文言の規程を渡し、落ちることも確かめる（壊して確かめる）。 */
  const K = require('../tools/knighting.js');
  const DAY = '2026-11-22';
  const files = ['policies/knighting.md', 'policies/knighting.en.md', 'policies/terms.md', 'policies/terms.en.md', 'policies/legality.md', 'policies/legality.en.md', 'tools/knighting-form.yml', 'tools/knighting.js'];
  const BOX_N = 'イタリアの国籍を持っていません（ほかの国籍と重ねて持つ場合も含みます。この印のない願い出は受けません）。';
  const BOX_P = '称号を遊びとして扱い、規程の禁じる使い方をしません（この国の外で使う、実在の称号や叙勲と誤認させる、履歴書・名刺などに書く、売る、人をだますために使う、のどれもしません。この印のない願い出は受けません）。';
  const before = (s, a, b) => s.indexOf(a) >= 0 && s.indexOf(b) > s.indexOf(a);
  function verdict(x, k) {
    const bad = [];
    const need = (f, list) => list.forEach((s) => { if (!x[f].includes(s)) bad.push(f + '：' + s.slice(0, 40)); });
    need('policies/knighting.md', [DAY + ' から、イタリアの国籍を持つ人は、日本に住んでいても、ほかの国籍と重ねて持っていても、願い出ることができません。', 'イタリアの国籍を持つ人と、「外国の称号を縛る国」の国籍を持つ人を除き、国籍は問いません。', '\n## 良識の前提\n', '同条の授けた者の罰が運営者に及ぶかは、取り寄せた条文からは決まりません。運営者は、そのために受付を止めています']);
    need('policies/knighting.en.md', ['From ' + DAY + ', a person who holds Italian nationality may not apply, even if they live in Japan, and even if they also hold another nationality.', '\n## The premise of good sense\n',
      'From ' + DAY + ', knighting presumes that the applicant is a person of good sense who treats the title as play.', 'From ' + DAY + ', the applicant ticks a box in the form for this premise.', "Whether the article's penalty for conferring reaches the operator is not settled by the fetched texts. For that reason, the operator keeps applications paused"]);
    need('policies/terms.md', [DAY + ' から、イタリアの国籍を持つ人は、', DAY + ' から、叙任は、願い出る人が称号を遊びとして扱う良識ある人であることを前提とし']);
    need('policies/terms.en.md', ['From ' + DAY + ', people who hold Italian nationality may not apply', 'From ' + DAY + ', knighting presumes that the applicant is a person of good sense']);
    need('policies/legality.md', ['- ' + DAY + ' から、イタリアの国籍を持つ人（重国籍を含む）の願い出も受けない。', '[叙任の規程](./knighting.md)「良識の前提」。']);
    need('policies/legality.en.md', ['- From ' + DAY + ', applications from people who hold Italian nationality (including dual nationals) are not accepted either.', ', "The premise of good sense".', '- Even under these limits, how laws outside Japan reach knighting is not settled by the fetched texts.']);
    need('tools/knighting-form.yml', ['        - label: ' + BOX_N + '\n          required: true\n', '        - label: ' + BOX_P + '\n          required: true\n']);
    /* 前の文言（国籍を問わない）が、規程にも様式にも残っていない。 */
    if (/(?<!除き、)国籍は問いません|(?<!除き、)国籍は問わない/.test(x['policies/knighting.md'] + x['policies/legality.md'] + x['tools/knighting-form.yml'])) bad.push('前の文言「国籍は問いません」が残る');
    if (/whatever their nationality\.\n|may apply for knighthood, whatever their nationality/.test(x['policies/knighting.en.md'] + x['policies/terms.en.md'] + x['policies/legality.en.md'])) bad.push('前の文言「whatever their nationality」が残る');
    /* 理由は常識が先で、法令が後。数を書いたとおりに並べる（決めごと 5）。 */
    if (!(x['policies/knighting.md'].includes('理由は二つです。\n一つめに、') && before(x['policies/knighting.md'], '\n一つめに、イタリアの国民が日本のミクロネーションの騎士になることは、常識に照らして', '\n二つめに、イタリアの 1951 年法律第 178 号第 8 条は') && !x['policies/knighting.md'].includes('\n三つめに、'))) bad.push('叙任の規程の理由の順と数');
    if (!(x['policies/knighting.en.md'].includes('There are two reasons.\nFirst, by plain common sense,') && before(x['policies/knighting.en.md'], '\nFirst, by plain common sense,', '\nSecond, Article 8 of Italy') && !x['policies/knighting.en.md'].includes('\nThird, '))) bad.push('英語の叙任の規程の理由の順と数');
    if (!before(x['policies/legality.md'], '常識に照らして場違いであることと、', '上の条が使う者も罰すること') || !before(x['policies/legality.en.md'], 'by plain common sense, an Italian national', 'and that the article also punishes anyone who uses such a title')) bad.push('適法性の説明の理由の順');
    /* 良識の前提の決まりは、日本語と英語で同じ数だけ並ぶ。 */
    const items = (s, h) => { const i = s.indexOf('\n## ' + h + '\n'); const j = s.indexOf('\n## ', i + 4); return i < 0 ? 0 : s.slice(i, j).split('\n').filter((l) => l.startsWith('- ')).length; };
    if (!(items(x['policies/knighting.md'], '良識の前提') === 5 && items(x['policies/knighting.en.md'], 'The premise of good sense') === 5)) bad.push('良識の前提の決まりの数');
    /* 受付のコード：様式の印の文を、その日から求める。 */
    if (!(k.NATIONALITY_FROM === DAY && k.PREMISE_FROM === DAY && BOX_N.startsWith(k.NATIONALITY) && BOX_P.startsWith(k.PREMISE)
      && [k.NATIONALITY, k.PREMISE].every((s) => k.DATED.some((d) => d.text === s && d.from === DAY)) && x['tools/knighting.js'].includes("const NATIONALITY = 'イタリアの国籍を持っていません';"))) bad.push('受付のコード');
    return bad;
  }
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const bad = verdict(real, K);
  ok('イタリアの国籍を持つ人の願い出を受けないことと良識の前提が、日本語と英語の規程・利用規約・適法性の説明・様式の印・受付のコードにそろい、効力の日は ' + DAY + '、理由は常識が先', bad.length === 0, bad.join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const breaks = [
    ['様式から国籍の印を外す', mut('tools/knighting-form.yml', '        - label: ' + BOX_N + '\n          required: true\n', '')],
    ['様式から良識の前提の印を外す', mut('tools/knighting-form.yml', '        - label: ' + BOX_P + '\n          required: true\n', '')],
    ['様式を前の文言（国籍は問いません）に戻す', mut('tools/knighting-form.yml', 'イタリアと、叙任の規程「外国の称号を縛る国」の国籍を持つ人を除き、国籍は問いません。2026-12-15 から', '国籍は問いません。2026-12-15 から')],
    ['叙任の規程を前の文言に戻す', mut('policies/knighting.md', 'イタリアの国籍を持つ人と、「外国の称号を縛る国」の国籍を持つ人を除き、国籍は問いません。', '国籍は問いません。')],
    ['英語の利用規約を前の文言に戻す', mut('policies/terms.en.md', 'may apply for knighthood; nationality does not matter, except that people who hold Italian nationality, or the nationality of a country that restricts foreign titles, are excluded', 'may apply for knighthood, whatever their nationality')],
    ['理由の順を入れ替える', mut('policies/knighting.md', '一つめに、イタリアの国民', '三つめに、イタリアの国民')],
  ];
  const kBreak = Object.assign({}, K, { DATED: K.DATED.filter((d) => d.text !== K.NATIONALITY) });
  const caught = breaks.filter(([, x]) => verdict(x, K).length > 0).map(([n]) => n).concat(verdict(real, kBreak).length > 0 ? ['受付のコードから国籍の印を外す'] : []);
  ok('壊して確かめる：印を外す・前の文言に戻す・理由の順を崩す・受付のコードから外す、のどれでも落ちる（' + caught.length + ' / ' + (breaks.length + 1) + '）', caught.length === breaks.length + 1);
  const ej = B.errataEntries().find((e) => e.right.includes('イタリアの国籍を持つ人'));
  ok('王の正誤表に、前の文と、利用者が決めたことと Claude が決めた細目を、理由とともに記し、年表に行がある（日本語と英語）',
    !!ej && ej.kind.ja === '範囲' && ej.wrong.includes('国籍は問いません。') && (ej.right.match(/2026-11-12 に利用者が決めました。/g) || []).length === 2 && (ej.right.match(/2026-11-12 に Claude が決めました。/g) || []).length === 2
    && (ej.en[4] || '').includes('The owner decided this on 2026-11-12.') && B.timelineRows().some((r) => r[0].startsWith('2026-11-12') && r[1].includes('イタリアの国籍を持つ人') && r[1].includes('良識ある人') && r[2].includes('Italian nationality')));
}

console.log('\n62. 法令の点検の続き：取り寄せた周辺の文と、外国の法令に触れる点を減らす言い方（2026-11-12）');
{
  /* 点検で取り寄せられなかった文と、条を解釈する公の文書を取り寄せ、確かめ直した表を点検の記録に置いた。
   * 表は六つの欄で、判定は五つのどれか。判定ごとの件数は表から数えたとおり（決めごと 5）。「法令と条」は見張りの表か一次資料の表にある。
   * 引いた文は、一次資料の表の文と一字一句同じで、表の文は、取り寄せた窓（SHA-256 を記した）にそのまま現れる。
   * 「授ける称号」を「贈る騎士の呼び名」に改め、勲章・栄典・騎士の位ではないと書いた文と、個人情報の取り扱いに足した文が、日本語と英語にそろう。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const crypto = require('crypto');
  const F62 = 'docs/legal-audit-2026-11-12.md';
  const S62 = JSON.parse(read('verification/statutes.json'));
  const files = [F62, 'verification/sources.json', 'verification/sources-raw.json', 'policies/terms.md', 'policies/terms.en.md', 'policies/knighting.md', 'policies/knighting.en.md',
    'KNIGHTS.md', 'KNIGHTS.en.md', 'README.md', 'PRESS.md', 'PRESS.en.md', 'tools/knighting-form.yml', 'build.js', 'policies/privacy.md', 'policies/privacy.en.md',
    'policies/legality.md', 'policies/legality.en.md', 'policies/exchange.md', 'policies/exchange.en.md'];
  const NAME_JA = '騎士の呼び名は、勲章・栄典・騎士の位ではなく、法的な効力もありません。';
  const NAME_EN = 'are not decorations, honours or ranks of knighthood, and have no legal effect.';
  const KINDS62 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const squeeze = (x) => x.replace(/ ([).,;])/g, '$1');
  const sha = (x) => crypto.createHash('sha256').update(x, 'utf8').digest('hex');
  function verdict(x) {
    const bad = [];
    const a = x[F62];
    const i = a.indexOf('\n## 2026-11-12 の続き：取り寄せた周辺の文\n'), j = a.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : a.slice(i, j);
    const heads = [...a.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    /* 2026-11-12 の二度目の見落としの節（67）はこの節のすぐ後に、三度目の見落としの節（68）、五度目の見落としの節（69）、六度目の見落としの節（70）、七度目の見落としの節（71）、八度目の見落としの節（73）、十一度目の見落としの節（74）、公開の頁の書き方の節（76）、十三度目の見落としの節（77）、十四度目の見落としの節（78）、十五度目の見落としの節（79）、十六度目の見落としの節（80）、運営理念・声明の節（81）、形を保って詰める節（82）、名称と商標の節（89）、参加のハードルの節（90）、日本の外に出たことがないことの節（94）、参加の条件を七つ厳しくする節（96）、イタリアの法令で授けることがどこまで罪になるかの節（99）、日本の国籍の書類による確かめの節（100）はその後に置く。並びは一通りに固める。 */
    if (heads.slice(-31).join('|') !== '2026-11-12 の続き：取り寄せた周辺の文|2026-11-12 の続き：二度目の見落とし|2026-11-12 の続き：三度目の見落とし|2026-11-12 の続き：五度目の見落とし|2026-11-12 の続き：六度目の見落とし|2026-11-12 の続き：七度目の見落とし|2026-11-12 の続き：八度目の見落とし|2026-11-12 の続き：十一度目の見落とし|2026-11-13：公開の頁の書き方|2026-11-13：十三度目の見落とし|2026-11-13：十四度目の見落とし|2026-11-13：十五度目の見落とし|2026-11-13：十六度目の見落とし|2026-11-13：運営理念・声明|2026-11-14：形を保って詰める|2026-11-14：突き合わせの受付|2026-11-15：十八度目の点検|2026-11-15：点検の答え|2026-11-15：自動化を固める|2026-11-18：名称と商標|2026-11-19：参加のハードル|2026-11-23：日本の外に出たことがないこと|2026-11-24：参加の条件を七つ厳しくする|2026-11-26：イタリアの法令で、授けることがどこまで罪になるか|2026-11-26：日本の国籍の書類による確かめ|2026-11-30：会って話をする確かめと、会った場での叙任|2026-11-30：リアルで合法的な接点と、issue での願い出を閉じること|2026-11-30：法の詰めと、SNS の断り|調べた法令|取り寄せられなかった文|弁護士の確認') bad.push('記録の節の並び');
    const t0 = sec.indexOf('\n### 確かめ直した表\n'), t1 = sec.indexOf('\n### ', t0 + 5);
    const table = t0 < 0 ? '' : sec.slice(t0, t1);
    const rows = table.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 |') && !l.startsWith('| --- |')).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (!table.includes('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n') || rows.length < 20 || !rows.every((r) => r.length === 6 && KINDS62.includes(r[4]))) bad.push('確かめ直した表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(table) || [])[1]);
    if (!KINDS62.every((k) => said(k) === rows.filter((r) => r[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(table) || [])[1]) !== rows.length) bad.push('確かめ直した表の件数');
    const P = JSON.parse(x['verification/sources.json']), R = JSON.parse(x['verification/sources-raw.json']);
    const have = new Set(S62.statutes.map((e) => e.name + ' ' + e.article.replace('_', 'の')));
    const names = [...new Set(S62.statutes.map((e) => e.name))].sort((p, q) => q.length - p.length);
    const keys = Object.keys(P.sources).map((k) => k.replace(/\s+/g, ''));
    for (const r of rows) for (const piece of r[1].split('、')) {
      const law = names.find((n) => piece.startsWith(n));
      if (law) { for (const m of piece.slice(law.length).matchAll(/第(\d+)条(?:の(\d+))?/g)) if (!have.has(law + ' ' + m[1] + (m[2] ? 'の' + m[2] : ''))) bad.push('見張りの表にない条：' + piece); }
      else if (!keys.includes(piece.replace(/\s+/g, '')) && !keys.some((k) => k.endsWith(piece.replace(/\s+/g, '')))) bad.push('一次資料の表にない：' + piece);
    }
    /* 引いた文：印の名は一次資料の表にあり、引用は表の文と一字一句同じ。表の文は、SHA-256 を記した取り寄せた窓に現れる。 */
    /* 八度目の見落とし（73）の節も、GitHub の規約の文をここと同じ形で引く。 */
    const i8 = a.indexOf('\n## 2026-11-12 の続き：八度目の見落とし\n'), sec8 = i8 < 0 ? '' : a.slice(i8, a.indexOf('\n## ', i8 + 5));
    /* 十一度目の見落とし（74）の節も、Internet Archive の利用規約の文をここと同じ形で引く。 */
    const i11 = a.indexOf('\n## 2026-11-12 の続き：十一度目の見落とし\n'), sec11 = i11 < 0 ? '' : a.slice(i11, a.indexOf('\n## ', i11 + 5));
    /* 十三度目の見落とし（77）の節も、イタリアの刑法典の条をここと同じ形で引く。 */
    const i13 = a.indexOf('\n## 2026-11-13：十三度目の見落とし\n'), sec13 = i13 < 0 ? '' : a.slice(i13, a.indexOf('\n## ', i13 + 5));
    /* 2026-11-26 の節（99）も、取り寄せた文をここと同じ形で引く。 */
    const i26 = a.indexOf('\n## 2026-11-26：イタリアの法令で、授けることがどこまで罪になるか\n'), sec26 = i26 < 0 ? '' : a.slice(i26, a.indexOf('\n## ', i26 + 5));
    const quotes = [...(sec + sec8 + sec11 + sec13 + sec26).matchAll(/<!-- 原文 (.+?) -->\n> (.+)\n/g)];
    const fresh = Object.keys(P.sources).filter((k) => P.sources[k].quoted_in === F62);
    if (fresh.length < 30 || !fresh.every((k) => quotes.some((q) => q[1] === k))) bad.push('引いていない文がある');
    for (const [, k, q] of quotes) {
      const v = P.sources[k];
      if (!v || v.quote !== q) { bad.push('引用が表と違う：' + k); continue; }
      const r = R.sources[v.from] || {};
      /* 法令・条約と国の機関の文は窓に、それ以外の文は抜き出した箇所に現れる。窓は記した値と同じ。全文の値は記した値と同じ。 */
      const w = (r.whole ? r.windows || [] : r.spans || []).find((y) => squeeze(y).includes(v.quote));
      if (!w || (r.whole && sha(w) !== v.window_sha256) || r.sha256_full !== v.sha256_full) bad.push('取り寄せた窓と違う：' + k);
    }
    /* 取り寄せた文から読める事実：除外の一覧に 1951 年法律第 178 号がなく、米州機構の一覧に日本がない。 */
    const win = (key) => ((R.sources[key] || {}).windows || []).concat((R.sources[key] || {}).spans || []).join(' ');
    if (!win('italy-depenalizzazione-allegato').includes('Proprieta\' intellettuale e industriale') || /3 marzo 1951/.test(win('italy-depenalizzazione-allegato'))) bad.push('除外の一覧の全体が窓にない、または 1951 年法律第 178 号が載っている');
    if (!win('montevideo-parties').includes('Venezuela') || /Japan/.test(win('montevideo-parties'))) bad.push('米州機構の一覧の全体が窓にない、または日本が載っている');
    /* 取り寄せられなかった文は、書いた数のとおりに並ぶ。 */
    const k0 = a.indexOf('\n## 取り寄せられなかった文\n'), k1 = a.indexOf('\n## ', k0 + 5);
    const miss = k0 < 0 ? '' : a.slice(k0, k1);
    const nMiss = miss.split('\n').filter((l) => l.startsWith('- ')).length;
    if (!miss.includes('いまも公式の所在から取り寄せられないものは、次の ' + nMiss + ' 件です。') || nMiss < 1 || /Q1-62|当事国の一覧（米州機構）|第164条第1項第3号の指定/.test(miss)) bad.push('取り寄せられなかった文の数と中身');
    /* 言い方：贈る騎士の呼び名。前の「授ける称号」はどこにも残らない。 */
    const need = (f, list) => list.forEach((s) => { if (!x[f].includes(s)) bad.push(f + '：' + s.slice(0, 30)); });
    need('README.md', ['> ここで贈る' + NAME_JA]);
    need('PRESS.md', ['ヌスクァマは国家ではなく、ここで贈る' + NAME_JA]);
    need('PRESS.en.md', ['Nusquama is not a state, and the knightly names it gives ' + NAME_EN]);
    need('tools/knighting-form.yml', ['ここで贈る' + NAME_JA, '下の誓いで同意する前に、その節を確かめてください。']);
    need('build.js', ["ここで贈る" + NAME_JA + "';", 'The knightly names it gives ' + NAME_EN + "';"]);
    need('policies/terms.md', ['叙任は、どの国の勲章・栄典・騎士の位（騎士団の位を含みます）を授けるものでもなく、']);
    need('policies/terms.en.md', ['Knighting does not confer a decoration, honour or rank of knighthood (including a rank in an order) of any country;']);
    need('policies/knighting.md', ['叙任は、どの国の勲章・栄典・騎士の位を授けるものでもありません。']);
    need('policies/knighting.en.md', ['Knighting does not confer a decoration, honour or rank of knighthood of any country.']);
    need('KNIGHTS.md', ['> 騎士の呼び名は、どの国の勲章・栄典・騎士の位でもありません。']);
    need('KNIGHTS.en.md', ['> The name of knight is not a decoration, honour or rank of knighthood of any country.']);
    need('policies/exchange.md', ['ヌスクァマが贈るのは、叙任の規程による騎士の呼び名だけです。']);
    need('policies/exchange.en.md', ['The only thing Nusquama gives is the name of knight under the Rules on Knighting.']);
    for (const f of ['README.md', 'PRESS.md', 'tools/knighting-form.yml', 'build.js', 'policies/exchange.md']) if (/授ける称号に|ヌスクァマが授けるのは/.test(x[f])) bad.push(f + '：前の文言「授ける称号」が残る');
    for (const f of ['PRESS.en.md', 'build.js', 'policies/exchange.en.md']) if (/the titles it gives have no legal effect|The titles it gives have no legal effect|gives is knighthood under/.test(x[f])) bad.push(f + '：前の英語の文言が残る');
    /* 個人情報の取り扱い：米国の制度の調べと、両社の措置を確かめられないこと（日本語と英語）。 */
    need('policies/privacy.md', ['米国は EU の十分性認定を受けておらず、APEC の CBPR システムに 2012 年 7 月 25 日から参加しています。', '運営者には確かめられません。', '（個人情報保護法施行規則第17条第4項）']);
    need('policies/privacy.en.md', ['has no adequacy decision of the EU and has taken part in the APEC CBPR system since 25 July 2012.', 'The operator cannot confirm whether GitHub and Vercel take all the measures', '(Article 17(4) of the Enforcement Rules']);
    /* 適法性の説明：取り寄せて確かめたことを、確かめていないと書かない（日本語と英語）。 */
    need('policies/legality.md', ['授けた者の罰（六月から二年）が国外で授けた外国人に及ぶかは、刑法典第 7 条・第 8 条・第 10 条からは決まらない。運営者は、確かめ終えるまで受付を止めている（叙任の規程「受付の停止」）。', '批准の寄託先である[米州機構（OAS）の一覧]', '州法の条は、Internet Archive の写しで確かめた（点検の記録）。', '総務省の参入マニュアルは、自らの情報だけを発信するサイトと問合せの受付を、事業に当たらないとする。']);
    need('policies/legality.en.md', ['is not settled by Articles 7, 8 and 10 of the Italian Penal Code; the operator keeps applications paused until this is checked', 'which holds the ratifications.', 'was read on 2026-11-12 in an Internet Archive copy', "The Ministry's entry manual (supplement) treats a website"]);
    if (/刑法典第 10 条を取り寄せられず|寄託者である\[米州機構|読んでいない。|この点は確かめていない。/.test(x['policies/legality.md'])) bad.push('適法性の説明に前の文が残る');
    return bad;
  }
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const bad = verdict(real);
  ok('点検の続きの表・引いた文・取り寄せられなかった文、「贈る騎士の呼び名」と個人情報の取り扱いに足した文が、取り寄せた文と日本語と英語にそろう', bad.length === 0, bad.join(' / '));
  const mut = (f, p, q) => Object.assign({}, real, { [f]: real[f].replace(p, q) });
  const P0 = JSON.parse(real['verification/sources.json']);
  const k10 = 'イタリア 刑法典 第10条';
  const breaks = [
    ['引いた文を一字変える', mut(F62, '> ' + P0.sources[k10].quote, '> ' + P0.sources[k10].quote.replace('un anno', 'due anni'))],
    ['一次資料の表の文を一字変える', mut('verification/sources.json', P0.sources[k10].quote, P0.sources[k10].quote.replace('un anno', 'due anni'))],
    ['窓の SHA-256 を変える', mut('verification/sources.json', P0.sources[k10].window_sha256, '0'.repeat(64))],
    ['案内の引用に記した全文の SHA-256 を変える（取り寄せ直して文が変わったのと同じ）', mut('verification/sources.json', P0.sources['イタリア 首相府 勲章の使用の案内（使う者）'].sha256_full, '0'.repeat(64))],
    ['取り寄せた案内の全文の SHA-256 を変える', mut('verification/sources-raw.json', JSON.parse(real['verification/sources-raw.json']).sources['italy-pcm-uso-archive'].sha256_full, '1'.repeat(64))],
    ['案内の抜き出した箇所から引用を外す', mut('verification/sources-raw.json', JSON.stringify(JSON.parse(real['verification/sources-raw.json']).sources['italy-pcm-uso-archive'].spans[0]).slice(1, 40), 'X')],
    ['判定の数を変える', mut(F62, '問題なし 13 件で、合わせて 21 件です。', '問題なし 14 件で、合わせて 21 件です。')],
    ['表に一次資料の表にない文書を挙げる', mut(F62, '| イタリア 刑法典 第10条 |', '| イタリア 刑法典 第11条 |')],
    ['取り寄せられなかった文の数を変える', mut(F62, '次の 8 件です。', '次の 7 件です。')],
    ['README を前の文言に戻す', mut('README.md', '> ここで贈る' + NAME_JA, '> ここで授ける称号に、法的な効力はありません。')],
    ['頁の断りを前の文言に戻す', mut('build.js', "ここで贈る" + NAME_JA + "';", "ここで授ける称号に、法的な効力はありません。';")],
    ['名簿の断りを外す', mut('KNIGHTS.en.md', '> The name of knight is not a decoration, honour or rank of knighthood of any country.\n', '')],
    ['個人情報の取り扱いから両社の措置の文を外す', mut('policies/privacy.md', '運営者には確かめられません。', '')],
    ['適法性の説明を前の文に戻す', mut('policies/legality.md', '州法の条は、Internet Archive の写しで確かめた（点検の記録）。', '州の法令の頁は、機械からの取得を止める仕組みがあるので、読んでいない。')],
    ['除外の一覧に 1951 年法律第 178 号を載せる', mut('verification/sources-raw.json', 'Proprieta\' intellettuale e industriale', 'Legge 3 marzo 1951, n. 178. Proprieta\' intellettuale e industriale')],
  ];
  const caught = breaks.filter(([, x]) => verdict(x).length > 0).map(([n]) => n);
  ok('壊して確かめる：引用・表・窓の値・件数・言い方・足した文・前の文に戻す、のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([n]) => !caught.includes(n)).map(([n]) => n).join(' / '));
}

console.log('\n63. 叙任の願い出の受付の停止（2026-11-12 から。終わりは日付でなく、点検の記録に記した決めで決まる）');
{
  /* 2026-11-12 に利用者が決めた。2026-11-12 0 時（日本時間）から後に開かれた願い出は受けず、自動の確認が停止を書いて閉じる。
   * 2026-11-13 に Claude が決めた（点検の記録「2026-11-13：十三度目の見落とし」）：停止は 2026-11-22 0 時にひとりでに終わらない。
   * 終わるのは、tools/knighting.js の REOPEN が、点検の記録の表の行（その日と「受付に戻す」を書いた行）を指したときだけ。
   * 時刻と決めを外から渡して、決めのないあいだはどの日も止まり、決めがあればその時刻から受けることを確かめる。
   * 様式・規程・利用規約・README・物語・紹介の頁の文が日本語と英語にそろい、2026-11-22 に受付に戻ると書く文が残らない。
   * 確かめる関数に壊したコードと文を渡し、落ちることも確かめる（壊して確かめる）。 */
  const AUD63 = 'docs/legal-audit-2026-11-12.md';
  const files = ['tools/knighting.js', 'tools/knighting-form.yml', 'policies/knighting.md', 'policies/knighting.en.md', 'policies/terms.md', 'policies/terms.en.md', 'README.md',
    'STORY.md', 'STORY.en.md', 'PRESS.md', 'PRESS.en.md', 'PLAY.md', 'PLAY.en.md', 'founding.en.md', 'ERRATA.md', 'ERRATA.en.md', AUD63];
  /* files には、下で GEN63 を足す（生成した官報・配信・合本・トップの頁）。 */
  const load = (src) => { const m = { exports: {} }; new Function('require', 'module', 'exports', '__dirname', src.replace(/^#!.*\n/, ''))(require, m, m.exports, path.join(ROOT, 'tools')); return m.exports; };
  const FORM = (boxes) => '### 訂正への公開のリンク\n\nhttps://example.org/fix\n\n### 何を誤り、どう正したか\n\n自分の記事の年を誤り、正誤表で正しました。\n\n### 誓い\n\n' + boxes.map((b) => '- [X] ' + b).join('\n') + '\n';
  /* 2026-11-22 に受付に戻ると書いていた前の文。公開の頁と様式に残らない（王の正誤表は記録なので数えない）。 */
  const OLD63 = ['2026-11-22 0 時（日本時間）より前は', '2026-11-22 0 時（日本時間）から、', 'ひとりでに受付に戻', '人の手を待たずに受付に戻り', 'until 00:00 on 2026-11-22', 'paused until', 'receiving resumes without anyone acting', 'From 00:00 on 2026-11-22 (Japan time), open an issue', 'applications reopen under the revised rules', 'Applications are paused until 2026-11-22', '受付は 2026-11-22 まで止めている'];
  const PUBLIC63 = ['tools/knighting-form.yml', 'policies/knighting.md', 'policies/knighting.en.md', 'policies/terms.md', 'policies/terms.en.md', 'STORY.md', 'STORY.en.md', 'PRESS.md', 'PRESS.en.md'];
  /* 2026-11-13 に広げた（点検の記録「2026-11-13：十四度目の見落とし」）：README の年表の行と、生成した官報の頁・一号ごとの頁・配信・月ごとの合本・トップの頁も数える。
   * 前は README の年表の行を数えず、第 48 号の文が残っていた。のちに改めた号（build.js の LATER）の文だけは、注を添えた形のまま除く。注がなければ除かれず、落ちる。 */
  const GEN63 = ['site/index.html', 'site/gazette.html', 'site/gazette.en.html', 'site/gazette.xml']
    .concat(fs.readdirSync(path.join(ROOT, 'site', 'gazette')).map((f) => 'site/gazette/' + f), fs.readdirSync(path.join(ROOT, 'site', 'monthly')).map((f) => 'site/monthly/' + f));
  const NOTED63 = B.gazetteItems().filter((g) => Object.prototype.hasOwnProperty.call(B.LATER, g.key)).flatMap((g) => [g.text, g.textEn]);
  const dec63 = (t) => t.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const strip63 = (t) => NOTED63.reduce((a, n) => a.split(n).join(''), dec63(t));
  OLD63.push('2026-11-22 0 時（日本時間）まで、叙任の願い出の受付を止める', 'receiving resumes by itself');
  const TRIAL = { at: '2026-12-01T00:00:00+09:00', record: '試しの行' };
  const TRIAL_ROW = '| 試しの行 | なし | 2026-12-01 に受付に戻す | なし | 問題なし | なし |';
  /* 2026-11-26 から、受付に戻す決めは、イタリアの法令が叙任に及ばないことの確かめの行も要る（検査 99）。試しの行は、まだ読んでいない試しの出典を挙げる。 */
  const SRC63 = Object.assign({}, JSON.parse(read('verification/sources.json')).sources, { '試しの新しい出典': { quote: '試し' } });
  const FIND63 = '| イタリアの法令が叙任に及ばないことの確かめ | 試しの新しい出典 | 刑法典第7条第5号・刑法典第7条第1号・刑法典第8条・刑法典第6条 | オンラインで日本の国籍の人に授けること | 問題なし | 試し |';
  const cells = (l) => l.replace(/^\| | \|$/g, '').split(' | ');
  function verdict(x) {
    const bad = [];
    let K;
    try { K = load(x['tools/knighting.js']); } catch (e) { return ['受付のコードが読めない：' + e.message]; }
    if (typeof K.paused !== 'function' || typeof K.reopenProblem !== 'function') return ['停止の判定か、決めを確かめる関数がない'];
    /* 決めのない今：停止の始まりより前は受け、始まりから後は、2026-11-22 を過ぎても止まる。 */
    if (K.REOPEN !== null) { const p = K.reopenProblem(K.REOPEN, x[AUD63]); if (p) bad.push('受付に戻す決めが記録に拠らない：' + p); }
    const now = [['2026-11-11T23:59:59+09:00', false], ['2026-11-12T00:00:00+09:00', true], ['2026-11-21T23:59:59+09:00', true], ['2026-11-21T15:00:00Z', true], ['2026-11-22T00:00:00+09:00', true], ['2026-11-23T12:00:00+09:00', true], ['2027-01-01T00:00:00+09:00', true], ['2030-06-01T00:00:00+09:00', true]];
    const wrong = now.filter(([t, v]) => K.paused(t, null) !== v).map(([t]) => t);
    if (wrong.length) bad.push('決めのないときの停止の時刻：' + wrong.join(', '));
    if (K.REOPEN === null && now.some(([t, v]) => K.paused(t) !== v)) bad.push('既定の決めで、停止が日付で終わる');
    /* 決めを渡すと、その時刻から受ける。 */
    const withR = [['2026-11-11T23:59:59+09:00', false], ['2026-11-30T23:59:59+09:00', true], ['2026-11-30T15:00:00Z', false], ['2026-12-01T00:00:00+09:00', false], ['2027-01-01T00:00:00+09:00', false]];
    const wrongR = withR.filter(([t, v]) => K.paused(t, TRIAL) !== v).map(([t]) => t);
    if (wrongR.length) bad.push('決めのあるときの停止の時刻：' + wrongR.join(', '));
    /* 決めは、記録の表の行に拠るときだけ効く。 */
    const rec = x[AUD63] + '\n' + TRIAL_ROW + '\n' + FIND63 + '\n';
    if (K.reopenProblem(TRIAL, rec, SRC63) !== null) bad.push('記録に行のある決めが通らない');
    if (K.reopenProblem(TRIAL, x[AUD63] + '\n' + FIND63 + '\n', SRC63) === null) bad.push('記録に行のない決めが通る');
    if (K.reopenProblem(TRIAL, x[AUD63] + '\n| 試しの行 | なし | 受付に戻す | なし | 問題なし | なし |\n' + FIND63 + '\n', SRC63) === null) bad.push('日付のない行の決めが通る');
    if (K.reopenProblem({ at: '2026-11-21T00:00:00+09:00', record: '試しの行' }, x[AUD63] + '\n| 試しの行 | なし | 2026-11-21 に受付に戻す | なし | 問題なし | なし |\n' + FIND63 + '\n', SRC63) === null) bad.push('改めた規程の効力の日より前に戻す決めが通る');
    if (K.reopenProblem({ at: '2026-12-01T00:00:00Z', record: '試しの行' }, rec, SRC63) === null) bad.push('日本時間でない決めが通る');
    if (K.reopenProblem(TRIAL, x[AUD63] + '\n' + TRIAL_ROW + '\n', SRC63) === null) bad.push('イタリアの法令の確かめの行のない決めが通る');
    if (K.reopenProblem(null, '') !== null) bad.push('決めのないときに理由を返す');
    /* 受付に戻った後は、改めた規程の印で確かめる。 */
    const oaths = K.requiredOaths(x['tools/knighting-form.yml']);
    const after = K.check(K.parse(FORM(oaths.concat(K.DATED.map((d) => d.text)))), '2026-12-01T00:00:00+09:00', oaths);
    if (!after.ok) bad.push('受付に戻った後の整った願い出が通らない');
    const noPremise = K.check(K.parse(FORM(oaths.concat(K.DATED.map((d) => d.text).filter((t) => t !== K.PREMISE)))), '2026-12-01T00:00:00+09:00', oaths);
    if (noPremise.ok) bad.push('改めた規程の印のない願い出が通る');
    if (!['PRESENCE_FROM', 'NATIONALITY_FROM', 'PREMISE_FROM', 'FOREIGN_FROM'].every((k) => K[k] === '2026-11-22')) bad.push('改めた規程の効力の日が 2026-11-22 でない');
    /* 停止のあいだは、リンクを開く前に止め、停止を書いて閉じる。決めは記録に拠るときだけ使う。 */
    const src = x['tools/knighting.js'];
    /* 停止の枝は、issue での願い出を閉じる枝（2026-11-30。検査 102）の前で終わる。閉じる枝の文で、停止の枝の閉じ方を数えない。 */
    const ip = src.indexOf('if (paused(opened, reopen)) {'), ic = src.indexOf('if (issueClosed(opened)) {'), is = src.indexOf('const result = check(form, opened);');
    if (!(ip > 0 && ic > ip && is > ic && src.slice(ip, ic).includes("state: 'closed', state_reason: 'not_planned'") && src.slice(ip, ic).includes('return;'))) bad.push('停止のあいだに、閉じずに確かめに進む');
    if (!src.includes("const reopen = reopenProblem(REOPEN, record) === null ? REOPEN : null;") || src.indexOf('const reopen = reopenProblem(') > ip) bad.push('受付に戻す決めを、記録に照らさずに使う');
    const c = K.pauseComment ? K.pauseComment() : '';
    if (!(c.startsWith(K.MARK) && c.includes(K.PAUSE_TEXT) && c.includes(K.PAUSE_TEXT_EN) && K.PAUSE_TEXT.includes('授けることに関わるイタリアの法令の一点が、条文からは決まらないためです。') && K.PAUSE_TEXT.includes('受付に戻る日は決めていません。')
      && K.PAUSE_TEXT_EN.includes('No date for reopening has been set.') && !/2026-11-22/.test(K.PAUSE_TEXT + K.PAUSE_TEXT_EN))) bad.push('停止のコメント');
    const need = (f, list) => list.forEach((s) => { if (!x[f].includes(s)) bad.push(f + '：' + s.slice(0, 40)); });
    need('tools/knighting-form.yml', ['**2026-11-12 から、願い出の受付を止めています。受付に戻る日は決めていません。**', '授けることに関わるイタリアの法令の一点が、条文からは決まらないためです（叙任の規程「受付の停止」）。',
      'Applications are paused from 2026-11-12, and no date for reopening has been set.', 'A point of Italian law concerning conferral is not settled by the texts']);
    need('policies/knighting.md', ['\n## 受付の停止\n', '2026-11-12 から、叙任の願い出を受けていません。2026-11-12 に利用者が決めました。', '2026-11-22 0 時（日本時間）からも、停止を続けます。受付に戻る日は決めていません。授けることに、イタリアの刑法典と 1951 年法律第 178 号がどう及ぶかが、条文からは決まらないためです。2026-11-13 に利用者が法的リスクを限りなく小さくするよう求め、Claude が決めました。', '止めるのは受付だけで、この規程と騎士の名簿は残します。',
      '日付が来ただけでは、受付に戻りません。', '受付に戻すことを、日付ではなく、点検の記録に記した決めに結ぶことは、2026-11-13 に Claude が決めました。', '開いている叙任の願い出は 0 件', '- 2026-11-12 から、受付に戻るより前に開かれた願い出（「受付の停止」）。', '1. 受付に戻ってから、叙任の願い出の様式で issue を開く（受付を止めているあいだは、様式を置いていない。「受付の停止」）。']);
    need('policies/knighting.en.md', ['\n## Pause in receiving applications\n', 'The owner decided this on 2026-11-12.', 'The pause continues from 00:00 on 2026-11-22 (Japan time), and no date for reopening has been set', 'The owner asked on 2026-11-13 for legal risk to be made as small as possible, and Claude decided this.', 'Applications do not reopen merely because a date arrives.', 'Claude decided on 2026-11-13 to tie reopening to a decision recorded in the legal review', '1. Once applications reopen, open an issue']);
    need('policies/terms.md', ['2026-11-12 から、叙任の願い出を受け付けていません（[叙任の規程](./knighting.md)「受付の停止」）。', '2026-11-22 0 時（日本時間）からも、叙任の願い出の受付を止めたままにしています。受付に戻る日は決めていません。授けることに関わるイタリアの法令の一点が、条文からは決まらないためです。受付に戻すときは、戻る日を、叙任の規程とこの頁で、その日より前に示します（2026-11-13 に示しました）。']);
    need('policies/terms.en.md', ['Since 2026-11-12, applications for knighting are not received ([Rules on Knighting](./knighting.en.md), "Pause in receiving applications").', 'From 00:00 on 2026-11-22 (Japan time), applications for knighting have stayed paused, and no date for reopening has been set, because a point of Italian law concerning conferral is not settled by the texts.']);
    need('README.md', ['2026-11-12 から、願い出の受付を止めています（[叙任の規程](policies/knighting.md)「受付の停止」）。2026-11-22 0 時（日本時間）からも止めたままで、受付に戻る日は決めていません。', '3. 受付に戻ったあと、運営者が規程の条件を運営者の側で確かめ、']);
    need('STORY.md', ['願い出の受付は、2026-11-12 から止めています。受付に戻る日は決めていません。']);
    need('STORY.en.md', ['Applications have been paused since 2026-11-12. No date for reopening has been set.']);
    need('PRESS.md', ['願い出の受付は、2026-11-12 から止めており、受付に戻る日は決めていません。受付に戻ったときも、', '無償で騎士の名簿に載ることができます。願い出の受付は、2026-11-12 から止めており、受付に戻る日は決めていません。']);
    need('PLAY.md', ['叙任の願い出の受付は、2026-11-12 から止めており、受付に戻る日は決めていません。', '願い出の受付は、2026-11-12 から止めている。']);
    need('PLAY.en.md', ['Applications for knighting have been paused since 2026-11-12, and no date for reopening has been set.', 'Applications have been paused since 2026-11-12.']);
    need('founding.en.md', ['Applications for knighting have been paused since 2026-11-12, and no date for reopening has been set']);
    need('README.md', ['この注は基本法の条ではなく、条の文は改めていません。叙任の願い出の受付は、2026-11-12 から止めており、受付に戻る日は決めていません']);
    need('PRESS.en.md', ['Applications have been paused since 2026-11-12, and no date for reopening has been set. If they reopen, ', 'under the Rules on Knighting. Applications have been paused since 2026-11-12, and no date for reopening has been set.']);
    for (const f of PUBLIC63.concat(['README.md'], GEN63)) {
      const t = strip63(x[f]);
      for (const o of OLD63) if (t.includes(o)) bad.push(f + ' に、2026-11-22 に受付に戻る前の文が残る：' + o);
    }
    if (NOTED63.length !== 2 || !NOTED63[0].endsWith('（のちに改めた：第 71 号）') || !NOTED63[1].endsWith(' (Later changed: No. 71)')) bad.push('のちに改めた号の注');
    need(AUD63, ['2026-11-22 までの窓は、この停止で閉じた', '\n### 追って：受付の停止\n', '「法令に触れるおそれが分かったときは、その部分を止めてから確かめ、直します。」', '「読む人や騎士に不利になる変更は、変える内容と効力の生じる日を、効力の生じる前にこの頁で示します。」',
      '\n## 2026-11-13：十三度目の見落とし\n', '\n### 受付の停止を、日付で終わらせない\n']);
    for (const q of ['法令に触れるおそれが分かったときは、その部分を止めてから確かめ、直します。', '読む人や騎士に不利になる変更は、変える内容と効力の生じる日を、効力の生じる前にこの頁で示します。']) if (!x['policies/terms.md'].includes(q)) bad.push('利用規約にない引用：' + q.slice(0, 20));
    /* 王の正誤表 37：前の文、範囲の分類、決めた者と理由（日本語と英語）。年表に行がある。 */
    const e37 = cells(x['ERRATA.md'].split('\n').find((l) => l.startsWith('| 37 | ')) || ''), f37 = cells(x['ERRATA.en.md'].split('\n').find((l) => l.startsWith('| 37 | ')) || '');
    if (!(e37[1] === '2026-11-13' && (e37[3] || '').includes('2026-11-22 0 時（日本時間）からは、人の手を待たずに受付に戻り、改めた規程で確かめます。') && e37[6] === '範囲' && (e37[4] || '').includes('2026-11-13 に Claude が決めました。'))) bad.push('王の正誤表 37');
    if (!(f37[1] === '2026-11-13' && (f37[3] || '').includes('From 00:00 on 2026-11-22 (Japan time), receiving resumes without anyone acting') && f37[6] === 'Scope' && (f37[4] || '').includes('Claude decided this on 2026-11-13'))) bad.push('英語の王の正誤表 37');
    if (!/^\| 2026-11-13（日本時間） \| 叙任の願い出の受付の停止を、2026-11-22 0 時（日本時間）からも続ける。[^|]+\| The pause in receiving applications for knighting continues from 00:00 on 2026-11-22/m.test(x['README.md'])) bad.push('年表の行がない');
    return bad;
  }
  const real = Object.fromEntries(files.concat(GEN63).map((f) => [f, read(f)]));
  const bad = verdict(real);
  ok('叙任の願い出の受付は 2026-11-12 0 時（日本時間）から止まり、2026-11-22 を過ぎても、点検の記録の行に拠る決めがない限り止まる（時刻と決めを渡して確かめる）。断りが様式・規程・利用規約・README・物語・紹介の頁に日本語と英語でそろう', bad.length === 0, bad.join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const breaks = [
    ['決めを記録に拠らずに書く', mut('tools/knighting.js', 'const REOPEN = null;', "const REOPEN = { at: '2026-11-22T00:00:00+09:00', record: '記録にない行' };")],
    ['停止を日付で終わらせる', mut('tools/knighting.js', 'return !(reopen && Number.isFinite(Date.parse(reopen.at)) && t >= Date.parse(reopen.at));', "return t < Date.parse('2026-11-22T00:00:00+09:00');")],
    ['決めを受けても止めたままにする', mut('tools/knighting.js', 'return !(reopen && Number.isFinite(Date.parse(reopen.at)) && t >= Date.parse(reopen.at));', 'return true;')],
    ['停止の判定を外す', mut('tools/knighting.js', 'if (!Number.isFinite(t) || t < Date.parse(PAUSE_FROM)) return false;', 'return false;')],
    ['記録の行を確かめない', mut('tools/knighting.js', "if (!row) return '記録に行がない';", 'if (!row) return null;')],
    ['効力の日より前に戻すことを許す', mut('tools/knighting.js', "if (Date.parse(reopen.at) < Date.parse(PRESENCE_FROM + 'T00:00:00+09:00')) return '改めた規程の効力の日より前に戻す';", '')],
    ['決めを記録に照らさずに使う', mut('tools/knighting.js', 'const reopen = reopenProblem(REOPEN, record) === null ? REOPEN : null;', 'const reopen = REOPEN;')],
    ['停止のあいだに閉じない', mut('tools/knighting.js', "    await github('PATCH', '/issues/' + n, { state: 'closed', state_reason: 'not_planned' });\n", '')],
    ['改めた規程の印を外す', mut('tools/knighting.js', "  { from: PREMISE_FROM, text: PREMISE, label: '称号を遊びとして扱う印（良識の前提）がある' },\n", '')],
    ['コメントに 2026-11-22 に戻ると書く', mut('tools/knighting.js', '受付に戻る日は決めていません。この願い出は受けず', '2026-11-22 から受付に戻ります。この願い出は受けず')],
    ['様式を前の断りに戻す', mut('tools/knighting-form.yml', 'Applications are paused from 2026-11-12, and no date for reopening has been set.', 'Applications are paused from 2026-11-12 until 00:00 on 2026-11-22 (Japan time).')],
    ['遊びの頁から受付の停止を外す', mut('PLAY.md', '叙任の願い出の受付は、2026-11-12 から止めており、受付に戻る日は決めていません。', '')],
    ['英訳の注から受付の停止を外す', mut('founding.en.md', ' Applications for knighting have been paused since 2026-11-12, and no date for reopening has been set', '')],
    ['規程の手順を前の文に戻す', mut('policies/knighting.md', '1. 受付に戻ってから、叙任の願い出の様式で issue を開く', '1. 2026-11-22 0 時（日本時間）から、叙任の願い出の様式で issue を開く')],
    ['英語の規程にひとりでに戻る文を足す', mut('policies/knighting.en.md', 'Applications do not reopen merely because a date arrives.', 'From 00:00 on 2026-11-22 (Japan time), receiving resumes without anyone acting.')],
    ['利用規約の予告を外す', mut('policies/terms.md', '2026-11-22 0 時（日本時間）からも、叙任の願い出の受付を止めたままにしています。受付に戻る日は決めていません。', '')],
    ['英語の物語を前の文に戻す', mut('STORY.en.md', 'Applications have been paused since 2026-11-12. No date for reopening has been set.', 'Applications are paused until 00:00 on 2026-11-22 (Japan time).')],
    ['紹介の頁を前の文に戻す', mut('PRESS.md', '願い出の受付は、2026-11-12 から止めており、受付に戻る日は決めていません。受付に戻ったときも、', '願い出の受付は、2026-11-22 0 時（日本時間）より前は止めています。その後も、')],
    ['記録の節を外す', mut(AUD63, '\n### 受付の停止を、日付で終わらせない\n', '\n### 停止\n')],
    ['王の正誤表 37 の分類を変える', mut('ERRATA.md', '| 範囲 | Insula Finis XVI |', '| 事実 | Insula Finis XVI |')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 叙任の願い出の受付の停止を、', '| 2026-11-13（日本時間） | 停止を、')],
    ['README の年表の第 48 号の行から注を外す', mut('README.md', 'ひとりでに受付に戻る（のちに改めた：第 71 号）', 'ひとりでに受付に戻る')],
    ['英語の年表の第 48 号の行から注を外す', mut('README.md', 'at 00:00 on 2026-11-22 (Later changed: No. 71)', 'at 00:00 on 2026-11-22')],
    ['一号ごとの頁から注を外す', mut('site/gazette/48.html', '（のちに改めた：第 71 号）', '')],
    ['英語の一号ごとの頁から注を外す', mut('site/gazette/48.en.html', ' (Later changed: No. 71)', '')],
    ['官報の頁から注を外す', mut('site/gazette.html', '（のちに改めた：第 71 号）', '')],
    ['英語の官報の頁から注を外す', mut('site/gazette.en.html', ' (Later changed: No. 71)', '')],
    ['配信から注を外す', mut('site/gazette.xml', '（のちに改めた：第 71 号）', '')],
    ['月ごとの合本から注を外す', mut('site/monthly/2026-11.html', '（のちに改めた：第 71 号）', '')],
    ['英語の月ごとの合本から注を外す', mut('site/monthly/2026-11.en.html', ' (Later changed: No. 71)', '')],
    ['トップの頁から注を外す', mut('site/index.html', '（のちに改めた：第 71 号）', '')],
    ['README の地の文に前の文を足す', mut('README.md', '受付を止めているあいだは、願い出の様式を置いていません。', '受付は 2026-11-22 まで止めている。')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([n]) => n);
  ok('壊して確かめる：決めを記録に拠らずに書く・日付で終わらせる・記録に照らさない・閉じない・改めた印を外す・前の文に戻す・README の年表と生成した官報・配信・合本・トップの頁から第 48 号の注を外す、のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([n]) => !caught.includes(n)).map(([n]) => n).join(' / '));
  const ej = B.errataEntries().find((e) => e.right.includes('叙任の願い出を受けない。2026-11-12 に利用者が決めました。'));
  ok('王の正誤表に、前の手順の文と、利用者が決めたことと Claude が決めた細目を、理由とともに記し、年表に行がある（日本語と英語）',
    !!ej && ej.kind.ja === '範囲' && ej.wrong.includes('叙任の願い出の様式で issue を開く。') && ej.right.includes('2026-11-12 に Claude が決めました。') && (ej.en[4] || '').includes('The owner decided this on 2026-11-12.')
    && B.timelineRows().some((r) => r[0].startsWith('2026-11-12') && r[1].includes('叙任の願い出の受付を止める') && r[2].includes('Applications for knighting are paused')));
}

console.log('\n64. 各国の憲法と法令の調べ（2026-11-12）');
require('./world/check.js').run(ok);

console.log('\n65. 各国の法令の調べの当てはめ：外国の称号を縛る国、騎士の呼び名の使い方、削除の求め、刑法第233条（2026-11-12）');
{
  /* 2026-11-12 に Claude が決めた。各国の法令の調べで取り寄せ、一つずつ読んだ条から、2026-11-22 から願い出を受けない国の表を作る。
   * 表の国は、一つずつ読んだ決め（decisions.json）が「叙任の規程「外国の称号を縛る国」」で除くと書いた条の国と、過不足なく同じで、
   * 拠る条の名は取り寄せた条の名そのもの。様式の印は表と同じ国を挙げ、受付のコードは 2026-11-22 からその印を求める（日付を渡して確かめる）。
   * 騎士の呼び名の使い方は三つの決まりと、反したときに名簿から外すことを、日本語と英語の規程と利用規約に書く。拠る条は取り寄せた条。
   * 記録は、引いた条の文が取り寄せた文に一字一句現れ、表は六つの欄で判定は五つのどれか、件数は表から数えたとおり。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const W = require('./world/check.js');
  const WS = W.state();
  const prov = {};
  for (const d of Object.values(WS.data)) for (const p of d.provisions) prov[p.id] = p;
  const byJa = Object.fromEntries(WS.countries.map((c) => [c.name_ja, c.iso3])), byEn = Object.fromEntries(WS.countries.map((c) => [c.name, c.iso3]));
  const label = (p, en) => p.instrument + ' ' + p.article + (p.part === 'article' ? '' : en ? ' (paragraph ' + p.part.split(' ')[1] + ')' : '（第 ' + p.part.split(' ')[1] + ' 段落）');
  const DAY = '2026-11-22';
  const EXCL = '（叙任の規程「外国の称号を縛る国」）';
  const REC = 'docs/world-law-2026-11-12.md';
  const files = ['policies/knighting.md', 'policies/knighting.en.md', 'policies/terms.md', 'policies/terms.en.md', 'policies/legality.md', 'policies/legality.en.md', 'policies/requests.md', 'policies/requests.en.md',
    'tools/knighting-form.yml', '.github/ISSUE_TEMPLATE/request.yml', 'tools/knighting.js', REC];
  const load = (src) => { const m = { exports: {} }; new Function('require', 'module', 'exports', '__dirname', src.replace(/^#!.*\n/, ''))(require, m, m.exports, path.join(ROOT, 'tools')); return m.exports; };
  const sec = (t, h) => { const i = t.indexOf('\n## ' + h + '\n'); if (i < 0) return ''; const j = t.indexOf('\n## ', i + 4); return t.slice(i, j < 0 ? undefined : j); };
  const rowsOf = (t, head) => t.split('\n').filter((l) => /^\| /.test(l) && !l.startsWith('| --- ') && !l.startsWith(head)).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
  const KINDS = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  function verdict(x, decisions) {
    const bad = [];
    const need = (f, list) => list.forEach((t) => { if (!x[f].includes(t)) bad.push(f + '：' + t.slice(0, 40)); });
    /* 表の国 ＝ 一つずつ読んで除くと決めた条の国。 */
    const want = {};
    for (const [id, d] of Object.entries(decisions.provisions)) if (d.class !== 'does not apply' && (d.action || '').includes(EXCL) && prov[id] && prov[id].sha256 === d.sha256) (want[prov[id].country] = want[prov[id].country] || []).push(id);
    const isos = Object.keys(want).sort();
    const sj = sec(x['policies/knighting.md'], '外国の称号を縛る国'), se = sec(x['policies/knighting.en.md'], 'Countries that restrict foreign titles');
    const rj = rowsOf(sj, '| 国 |'), re = rowsOf(se, '| Country |');
    const sortId = (a, b) => a.localeCompare(b, 'en', { numeric: true });
    if (rj.length < 10 || rj.map((r) => byJa[r[0]]).sort().join() !== isos.join()) bad.push('表の国と、読んで除くと決めた国が違う');
    for (const r of rj) { const ids = (want[byJa[r[0]]] || []).slice().sort(sortId); if (r[1] !== ids.map((i) => label(prov[i])).join('、') || !/^型 [123](・型 [123])*$/.test(r[2] || '')) bad.push('拠る条か型が違う：' + r[0]); }
    if (re.length !== rj.length || re.map((r) => byEn[r[0]]).sort().join() !== isos.join()) bad.push('英語の表の国');
    for (const r of re) { const ids = (want[byEn[r[0]]] || []).slice().sort(sortId); if (r[1] !== ids.map((i) => label(prov[i], true)).join('; ')) bad.push('英語の拠る条：' + r[0]); }
    if (!sj.includes('2026-11-22 から、次の表の ' + rj.length + ' か国の国籍を持つ人は、日本に住んでいても、ほかの国籍と重ねて持っていても、願い出ることができません。2026-11-12 に Claude が決めました。')) bad.push('表の国の数を文に書いたとおりでない');
    if (!se.includes('From 2026-11-22, a person who holds the nationality of any of the ' + re.length + ' countries in the table below may not apply')) bad.push('英語の国の数');
    const types = (s, re1) => s.split('\n').filter((l) => re1.test(l)).length;
    if (!(sj.includes('次の三つの型のどれかに当たります。') && types(sj, /^[123]\. 型 [123]：/) === 3 && types(se, /^[123]\. Type [123]: /) === 3)) bad.push('三つの型');
    need('policies/knighting.md', ['表の国のほかにも、国籍を持つ国の法令が三つの型のどれかに当たる人は、願い出ることができません。', 'いちばん厳しい読み方を取り、願い出を受けない形にしました。', 'この表と上の定めのもとで、これらの条が叙任に及ぶかは、取り寄せた条文からは決まりません。運営者は、受付を止めています（「受付の停止」）。']);
    need('policies/knighting.en.md', ['Besides the countries in the table, a person whose country of nationality has a law of any of the three types may not apply either', 'The strictest reading was taken']);
    /* 様式の印は表と同じ国を挙げ、2026-11-22 から求める。 */
    const yml = x['tools/knighting-form.yml'];
    let K;
    try { K = load(x['tools/knighting.js']); } catch (e) { return bad.concat(['受付のコードが読めない']); }
    const box = (new RegExp('        - label: (' + K.FOREIGN + '[^\\n]+)\\n          required: true\\n').exec(yml) || [])[1] || '';
    const listed = box.slice(K.FOREIGN.length).split('。')[0].split('、');
    if (!box || listed.slice().sort().join() !== rj.map((r) => r[0]).sort().join() || !box.includes('（ほかの国籍と重ねて持つ場合も含みます。この印のない願い出は受けません）。')) bad.push('様式の印の国が表と違う');
    if (!(K.FOREIGN_FROM === DAY && (K.DATED || []).some((d) => d.text === K.FOREIGN && d.from === DAY))) bad.push('受付のコードがその日から印を求めない');
    const oaths = K.requiredOaths(yml);
    const FORM = (boxes) => '### 訂正への公開のリンク\n\nhttps://example.org/fix\n\n### 何を誤り、どう正したか\n\n自分の記事の年を誤り、正誤表で正しました。\n\n### 誓い\n\n' + boxes.map((b) => '- [X] ' + b).join('\n') + '\n';
    const all = oaths.concat((K.DATED || []).map((d) => d.text)), noF = all.filter((t) => t !== K.FOREIGN);
    if (!K.check(K.parse(FORM(all)), DAY + 'T00:00:00+09:00', oaths).ok) bad.push('22 日に整った願い出が通らない');
    if (K.check(K.parse(FORM(noF)), DAY + 'T00:00:00+09:00', oaths).ok) bad.push('22 日から、印のない願い出が通る');
    if (!K.check(K.parse(FORM(noF)), '2026-11-21T23:59:59+09:00', oaths).ok) bad.push('22 日より前から印を求める');
    /* 利用規約と適法性の説明（日本語と英語）。 */
    need('policies/terms.md', [DAY + ' から、外国の称号を受けることを縛る国の国籍を持つ人は、日本に住んでいても、ほかの国籍と重ねて持っていても、叙任を願い出ることができません', DAY + ' から、騎士の呼び名は、ヌスクァマに関わることにだけ使い、',
      DAY + ' から、騎士の呼び名は、ヌスクァマに関わることにだけ使います。', DAY + ' から、これに反したときは、運営者は名簿から名を外します（[叙任の規程](./knighting.md)「騎士の呼び名の使い方」）。']);
    need('policies/terms.en.md', ['From ' + DAY + ', people who hold the nationality of a country that restricts accepting foreign titles may not apply', 'From ' + DAY + ', the name of knight is used only in connection with Nusquama',
      'From ' + DAY + ', if this is breached, the operator removes the name from the roll']);
    need('policies/legality.md', ['- ' + DAY + ' から、外国の称号を受けることを縛る国の国籍を持つ人の願い出も受けない（[叙任の規程](./knighting.md)「外国の称号を縛る国」）。']);
    need('policies/legality.en.md', ['- From ' + DAY + ', applications from people who hold the nationality of a country that restricts accepting foreign titles are not accepted either']);
    /* 騎士の呼び名の使い方：三つの決まり、反したときに外す、拠る条は取り寄せた条。 */
    const uj = sec(x['policies/knighting.md'], '騎士の呼び名の使い方'), ue = sec(x['policies/knighting.en.md'], 'Use of the name of knight');
    const items = (s) => s.split('\n').filter((l) => /^- [^：:]+$/.test(l) && !/^- \S+[：:]/.test(l));
    if (!(uj.includes(DAY + ' から、騎士の呼び名は、次の三つを守って使います。2026-11-12 に Claude が決めました。') && items(uj).length === 3 && uj.includes('これに反したことが分かったときは、名簿から名を外します。')
      && ue.includes('used only within the following three rules') && ue.split('\n').filter((l) => /^- (Use it only|Never present|Do not use it)/.test(l)).length === 3 && ue.includes('the name is removed from the roll'))) bad.push('呼び名の使い方の三つの決まり');
    const labels = new Set(Object.values(prov).map((p) => label(p))), labelsEn = new Set(Object.values(prov).map((p) => label(p, true)));
    const cites = uj.split('\n').filter((l) => /^- \S+：/.test(l)).map((l) => l.replace(/^- \S+?：/, '').replace(/（取り寄せた頁から取れたのは見出しだけです）$/, '').split('、'));
    if (cites.length < 6 || !cites.flat().every((c) => labels.has(c))) bad.push('呼び名の使い方が挙げる条が、取り寄せた条にない');
    const citesEn = ue.split('\n').filter((l) => /^- [A-Z][a-z]+: /.test(l)).map((l) => l.replace(/^- [A-Za-z]+: /, '').replace(/ \(only the heading could be taken from the fetched page\)$/, '').split('; '));
    if (citesEn.length !== cites.length || !citesEn.flat().every((c) => labelsEn.has(c))) bad.push('英語の呼び名の使い方が挙げる条');
    /* 削除の求め：どの国の人からも同じ手順と速さ。名誉と信用を求めの種類に。 */
    need('policies/requests.md', ['求めは、住んでいる国や国籍を問わず、どの国の人からも同じ手順で受け、同じ速さで答えます。', '- 自分の名誉や信用を傷つける内容の削除。', '他人の名誉や信用を傷つける記載も、判断の前に、ただちに外します。']);
    need('policies/requests.en.md', ['Requests are received in the same way, and answered as quickly, from people in any country', '- Deletion of content that harms one\'s honour or reputation.']);
    need('.github/ISSUE_TEMPLATE/request.yml', ['        - 自分の名誉や信用を傷つける内容の削除\n', 'どの国の人からも同じ手順で受け、同じ速さで答えます。']);
    /* 刑法第233条。 */
    need('policies/legality.md', ['### 名誉と信用（刑法第230条・第231条・第233条、民法第709条）', '<!-- 条文 刑法 第230条、刑法 第231条、刑法 第233条、民法 第709条 -->']);
    /* 記録：当てはめの節、引いた条の文、表の形と件数。 */
    const r = x[REC];
    const ri = r.indexOf('\n## 2026-11-12 の続き：当てはめ\n'), rs = ri < 0 ? '' : r.slice(ri, r.indexOf('\n## ', ri + 5) < 0 ? undefined : r.indexOf('\n## ', ri + 5));
    const quotes = [...rs.matchAll(/<!-- 条 (.+?) -->\n> (.+)\n/g)];
    for (const [, id, q] of quotes) if (!prov[id] || !require('../tools/world.js').body(prov[id]).split('\n').some((y) => y.includes(q))) bad.push('記録の引用が取り寄せた文にない：' + id);
    const quoted = new Set(quotes.map((q) => q[1]));
    for (const id of Object.values(want).flat()) if (!quoted.has(id)) bad.push('除く国の条を記録に引いていない：' + id);
    const t0 = rs.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const trows = t0 < 0 ? [] : rs.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (trows.length < 10 || !trows.every((y) => y.length === 6 && KINDS.includes(y[4]))) bad.push('当てはめの表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(rs) || [])[1]);
    if (!KINDS.every((k) => said(k) === trows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(rs) || [])[1]) !== trows.length) bad.push('当てはめの表の件数');
    if (!rs.includes('弁護士の確認は受けていません。')) bad.push('記録に弁護士の文がない');
    /* 型で分けていた条を読み直した数は、型を当て直して数えたとおり（決めごと 5）。 */
    const Wt = require('../tools/world.js');
    const byRule = Wt.classifyAll(WS.data, Object.assign({}, decisions, { provisions: {} })).out, mine = Wt.classifyAll(WS.data, decisions).out;
    const of = (rule, c) => Object.keys(byRule).filter((k) => byRule[k].by === rule && (!c || (mine[k].by === 'read' && mine[k].class === c))).length;
    const hf = of('C-honours-foreign'), hfc = of('C-honours-foreign', 'could apply'), hfn = of('C-honours-foreign', 'does not apply'), sy = of('K-symbols-similar'), syn = of('K-symbols-similar', 'does not apply');
    if (!(rs.includes('外国の称号の型（C-honours-foreign）が拾う ' + hf + ' 件と、国のしるしの型（K-symbols-similar）が拾う ' + sy + ' 件です。') && rs.includes('外国の称号の型の ' + hf + ' 件のうち、' + hfc + ' 件は')
      && rs.includes('残る ' + hfn + ' 件は') && hfc + hfn === hf && rs.includes('国のしるしの型の ' + sy + ' 件は') && syn === sy)) bad.push('読み直した数が数えた数と違う');
    /* 取り寄せ直した出典の数は、取り寄せの記録から数えたとおり。 */
    /* 2026-11-15 に調べから外した法令（verification/world/removed-2026-11-15.json）も、その日に取り寄せ直した出典として数える。 */
    const GONE65 = JSON.parse(read('verification/world/removed-2026-11-15.json')).codes.filter((c) => c.alt);
    const alts = WS.sources.codes.filter((c) => c.alt).concat(GONE65), recOf = (id) => Object.values(WS.data).map((d) => d.sources[id]).find(Boolean) || {};
    const okN = alts.filter((c) => !(GONE65.includes(c) ? c : recOf(c.id)).error).length;
    if (!rs.includes('取り寄せられなかった ' + alts.length + ' の出典を') || !rs.includes('取れたのは ' + okN + ' 件、取れなかったのは ' + (alts.length - okN) + ' 件です。')) bad.push('取り寄せ直した数が記録と違う');
    return bad;
  }
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const D = WS.decisions;
  const bad = verdict(real, D);
  ok('外国の称号を縛る国の表が一つずつ読んだ決めと過不足なくそろい、様式・受付のコード（日付を渡して確かめる）・規程・利用規約・適法性の説明・削除の求め・記録が日本語と英語でそろう', bad.length === 0, bad.join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const kn = real['policies/knighting.md'];
  const firstRow = kn.split('\n').find((l) => l.startsWith('| アイルランド |'));
  const D2 = JSON.parse(JSON.stringify(D)); const k2 = Object.keys(D2.provisions).find((k) => (D2.provisions[k].action || '').includes(EXCL)); D2.provisions[k2].action = '対応は要りません。';
  const breaks = [
    ['表から国を一つ外す', mut('policies/knighting.md', firstRow + '\n', ''), D],
    ['決めから除く国を一つ外す（表は残す）', real, D2],
    ['表の国の数を変える', mut('policies/knighting.md', '次の表の ', '次の表の 1'), D],
    ['様式の印から国を一つ外す', mut('tools/knighting-form.yml', '：アイルランド、', '：'), D],
    ['受付のコードから印を外す', mut('tools/knighting.js', "  { from: FOREIGN_FROM, text: FOREIGN, label: '外国の称号を縛る国の国籍を持っていない印がある' },\n", ''), D],
    ['印を求める日を一日遅らせる', mut('tools/knighting.js', "const FOREIGN_FROM = '2026-11-22';", "const FOREIGN_FROM = '2026-11-23';"), D],
    ['呼び名の使い方の決まりを一つ外す', mut('policies/knighting.md', '- 公的な場・商取引・法的な場（書類・届出・契約・裁判など）で使わない。\n', ''), D],
    ['呼び名の使い方に取り寄せていない条を挙げる', mut('policies/knighting.md', '- ドイツ：Strafgesetzbuch (StGB) § 132a\n', '- ドイツ：Strafgesetzbuch (StGB) § 132b\n'), D],
    ['利用規約の予告を外す', mut('policies/terms.md', DAY + ' から、外国の称号を受けることを縛る国の国籍を持つ人は、', '予告：'), D],
    ['削除の求めから、どの国の人からも同じ手順で受ける文を外す', mut('policies/requests.md', '求めは、住んでいる国や国籍を問わず、どの国の人からも同じ手順で受け、同じ速さで答えます。', ''), D],
    ['適法性の説明の見出しから第233条を外す', mut('policies/legality.md', '### 名誉と信用（刑法第230条・第231条・第233条、民法第709条）', '### 名誉と信用（刑法第230条・第231条、民法第709条）'), D],
    ['記録の引用を一字変える', mut(REC, '> No citizen shall, without the prior approval of the President', '> No citizen shall, without the prior approval of the Prezident'), D],
    ['記録の判定の数を変える', mut(REC, /漏れ (\d+) 件/, (m0, n0) => '漏れ ' + (Number(n0) + 1) + ' 件'), D],
    ['記録の読み直した数を変える', mut(REC, /が拾う (\d+) 件と、国のしるし/, (m0, n0) => 'が拾う ' + (Number(n0) + 1) + ' 件と、国のしるし'), D],
    ['記録の取り寄せ直した数を変える', mut(REC, /取れたのは (\d+) 件/, (m0, n0) => '取れたのは ' + (Number(n0) + 1) + ' 件'), D],
  ];
  const caught = breaks.filter(([, x, d]) => verdict(x, d).length > 0).map(([n]) => n);
  ok('壊して確かめる：表・決め・数・様式・受付のコード・日付・呼び名の決まり・挙げた条・予告・削除の求め・第233条・記録の引用と件数・読み直した数・取り寄せ直した数、のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([n]) => !caught.includes(n)).map(([n]) => n).join(' / '));
}

console.log('\n66. リポジトリに記す他人の文：法令・条約と国の機関の文のほかは、引いた箇所と検査が拠る箇所だけ（2026-11-12）');
{
  /* 2026-11-12 に Claude が決めた。法令・条約と国の機関の文（著作権法第13条）のほかは、取り寄せた文の全文を git に記さない。
   * 記すのは、所在・最後の所在・取り寄せた日・全文の SHA-256 と、引いた箇所と検査が拠る箇所だけ。全文は取り寄せの実行の artifact に残す。
   * sources-raw.json の出典は、窓を記す法令・条約の出典（下の WHOLE）と、引いた箇所だけを記す出典に分かれ、後者の箇所は一次資料の表の引用か、
   * 検査が拠る米州機構の表だけ。各国の法令の調べの私的な団体の文は verification/world/check.js が確かめる。
   * ライセンスの断り（日本語と英語）、適法性の説明の改めた文、王の正誤表 28、年表、記録の節の表と数が、数えた数とそろう。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const REC = 'docs/world-law-2026-11-12.md';
  const files = ['verification/sources-raw.json', 'verification/sources.json', 'verification/world/sources.json', 'verification/world/README.md', 'README.md', 'policies/names.md', 'policies/names.en.md',
    'policies/legality.md', 'policies/legality.en.md', 'ERRATA.md', 'ERRATA.en.md', REC];
  const WHOLE = ['montevideo', 'gdpr', 'gdpr-cellar', 'italy', 'ccpa', 'gdpr-art27', 'italy-cp-10', 'italy-depenalizzazione', 'egov', 'italy-cp-6', 'italy-cp-9', 'italy-178-art7', 'italy-depenalizzazione-allegato', 'ccpa-archive', 'italy-cp-7', 'italy-cp-8', 'italy-178-art9', 'italy-178-art8-commi', 'italy-cp-10-commi', 'italy-689-art32', 'italy-689-art34', 'eaw'];
  const LIC_JA = '検証のために引いたり記したりした他人の文は、CC BY 4.0 の対象ではなく、それぞれの権利者のものです。';
  const LIC_EN = 'Third-party texts quoted or stored for verification are not under CC BY 4.0 and remain their owners\'.';
  const KINDS66 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const W66 = require('./world/check.js').state();
  const art13 = JSON.parse(read('verification/statutes-texts.json'))['著作権法 第13条'];
  function verdict(x) {
    const bad = [];
    const need = (f, list) => list.forEach((t) => { if (!x[f].includes(t)) bad.push(f + '：' + t.slice(0, 40)); });
    let R, P, WS;
    try { R = JSON.parse(x['verification/sources-raw.json']).sources; P = JSON.parse(x['verification/sources.json']).sources; WS = JSON.parse(x['verification/world/sources.json']); } catch (e) { return ['JSON が読めない']; }
    /* 窓を記す出典は、法令・条約の出典と過不足なく同じ。ほかの出典は窓を持たず、箇所は引用か米州機構の表だけ。 */
    const whole = Object.keys(R).filter((k) => R[k].whole === true);
    if (whole.slice().sort().join() !== WHOLE.slice().sort().join() || !Object.values(R).every((r) => typeof r.whole === 'boolean')) bad.push('窓を記す出典が、法令・条約の出典と違う');
    let spanChars = 0;
    for (const [k, r] of Object.entries(R)) {
      if (!r.error && !/^[0-9a-f]{64}$/.test(r.sha256_full || '')) bad.push(k + '：全文の SHA-256 がない');
      if (r.whole) continue;
      if (r.windows) bad.push(k + '：法令・条約でない文の窓を記している');
      if ((r.head || '').length > 300) bad.push(k + '：冒頭を 300 字より長く記している');
      if (r.missing) bad.push(k + '：引いた文が取り寄せた全文にない（' + r.missing.join('・') + '）');
      const quotes = Object.values(P).filter((v) => v.from === k).map((v) => v.quote);
      for (const sp of r.spans || []) { spanChars += sp.length; if (!quotes.includes(sp) && !(k === 'montevideo-parties' && sp.startsWith('COUNTRY SIGNATURE') && !sp.includes('*DECLARATIONS'))) bad.push(k + '：引用でも検査が拠る表でもない箇所を記している'); }
    }
    /* KOR-pipa は、2026-11-15 に個人データの主題とともに調べから外した（verification/world/removed-2026-11-15.json）。 */
    if (!WS.spans_only || !WS.spans_only.constitute || !WS.spans_only['LVA-crim'] || 'KOR-pipa' in WS.spans_only) bad.push('各国の法令の調べで、私的な団体の文の出典を挙げていない');
    /* ライセンスの断りと、調べの README。 */
    need('README.md', ['文と国章は CC BY 4.0 です。\n' + LIC_JA]);
    /* 名称と権利の最終更新は、2026-11-16 に似た名の国の一文を足して改め、2026-11-18 に「権利者の方へ」を足して改めた（検査 88）。ライセンスの断りは 2026-11-15 のまま。 */
    need('policies/names.md', ['最終更新：2026-11-18。', LIC_JA]);
    need('policies/names.en.md', ['Last updated: 2026-11-18.', LIC_EN]);
    need('verification/world/README.md', ['ここに記した他人の文は、CC BY 4.0 の対象ではなく、それぞれの権利者のものです。', '全文は、取り寄せの実行の artifact（`world-full`）に残し、git には入れていません。']);
    /* 適法性の説明の改めた文。前の文は残らない。 */
    need('policies/legality.md', ['頁は引用のほかに他人の著作物を載せず、リポジトリも、法令・条約と国の機関の文のほかは、引いた箇所と検査が拠る箇所だけを記す。']);
    need('policies/legality.en.md', ['the repository, too, keeps of texts other than laws, treaties and texts of state organs only the passages quoted and the passages its checks rely on.']);
    if (x['policies/legality.md'].includes('引用のほかは、他人の著作物を複製していない。') || x['policies/legality.en.md'].includes('apart from quotation, no one else\'s work is reproduced.')) bad.push('適法性の説明に前の文が残る');
    /* 王の正誤表 28 は前の文を残し、事実の分類で、日本語と英語にある。 */
    const row = (t, n) => t.split('\n').find((l) => l.startsWith('| ' + n + ' | ')) || '';
    const e28 = row(x['ERRATA.md'], 28), e28en = row(x['ERRATA.en.md'], 28);
    if (!e28.includes('当てはまらない理由：引用のほかは、他人の著作物を複製していない。') || !e28.includes('2026-11-12 に Claude が決めました。') || !/\| 事実 \| Insula Facti V \|$/.test(e28)) bad.push('王の正誤表 28');
    if (!e28en.includes('apart from quotation, no one else\'s work is reproduced.') || !/\| Fact \| Insula Facti V \|$/.test(e28en)) bad.push('英語の王の正誤表 28');
    need('README.md', ['| 2026-11-12（日本時間） | リポジトリに記す他人の文を減らす。']);
    /* 記録の節：表の形と判定の数、書いた数は数えた数、引いた第13条は取り寄せた文。 */
    const r = x[REC], i = r.indexOf('\n## 2026-11-12 の続き：見落としていたもの\n'), j = i < 0 ? -1 : r.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : r.slice(i, j < 0 ? undefined : j);
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (rows.length < 8 || !rows.every((y) => y.length === 6 && KINDS66.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [])[1]);
    if (!KINDS66.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    /* 文を外した条の数は、その日（2026-11-12）に外したもの。2026-11-13 に外した外国の政府と機関の英訳（検査 75）は数えない。 */
    const LATER_SRC = ['CHE-fadp', 'CHN-pipl', 'LVA-crim', 'LVA-pd', 'QAT-pdpl', 'SAU-pdpl', 'THA-pdpa', 'TUR-kvkk'];
    /* 2026-11-15 に調べから外した条（verification/world/removed-2026-11-15.json）も、その日にあった条として数える。 */
    const GONE66 = JSON.parse(read('verification/world/removed-2026-11-15.json'));
    const priv = Object.values(W66.data).flatMap((d) => d.provisions).filter((p) => p.spans && !LATER_SRC.includes(p.source)).map((p) => ({ source: p.source, length: p.length, chars: p.spans.join('').length }))
      .concat(GONE66.provisions.filter((p) => p.spans_chars !== null && !LATER_SRC.includes(p.source)).map((p) => ({ source: p.source, length: p.length, chars: p.spans_chars })));
    const n = (src) => priv.filter((p) => p.source === src).length;
    const sum = (f) => priv.reduce((a, p) => a + f(p), 0);
    /* この節の数は、その日に記していた出典の数。のちの点検（八度目、2026-11-13）が足した GitHub の二つの規約と、
     * 十一度目（2026-11-13）が足した Internet Archive の利用規約と、十三度目（2026-11-13）が足したイタリアの五つの記録も数えない。 */
    /* 2026-11-26（99）が足した六つの記録も数えない。 */
    const LATER = ['github-terms', 'github-additional-terms', 'ia-terms-archived', 'italy-cp-7', 'italy-cp-8', 'italy-178-art9', 'italy-178-art8-commi', 'italy-cp-10-commi',
      'italy-689-art32', 'italy-689-art34', 'cassazione-pg-competenza', 'eaw', 'moj-hakusyo-extradition', 'npa-treaties'];
    const wholeThen = whole.filter((k) => !LATER.includes(k)).length;
    const nR = Object.keys(R).filter((k) => !LATER.includes(k)).length;
    /* Vercel の Fair Use Guidelines は、2026-11-13 に商用の節を失い、引く文を替えた（検査 75）。その日の数は、前に引いていた一文の字数で数える。 */
    const REPLACED = { vercel: 'Hobby teams are restricted to non-commercial personal use only.' };
    const laterChars = LATER.reduce((a, k) => a + ((R[k] || {}).spans || []).reduce((b, sp) => b + sp.length, 0), 0)
      + Object.entries(REPLACED).reduce((a, [k, q]) => a + ((R[k] || {}).spans || []).reduce((b, sp) => b + sp.length, 0) - q.length, 0)
      /* 2026-11-26（99）に、個人情報保護委員会のガイドライン（通則編）から引く二つの文を足した。その日の数には入れない。 */
      + ['個人情報保護委員会 ガイドライン（通則編）2-3（人種と国籍）', '個人情報保護委員会 ガイドライン（通則編）3-2（国籍による違法な差別的取扱い）'].reduce((a, k) => a + ((P[k] || {}).quote || '').length, 0);
    const nums = ['出典は ' + nR + ' です', '法令・条約の ' + wholeThen + ' で', '検査が拠る箇所だけを記すのは ' + (nR - wholeThen) + ' です', 'あわせて ' + (spanChars - laterChars) + ' 字です',
      '文を外した条は ' + priv.length + ' 件です', '英語の文が ' + n('constitute') + ' 件', '英訳が ' + n('KOR-pipa') + ' 件', '文は、あわせて ' + sum((p) => p.length) + ' 字でした', '記した箇所は、あわせて ' + sum((p) => p.chars) + ' 字です'];
    for (const s of nums) if (!sec.includes(s)) bad.push('記録の数が数えた数と違う：' + s);
    if (!sec.includes('<!-- 条文 著作権法 第13条 -->\n> ' + art13 + '\n')) bad.push('記録の第13条の文が取り寄せた文と違う');
    if (!sec.includes('弁護士の確認は受けていません。') || (sec.match(/2026-11-12 に Claude が決めました。/g) || []).length < 3) bad.push('記録に、弁護士の文か決めた者と理由がない');
    return bad;
  }
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const bad = verdict(real);
  ok('リポジトリに記す他人の文は、法令・条約の窓と、引いた箇所と検査が拠る箇所だけで、全文の SHA-256 を持ち、ライセンスの断り・適法性の説明・王の正誤表 28・年表・記録の表と数が、日本語と英語でそろう', bad.length === 0, bad.join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const raw0 = JSON.parse(real['verification/sources-raw.json']);
  const withRaw = (fn) => { const t = JSON.parse(JSON.stringify(raw0)); fn(t.sources); return Object.assign({}, real, { 'verification/sources-raw.json': JSON.stringify(t) }); };
  const breaks = [
    ['規約の出典に窓を戻す', withRaw((S) => { S['vercel-terms'].windows = ['Hobby plan …']; })],
    ['規約の出典を法令の扱いに替える', withRaw((S) => { S['vercel-terms'].whole = true; })],
    ['規約の出典に、引用でない箇所を足す', withRaw((S) => { S['vercel-terms'].spans.push('Vercel may change these Terms at any time.'); })],
    ['米州機構の表に宣言の文まで足す', withRaw((S) => { const k = S['montevideo-parties'].spans.findIndex((y) => y.startsWith('COUNTRY SIGNATURE')); S['montevideo-parties'].spans[k] += ' *DECLARATIONS/RESERVATIONS'; })],
    ['出典の全文の SHA-256 を消す', withRaw((S) => { delete S['ppc-qa'].sha256_full; })],
    ['冒頭を長く記す', withRaw((S) => { S['vercel'].head = 'x'.repeat(301); })],
    ['名称と権利からライセンスの断りを外す', mut('policies/names.md', LIC_JA, '')],
    ['英語の名称と権利からライセンスの断りを外す', mut('policies/names.en.md', LIC_EN, '')],
    ['適法性の説明を前の文に戻す', mut('policies/legality.md', '頁は引用のほかに他人の著作物を載せず、リポジトリも、法令・条約と国の機関の文のほかは、引いた箇所と検査が拠る箇所だけを記す。', '引用のほかは、他人の著作物を複製していない。')],
    ['王の正誤表 28 の分類を変える', mut('ERRATA.md', '| 事実 | Insula Facti V |', '| 法 | Insula Legis VIII |')],
    ['記録の表の判定の数を変える', mut(REC, '漏れ 4 件、表現 0 件', '漏れ 5 件、表現 0 件')],
    ['記録の文字数を変える', mut(REC, /記した箇所は、あわせて (\d+) 字です/, (m0, d) => '記した箇所は、あわせて ' + (Number(d) - 1) + ' 字です')],
    ['記録の第13条の文を一字変える', mut(REC, '一 憲法その他の法令', '一 憲法その他の法律')],
  ];
  const caught = breaks.filter(([, x]) => verdict(x).length > 0).map(([k]) => k);
  ok('壊して確かめる：窓・扱い・箇所・表・値・冒頭・ライセンスの断り・前の文・正誤表・判定の数・文字数・第13条のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n67. 非公開の連絡の約束を、ある道に合わせる（2026-11-12）');
{
  /* 2026-11-12 の二度目の読み直しで、非公開で連絡する方法を返すという約束が事実に合わないと分かった。GitHub の外に連絡先を持たず、
   * GitHub の非公開の脆弱性の報告も有効でない（API で enabled: false）。規程・様式・SECURITY.md は、ある道だけを書く：
   * 求めた人が自分の GitHub のプロフィールに公開した連絡先にだけ非公開で答え、ないときは個人の事柄を書かずに issue で答える。
   * 氏名と住所は issue に書かない。前の約束の文は、王の正誤表と生成した正誤の頁のほかに残らない。
   * 王の正誤表 29（事実、日本語と英語）、年表、適法性の説明の第32条の受け取り方（2026-11-13 に、残る危険の文から改めた）、義務の表、点検の記録の節（表・件数・条文・残る危険）がそろう。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const AUD = 'docs/legal-audit-2026-11-12.md';
  const files = ['SECURITY.md', 'policies/requests.md', 'policies/requests.en.md', 'policies/privacy.md', 'policies/privacy.en.md', 'policies/terms.md', 'policies/terms.en.md',
    'policies/legality.md', 'policies/legality.en.md', '.github/ISSUE_TEMPLATE/request.yml', 'ERRATA.md', 'ERRATA.en.md', 'README.md', 'verification/duties.json', AUD];
  const scanned = [...fs.readdirSync(ROOT).filter((f) => f.endsWith('.md') && !/^(ERRATA(\.en)?|CLAUDE)\.md$/.test(f)),
    ...fs.readdirSync(path.join(ROOT, 'policies')).map((f) => 'policies/' + f),
    ...fs.readdirSync(path.join(ROOT, '.github', 'ISSUE_TEMPLATE')).map((f) => '.github/ISSUE_TEMPLATE/' + f), 'tools/knighting-form.yml',
    ...fs.readdirSync(path.join(ROOT, 'site', 'policies')).filter((f) => f.endsWith('.html')).map((f) => 'site/policies/' + f)];
  const OLD = ['非公開で連絡する方法を返します', 'a way to make contact privately', '非公開の連絡で遅滞なく', 'through a private channel', 'through the private channel', '「公開できない求め」に沿った連絡で', '「公開できない求め」に沿って行います'];
  const PVR_JA = 'GitHub の非公開の脆弱性の報告（private vulnerability reporting）は、このリポジトリで有効になっていません（2026-11-13 に GitHub の API で確かめました）。';
  const PVR_EN = "GitHub's private vulnerability reporting is not enabled for this repository (checked through the GitHub API on 2026-11-13).";
  /* 2026-11-15 に利用者が、この機能を公開できない求めの窓口として開くと決めた。有効になっていないので、規程は有効になってからと書く。
   * 固定した文の語が変わったので、規程の側の期待値だけを動かす。SECURITY.md の文は変わらない。 */
  const PVR_REQ_JA = 'この窓口が使えるのは、このリポジトリでこの機能が有効になってからです。2026-11-15 に GitHub の API で確かめたとき、有効になっていませんでした。';
  const PVR_REQ_EN = 'The route can be used only once the feature is enabled for this repository. When checked through the GitHub API on 2026-11-15, it was not enabled.';
  const NAME_JA = '運営者の氏名と住所は、ヌスクァマが個人データを持つ本人から求めがあれば、その人が自分の GitHub のプロフィールに公開している連絡先へ、遅滞なく知らせます。';
  const KINDS67 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const T67 = JSON.parse(read('verification/statutes-texts.json'));
  const S67 = JSON.parse(read('verification/statutes.json'));
  const have67 = new Set(S67.statutes.map((e) => e.name + ' ' + e.article));
  function verdict(x) {
    const bad = [];
    const need = (f, list) => list.forEach((t) => { if (!x[f].includes(t)) bad.push(f + '：' + t.slice(0, 40)); });
    /* 前の約束は、どこにも残らない（王の正誤表と、それから作る頁は除く）。 */
    for (const f of Object.keys(x).filter((k) => k.startsWith('scan:'))) for (const o of OLD) if (x[f].includes(o)) bad.push(f.slice(5) + ' に前の約束が残る：' + o);
    need('SECURITY.md', [PVR_JA, 'ヌスクァマには、非公開で知らせを受ける窓口がありません。', '運営者は、知らせた人が自分の GitHub のプロフィールに連絡先を公開しているときだけ、その連絡先へ非公開で答え、詳細を受け取ります。', 'そうした連絡先がない人も、連絡先を自分のプロフィールに一時的に公開すれば、その連絡先で詳細を伝えられます。\n連絡先を公開しないときは、運営者は、詳細に触れずに issue で答えます。']);
    need('policies/requests.md', ['ヌスクァマには、非公開で求めを受ける窓口がありません。\n', PVR_REQ_JA, '運営者は、求めた人が自分の GitHub のプロフィールに連絡先を公開しているときだけ、その連絡先へ非公開で答えます。', 'そうした連絡先がない人も、連絡先を自分のプロフィールに一時的に公開すれば、その連絡先で答えを受け取れます。\n連絡先を公開しないときは、個人の事柄を書かずに、issue で答えます。']);
    need('policies/requests.en.md', ['Nusquama has no channel that receives requests privately.\n', PVR_REQ_EN, 'The operator answers privately only when the person who asks has made a contact public on their own GitHub profile', 'A person with no such contact can receive the answer by making a contact public on their own GitHub profile for a while.\nWhen no contact is made public, the operator answers in the issue, without personal details.']);
    need('policies/privacy.md', [NAME_JA, 'そうした連絡先がない人も、連絡先を自分のプロフィールに一時的に公開すれば、そこで受け取れます。氏名と住所は、issue には書きません（']);
    need('policies/privacy.en.md', ['at a contact that person has made public on their own GitHub profile.', 'A person with no such contact can receive them by making a contact public on their own GitHub profile for a while. The name and address are not written in the issue']);
    need('policies/terms.md', ['話し合いは、issue で行います。相手方が自分の GitHub のプロフィールに連絡先を公開しているときは、その連絡先で行うこともできます', '非公開の窓口はありません。運営者が非公開で答えるのは、']);
    need('policies/terms.en.md', ['The talks take place in an issue. When the other party has made a contact public on their own GitHub profile', 'There is no private channel. The operator answers privately only in the case described']);
    need('policies/legality.md', ['第32条の氏名と住所は、求めた人がプロフィールに公開した連絡先へ知らせ、連絡先のない人は一時的に公開すれば受け取れる。']);
    need('policies/legality.en.md', ['The name and address under Article 32 are given at a contact the person has made public on their profile; a person with none can receive them by making one public for a while.']);
    need('.github/ISSUE_TEMPLATE/request.yml', ['運営者が非公開で答えるのは、GitHub のプロフィールに連絡先を公開している人にだけです。', 'The operator answers privately only to a contact made public on the person\'s own GitHub profile.']);
    need('verification/duties.json', ['"text": "' + NAME_JA + '"']);
    /* 規程の最終更新は、日本語と英語で同じ日。 */
    for (const p of ['requests', 'privacy', 'terms', 'legality']) {
      const dj = (/^最終更新：(\d{4}-\d{2}-\d{2})。$/m.exec(x['policies/' + p + '.md']) || [])[1], de = (/^Last updated: (\d{4}-\d{2}-\d{2})\.$/m.exec(x['policies/' + p + '.en.md']) || [])[1];
      if (!(dj && dj >= '2026-11-13' && dj === de)) bad.push(p + '：最終更新');
    }
    /* 王の正誤表 29：前の文を残し、事実の分類で、Claude が決めたことと理由がある（日本語と英語）。年表に行がある。 */
    const row = (t, n) => t.split('\n').find((l) => l.startsWith('| ' + n + ' | ')) || '';
    const e29 = row(x['ERRATA.md'], 29), e29en = row(x['ERRATA.en.md'], 29);
    if (!e29.includes('運営者から、非公開で連絡する方法を返します。') || !e29.includes('運営者の氏名と住所は、求めた人に、非公開の連絡で遅滞なく知らせます。') || !e29.includes('これは事実の訂正で、範囲を改めたものではない。')
      || (e29.match(/2026-11-12 に Claude が決めました。/g) || []).length !== 2 || !/\| 事実 \| Insula Facti VI \|$/.test(e29)) bad.push('王の正誤表 29');
    if (!e29en.includes('"The operator answers with a way to make contact privately."') || !e29en.includes('This is a correction of a fact, not a change of scope.') || (e29en.match(/Claude decided this on 2026-11-12/g) || []).length !== 2 || !/\| Fact \| Insula Facti VI \|$/.test(e29en)) bad.push('英語の王の正誤表 29');
    need('README.md', ['| 2026-11-13（日本時間） | 非公開の連絡の約束を、ある道に合わせて改める。', '| The promise of a private contact is corrected to the route that exists.']);
    /* 点検の記録の節：表の形、件数、条は見張りの表にある、条文は取り寄せた文、残る危険、弁護士の文、決めた者と理由。 */
    const a = x[AUD], i = a.indexOf('\n## 2026-11-12 の続き：二度目の見落とし\n'), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (rows.length < 8 || !rows.every((y) => y.length === 6 && KINDS67.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [])[1]);
    if (!KINDS67.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    for (const y of rows) if (!y[1].startsWith('なし')) for (const m of y[1].matchAll(/(個人情報保護法(?:施行令|施行規則)?)第(\d+)条/g)) if (!have67.has(m[1] + ' ' + m[2])) bad.push('記録の表の条が見張りの表にない：' + m[0]);
    for (const k of ['個人情報保護法 第32条', '個人情報保護法 第37条']) if (!sec.includes('<!-- 条文 ' + k + ' -->\n> ' + T67[k] + '\n')) bad.push('記録の条文が取り寄せた文と違う：' + k);
    if (!rows.some((y) => y[0].startsWith('判定の表の「個人情報保護法第32条') && y[4] === '誤り')) bad.push('前の「問題なし」の行が誤りだったと書いていない');
    if (!sec.includes('\n### 残る危険\n') || !sec.includes('これは残る危険です。') || !sec.includes('`enabled: false`') || !sec.includes('ラベル「求め」の issue は、2026-11-12 の時点で 0 件でした。')) bad.push('記録の残る危険か事実');
    if (!sec.includes('この節も、弁護士の確認は受けていません。') || (sec.match(/2026-11-12 に Claude が決めました。/g) || []).length !== 3 || !sec.split('2026-11-12 に Claude が決めました。').slice(1).every((z) => /ためです。/.test(z.split('\n\n')[0]))) bad.push('記録に、弁護士の文か決めた者と理由がない');
    return bad;
  }
  const real = Object.fromEntries(files.map((f) => [f, read(f)]).concat(scanned.map((f) => ['scan:' + f, read(f)])));
  const bad = verdict(real);
  ok('非公開の連絡の約束は、ある道だけを書き（GitHub の非公開の報告は有効でない、プロフィールに公開した連絡先にだけ答える、ないときは issue で個人の事柄を書かずに答える）、前の約束は ' + scanned.length + ' の頁と様式に残らず、王の正誤表 29・年表・適法性の説明・義務の表・点検の記録がそろう（日本語と英語）', bad.length === 0, bad.join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const breaks = [
    ['求めの規程に前の約束を戻す', mut('scan:policies/requests.md', '運営者は、求めた人が', '運営者から、非公開で連絡する方法を返します。\n運営者は、求めた人が')],
    ['英語の個人情報の取り扱いに前の約束を戻す', mut('scan:policies/privacy.en.md', 'at a contact that person', 'through a private channel, at a contact that person')],
    ['生成した頁に前の約束が残る', mut('scan:site/policies/terms.html', '<h2', '非公開で連絡する方法を返します<h2')],
    ['SECURITY.md から非公開の報告が有効でないことを外す', mut('SECURITY.md', PVR_JA, '')],
    ['求めの規程から、連絡先がないときの答え方を外す', mut('policies/requests.md', '連絡先を公開しないときは、個人の事柄を書かずに、issue で答えます。', '')],
    ['個人情報の取り扱いから、issue に書かないことを外す', mut('policies/privacy.md', 'issue には書きません（', '（')],
    ['適法性の説明から第32条の受け取り方を外す', mut('policies/legality.md', '第32条の氏名と住所は、求めた人がプロフィールに公開した連絡先へ知らせ、連絡先のない人は一時的に公開すれば受け取れる。', '')],
    ['様式から答え方を外す', mut('.github/ISSUE_TEMPLATE/request.yml', '運営者が非公開で答えるのは、GitHub のプロフィールに連絡先を公開している人にだけです。', '')],
    ['義務の表を前の文に戻す', mut('verification/duties.json', NAME_JA, '運営者の氏名と住所は、求めた人に、非公開の連絡で遅滞なく知らせます。')],
    ['英語の規程の最終更新をずらす', mut('policies/terms.en.md', /Last updated: \d{4}-\d{2}-\d{2}\./, 'Last updated: 2026-11-11.')],
    ['王の正誤表 29 を範囲の分類にする', mut('ERRATA.md', '| 事実 | Insula Facti VI |', '| 範囲 | Insula Finis XIII |')],
    ['英語の王の正誤表 29 から前の文を外す', mut('ERRATA.en.md', '"The operator answers with a way to make contact privately." (Requests; the security page) / ', '')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 非公開の連絡の約束を、ある道に合わせて改める。', '| 2026-11-13（日本時間） | 改める。')],
    ['記録の判定の数を変える', mut(AUD, '誤り 2 件、根拠不足 2 件', '誤り 3 件、根拠不足 2 件')],
    ['記録の第32条の文を一字変える', mut(AUD, '当該個人情報取扱事業者の氏名又は名称及び住所', '当該個人情報取扱事業者の氏名又は名称及び居所')],
    ['記録の表に見張っていない条を挙げる', mut(AUD, '| 開示の求め | 個人情報保護法第33条 |', '| 開示の求め | 個人情報保護法第99条 |')],
    ['記録から残る危険を外す', mut(AUD, 'これは残る危険です。', '')],
    ['記録から決めた理由を外す', mut(AUD, 'issue に書けば、求めた人だけでなく誰にでも公開されるためです。', 'issue に書けば、誰にでも公開されます。')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  ok('壊して確かめる：前の約束を戻す・生成した頁に残す・非公開の報告・答え方・issue に書かないこと・第32条の受け取り方・様式・義務の表・最終更新・正誤表・年表・判定の数・条文・条・理由のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n68. 叙任の願い出の自動の確認は、訂正へのリンクを開かない（2026-11-12）');
{
  /* 2026-11-12 の三度目の読み直しで、自動の確認が願い出た人の書いたリンクを GitHub Actions から開いていると分かった。
   * 先のサイトの規約は願い出ごとに違い、前もって読めない。自動の確認はリンクを開かず、https の URL で受けない先（CLOSED）を
   * 指さないことだけを文字の上で見る。外へ出す要求は GitHub の API だけ。受けない先の一覧は、叙任の規程（日本語と英語）・
   * 王の正誤表 30・点検の記録の節と同じ。前の文は、王の正誤表と生成した正誤の頁のほかに残らない。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', CODE = 'tools/knighting.js', WF = '.github/workflows/knighting.yml';
  const files = [CODE, WF, 'policies/knighting.md', 'policies/knighting.en.md', 'policies/privacy.md', 'policies/privacy.en.md', 'INSTITUTIONS.md', 'INSTITUTIONS.en.md', 'ERRATA.md', 'ERRATA.en.md', 'README.md', AUD];
  const scanned = [...fs.readdirSync(ROOT).filter((f) => f.endsWith('.md') && !/^(ERRATA(\.en)?|CLAUDE)\.md$/.test(f)),
    ...fs.readdirSync(path.join(ROOT, 'policies')).map((f) => 'policies/' + f),
    ...fs.readdirSync(path.join(ROOT, '.github', 'ISSUE_TEMPLATE')).map((f) => '.github/ISSUE_TEMPLATE/' + f), 'tools/knighting-form.yml',
    ...fs.readdirSync(path.join(ROOT, 'site', 'policies')).filter((f) => f.endsWith('.html')).map((f) => 'site/policies/' + f), WF, CODE];
  const OLD = ['訂正へのリンクを一度開きます', '開けるかどうかを示す応答の状態', '訂正へのリンクが開けるかどうかを確かめ', '訂正へのリンクが開けるかを確かめて', 'opens the link to the correction once', 'the status of the response, which shows whether the link opens', 'whether the link to the correction opens', 'await status(link)', "method: 'HEAD'"];
  const GOOD = ['https://example.org/erratum', 'https://github.com/someone/notes/commit/0123abc', 'https://zenn.dev/someone/articles/fix', 'https://例え.jp/訂正'];
  const BAD = ['http://example.org/erratum', 'https://localhost/x', 'https://LOCALHOST./x', 'https://127.0.0.1/x', 'https://0x7f.1/x', 'https://2130706433/x', 'https://[::1]/x', 'https://router/x',
    'https://printer.local/x', 'https://a.localhost/x', 'https://db.internal/x', 'https://nas.home.arpa/x', 'https://a.test/x', 'https://foo.example/x', 'https://x.invalid/x', 'https://abc.onion/x', ['https://user:pw', 'example.org/x'].join('@') /* 連絡先の走査（検査 46）に掛からないよう、@ で繋いで作る */, 'https://'];
  const SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa', '.test', '.example', '.invalid', '.onion'];
  const KINDS68 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const load = (src) => { const m = { exports: {} }; new Function('require', 'module', 'exports', '__dirname', src.replace(/^#!.*\n/, ''))(require, m, m.exports, path.join(ROOT, 'tools')); return m.exports; };
  function verdict(x) {
    const bad = [];
    const need = (f, list) => list.forEach((t) => { if (!x[f].includes(t)) bad.push(f + '：' + t.slice(0, 40)); });
    /* コード：外へ出す要求は GitHub の API だけ。要求の先をすべて数える。 */
    const src = x[CODE];
    const calls = [...src.matchAll(/\bfetch\s*\(\s*([^,)]*)/g)].map((m) => m[1].trim());
    if (calls.length !== 1 || !calls.every((a) => a.startsWith("'https://api.github.com/'"))) bad.push('要求の先が GitHub の API だけでない：' + calls.join(' / '));
    /* 2026-11-24 から、一つの fetch が GitHub の API の二つの所（このリポジトリの repos/ と、アカウントの作られた日の users/）へ出る（検査 96）。
     * fetch の先は 'https://api.github.com/' に続く道で、道は 'repos/' + このリポジトリか 'users/' だけ。ほかの道を組む呼び出しがあれば落とす。 */
    const roads = [...src.matchAll(/\b(?:githubApi|api)\(\s*'[A-Z]+',\s*'([^']*)'/g)].map((m) => m[1]);
    if (!src.includes("return githubApi(method, 'repos/' + process.env.GITHUB_REPOSITORY + p, body);") || roads.some((r) => r !== 'users/')) bad.push('GitHub の API の道が、このリポジトリと users のほかを指す：' + roads.join(' / '));
    if (/\b(?:https?|net|tls|dns|child_process|undici)\b['"]\s*\)/.test(src) || /\brequire\(\s*['"](?:https?|net|tls|dns|child_process|undici)['"]/.test(src)) bad.push('外へ出る別の道を読み込む');
    let K;
    try { K = load(src); } catch (e) { return bad.concat(['受付のコードが読めない：' + e.message]); }
    if ('status' in K) bad.push('リンクを開く関数が残る');
    const oaths = K.requiredOaths(read('tools/knighting-form.yml'));
    const all = oaths.concat((K.DATED || []).map((d) => d.text));
    const FORM = (link) => '### 訂正への公開のリンク\n\n' + link + '\n\n### 何を誤り、どう正したか\n\n自分の記事の年を誤り、正誤表で正しました。\n\n### 誓い\n\n' + all.map((b) => '- [X] ' + b).join('\n') + '\n';
    /* 確かめるあいだに外へ要求を出さない：fetch を落とす形に替えて走らせ、同期で答えが返る。 */
    const real = global.fetch; let asked = 0;
    global.fetch = () => { asked++; throw new Error('fetch'); };
    try {
      for (const u of GOOD) { const r = K.check(K.parse(FORM(u)), '2026-11-22T00:00:00+09:00', oaths); if (!r || r instanceof Promise || r.ok !== true) bad.push('受けるはずのリンクが通らない：' + u); }
      for (const u of BAD) { const r = K.check(K.parse(FORM(u)), '2026-11-22T00:00:00+09:00', oaths); if (!r || r instanceof Promise || r.ok !== false) bad.push('受けない先が通る：' + u); }
      var c = K.comment(K.check(K.parse(FORM(GOOD[0])), '2026-11-22T00:00:00+09:00', oaths));
    } catch (e) { bad.push('確かめるあいだに外へ要求を出す：' + e.message); }
    global.fetch = real;
    if (asked) bad.push('確かめるあいだに外へ要求を出す（' + asked + ' 回）');
    if (!K.CLOSED || JSON.stringify(K.CLOSED.hosts) !== '["localhost"]' || JSON.stringify(K.CLOSED.suffixes) !== JSON.stringify(SUFFIXES) || !K.CLOSED.ip || !K.CLOSED.singleLabel || !K.CLOSED.userinfo) bad.push('受けない先の一覧');
    c = c || '';
    if (!c.includes('この確認は、訂正へのリンクを開きません。') || !c.includes('開いていない。リンク先は運営者が読む')) bad.push('コメントがリンクを開かないことを書かない');
    /* main は、停止を見たあと、要求を出さずに確かめる。 */
    if (!/const result = check\(form, opened\);/.test(src)) bad.push('main が開かずに確かめていない');
    need(WF, ['# 訂正へのリンクは開かない。外へ出す要求は GitHub の API だけである。']);
    /* 前の文は、どこにも残らない（王の正誤表と、それから作る頁は除く）。 */
    for (const f of Object.keys(x).filter((k) => k.startsWith('scan:'))) for (const o of OLD) if (x[f].includes(o)) bad.push(f.slice(5) + ' に前の文が残る：' + o);
    /* 規程の文（日本語と英語）。受けない先は、コードの一覧と同じ名を同じ順で挙げる。 */
    const sj = '.localhost・.local・.internal・.home.arpa・.test・.example・.invalid・.onion で終わる名', se = 'names ending in .localhost, .local, .internal, .home.arpa, .test, .example, .invalid or .onion';
    if (sj !== SUFFIXES.join('・') + ' で終わる名' || se !== 'names ending in ' + SUFFIXES.slice(0, -1).join(', ') + ' or ' + SUFFIXES.slice(-1)[0]) bad.push('検査の中の一覧の文');
    need('policies/knighting.md', ['自動の確認は、訂正へのリンクを開きません。リンク先を開いて読むのは運営者です。', '受けない先は、localhost、' + sj + '、数で書いた先、点を含まない名、名や合言葉を含む URL です。']);
    need('policies/knighting.en.md', ['The automatic check does not open the link to the correction. The operator is the one who opens and reads it.', 'The refused destinations are localhost; ' + se + '; addresses written as numbers; names without a dot; and URLs that contain a user name or password.']);
    need('policies/privacy.md', ['自動の確認は、訂正へのリンクを開きません。リンク先へは何も要求せず、リンク先の中身はどこにも残しません。', 'リンク先を開いて読むのは運営者です（[叙任の規程](./knighting.md)「運営者が確かめること」）。']);
    need('policies/privacy.en.md', ['The automatic check does not open the link to the correction. It sends no request to the linked site, and keeps nothing of what is there.']);
    need('INSTITUTIONS.md', ['2026-11-13 から、自動の確認はリンクを開かず、https の URL で受けない先を指さないことだけを見る（王の正誤表 30）']);
    need('INSTITUTIONS.en.md', ['From 2026-11-13, the automatic check does not open the link']);
    for (const p of ['knighting', 'privacy']) {
      const dj = (/^最終更新：(\d{4}-\d{2}-\d{2})。$/m.exec(x['policies/' + p + '.md']) || [])[1], de = (/^Last updated: (\d{4}-\d{2}-\d{2})\.$/m.exec(x['policies/' + p + '.en.md']) || [])[1];
      if (!(dj && dj >= '2026-11-13' && dj === de)) bad.push(p + '：最終更新');
    }
    /* 王の正誤表 30：前の文を残し、範囲の分類で、Claude が決めたことと理由が三つある（日本語と英語）。年表に行がある。 */
    const row = (t, n) => t.split('\n').find((l) => l.startsWith('| ' + n + ' | ')) || '';
    const e30 = row(x['ERRATA.md'], 30), e30en = row(x['ERRATA.en.md'], 30);
    if (!e30.includes('訂正へのリンクを一度開きます。リンクについては、開けるかどうかを示す応答の状態だけを見ます。') || !e30.includes('訂正へのリンクが開けるかどうかを確かめ、結果を issue にコメントします。') || !e30.includes('誤りではなく、範囲を改めた。')
      || !e30.includes(sj) || (e30.match(/2026-11-12 に Claude が決めました。/g) || []).length !== 3 || !e30.split('2026-11-12 に Claude が決めました。').slice(1).every((z) => /^[^|]*?ためです。/.test(z)) || !/\| 範囲 \| Insula Finis XIII \|$/.test(e30)) bad.push('王の正誤表 30');
    if (!e30en.includes('opens the link to the correction once.') || !e30en.includes('Not a mistake; the scope was changed.') || !e30en.includes(se) || (e30en.match(/Claude decided this on 2026-11-12/g) || []).length !== 3 || !/\| Scope \| Insula Finis XIII \|$/.test(e30en)) bad.push('英語の王の正誤表 30');
    need('README.md', ['| 2026-11-13（日本時間） | 叙任の願い出の自動の確認が、訂正へのリンクを開かないように改める。', '| The automatic check of applications for knighting no longer opens the link to the correction.']);
    /* 点検の記録の節：表の形、件数、受けない先の一覧、弁護士の文、決めた者と理由。 */
    const a = x[AUD], i = a.indexOf('\n## 2026-11-12 の続き：三度目の見落とし\n'), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (rows.length < 6 || !rows.every((y) => y.length === 6 && KINDS68.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [0, 0])[1]);
    if (!KINDS68.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    if (!rows.some((y) => y[0].startsWith('受付の自動の確認') && y[4] === '漏れ')) bad.push('リンクを開いていたことを漏れとして書いていない');
    const listed = (/\n- `\.localhost`・(.+?) で終わる名の先\n/.exec(sec) || [])[0] || '';
    if (listed.replace(/`/g, '').trim().replace(/^- /, '') !== SUFFIXES.join('・') + ' で終わる名の先' || !sec.includes('\n- 名が `localhost` の先\n') || !sec.includes('\n- 数で書いた先（IPv4 と IPv6）\n') || !sec.includes('\n- 点を含まない名の先\n') || !sec.includes('\n- 名や合言葉を含む URL\n')) bad.push('記録の受けない先の一覧がコードと違う');
    if (!sec.includes('この節も、弁護士の確認は受けていません。') || (sec.match(/2026-11-12 に Claude が決めました。/g) || []).length !== 3 || !sec.split('2026-11-12 に Claude が決めました。').slice(1).every((z) => /ためです。/.test(z.split('\n\n')[0]))) bad.push('記録に、弁護士の文か決めた者と理由がない');
    return bad;
  }
  const real = Object.fromEntries(files.map((f) => [f, read(f)]).concat(scanned.map((f) => ['scan:' + f, read(f)])));
  const bad = verdict(real);
  ok('叙任の願い出の自動の確認は訂正へのリンクを開かず（要求の先は GitHub の API だけ）、https の URL で受けない先を指さないことだけを見て（受ける ' + GOOD.length + ' 件・受けない ' + BAD.length + ' 件）、前の文は ' + scanned.length + ' のファイルに残らず、叙任の規程・個人情報の取り扱い・国の仕組み・王の正誤表 30・年表・点検の記録がそろう（日本語と英語）', bad.length === 0, bad.join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const STATUS = "async function status(url) { const r = await fetch(url, { method: 'HEAD' }); return r.status; }\n";
  const breaks = [
    ['リンクを開く関数を戻す', mut(CODE, '\nasync function github(', '\n' + STATUS + 'async function github(')],
    ['GitHub の API のほかの道を組む', mut(CODE, "  const j = await api('GET', 'users/' + encodeURIComponent(login));", "  await api('GET', 'search/users?q=' + encodeURIComponent(login));\n  const j = await api('GET', 'users/' + encodeURIComponent(login));")],
    ['repos の道からこのリポジトリを外す', mut(CODE, "return githubApi(method, 'repos/' + process.env.GITHUB_REPOSITORY + p, body);", "return githubApi(method, 'repos/' + p, body);")],
    ['リンクを開く関数を書き出す', mut(CODE, 'module.exports = { ', 'module.exports = { status: async () => 200, ')],
    ['main で開いた結果を渡す', mut(CODE, 'const result = check(form, opened);', "const result = check(form, opened); await fetch((form['訂正への公開のリンク'] || '').trim());")],
    ['http の読み込みで外へ出る', mut(CODE, "const fs = require('fs');", "const fs = require('fs');\nconst https = require('https');")],
    ['確かめる関数の中で開く', mut(CODE, '  const problem = linkProblem(link);', "  try { fetch(link); } catch (e) {}\n  const problem = linkProblem(link);")],
    ['受けない先の一覧から .local を外す', mut(CODE, "'.localhost', '.local', '.internal'", "'.localhost', '.internal'")],
    ['数で書いた先を受ける', mut(CODE, '  ip: true, ', '  ip: false, ')],
    ['点を含まない名を受ける', mut(CODE, '  singleLabel: true, ', '  singleLabel: false, ')],
    ['名や合言葉を含む URL を受ける', mut(CODE, '  userinfo: true, ', '  userinfo: false, ')],
    ['http を受ける', Object.assign({}, real, { [CODE]: real[CODE].replace("  if (u.protocol !== 'https:') return 'https で始まる URL ではない';\n", '').replace("if (!/^https:\\/\\/[^\\s]+$/.test(link))", "if (!/^https?:\\/\\/[^\\s]+$/.test(link))") })],
    ['コメントからリンクを開かないことを外す', mut(CODE, 'この確認は、訂正へのリンクを開きません。', '')],
    ['ワークフローの注釈を外す', mut(WF, '# 訂正へのリンクは開かない。外へ出す要求は GitHub の API だけである。\n', '')],
    ['個人情報の取り扱いに前の文を戻す', mut('scan:policies/privacy.md', '自動の確認は、訂正へのリンクを開きません。', '訂正へのリンクを一度開きます。')],
    ['英語の叙任の規程に前の文を戻す', mut('scan:policies/knighting.en.md', 'The automatic check does not open', 'It checks whether the link to the correction opens. The automatic check does not open')],
    ['生成した頁に前の文が残る', mut('scan:site/policies/privacy.html', '<h2', '開けるかどうかを示す応答の状態<h2')],
    ['叙任の規程の一覧から .onion を外す', mut('policies/knighting.md', '・.invalid・.onion で終わる名', '・.invalid で終わる名')],
    ['英語の叙任の規程から開かないことを外す', mut('policies/knighting.en.md', 'The automatic check does not open the link to the correction. ', '')],
    ['英語の個人情報の取り扱いから要求しないことを外す', mut('policies/privacy.en.md', 'It sends no request to the linked site, ', '')],
    ['国の仕組みの追記を外す', mut('INSTITUTIONS.md', '。2026-11-13 から、自動の確認はリンクを開かず、https の URL で受けない先を指さないことだけを見る（王の正誤表 30）', '')],
    ['英語の規程の最終更新をずらす', mut('policies/privacy.en.md', /Last updated: \d{4}-\d{2}-\d{2}\./, 'Last updated: 2026-11-11.')],
    ['王の正誤表 30 を事実の分類にする', mut('ERRATA.md', '| 範囲 | Insula Finis XIII |', '| 事実 | Insula Facti VII |')],
    ['王の正誤表 30 から理由を一つ外す', mut('ERRATA.md', '規約を読めない先へ、機械で要求を出さないためです。', '規約を読めない先へ、機械で要求を出さない。')],
    ['英語の王の正誤表 30 から前の文を外す', mut('ERRATA.en.md', 'opens the link to the correction once.', 'checks the link.')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 叙任の願い出の自動の確認が、訂正へのリンクを開かないように改める。', '| 2026-11-13（日本時間） | 改める。')],
    ['記録の判定の数を変える', mut(AUD, '漏れ 3 件、問題なし 3 件', '漏れ 2 件、問題なし 3 件')],
    ['記録の一覧から .test を外す', mut(AUD, '・`.test`・', '・')],
    ['記録から漏れの行を問題なしにする', mut(AUD, '前もって読めない | 漏れ |', '前もって読めない | 問題なし |')],
    ['記録から決めた理由を外す', mut(AUD, '運営者が開く前に分けるためです。', '運営者が開く前に分けます。')],
    ['記録から弁護士の文を外す', mut(AUD, '\n\nこの節も、弁護士の確認は受けていません。\n\n## 2026-11-12 の続き：五度目の見落とし', '\n\n## 2026-11-12 の続き：五度目の見落とし')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  ok('壊して確かめる：開く関数・main で開く・別の道で外へ出る・確かめる中で開く・受けない先の一覧・数の先・点のない名・合言葉・http・コメント・注釈・前の文を戻す・生成した頁・規程・個人情報・国の仕組み・最終更新・正誤表・年表・判定の数・記録の一覧・理由・弁護士の文のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n69. 利用規約の合意管轄は、様式で同意した人との間の、規約とその人自身の願い出・名簿・辞退に基づく訴えに限り、専属的でない（2026-11-12）');
{
  /* 2026-11-12 の五度目の読み直しで、利用規約の合意管轄が、示談で解決しない紛争のすべてを、人も訴えも限らずに
   * 宇都宮の二つの裁判所の専属としていたと分かった。民事訴訟法第11条第2項は、一定の法律関係に基づく訴えに関し、
   * 書面でした合意にだけ効力を認める。合意は様式で同意した人との間にだけ置き、対象の訴えを限り、専属的でないとする。
   * それ以外は法令の定める裁判所。運営者の訴える先を限り、宇都宮での訴えに管轄を争わない（誰の道も狭めない）。
   * 裁判所は宇都宮地方裁判所・宇都宮簡易裁判所のまま（利用者が決めた）。前の文は、王の正誤表と生成した正誤の頁、
   * 点検の記録のほかに残らない。記録の条文は取り寄せた文と同じ。確かめる関数に壊した入力を渡し、落ちることも確かめる。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', SEC = '\n## 2026-11-12 の続き：五度目の見落とし\n';
  const T69 = JSON.parse(read('verification/statutes-texts.json'));
  const P2 = '２ 前項の合意は、一定の法律関係に基づく訴えに関し、かつ、書面でしなければ、その効力を生じない。';
  const files = ['policies/terms.md', 'policies/terms.en.md', 'policies/legality.md', 'policies/legality.en.md', 'ERRATA.md', 'ERRATA.en.md', 'README.md', 'tools/knighting-form.yml', AUD];
  const scanned = [...fs.readdirSync(ROOT).filter((f) => f.endsWith('.md') && !/^(ERRATA(\.en)?|CLAUDE)\.md$/.test(f)),
    ...fs.readdirSync(path.join(ROOT, 'policies')).map((f) => 'policies/' + f),
    ...fs.readdirSync(path.join(ROOT, '.github', 'ISSUE_TEMPLATE')).map((f) => '.github/ISSUE_TEMPLATE/' + f), 'tools/knighting-form.yml',
    ...fs.readdirSync(path.join(ROOT, 'site', 'policies')).filter((f) => f.endsWith('.html')).map((f) => 'site/policies/' + f)];
  const OLD = ['専属的合意管轄', '第一審の専属的', '合意で定めた専属管轄', '管轄の合意は効力を生じないことがある', 'exclusive agreed court', 'An exclusive court chosen by agreement', 'so the agreement on courts may have no effect'];
  const KINDS69 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const JA = {
    scope: '裁判所の合意は、叙任の願い出の様式で同意した人との間にだけ置きます（「準拠法と紛争」）。',
    agree: '示談で解決しない紛争のうち、この規約に基づく訴えと、その人自身の叙任の願い出・名簿への記載・辞退に基づく訴えは、叙任の願い出の様式でこの規約に同意した人との間では、訴額に応じて、宇都宮地方裁判所または宇都宮簡易裁判所を、第一審の合意管轄裁判所とします。',
    nonex: 'この合意は専属的なものではありません。',
    other: 'それ以外の紛争と、様式で同意していない人との間の紛争は、法令の定める裁判所が管轄します。',
    op: '運営者がこの規約の及ぶ人に訴えを起こすときは、宇都宮地方裁判所・宇都宮簡易裁判所か、訴える相手の普通裁判籍の所在地を管轄する裁判所にだけ起こします。',
    nocontest: '相手方が宇都宮地方裁判所または宇都宮簡易裁判所に訴えを起こしたときは、運営者は、どの紛争でも管轄を争いません。',
    keep: 'これは、消費者や日本国外の人が、法令によって別の裁判所で訴える権利を奪うものではありません。',
  };
  const EN = {
    scope: 'The agreement on courts is made only with those who agreed in the application form for knighting ("Governing law and disputes").',
    agree: "A dispute not settled by agreement goes, according to the amount in dispute, to the Utsunomiya District Court or the Utsunomiya Summary Court, as the court of first instance by agreement, for a person who has agreed to these terms in the application form for knighting, and only for suits based on these terms or on that person's own application for knighting, listing on the roll of knights or withdrawal.",
    nonex: 'This agreement is not exclusive.',
    other: 'Any other dispute, and any dispute with a person who has not agreed in the form, goes to the court that the law sets.',
    op: "When the operator brings a suit against a person these terms cover, the operator brings it only in the Utsunomiya District Court or the Utsunomiya Summary Court, or in the court with jurisdiction over the place of that person's general forum.",
    nocontest: 'When the other party brings a suit in the Utsunomiya District Court or the Utsunomiya Summary Court, the operator does not contest jurisdiction, whatever the dispute.',
    keep: 'This does not take away the right of a consumer, or of a person outside Japan, to sue in another court where the law allows it.',
  };
  const section = (txt, head) => { const i = txt.indexOf('\n## ' + head + '\n'); if (i < 0) return ''; const j = txt.indexOf('\n## ', i + 5); return txt.slice(i, j < 0 ? undefined : j); };
  function verdict(x) {
    const bad = [];
    /* 利用規約：合意の文は、人・訴え・専属でないこと・それ以外・運営者の訴える先・争わないことの順に、一続きで置く。 */
    const gj = section(x['policies/terms.md'], '準拠法と紛争'), ge = section(x['policies/terms.en.md'], 'Governing law and disputes');
    if (!gj.includes('\n' + [JA.agree, JA.nonex, JA.other, JA.op, JA.nocontest, JA.keep].join('\n') + '\n')) bad.push('利用規約の合意管轄の文');
    if (!ge.includes('\n' + [EN.agree, EN.nonex, EN.other, EN.op, EN.nocontest, EN.keep].join('\n') + '\n')) bad.push('英語の利用規約の合意管轄の文');
    if (/専属的(?!なものではありません)/.test(gj) || /\bexclusive\b(?!\.)/.test(ge.replace(EN.nonex, ''))) bad.push('利用規約に専属の文が残る');
    if (!section(x['policies/terms.md'], 'この規約が及ぶ人').includes('\n' + JA.scope + '\n') || !section(x['policies/terms.en.md'], 'Who these terms cover').includes('\n' + EN.scope + '\n')) bad.push('この規約が及ぶ人に、裁判所の合意の人の限りがない');
    /* 裁判所は利用者が決めた宇都宮の二つのまま。 */
    if ((gj.match(/宇都宮地方裁判所/g) || []).length < 3 || (gj.match(/宇都宮簡易裁判所/g) || []).length < 3 || /(?:東京|大阪|運営者の住所地)[^。]*裁判所/.test(gj)) bad.push('合意の裁判所が宇都宮の二つでない');
    /* 前の文は、どこにも残らない（王の正誤表・それから作る頁・点検の記録は除く）。 */
    for (const f of Object.keys(x).filter((k) => k.startsWith('scan:'))) for (const o of OLD) if (x[f].includes(o)) bad.push(f.slice(5) + ' に前の文が残る：' + o);
    /* 適法性の説明：効き方は改めた規約に合い、第20条第1項の文はない。 */
    const kj = (/\n- \*\*効き方\*\*：([^\n]*)\n/.exec(x['policies/legality.md']) || [])[1] || '', ke = (/\n- \*\*How it works\*\*: ([^\n]*)\n/.exec(x['policies/legality.en.md']) || [])[1] || '';
    if (!kj.startsWith('合意は、様式で同意した人との間で、規約と、その人自身の願い出・名簿への記載・辞退に基づく訴えにだけ置き、専属的ではない。') || !kj.includes('読むだけの人とは書面の合意がなく、ほかの紛争とあわせて、法令の定める裁判所が管轄する。') || !kj.includes('運営者から訴えるときは、宇都宮の裁判所か相手の普通裁判籍の地に限る。')) bad.push('適法性の説明の効き方');
    if (!ke.startsWith('the agreement is made only with those who agreed in the form, only for suits based on the Terms or on their own application, listing on the roll or withdrawal, and is not exclusive.') || !ke.includes('There is no written agreement with those who only read') || !ke.includes('The operator sues only in the Utsunomiya courts')) bad.push('英語の適法性の説明の効き方');
    const cj = section(x['policies/legality.md'], '管轄の合意の効き方'), ce = section(x['policies/legality.en.md'], 'How the agreement on courts works');
    if (/第20条/.test(cj) || /Article 20/.test(ce) || /専属/.test(cj.replace('専属的ではない', '')) || /\bexclusive\b/.test(ce.replace('is not exclusive', ''))) bad.push('適法性の説明に専属の前提が残る');
    /* 様式の同意の印は、規程の所在を指すだけで、合意管轄の文を写さない。 */
    if (/専属|裁判所|court/.test(x['tools/knighting-form.yml'])) bad.push('様式が合意管轄の文を写す');
    for (const p of ['terms', 'legality']) {
      const dj = (/^最終更新：(\d{4}-\d{2}-\d{2})。$/m.exec(x['policies/' + p + '.md']) || [])[1], de = (/^Last updated: (\d{4}-\d{2}-\d{2})\.$/m.exec(x['policies/' + p + '.en.md']) || [])[1];
      if (!(dj && dj >= '2026-11-13' && dj === de)) bad.push(p + '：最終更新');
    }
    /* 王の正誤表 31：前の文を残し、法の分類で、Claude が決めたことと理由が三つある（日本語と英語）。年表に行がある。 */
    const row = (t, n) => t.split('\n').find((l) => l.startsWith('| ' + n + ' | ')) || '';
    const e31 = row(x['ERRATA.md'], 31), e31en = row(x['ERRATA.en.md'], 31);
    if (!e31.includes('示談で解決しない紛争は、訴額に応じて、宇都宮地方裁判所または宇都宮簡易裁判所を、第一審の専属的合意管轄裁判所とします。') || !e31.includes('合意で定めた専属管轄は、移送の制限の外にある（民事訴訟法第20条第1項）。') || !e31.includes('民事訴訟法第11条第2項')
      || (e31.match(/2026-11-12 に Claude が決めました。/g) || []).length !== 3 || !e31.split('2026-11-12 に Claude が決めました。').slice(1).every((z) => /^[^|]*?ためです。/.test(z)) || !e31.includes('読む人や騎士に不利になる変更ではない。') || !/\| 法 \| Insula Legis VIII \|$/.test(e31)) bad.push('王の正誤表 31');
    if (!e31en.includes('as the exclusive agreed court of first instance.') || !e31en.includes('Article 11(2)') || (e31en.match(/Claude decided this on 2026-11-12/g) || []).length !== 3 || !e31en.includes('This is not a change to the disadvantage of readers or knights.') || !/\| Law \| Insula Legis VIII \|$/.test(e31en)) bad.push('英語の王の正誤表 31');
    if (!x['README.md'].includes('| 2026-11-13（日本時間） | 利用規約の合意管轄を、専属的でないものに改める。') || !x['README.md'].includes('| The agreed court in the Terms of Use is no longer exclusive.')) bad.push('年表の行');
    /* 点検の記録の節：第11条第2項と引いた条文が取り寄せた文と同じ、表の形、件数、前の行が誤りだったこと、弁護士の文、決めた者と理由。 */
    const a = x[AUD], i = a.indexOf(SEC), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    if (!T69['民事訴訟法 第11条'].includes(P2) || !sec.includes('民事訴訟法第11条第2項は、「' + P2 + '」と定めています。')) bad.push('記録の第11条第2項の文が取り寄せた文と違う');
    for (const k of ['民事訴訟法 第11条', '民事訴訟法 第4条']) if (!sec.includes('<!-- 条文 ' + k + ' -->\n> ' + T69[k] + '\n')) bad.push('記録の条文が取り寄せた文と違う：' + k);
    for (const q of [...sec.matchAll(/第[45]条(?:第1項)?の「([^」]+)」/g)].map((m) => m[1])) if (!T69['民事訴訟法 第4条'].includes(q) && !T69['民事訴訟法 第5条'].includes(q)) bad.push('記録の引用が取り寄せた文にない：' + q);
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (rows.length < 8 || !rows.every((y) => y.length === 6 && KINDS69.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [0, -1])[1]);
    if (!KINDS69.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    if (!rows.some((y) => y[0] === '利用規約「準拠法と紛争」の合意管轄' && y[4] === '誤り')) bad.push('合意管轄の文を誤りとして書いていない');
    if (!rows.some((y) => y[0].startsWith('判定の表の「適法性の説明「管轄の合意の効き方」」') && y[4] === '誤り') || !rows.some((y) => y[0].startsWith('判定の表の「民事訴訟法第4条、民事訴訟法第5条」') && y[4] === '誤り')) bad.push('頁の要旨だけを見た前の行を誤りと書いていない');
    if (!rows.some((y) => y[0].startsWith('各国の法令の調べの記録') && y[4] !== '問題なし')) bad.push('各国の法令の調べの行を直していない');
    if (!sec.includes('この節も、弁護士の確認は受けていません。') || (sec.match(/2026-11-12 に Claude が決めました。/g) || []).length !== 3 || !sec.split('2026-11-12 に Claude が決めました。').slice(1).every((z) => /ためです。/.test(z.split('\n\n')[0]))) bad.push('記録に、弁護士の文か決めた者と理由がない');
    if (!sec.includes('どの人の道も前より狭めないためです。')) bad.push('記録に、狭める変更でない理由がない');
    return bad;
  }
  const real = Object.fromEntries(files.map((f) => [f, read(f)]).concat(scanned.map((f) => ['scan:' + f, read(f)])));
  const bad = verdict(real);
  ok('利用規約の合意管轄は、様式で同意した人との間の、規約とその人自身の願い出・名簿・辞退に基づく訴えに限り、専属的でなく、それ以外は法令の定める裁判所で、運営者の訴える先を限り、裁判所は宇都宮の二つのまま。前の文は ' + scanned.length + ' のファイルに残らず、適法性の説明・王の正誤表 31・年表・点検の記録（第11条第2項は取り寄せた文のまま）がそろう（日本語と英語）', bad.length === 0, bad.join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const breaks = [
    ['規約を専属に戻す', mut('policies/terms.md', 'この合意は専属的なものではありません。', 'この合意は専属的なものとします。')],
    ['規約から人の限りを外す', mut('policies/terms.md', '叙任の願い出の様式でこの規約に同意した人との間では、訴額に応じて', '訴額に応じて')],
    ['規約から訴えの限りを外す', mut('policies/terms.md', '示談で解決しない紛争のうち、この規約に基づく訴えと、その人自身の叙任の願い出・名簿への記載・辞退に基づく訴えは、', '示談で解決しない紛争は、')],
    ['規約から法令の定める裁判所を外す', mut('policies/terms.md', JA.other + '\n', '')],
    ['規約から運営者の訴える先の限りを外す', mut('policies/terms.md', JA.op + '\n', '')],
    ['規約から管轄を争わないことを外す', mut('policies/terms.md', JA.nocontest + '\n', '')],
    ['裁判所を替える', mut('policies/terms.md', '訴額に応じて、宇都宮地方裁判所または宇都宮簡易裁判所を', '訴額に応じて、東京地方裁判所または東京簡易裁判所を')],
    ['規約に前の文を戻す', mut('scan:policies/terms.md', '## 準拠法と紛争', '第一審の専属的合意管轄裁判所とします。\n## 準拠法と紛争')],
    ['及ぶ人の文を外す', mut('policies/terms.md', JA.scope + '\n', '')],
    ['英語の規約を専属に戻す', mut('policies/terms.en.md', EN.nonex, 'This agreement is exclusive.')],
    ['英語の規約から人の限りを外す', mut('policies/terms.en.md', ', for a person who has agreed to these terms in the application form for knighting, and only for suits', ', and only for suits')],
    ['英語の及ぶ人の文を外す', mut('policies/terms.en.md', EN.scope + '\n', '')],
    ['生成した頁に前の文が残る', mut('scan:site/policies/terms.en.html', '<h2', 'as the exclusive agreed court of first instance.<h2')],
    ['適法性の説明に第20条を戻す', mut('policies/legality.md', '（民事訴訟法第17条）。', '（民事訴訟法第17条）。合意で定めた裁判所は、移送の制限の外にある（民事訴訟法第20条第1項）。')],
    ['英語の適法性の説明から読む人の文を外す', mut('policies/legality.en.md', 'There is no written agreement with those who only read; for them, and for other disputes, the court', 'The court')],
    ['様式に合意管轄を写す', mut('tools/knighting-form.yml', '願い出の日の版に同意します', '願い出の日の版と、宇都宮の裁判所の専属に同意します')],
    ['英語の規程の最終更新をずらす', mut('policies/terms.en.md', /Last updated: \d{4}-\d{2}-\d{2}\./, 'Last updated: 2026-11-11.')],
    ['王の正誤表 31 から前の文を外す', mut('ERRATA.md', '合意で定めた専属管轄は、移送の制限の外にある（民事訴訟法第20条第1項）。／', '')],
    ['王の正誤表 31 を範囲の分類にする', mut('ERRATA.md', '| 法 | Insula Legis VIII |', '| 範囲 | Insula Finis XIV |')],
    ['王の正誤表 31 から理由を一つ外す', mut('ERRATA.md', '誰の道も前より狭めないためです。', '誰の道も前より狭めない。')],
    ['英語の王の正誤表 31 から不利でない文を外す', mut('ERRATA.en.md', 'This is not a change to the disadvantage of readers or knights. Claude decided this on 2026-11-12, because knights may sue', 'Claude decided this on 2026-11-12, because knights may sue')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 利用規約の合意管轄を、専属的でないものに改める。', '| 2026-11-13（日本時間） | 改める。')],
    ['記録の第11条第2項を書き換える', mut(AUD, '一定の法律関係に基づく訴えに関し、かつ、書面でしなければ、その効力を生じない。」と定めています。', '一定の法律関係に基づく訴えに関し、書面でしなければ、その効力を生じない。」と定めています。')],
    ['記録の第4条の引用を書き換える', mut(AUD, '第4条第1項の「訴えは、被告の', '第4条第1項の「訴えは、原告の')],
    ['記録の判定の数を変える', mut(AUD, '誤り 3 件、根拠不足 2 件', '誤り 2 件、根拠不足 2 件')],
    ['記録から誤りの行を問題なしにする', mut(AUD, '様式で同意していない読む人にも言っていた | 誤り |', '様式で同意していない読む人にも言っていた | 問題なし |')],
    ['記録から前の行の誤りを外す', mut(AUD, 'として「問題なし」としていたが、頁の要旨だけを見て、利用規約の文を見ていなかった | 誤り |', 'として「問題なし」としていた | 問題なし |')],
    ['記録から決めた理由を外す', mut(AUD, '合意していない人に合意を言わないためです。', '合意していない人に合意を言わない。')],
    ['記録から弁護士の文を外す', mut(AUD, '\n\nこの節も、弁護士の確認は受けていません。\n\n## 2026-11-12 の続き：六度目の見落とし', '\n\n## 2026-11-12 の続き：六度目の見落とし')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  ok('壊して確かめる：専属に戻す・人の限り・訴えの限り・法令の定める裁判所・運営者の訴える先・争わないこと・裁判所を替える・前の文を戻す・及ぶ人の文・英語の規約・生成した頁・第20条・読む人の文・様式・最終更新・正誤表・年表・第11条第2項・第4条・判定の数・誤りの行・前の行・理由・弁護士の文のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n70. 頁の日付は日本時間で、公開の日より前にならない（2026-11-13）');
{
  const { execFileSync } = require('child_process');
  const AUD = 'docs/legal-audit-2026-11-12.md', SEC = '\n## 2026-11-12 の続き：六度目の見落とし\n', WF = '.github/workflows/check.yml';
  /* 日付は日本時間で読む（利用規約「変更と終了」）。git の日付も Asia/Tokyo の地方時に直して比べる。 */
  const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, { TZ: 'Asia/Tokyo' }), stdio: ['ignore', 'pipe', 'ignore'] });
  const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  let shallow = true;
  try { shallow = git(['rev-parse', '--is-shallow-repository']).trim() !== 'false'; } catch (e) { shallow = true; }
  const day = (args) => { try { return git(args).split('\n').filter(Boolean); } catch (e) { return []; } };
  /* 頁の文を変えた最後の日。前の版と、最終更新の行のほかで違う版のうち、いちばん新しいコミットの日（最終更新の日だけを
   * 改めたコミットは、文を変えたものとしない）。最後のコミットと文が違う頁は、今日（日本時間）に変えたものとする。
   * 版は git cat-file で一度に読む。 */
  const body = (s) => String(s || '').replace(/^(?:最終更新：\d{4}-\d{2}-\d{2}。|Last updated: \d{4}-\d{2}-\d{2}\.)$/gm, '');
  const lastTextDays = (fs_) => {
    const logs = Object.fromEntries(fs_.map((f) => [f, day(['log', '--format=%H %cd', '--date=format-local:%Y-%m-%d', '--', f]).map((l) => l.split(' '))]));
    let buf = Buffer.alloc(0);
    try { buf = execFileSync('git', ['cat-file', '--batch'], { cwd: ROOT, input: fs_.flatMap((f) => logs[f].map(([h]) => h + ':' + f)).join('\n') + '\n', maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'ignore'] }); } catch (e) { buf = Buffer.alloc(0); }
    const blobs = [];
    for (let p = 0; p < buf.length;) {
      const nl = buf.indexOf(10, p), m = / blob (\d+)$/.exec(buf.slice(p, nl).toString('utf8'));
      if (!m) { blobs.push(null); p = nl + 1; continue; }
      blobs.push(buf.slice(nl + 1, nl + 1 + Number(m[1])).toString('utf8')); p = nl + 1 + Number(m[1]) + 1;
    }
    const out = {};
    let k = 0;
    for (const f of fs_) {
      const l = logs[f], v = l.map(() => blobs[k++]);
      if (!l.length || body(read(f)) !== body(v[0])) { out[f] = today; continue; }
      const i = v.findIndex((x, j) => j + 1 >= v.length || body(x) !== body(v[j + 1]));
      out[f] = (l[i] || [])[1] || today;
    }
    return out;
  };
  /* 行の文が最初に入った日。まだどのコミットにもない文は、今日に入るものとする。
   * 文は正規表現に直して渡す（--pickaxe-regex）。git 2.43 の -S は、年表の 2026-11-13 の Vercel の行の文をそのまま渡すと、その行を足した
   * コミットを見つけなかった（文の末尾を一字削ると見つかる）。そのため、その行が今日に入ったことになり、2026-11-14 に落ちた。
   * 正規表現の -S は、文が現れる数の変わったコミットを挙げる点で同じで、ほかの 41 行は同じ日を返す（2026-11-14 に Claude が確かめた）。 */
  const reLit = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const firstDay = (f, s) => day(['log', '--reverse', '--format=%cd', '--date=format-local:%Y-%m-%d', '--pickaxe-regex', '-S', reLit(s), '--', f])[0] || today;
  const UPD = /^(?:最終更新：(\d{4}-\d{2}-\d{2})。|Last updated: (\d{4}-\d{2}-\d{2})\.)$/m;
  const pages = walk(ROOT).filter((f) => f.endsWith('.md') && !/^(?:\.git|site|docs|verification|node_modules)\//.test(f) && UPD.test(read(f))).sort();
  const cells = (l) => l.replace(/^\| | \|$/g, '').split(' | ');
  const timeline = (t) => { const i = t.indexOf('\n## 年表\n'); return i < 0 ? [] : t.slice(i, t.indexOf('\n## ', i + 5)).split('\n').filter((l) => /^\| \d{4}-\d{2}-\d{2}/.test(l)).map(cells); };
  const errata = (t) => t.split('\n').filter((l) => /^\| \d+ \| \d{4}-\d{2}-\d{2} \|/.test(l)).map(cells);
  const files = ['README.md', 'ERRATA.md', 'policies/terms.md', 'policies/terms.en.md', AUD, WF].concat(pages.filter((f) => !['policies/terms.md', 'policies/terms.en.md'].includes(f)));
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  /* 履歴から読む日は、いまの文について一度だけ読む。壊して確かめるときも、同じ文には同じ日を使う。 */
  const last = lastTextDays(pages);
  const first = {};
  /* のちに改めた行の注（build.js の LATER）は、行の文が入ったあとに添えたもの。入った日は、注を除いた文で読む（検査 78 が注を確かめる）。 */
  const orig = (t) => String(t).replace(B.LATER_JA, '');
  for (const r of timeline(real['README.md'])) first['README.md\n' + orig(r[1])] = firstDay('README.md', orig(r[1]));
  for (const r of errata(real['ERRATA.md'])) first['ERRATA.md\n' + r[3]] = firstDay('ERRATA.md', r[3]);
  const ledgerRaw = JSON.parse(read('verification/gazette-numbers.json'));
  const JST_JA = ['頁の日付と、年表・官報・正誤表・名簿の日付は、日本時間の日付です。', '文を取り寄せた日は、取り寄せの記録に残った協定世界時の日付です。', '建国の日の 2026-11-07 も、協定世界時の日付です。'];
  const JST_EN = ['The dates on the pages, and in the timeline, the gazette, the errata and the roll, are dates in Japan time.', 'The day a text was fetched is the day in UTC that the record of the fetch keeps.', 'The founding day, 2026-11-07, is also a date in UTC.'];
  const KINDS70 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const section = (txt, head) => { const i = txt.indexOf('\n## ' + head + '\n'); if (i < 0) return ''; const j = txt.indexOf('\n## ', i + 5); return txt.slice(i, j < 0 ? undefined : j); };
  function verdict(x, h) {
    const bad = [];
    if (h.shallow) bad.push('履歴が浅いか、git が読めない（日付を照らせない）');
    /* 頁の最終更新は、その頁を変えた最後のコミットの日（日本時間）より前にならない。 */
    for (const f of pages) { const m = UPD.exec(x[f] || ''); const d = m && (m[1] || m[2]); if (!d || d < h.last[f]) bad.push(f + '：最終更新 ' + d + ' が、変えた日 ' + h.last[f] + ' より前'); }
    /* 年表と王の正誤表の行の日付は、その文が最初に入ったコミットの日より前にならない。建国の日の行だけは、協定世界時の日付（利用規約）。 */
    for (const r of timeline(x['README.md'])) { const d = r[0].slice(0, 10), w = h.first['README.md\n' + orig(r[1])] || today; if (d < w && d !== B.FOUNDED) bad.push('年表の行 ' + d + ' が、入った日 ' + w + ' より前：' + r[1].slice(0, 20)); }
    for (const r of errata(x['ERRATA.md'])) { const w = h.first['ERRATA.md\n' + r[3]] || today; if (r[1] < w) bad.push('王の正誤表 ' + r[0] + ' の記した日 ' + r[1] + ' が、入った日 ' + w + ' より前'); }
    /* 年表の行が告げる効力の日は、行の日付より前にならない（日本語と英語）。 */
    for (const r of timeline(x['README.md'])) {
      const d = r[0].slice(0, 10);
      const eff = [...r[1].matchAll(/(\d{4}-\d{2}-\d{2})(?: 0 時)?(?:（日本時間）)? ?から/g)].map((m) => m[1]).concat([...(r[2] || '').matchAll(/\b[Ff]rom (?:00:00 on )?(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]));
      for (const e of eff) if (e < d) bad.push('年表の行 ' + d + ' が告げる効力の日 ' + e + ' が、行の日付より前');
    }
    /* 利用規約は、頁の日付が日本時間で、取り寄せた日と建国の日が協定世界時だと書く（日本語と英語）。 */
    const cj = section(x['policies/terms.md'], '変更と終了'), ce = section(x['policies/terms.en.md'], 'Changes and ending');
    if (!JST_JA.every((s) => cj.includes('\n' + s + '\n'))) bad.push('利用規約に、日付の時刻の文がない');
    if (!JST_EN.every((s) => ce.includes('\n' + s + '\n'))) bad.push('英語の利用規約に、日付の時刻の文がない');
    /* 日付を改めた行は、号の台帳で改めた日付の鍵を持ち、古い鍵を持たない。 */
    for (const k of Object.keys(B.REDATED)) if (Object.prototype.hasOwnProperty.call(h.ledger, k) || !Object.prototype.hasOwnProperty.call(h.ledger, B.redatedKey(k)) || !B.gazetteItems().some((it) => it.key === B.redatedKey(k))) bad.push('号の台帳の鍵：' + k);
    /* 検査の workflow は、履歴をすべて取る。 */
    if (!/actions\/checkout@[0-9a-f]{40} # v[\d.]+\n {8}# [^\n]+\n {8}with:\n {10}fetch-depth: 0\n {10}persist-credentials: false\n {6}- uses: actions\/setup-node@[0-9a-f]{40} # v[\d.]+\n {8}with:\n {10}node-version: 22\n {6}- run: node verification\/check\.js\n/.test(x[WF])) bad.push('検査の workflow が履歴をすべて取らない');
    /* 点検の記録の節：表の形、件数、決めた者と理由、弁護士の文。 */
    const a = x[AUD], i = a.indexOf(SEC), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map(cells);
    if (rows.length < 10 || !rows.every((y) => y.length === 6 && KINDS70.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [0, -1])[1]);
    if (!KINDS70.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    const decided = sec.split('2026-11-13 に Claude が決めました。').slice(1);
    if (decided.length !== 6 || !decided.every((z) => /ためです。/.test(z.split('\n\n')[0]))) bad.push('記録に、決めた者と理由がない');
    if (!sec.includes('この節も、弁護士の確認は受けていません。')) bad.push('記録に弁護士の文がない');
    return bad;
  }
  const facts = { shallow, last, first, ledger: ledgerRaw };
  const bad = verdict(real, facts);
  ok('頁の最終更新（' + pages.length + ' 頁）は文を変えた最後の日より、年表と王の正誤表の行の日付は文が入った日より前にならず（日本時間）、年表の告げる効力の日は行の日付より前にならない。利用規約が日付の時刻を書き、号の台帳は改めた日付の鍵を持ち、検査は履歴をすべて読む。点検の記録がそろう',
    bad.length === 0, bad.join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const breaks = [
    ['規程の最終更新を前の日に戻す', mut('policies/privacy.md', /最終更新：\d{4}-\d{2}-\d{2}。/, '最終更新：2026-11-12。'), facts],
    ['英語の規程の最終更新を前の日に戻す', mut('policies/terms.en.md', /Last updated: \d{4}-\d{2}-\d{2}\./, 'Last updated: 2026-11-12.'), facts],
    ['文を変えていない頁の最終更新を、文を変えた日より前にする', mut('policies/disclaimer.md', /最終更新：\d{4}-\d{2}-\d{2}。/, '最終更新：2026-11-07。'), facts],
    ['年表の行を作業の時計の日付に戻す', mut('README.md', '| 2026-11-13（日本時間） | 利用規約の合意管轄を、', '| 2026-11-12（日本時間） | 利用規約の合意管轄を、'), facts],
    ['年表の 2026-11-11 の行を前の日に戻す', mut('README.md', '| 2026-11-11（日本時間） | 建国の物語・', '| 2026-11-10（日本時間） | 建国の物語・'), facts],
    ['王の正誤表 30 の記した日を前の日に戻す', mut('ERRATA.md', '| 30 | 2026-11-13 |', '| 30 | 2026-11-12 |'), facts],
    ['新しい正誤を前の日付で記す', mut('ERRATA.md', '| 32 | 2026-11-13 |', '| 32 | 2026-11-12 |'), facts],
    ['年表の行が、行の日付より前の効力の日を告げる', mut('README.md', '願い出の様式に、2026-11-22 からイタリアの国籍を持つ人の', '願い出の様式に、2026-11-11 からイタリアの国籍を持つ人の'), facts],
    ['英語の年表の行が、行の日付より前の効力の日を告げる', mut('README.md', 'state that, from 2026-11-22, applications from people who hold Italian', 'state that, from 2026-11-11, applications from people who hold Italian'), facts],
    ['利用規約から日本時間の文を外す', mut('policies/terms.md', JST_JA[0] + '\n', ''), facts],
    ['利用規約から建国の日の文を外す', mut('policies/terms.md', JST_JA[2] + '\n', ''), facts],
    ['英語の利用規約から取り寄せた日の文を外す', mut('policies/terms.en.md', JST_EN[1] + '\n', ''), facts],
    ['履歴が浅い', real, Object.assign({}, facts, { shallow: true })],
    ['頁を今日変えたのに最終更新を変えない', real, Object.assign({}, facts, { last: Object.assign({}, last, { 'policies/names.md': '2026-12-01' }) })],
    ['号の台帳に古い鍵が残る', real, Object.assign({}, facts, { ledger: Object.assign({ 'T:2026-11-12:4392d7625560': 55 }, ledgerRaw) })],
    ['検査の workflow から fetch-depth を外す', mut(WF, '          fetch-depth: 0\n', ''), facts],
    ['記録の判定の数を変える', mut(AUD, '誤り 5 件、根拠不足 2 件、漏れ 2 件', '誤り 4 件、根拠不足 2 件、漏れ 2 件'), facts],
    ['記録から決めた理由を外す', mut(AUD, '一度振った号を動かさないためです。', '一度振った号を動かさない。'), facts],
    ['記録から弁護士の文を外す', mut(AUD, '\n\nこの節も、弁護士の確認は受けていません。\n\n## 2026-11-12 の続き：七度目の見落とし', '\n\n## 2026-11-12 の続き：七度目の見落とし'), facts],
  ];
  const caught = breaks.filter(([, y, h]) => verdict(y, h).length > 0).map(([k]) => k);
  ok('壊して確かめる：最終更新・英語の最終更新・文を変えていない頁の最終更新・年表の行・2026-11-11 の行・王の正誤表の記した日・新しい正誤・効力の日（日本語と英語）・利用規約の三つの文・浅い履歴・今日変えた頁・号の台帳・fetch-depth・判定の数・理由・弁護士の文のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n71. 叙任を誘う文は、叙任の規程を挙げる（日本語と英語、生成したファイルも。2026-11-13）');
{
  const AUD = 'docs/legal-audit-2026-11-12.md', SEC = '\n## 2026-11-12 の続き：七度目の見落とし\n';
  /* 王の正誤表とその頁は、改める前の文をそのまま写すので除く（王の正誤表「記し方」）。docs/ と verification/ は配る頁ではない。 */
  const ERR = (f) => /^(?:ERRATA(?:\.en)?\.md|site\/errata(?:\.en)?\.html|site\/errata\/[^/]+|site\/errata\.xml)$/.test(f);
  const srcs = walk(ROOT).filter((f) => (/\.md$/.test(f) || /^\.github\/ISSUE_TEMPLATE\/[^/]+\.yml$/.test(f) || f === 'tools/knighting-form.yml') && !/^(?:\.git|site|docs|verification|node_modules)\//.test(f)).sort();
  const gen = walk(path.join(ROOT, 'site')).filter((f) => /\.(?:html|txt|xml|ics)$/.test(f)).map((f) => 'site/' + f).sort();
  const files = srcs.concat(gen).filter((f) => !ERR(f));
  const real = Object.fromEntries(files.concat(['policies/knighting.md', 'policies/knighting.en.md', 'INSTITUTIONS.md', 'INSTITUTIONS.en.md', 'README.md', 'founding.en.md', 'ERRATA.md', 'ERRATA.en.md', AUD]).map((f) => [f, read(f)]));
  const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const text = (f, t) => {
    let x = t;
    /* llms-full.txt は頁ごとの塊に分け、王の正誤表の塊を除く。 */
    if (f === 'site/llms-full.txt') x = x.split(/\n(?=Source: )/).filter((b) => !/^Source: \S+\/errata(?:\.en)?\.html\s*$/m.test(b.split('\n')[0])).join('\n');
    if (/\.(?:html|xml)$/.test(f)) x = x.replace(/<(?:script|style)[\s\S]*?<\/(?:script|style)>/gi, ' ').replace(/<br\s*\/?>|<\/(?:p|li|h[1-6]|td|th|tr|div|blockquote|summary|title|entry)>/gi, '\n').replace(/<[^>]+>/g, '');
    x = x.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ent[e.toLowerCase()] || m));
    return x.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1');
  };
  /* 誘う文：公に正した人・誰でもが、名簿に載る・騎士団に加わる・騎士になることができる、と書く文。 */
  const JA_WHO = /誰でも|だれでも|誰もが|公に(?:正|訂正)した(?:人|者)(?:は|なら|であれば|が)/;
  const JA_CAN = /(?:名簿に載る|騎士団[^。\n]{0,24}に加わる|騎士になる|騎士に叙され|叙任を受ける|叙任される)ことができ|騎士になれ|騎士団に加われ|名簿に載れ/;
  const EN_WHO = /\b(?:anyone|anybody|everyone|everybody|any person|whoever|who (?:has|have) publicly corrected)\b/i;
  const EN_CAN = /\b(?:join (?:the )?(?:Ordo Erratorum|Order|order of)|be (?:put|added|listed|entered|included) on the roll|be (?:added|entered) to the roll|become (?:a )?knights?|be knighted|be made (?:a )?knights?|apply for knighthood|receive (?:the )?knighthood)\b/i;
  const sentences = (x) => x.split(/\n+/).flatMap((l) => l.split(/(?<=。)|(?<=[.!?]["”)]?)\s+(?=[A-Z"“(])/)).map((z) => z.trim()).filter(Boolean);
  const invites = (z) => (JA_WHO.test(z) && JA_CAN.test(z) && !z.includes('叙任の規程')) || (EN_WHO.test(z) && EN_CAN.test(z) && !/Rules on Knighting/.test(z));
  const RULE_JA = ['王国基本法第六条は、叙任の条件を、自分の誤りを一つ公に訂正したことの一つとしています。\nこの規程の条件は、第六条の条件に加わります。\nこの規程が条件を足すところは、この規程に従います。\n', '第六条の条件を満たしても、この規程の条件を満たさない人は、叙任しません。\n'];
  const RULE_EN = ["Article 6 of the Basic Law of the Kingdom sets one condition for knighting: to have publicly corrected one of one's own errors.\nThe conditions of these rules apply in addition to the condition of Article 6.\nWhere these rules add a condition, these rules prevail.\n", 'A person who meets the condition of Article 6 but not the conditions of these rules is not knighted.\n'];
  const INST_JA = '叙任には、基本法第六条の条件に、[叙任の規程](policies/knighting.md)の条件が加わります。叙任の規程が条件を足すところは、叙任の規程に従います（叙任の規程「基本法第六条との関係」）。';
  const INST_EN = 'Knighting is subject to the conditions of the [Rules on Knighting](policies/knighting.en.md) in addition to the condition of Article 6 of the Basic Law. Where the Rules on Knighting add a condition, the Rules on Knighting prevail';
  const NOTE_JA = '第六条の叙任には、[叙任の規程](policies/knighting.md)の条件も加わります。叙任の規程が条件を足すところは、叙任の規程に従います（叙任の規程「基本法第六条との関係」）。この注は基本法の条ではなく、条の文は改めていません。';
  const NOTE_EN = 'Knighting under Article 6 is also subject to the conditions of the [Rules on Knighting](policies/knighting.en.md). Where the Rules on Knighting add a condition, the Rules on Knighting prevail';
  const ART6 = '**第六条（叙任）**　騎士の叙任は無償とする。金銭・物品・役務と引き換えにしない。叙任の条件は一つ、自分の誤りを一つ、公に訂正したことである。';
  const ART6_EN = "**Article 6 (Knighting)** Knighting is free of charge. It is not given in exchange for money, goods or services. It has one condition: to have publicly corrected one of one's own errors.";
  const OLD = ['自分の誤りを一つ公に正した人は、無償で騎士の名簿に載ることができます。', '自分の誤りを一つ公に正した人は、正誤表騎士団に加わることができます。', '"Anyone who has publicly corrected one of their own mistakes can be put on the roll of knights, free of charge."', '"Anyone who has publicly corrected one of their own mistakes can join the Ordo Erratorum."'];
  const KINDS71 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const cells = (l) => l.replace(/^\| | \|$/g, '').split(' | ');
  function verdict(x) {
    const bad = [];
    for (const f of files) for (const z of sentences(text(f, x[f] || ''))) if (invites(z)) bad.push(f + '：' + z.slice(0, 60));
    /* 叙任の規程と国の仕組みは、規程の条件が第六条に加わり、条件を足すところは規程に従うと書く。基本法の後ろの注も。 */
    const kj = x['policies/knighting.md'], ke = x['policies/knighting.en.md'];
    const secJ = kj.slice(kj.indexOf('\n## 基本法第六条との関係\n'), kj.indexOf('\n## 願い出ることができる人\n')), secE = ke.slice(ke.indexOf('\n## Relation to Article 6 of the Basic Law\n'), ke.indexOf('\n## Who may apply\n'));
    if (kj.indexOf('\n## 基本法第六条との関係\n') < 0 || !RULE_JA.every((r) => secJ.includes(r))) bad.push('叙任の規程に、第六条との関係がない');
    if (ke.indexOf('\n## Relation to Article 6 of the Basic Law\n') < 0 || !RULE_EN.every((r) => secE.includes(r))) bad.push('英語の叙任の規程に、第六条との関係がない');
    if (!x['INSTITUTIONS.md'].includes(INST_JA)) bad.push('国の仕組みに、第六条との関係がない');
    if (!x['INSTITUTIONS.en.md'].includes(INST_EN)) bad.push('英語の国の仕組みに、第六条との関係がない');
    const rd = x['README.md'], fe = x['founding.en.md'];
    if (!rd.includes(ART6) || !(rd.indexOf(NOTE_JA) > rd.indexOf('**第十条（改正）**') && rd.indexOf(NOTE_JA) < rd.indexOf('\n## 騎士王の十則\n'))) bad.push('基本法の第六条が変わったか、後ろの注がない');
    if (!fe.includes(ART6_EN) || !(fe.indexOf(NOTE_EN) > fe.indexOf('**Article 10 (Amendment)**') && fe.indexOf(NOTE_EN) < fe.indexOf('\n## The Ten Precepts of the Knight-King\n'))) bad.push('英訳の第六条が変わったか、後ろの注がない');
    /* 王の正誤表 33 に、改める前の文を残す。 */
    const e33 = x['ERRATA.md'].split('\n').find((l) => l.startsWith('| 33 | ')) || '', e33en = x['ERRATA.en.md'].split('\n').find((l) => l.startsWith('| 33 | ')) || '';
    if (!OLD.slice(0, 2).every((o) => cells(e33)[3] && cells(e33)[3].includes(o)) || cells(e33)[6] !== '事実') bad.push('王の正誤表 33 に、改める前の文がない');
    if (!OLD.slice(2).every((o) => cells(e33en)[3] && cells(e33en)[3].includes(o)) || cells(e33en)[6] !== 'Fact') bad.push('英語の王の正誤表 33 に、改める前の文がない');
    /* 年表の行。 */
    if (!/^\| 2026-11-13（日本時間） \| 紹介する人のために・建国の物語・遊びで、叙任の条件を基本法第六条の一つだけのように書いた文を、叙任の規程の条件によると改め/m.test(rd)) bad.push('年表の行がない');
    /* 点検の記録の節。 */
    const a = x[AUD], i = a.indexOf(SEC), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map(cells);
    if (rows.length < 10 || !rows.every((y) => y.length === 6 && KINDS71.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [0, -1])[1]);
    if (!KINDS71.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    const decided = sec.split('2026-11-13 に Claude が決めました。').slice(1);
    if (decided.length !== 6 || !decided.every((z) => /ためです。/.test(z.split('\n\n')[0]))) bad.push('記録に、決めた者と理由がない');
    if (!sec.includes('この節も、弁護士の確認は受けていません。')) bad.push('記録に弁護士の文がない');
    return bad;
  }
  const bad = verdict(real);
  ok('どの頁と生成したファイル（' + files.length + '）も、叙任の規程を挙げずに叙任を誘わない（日本語と英語）。叙任の規程・国の仕組み・基本法の後ろの注が、規程の条件は第六条に加わると書き、第六条の文は変わらない。王の正誤表 33・年表・点検の記録がそろう',
    bad.length === 0, bad.join(' / '));
  const mut = (f, a2, b2) => Object.assign({}, real, { [f]: real[f].replace(a2, b2) });
  const PJ = '自分の誤りを一つ公に正した人は、叙任の規程の条件を満たすときにだけ、無償で騎士の名簿に載ることができます。';
  const PE = 'A person who has publicly corrected one of their own mistakes can be put on the roll of knights, free of charge, only if they meet the conditions of the Rules on Knighting.';
  const breaks = [
    ['紹介の頁の前の文に戻す', mut('PRESS.md', PJ, OLD[0])],
    ['英語の紹介の頁の前の文に戻す', mut('PRESS.en.md', PE, OLD[2].slice(1, -1))],
    ['物語の前の文に戻す', mut('STORY.md', '自分の誤りを一つ公に正した人は、[叙任の規程](policies/knighting.md)の条件を満たせば、[正誤表騎士団](KNIGHTS.md)に加わることができます。', '自分の誤りを一つ公に正した人は、[正誤表騎士団](KNIGHTS.md)に加わることができます。')],
    ['英語の物語の前の文に戻す', mut('STORY.en.md', 'A person who has publicly corrected one of their own mistakes can join the [Ordo Erratorum](KNIGHTS.en.md) if they meet the conditions of the [Rules on Knighting](policies/knighting.en.md).', 'Anyone who has publicly corrected one of their own mistakes can join the [Ordo Erratorum](KNIGHTS.en.md).')],
    ['生成した紹介の頁に前の文を戻す', mut('site/press.html', PJ, OLD[0])],
    ['生成した英語の物語の頁に誘う文を置く', mut('site/story.en.html', '<h2', '<p>Anyone can become a knight of Nusquama.</p><h2')],
    ['llms-full.txt に前の文を戻す', mut('site/llms-full.txt', PJ, OLD[0])],
    ['トップの頁に「誰でも騎士になれます」と書く', mut('README.md', '## 騎士になるには\n\n', '## 騎士になるには\n\n誰でも騎士になれます。\n\n')],
    ['生成したトップの頁に「誰でも」を置く', mut('site/index.html', '<h2', '<p>誰でも、名簿に載ることができます。騎士になる条件は一つです。</p><h2')],
    ['英語の遊びの頁に「Anyone may be knighted」を置く', mut('PLAY.en.md', '## Answers to the questions\n', '## Answers to the questions\n\nAnyone may be knighted for free.\n')],
    ['叙任の規程から第六条との関係を外す', mut('policies/knighting.md', RULE_JA[0], '')],
    ['英語の叙任の規程から「prevail」を外す', mut('policies/knighting.en.md', 'Where these rules add a condition, these rules prevail.\n', '')],
    ['叙任の規程から「叙任しません」を外す', mut('policies/knighting.md', RULE_JA[1], '')],
    ['国の仕組みから第六条との関係を外す', mut('INSTITUTIONS.md', INST_JA, '')],
    ['英語の国の仕組みから第六条との関係を外す', mut('INSTITUTIONS.en.md', INST_EN, 'Knighting')],
    ['基本法の後ろの注を外す', mut('README.md', NOTE_JA, '')],
    ['英訳の注を外す', mut('founding.en.md', NOTE_EN, '')],
    ['基本法の第六条を改める', mut('README.md', ART6, ART6.replace('叙任の条件は一つ、', '叙任の条件は、叙任の規程による。その一つは、'))],
    ['英訳の第六条を改める', mut('founding.en.md', ART6_EN, ART6_EN.replace('It has one condition:', 'Its conditions include:'))],
    ['王の正誤表 33 から前の文を外す', mut('ERRATA.md', OLD[1], '')],
    ['英語の王の正誤表 33 の分類を変える', mut('ERRATA.en.md', '| Fact | Insula Facti VIII |', '| Scope | Insula Facti VIII |')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 紹介する人のために・建国の物語・遊びで、', '| 2026-11-13（日本時間） | 紹介の頁などで、')],
    ['記録の判定の数を変える', mut(AUD, '誤り 2 件、根拠不足 0 件、漏れ 5 件', '誤り 2 件、根拠不足 0 件、漏れ 4 件')],
    ['記録から誤りの行を問題なしにする', mut(AUD, '英語は「Anyone」で始まっていた | 誤り | 叙任の規程の', '英語は「Anyone」で始まっていた | 問題なし | 叙任の規程の')],
    ['記録から決めた理由を外す', mut(AUD, '同じ見落としを機械で止めるためです。', '同じ見落としを機械で止める。')],
    ['記録から弁護士の文を外す', mut(AUD, '\n\nこの節も、弁護士の確認は受けていません。\n\n## 2026-11-12 の続き：八度目の見落とし', '\n\n## 2026-11-12 の続き：八度目の見落とし')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  ok('壊して確かめる：紹介の頁・物語の前の文（日本語と英語）・生成した頁・llms-full.txt・「誰でも」・「Anyone」・規程と国の仕組みの文（日本語と英語）・基本法の後ろの注（日本語と英語）・第六条を改める（日本語と英語）・王の正誤表 33・年表・判定の数・誤りの行・理由・弁護士の文のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n72. 型で「当たらない」に分けた称号の条の読み直しと、外国の称号を縛る国に足した国（2026-11-13）');
{
  /* 2026-11-13 に Claude が決めた。型の決めで「当たらない」に分けていた称号・栄典の条を一つずつ読み直し、ギリシャ・イエメンと、
   * 憲法の第149条が取り込む貴族の廃止の法律を取り寄せて読んだオーストリアを、外国の称号を縛る国に足す（2026-11-22 から）。
   * 型の決めだけで分けた称号・栄典の条がないことは verification/world/check.js が、表と決めがそろうことは 65 が確かめる。
   * ここでは、取り寄せた法律の出典、記録の節（決めた者と理由、六つの欄の表と件数、記録の数）、規程の足した文、利用規約の予告、
   * 王の正誤表 34、年表の行が、日本語と英語でそろうことを確かめる。確かめる関数に壊した入力を渡し、落ちることも確かめる。 */
  const W72 = require('./world/check.js');
  const Wt = require('../tools/world.js');
  const WS = W72.state();
  const REC = 'docs/world-law-2026-11-12.md', SEC = '\n## 2026-11-12 の続き：八度目の見落とし\n';
  const SRC = 'AUT-adelaufhg';
  const files = [REC, 'policies/knighting.md', 'policies/knighting.en.md', 'policies/terms.md', 'policies/terms.en.md', 'ERRATA.md', 'ERRATA.en.md', 'README.md', 'verification/world/README.md'];
  const KINDS72 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const REREAD = '2026-11-13 に一つずつ読み直しました。';
  const cells = (l) => l.replace(/^\| | \|$/g, '').split(' | ');
  const OLD_JA = '2026-11-22 から、次の表の 15 か国の国籍を持つ人は、日本に住んでいても、ほかの国籍と重ねて持っていても、願い出ることができません。';
  const OLD_FORM = '次の国の国籍を持っていません：アイルランド、アメリカ合衆国、インド、オランダ、コロンビア、ドミニカ共和国、ネパール、ハンガリー、バングラデシュ、パキスタン、フィリピン、ベネズエラ、ベルギー、ホンジュラス、メキシコ。';
  const OLD_EN = '"From 2026-11-22, a person who holds the nationality of any of the 15 countries in the table below may not apply, even if they live in Japan, and even if they also hold another nationality."';
  function verdict(x, S) {
    const bad = [];
    const need = (f, list) => list.forEach((s) => { if (!x[f].includes(s)) bad.push(f + '：' + s.slice(0, 40)); });
    /* 取り寄せた法律：公式の所在から取れ、効力のある条を記し、第1条と第2条を一つずつ読んで当たりうるとした。 */
    const conf = S.sources.codes.find((c) => c.id === SRC) || {};
    const rec = (S.data['AUT.json'] || { sources: {} }).sources[SRC] || {};
    const provs = ((S.data['AUT.json'] || {}).provisions || []).filter((p) => p.source === SRC);
    if (!conf.official || !conf.drop || !conf.stop || conf.alt || rec.error || rec.via !== 'direct' || !/^https:\/\/ogd\.ris\.bka\.gv\.at\//.test((rec.final || [])[0] || '')) bad.push('貴族の廃止の法律の出典が、公式の所在から取れていない');
    const dec = (id) => (S.decisions.provisions || {})[id] || {};
    if (!['§ 1', '§ 2'].every((a) => provs.some((p) => p.article === a && dec(p.id).sha256 === p.sha256 && dec(p.id).class === 'could apply'))) bad.push('貴族の廃止の法律の第1条と第2条を、読んで当たりうるとしていない');
    /* 記録の節：見出しの並び、決めた者と理由、表の形と件数、弁護士の文。 */
    const r = x[REC], i = r.indexOf(SEC), j = i < 0 ? -1 : r.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : r.slice(i, j < 0 ? undefined : j);
    if (i < 0 || !r.startsWith('\n## 残る限り\n', j)) bad.push('記録の節がないか、「残る限り」の前にない');
    const decided = sec.split('2026-11-13 に Claude が決めました。').slice(1);
    if (decided.length < 5 || !decided.every((z) => /ためです。/.test(z.split('\n')[0]))) bad.push('記録に、決めた者と理由がない');
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map(cells);
    if (rows.length < 8 || !rows.every((y) => y.length === 6 && KINDS72.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [0, -1])[1]);
    if (!KINDS72.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    if (!sec.includes('この節も、弁護士の確認は受けていません。')) bad.push('記録に弁護士の文がない');
    /* 記録の数：型ごとの件数は、決めを外して型を当て直して数えたとおり（決めごと 5）。 */
    /* 2026-11-15 に個人データの主題を外した条は、その日（2026-11-13）の主題に戻して型を当てる（verification/world/removed-2026-11-15.json）。 */
    const THEN72 = JSON.parse(read('verification/world/removed-2026-11-15.json')).topics;
    const data72 = JSON.parse(JSON.stringify(S.data));
    for (const d of Object.values(data72)) for (const p of d.provisions) if (THEN72[p.id]) p.topics = THEN72[p.id];
    const byRule = Wt.classifyAll(data72, Object.assign({}, S.decisions, { provisions: {} })).out;
    const re = Object.values(S.data).flatMap((d) => d.provisions).filter((p) => p.topics.includes('honours') && dec(p.id).sha256 === p.sha256 && (dec(p.id).reason || '').includes(REREAD));
    const of = (rule) => re.filter((p) => (byRule[p.id] || {}).by === rule).length;
    const main = ['C-honours-state', 'C-honours-uniform', 'C-honours-nobility', 'K-heading-nl', 'K-lperc'];
    const rest = re.length - main.reduce((a, k) => a + of(k), 0);
    const could = provs.filter((p) => dec(p.id).class === 'could apply').length;
    const table = (x['policies/knighting.md'].match(/次の表の (\d+) か国/) || [])[1];
    need(REC, ['型の決めだけで分けていた称号・栄典の条は ' + re.length + ' 件でした。型ごとには、国の機関が栄典を授ける権限の型が ' + of(main[0]) + ' 件、制服や一様の語の型が ' + of(main[1]) + ' 件、貴族の制度を設けない型が ' + of(main[2]) + ' 件、オランダの刑法典の題の型が ' + of(main[3]) + ' 件、メキシコの賞の法律の型が ' + of(main[4]) + ' 件、その他の型が ' + rest + ' 件です。',
      'オーストリアの貴族の廃止の法律から記した条は ' + provs.length + ' 件で、そのうち ' + could + ' 件が「当たりうる」です。', '外国の称号を縛る国は、15 か国から ' + table + ' か国になりました。',
      '| verification/world/decisions.json の称号・栄典の条 | 各国の憲法と法令の称号・栄典の条（' + re.length + ' 件） |']);
    /* 規程の足した文、利用規約の予告（日本語と英語）、調べの README。 */
    need('policies/knighting.md', ['表のうちイエメン・オーストリア・ギリシャは、2026-11-13 に Claude が足しました。', '足した国の国籍を持つ人も、2026-11-22 から願い出ることができません。受付は 2026-11-12 から止めているので、さかのぼって断られる人はいません。']);
    need('policies/knighting.en.md', ['Austria, Greece and Yemen were added to the table by Claude on 2026-11-13', 'Applications have been paused since 2026-11-12, so no one is refused retroactively.']);
    need('policies/terms.md', ['2026-11-22 から、叙任の規程「外国の称号を縛る国」の表に、イエメン・オーストリア・ギリシャを足しました。この三つの国の国籍を持つ人も、日本に住んでいても、ほかの国籍と重ねて持っていても、叙任を願い出ることができません（2026-11-13 に示しました）。']);
    need('policies/terms.en.md', ['From 2026-11-22, Yemen, Austria and Greece were added to the table in the Rules on Knighting, "Countries that restrict foreign titles".']);
    need('verification/world/README.md', ['称号・栄典の主題の条は、2026-11-13 から、型の決めだけで分けません。']);
    /* 王の正誤表 34：改める前の文、分類、地名。年表の行。 */
    const e34 = cells(x['ERRATA.md'].split('\n').find((l) => l.startsWith('| 34 | ')) || ''), e34en = cells(x['ERRATA.en.md'].split('\n').find((l) => l.startsWith('| 34 | ')) || '');
    if (!(e34[1] === '2026-11-13' && (e34[3] || '').includes(OLD_JA) && (e34[3] || '').includes(OLD_FORM) && e34[6] === '範囲' && (e34[4] || '').includes('2026-11-13 に Claude が決めました。'))) bad.push('王の正誤表 34 に、改める前の文か分類がない');
    if (!(e34en[1] === '2026-11-13' && (e34en[3] || '').includes(OLD_EN) && e34en[6] === 'Scope' && (e34en[4] || '').includes('Claude decided this on 2026-11-13'))) bad.push('英語の王の正誤表 34');
    if (!/^\| 2026-11-13（日本時間） \| 叙任の規程「外国の称号を縛る国」の表に、オーストリア・ギリシャ・イエメンを足す（2026-11-22 から）。[^|]+\| Austria, Greece and Yemen are added to the table/m.test(x['README.md'])) bad.push('年表の行がない');
    return bad;
  }
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const bad = verdict(real, WS);
  ok('型で「当たらない」に分けた称号の条の読み直し：取り寄せた法律の出典と決め、記録の節（決めた者と理由・表・件数・型ごとの数）、規程と利用規約の予告、王の正誤表 34、年表が、日本語と英語でそろう', bad.length === 0, bad.join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const S2 = (f) => { const T = JSON.parse(JSON.stringify(WS)); f(T); return T; };
  const breaks = [
    ['貴族の廃止の法律の取り寄せを失敗にする', real, S2((T) => { T.data['AUT.json'].sources[SRC].error = 'x'; })],
    ['貴族の廃止の法律に別の所在を足す（取り寄せ直した出典の数が動く）', real, S2((T) => { T.sources.codes.find((c) => c.id === SRC).alt = ['https://example.org/']; })],
    ['第2条の決めを当たらないにする', real, S2((T) => { T.decisions.provisions['AUT-adelaufhg § 2'].class = 'does not apply'; })],
    ['記録の節の見出しを変える', mut(REC, SEC, '\n## 2026-11-12 の続き：八度目\n'), WS],
    ['記録から決めた理由を外す', mut(REC, '型の決めは文の型を見るだけで、条が誰を縛るかや、他の法律を取り込むかまでは見ないためです。', '型の決めは文の型を見るだけです。'), WS],
    ['記録の判定の数を変える', mut(REC, '漏れ 4 件、表現 1 件', '漏れ 3 件、表現 1 件'), WS],
    ['記録の表の判定を五つのほかにする', mut(REC, '「型で分けた条は、一つずつは読んでいません」とだけ書いていた | 表現 |', '「型で分けた条は、一つずつは読んでいません」とだけ書いていた | 軽微 |'), WS],
    ['記録の型ごとの数を変える', mut(REC, '制服や一様の語の型が 97 件', '制服や一様の語の型が 96 件'), WS],
    ['記録の国の数を変える', mut(REC, '15 か国から 18 か国', '15 か国から 17 か国'), WS],
    ['記録から弁護士の文を外す', mut(REC, '\nこの節も、弁護士の確認は受けていません。\n\n## 残る限り', '\n## 残る限り'), WS],
    ['規程から足した国の文を外す', mut('policies/knighting.md', '表のうちイエメン・オーストリア・ギリシャは、2026-11-13 に Claude が足しました。', ''), WS],
    ['英語の規程から足した国の文を外す', mut('policies/knighting.en.md', 'Austria, Greece and Yemen were added to the table by Claude on 2026-11-13', 'Countries were added'), WS],
    ['利用規約の予告を外す', mut('policies/terms.md', '2026-11-22 から、叙任の規程「外国の称号を縛る国」の表に、イエメン・オーストリア・ギリシャを足しました。', ''), WS],
    ['英語の利用規約の予告を外す', mut('policies/terms.en.md', 'From 2026-11-22, Yemen, Austria and Greece were added', 'Yemen, Austria and Greece were added'), WS],
    ['王の正誤表 34 から改める前の文を外す', mut('ERRATA.md', OLD_FORM, ''), WS],
    ['英語の王の正誤表 34 の分類を変える', mut('ERRATA.en.md', '| Scope | Insula Finis XIV |', '| Fact | Insula Finis XIV |'), WS],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 叙任の規程「外国の称号を縛る国」の表に、', '| 2026-11-13（日本時間） | 規程の表に、'), WS],
    ['調べの README から決めを外す', mut('verification/world/README.md', '称号・栄典の主題の条は、2026-11-13 から、型の決めだけで分けません。', ''), WS],
  ];
  const caught = breaks.filter(([, x, S]) => verdict(x, S).length > 0).map(([k]) => k);
  ok('壊して確かめる：取り寄せの失敗・別の所在・決め・記録の見出し・理由・判定の数と形・型ごとの数・国の数・弁護士の文・規程と利用規約（日本語と英語）・王の正誤表 34・年表・README のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}


console.log('\n73. GitHub Actions の規約：追加製品の規約を取り寄せて見張り、どのワークフローも点検の記録の表に行を持つ（2026-11-13）');
{
  /* GitHub の利用規約は I 節で追加製品の規約を取り込み、その Actions の節は、GitHub の実行環境での使い方を、リポジトリの
   * ソフトウェアのプロジェクトの制作・検査・配備・公開に限る。規約は見張り（statutes.json）と取り寄せ（tools/sources.js）の
   * 両方に置き、引いた文と全文の SHA-256 を記す。`.github/workflows/` のどのファイルも、点検の記録の八度目の節の表に行を持つ。
   * 免責事項は、Actions が止まれば自動の手順を運営者が手で行い、すぐには行われないと書く（日本語と英語）。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', SEC = '\n## 2026-11-12 の続き：八度目の見落とし\n';
  const FILE_T = 'Policies/github-terms/github-terms-of-service.md', FILE_A = 'Policies/github-terms/github-terms-for-additional-products-and-features.md';
  const SHA = { 'github-terms': '8931fad4aa5408fea26dd1b42e21b0c76c4b378a3f163570a8850740b5570336', 'github-additional-terms': '93b173250d5ab431ce90b677c39db86c72bc11dd788bc420619494a739628325' };
  const NEED = { 'github-terms': ['GitHub の利用規約 I 節'], 'github-additional-terms': ['GitHub の追加製品の規約 Actions（前置き）', 'GitHub の追加製品の規約 Actions（負荷）', 'GitHub の追加製品の規約 Actions（目的）', 'GitHub の追加製品の規約 Actions（誤用）'] };
  const SAY = {
    'policies/disclaimer.md': ['GitHub の規約は、GitHub が GitHub Actions の利用を制限することを認めています。', '運営者が手で行い、すぐには行われません。', '記載を判断の前に外すことは、初めから運営者が手で行っており、GitHub Actions には頼りません。'],
    'policies/disclaimer.en.md': ["GitHub's terms let GitHub restrict the use of GitHub Actions, and Actions can stop.", 'The operator does them by hand, and not at once.', "Taking an entry down before a decision has always been done by the operator's hand, and does not depend on GitHub Actions."],
  };
  const WF = fs.readdirSync(path.join(ROOT, '.github', 'workflows')).filter((f) => /\.ya?ml$/.test(f)).sort();
  const files = ['verification/statutes.json', 'verification/sources.json', 'verification/sources-raw.json', 'tools/sources.js', AUD].concat(Object.keys(SAY));
  const real = Object.assign(Object.fromEntries(files.map((f) => [f, read(f)])), { wf: WF });
  const KINDS72 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const cells = (l) => l.replace(/^\| | \|$/g, '').split(' | ');
  function verdict(x) {
    const bad = [];
    let ST, P, R;
    try { ST = JSON.parse(x['verification/statutes.json']); P = JSON.parse(x['verification/sources.json']).sources; R = JSON.parse(x['verification/sources-raw.json']).sources; } catch (e) { return ['JSON が読めない']; }
    const pol = (ST.policies || []).find((p) => p.path === FILE_A);
    const tos = (ST.policies || []).find((p) => p.path === FILE_T);
    if (!pol || pol.repo !== 'github/site-policy' || !/^[0-9a-f]{40}$/.test(pol.commit || '')) bad.push('追加製品の規約を見張っていない');
    for (const [k, f] of [['github-terms', FILE_T], ['github-additional-terms', FILE_A]]) {
      if (!x['tools/sources.js'].includes("{ key: '" + k + "', url: 'https://raw.githubusercontent.com/github/site-policy/' + JSON.parse(fs.readFileSync(path.join(ROOT, 'verification', 'statutes.json'), 'utf8')).policies.find((p) => p.path === '" + f + "').commit + '/" + f + "'")) bad.push(k + ' を見張りの記したコミットで取り寄せない');
      const c = f === FILE_A ? pol : tos, r = R[k] || {};
      if (!c || r.url !== 'https://raw.githubusercontent.com/github/site-policy/' + c.commit + '/' + f || r.status !== 200 || r.whole !== false || r.sha256_full !== SHA[k] || r.windows) bad.push(k + ' が、引いた箇所と全文の SHA-256 だけで記されていない');
      for (const n of NEED[k]) {
        const v = P[n];
        if (!v || v.from !== k || v.sha256_full !== SHA[k] || v.quoted_in !== AUD || !(r.spans || []).includes(v.quote)) bad.push('引いた文がない：' + n);
      }
    }
    const a = x[AUD], i = a.indexOf(SEC), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map(cells);
    if (!rows.length || !rows.every((y) => y.length === 6 && KINDS72.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [0, -1])[1]);
    if (!KINDS72.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    const named = rows.map((y) => (/^`\.github\/workflows\/([^`]+)`/.exec(y[0]) || [])[1]).filter(Boolean);
    for (const f of x.wf) if (!named.includes(f)) bad.push('記録の表に行のないワークフロー：' + f);
    for (const f of named) if (!x.wf.includes(f)) bad.push('ないワークフローの行：' + f);
    for (const n of Object.values(NEED).flat()) if (!sec.includes('<!-- 原文 ' + n + ' -->\n> ' + (P[n] || {}).quote + '\n')) bad.push('記録に引いていない：' + n);
    const decided = sec.split('2026-11-13 に Claude が決めました。').slice(1);
    if (decided.length < 4 || !decided.every((z) => /ためです。/.test(z.split('\n\n')[0]))) bad.push('記録に、決めた者と理由がない');
    if (!/取り寄せの実行は \d{8,} で、結果は枝 `sources\/\d{8}-\d{4}` にあります。/.test(sec)) bad.push('記録に取り寄せの実行がない');
    if (!sec.includes('この節も、弁護士の確認は受けていません。')) bad.push('記録に弁護士の文がない');
    for (const [f, xs] of Object.entries(SAY)) for (const s of xs) if (!x[f].includes(s)) bad.push(f + '：' + s.slice(0, 30));
    return bad;
  }
  const bad = verdict(real);
  ok('GitHub の追加製品の規約を見張りと取り寄せに置き、Actions の節の引いた文と全文の SHA-256 を記し、' + WF.length + ' のワークフローがどれも点検の記録の表に行を持ち、免責事項が Actions の止まるときを書く（日本語と英語）',
    bad.length === 0, bad.join(' / '));
  const mut = (f, a2, b2) => Object.assign({}, real, { [f]: real[f].replace(a2, b2) });
  const raw0 = JSON.parse(real['verification/sources-raw.json']);
  const withRaw = (fn) => { const t = JSON.parse(JSON.stringify(raw0)); fn(t.sources); return Object.assign({}, real, { 'verification/sources-raw.json': JSON.stringify(t) }); };
  const breaks = [
    ['見張りから規約を外す', mut('verification/statutes.json', '"path": "' + FILE_A + '"', '"path": "Policies/x.md"')],
    ['取り寄せを別のコミットにする', mut('tools/sources.js', "{ key: 'github-additional-terms', url: 'https://raw.githubusercontent.com/github/site-policy/' + JSON", "{ key: 'github-additional-terms', url: 'https://raw.githubusercontent.com/github/site-policy/main/' + JSON")],
    ['全文の SHA-256 を変える', withRaw((s) => { s['github-additional-terms'].sha256_full = '0'.repeat(64); })],
    ['引いた箇所を外す', withRaw((s) => { s['github-additional-terms'].spans = s['github-additional-terms'].spans.slice(1); })],
    ['全文の窓を記す', withRaw((s) => { s['github-terms'].windows = ['the whole text']; })],
    ['引用を一字変える', mut('verification/sources.json', 'or publication of the software project', 'or promotion of the software project')],
    ['新しいワークフローに行がない', Object.assign({}, real, { wf: WF.concat(['newsletter.yml']) })],
    ['消したワークフローの行が残る', Object.assign({}, real, { wf: WF.filter((f) => f !== 'labels.yml') })],
    ['表から行を外す', mut(AUD, /\n\| `\.github\/workflows\/review\.yml`[^\n]*/, '')],
    ['判定の数を変える', mut(AUD, '漏れ 3 件、表現 0 件、問題なし 16 件で、合わせて 19 件です。', '漏れ 2 件、表現 0 件、問題なし 16 件で、合わせて 19 件です。')],
    ['記録の引用を外す', mut(AUD, '<!-- 原文 GitHub の追加製品の規約 Actions（目的） -->', '<!-- 原文 なし -->')],
    ['決めた理由を外す', mut(AUD, '新しいワークフローを、規約に照らさずに足せないようにするためです。', '新しいワークフローを、規約に照らさずに足せないようにする。')],
    ['記録から弁護士の文を外す', mut(AUD, '\n\nこの節も、弁護士の確認は受けていません。\n\n## 2026-11-12 の続き：十一度目の見落とし', '\n\n## 2026-11-12 の続き：十一度目の見落とし')],
    ['免責事項から手の手順を外す', mut('policies/disclaimer.md', '運営者が手で行い、すぐには行われません。', '')],
    ['英語の免責事項から条件を外す', mut('policies/disclaimer.en.md', "GitHub's terms let GitHub restrict the use of GitHub Actions, and Actions can stop.", '')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  ok('壊して確かめる：見張り・取り寄せのコミット・全文の SHA-256・引いた箇所・窓・引用・新しいワークフロー・消したワークフロー・表の行・判定の数・記録の引用・決めた理由・弁護士の文・免責事項（日本語と英語）のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）',
    caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}
console.log('\n74. 官報の発行に関する法律は「官報」の名を縛らない。Internet Archive の写しは、規約を読んだうえで読む（2026-11-13）');
{
  /* 十一度目の見落とし。官報の発行に関する法律（505AC0000000085）の第1条・第2条・第16条・第18条から第21条を見張りの表に置き、
   * 記録の十一度目の節がその条文を、見張りが記した文のまま引く。罰則の条（第18条から第21条）は、どれも第14条第3項から第5項か
   * 第16条に反したときだけに掛かる。ヌスクァマの官報の号は、どれも創作と断る。Internet Archive の利用規約は、2024-01-01 の写しを
   * 時刻で固めて取り寄せ、引いた文と全文の SHA-256 を記す。記録は表・判定の数・決めた者と理由・取り寄せの実行・残る危険・弁護士の文を持つ。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', SEC = '\n## 2026-11-12 の続き：十一度目の見落とし\n';
  const LAW = '官報の発行に関する法律', ID = '505AC0000000085', ARTS = ['1', '2', '16', '18', '19', '20', '21'];
  const IA_URL = 'https://web.archive.org/web/20240101002842id_/https://archive.org/about/terms.php';
  const IA_SHA = '023b593349c64ce95ed23f3a3c932dd27abf0b5faece4c272797cec273bb244c';
  const IA_KEYS = ['範囲', '目的', '負荷', '個人データ'].map((k) => 'Internet Archive の利用規約（' + k + '）');
  const KINDS74 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const DISCLAIM = 'これは創作であり、遊びです。ヌスクァマは国家ではなく、いかなる実在の国家・王室・騎士団・叙勲・称号とも関係がありません。';
  const gz = fs.readdirSync(path.join(ROOT, 'site', 'gazette')).filter((f) => /^\d+\.html$/.test(f)).sort();
  const files = ['verification/statutes.json', 'verification/statutes-texts.json', 'verification/sources.json', 'verification/sources-raw.json', 'tools/sources.js', AUD];
  const real = Object.assign(Object.fromEntries(files.map((f) => [f, read(f)])), { gz: Object.fromEntries(gz.map((f) => [f, read('site/gazette/' + f)])) });
  const cells = (l) => l.replace(/^\| | \|$/g, '').split(' | ');
  function verdict(x) {
    const bad = [];
    let ST, TX, P, R;
    try { ST = JSON.parse(x['verification/statutes.json']); TX = JSON.parse(x['verification/statutes-texts.json']); P = JSON.parse(x['verification/sources.json']).sources; R = JSON.parse(x['verification/sources-raw.json']).sources; } catch (e) { return ['JSON が読めない']; }
    /* 見張りの表の七つの条。 */
    for (const n of ARTS) {
      const e = ST.statutes.find((y) => y.name === LAW && y.article === n);
      if (!e || e.law_id !== ID || e.title !== LAW || e.label !== '第' + n + '条' || !/^[0-9a-f]{64}$/.test(e.sha256 || '') || !TX[LAW + ' 第' + n + '条']) bad.push('見張りの表にない：第' + n + '条');
    }
    /* 罰則の条は、第14条第3項から第5項か第16条に反したときだけ。 */
    const pen = ['18', '19', '21'].map((n) => TX[LAW + ' 第' + n + '条'] || '').join(' ');
    const refs = [...pen.matchAll(/第(十四|十六)条(?:第(三|四|五)項)?の規定に違反/g)].map((m) => m[0]);
    if (refs.length !== 4 || /官報の文字|名称を用い|称してはならない/.test(Object.entries(TX).filter(([k]) => k.startsWith(LAW)).map(([, v]) => v).join(' '))) bad.push('罰則の条の読み');
    /* 記録の節。 */
    const a = x[AUD], i = a.indexOf(SEC), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    if (!sec) return bad.concat(['記録に十一度目の節がない']);
    for (const n of ARTS) if (!sec.includes('<!-- 条文 ' + LAW + ' 第' + n + '条 -->\n> ' + TX[LAW + ' 第' + n + '条'] + '\n')) bad.push('記録の条文が取り寄せた文と違う：第' + n + '条');
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map(cells);
    if (rows.length < 8 || !rows.every((y) => y.length === 6 && KINDS74.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [0, -1])[1]);
    if (!KINDS74.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    const names = [...new Set(ST.statutes.map((e) => e.name))].sort((p, q) => q.length - p.length);
    const have = new Set(ST.statutes.map((e) => e.name + ' ' + e.article.replace('_', 'の')));
    for (const r of rows) {
      if (r[1].startsWith('なし')) continue;
      for (const piece of r[1].split('、')) {
        const law = names.find((nm) => piece.startsWith(nm));
        if (law) { for (const m of piece.slice(law.length).matchAll(/第(\d+)条(?:の(\d+))?/g)) if (!have.has(law + ' ' + m[1] + (m[2] ? 'の' + m[2] : ''))) bad.push('見張りの表にない条：' + piece); }
        else if (!P[piece]) bad.push('一次資料の表にない：' + piece);
      }
    }
    const kanpo = rows.filter((r) => r[1].includes(LAW) || r[1].includes('官報の発行に関する内閣府令'));
    if (kanpo.length < 4 || !kanpo.every((r) => r[4] === '問題なし')) bad.push('官報の名の判定');
    const decided = sec.split('2026-11-13 に Claude が決めました。').slice(1);
    if (decided.length < 3 || !decided.every((z) => /ためです。/.test(z.split('\n\n')[0]))) bad.push('記録に、決めた者と理由がない');
    if (!sec.includes('ヌスクァマの官報の名は変えません（日本語と英語）。')) bad.push('名を変えないという決め');
    if (!/取り寄せの実行は \d{8,} で、結果は枝 `sources\/\d{8}-\d{4}` にあります。/.test(sec)) bad.push('記録に取り寄せの実行がない');
    if (!sec.includes('### 残る危険') || !sec.includes('いまの Internet Archive の利用規約は読めていません。')) bad.push('残る危険');
    if (!sec.includes('この節も、弁護士の確認は受けていません。')) bad.push('記録に弁護士の文がない');
    /* Internet Archive の利用規約：時刻で固めた写し、引いた文と全文の SHA-256。 */
    if (!x['tools/sources.js'].includes("{ key: 'ia-terms-archived', url: '" + IA_URL + "'")) bad.push('規約を、時刻で固めた写しから取り寄せない');
    const r = R['ia-terms-archived'] || {};
    if (r.url !== IA_URL || r.status !== 200 || r.whole !== false || r.sha256_full !== IA_SHA || r.windows) bad.push('規約が、引いた箇所と全文の SHA-256 だけで記されていない');
    for (const k of IA_KEYS) {
      const v = P[k];
      if (!v || v.from !== 'ia-terms-archived' || v.sha256_full !== IA_SHA || v.quoted_in !== AUD || !(r.spans || []).includes(v.quote)) bad.push('引いた文がない：' + k);
      else if (!sec.includes('<!-- 原文 ' + k + ' -->\n> ' + v.quote + '\n')) bad.push('記録に引いていない：' + k);
    }
    /* 取り寄せられなかった文：いまの規約を挙げる。 */
    const nf = (a.split('\n## 取り寄せられなかった文\n')[1] || '').split('\n## ')[0];
    if (!/^- Internet Archive のいまの利用規約。/m.test(nf)) bad.push('取り寄せられなかった文に、いまの規約がない');
    /* 官報の号は、どれも創作と断る。 */
    for (const [f, h] of Object.entries(x.gz)) if (!h.includes(DISCLAIM)) bad.push('創作と断っていない号：' + f);
    if (Object.keys(x.gz).length < 50) bad.push('官報の号が少ない');
    return bad;
  }
  const bad = verdict(real);
  ok('官報の発行に関する法律の七つの条を見張り、記録がその条文を引き、どの条も「官報」の名を縛らないと読み、官報の ' + gz.length + ' の号がどれも創作と断り、Internet Archive の利用規約を時刻で固めた写しから引いた文と全文の SHA-256 で記す',
    bad.length === 0, bad.join(' / '));
  const mut = (f, a2, b2) => Object.assign({}, real, { [f]: real[f].replace(a2, b2) });
  const raw0 = JSON.parse(real['verification/sources-raw.json']);
  const withRaw = (fn) => { const t = JSON.parse(JSON.stringify(raw0)); fn(t.sources); return Object.assign({}, real, { 'verification/sources-raw.json': JSON.stringify(t) }); };
  const first = Object.keys(real.gz)[0];
  const breaks = [
    ['見張りから条を外す', (() => { const t = JSON.parse(real['verification/statutes.json']); t.statutes = t.statutes.filter((e) => !(e.name === LAW && e.article === '16')); return Object.assign({}, real, { 'verification/statutes.json': JSON.stringify(t) }); })()],
    ['条文を一字変える', mut('verification/statutes-texts.json', '官報の発行は、この法律の定めるところにより、内閣総理大臣が行う。', '官報の発行は、内閣総理大臣が行う。')],
    ['罰則の条に名の使用を足す', mut('verification/statutes-texts.json', '第二十一条 第十四条第三項の規定に違反した者は', '第二十一条 官報の文字を用いた者又は第十四条第三項の規定に違反した者は')],
    ['記録の条文を一字変える', mut(AUD, '> 第二条 官報の発行は、この法律の定めるところにより、内閣総理大臣が行う。\n', '> 第二条 官報の発行は、内閣総理大臣が行う。\n')],
    ['官報の行の判定を変える', mut(AUD, /\| 問題なし \| 名を変えていない（日本語と英語） \|/, '| 根拠不足 | 名を変えていない（日本語と英語） |')],
    ['判定の数を変える', mut(AUD, '判定は、誤り 1 件、根拠不足 2 件、漏れ 2 件、表現 1 件、問題なし 6 件で、合わせて 12 件です。', '判定は、誤り 1 件、根拠不足 2 件、漏れ 2 件、表現 1 件、問題なし 5 件で、合わせて 12 件です。')],
    ['見張りにない条を挙げる', mut(AUD, '| 官報の発行に関する法律第16条 |', '| 官報の発行に関する法律第17条 |')],
    ['決めた理由を外す', mut(AUD, '名の使用に掛かる罰則もないためです。', '名の使用に掛かる罰則もありません。')],
    ['取り寄せの実行を外す', mut(AUD, '取り寄せの実行は 43332854142 で、', '取り寄せの実行は、')],
    ['記録から弁護士の文を外す', mut(AUD, '\n\nこの節も、弁護士の確認は受けていません。\n\n## 2026-11-13：公開の頁の書き方', '\n\n## 2026-11-13：公開の頁の書き方')],
    ['規約を時刻なしの写しから取り寄せる', mut('tools/sources.js', "url: '" + IA_URL + "'", "url: 'https://web.archive.org/web/2024id_/https://archive.org/about/terms.php'")],
    ['規約の全文の SHA-256 を変える', withRaw((s) => { s['ia-terms-archived'].sha256_full = '0'.repeat(64); })],
    ['規約の引いた箇所を外す', withRaw((s) => { s['ia-terms-archived'].spans = s['ia-terms-archived'].spans.slice(1); })],
    ['規約の全文の窓を記す', withRaw((s) => { s['ia-terms-archived'].windows = ['the whole text']; })],
    ['規約の引用を一字変える', mut('verification/sources.json', 'for scholarship and research purposes only.', 'for scholarship and research purposes.')],
    ['記録の規約の引用を外す', mut(AUD, '<!-- 原文 Internet Archive の利用規約（個人データ） -->', '<!-- 原文 なし -->')],
    ['いまの規約を取り寄せられなかった文から外す', mut(AUD, /\n- Internet Archive のいまの利用規約。[^\n]*/, '')],
    ['号から創作の断りを外す', Object.assign({}, real, { gz: Object.assign({}, real.gz, { [first]: real.gz[first].replace(DISCLAIM, '') }) })],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  ok('壊して確かめる：見張りの条・条文・罰則の条・記録の条文・官報の行の判定・判定の数・見張りにない条・決めた理由・取り寄せの実行・弁護士の文・規約の写しの時刻・全文の SHA-256・引いた箇所・窓・引用・記録の引用・取り寄せられなかった文・号の断りのどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）',
    caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}
console.log('\n75. Vercel の Fair Use Guidelines は商用の節を失い、適法性の説明は利用規約第 4 条だけに拠る。外国の政府と機関の英訳は、拠った箇所だけを記す（2026-11-13）');
{
  /* Vercel は、最終更新の日を変えずに Fair Use Guidelines から「Commercial usage」の節を外した。引く文を頁の冒頭の文と節の一覧に替え、
   * 全文の SHA-256 を取り寄せ直した値にする。適法性の説明（日本語と英語）は、消えた節を引かず、利用規約第 4 条だけに拠る。
   * 著作権法第13条第4号の翻訳物は日本の機関が作るものに限られるので、外国の政府と機関の英訳は、各国の法令の調べで文を記さない。
   * 英訳と書く出典（official に「英訳」、instrument に「English translation」）は、どれも spans_only にある。記録・年表もそろう。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', SHA = '72c94595a48be0ba40257c55fcee8fc60ca983022327cdd00ced5dcfda034565';
  const KEYS = ['Vercel Fair Use Guidelines', 'Vercel Fair Use Guidelines（節の一覧）'];
  /* 2026-11-15 に、データ保護の主題の七つの出典は、調べから外した（ほかの企画のための取り寄せで、ヌスクァマは拠らない）。
   * 残る英訳は LVA-crim だけである。外した七つは、調べのどこにも残らないことを確かめる。利用者が 2026-11-15 に決めた。 */
  const LATER_SRC = ['LVA-crim'];
  const MOVED_SRC = ['CHE-fadp', 'CHN-pipl', 'LVA-pd', 'QAT-pdpl', 'SAU-pdpl', 'THA-pdpa', 'TUR-kvkk'];
  const JA = '- **2026-11-13 に改めたこと**：Vercel の Fair Use Guidelines は、2026-11-12 まで、Hobby プランを非商用の個人的な利用に限る節を持っていました。2026-11-13 に取り寄せた頁には、その節がありません。';
  const EN = '- **Revised on 2026-11-13**: until 2026-11-12, Vercel\'s Fair Use Guidelines had a section limiting the Hobby plan to non-commercial personal use. The page fetched on 2026-11-13 has no such section.';
  const W = require('./world/check.js').state();
  const files = ['verification/sources.json', 'verification/sources-raw.json', 'verification/world/sources.json', 'policies/legality.md', 'policies/legality.en.md', 'README.md', AUD];
  const real = Object.assign(Object.fromEntries(files.map((f) => [f, read(f)])), { world: W.data });
  function verdict(x) {
    const bad = [];
    let P, R, WS;
    try { P = JSON.parse(x['verification/sources.json']).sources; R = JSON.parse(x['verification/sources-raw.json']).sources; WS = JSON.parse(x['verification/world/sources.json']); } catch (e) { return ['JSON が読めない']; }
    /* 引く文と取り寄せ直した頁。 */
    const r = R.vercel || {};
    if (r.sha256_full !== SHA || r.status !== 200) bad.push('頁が取り寄せ直した値で記されていない');
    for (const k of KEYS) { const v = P[k]; if (!v || v.from !== 'vercel' || v.sha256_full !== SHA || v.quoted_in !== AUD || !(r.spans || []).includes(v.quote)) bad.push('引く文：' + k); }
    if ((r.spans || []).some((y) => /Commercial usage|Hobby teams are restricted/.test(y)) || Object.values(P).some((v) => /Hobby teams are restricted|Commercial usage is defined/.test(v.quote))) bad.push('消えた節を、いまの文として引いている');
    /* 適法性の説明。 */
    for (const [f, t, old] of [['policies/legality.md', JA, 'Fair Use Guidelines は、個人的で非商用の利用に限るとしている'], ['policies/legality.en.md', EN, 'The Fair Use Guidelines limit it to non-commercial personal use']]) {
      if (!x[f].includes(t) || x[f].includes(old) || x[f].includes('<!-- 条文 Vercel Fair Use Guidelines') || /Fair Use Guidelines\]\([^)]*\)、2026-11-08 に確かめた|Fair Use Guidelines\]\([^)]*\), checked on 2026-11-08/.test(x[f])) bad.push(f + '：Vercel の段');
    }
    if (!x['README.md'].includes('| 2026-11-13（日本時間） | Vercel の Fair Use Guidelines から、Hobby プランを非商用の個人的な利用に限る節が消えたので、')) bad.push('年表の行');
    /* 英訳は spans_only にあり、文を記さない。 */
    for (const k of LATER_SRC) if (!/2026-11-13 に Claude が決めました。$/.test((WS.spans_only || {})[k] || '')) bad.push('spans_only にない：' + k);
    for (const k of MOVED_SRC) if (k in (WS.spans_only || {}) || Object.values(x.world).some((d) => k in (d.sources || {}) || d.provisions.some((p) => p.source === k))) bad.push('外した出典が残る：' + k);
    for (const d of Object.values(x.world)) for (const [k, s] of Object.entries(d.sources || {})) {
      if ((/英訳/.test(s.official || '') || /English translation/i.test(s.instrument || '')) && !(k in (WS.spans_only || {}))) bad.push('英訳が spans_only にない：' + k);
    }
    for (const d of Object.values(x.world)) for (const p of d.provisions) {
      if (!(p.source in (WS.spans_only || {}))) continue;
      if (typeof p.text === 'string' || !Array.isArray(p.spans) || !/^[0-9a-f]{64}$/.test(p.sha256 || '') || !(p.length > 0)) bad.push('文を記している：' + p.id);
    }
    /* 記録。 */
    const a = x[AUD], i = a.indexOf('\n## 2026-11-12 の続き：十一度目の見落とし\n'), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    const h = sec.indexOf('\n### Vercel の頁と英訳（2026-11-13 の続き）\n'), sub = h < 0 ? '' : sec.slice(h, sec.indexOf('\n### ', h + 5));
    for (const t of ['取り寄せ直した実行は 43338897594 で、結果は枝 `sources/20261113-0041` にあります。', SHA, 'これまでのコミットには、英訳の文が残っています。公開した履歴は書き換えません。'].concat(KEYS.map((k) => '<!-- 原文 ' + k + ' -->\n> ' + (P[k] || {}).quote + '\n'))) if (!sub.includes(t)) bad.push('記録：' + t.slice(0, 30));
    if ((sub.match(/2026-11-13 に Claude が決めました。[^\n]*ためです。/g) || []).length < 2) bad.push('記録に、決めた者と理由がない');
    return bad;
  }
  const bad = verdict(real);
  ok('Vercel の Fair Use Guidelines を取り寄せ直した値で記し、消えた節を引かず、適法性の説明が利用規約第 4 条だけに拠り（日本語と英語）、外国の政府と機関の英訳（' + LATER_SRC.length + ' の出典）は拠った箇所だけを記し、年表と記録がそろう',
    bad.length === 0, bad.slice(0, 6).join(' / '));
  const mut = (f, a2, b2) => Object.assign({}, real, { [f]: real[f].replace(a2, b2) });
  const raw0 = JSON.parse(real['verification/sources-raw.json']);
  const withRaw = (fn) => { const t = JSON.parse(JSON.stringify(raw0)); fn(t.sources); return Object.assign({}, real, { 'verification/sources-raw.json': JSON.stringify(t) }); };
  const worldWith = (fn) => { const t = JSON.parse(JSON.stringify(real.world)); fn(t); return Object.assign({}, real, { world: t }); };
  const breaks = [
    ['頁の値を前に戻す', withRaw((S) => { S.vercel.sha256_full = '3308347547fadb874e7c012d0017cacb61af2d22a3d684eaccd12a0af55ff452'; })],
    ['消えた節の文を引く', mut('verification/sources.json', '"quote": "Vercel usage is subject to these fair use guidelines across plans and usage-based resources."', '"quote": "Hobby teams are restricted to non-commercial personal use only."')],
    ['適法性の説明を前に戻す', mut('policies/legality.md', JA, '- **点検で足したこと（2026-11-12）**：Fair Use Guidelines は、個人的で非商用の利用に限るとしている。')],
    ['英語の適法性の説明に消えた節の引用を戻す', mut('policies/legality.en.md', '<!-- 条文 Vercel 利用規約 第4条 -->', '<!-- 条文 Vercel Fair Use Guidelines -->\n\n<!-- 条文 Vercel 利用規約 第4条 -->')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | Vercel の Fair Use Guidelines から、', '| 2026-11-13（日本時間） | Vercel の頁から、')],
    ['英訳を spans_only から外す', mut('verification/world/sources.json', '"LVA-crim":', '"LVA-crim-x":')],
    ['英訳の条に文を戻す', worldWith((t) => { const p = t['LVA.json'].provisions.find((y) => y.source === 'LVA-crim'); p.text = 'Section 1 The whole text.'; })],
    ['外した出典を調べに戻す', worldWith((t) => { t['TUR.json'].sources['TUR-kvkk'] = { instrument: 'Law on the Protection of Personal Data', official: '政府' }; })],
    ['新しい英訳を文のまま足す', worldWith((t) => { t['THA.json'].sources['THA-x'] = { instrument: 'Some Act (English translation)', official: '政府（英訳）' }; })],
    ['記録の実行を外す', mut(AUD, '取り寄せ直した実行は 43338897594 で、', '取り寄せ直した実行は、')],
    ['記録の引用を一字変える', mut(AUD, '> Vercel usage is subject to these fair use guidelines across plans', '> Vercel usage is subject to these fair use guidelines across all plans')],
    ['記録の決めた理由を外す', mut(AUD, '訳を作る者を日本の機関に限っているためです。', '訳を作る者を日本の機関に限っています。')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  ok('壊して確かめる：頁の値・消えた節の引用・適法性の説明（日本語と英語）・年表・spans_only・英訳の条の文・新しい英訳・記録の実行・引用・決めた理由のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）',
    caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}
console.log('\n76. 公開の頁は運営者の立場を書き、続けている行いが法令に触れうると認める言い方を持たない（2026-11-13）');
{
  /* 2026-11-13 に Claude が決めた。公開の頁は立場を示し、疑いを並べない。条文から決まらない点は、決まらないことと運営者の扱いを書き、
   * 中身は点検の記録「2026-11-13：公開の頁の書き方」に残す。規程の頁（日本語と英語の Markdown と、生成した HTML）に、
   * 続けている行いが法令に触れうると認める言い方がないことを、日本語と英語の一覧で確かめる。引いた条文と原文の欄（details.source）は法令の文なので数えない。
   * 王の正誤表と点検の記録は記録なので数えない。記録の節（表・判定の数・決めた者と理由・弁護士の文）、王の正誤表 35・36、年表、
   * 第32条の受け取り方（日本語と英語）もそろう。確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const AUD = 'docs/legal-audit-2026-11-12.md';
  const ADMIT_JA = ['おそれは減', 'なくなりはしません', 'なくなるわけではない', 'おそれを断たない', 'おそれは断たない', '余地は残る', '余地もある', '当たりうる', '言い切れません',
    'はっきりしない', '裁判所の判断による', '判断は裁判所による', '除ききれない', '残る危険', '知らせる道がない', '知らせる道がありません', '違法となるおそれ',
    '読む道が残ります', 'みなされうる', '無効とされる余地', '制限しうる条項として残る', '守るものではない'];
  const ADMIT_EN = ['does not remove', 'do not remove', 'reduces the possibility', 'a reading remains', 'risks that remain', 'risk of illegality', 'how small the risk', 'cannot be ruled out',
    'is unclear, because', 'for a court to decide', 'that is for a court', 'may also be held void', 'may still count as', 'cannot be given to a person', 'no private route to give',
    'has not been settled', 'has not been checked', 'does not protect where', 'could restrict a consumer'];
  const pages = fs.readdirSync(path.join(ROOT, 'policies')).filter((f) => f.endsWith('.md')).map((f) => 'policies/' + f)
    .concat(fs.readdirSync(path.join(ROOT, 'site', 'policies')).filter((f) => f.endsWith('.html')).map((f) => 'site/policies/' + f));
  const files = ['ERRATA.md', 'ERRATA.en.md', 'README.md', AUD];
  const ROUTE_JA = 'そうした連絡先がない人も、連絡先を自分のプロフィールに一時的に公開すれば、そこで受け取れます。';
  const ROUTE_EN = 'A person with no such contact can receive them by making a contact public on their own GitHub profile for a while.';
  const ROUTE_LJ = '第32条の氏名と住所は、求めた人がプロフィールに公開した連絡先へ知らせ、連絡先のない人は一時的に公開すれば受け取れる。';
  const ROUTE_LE = 'The name and address under Article 32 are given at a contact the person has made public on their profile; a person with none can receive them by making one public for a while.';
  const URL = 'https://github.com/cpsbvbng26-dotcom/nusquama/blob/main/' + AUD;
  const KINDS76 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const prose = (f, t) => f.endsWith('.html') ? t.replace(/<details class="source">[\s\S]*?<\/details>/g, '') : t;
  /* 2026-11-13 に広げた（点検の記録「2026-11-13：十四度目の見落とし」「条文から決まらず、受付を止めている点」）：
   * 記録が条文から決まらないとして受付を止めている点について、公開の頁は運営者の立場（「当たらない／及ばないものとして扱う」）を書かない。
   * 点の一覧は、記録の節の箇条と一字一句同じで、数もそろう。頁の行が、立場の言い方と、その点を指す語の両方を持てば落ちる。
   * 規程の頁（Markdown と HTML）、README とトップの頁、llms.txt と llms-full.txt（王の正誤表の塊は記録なので除く）を見る。 */
  const UNSETTLED = [
    { point: 'イタリアの 1951 年法律第178号第8条の授けた者の罰が、国外で授けた外国人に及ぶか（刑法典第7条・第8条・第10条）。', ja: /同条|第 ?178 ?号|授けた者/, en: /the article|No\. 178|conferring/ },
    { point: 'イタリアの刑法典第6条で、名簿に記すことが国内で起きた罪とされるか。', ja: /第 ?6 ?条/, en: /Article 6\b/ },
    { point: '住む国・いる国・国籍で限っても、取り寄せていない国の法令が叙任に及ぶか。', ja: /日本の外の法令|外国の法令/, en: /laws outside Japan|foreign laws/ },
    { point: '騎士の呼び名を、各国がその国の称号としてどう読むか。', ja: /これらの条|称号|騎士の呼び名/, en: /these provisions|title|name of knight/ },
    /* 2026-11-13 に足した（点検の記録「2026-11-13：十五度目の見落とし」）。この点は、罰が及ぶと書いても、及ばないと書いても立場になる。
     * 文ごとに見て、「〜か」と問う文、決まらないと書く文、改めたことを述べる年表の文は数えない。 */
    { point: 'イタリアの 1951 年法律第178号第8条の使う者の罰が、イタリアの外で称号を使うイタリアの国民に及ぶか（同条は、国外として授けた場所だけを挙げ、使う場所を書いていない）。',
      ja: /使う者|使った|称号を使う/, en: /penalty for use|uses? (?:a|the|such a) title/,
      posJa: /(?<![かを])及(?:びます|ぶ(?:こと|。|$))|(?:及ばない|当たらない)ものとして扱|及ばない(?:。|$|です|ことである)/, posEn: /\breaches an? (?:Italian )?national\b|\bpenalty for use reaches\b|\btreats?\b[^.]*\bas (?:not|outside)/,
      skip: /決まら|とした文|改める|[Ww]hether|not settled|saying that|are corrected/ },
  ];
  const POS_JA = /(?:及ばない|当たらない)ものとして扱/, POS_EN = /\btreats?\b[^.]*\bas (?:not (?:reaching|falling|applying)|outside)/;
  const POS_FILES = pages.concat(['README.md', 'site/index.html', 'site/llms.txt', 'site/llms-full.txt']);
  const plainLines = (f, t) => {
    let y = t;
    if (f === 'site/llms-full.txt') y = y.split(/\n(?=Source: )/).filter((b) => !/^Source: \S+\/errata(?:\.en)?\.html\s*$/m.test(b.split('\n')[0])).join('\n');
    if (f.endsWith('.html')) y = prose(f, y).replace(/<\/(?:li|p|td|th|h[1-6]|div)>/g, '\n').replace(/<[^>]+>/g, '');
    return y.split('\n');
  };
  const SEC14 = '\n## 2026-11-13：十四度目の見落とし\n', SUB14 = '\n### 条文から決まらず、受付を止めている点\n';
  /* 2026-11-13 に足した点は、十五度目の見落としの節に置く（前の節は記録なので書き換えない）。検査は二つの節の点を合わせて持つ。 */
  const SEC15 = '\n## 2026-11-13：十五度目の見落とし\n', SUB15 = '\n### 条文から決まらず、受付を止めている点（足したもの）\n';
  function verdict(x) {
    const bad = [];
    for (const f of POS_FILES) for (const l of plainLines(f, x[f])) {
      for (const u of UNSETTLED) {
        if (!u.posJa) { if ((POS_JA.test(l) && u.ja.test(l)) || (POS_EN.test(l) && u.en.test(l))) bad.push(f + ' に、条文から決まらない点の立場：' + l.slice(0, 40)); continue; }
        for (const sn of l.split(/(?<=[。.;])\s*/)) if (!u.skip.test(sn) && ((u.posJa.test(sn) && u.ja.test(sn)) || (u.posEn.test(sn) && u.en.test(sn)))) bad.push(f + ' に、条文から決まらない点の立場：' + sn.slice(0, 40));
      }
    }
    {
      const a = x[AUD], i = a.indexOf(SEC14), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5), sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
      const k = sec.indexOf(SUB14), sub = k < 0 ? '' : sec.slice(k + SUB14.length, sec.indexOf('\n### ', k + 5));
      const listed = sub.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
      const i5 = a.indexOf(SEC15), j5 = i5 < 0 ? -1 : a.indexOf('\n## ', i5 + 5), sec5 = i5 < 0 ? '' : a.slice(i5, j5 < 0 ? undefined : j5);
      const k5 = sec5.indexOf(SUB15), sub5 = k5 < 0 ? '' : sec5.slice(k5 + SUB15.length, sec5.indexOf('\n### ', k5 + 5));
      const listed5 = sub5.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
      if (JSON.stringify(listed.concat(listed5)) !== JSON.stringify(UNSETTLED.map((u) => u.point))) bad.push('記録の「条文から決まらず、受付を止めている点」と検査の点が違う');
    }
    for (const f of pages) {
      const t = prose(f, x[f]), list = /\.en\.(md|html)$/.test(f) ? ADMIT_EN : ADMIT_JA;
      for (const w of list) if (t.includes(w)) bad.push(f + ' に認める言い方：' + w);
    }
    /* 第32条の受け取り方と、記録へのつなぎ。 */
    if (!x['policies/privacy.md'].includes(ROUTE_JA) || !x['policies/privacy.en.md'].includes(ROUTE_EN)) bad.push('個人情報の取り扱いの受け取り方');
    if (!x['policies/legality.md'].includes(ROUTE_LJ) || !x['policies/legality.en.md'].includes(ROUTE_LE)) bad.push('適法性の説明の受け取り方');
    if (!x['policies/legality.md'].includes('(' + URL + ')') || !x['policies/legality.en.md'].includes('(' + URL + ')')) bad.push('適法性の説明が記録へつながない');
    /* 王の正誤表 35・36：前の文を残し、分類と地名、決めた者と理由（日本語と英語）。 */
    const row = (t, n) => t.split('\n').find((l) => l.startsWith('| ' + n + ' | ')) || '';
    const e35 = row(x['ERRATA.md'], 35), e36 = row(x['ERRATA.md'], 36), f35 = row(x['ERRATA.en.md'], 35), f36 = row(x['ERRATA.en.md'], 36);
    if (!e35.includes('並べていない法令と、解釈の分かれる要件が残るので、違法となるおそれがどれほど小さいかは言い切れません。') || !e35.includes('誤りではなく、公開の頁の書き方を改めた。')
      || !/2026-11-13 に Claude が決めました。[^|]*ためです。/.test(e35) || !/\| 語 \| Insula Verbi V \|$/.test(e35)) bad.push('王の正誤表 35');
    if (!e36.includes('ただし第32条の氏名と住所は、連絡先を公開していない人に知らせる道がない。') || !e36.includes('誤りではなく、範囲を改めた。') || !e36.includes('求めることができる人は狭めていない。')
      || !/2026-11-13 に Claude が決めました。[^|]*ためです。/.test(e36) || !/\| 範囲 \| Insula Finis XV \|$/.test(e36)) bad.push('王の正誤表 36');
    if (!f35.includes('so the operator does not claim to know how small the risk of illegality is.') || !f35.includes('Not a mistake; the wording of the public pages was changed.') || !f35.includes('Claude decided this on 2026-11-13') || !/\| Word \| Insula Verbi V \|$/.test(f35)) bad.push('英語の王の正誤表 35');
    if (!f36.includes('there is no private route to give the name and address.') || !f36.includes('Not a mistake; the scope was changed.') || !f36.includes('Claude decided this on 2026-11-13') || !/\| Scope \| Insula Finis XV \|$/.test(f36)) bad.push('英語の王の正誤表 36');
    if (!x['README.md'].includes('| 2026-11-13（日本時間） | 適法性の説明と叙任の規程で、運営者が続けている行いについて法令に触れうると読める文を、') || !x['README.md'].includes('(King\'s errata 35 and 36) |')) bad.push('年表の行');
    /* 点検の記録の節：表の形、判定の数、決めた者と理由、扱いの二つ、移した点、検査、弁護士の文。 */
    const a = x[AUD], i = a.indexOf('\n## 2026-11-13：公開の頁の書き方\n'), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (rows.length < 20 || !rows.every((y) => y.length === 6 && KINDS76.includes(y[4]) && /（扱い [12]/.test(y[5]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [])[1]);
    const used = KINDS76.filter((k) => rows.some((y) => y[4] === k));
    if (!used.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    if ((sec.match(/2026-11-13 に Claude が決めました。/g) || []).length < 2 || !sec.includes('見つけたことと直したことを記録が示し、頁が立場を示せば、頁は確かさを言い過ぎず、理由は記録で確かめられるためです。')) bad.push('記録に、決めた者と理由がない');
    if (!sec.includes('1. 扱い 1：') || !sec.includes('2. 扱い 2：') || !sec.includes('\n### 頁から移した、条文から決まらない点\n') || !sec.includes('判断には、イタリアの弁護士が要ります。')) bad.push('記録の扱いか移した点');
    if (!sec.includes('検査 76 が') || !sec.includes('この節も、弁護士の確認は受けていません。') || /弁護士(が|の)(確かめ|確認し)(た|まし)/.test(sec.replace('弁護士が確かめたとも書きません。', ''))) bad.push('記録の検査か弁護士の文');
    return bad;
  }
  const real = Object.fromEntries(pages.concat(files, POS_FILES).map((f) => [f, read(f)]));
  const bad = verdict(real);
  ok('規程の頁（' + pages.length + '）に、続けている行いが法令に触れうると認める言い方（日本語 ' + ADMIT_JA.length + '、英語 ' + ADMIT_EN.length + '）がなく、第32条の受け取り方・王の正誤表 35 と 36・年表・点検の記録の節がそろう。記録が条文から決まらないとする点（' + UNSETTLED.length + '）について、どの頁と生成したファイル（' + POS_FILES.length + '）も運営者の立場を書かない', bad.length === 0, bad.slice(0, 6).join(' / '));
  const mut = (f, a2, b2) => Object.assign({}, real, { [f]: real[f].replace(a2, b2) });
  const breaks = [
    ['適法性の説明の結論を前の文に戻す', mut('policies/legality.md', '条文からは決まらない点は、運営者の扱いを各節に書いています。', '並べていない法令と、解釈の分かれる要件が残るので、違法となるおそれがどれほど小さいかは言い切れません。')],
    ['英語の適法性の説明に前の文を戻す', mut('policies/legality.en.md', '- Even under these limits, how laws', '- These limits reduce, but do not remove, the possibility that laws outside Japan apply.\n- Even under these limits, how laws')],
    ['叙任の規程に前の文を戻す', mut('policies/knighting.md', 'この三つを守る使い方が、これらの条の罰する名乗り方や使い方に当たるかは、取り寄せた条文からは決まりません。運営者は、受付を止めています（「受付の停止」）。', 'この使い方を守っても、これらの条が及ぶおそれは減るだけで、なくなりはしません。')],
    ['英語の叙任の規程に前の文を戻す', mut('policies/knighting.en.md', 'Even so, the words of these provisions allow a reading on which they apply, so that path is closed as follows.', 'Even so, on the words of these provisions, a reading remains on which they apply.')],
    ['個人情報の取り扱いに前の文を戻す', mut('policies/privacy.md', ROUTE_JA, 'そうした連絡先がない人には、氏名と住所を非公開で知らせる道がありません。')],
    ['英語の個人情報の取り扱いに前の文を戻す', mut('policies/privacy.en.md', ROUTE_EN, 'For a person with no such contact, there is no private route to give the name and address.')],
    /* 2026-11-16 から、この見出しは適法性の説明の五つめの頁にある（検査 87）。目次の項ではなく、見出しそのものを戻す。 */
    ['生成した頁に前の見出しを戻す', mut('site/policies/legality-5.html', '<h2>審査の方法と、前提が崩れる道</h2>', '<h2>審査の方法と残る危険</h2>')],
    ['生成した英語の頁の地の文に認める言い方を足す', mut('site/policies/legality.en.html', '<h2', '<p>This method works within the elements set out, but does not remove the risk.</p><h2')],
    ['ほかの規程に認める言い方を足す', mut('policies/terms.md', '適法かどうか迷う事柄は、行わないほうを選びます。', '適法かどうか迷う事柄は、行わないほうを選びます。それでも、違法となるおそれは残ります。')],
    ['王の正誤表 35 の分類を変える', mut('ERRATA.md', '| 語 | Insula Verbi V |', '| 範囲 | Insula Finis XVI |')],
    ['英語の王の正誤表 36 から前の文を外す', mut('ERRATA.en.md', '"For a person with no such contact, there is no private route to give the name and address." (Privacy) / ', '')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 適法性の説明と叙任の規程で、', '| 2026-11-13（日本時間） | 規程で、')],
    ['記録の判定の数を変える', mut(AUD, '判定は、表現 19 件、漏れ 1 件で、合わせて 20 件です。', '判定は、表現 18 件、漏れ 1 件で、合わせて 19 件です。')],
    ['記録の決めた理由を外す', mut(AUD, '見つけたことと直したことを記録が示し、頁が立場を示せば、頁は確かさを言い過ぎず、理由は記録で確かめられるためです。', '頁は立場を示します。')],
    ['記録から移した点を外す', mut(AUD, '\n### 頁から移した、条文から決まらない点\n', '\n### 移した点\n')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-13：十三度目の見落とし', '\n## 2026-11-13：十三度目の見落とし')],
    ['記録に弁護士が確かめたと書く', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-13：十三度目の見落とし', 'この節も、弁護士の確認は受けていません。弁護士が確かめました。\n\n## 2026-11-13：十三度目の見落とし')],
    /* 条文から決まらない点の立場（王の正誤表 41 の前の文）を、一つずつ戻す。 */
    ['適法性の説明に第6条の立場を戻す', mut('policies/legality.md', '運営者は、これも確かめ終えるまで受付を止めている。', '運営者は、当たらないものとして扱う。')],
    ['適法性の説明に日本の外の法令の立場を戻す', mut('policies/legality.md', '- これらの限定のもとでも、日本の外の法令が叙任にどう及ぶかは、取り寄せた条文からは決まらない。運営者は、受付を止めている（叙任の規程「受付の停止」）。', '- 運営者は、これらの限定と、国籍を持つ国の法令についての叙任の規程の定めのもとで、日本の外の法令が叙任に及ばないものとして扱う。')],
    ['英語の適法性の説明に第6条の立場を戻す', mut('policies/legality.en.md', 'the operator keeps applications paused until this is checked too.', 'the operator treats it as not falling under it.')],
    ['英語の適法性の説明に日本の外の法令の立場を戻す', mut('policies/legality.en.md', '- Even under these limits, how laws outside Japan reach knighting is not settled by the fetched texts.', "- Under these limits, and the rule in the Rules on Knighting on the laws of the country of one's nationality, the operator treats laws outside Japan as not reaching knighting.")],
    ['叙任の規程に授けた者の罰の立場を戻す', mut('policies/knighting.md', '同条の授けた者の罰が運営者に及ぶかは、取り寄せた条文からは決まりません。運営者は、そのために受付を止めています', '運営者は、この限りで、同条が叙任に及ばないものとして扱います')],
    ['叙任の規程に表の条の立場を戻す', mut('policies/knighting.md', 'この表と上の定めのもとで、これらの条が叙任に及ぶかは、取り寄せた条文からは決まりません。', '運営者は、この表と上の定めのもとで、これらの条が叙任に及ばないものとして扱います。')],
    ['英語の叙任の規程に授けた者の罰の立場を戻す', mut('policies/knighting.en.md', "Whether the article's penalty for conferring reaches the operator is not settled by the fetched texts.", 'Within this limit, the operator treats the article as not reaching knighting.')],
    ['英語の叙任の規程に表の条の立場を戻す', mut('policies/knighting.en.md', 'Whether these provisions reach knighting, under this table and the rules above, is not settled by the fetched texts.', 'Under this table and the rules above, the operator treats these provisions as not reaching knighting.')],
    ['英語の叙任の規程に呼び名の使い方の立場を戻す', mut('policies/knighting.en.md', 'Whether use that keeps these three rules falls within what these provisions punish is not settled by the fetched texts.', 'The operator treats use that keeps these three rules as outside what these provisions punish.')],
    ['生成した頁に授けた者の罰の立場を戻す', mut('site/policies/knighting.html', '同条の授けた者の罰が運営者に及ぶかは、取り寄せた条文からは決まりません。', '運営者は、この限りで、同条が叙任に及ばないものとして扱います。')],
    ['llms.txt に授けた者の罰の立場を戻す', mut('site/llms.txt', '同条の授けた者の罰が運営者に及ぶかは、取り寄せた条文からは決まりません。', '運営者は、この限りで、同条が叙任に及ばないものとして扱います。')],
    ['llms-full.txt の英語に日本の外の法令の立場を戻す', mut('site/llms-full.txt', '- Even under these limits, how laws outside Japan reach knighting is not settled by the fetched texts.', '- Under these limits, the operator treats laws outside Japan as not reaching knighting.')],
    ['記録の点を一つ外す', mut(AUD, '- イタリアの刑法典第6条で、名簿に記すことが国内で起きた罪とされるか。\n', '')],
    ['記録の点を書き換える', mut(AUD, '- 騎士の呼び名を、各国がその国の称号としてどう読むか。\n\n2026-11-13 に Claude が決めました。適法性の説明と叙任の規程の、', '- 騎士の呼び名の読まれ方。\n\n2026-11-13 に Claude が決めました。適法性の説明と叙任の規程の、')],
    /* 2026-11-13 に足した点（使う場所）：及ぶとも、及ばないとも書けば落ちる。記録の足した点を外しても落ちる。 */
    ['叙任の規程に使う場所の立場を戻す', mut('policies/knighting.md', 'イタリアの外で称号を使うイタリアの国民にこの罰が及ぶかは、取り寄せた条文からは決まりません。', '国外で授けた称号を使ったイタリアの国民には、この罰が及びます。')],
    ['英語の適法性の説明に使う場所の立場を戻す', mut('policies/legality.en.md', 'Whether the penalty for use reaches a national who uses the title outside Italy is not settled by the fetched texts.', "The article's penalty for use reaches an Italian national who uses a title conferred abroad.")],
    ['適法性の説明に、使う場所で及ばないと書く', mut('policies/legality.md', 'イタリアの外で使う国民に使う者の罰が及ぶかは、取り寄せた条文からは決まらない。', 'イタリアの外で使う国民に、使う者の罰は及ばない。')],
    ['生成した英語の頁に使う場所の立場を戻す', mut('site/policies/knighting.en.html', 'Whether that penalty reaches an Italian national who uses the title outside Italy is not settled by the fetched texts.', 'That penalty reaches an Italian national who uses a title conferred abroad.')],
    ['記録の足した点を外す', mut(AUD, '- イタリアの 1951 年法律第178号第8条の使う者の罰が、イタリアの外で称号を使うイタリアの国民に及ぶか（同条は、国外として授けた場所だけを挙げ、使う場所を書いていない）。\n', '')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  /* 引いた条文の欄の中の言い方は数えない（法令の文を、検査のために変えない）。 */
  /* 2026-11-16 から、最初の頁には引いた条文の欄がない。欄のある二つめの頁で確かめ、壊し方が当たったことも確かめる（当たらなければ、確かめたことにならない）。 */
  const quoted = mut('site/policies/legality-2.html', '</details>', '違法となるおそれ</details>');
  const quotedOk = quoted['site/policies/legality-2.html'] !== real['site/policies/legality-2.html'] && verdict(quoted).length === 0;
  ok('壊して確かめる：結論・英語の限定・叙任の規程（日本語と英語）・個人情報の取り扱い（日本語と英語）・生成した頁・英語の地の文・ほかの規程・王の正誤表・年表・判定の数・理由・移した点・弁護士の文・条文から決まらない点の立場（規程・生成した頁・llms の各所）・記録の点の一覧のどれでも落ち、引いた条文の欄の中は数えない（'
    + (caught.length + (quotedOk ? 1 : 0)) + ' / ' + (breaks.length + 1) + '）', caught.length === breaks.length && quotedOk, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).concat(quotedOk ? [] : ['引いた条文の欄']).join(' / '));
}
console.log('\n77. イタリアの刑法典第7条・第8条を読み、第10条だけに拠らない。公開できない求めの受け取り方は、個人情報の取り扱いと同じ（2026-11-13）');
{
  /* 2026-11-13（十三度目の見落とし）。刑法典第10条は「第7条と第8条に示す場合を除き」と始まるのに、二つの条を取り寄せずに、
   * 第10条だけで授けた者の罰は届かないとしていた。取り寄せた第7条・第8条・1951 年法律第178号第9条と、第8条と刑法典第10条の段落の区切りを記し、
   * 記録の節（表・件数・引いた文・決めた者と理由・弁護士の文）と、頁の改めた文（日本語と英語）、王の正誤表 38・39、年表がそろう。
   * 個人情報の取り扱いが指す先（削除・訂正・辞退の求め、求めの様式、安全の問題の知らせ方）も、連絡先を一時的に公開すれば受け取れる道を書く。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const AUD = 'docs/legal-audit-2026-11-12.md';
  const files = ['verification/sources-raw.json', 'verification/sources.json', 'verification/statutes.json', AUD, 'policies/legality.md', 'policies/legality.en.md', 'policies/knighting.md', 'policies/knighting.en.md',
    'policies/privacy.md', 'policies/privacy.en.md', 'policies/requests.md', 'policies/requests.en.md', '.github/ISSUE_TEMPLATE/request.yml', 'SECURITY.md', 'ERRATA.md', 'ERRATA.en.md', 'README.md'];
  const NEW = ['italy-cp-7', 'italy-cp-8', 'italy-178-art9', 'italy-178-art8-commi', 'italy-cp-10-commi'];
  const KINDS77 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const OLD_LEG = ['刑法典第 10 条は、外国人の国外の罪を、下限が一年以上の拘禁刑の罪などに限るので', 'is not reached through it', '上の条が届くいちばん現実の道', 'the most realistic path', '称号を使う者も罰し、授けたのが国外であっても及ぶ、としている。', 'and applies even when it was conferred abroad'];
  const OLD_KN = ['いちばん現実の道', 'most realistic path', '称号を使う者も罰し、授けたのが国外であっても及ぶとしています。', 'and applies even when it was conferred abroad.'];
  const ROUTE = { 'policies/privacy.md': '連絡先を自分のプロフィールに一時的に公開すれば', 'policies/requests.md': '連絡先を自分のプロフィールに一時的に公開すれば、その連絡先で答えを受け取れます。',
    '.github/ISSUE_TEMPLATE/request.yml': '自分のプロフィールに連絡先を一時的に公開すれば、そこで答えを受け取れます。', 'SECURITY.md': '連絡先を自分のプロフィールに一時的に公開すれば、その連絡先で詳細を伝えられます。' };
  const ROUTE_EN = { 'policies/privacy.en.md': 'making a contact public on their own GitHub profile for a while', 'policies/requests.en.md': 'can receive the answer by making a contact public on their own GitHub profile for a while.',
    '.github/ISSUE_TEMPLATE/request.yml': 'can receive the answer by making a contact public on their own GitHub profile for a while.' };
  const NO_ROUTE = ['非公開で答える道はありません', '非公開で受け取る道はありません', '非公開で知らせる道がありません', 'there is no private route', 'no private route to give', '連絡先がないときは、個人の事柄を書かずに', 'Without one, the answer is given'];
  const sha = (t) => require('crypto').createHash('sha256').update(t, 'utf8').digest('hex');
  const squeeze = (t) => t.replace(/ ([).,;])/g, '$1');
  const cells = (l) => l.replace(/^\| | \|$/g, '').split(' | ');
  function verdict(x) {
    const bad = [];
    let R, P, ST;
    try { R = JSON.parse(x['verification/sources-raw.json']).sources; P = JSON.parse(x['verification/sources.json']).sources; ST = JSON.parse(x['verification/statutes.json']); } catch (e) { return ['JSON が読めない']; }
    /* 取り寄せた五つの記録：法令なので窓を記し、段落の区切りも記す。同じ頁の二つの記録は、全文の値が同じ。 */
    for (const k of NEW) { const r = R[k] || {}; if (r.whole !== true || r.status !== 200 || !(r.windows || []).length || !/^[0-9a-f]{64}$/.test(r.sha256_full || '') || !(r.breaks_windows || []).length) bad.push(k + ' の記録'); }
    if ((R['italy-178-art8-commi'] || {}).sha256_full !== (R.italy || {}).sha256_full || (R['italy-cp-10-commi'] || {}).sha256_full !== (R['italy-cp-10'] || {}).sha256_full) bad.push('同じ頁の全文の値が違う');
    /* 1951 年法律第178号第8条の段落：四つで、授けた者の罰は第1段落、第4段落は第2段落と第3段落を挙げる。 */
    const bw = ((R['italy-178-art8-commi'] || {}).breaks_windows || [''])[0];
    const body = bw.slice(bw.indexOf('Art. 8 ¶') + 8, bw.indexOf('¶ articolo precedente'));
    const paras = body.split('¶').map((t) => t.trim()).filter(Boolean);
    if (!(paras.length === 4 && paras[0].includes('I trasgressori sono puniti con la reclusione da sei mesi a due anni') && paras[1].startsWith('Chiunque fa uso') && paras[2].startsWith('La condanna') && paras[3].startsWith('Le disposizioni del secondo e terzo comma'))) bad.push('第8条の段落が四つで、授けた者の罰が第1段落にない');
    /* 記録の節。 */
    const a = x[AUD], i = a.indexOf('\n## 2026-11-13：十三度目の見落とし\n'), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5), sec = i < 0 ? '' : a.slice(i, j);
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map(cells);
    if (rows.length < 10 || !rows.every((y) => y.length === 6 && KINDS77.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [])[1] || 0);
    if (!KINDS77.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    const have = new Set(ST.statutes.map((e) => e.name + '第' + e.article.replace('_', 'の') + '条'));
    for (const y of rows) if (!y[1].startsWith('なし')) for (const piece of y[1].split('、')) if (!P[piece] && !have.has(piece)) bad.push('表の条が一次資料の表にも見張りの表にもない：' + piece);
    if (!rows.some((y) => y[0].startsWith('確かめ直した表の「適法性の説明「日本の外の法令」（国外で授けること）」の行') && y[1] === 'イタリア 刑法典 第10条' && y[4] === '誤り')) bad.push('前の「問題なし」の行が誤りだったと書いていない');
    for (const k of ['イタリア 刑法典 第7条第5号', 'イタリア 刑法典 第8条第3項', 'イタリア 刑法典 第7条第1号']) if (!rows.some((y) => y[1].includes(k) && y[4] === '根拠不足')) bad.push('残る道の行：' + k);
    const quotes = [...sec.matchAll(/<!-- 原文 (.+?) -->\n> (.+)\n/g)];
    const fresh = NEW.flatMap((k) => Object.keys(P).filter((n) => P[n].from === k));
    if (fresh.length < 8 || !fresh.every((n) => quotes.some((q) => q[1] === n))) bad.push('取り寄せた文を記録に引いていない');
    for (const [, k, q] of quotes) {
      const v = P[k], r = v && R[v.from];
      const w = r && (r.windows || []).find((y) => squeeze(y).includes(q));
      if (!v || v.quote !== q || !w || sha(w) !== v.window_sha256 || r.sha256_full !== v.sha256_full) bad.push('記録の引用が取り寄せた窓と違う：' + k);
    }
    for (const s of ['2026-11-13 に利用者が法的リスクを限りなく小さくするよう求め、Claude が決めました。受付を止めたままにし、受付に戻る日を置きません。', '2026-11-13 に Claude が決めました。叙任の名と形は改めません。',
      '実行は 43348589857 で、結果は枝 `sources/20261113-0158` にあります。', '段落の数は頁の区切りに拠り、官報の原文では確かめていません。', 'この節も、弁護士の確認は受けていません。']) if (!sec.includes(s)) bad.push('記録の節：' + s.slice(0, 30));
    /* 頁：第10条だけに拠る前の文と「いちばん現実の道」が残らず、改めた文がある（日本語と英語）。 */
    for (const f of ['policies/legality.md', 'policies/legality.en.md']) for (const o of OLD_LEG) if (x[f].includes(o)) bad.push(f + ' に前の文：' + o.slice(0, 30));
    for (const f of ['policies/knighting.md', 'policies/knighting.en.md']) for (const o of OLD_KN) if (x[f].includes(o)) bad.push(f + ' に前の文：' + o.slice(0, 30));
    if (!x['policies/legality.md'].includes('刑法典第 7 条・第 8 条・第 10 条からは決まらない。運営者は、確かめ終えるまで受付を止めている') || !x['policies/legality.en.md'].includes('is not settled by Articles 7, 8 and 10 of the Italian Penal Code')) bad.push('適法性の説明の改めた文');
    if (!x['policies/knighting.md'].includes('使う者の罰は授けたのが国外であっても及ぶとしています。') || !x['policies/knighting.en.md'].includes('the penalty for use applies even when the title was conferred abroad.')) bad.push('叙任の規程の改めた文');
    /* 公開できない求めの受け取り方。 */
    for (const [f, s] of Object.entries(ROUTE)) if (!x[f].includes(s)) bad.push(f + ' に一時的に公開する道がない');
    for (const [f, s] of Object.entries(ROUTE_EN)) if (!x[f].includes(s)) bad.push(f + ' に一時的に公開する道がない（英語）');
    for (const f of Object.keys(ROUTE).concat(Object.keys(ROUTE_EN))) for (const o of NO_ROUTE) if (x[f].includes(o)) bad.push(f + ' に道はないと書く文：' + o);
    if (!x['policies/privacy.md'].includes('（[削除・訂正・辞退の求め](./requests.md)「公開できない求め」）') || !x['policies/requests.md'].includes('\n## 公開できない求め\n')) bad.push('個人情報の取り扱いが指す先');
    /* 王の正誤表 38・39 と年表。 */
    const row = (t, n) => cells(t.split('\n').find((l) => l.startsWith('| ' + n + ' | ')) || '');
    const e38 = row(x['ERRATA.md'], 38), e39 = row(x['ERRATA.md'], 39), f38 = row(x['ERRATA.en.md'], 38), f39 = row(x['ERRATA.en.md'], 39);
    if (!((e38[3] || '').includes('刑法典第 10 条は、外国人の国外の罪を、下限が一年以上の拘禁刑の罪などに限るので') && e38[6] === '法' && e38[7] === 'Insula Legis IX')) bad.push('王の正誤表 38');
    if (!((f38[3] || '').includes('is not reached through it') && f38[6] === 'Law')) bad.push('英語の王の正誤表 38');
    if (!((e39[3] || '').includes('そうした連絡先がないときは、非公開で答える道はありません。') && e39[6] === '範囲' && (e39[4] || '').includes('2026-11-13 に Claude が決めました。'))) bad.push('王の正誤表 39');
    if (!((f39[3] || '').includes('there is no private route') && f39[6] === 'Scope' && (f39[4] || '').includes('Claude decided this on 2026-11-13'))) bad.push('英語の王の正誤表 39');
    if (!/^\| 2026-11-13（日本時間） \| 削除・訂正・辞退の求め、その様式、安全の問題の知らせ方に、[^|]+\| The Requests page, its form and the security page/m.test(x['README.md'])) bad.push('年表の行（公開できない求め）');
    return bad;
  }
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const bad = verdict(real);
  ok('刑法典第7条・第8条と 1951 年法律第178号第8条の段落を取り寄せて記し、記録の節・頁の改めた文・王の正誤表 38・39・年表がそろう。個人情報の取り扱い・求めの規程・様式・安全の問題の知らせ方が、同じ受け取り方を書く（日本語と英語）', bad.length === 0, bad.join(' / '));
  const mut = (f, p, q) => Object.assign({}, real, { [f]: real[f].replace(p, q) });
  const raw0 = JSON.parse(real['verification/sources-raw.json']);
  const withRaw = (fn) => { const t = JSON.parse(JSON.stringify(raw0)); fn(t.sources); return Object.assign({}, real, { 'verification/sources-raw.json': JSON.stringify(t) }); };
  const breaks = [
    ['第7条の記録を外す', withRaw((S) => { delete S['italy-cp-7']; })],
    ['第8条の段落の区切りを一つ足す', withRaw((S) => { S['italy-178-art8-commi'].breaks_windows[0] = S['italy-178-art8-commi'].breaks_windows[0].replace('I trasgressori', '¶ I trasgressori'); })],
    ['記録の前の行を問題なしのままにする', mut(AUD, '| 確かめ直した表の「適法性の説明「日本の外の法令」（国外で授けること）」の行 | イタリア 刑法典 第10条 | 第10条で、授けた者の罰が、国外で授けた外国人に届かないこと | 第10条第1項は「fuori dei casi indicati negli articoli 7 e 8」と始まる。前の点検は、第7条と第8条を取り寄せずに、第10条だけで「問題なし」とした | 誤り |', '| 確かめ直した表の「適法性の説明「日本の外の法令」（国外で授けること）」の行 | イタリア 刑法典 第10条 | 第10条で、授けた者の罰が、国外で授けた外国人に届かないこと | 第10条第1項は「fuori dei casi indicati negli articoli 7 e 8」と始まる。前の点検は、第7条と第8条を取り寄せずに、第10条だけで「問題なし」とした | 問題なし |')],
    ['記録の引用を一字変える', mut(AUD, 'ogni altro reato per il quale speciali', 'ogni altro reato per cui speciali')],
    ['記録の決めた者を外す', mut(AUD, '2026-11-13 に利用者が法的リスクを限りなく小さくするよう求め、Claude が決めました。受付を止めたままにし', '受付を止めたままにし')],
    ['適法性の説明を前の文に戻す', mut('policies/legality.md', '授けた者の罰（六月から二年）が国外で授けた外国人に及ぶかは、刑法典第 7 条・第 8 条・第 10 条からは決まらない。運営者は、確かめ終えるまで受付を止めている（叙任の規程「受付の停止」）。', '刑法典第 10 条は、外国人の国外の罪を、下限が一年以上の拘禁刑の罪などに限るので、授けた者の罰（六月から二年）は届かない。')],
    ['英語の叙任の規程に前の見立てを戻す', mut('policies/knighting.en.md', 'Whether that penalty reaches an Italian national who uses the title outside Italy is not settled by the fetched texts.', 'An Italian national who received and used the title is the most realistic path by which that article could reach Nusquama.')],
    ['求めの規程を前の文に戻す', mut('policies/requests.md', 'そうした連絡先がない人も、連絡先を自分のプロフィールに一時的に公開すれば、その連絡先で答えを受け取れます。', 'そうした連絡先がないときは、非公開で答える道はありません。')],
    ['英語の求めの規程を前の文に戻す', mut('policies/requests.en.md', 'A person with no such contact can receive the answer by making a contact public on their own GitHub profile for a while.', 'When there is no such contact, there is no private route.')],
    ['様式から道を外す', mut('.github/ISSUE_TEMPLATE/request.yml', '連絡先がない人も、自分のプロフィールに連絡先を一時的に公開すれば、そこで答えを受け取れます。', '')],
    ['安全の問題の知らせ方を前の文に戻す', mut('SECURITY.md', 'そうした連絡先がない人も、連絡先を自分のプロフィールに一時的に公開すれば、その連絡先で詳細を伝えられます。', 'そうした連絡先がないときは、詳細を非公開で受け取る道はありません。')],
    ['王の正誤表 38 の分類を変える', mut('ERRATA.md', '| 法 | Insula Legis IX |', '| 事実 | Insula Legis IX |')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 削除・訂正・辞退の求め、その様式、', '| 2026-11-13（日本時間） | その様式、')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([n]) => n);
  ok('壊して確かめる：記録を外す・段落を変える・前の行の判定・引用・決めた者・頁と様式と安全の頁を前の文に戻す・王の正誤表・年表、のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）', caught.length === breaks.length, breaks.filter(([n]) => !caught.includes(n)).map(([n]) => n).join(' / '));
}
console.log('\n78. 受付を止めているあいだ、叙任の願い出の様式を置かず、届いた願い出は中身を残さない。条文から決まらない点の立場を書かない。官報の第 48 号に注を添える（2026-11-13）');
{
  /* 2026-11-13 に Claude が決めた（点検の記録「2026-11-13：十四度目の見落とし」）。
   * 一、受付を止めているあいだ（tools/knighting.js の REOPEN が null のあいだ）、様式を .github/ISSUE_TEMPLATE/ に置かず、定義を tools/knighting-form.yml に残す。
   *     選び場に白紙の issue を置かず、残る様式は叙任のラベルを付けない。頁は様式へリンクしない（ほかの道で開かれた issue は検査 79）。
   * 二、停止のあいだに届いた願い出は、自動の確認が題と本文を断りに替え、閉じて書き込みを止める。本文は環境変数で受け取らず、実行の記録に写さない。
   *     作りものの出来事と、GitHub の API の代わりを渡して、自動の確認をそのまま動かして確かめる（本物の issue には触れない）。
   * 三、個人情報の取り扱い・叙任の規程（日本語と英語）・義務の表の第22条（取り寄せた条文の引用）・王の正誤表 40 と 41・年表・第 48 号の注と鍵・記録の節がそろう。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const { spawnSync } = require('child_process');
  const AUD = 'docs/legal-audit-2026-11-12.md', FORM78 = 'tools/knighting-form.yml', CODE = 'tools/knighting.js', WF = '.github/workflows/knighting.yml', CFG = '.github/ISSUE_TEMPLATE/config.yml';
  const KINDS78 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const TPL = '.github/ISSUE_TEMPLATE';
  const NOTE_JA = '（のちに改めた：第 71 号）', NOTE_EN = ' (Later changed: No. 71)';
  const SURF = ['site/index.html', 'site/gazette.html', 'site/gazette.en.html', 'site/gazette/48.html', 'site/gazette/48.en.html', 'site/gazette.xml', 'site/monthly/2026-11.html', 'site/monthly/2026-11.en.html', 'site/llms-full.txt'];
  const LINKED = ['README.md', 'founding.en.md', 'site/llms.txt', 'site/llms-full.txt'].concat(fs.readdirSync(path.join(ROOT, 'policies')).map((f) => 'policies/' + f),
    walk(path.join(ROOT, 'site')).filter((f) => f.endsWith('.html')).map((f) => 'site/' + f));
  const files = [AUD, FORM78, CODE, WF, CFG, 'README.md', 'ERRATA.md', 'ERRATA.en.md', 'policies/privacy.md', 'policies/privacy.en.md', 'policies/knighting.md', 'policies/knighting.en.md',
    'verification/duties.json', 'verification/statutes-texts.json', 'verification/gazette-numbers.json'].concat(SURF, LINKED);
  const T22 = JSON.parse(read('verification/statutes-texts.json'))['個人情報保護法 第22条'];
  const load = (src) => { const m = { exports: {} }; new Function('require', 'module', 'exports', '__dirname', src.replace(/^#!.*\n/, ''))(require, m, m.exports, path.join(ROOT, 'tools')); return m.exports; };
  const cells = (l) => l.replace(/^\| | \|$/g, '').split(' | ');
  const row = (t, n) => cells(t.split('\n').find((l) => l.startsWith('| ' + n + ' | ')) || '');
  const PRIV_JA = ['2026-11-12 から受付を止めており、いまは叙任の願い出で情報を受け取っていません。受付を止めているあいだは、願い出の様式も置いていません',
    '受付を止めているあいだに叙任の願い出として届いた issue は、自動の確認が、題と本文を短い断りに替えて閉じ、書き込みを止めます。運営者は、届いた中身を名簿にもほかの場所にも写しません。',
    '替える前の題と本文は、GitHub が issue の編集の履歴に残します。その削除は、削除の求めに応じて行います。', '自動の確認は、issue の本文を実行の記録（GitHub Actions のログ）に写しません。'];
  const PRIV_EN = ['Applications have been paused since 2026-11-12, and no information is now being received through applications for knighthood. While applications are paused, the application form is not offered either',
    'An issue that arrives as an application for knighthood while applications are paused has its title and body replaced with a short note by the automatic check, and is closed and locked. The operator copies nothing of what arrived to the roll or anywhere else.',
    'The earlier title and body remain in the edit history that GitHub keeps for the issue. They are removed on a request to delete.', 'The automatic check does not copy the body of an issue into the record of its run (the GitHub Actions log).'];
  const KN_JA = ['受付を止めているあいだは、叙任の願い出の様式を、issue の様式の一覧に置きません。様式の定義は、受付に戻すときのために、リポジトリの `tools/knighting-form.yml` に残します。2026-11-13 に Claude が決めました。',
    'そのとき自動の確認は、issue の題と本文を短い断りに替え、書き込みを止めます（[個人情報の取り扱い](./privacy.md)「保存の期間」）。'];
  const KN_EN = ['While applications are paused, the application form is not offered in the list of issue forms. The definition of the form is kept in the repository at `tools/knighting-form.yml`, for when applications reopen. Claude decided this on 2026-11-13',
    'The automatic check then replaces the title and body of the issue with a short note and locks it ([Privacy](./privacy.en.md), "How long data is kept").'];
  function verdict(x) {
    const bad = [];
    let K;
    try { K = load(x[CODE]); } catch (e) { return ['受付のコードが読めない：' + e.message]; }
    /* 一、様式の置き場。 */
    if (K.REOPEN === null && x.__templates.includes('knighting.yml')) bad.push('受付を止めているのに、様式が issue の様式の一覧にある');
    if (K.FORM !== FORM78 || !x[CODE].includes('function requiredOaths(yml = fs.readFileSync(path.join(ROOT, FORM), \'utf8\')) {')) bad.push('自動の確認が、残した様式の定義を読まない');
    const form = x[FORM78] || '';
    if (!/^name: 叙任の願い出$/m.test(form) || !/^labels: \["叙任"\]$/m.test(form) || /2026-11-22/.test(form) || (form.match(/この印のない願い出は受けません/g) || []).length !== 4) bad.push('残した様式の定義');
    if (!/^blank_issues_enabled: false$/m.test(x[CFG])) bad.push('選び場に白紙の issue を置く');
    if (x.__labels.includes('叙任')) bad.push('残る様式が叙任のラベルを付ける');
    if (K.REOPEN === null) for (const f of LINKED) if ((x[f] || '').includes('template=knighting.yml')) bad.push(f + ' が様式へリンクする');
    /* 二、本文の受け取り方と、届いた願い出の扱い（文の上で）。 */
    const wf = x[WF];
    if (/github\.event\.issue\.(body|title)/.test(wf) || !/        env:\n          GITHUB_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}\n/.test(wf)) bad.push('ワークフローが issue の文を環境変数で渡す');
    if (!(K.PAUSE_BODY || '').includes('運営者が残すのは、開いた人のアカウント名と開いた日だけです') || !(K.PAUSE_BODY_EN || '').includes('The operator keeps only the account name') || !(K.PAUSE_TITLE || '').startsWith('叙任の願い出（受付の停止のあいだ）')) bad.push('断りの文');
    /* 三、規程・義務の表・王の正誤表・年表。 */
    for (const s of PRIV_JA) if (!x['policies/privacy.md'].includes(s)) bad.push('個人情報の取り扱い：' + s.slice(0, 24));
    for (const s of PRIV_EN) if (!x['policies/privacy.en.md'].includes(s)) bad.push('英語の個人情報の取り扱い：' + s.slice(0, 24));
    if (x['policies/privacy.md'].includes('叙任の願い出は、GitHub（米国）の公開の issue で受けます。') || x['policies/privacy.en.md'].includes('Applications for knighthood are received as public issues')) bad.push('個人情報の取り扱いに、いまも受けている文が残る');
    for (const s of KN_JA) if (!x['policies/knighting.md'].includes(s)) bad.push('叙任の規程：' + s.slice(0, 24));
    for (const s of KN_EN) if (!x['policies/knighting.en.md'].includes(s)) bad.push('英語の叙任の規程：' + s.slice(0, 24));
    let D = { duties: [] };
    try { D = JSON.parse(x['verification/duties.json']); } catch (e) { bad.push('義務の表が読めない'); }
    const t22 = JSON.parse(x['verification/statutes-texts.json'])['個人情報保護法 第22条'] || '';
    const d22 = D.duties.find((u) => u.law === '個人情報保護法' && u.article === '22') || {};
    if (!d22.quote || !t22.includes(d22.quote) || !d22.quote.includes('利用する必要がなくなったときは、当該個人データを遅滞なく消去するよう努めなければならない。')) bad.push('義務の表の第22条が、取り寄せた条文を引かない');
    if (!(d22.by || []).some((b) => b.file === 'policies/privacy.md' && b.text.includes('題と本文を短い断りに替えて閉じ')) || !(d22.by || []).some((b) => b.file === CODE && b.text === "await github('PATCH', '/issues/' + n, { title: PAUSE_TITLE, body: pauseBody() });")) bad.push('義務の表の第22条が、届いた願い出の扱いに結ばれない');
    for (const u of D.duties) if (u.quote !== undefined) { const t = JSON.parse(x['verification/statutes-texts.json'])[u.law + ' 第' + u.article + '条'] || ''; if (!t.includes(u.quote)) bad.push('義務の表の引用が条文にない：' + u.law + '第' + u.article + '条'); }
    const e40 = row(x['ERRATA.md'], 40), e41 = row(x['ERRATA.md'], 41), f40 = row(x['ERRATA.en.md'], 40), f41 = row(x['ERRATA.en.md'], 41);
    if (!(e40[1] === '2026-11-13' && (e40[3] || '').includes('叙任の願い出は、GitHub（米国）の公開の issue で受けます。') && (e40[4] || '').startsWith('誤りではなく、範囲を改めた。') && /2026-11-13 に Claude が決めました。[^|]*ためです。/.test(e40[4] || '') && e40[6] === '範囲' && e40[7] === 'Insula Finis XVIII')) bad.push('王の正誤表 40');
    if (!(e41[1] === '2026-11-13' && (e41[3] || '').includes('運営者は、当たらないものとして扱う。') && (e41[3] || '').includes('同条が叙任に及ばないものとして扱います') && /2026-11-13 に Claude が決めました。[^|]*ためです。/.test(e41[4] || '') && e41[6] === '法' && e41[7] === 'Insula Legis X')) bad.push('王の正誤表 41');
    if (!(f40[1] === '2026-11-13' && (f40[4] || '').startsWith('Not a mistake; the scope was changed.') && (f40[4] || '').includes('Claude decided this on 2026-11-13') && f40[6] === 'Scope' && f40[7] === 'Insula Finis XVIII')) bad.push('英語の王の正誤表 40');
    if (!(f41[1] === '2026-11-13' && (f41[3] || '').includes('the operator treats it as not falling under it.') && (f41[4] || '').includes('Claude decided this on 2026-11-13') && f41[6] === 'Law' && f41[7] === 'Insula Legis X')) bad.push('英語の王の正誤表 41');
    if (!/^\| 2026-11-13（日本時間） \| 叙任の願い出の受付を止めているあいだ、願い出の様式を issue の様式の一覧から外し[^|]*（王の正誤表 40） \| While applications for knighting are paused, the application form is taken out[^|]*\(King's errata 40\) \|$/m.test(x['README.md'])) bad.push('年表の行（様式）');
    if (!/^\| 2026-11-13（日本時間） \| 適法性の説明と叙任の規程で、条文から決まらない点について[^|]*（王の正誤表 41）。官報の第 48 号に、のちに改めたことを示す注を添える \| [^|]*\(King's errata 41\)\. Gazette No\. 48 gains a note that it was later changed \|$/m.test(x['README.md'])) bad.push('年表の行（立場と注）');
    /* 第 48 号の注：README の行は文を変えずに注を添え、鍵と号は動かず、注の号は改めた行の号。生成したどの面にも注がある。 */
    const ledger = JSON.parse(x['verification/gazette-numbers.json']);
    const keys = Object.keys(B.LATER);
    if (!(keys.length === 1 && keys[0] === 'T:2026-11-12:d137857349df' && ledger[keys[0]] === 48 && ledger[B.LATER[keys[0]]] === 71)) bad.push('のちに改めた号の鍵と号');
    const tl = x['README.md'].split('\n').filter((l) => /^\| \d{4}-\d{2}-\d{2}/.test(l)).map(cells);
    const noted = tl.filter((r) => B.LATER_JA.test(r[1]) || B.LATER_EN.test(r[2]));
    const r48 = noted[0] || [];
    if (noted.length !== 1 || !(r48[1] || '').endsWith('ひとりでに受付に戻る' + NOTE_JA) || !(r48[2] || '').endsWith('at 00:00 on 2026-11-22' + NOTE_EN)
      || B.timelineKey(r48[0].slice(0, 10), r48[1].replace(B.LATER_JA, '')) !== keys[0]) bad.push('README の年表の第 48 号の行と注');
    const t71 = tl.find((r) => B.timelineKey(r[0].slice(0, 10), r[1]) === B.LATER[keys[0]]);
    if (!t71 || !t71[1].startsWith('叙任の願い出の受付の停止を、2026-11-22 0 時（日本時間）からも続ける。')) bad.push('注の指す号が、停止を続ける号でない');
    /* 日本語の面は日本語の注を、英語の面は英語の注を、README から作るトップの頁と llms-full.txt は両方を持つ（年表の行は日本語と英語の欄を持つ）。 */
    for (const f of SURF) { const t = x[f] || '', both = f === 'site/index.html' || f === 'site/llms-full.txt'; if ((!f.endsWith('.en.html') && !t.includes(NOTE_JA)) || ((both || f.endsWith('.en.html')) && !t.includes(NOTE_EN))) bad.push(f + ' に第 48 号の注がない'); }
    /* 記録の節。 */
    const a = x[AUD], i = a.indexOf('\n## 2026-11-13：十四度目の見落とし\n'), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5), sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    for (const h of ['\n### 様式を閉じ、届いたものを残さない\n', '\n### 条文から決まらず、受付を止めている点\n', '\n### 官報の第 48 号\n', '\n### 確かめ直した表\n', '\n### 検査\n']) if (!sec.includes(h)) bad.push('記録の節がない：' + h.trim());
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map(cells);
    if (rows.length < 10 || !rows.every((y) => y.length === 6 && KINDS78.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [])[1]);
    if (!KINDS78.filter((k) => rows.some((y) => y[4] === k)).every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    if ((sec.match(/2026-11-13 に Claude が決めました。/g) || []).length < 3 || !sec.includes('届いた願い出のうち、アカウント名と開いた日のほかを、運営者の記録として残さないためです。')) bad.push('記録に、決めた者と理由がない');
    if (!sec.includes('「' + (/^（[^）]+） 第二十二条 (.+)$/.exec(t22) || [])[1] + '」')) bad.push('記録の第22条の引用が、取り寄せた条文と違う');
    if (!sec.includes('検査 63 は README の年表の行を数えておらず、第 48 号の行が残っていました。その文は誤りでした。')) bad.push('記録が、検査 63 の前の文が誤りだったと書かない');
    if (!sec.includes('この節も、弁護士の確認は受けていません。') || /弁護士(が|の)(確かめ|確認し)(た|まし)/.test(sec)) bad.push('記録の弁護士の文');
    return bad;
  }
  const real = Object.fromEntries([...new Set(files)].map((f) => [f, read(f)]));
  real.__templates = fs.readdirSync(path.join(ROOT, TPL));
  real.__labels = real.__templates.filter((f) => f !== 'config.yml').flatMap((f) => JSON.parse((/^labels: (\[.*\])$/m.exec(read(TPL + '/' + f)) || [, '[]'])[1]));
  const bad = verdict(real);
  ok('受付を止めているあいだ、叙任の願い出の様式は issue の様式の一覧になく（定義は ' + FORM78 + '）、選び場に白紙の issue を置かず、頁は様式へリンクしない。個人情報の取り扱い・叙任の規程・義務の表の第22条・王の正誤表 40 と 41・年表・第 48 号の注・記録の節がそろう（日本語と英語）', bad.length === 0, bad.slice(0, 6).join(' / '));
  /* 自動の確認を、作りものの出来事と GitHub の API の代わりで動かす。本物の issue には触れず、外へは何も送らない。 */
  const HARNESS = "const fs = require('fs');" +
    "const src = fs.readFileSync(process.env.K78_SRC, 'utf8'); const m = { exports: {} };" +
    "new Function('require', 'module', 'exports', '__dirname', src.replace(/^#!.*\\n/, ''))(require, m, m.exports, process.env.K78_DIR);" +
    "const calls = []; globalThis.fetch = async (url, o) => { calls.push({ method: o.method, path: String(url).replace(/^https:\\/\\/api\\.github\\.com\\/repos\\/[^/]+\\/[^/]+/, ''), body: o.body ? JSON.parse(o.body) : null });" +
    "  return { ok: true, status: o.method === 'PUT' ? 204 : 200, json: async () => (o.method === 'GET' ? [] : {}) }; };" +
    "const log = []; const out = console.log; console.log = (...a) => log.push(a.join(' '));" +
    "m.exports.main().then(() => out(JSON.stringify({ calls, log })), (e) => out(JSON.stringify({ calls, log, error: e.message })));";
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nusquama-78-'));
  const K0 = require('../tools/knighting.js');
  const oaths = K0.requiredOaths();
  const BODY = '### 訂正への公開のリンク\n\nhttps://example.org/fix-MARK-BODY\n\n### 何を誤り、どう正したか\n\n自分の記事の年を誤り、正誤表で正しました。MARK-BODY\n\n### 誓い\n\n' + oaths.map((o) => '- [X] ' + o).join('\n') + '\n';
  let seq = 0;
  function run(src, opened) {
    const sp = path.join(tmp, 'k' + (++seq) + '.js'), ev = path.join(tmp, 'e' + seq + '.json');
    fs.writeFileSync(sp, src);
    fs.writeFileSync(ev, JSON.stringify({ action: 'opened', issue: { number: 7, created_at: opened, title: '叙任：MARK-TITLE', body: BODY, labels: [{ name: '叙任' }] } }));
    const r = spawnSync(process.execPath, ['-e', HARNESS], { encoding: 'utf8', timeout: 20000,
      env: Object.assign({}, process.env, { K78_SRC: sp, K78_DIR: path.join(ROOT, 'tools'), GITHUB_EVENT_PATH: ev, GITHUB_TOKEN: 'test', GITHUB_REPOSITORY: 'example/example', ISSUE_BODY: 'MARK-ENV', ISSUE_NUMBER: '9', ISSUE_CREATED_AT: '2026-11-01T00:00:00Z' }) });
    try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch (e) { return { calls: [], log: [], error: 'no output: ' + (r.stderr || '').slice(0, 200) }; }
  }
  function behaviour(src) {
    const bad = [];
    let K;
    try { K = load(src); } catch (e) { return ['受付のコードが読めない']; }
    const leak = (r) => JSON.stringify(r.calls.map((c) => c.body)).match(/MARK-(BODY|TITLE|ENV)/) || r.log.join('\n').match(/MARK-(BODY|TITLE|ENV)/);
    /* 停止のあいだ（2026-11-30）：停止を書き、題と本文を断りに替え、閉じて、書き込みを止める。中身をどこにも送らず、記録に写さない。 */
    const p = run(src, '2026-11-30T00:00:00+09:00');
    const has = (m, pth, test) => p.calls.some((c) => c.method === m && c.path === pth && test(c.body || {}));
    if (p.error) bad.push('停止のあいだに動かない：' + p.error);
    if (!has('POST', '/issues/7/comments', (b) => b.body === K.pauseComment())) bad.push('停止のコメントを書かない');
    if (!has('PATCH', '/issues/7', (b) => b.title === K.PAUSE_TITLE && b.body === K.pauseBody())) bad.push('題と本文を断りに替えない');
    if (!has('PATCH', '/issues/7', (b) => b.state === 'closed' && b.state_reason === 'not_planned')) bad.push('閉じない');
    if (!has('PUT', '/issues/7/lock', (b) => b.lock_reason === 'resolved')) bad.push('書き込みを止めない');
    if (p.calls.some((c) => !/^\/issues\/7(\/|$)/.test(c.path))) bad.push('出来事のファイルの番号でない issue に書く');
    if (leak(p)) bad.push('停止のあいだに、届いた中身を送るか記録に写す');
    /* 停止の前（2026-11-11）：様式を確かめてコメントするだけで、題と本文を替えず、閉じない。本文は出来事のファイルから読む。 */
    const q = run(src, '2026-11-11T12:00:00+09:00');
    const c = q.calls.find((x2) => x2.method === 'POST' && x2.path === '/issues/7/comments');
    if (q.error || !c || !c.body.body.includes('様式は整っています。')) bad.push('停止の前に、出来事のファイルの本文で確かめない');
    if (q.calls.some((x2) => x2.method !== 'GET' && x2.method !== 'POST')) bad.push('停止の前に、題と本文を替えるか閉じる');
    if (leak(q)) bad.push('停止の前に、届いた中身を記録に写す');
    return bad;
  }
  const src0 = read(CODE);
  const bb = behaviour(src0);
  ok('自動の確認に作りものの出来事を渡すと、停止のあいだ（2026-11-30）は停止を書き、題と本文を断りに替え、閉じて書き込みを止め、中身をどこにも送らず記録にも写さない。停止の前（2026-11-11）は出来事のファイルの本文で様式を確かめるだけ', bb.length === 0, bb.join(' / '));
  const bm = (a1, b1) => src0.replace(a1, b1);
  const behaviourBreaks = [
    ['題と本文を替えない', bm("    await github('PATCH', '/issues/' + n, { title: PAUSE_TITLE, body: pauseBody() });\n", '')],
    ['書き込みを止めない', bm("    await github('PUT', '/issues/' + n + '/lock', { lock_reason: 'resolved' });\n", '')],
    ['本文を環境変数から読む', bm('const form = parse(issue.body);', 'const form = parse(process.env.ISSUE_BODY);')],
    ['番号を環境変数から読む', bm('const n = issue.number;', 'const n = process.env.ISSUE_NUMBER;')],
    ['本文を記録に写す', bm("  const form = parse(issue.body);", "  console.log(issue.body);\n  const form = parse(issue.body);")],
    ['停止のあいだの断りに環境変数の本文を写す', bm('${PAUSE_BODY}\n', '${PAUSE_BODY}\n${process.env.ISSUE_BODY}\n')],
  ];
  const bcaught = behaviourBreaks.filter(([, y]) => { try { return behaviour(y).length > 0; } catch (e) { return true; } }).map(([n]) => n);
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* 一時のファイルが消せなくても、検査の結果は変わらない */ }
  const mut = (f, a1, b1) => Object.assign({}, real, { [f]: real[f].replace(a1, b1) });
  const breaks = [
    ['様式を issue の様式の一覧に戻す', Object.assign({}, real, { __templates: real.__templates.concat(['knighting.yml']) })],
    ['残る様式に叙任のラベルを付ける', Object.assign({}, real, { __labels: real.__labels.concat(['叙任']) })],
    ['選び場に白紙の issue を置く', mut(CFG, 'blank_issues_enabled: false', 'blank_issues_enabled: true')],
    ['残した様式の印に日付を戻す', mut(FORM78, 'イタリアの国籍を持っていません（ほかの国籍と重ねて持つ場合も含みます。この印のない', 'イタリアの国籍を持っていません（ほかの国籍と重ねて持つ場合も含みます。2026-11-22 から、この印のない')],
    ['生成した頁に様式へのリンクを戻す', mut('site/policies/knighting.html', '叙任の願い出の様式で issue を開く', '<a href="https://github.com/cpsbvbng26-dotcom/nusquama/issues/new?template=knighting.yml">叙任の願い出</a>の様式で issue を開く')],
    ['ワークフローに本文の環境変数を戻す', mut(WF, '          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}', '          ISSUE_BODY: ${{ github.event.issue.body }}\n          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}')],
    ['自動の確認が様式の一覧から読む', mut(CODE, "const FORM = path.join('tools', 'knighting-form.yml');", "const FORM = path.join('.github', 'ISSUE_TEMPLATE', 'knighting.yml');")],
    ['個人情報の取り扱いを、いまも受けている文に戻す', mut('policies/privacy.md', '叙任の願い出は、GitHub（米国）の公開の issue で受けるものでした。', '叙任の願い出は、GitHub（米国）の公開の issue で受けます。')],
    ['英語の個人情報の取り扱いから届いた願い出の扱いを外す', mut('policies/privacy.en.md', 'The operator copies nothing of what arrived to the roll or anywhere else.', '')],
    ['個人情報の取り扱いから実行の記録の文を外す', mut('policies/privacy.md', '自動の確認は、issue の本文を実行の記録（GitHub Actions のログ）に写しません。', '')],
    ['叙任の規程から様式を置かない文を外す', mut('policies/knighting.md', '受付を止めているあいだは、叙任の願い出の様式を、issue の様式の一覧に置きません。', '')],
    ['義務の表の第22条の引用を変える', mut('verification/duties.json', '遅滞なく消去するよう努めなければならない。', '速やかに消去しなければならない。')],
    ['王の正誤表 40 の分類を変える', mut('ERRATA.md', '| 範囲 | Insula Finis XVIII |', '| 事実 | Insula Finis XVIII |')],
    ['英語の王の正誤表 41 から決めた者を外す', mut('ERRATA.en.md', 'Claude decided this on 2026-11-13, so that the pages state no position firmer than the review supports.', 'The pages were changed.')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 叙任の願い出の受付を止めているあいだ、', '| 2026-11-13（日本時間） | 受付を止めているあいだ、')],
    ['README の第 48 号の注の号を変える', mut('README.md', 'ひとりでに受付に戻る（のちに改めた：第 71 号）', 'ひとりでに受付に戻る（のちに改めた：第 72 号）')],
    ['ほかの年表の行に注を足す', mut('README.md', '交流の規程を定める |', '交流の規程を定める（のちに改めた：第 71 号） |')],
    ['llms-full.txt から第 48 号の注を外す', mut('site/llms-full.txt', NOTE_JA, '')],
    ['英語の一号ごとの頁から注を外す', mut('site/gazette/48.en.html', NOTE_EN, '')],
    ['記録の判定の数を変える', mut(AUD, '判定は、誤り 1 件、根拠不足 5 件、漏れ 4 件、表現 3 件、問題なし 1 件で、合わせて 14 件です。', '判定は、誤り 1 件、根拠不足 5 件、漏れ 4 件、表現 3 件、問題なし 1 件で、合わせて 13 件です。')],
    ['記録の第22条の引用を変える', mut(AUD, '「個人情報取扱事業者は、利用目的の達成に必要な範囲内において、', '「個人情報取扱事業者は、')],
    ['記録から検査 63 の誤りの文を外す', mut(AUD, 'その文は誤りでした。記録なので改めず、ここに書きます。\n検査 63 は、README', '記録なので改めず、ここに書きます。\n検査 63 は、README')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-13：十五度目の見落とし', '\n## 2026-11-13：十五度目の見落とし')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([n]) => n);
  ok('壊して確かめる：様式を一覧に戻す・ラベル・白紙の issue・様式の印の日付・様式へのリンク・本文の環境変数・様式の読み先・個人情報の取り扱い（日本語と英語）・叙任の規程・義務の表の引用・王の正誤表・年表・第 48 号の注・記録の件数と引用と文、のどれでも落ちる（'
    + caught.length + ' / ' + breaks.length + '）。自動の確認から題と本文の差し替え・書き込みの停止を外す・本文や番号を環境変数から読む・本文を記録や断りに写す、のどれでも落ちる（' + bcaught.length + ' / ' + behaviourBreaks.length + '）',
    caught.length === breaks.length && bcaught.length === behaviourBreaks.length, breaks.filter(([n]) => !caught.includes(n)).concat(behaviourBreaks.filter(([n]) => !bcaught.includes(n))).map(([n]) => n).join(' / '));
}
console.log('\n79. 様式を通らずに開かれた issue、称号を使う場所、GDPR の代理人、王の正誤表の「のちに改めた」の注（2026-11-13）');
{
  /* 2026-11-13 に Claude が決めた（点検の記録「2026-11-13：十五度目の見落とし」）。
   * 一、様式の設定は GitHub の画面の選び場を定めるだけで、ほかの道で開かれる issue を止めるかは確かめていない。自動の確認はどの issue でも動き、
   *     受付の停止のあいだに開かれ、題か本文に叙任の願い出の様式の目印を持つラベルのない issue も、ラベルの付いた願い出と同じに扱う。
   *     ほかの issue には何もしない。作りものの出来事と、GitHub の API の代わりを渡して、自動の確認をそのまま動かして確かめる（本物の issue には触れない）。
   * 二、1951 年法律第178号第8条の使う者の罰は、使う場所を書かない。頁は、イタリアの外で使う国民に及ぶとも及ばないとも書かず、除外は運営者の決めと書く。
   * 三、GDPR の代理人は、第27条第2項 (a) に拠らず、第 3 条第 2 項についての考えと、指名していないことだけを書く。第 1 項は取り寄せた文のとおりに引く。
   * 四、王の正誤表と年表で、2026-11-22 に受付に戻ると告げる文を持つ行は、どれも「のちに改めた」の注を持ち、注を持つのはその行だけ。生成したどの面にも注がある。
   * 王の正誤表 42〜44、年表、記録の節（表・件数・引用・決めた者・弁護士の文）もそろう。確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const { spawnSync } = require('child_process');
  const AUD = 'docs/legal-audit-2026-11-12.md', CODE = 'tools/knighting.js', WF = '.github/workflows/knighting.yml', SRC = 'verification/sources.json';
  const KINDS79 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const cells = (l) => l.replace(/^\| | \|$/g, '').split(' | ');
  const tableOf = (t) => t.split('\n').filter((l) => /^\| \d+ \|/.test(l)).map(cells);
  const row = (t, n) => cells(t.split('\n').find((l) => l.startsWith('| ' + n + ' | ')) || '');
  const P = JSON.parse(read(SRC)).sources;
  const Q8 = "quando il conferimento delle onorificenze, decorazioni o distinzioni sia avvenuto all'estero";
  const Q27 = 'Where Article 3(2) applies, the controller or the processor shall designate in writing a representative in the Union.';
  const REQ_JA = ['GitHub の画面で issue を開くときは、様式だけを選べるようにしてあります（白紙の issue は、リポジトリに書き込める人の画面にだけ出ます）。',
    'GitHub の API など、ほかの道で開かれた issue は、運営者が読みます。ただし、叙任の願い出の受付を止めているあいだに開かれ、題か本文に叙任の願い出の様式の見出しや印を持つ issue は、叙任の願い出と同じに扱います'];
  const REQ_EN = ["When an issue is opened on GitHub's web pages, only the forms are offered (a blank issue appears only to those who can write to the repository).",
    "An issue opened another way, such as through GitHub's API, is read by the operator. However, an issue opened while applications for knighting are paused, whose title or body carries the headings or boxes of the application form for knighthood, is handled in the same way as an application"];
  const KN_JA = ['叙任のラベルのない issue でも、このあいだに開かれ、題か本文に願い出の様式の見出しや印を持つものは、同じに扱います。',
    '同条の終わりの段落が国外として挙げるのは、授けた場所（「' + Q8 + '」）だけです。称号を使う場所は書いていません。イタリアの外で称号を使うイタリアの国民にこの罰が及ぶかは、取り寄せた条文からは決まりません。',
    'イタリアの国籍を持つ人を除くのは、運営者の決めです。この決めは願い出る人を除くだけで、同条がどこまで及ぶかを述べるものではありません。'];
  const KN_EN = ['An issue without the knighting label is handled in the same way if it was opened during the pause and its title or body carries the headings or boxes of the application form',
    'The place the last paragraph of the article names as abroad is only the place of conferral ("' + Q8 + '"). It says nothing of the place where the title is used. Whether that penalty reaches an Italian national who uses the title outside Italy is not settled by the fetched texts.',
    "Excluding people who hold Italian nationality is the operator's own rule. It only excludes applicants, and says nothing about how far the article reaches."];
  const LEG_JA = ['同条の終わりの段落が国外として挙げるのは授けた場所で、使う場所は書いていない。イタリアの外で使う国民に使う者の罰が及ぶかは、取り寄せた条文からは決まらない。除くのは運営者の決めで、同条の及ぶ範囲を述べるものではない。',
    'GDPR 第27条は、第 1 項で「' + Q27 + '」と定める。', '運営者は、GDPR が第 3 条第 2 項によってヌスクァマに及ぶとは考えない。代理人は指名していない。2026-11-12 に Claude が決めました。同条第 2 項 (a) の例外には拠らない。'];
  const LEG_EN = ['The last paragraph of the article names as abroad only the place of conferral, not the place of use. Whether the penalty for use reaches a national who uses the title outside Italy is not settled by the fetched texts.',
    'Article 27(1) of the GDPR says: "' + Q27 + '"', 'The operator does not consider that the GDPR reaches Nusquama under Article 3(2), and has designated no representative in the EU. Claude decided this on 2026-11-12. The exception in paragraph 2(a) of that Article is not relied on.'];
  const OLD = { 'policies/requests.md': ['様式を使わない issue は開けないようにしてあります。'], 'policies/requests.en.md': ['Issues cannot be opened without a form.'],
    'policies/knighting.md': ['国外で授けた称号を使ったイタリアの国民には、この罰が及びます。'], 'policies/knighting.en.md': ['That penalty reaches an Italian national who uses a title conferred abroad.'],
    'policies/legality.md': ['国外で授けた称号を使ったイタリアの国民に及ぶ', '第 2 項 (a) に当たると考え', '指名の義務がない（同条の第 2 項 (a)）'],
    'policies/legality.en.md': ["penalty for use reaches an Italian national", 'to fall under paragraph 2(a)', 'That duty does not apply to processing that is occasional'] };
  /* 四、2026-11-22 に受付に戻ると告げる文。「〜していた」「続ける」「読めた」のように、改めたことや前の文を述べる文は数えない。 */
  const ANN_JA = [/2026-11-22[^。]*(?:受付に戻|ひとりでに)/, /2026-11-22 0 時(?:（日本時間）)?(?:より前は|まで)[^。]*(?:受け|止め)/, /受付は 2026-11-22[^。]*まで止め/];
  const NOT_JA = /ていた|形だった|続け|戻らない|読め|置かない|改めた|終わる形/;
  const ANN_EN = [/until 00:00 on 2026-11-22/, /paused until (?:00:00 on )?2026-11-22/, /\b(?:resum|reopen)\w*[^.]*2026-11-22/, /2026-11-22[^.]*\b(?:resum|reopen)/];
  const NOT_EN = /\bwas set\b|\bcontinues\b|\bhad been\b|\bread as\b|\bearlier plan\b|\bno longer\b|\bmerely because\b|\bnot reopen/;
  const NOTE_JA = /（のちに改めた：正誤 \d+・第 \d+ 号）$/, NOTE_EN = / \(Later changed: erratum \d+, No\. \d+\)$/;
  const announces = (ja, en) => ja.replace(NOTE_JA, '').replace(B.LATER_JA, '').split('。').some((s) => ANN_JA.some((r) => r.test(s)) && !NOT_JA.test(s))
    || en.replace(NOTE_EN, '').replace(B.LATER_EN, '').split(/(?<=\.) /).some((s) => ANN_EN.some((r) => r.test(s)) && !NOT_EN.test(s));
  const SURF = (n) => ['site/errata/' + n + '.html', 'site/errata/' + n + '.en.html', 'site/errata.html', 'site/errata.en.html', 'site/errata.xml', 'site/llms-full.txt'];
  const files = [AUD, CODE, WF, SRC, 'README.md', 'ERRATA.md', 'ERRATA.en.md', 'verification/duties.json', 'verification/gazette-numbers.json', '.github/ISSUE_TEMPLATE/config.yml'].concat(Object.keys(OLD))
    .concat(Object.keys(B.ERRATA_LATER).flatMap(SURF));
  const load = (src) => { const m = { exports: {} }; new Function('require', 'module', 'exports', '__dirname', src.replace(/^#!.*\n/, ''))(require, m, m.exports, path.join(ROOT, 'tools')); return m.exports; };
  function verdict(x) {
    const bad = [];
    /* 一（文の上で）：ワークフローはどの issue でも動き、ラベルで絞らない。自動の確認がラベルと様式の目印で決める。 */
    const wf = x[WF];
    if (!/^on:\n  issues:\n    types: \[opened, edited, reopened\]\n/m.test(wf) || /^\s+if:/m.test(wf) || /github\.event\.issue\.(body|title)/.test(wf)) bad.push('ワークフローが、ラベルで仕事を絞るか、issue の文を渡す');
    let K;
    try { K = load(x[CODE]); } catch (e) { return bad.concat(['受付のコードが読めない：' + e.message]); }
    const m = K.formMarkers ? K.formMarkers() : { titles: [], headings: [], oaths: [] };
    if (!(m.titles.includes('叙任：') && ['### 訂正への公開のリンク', '### 何を誤り、どう正したか', '### 誓い'].every((h) => m.headings.includes(h)) && m.oaths.length === K.requiredOaths().length + K.DATED.length + 2 && m.oaths.some((o) => o.startsWith(K.DOCUMENT + '。')) && m.oaths.some((o) => o.startsWith(K.MEETING + '。')))) bad.push('様式の目印を、残した様式の定義から取らない');
    if (!/^blank_issues_enabled: false$/m.test(x['.github/ISSUE_TEMPLATE/config.yml'])) bad.push('選び場に白紙の issue を置く');
    for (const s of REQ_JA) if (!x['policies/requests.md'].includes(s)) bad.push('求めの規程：' + s.slice(0, 24));
    for (const s of REQ_EN) if (!x['policies/requests.en.md'].includes(s)) bad.push('英語の求めの規程：' + s.slice(0, 24));
    let D = { duties: [] };
    try { D = JSON.parse(x['verification/duties.json']); } catch (e) { bad.push('義務の表が読めない'); }
    const d37 = D.duties.find((u) => u.law === '個人情報保護法' && u.article === '37' && u.paragraph === '1') || {};
    if (!(d37.by || []).some((b) => b.file === 'policies/requests.md' && b.text === REQ_JA[0])) bad.push('義務の表の第37条第1項が、改めた文に結ばれない');
    /* 二と三：規程の文。 */
    for (const s of KN_JA) if (!x['policies/knighting.md'].includes(s)) bad.push('叙任の規程：' + s.slice(0, 24));
    for (const s of KN_EN) if (!x['policies/knighting.en.md'].includes(s)) bad.push('英語の叙任の規程：' + s.slice(0, 24));
    for (const s of LEG_JA) if (!x['policies/legality.md'].includes(s)) bad.push('適法性の説明：' + s.slice(0, 24));
    for (const s of LEG_EN) if (!x['policies/legality.en.md'].includes(s)) bad.push('英語の適法性の説明：' + s.slice(0, 24));
    for (const [f, list] of Object.entries(OLD)) for (const o of list) if (x[f].includes(o)) bad.push(f + ' に前の文：' + o.slice(0, 24));
    const S = JSON.parse(x[SRC]).sources;
    if (!(S['イタリア 1951 年法律第178号 第8条'] || {}).quote.includes(Q8) || !(S['GDPR 第27条'] || {}).quote.startsWith('1. ' + Q27 + ' 2.')) bad.push('引いた文が、取り寄せた文にない');
    /* 四：「のちに改めた」の注。 */
    const ledger = JSON.parse(x['verification/gazette-numbers.json']);
    const later = x.__later;
    const note = (n, en) => { const y = later[n]; return !y || !ledger[y.key] ? '' : en ? ' (Later changed: erratum ' + y.erratum + ', No. ' + ledger[y.key] + ')' : '（のちに改めた：正誤 ' + y.erratum + '・第 ' + ledger[y.key] + ' 号）'; };
    const ja = tableOf(x['ERRATA.md']), en = tableOf(x['ERRATA.en.md']);
    for (const r of ja) {
      const n = r[0], f = en.find((y) => y[0] === n) || [], want = announces(r[4] || '', f[4] || '');
      if (want && !later[n]) bad.push('王の正誤表 ' + n + ' は 2026-11-22 に受付に戻ると告げるのに、注の決めがない');
      if (!want && later[n]) bad.push('王の正誤表 ' + n + ' は告げていないのに、注の決めがある');
      const hj = (NOTE_JA.exec(r[4] || '') || [''])[0], he = (NOTE_EN.exec(f[4] || '') || [''])[0];
      if (hj !== note(n) || he !== note(n, true)) bad.push('王の正誤表 ' + n + ' の注（日本語と英語）');
      if (later[n] && later[n].erratum !== 37) bad.push('王の正誤表 ' + n + ' の注が、停止を続けた正誤 37 を指さない');
      if (later[n]) for (const g of SURF(n)) { const t = x[g] || ''; const wantJ = !/\.en\.html$/.test(g), wantE = /\.en\.html$/.test(g) || g === 'site/llms-full.txt'; if ((wantJ && !t.includes(note(n))) || (wantE && !t.includes(note(n, true).trim()))) bad.push(g + ' に王の正誤表 ' + n + ' の注がない'); }
    }
    if (!Object.values(later).every((y) => ledger[y.key] === 71)) bad.push('注の号が第 71 号でない');
    /* 行をまとめて載せる面は、注を持つ行の数だけ注を持つ。 */
    const count = (t, s) => (s ? t.split(s).length - 1 : 0), nj = Object.keys(later).map((n) => note(n)), ne = Object.keys(later).map((n) => note(n, true).trim());
    for (const [g, ja2, en2] of [['site/errata.html', true, false], ['site/errata.en.html', false, true], ['site/errata.xml', true, false], ['site/llms-full.txt', true, true]]) {
      const t = x[g] || '';
      const short = (list) => [...new Set(list)].some((y) => count(t, y) < list.filter((z) => z === y).length);
      if ((ja2 && short(nj)) || (en2 && short(ne))) bad.push(g + ' の注が、注を持つ行の数より少ない');
    }
    const tl = x['README.md'].split('\n').filter((l) => /^\| \d{4}-\d{2}-\d{2}/.test(l)).map(cells);
    for (const r of tl) {
      const has = B.LATER_JA.test(r[1]) && B.LATER_EN.test(r[2] || '');
      if (announces(r[1], r[2] || '') !== has) bad.push('年表の ' + r[0] + ' の行：告げることと注が合わない：' + r[1].slice(0, 30));
    }
    /* 王の正誤表 42〜44 と年表。 */
    const e42 = row(x['ERRATA.md'], 42), e43 = row(x['ERRATA.md'], 43), e44 = row(x['ERRATA.md'], 44), f42 = row(x['ERRATA.en.md'], 42), f43 = row(x['ERRATA.en.md'], 43), f44 = row(x['ERRATA.en.md'], 44);
    const dec = /2026-11-13 に Claude が決めました。[^|]*ためです。/;
    if (!(e42[1] === '2026-11-13' && e42[3] === '様式を使わない issue は開けないようにしてあります。' && dec.test(e42[4] || '') && e42[6] === '事実' && e42[7] === 'Insula Facti IX')) bad.push('王の正誤表 42');
    if (!(e43[1] === '2026-11-13' && (e43[3] || '').includes('国外で授けた称号を使ったイタリアの国民には、この罰が及びます。') && (e43[4] || '').includes(Q8) && dec.test(e43[4] || '') && e43[6] === '法' && e43[7] === 'Insula Legis XI')) bad.push('王の正誤表 43');
    if (!(e44[1] === '2026-11-13' && (e44[3] || '').includes('第 2 項 (a) に当たると考え') && dec.test(e44[4] || '') && e44[6] === '法' && e44[7] === 'Insula Legis XII')) bad.push('王の正誤表 44');
    if (!(f42[3] === '"Issues cannot be opened without a form."' && (f42[4] || '').includes('Claude decided this on 2026-11-13') && f42[6] === 'Fact' && f42[7] === 'Insula Facti IX')) bad.push('英語の王の正誤表 42');
    if (!((f43[4] || '').includes(Q8) && (f43[4] || '').includes('Claude decided this on 2026-11-13') && f43[6] === 'Law' && f43[7] === 'Insula Legis XI')) bad.push('英語の王の正誤表 43');
    if (!((f44[3] || '').includes('fall under paragraph 2(a)') && (f44[4] || '').includes('Claude decided this on 2026-11-13') && f44[6] === 'Law' && f44[7] === 'Insula Legis XII')) bad.push('英語の王の正誤表 44');
    if (!/^\| 2026-11-13（日本時間） \| 削除・訂正・辞退の求めの、様式を使わない issue は開けないとした文を、[^|]*（王の正誤表 42・43・44）。王の正誤表 25・26・30・33・34 に、のちに改めたことを示す注を添える \| [^|]*\(King's errata 42, 43 and 44\)\. King's errata 25, 26, 30, 33 and 34 gain a note that they were later changed \|$/m.test(x['README.md'])) bad.push('年表の行');
    /* 記録の節。 */
    const a = x[AUD], i = a.indexOf('\n## 2026-11-13：十五度目の見落とし\n'), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5), sec = i < 0 ? '' : a.slice(i, j < 0 ? undefined : j);
    for (const h of ['\n### 様式を通らずに開かれる issue\n', '\n### 1951 年法律第178号第8条の、称号を使う場所\n', '\n### 条文から決まらず、受付を止めている点（足したもの）\n', '\n### GDPR の代理人\n', '\n### 王の正誤表の注\n', '\n### 確かめ直した表\n', '\n### 検査\n']) if (!sec.includes(h)) bad.push('記録の節がない：' + h.trim());
    const t0 = sec.indexOf('\n| 箇所 | 法令と条 | 要件 | 事実 | 判定 | 対応 |\n| --- | --- | --- | --- | --- | --- |\n');
    const rows = t0 < 0 ? [] : sec.slice(t0 + 1).split('\n\n')[0].split('\n').slice(2).map(cells);
    if (rows.length < 10 || !rows.every((y) => y.length === 6 && KINDS79.includes(y[4]))) bad.push('記録の表の形');
    const said = (k) => Number((new RegExp(k + ' (\\d+) 件').exec(sec) || [])[1] || 0);
    if (!KINDS79.every((k) => said(k) === rows.filter((y) => y[4] === k).length) || Number((/合わせて (\d+) 件です。/.exec(sec) || [])[1]) !== rows.length) bad.push('記録の表の件数');
    const have = new Set(JSON.parse(read('verification/statutes.json')).statutes.map((e) => e.name + '第' + e.article.replace('_', 'の') + '条'));
    for (const y of rows) if (!y[1].startsWith('なし')) for (const piece of y[1].split('、')) if (!S[piece] && !have.has(piece)) bad.push('表の条が一次資料の表にも見張りの表にもない：' + piece);
    for (const [k, v] of [['十四度目の見落としの節「確かめ直した表」の `.github/ISSUE_TEMPLATE/config.yml` の行', '誤り'], ['「判定の表」の「同（GDPR の代理人）」の行', '誤り'], ['「決めたこと」の「GDPR の代理人は、指名しません。」の段落', '誤り']]) if (!rows.some((y) => y[0] === k && y[4] === v)) bad.push('前の行が誤りだったと書いていない：' + k.slice(0, 20));
    const quotes = [...sec.matchAll(/<!-- 原文 (.+?) -->\n> (.+)\n/g)];
    if (!['イタリア 1951 年法律第178号 第8条', 'GDPR 第3条第2項', 'GDPR 第27条'].every((k) => quotes.some((y) => y[1] === k))) bad.push('取り寄せた文を記録に引いていない');
    for (const [, k, q] of quotes) if (!S[k] || S[k].quote !== q) bad.push('記録の引用が取り寄せた文と違う：' + k);
    if ((sec.match(/2026-11-13 に Claude が決めました。/g) || []).length < 4 || !sec.includes('（未確認）') || !sec.includes('f43b00c616d7ec50cb5f1eb6f97b880766bc7118e1cadb8f3f7f49f21ef1d046')) bad.push('記録に、決めた者・未確認・取り寄せた文の値がない');
    if (!sec.includes('この節も、弁護士の確認は受けていません。') || /弁護士(が|の)(確かめ|確認し)(た|まし)/.test(sec)) bad.push('記録の弁護士の文');
    return bad;
  }
  const real = Object.fromEntries([...new Set(files)].map((f) => [f, read(f)]));
  real.__later = B.ERRATA_LATER;
  const bad = verdict(real).concat(B.errataLaterProblems().map((s) => 'build.js：' + s));
  ok('求めの規程・叙任の規程・適法性の説明（日本語と英語）・義務の表が、様式を通らずに開かれた issue の扱い、称号を使う場所、GDPR の代理人を改めた形で持ち、前の文が残らない。2026-11-22 に受付に戻ると告げる王の正誤表と年表の行（王の正誤表 '
    + Object.keys(B.ERRATA_LATER).join('・') + '、年表の 1 行）はどれも注を持ち、注は生成したどの面にもある。王の正誤表 42〜44・年表・記録の節がそろう', bad.length === 0, bad.slice(0, 6).join(' / '));
  /* 一（動かして）：作りものの出来事と GitHub の API の代わりで、自動の確認をそのまま動かす。本物の issue には触れず、外へは何も送らない。 */
  const HARNESS = "const fs = require('fs');" +
    "const src = fs.readFileSync(process.env.K79_SRC, 'utf8'); const m = { exports: {} };" +
    "new Function('require', 'module', 'exports', '__dirname', src.replace(/^#!.*\\n/, ''))(require, m, m.exports, process.env.K79_DIR);" +
    "const calls = []; globalThis.fetch = async (url, o) => { calls.push({ method: o.method, path: String(url).replace(/^https:\\/\\/api\\.github\\.com\\/repos\\/[^/]+\\/[^/]+/, ''), body: o.body ? JSON.parse(o.body) : null });" +
    "  return { ok: true, status: o.method === 'PUT' ? 204 : 200, json: async () => (o.method === 'GET' ? [] : {}) }; };" +
    "const log = []; const out = console.log; console.log = (...a) => log.push(a.join(' '));" +
    "m.exports.main().then(() => out(JSON.stringify({ calls, log })), (e) => out(JSON.stringify({ calls, log, error: e.message })));";
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nusquama-79-'));
  const K0 = require('../tools/knighting.js');
  const OATH = K0.requiredOaths()[0];
  let seq = 0;
  function run(src, issue, action = 'opened') {
    const sp = path.join(tmp, 'k' + (++seq) + '.js'), ev = path.join(tmp, 'e' + seq + '.json');
    fs.writeFileSync(sp, src);
    fs.writeFileSync(ev, JSON.stringify({ action, issue: Object.assign({ number: 7 }, issue) }));
    const r = spawnSync(process.execPath, ['-e', HARNESS], { encoding: 'utf8', timeout: 20000,
      env: Object.assign({}, process.env, { K79_SRC: sp, K79_DIR: path.join(ROOT, 'tools'), GITHUB_EVENT_PATH: ev, GITHUB_TOKEN: 'test', GITHUB_REPOSITORY: 'example/example' }) });
    try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch (e) { return { calls: [], log: [], error: 'no output: ' + (r.stderr || '').slice(0, 200) }; }
  }
  const PAUSED = '2026-11-30T00:00:00+09:00', BEFORE = '2026-11-11T12:00:00+09:00';
  /* 扱うもの：停止のあいだに開かれた、ラベルのない issue で、題・見出し・誓いのどれか一つを持つもの（直したときも）。 */
  const HANDLED = [
    ['題だけが様式の題の頭を持つ', { created_at: PAUSED, title: '叙任：MARK-TITLE', body: 'MARK-BODY', labels: [] }, 'opened'],
    ['本文だけが様式の見出しを持つ', { created_at: PAUSED, title: 'MARK-TITLE', body: 'MARK-BODY\n\n### 訂正への公開のリンク\n\nhttps://example.org/MARK-BODY', labels: [] }, 'opened'],
    ['本文だけが誓いの印を持つ', { created_at: PAUSED, title: 'MARK-TITLE', body: 'MARK-BODY\n- [ ] ' + OATH, labels: [] }, 'opened'],
    ['半角のコロンの題で、直したとき', { created_at: PAUSED, title: '叙任:MARK-TITLE', body: 'MARK-BODY', labels: [] }, 'edited'],
  ];
  /* 扱わないもの：目印のないラベルのない issue、ほかのラベルの issue、停止の前に開かれた issue。 */
  const IGNORED = [
    ['目印のないラベルのない issue', { created_at: PAUSED, title: 'MARK-TITLE', body: 'MARK-BODY 叙任について MARK-BODY', labels: [] }],
    ['ほかのラベルの issue が目印を持つ', { created_at: PAUSED, title: '叙任：MARK-TITLE', body: '### 誓い\n\n- [X] ' + OATH + '\nMARK-BODY', labels: [{ name: '求め' }] }],
    ['停止の前に開かれた、目印を持つラベルのない issue', { created_at: BEFORE, title: '叙任：MARK-TITLE', body: '### 誓い\n\n- [X] ' + OATH + '\nMARK-BODY', labels: [] }],
  ];
  function behaviour(src) {
    const bad = [];
    let K;
    try { K = load(src); } catch (e) { return ['受付のコードが読めない']; }
    const leak = (r) => JSON.stringify(r.calls.map((c) => c.body)).match(/MARK-(BODY|TITLE)/) || r.log.join('\n').match(/MARK-(BODY|TITLE)/);
    for (const [name, issue, action] of HANDLED) {
      const p = run(src, issue, action);
      const has = (mth, pth, test) => p.calls.some((c) => c.method === mth && c.path === pth && test(c.body || {}));
      if (p.error || !has('POST', '/issues/7/comments', (b) => b.body === K.pauseComment()) || !has('PATCH', '/issues/7', (b) => b.title === K.PAUSE_TITLE && b.body === K.pauseBody())
        || !has('PATCH', '/issues/7', (b) => b.state === 'closed' && b.state_reason === 'not_planned') || !has('PUT', '/issues/7/lock', (b) => b.lock_reason === 'resolved')) bad.push(name + '：断りに替えて閉じ、書き込みを止めない');
      if (leak(p)) bad.push(name + '：届いた中身を送るか記録に写す');
    }
    for (const [name, issue] of IGNORED) {
      const p = run(src, issue);
      if (p.error || p.calls.length) bad.push(name + '：GitHub の API に触れる');
      if (leak(p)) bad.push(name + '：題か本文を記録に写す');
    }
    return bad;
  }
  const src0 = read(CODE);
  const bb = behaviour(src0);
  ok('自動の確認に作りものの出来事を渡すと、停止のあいだに開かれたラベルのない issue のうち、題・見出し・誓いのどれかを持つもの（' + HANDLED.length + ' 通り）は断りに替えて閉じ書き込みを止め、目印のないもの・ほかのラベルのもの・停止の前のもの（'
    + IGNORED.length + ' 通り）には GitHub の API に何も送らない。どれも題と本文を記録に写さない', bb.length === 0, bb.join(' / '));
  const bm = (a1, b1) => src0.replace(a1, b1);
  const behaviourBreaks = [
    ['ラベルのない issue を扱わない', bm("  if (labels.length === 0 && (paused(opened, reopen) || issueClosed(opened)) && formLike(issue, markers)) return 'formlike';\n", '')],
    ['ほかのラベルの issue も扱う', bm("if (labels.length === 0 && (paused(opened, reopen) || issueClosed(opened)) && formLike(issue, markers)) return 'formlike';", "if ((paused(opened, reopen) || issueClosed(opened)) && formLike(issue, markers)) return 'formlike';")],
    ['停止の前の issue も扱う', bm("if (labels.length === 0 && (paused(opened, reopen) || issueClosed(opened)) && formLike(issue, markers)) return 'formlike';", "if (labels.length === 0 && formLike(issue, markers)) return 'formlike';")],
    ['題を見ない', bm('  if (markers.titles.some((t) => title.startsWith(t))) return true;\n', '')],
    ['見出しを見ない', bm('  if (lines.some((l) => markers.headings.includes(l))) return true;\n', '')],
    ['誓いを見ない', bm("  return lines.some((l) => { const m = /^- \\[[ xX]\\] (.+)$/.exec(l); return !!m && markers.oaths.includes(m[1].trim()); });", '  return false;')],
    ['扱わない issue の題を記録に写す', bm("if (!kind) { console.log('扱わない issue'); return; }", 'if (!kind) { console.log(issue.title); return; }')],
    ['扱わない issue にもコメントする', bm("if (!kind) { console.log('扱わない issue'); return; }", "if (!kind) { await github('GET', '/issues/' + n + '/comments?per_page=100'); return; }")],
  ];
  const bcaught = behaviourBreaks.filter(([, y]) => { try { return behaviour(y).length > 0; } catch (e) { return true; } }).map(([n]) => n);
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* 一時のファイルが消せなくても、検査の結果は変わらない */ }
  const mut = (f, a1, b1) => Object.assign({}, real, { [f]: real[f].replace(a1, b1) });
  const breaks = [
    ['ワークフローをラベルで絞る', mut(WF, '    name: 様式と訂正へのリンクを確かめる\n', "    if: contains(github.event.issue.labels.*.name, '叙任')\n    name: 様式と訂正へのリンクを確かめる\n")],
    ['ワークフローを開いたときだけにする', mut(WF, 'types: [opened, edited, reopened]', 'types: [opened]')],
    ['求めの規程を前の文に戻す', mut('policies/requests.md', REQ_JA[0], '様式を使わない issue は開けないようにしてあります。')],
    ['英語の求めの規程から目印の扱いを外す', mut('policies/requests.en.md', REQ_EN[1], 'An issue opened another way is read by the operator')],
    ['義務の表を前の文に戻す', mut('verification/duties.json', REQ_JA[0], '様式を使わない issue は開けないようにしてあります。')],
    ['叙任の規程からラベルのない issue の扱いを外す', mut('policies/knighting.md', KN_JA[0], '')],
    ['叙任の規程に使う場所の前の文を戻す', mut('policies/knighting.md', 'イタリアの外で称号を使うイタリアの国民にこの罰が及ぶかは、取り寄せた条文からは決まりません。', '国外で授けた称号を使ったイタリアの国民には、この罰が及びます。')],
    ['英語の叙任の規程の引用を一字変える', mut('policies/knighting.en.md', Q8, Q8.replace('avvenuto', 'avvenuta'))],
    ['適法性の説明に第 2 項 (a) の文を戻す', mut('policies/legality.md', '同条第 2 項 (a) の例外には拠らない。', '名簿の取り扱いは第 2 項 (a) に当たると考え、代理人は指名していない。')],
    ['英語の適法性の説明の第 1 項の引用を変える', mut('policies/legality.en.md', 'shall designate in writing a representative', 'may designate a representative')],
    ['王の正誤表 25 の注を外す', mut('ERRATA.md', '（のちに改めた：正誤 37・第 71 号） |', ' |')],
    ['英語の王の正誤表 33 の注の号を変える', mut('ERRATA.en.md', '(Later changed: erratum 37, No. 71) | Rules on Knighting, "Who may apply", "Pause', '(Later changed: erratum 37, No. 72) | Rules on Knighting, "Who may apply", "Pause')],
    ['注の決めから王の正誤表 30 を外す', Object.assign({}, real, { __later: Object.fromEntries(Object.entries(B.ERRATA_LATER).filter(([k]) => k !== '30')) })],
    ['告げていない行に注の決めを足す', Object.assign({}, real, { __later: Object.assign({}, B.ERRATA_LATER, { 41: { erratum: 37, key: B.ERRATA_LATER[25].key } }) })],
    ['新しい行が 2026-11-22 の受付を告げて注を持たない', mut('ERRATA.md', 'ためです。 | 点検の記録「2026-11-13：十五度目の見落とし」、.github', 'ためです。2026-11-22 0 時からひとりでに受付に戻す。 | 点検の記録「2026-11-13：十五度目の見落とし」、.github')],
    ['年表の第 48 号の注を外す', mut('README.md', 'ひとりでに受付に戻る（のちに改めた：第 71 号）', 'ひとりでに受付に戻る')],
    ['英語の一件ごとの頁から注を外す', mut('site/errata/25.en.html', '(Later changed: erratum 37, No. 71)', '')],
    ['配信から注を外す', mut('site/errata.xml', '（のちに改めた：正誤 37・第 71 号）', '')],
    ['王の正誤表 44 の分類を変える', mut('ERRATA.md', '| 法 | Insula Legis XII |', '| 範囲 | Insula Legis XII |')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 削除・訂正・辞退の求めの、', '| 2026-11-13（日本時間） | 求めの、')],
    ['記録の判定の数を変える', mut(AUD, '判定は、誤り 4 件、根拠不足 3 件、漏れ 4 件、表現 2 件で、合わせて 13 件です。', '判定は、誤り 4 件、根拠不足 3 件、漏れ 4 件、表現 2 件で、合わせて 12 件です。')],
    ['記録の前の行を問題なしのままにする', mut(AUD, '| 「判定の表」の「同（GDPR の代理人）」の行 | GDPR 第27条 | 同じ | 対応の「書き足した」は、第 2 項 (a) に拠る文を書き足したものだった | 誤り |', '| 「判定の表」の「同（GDPR の代理人）」の行 | GDPR 第27条 | 同じ | 対応の「書き足した」は、第 2 項 (a) に拠る文を書き足したものだった | 問題なし |')],
    ['記録の引用を一字変える', mut(AUD, 'I trasgressori sono puniti con la reclusione da sei mesi a due anni e con la multa da lire duecentocinquantamila', 'I trasgressori sono puniti con la reclusione da sei mesi a tre anni e con la multa da lire duecentocinquantamila')],
    ['記録から未確認を外す', mut(AUD, 'この設定がそれを止めるかは、確かめていません（未確認）。', 'この設定はそれを止めます。')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-13：十六度目の見落とし', '\n## 2026-11-13：十六度目の見落とし')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([n]) => n);
  ok('壊して確かめる：ワークフローの絞りと出来事・求めの規程と義務の表・叙任の規程・引用・適法性の説明・王の正誤表の注と注の決め・告げる新しい行・年表の注・生成した面の注・王の正誤表 44・年表・記録の件数と前の行と引用と未確認と弁護士の文、のどれでも落ちる（'
    + caught.length + ' / ' + breaks.length + '）。自動の確認からラベルのない issue の扱い・題・見出し・誓いを外す・ほかのラベルや停止の前も扱う・扱わない issue に触れるか記録に写す、のどれでも落ちる（' + bcaught.length + ' / ' + behaviourBreaks.length + '）',
    caught.length === breaks.length && bcaught.length === behaviourBreaks.length, breaks.filter(([n]) => !caught.includes(n)).concat(behaviourBreaks.filter(([n]) => !bcaught.includes(n))).map(([n]) => n).join(' / '));
}
console.log('\n80. 個人情報の取り扱いは、GitHub の通知が issue の中身の写しを届けうることを書き、それを書かずにほかの写しを作らないとは書かない（2026-11-13）');
{
  /* 2026-11-13 に Claude が決めた（点検の記録「2026-11-13：十六度目の見落とし」）。
   * 安全のための措置は「ほかの場所に集めず、別の写しも作りません。」と書いていた。GitHub は issue の動きを受け取る設定のアカウントに通知し、
   * 電子メールの通知は中身の写しを含む。運営者のアカウントの設定は確かめられないので、通知を止めたとは書かず、写しが届きうることを書く。
   * 一、個人情報の取り扱い（日本語と英語、生成した頁、llms-full.txt）が、通知の写しの文と、保存の期間の文を持ち、前の文を持たない。
   * 二、規程の頁のどれかが、写しを作らないと書くなら、同じ頁が通知の写しを書く。
   * 三、王の正誤表 45、年表、記録の節（取り寄せた文の所在と SHA-256、引用、表と件数、決めた者、弁護士の文）がそろう。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-13：十六度目の見落とし\n';
  const KINDS80 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const SEC_JA = ['扱う個人データは、公開の issue と騎士の名簿にあるものだけです。', 'GitHub の通知は、issue の中身の写しを、通知を受け取るアカウントの持ち主に届けることがあります（上の「保存の期間」）。', '運営者もその一人であることがあります。', '運営者は、これとは別に、ほかの場所に集めず、写しも作りません。'];
  const RET_JA = ['GitHub は、issue が開かれたときや書き込まれたときに、その動きを受け取る設定のアカウントへ通知を送ります。', '通知は、受け取る人の設定によって電子メールでも届きます。', '電子メールの通知は、issue の中身の写しを含みます。',
    '受け取るアカウントには、運営者のアカウントも含まれることがあります。', 'その写しの扱いは、GitHub の利用規約とプライバシーステートメントに従います。', 'GitHub の説明書は、受信箱の通知のうち保存の印のないものを 3 か月保つと書いています。',
    'issue の題と本文を替えたり、issue を削除したりしたときに、すでに届いた通知の写しが消えるとは、取り寄せた GitHub の説明書は書いていません。'];
  const SEC_EN = ['The only personal data handled is what is in the public issues and on the roll of knights.', "GitHub's notifications may carry a copy of the content of an issue to the holders of the accounts that receive them", 'The operator may be one of them.', 'Apart from this, the operator gathers the data nowhere else and makes no other copy.'];
  const RET_EN = ['When an issue is opened or written to, GitHub sends a notification to the accounts set to receive that activity.', 'Depending on the settings of the person who receives it, a notification also arrives by email.', 'An email notification holds a copy of the content of the issue.',
    "The accounts that receive it may include the operator's.", "That copy is handled under GitHub's Terms of Service and Privacy Statement.", "GitHub's documentation says that notifications in the inbox that are not marked as saved are kept for 3 months.",
    "The pages of GitHub's documentation that were fetched do not say that a notification already delivered goes away when the title and body of the issue are replaced, or when the issue is deleted."];
  const OLD = ['ほかの場所に集めず、別の写しも作りません。', 'It is gathered nowhere else and no other copy is made.'];
  const NOCOPY = /写しも作りません|写しを作りません|no other copy|makes no copy|no copy is made/;
  const NOTICE = /GitHub の通知は、issue の中身の写しを|GitHub's notifications may carry a copy of the content of an issue/;
  const SRC = ['`6d56af0c8b62bde11bb3d9df46244fab5f0a00f9`', '`content/subscriptions-and-notifications/concepts/about-notifications.md`（全文の SHA-256 は 88abdf864746c3540835e2bf774e4c809889431dec08ed2190967a971dd56300）',
    '`content/subscriptions-and-notifications/get-started/configuring-notifications.md`（全文の SHA-256 は 4155eef5fdb60cea35ad1ef3f49a524cdf6c80a2df9ccc3b1f3fad9e815a611b）',
    '> By default, you also automatically watch all repositories that you create and are owned by your personal account.',
    '> After enabling email notifications, {% data variables.product.prodname_dotcom %} will send notifications to you as multipart emails that contain both HTML and plain text copies of the content.',
    '> Notifications that are not marked as **Saved** are kept for 3 months. Notifications marked as **Saved** are kept indefinitely.'];
  const sec = (txt, head) => { const i = txt.indexOf('\n## ' + head + '\n'); if (i < 0) return ''; const j = txt.indexOf('\n## ', i + 5); return txt.slice(i, j < 0 ? undefined : j); };
  const pages = fs.readdirSync(path.join(ROOT, 'policies')).filter((f) => f.endsWith('.md')).map((f) => 'policies/' + f)
    .concat(fs.readdirSync(path.join(ROOT, 'site', 'policies')).filter((f) => f.endsWith('.html')).map((f) => 'site/policies/' + f));
  const files = [...new Set(pages.concat(['site/llms-full.txt', 'ERRATA.md', 'ERRATA.en.md', 'README.md', AUD]))];
  const x0 = Object.fromEntries(files.map((f) => [f, read(f)]));
  const unq = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  function verdict(x) {
    const bad = [];
    const pj = x['policies/privacy.md'], pe = x['policies/privacy.en.md'];
    for (const s of SEC_JA) if (!sec(pj, '安全のための措置').includes(s)) bad.push('安全のための措置：' + s.slice(0, 20));
    for (const s of RET_JA) if (!sec(pj, '保存の期間').includes(s)) bad.push('保存の期間：' + s.slice(0, 20));
    for (const s of SEC_EN) if (!sec(pe, 'Security measures').includes(s)) bad.push('Security measures: ' + s.slice(0, 30));
    for (const s of RET_EN) if (!sec(pe, 'How long data is kept').includes(s)) bad.push('How long data is kept: ' + s.slice(0, 30));
    const hj = unq(x['site/policies/privacy.html']), he = unq(x['site/policies/privacy.en.html']), lf = x['site/llms-full.txt'];
    for (const s of SEC_JA.concat(RET_JA)) { if (!hj.includes(s)) bad.push('生成した頁：' + s.slice(0, 20)); if (!lf.includes(s)) bad.push('llms-full.txt：' + s.slice(0, 20)); }
    for (const s of SEC_EN.concat(RET_EN)) { if (!he.includes(s)) bad.push('generated page: ' + s.slice(0, 30)); if (!lf.includes(s)) bad.push('llms-full.txt: ' + s.slice(0, 30)); }
    /* llms-full.txt は王の正誤表も収め、45 の「誤」の欄が前の文を引くので、ここでは規程の頁だけを見る。 */
    for (const f of pages) {
      const t = unq(x[f] || '');
      for (const o of OLD) if (t.includes(o)) bad.push(f + ' に前の文');
      if (NOCOPY.test(t) && !NOTICE.test(t)) bad.push(f + ' が、通知の写しを書かずに写しを作らないと書く');
    }
    const e45 = (x['ERRATA.md'].split('\n').find((l) => l.startsWith('| 45 | 2026-11-13 |')) || '').split(' | ');
    if (e45.length !== 8 || e45[3] !== OLD[0].replace(/^/, '扱う個人データは、公開の issue と騎士の名簿にあるものだけです。') || e45[6] !== '事実' || e45[7] !== 'Insula Facti X |' || !e45[4].includes('2026-11-13 に Claude が決めました。')) bad.push('王の正誤表 45');
    const n45 = (x['ERRATA.en.md'].split('\n').find((l) => l.startsWith('| 45 | 2026-11-13 |')) || '').split(' | ');
    if (n45.length !== 8 || n45[3] !== '"The only personal data handled is what is in the public issues and on the roll of knights. ' + OLD[1] + '"' || n45[6] !== 'Fact' || n45[7] !== 'Insula Facti X |') bad.push("King's errata 45");
    if (!x['README.md'].includes('写しを作らない' + 'ことを書く形に改める。') || !x['README.md'].includes('（王の正誤表 45） |') || !x['README.md'].includes("(King's errata 45) |")) bad.push('年表');
    const a = x[AUD], i = a.indexOf(HEAD), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const s = i < 0 ? '' : a.slice(i, j);
    if (!s || a.indexOf('\n## 調べた法令\n') < i) bad.push('記録の節');
    for (const q of SRC) if (!s.includes(q)) bad.push('記録の取り寄せた文：' + q.slice(0, 30));
    const t0 = s.indexOf('\n### 確かめ直した表\n');
    const rows = (t0 < 0 ? '' : s.slice(t0)).split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 |') && !l.startsWith('| --- |')).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (rows.length < 5 || !rows.every((r) => r.length === 6 && KINDS80.includes(r[4]))) bad.push('記録の表の形');
    const counted = KINDS80.filter((k) => rows.some((r) => r[4] === k)).map((k) => k + ' ' + rows.filter((r) => r[4] === k).length + ' 件');
    const m = /判定は、([^。]+)で、合わせて (\d+) 件です。/.exec(s);
    if (!m || m[1].split('、').slice().sort().join() !== counted.slice().sort().join() || Number(m[2]) !== rows.length) bad.push('記録の判定の数');
    if ((s.match(/2026-11-13 に Claude が決めました。/g) || []).length < 3) bad.push('決めた者');
    if (!s.includes('運営者のアカウントの通知の設定は、確かめていません。')) bad.push('確かめていない設定');
    if (!s.includes('この節も、弁護士の確認は受けていません。') || /弁護士(が|の)(確かめ|確認し)(た|まし)/.test(s)) bad.push('弁護士の文');
    return bad;
  }
  const now = verdict(x0);
  ok('個人情報の取り扱い（日本語と英語、生成した頁、llms-full.txt）が、GitHub の通知が issue の中身の写しを届けうることと保存の期間の文を持ち、前の文を持たない。規程の頁（' + pages.length + '）は、通知の写しを書かずに写しを作らないとは書かない。王の正誤表 45・年表・記録の節がそろう',
    now.length === 0, now.slice(0, 6).join(' / '));
  const mut = (f, a, b) => Object.assign({}, x0, { [f]: x0[f].replace(a, b) });
  const breaks = [
    ['安全のための措置を前の文に戻す', mut('policies/privacy.md', SEC_JA.slice(1).join('\n').replace('。\n運営者もその一人', '。運営者もその一人'), 'ほかの場所に集めず、別の写しも作りません。')],
    ['英語の安全のための措置を前の文に戻す', mut('policies/privacy.en.md', "GitHub's notifications may carry", "It is gathered nowhere else and no other copy is made.\nGitHub's notifications may carry")],
    ['保存の期間から電子メールの写しを外す', mut('policies/privacy.md', '電子メールの通知は、issue の中身の写しを含みます。', '')],
    ['保存の期間から、説明書が書いていないことを外す', mut('policies/privacy.en.md', RET_EN[6], '')],
    ['生成した頁から通知の文を外す', mut('site/policies/privacy.html', '運営者もその一人であることがあります。', '')],
    ['llms-full.txt から通知の文を外す', mut('site/llms-full.txt', 'An email notification holds a copy of the content of the issue.', '')],
    ['ほかの規程に、通知を書かずに写しを作らないと書く', mut('policies/requests.md', '\n## ', '\n運営者は、issue の中身の写しを作りません。\n\n## ')],
    ['王の正誤表 45 の地名を変える', mut('ERRATA.md', '| 事実 | Insula Facti X |', '| 事実 | Insula Facti XI |')],
    ['英語の王の正誤表 45 を外す', mut('ERRATA.en.md', '| 45 | 2026-11-13 |', '| 46 | 2026-11-13 |')],
    ['年表の行を外す', mut('README.md', '（王の正誤表 45） |', ' |')],
    ['記録の SHA-256 を一字変える', mut(AUD, '88abdf864746c3540835e2bf774e4c809889431dec08ed2190967a971dd56300', '88abdf864746c3540835e2bf774e4c809889431dec08ed2190967a971dd56301')],
    ['記録の引用を一字変える', mut(AUD, 'that you create and are owned by your personal account.', 'that you create and are owned by your organization.')],
    ['記録の判定の数を変える', mut(AUD, '判定は、表現 1 件、漏れ 3 件、問題なし 2 件で、合わせて 6 件です。', '判定は、表現 1 件、漏れ 2 件、問題なし 2 件で、合わせて 5 件です。')],
    ['記録から確かめていない設定を外す', mut(AUD, '運営者のアカウントの通知の設定は、確かめていません。', '運営者のアカウントは、通知を受け取りません。')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-13：運営理念・声明', '\n## 2026-11-13：運営理念・声明')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([n]) => n);
  ok('壊して確かめる：安全のための措置（日本語と英語）・保存の期間（日本語と英語）・生成した頁・llms-full.txt・ほかの規程・王の正誤表 45（日本語と英語）・年表・記録の SHA-256 と引用と件数と確かめていない設定と弁護士の文、のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）',
    caught.length === breaks.length, breaks.filter(([n]) => !caught.includes(n)).map(([n]) => n).join(' / '));
}

console.log('\n81. 運営理念・声明：拘束しない声明、国の数、法令に適合しない国と地域（2026-11-29 から）、README の写し、紛争への対応（2026-11-13）');
{
  /* 2026-11-13 に利用者が求め、Claude が書いた（点検の記録「2026-11-13：運営理念・声明」）。
   * 一、声明（日本語と英語）は、第 2 条の性格の文（規約と規程の条項でない・権利も義務も生じさせない・規約と規程が適用される・目的は約束でない・助言でない）、
   *     第 8 条の定め、第 13 条の紛争への対応を持つ。
   * 二、声明が書く国の数は、叙任の規程の「外国の称号を縛る国」の表の行の数とイタリアから数えた数と同じ（決めごと 5）。
   * 三、叙任の規程と利用規約（日本語と英語）が、2026-11-29 からの定めと予告を持ち、生成した頁と llms-full.txt にも出る。効力の日は、2026-11-14 に公開されても、前に満 14 日を置く。
   * 四、README の節は、声明の第 1 条と第 2 条を一字一句そのまま写し、サイトの頁とリポジトリのファイルと英語の訳へつなぐ。README の規程の一覧と英語の行も声明へつなぐ。
   * 五、声明と README とその生成した頁は、弁護士に依頼している・弁護士が付く・弁護士が確かめたと読める文を、第 13 条の打ち消しの文のほかに持たない。
   * 六、年表の行、記録の節（表の形・件数・決めた者・取り寄せた条文の引用・弁護士の文）がそろう。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-13：運営理念・声明\n';
  const KINDS81 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const EFFECTIVE = '2026-11-29', LATEST_PUBLISH = '2026-11-14';
  const files = ['MISSION.md', 'MISSION.en.md', 'README.md', 'policies/knighting.md', 'policies/knighting.en.md', 'policies/terms.md', 'policies/terms.en.md',
    'site/mission.html', 'site/mission.en.html', 'site/index.html', 'site/policies/knighting.html', 'site/policies/knighting.en.html', 'site/policies/terms.html', 'site/policies/terms.en.html',
    'site/llms.txt', 'site/llms-full.txt', 'site/sitemap.xml', AUD];
  const x0 = Object.fromEntries(files.map((f) => [f, read(f)]));
  const NATURE_JA = ['1. この声明は、運営の考え方を述べたものです。',
    '2. この声明は、[利用規約](policies/terms.md)と各規程の条項ではありません。それ自体で、運営者にも、読む人・叙任を願い出る人・騎士その他の人にも、権利や義務を生じさせません。',
    '3. この声明と、利用規約・各規程とが食い違うときは、利用規約・各規程が適用されます。', '4. 第 1 条の目的は、運営者が目指すものです。目的がかなうことを、約束も保証もしません。', '5. この声明は、法的な助言ではありません。'];
  const NATURE_EN = ["1. This statement sets out the operator's thinking about how Nusquama is run.",
    '2. This statement is not a provision of the [Terms of Use](policies/terms.en.md) or of any of the rules. By itself it creates no rights or obligations, for the operator or for readers, applicants for knighting, knights or anyone else.',
    '3. Where this statement and the Terms of Use or a rule differ, the Terms of Use or the rule applies.', '4. The purpose in Article 1 is what the operator aims for. It is neither a promise nor a guarantee that the purpose will be achieved.', '5. This statement is not legal advice.'];
  const DISPUTE_JA = ['1. 運営者は、現在、弁護士その他の専門家に依頼していません。この声明と利用規約・各規程は、現在、弁護士の確認を受けていません。', '2. 紛争が生じたときは、運営者は、必要に応じて弁護士その他の専門家に相談したうえで対応します。',
    '3. 対応は、日本の法令（国際的な事件の裁判管轄と準拠法についての定めを含みます）と、利用規約「準拠法と紛争」の定めに沿います。', '4. この条は、誰かに対する警告ではありません。'];
  const DISPUTE_EN = ['1. At present, the operator has not retained a lawyer or any other professional. At present, this statement, the Terms of Use and the rules have not been reviewed by a lawyer.', '2. If a dispute arises, the operator will respond after consulting a lawyer or other professional as needed.',
    '3. The response follows the laws of Japan (including their provisions on international jurisdiction and on the governing law) and the Terms of Use, "Governing law and disputes".', '4. This article is not a warning to anyone.'];
  /* 利用規約「準拠法と紛争」が、第 13 条第 3 項の拠る二つの定めを持つ（声明は準拠法を新しく定めない）。 */
  const GOV_JA = ['この規約は日本法に準拠します。', '紛争は、示談による解決を優先します。'], GOV_EN = ['These terms are governed by Japanese law.', 'Disputes are to be settled by agreement first.'];
  const RULE_JA = '2026-11-29 から、叙任することがその国や地域の法令に適合しないと運営者が判断した国と地域の国籍を持つ人、そこに住む人、願い出のときにそこにいる人は、願い出ることができず、叙任しません。';
  const RULE_EN = 'From 2026-11-29, people who hold the nationality of, live in, or are in when applying, a country or region where the operator has judged that knighting would not conform to the law of that country or region may not apply, and are not knighted.';
  const ADD_JA = '運営者がそう判断したときは、その国や地域と理由を、この節に書き足します。書き足すときは、利用規約「変更と終了」の定めに沿って示します。';
  const ADD_EN = 'When the operator so judges, the country or region and the reason are added to this section. Such an addition is shown as the Terms of Use, "Changes and ending", provide.';
  const NOTICE_JA = '予告：2026-11-29 から、叙任することがその国や地域の法令に適合しないと運営者が判断した国と地域の国籍を持つ人、そこに住む人、願い出のときにそこにいる人は、';
  const NOTICE_EN = 'Notice: from 2026-11-29, people who hold the nationality of, live in, or are in when applying, a country or region where the operator has judged that knighting would not conform';
  /* 弁護士に依頼している・付く・確かめたと読める言い方。第 13 条第 1 項の打ち消しの文だけは除く。 */
  const LAWYER_JA = /弁護士が(?:つく|付く|ついて|付いて|確認|監修|顧問)/, LAWYER_EN = /our lawyers|legal counsel will|reviewed by (?:a )?lawyer|retained/i;
  const ALLOWED = [DISPUTE_JA[0].slice(3), DISPUTE_EN[0].slice(3)];
  /* 「現在」（2026-11-13 に利用者が求めた）。いまの事実を述べる文は「現在」（英語は at present）を持ち、約束・定め・語の意味・創作の断りは持たない。
   * 声明の頭と README の写しの前に、「現在」がいつかを定める一文を置く。条の中の「現在」の数は、次の文の数と同じ（付け落としも余りも落ちる）。 */
  const AT_JA = 'この声明で「現在」と書いたことは、この頁の最終更新の日の時点のことです。';
  const AT_EN = 'Where this statement says "at present", it means as of the date this page was last updated.';
  const AT_README = '写した条で「現在」と書いたことは、声明の最終更新の日の時点のことです。';
  const NOW_JA = ['運営者は、現在、この創作を、誰からも料金を取らずに運営しています。', 'どの頁も、現在、創作であることを断っています。', 'ヌスクァマは、現在、誰からも料金を取っていません。',
    '現在、寄付を受けず、広告を出さず、何も販売していません', '叙任の願い出にも、名簿への記載にも、現在、費用はかかりません。', '叙任の願い出の受付は、2026-11-12 から現在まで止めています。',
    '受付に戻る日は、現在、決めていません', '国籍で除く国は、現在、19 か国です。', 'ヌスクァマは、現在、Anthropic と提携しておらず、推薦も受けていません。',
    '運営者は、現在、個人で、王の役を務めています。', '運営者は、現在、弁護士その他の専門家に依頼していません。', 'この声明と利用規約・各規程は、現在、弁護士の確認を受けていません。',
    /* 2026-11-19：第 8 条の参加のハードルの注（点検の記録「2026-11-19：参加のハードル」）。 */
    'ヌスクァマは、現在、個人で運営しているため、参加のハードルを極端に高くしています。'];
  const NOW_EN = ['At present, the operator runs this fiction without charging anyone anything.', 'At present, every page says that it is a work of fiction.', 'At present, Nusquama charges no one anything.',
    'At present, it takes no donations, shows no advertising and sells nothing', 'At present, applying for knighting and being listed on the roll are free.',
    'At present, applications for knighting are not received; they have not been received since 2026-11-12.', 'At present, no date for reopening has been set', 'At present the countries excluded by nationality number 19',
    'At present, Nusquama is not affiliated with Anthropic and is not endorsed by it.', 'At present, the operator is an individual, who plays the King.',
    'At present, the operator has not retained a lawyer or any other professional.', 'At present, this statement, the Terms of Use and the rules have not been reviewed by a lawyer.',
    'At present, because Nusquama is run by one individual, its barriers to participation are set extremely high.'];
  /* 約束と創作の断りは「現在」を持たない（称号を売らないこと、国家ではないこと、研究とは別のものであること、ライセンス）。 */
  const RULES_JA = ['称号を売りません。', '1. ヌスクァマは国家ではありません。', '1. ヌスクァマの文と国章は、CC BY 4.0 で公開しています', '3. ヌスクァマは、学術の研究ではなく、研究の成果を示すものでもありません。'];
  const sec = (txt, head) => { const i = txt.indexOf('\n## ' + head + '\n'); if (i < 0) return ''; const j = txt.indexOf('\n## ', i + 5); return txt.slice(i, j < 0 ? undefined : j); };
  const items = (s) => s.split('\n').filter((l) => /^\d+\. /.test(l));
  const unq = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const plain = (s) => unq(s.replace(/<[^>]+>/g, ''));
  const strip = (l) => l.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const sentences = (t) => t.split(/\n+/).flatMap((l) => l.split(/(?<=。)|(?<=\.)\s+(?=[A-Z0-9"(])/)).map((z) => z.replace(/^\d+\.\s*/, '').trim()).filter(Boolean);
  const ALLOWED_S = ALLOWED.flatMap(sentences);
  function verdict(x) {
    const bad = [];
    const mj = x['MISSION.md'], me = x['MISSION.en.md'];
    if (!mj.startsWith('# 運営理念・声明\n\n最終更新：') || !mj.includes('\n> これは創作であり、遊びです。ヌスクァマは国家ではなく、')) bad.push('声明の題と創作の断り');
    if (!me.startsWith('# Statement of Purpose\n\nLast updated: ') || !me.includes('This is an English translation. The [Japanese version](MISSION.md) governs; if the two differ, the Japanese version applies.')) bad.push('英語の声明の題と訳の断り');
    const nj = items(sec(mj, '第 2 条（この声明の性格）')), ne = items(sec(me, 'Article 2 (Nature of this statement)'));
    if (JSON.stringify(nj) !== JSON.stringify(NATURE_JA)) bad.push('第 2 条');
    if (JSON.stringify(ne) !== JSON.stringify(NATURE_EN)) bad.push('Article 2');
    if (!sec(mj, '第 1 条（目的）').includes('を目的としています。') || !sec(me, 'Article 1 (Purpose)').includes('the operator aims to')) bad.push('第 1 条の目的の言い方');
    const dj = items(sec(mj, '第 13 条（紛争への対応）')), de = items(sec(me, 'Article 13 (Responding to disputes)'));
    if (!DISPUTE_JA.every((s, k) => (dj[k] || '').startsWith(s)) || dj.length !== 4) bad.push('第 13 条');
    if (!DISPUTE_EN.every((s, k) => (de[k] || '').startsWith(s)) || de.length !== 4) bad.push('Article 13');
    if (!GOV_JA.every((s) => sec(x['policies/terms.md'], '準拠法と紛争').includes('\n' + s + '\n')) || !GOV_EN.every((s) => sec(x['policies/terms.en.md'], 'Governing law and disputes').includes('\n' + s + '\n'))) bad.push('利用規約の準拠法と紛争');
    /* 「現在」。 */
    const hj = mj.split('\n## 第 1 条')[0], he = me.split('\n## Article 1 ')[0], bj = mj.slice(hj.length), be = me.slice(he.length);
    if (!hj.includes('\n' + AT_JA + '\n') || !he.includes('\n' + AT_EN + '\n')) bad.push('声明の頭の「現在」の定め');
    for (const s of NOW_JA) if (!bj.includes(s)) bad.push('「現在」の無い文：' + s.slice(0, 20));
    for (const s of NOW_EN) if (!be.includes(s)) bad.push('at present の無い文：' + s.slice(0, 30));
    for (const s of RULES_JA) if (!bj.includes(s)) bad.push('約束か断りの文に「現在」：' + s.slice(0, 20));
    const cj2 = (bj.match(/現在/g) || []).length, ce2 = (be.match(/at present/gi) || []).length;
    if (cj2 !== NOW_JA.length || ce2 !== NOW_EN.length) bad.push('条の中の「現在」の数（' + cj2 + '・' + ce2 + '）が、いまの事実の文の数（' + NOW_JA.length + '・' + NOW_EN.length + '）と違う');
    if (!sec(x['README.md'], '運営理念・声明').includes('\n' + AT_README + '\n')) bad.push('README の写しの「現在」の定め');
    if (!plain(x['site/mission.html']).includes(AT_JA) || !plain(x['site/mission.en.html']).includes(AT_EN)) bad.push('生成した声明の頁の「現在」の定め');
    /* 国の数：イタリアと、外国の称号を縛る国の表の行。 */
    const kj = x['policies/knighting.md'], ke = x['policies/knighting.en.md'];
    const table = sec(kj, '外国の称号を縛る国').split('\n').filter((l) => /^\| (?!国 \||---)/.test(l)).length;
    const n = table + 1;
    if (table < 1 || !sec(kj, '外国の称号を縛る国').includes('次の表の ' + table + ' か国') || !sec(ke, 'Countries that restrict foreign titles').includes('any of the ' + table + ' countries in the table below')) bad.push('叙任の規程の表の数');
    if (!sec(mj, '第 8 条（叙任と、叙任しない国と地域）').includes('国籍で除く国は、現在、' + n + ' か国です。イタリアと、叙任の規程「外国の称号を縛る国」の表の ' + table + ' か国です。')) bad.push('声明の国の数');
    if (!sec(me, 'Article 8 (Knighting, and the countries and regions where knighting is not given)').includes('At present the countries excluded by nationality number ' + n + ': Italy, and the ' + table + ' countries in the table')) bad.push('英語の声明の国の数');
    if (!/叙任しない国と地域の数は、法令の変化や運営者の判断によって増えることがあります。/.test(mj) || !/叙任することがその国や地域の法令に適合しないと運営者が判断した国と地域の国籍を持つ人/.test(sec(mj, '第 8 条（叙任と、叙任しない国と地域）'))) bad.push('第 8 条の定め');
    if (!sec(me, 'Article 8 (Knighting, and the countries and regions where knighting is not given)').includes('a country or region where the operator has judged that knighting would not conform to the law')) bad.push('Article 8');
    /* 叙任の規程と利用規約の定めと予告。効力の日は、遅れて公開されても、前に満 14 日を置く。 */
    const nk = sec(kj, '法令に適合しない国と地域'), nke = sec(ke, 'Countries and regions where knighting would not conform to the law');
    if (!nk.includes('\n' + RULE_JA + '\n') || !nk.includes('\n' + ADD_JA + '\n') || !nk.includes('[運営理念・声明](../MISSION.md)')) bad.push('叙任の規程の節');
    if (!nke.includes('\n' + RULE_EN + '\n') || !nke.includes('\n' + ADD_EN + '\n')) bad.push('英語の叙任の規程の節');
    if (!sec(kj, '願い出ることができる人').includes('（「法令に適合しない国と地域」）') || !sec(ke, 'Who may apply').includes('("Countries and regions where knighting would not conform to the law")')) bad.push('願い出ることができる人');
    if (!sec(x['policies/terms.md'], '変更と終了').includes('\n' + NOTICE_JA) || !sec(x['policies/terms.en.md'], 'Changes and ending').includes('\n' + NOTICE_EN)) bad.push('利用規約の予告');
    const days = (Date.parse(EFFECTIVE) - Date.parse(LATEST_PUBLISH)) / 86400000 - 1;
    if (days < 14 || ![RULE_JA, NOTICE_JA, RULE_EN, NOTICE_EN].every((s) => s.includes(EFFECTIVE))) bad.push('効力の日の前の日数（' + days + '）');
    const hk = plain(x['site/policies/knighting.html']), hke = plain(x['site/policies/knighting.en.html']), lf = x['site/llms-full.txt'];
    if (!hk.includes(RULE_JA) || !hke.includes(RULE_EN) || !plain(x['site/policies/terms.html']).includes(NOTICE_JA) || !plain(x['site/policies/terms.en.html']).includes(NOTICE_EN)) bad.push('生成した規程の頁');
    if (!lf.includes(RULE_JA) || !lf.includes(RULE_EN) || !lf.includes('Source: ' + B.BASE + 'mission.html\n\n' + mj.trim() + '\n') || !lf.includes('Source: ' + B.BASE + 'mission.en.html\n\n' + me.trim() + '\n')) bad.push('llms-full.txt');
    if (!x['site/llms.txt'].includes('(' + B.BASE + 'mission.html)') || !x['site/llms.txt'].includes('(' + B.BASE + 'mission.en.html)') || !x['site/sitemap.xml'].includes('<loc>' + B.BASE + 'mission.html</loc>')) bad.push('llms.txt とサイトマップ');
    /* README の写し。 */
    const r = x['README.md'], rs = sec(r, '運営理念・声明');
    const sub = (s, h) => { const i = s.indexOf('\n### ' + h + '\n'); if (i < 0) return null; const j = s.indexOf('\n### ', i + 5); return items(s.slice(i, j < 0 ? undefined : j)); };
    if (JSON.stringify(sub(rs, '第 1 条（目的）')) !== JSON.stringify(items(sec(mj, '第 1 条（目的）'))) || JSON.stringify(sub(rs, '第 2 条（この声明の性格）')) !== JSON.stringify(nj) || !nj.length) bad.push('README の第 1 条と第 2 条');
    if (!rs.includes('(https://nusquama.vercel.app/mission.html)') || !rs.includes('(https://github.com/cpsbvbng26-dotcom/nusquama/blob/main/MISSION.md)') || !rs.includes('(MISSION.en.md)')) bad.push('README の節のリンク');
    if (!sec(r, '規程').includes('[運営理念・声明](MISSION.md)にあります。声明は規程ではなく、決まりは規程です。') || !sec(r, '規程').includes('[Statement of Purpose](MISSION.en.md)')) bad.push('README の規程の一覧');
    if (!plain(x['site/index.html']).includes(strip(nj[1]).slice(3))) bad.push('トップの頁の写し');
    /* 弁護士の言い方。 */
    for (const f of ['MISSION.md', 'MISSION.en.md', 'README.md', 'site/mission.html', 'site/mission.en.html', 'site/index.html']) {
      const txt = f.endsWith('.html') ? plain(x[f].replace(/<\/(?:p|li|h\d|td|th|blockquote)>/g, '\n')) : x[f];
      for (const s of sentences(txt)) if ((LAWYER_JA.test(s) || LAWYER_EN.test(s)) && !ALLOWED_S.includes(s)) bad.push(f + '：' + s.slice(0, 30));
    }
    /* 年表と記録。 */
    if (!r.includes('| 2026-11-13（日本時間） | 運営理念・声明を置き、トップの頁と規程の一覧からつなぐ。') || !r.includes('| A Statement of Purpose is added and linked from the top page and the list of rules.')) bad.push('年表');
    const a = x[AUD], i = a.indexOf(HEAD), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const s = i < 0 ? '' : a.slice(i, j);
    if (!s || a.indexOf('\n## 調べた法令\n') < i) bad.push('記録の節');
    const rows = s.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 |') && !l.startsWith('| --- |')).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (rows.length < 9 || !rows.every((y) => y.length === 6 && KINDS81.includes(y[4]))) bad.push('記録の表の形');
    const counted = KINDS81.filter((k) => rows.some((y) => y[4] === k)).map((k) => k + ' ' + rows.filter((y) => y[4] === k).length + ' 件');
    const m = /判定は、([^。]+)で、合わせて (\d+) 件です。/.exec(s);
    if (!m || m[1].split('、').slice().sort().join() !== counted.slice().sort().join() || Number(m[2]) !== rows.length) bad.push('記録の判定の数');
    if (!rows.every((y) => /2026-11-13 に利用者が求め、Claude が(?:書き|決め)ました。[^|]*ためです$/.test(y[5]))) bad.push('記録の決めた者と理由');
    if (!rows.some((y) => y[0].startsWith('運営理念・声明 第 13 条') && y[5].includes('2026-11-13 に利用者が求め、Claude が決めました。'))) bad.push('記録の第 13 条の行');
    const q = (/\n> (２ 定型約款準備者は[^\n]+)\n/.exec(s) || [])[1];
    if (!q || !JSON.parse(read('verification/statutes-texts.json'))['民法 第548条の4'].includes(q)) bad.push('記録の条文の引用');
    if (!s.includes('効力の日は ' + EFFECTIVE + ' としました。2026-11-13 に Claude が決めました。')) bad.push('記録の効力の日');
    if (!s.includes('この節も、弁護士の確認は受けていません。') || /弁護士(が|の)(確かめ|確認し)(た|まし)/.test(s)) bad.push('記録の弁護士の文');
    return bad;
  }
  const now = verdict(x0);
  ok('運営理念・声明（日本語と英語）が拘束しない性格・目的・国の数・法令に適合しない国と地域・紛争への対応を持ち、叙任の規程と利用規約が 2026-11-29 からの定めと予告を持ち、README が第 1 条と第 2 条をそのまま写し、弁護士が付くとは書かない。声明の頭と README の写しが「現在」を定め、いまの事実の文がどれも「現在」を持ち、約束と断りは持たない。年表と記録の節がそろう',
    now.length === 0, now.slice(0, 6).join(' / '));
  const mut = (f, a, b) => { if (!x0[f].includes(a)) throw new Error('検査 81 の壊し方が当たらない：' + f + '：' + a.slice(0, 30)); return Object.assign({}, x0, { [f]: x0[f].replace(a, b) }); };
  const breaks = [
    ['第 2 条から権利も義務も生じさせない文を外す', mut('MISSION.md', 'それ自体で、運営者にも、読む人・叙任を願い出る人・騎士その他の人にも、権利や義務を生じさせません。', '')],
    ['英語の第 2 条の約束でない文を約束にする', mut('MISSION.en.md', 'It is neither a promise nor a guarantee that the purpose will be achieved.', 'The operator promises that the purpose will be achieved.')],
    ['声明の国の数を変える', mut('MISSION.md', '国籍で除く国は、現在、19 か国です。', '国籍で除く国は、現在、43 か国です。')],
    ['英語の声明の国の数を変える', mut('MISSION.en.md', 'number 19: Italy', 'number 20: Italy')],
    ['表に国を足して声明を直さない', mut('policies/knighting.md', '| メキシコ | Mexico 1917 (rev. 2015) Article 37 | 型 2 |', '| メキシコ | Mexico 1917 (rev. 2015) Article 37 | 型 2 |\n| どこか | 何かの条 | 型 1 |')],
    ['叙任の規程から新しい定めを外す', mut('policies/knighting.md', RULE_JA + '\n', '')],
    ['英語の叙任の規程から書き足す文を外す', mut('policies/knighting.en.md', ADD_EN + '\n', '')],
    ['利用規約から予告を外す', mut('policies/terms.md', NOTICE_JA, '')],
    ['生成した叙任の規程の頁から定めを外す', mut('site/policies/knighting.html', '願い出ることができず、叙任しません。', '')],
    ['README の第 1 条の写しを一字変える', mut('README.md', '3. 運営者は、現在、この創作を、誰からも料金を取らずに運営しています。', '3. 運営者は、この創作を、誰からも料金を取らずに運営しています。')],
    ['README から声明のファイルへのリンクを外す', mut('README.md', '(https://github.com/cpsbvbng26-dotcom/nusquama/blob/main/MISSION.md)', '(MISSION.md)')],
    ['声明に弁護士が付くと書く', mut('MISSION.md', '4. この条は、誰かに対する警告ではありません。', '4. 訴えられたときは、国際法と日本法の弁護士が付きます。弁護士が付いて対応します。')],
    ['英語の声明に弁護士を雇っていると書く', mut('MISSION.en.md', '4. This article is not a warning to anyone.', '4. Our lawyers will handle any claim.')],
    ['README に弁護士が確認したと書く', mut('README.md', '5. この声明は、法的な助言ではありません。\n\n---', '5. この声明は、法的な助言ではありません。\n\n弁護士が確認しました。\n\n---')],
    ['英語の第 13 条の打ち消しを外す', mut('MISSION.en.md', 'At present, the operator has not retained a lawyer', 'At present, the operator has retained a lawyer')],
    ['第 13 条の依頼していない文を外す', mut('MISSION.md', '運営者は、現在、弁護士その他の専門家に依頼していません。', '')],
    ['利用規約から準拠法の文を外す', mut('policies/terms.en.md', 'These terms are governed by Japanese law.\n', '')],
    ['年表の行を外す', mut('README.md', '| 2026-11-13（日本時間） | 運営理念・声明を置き、', '| 2026-11-13（日本時間） | 運営の声明を置き、')],
    ['声明の頭から「現在」の定めを外す', mut('MISSION.md', AT_JA + '\n\n', '')],
    ['英語の声明の頭から定めを外す', mut('MISSION.en.md', AT_EN + '\n\n', '')],
    ['受付を止めている文から「現在」を外す', mut('MISSION.md', '2026-11-12 から現在まで止めています。', '2026-11-12 から止めています。')],
    ['英語の Anthropic の文から at present を外す', mut('MISSION.en.md', '3. At present, Nusquama is not affiliated with Anthropic', '3. Nusquama is not affiliated with Anthropic')],
    ['称号を売らないことに「現在」を付ける', mut('MISSION.md', '称号を売りません。', '現在、称号を売っていません。')],
    ['国家ではないことに「現在」を付ける', mut('MISSION.md', '1. ヌスクァマは国家ではありません。', '1. ヌスクァマは、現在、国家ではありません。')],
    ['英語の約束に at present を足す', mut('MISSION.en.md', '1. The operator does not promise that Nusquama will continue', '1. At present, the operator does not promise that Nusquama will continue')],
    ['README の写しから「現在」の定めを外す', mut('README.md', AT_README + '\n', '')],
    ['生成した声明の頁から定めを外す', Object.assign({}, x0, { 'site/mission.html': x0['site/mission.html'].split('「現在」と書いたことは').join('「いま」と書いたことは') })],
    ['記録の判定の数を変える', mut(AUD, '判定は、表現 2 件、問題なし 10 件で、合わせて 12 件です。', '判定は、表現 2 件、問題なし 9 件で、合わせて 11 件です。')],
    ['記録の条文の引用を一字変える', mut(AUD, '> ２ 定型約款準備者は、前項の規定による定型約款の変更をするときは、', '> ２ 定型約款準備者は、前項の規定による定型約款の変更をするときに、')],
    ['記録から決めた者を外す', mut(AUD, '2026-11-13 に利用者が求め、Claude が決めました。依頼していない弁護士が', '依頼していない弁護士が')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-14：形を保って詰める', '\n## 2026-11-14：形を保って詰める')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  ok('壊して確かめる：第 2 条（日本語と英語）・国の数（日本語と英語と表）・叙任の規程と利用規約と生成した頁・README の写しとリンク・弁護士の言い方（日本語と英語と README）・第 13 条・準拠法・「現在」の定め（頭と README と生成した頁）・いまの事実の文の「現在」（日本語と英語）・約束と断りに足した「現在」・年表・記録の数と引用と決めた者と弁護士の文、のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）',
    caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n82. 形を保って詰める：免責と責任の文、求めの二つの道、連絡先の形の文字を伏せる確認、名簿・配る頁・創作の断り・実在の栄誉の語（2026-11-14）');
{
  /* 点検の記録「2026-11-14：形を保って詰める」。免責と責任の文は、条文が許すところまでを書き、それより先へは書かない。
   * 確認はどれも決まった形を文字の上で見るだけで、言語モデルも外のサービスも使わない。見本は、ここで組み立てる（他人の文を置かない）。
   * 連絡先の形は、そのまま書くと tools/scan.js がこのファイルに掛かるので、ここで継いで作る。 */
  const { execFileSync } = require('child_process');
  const P = require('../tools/personal.js');
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD82 = '\n## 2026-11-14：形を保って詰める\n';
  const POL = ['disclaimer', 'terms', 'requests', 'privacy', 'legality'].flatMap((p) => ['policies/' + p + '.md', 'policies/' + p + '.en.md']);
  const files = POL.concat([AUD, 'KNIGHTS.md', 'KNIGHTS.en.md', '.github/workflows/personal.yml', '.github/workflows/labels.yml', 'tools/personal.js', 'verification/statutes-texts.json']);
  const siteFiles = walk(path.join(ROOT, 'site')).sort();
  const TEXT = /\.(html|svg|xml|txt|ics|json|css|js)$/i;
  const x0 = Object.assign(Object.fromEntries(files.map((f) => [f, read(f)])),
    Object.fromEntries(siteFiles.map((f) => ['site/' + f, TEXT.test(f) ? read('site/' + f) : null])));
  const MAIL = 'someone' + '@' + 'example.org', PHONE = '03' + '-1234-5678', POST = '〒' + '100-0001', CARD = '4111 ' + '1111 ' + '1111 ' + '1111', OK_MAIL = 'noreply' + '@anthropic.com';
  const SECRETS = [MAIL, PHONE, POST, CARD, '100-0001', '1234-5678'];
  const SAY = {
    'policies/disclaimer.md': ['叙任の願い出の様式で利用規約に同意した人に対し、運営者は、故意または重大な過失による場合を除き、サイトやリポジトリの利用から生じた損害について責任を負いません。\n日本の消費者契約法が適用される場合は、前の文を適用しません。そのときは、軽過失による損害を含め、同法と民法の定めるとおり責任を負います。\n様式で同意していない人（読むだけの人を含みます）との間では、運営者の責任は法令の定めるとおりです。\n法令が免除や制限を認めない責任を、免除したり制限したりするものではありません。\n',
      '運営者は、法令が責任を負わせる場合を除き、そうした行いについて責任を負いません。', '連絡先の形の文字を伏せることも、同じです。'],
    'policies/disclaimer.en.md': ['Towards a person who agreed to the Terms of Use in the application form for knighthood, the operator accepts no liability for damage arising from use of the site or the repository, except in cases of intent or gross negligence.\nWhere the Japanese Consumer Contract Act applies, the previous sentence does not apply. In that case the operator is liable as that Act and the Civil Code provide, including for damage caused by slight negligence.\nTowards anyone who has not agreed in the form, including those who only read, the operator is liable as the law provides.\nNothing here excludes or limits any liability the law does not allow to be excluded or limited.\n',
      'Except where the law makes the operator responsible, the operator is not responsible for such acts.', 'Nor does the masking of strings shaped like contact details.'],
    'policies/terms.md': ['変更は、頁の最終更新の日に効力を生じます。効力の生じる日をほかに示した定めは、その日に効力を生じます。', '変えた後の内容はその頁で示し、変えたことと効力の生じる日は、頁の最終更新の日と、その定めに書いた日で示します。',
      '名簿・王の正誤表・官報に載ったことは、訂正の正しさや、人の資格や人柄を保証するものではありません。', '記載に誤りや権利の侵害があると考えるときの手立ては、[削除・訂正・辞退の求め](./requests.md)です。法令が認めるほかの手立てを妨げるものではありません。',
      '願い出た人に、違約金や、法令が定める以上の損害の賠償を求めることはありません。', '読む人にとって、この規約はヌスクァマの仕組みを示すもので、双方が負うものは法令が定めます。'],
    'policies/terms.en.md': ["A change takes effect on the page's last-updated date. A provision that states another date for taking effect takes effect on that date.", 'This does not stand in the way of any other remedy the law allows.',
      "Appearing on the roll, in the King's errata or in the gazette does not guarantee that a correction is right, or anyone's qualifications or character.", 'Nothing here asks an applicant for a penalty, or for damages beyond what the law provides.'],
    'policies/requests.md': ['外したことが正しくなかったと分かったときは、元に戻し、書いた人に issue で知らせます。', '他人の権利が不当に侵害されていると信じるに足りる相当の理由があると運営者が考えたときは、外します。',
      'そう考えないときは、書いた人に、侵害されたとする情報と権利と理由を示し、外すことに同意するかを、その issue で尋ねます。尋ねた日から 7 日を経ても、同意しないという申出がなければ外します。', 'どの場合も、外すのは、権利を侵すとされた記載だけです。'],
    'policies/requests.en.md': ['Where taking it down turns out to have been wrong, it is put back, and the writer is told in the issue.', "Where the operator considers that there are reasonable grounds to believe another person's rights are being unjustly infringed, the entry is taken down.",
      'If 7 days pass from the day of the question without the writer saying that they do not agree, it is taken down.', 'In every case, only the entry said to infringe the right is taken down.'],
    'policies/privacy.md': ['見る形は、メールアドレス、電話番号、郵便番号、4 桁の組を四つ並べた番号、4 桁の組を三つ並べた番号の五つです。決まった形を文字の上で見るだけで、言語モデルも外のサービスも使いません。',
      '書いたのが運営者でないときは、見つけた文字だけを「' + P.MASK + '」の語に替え、ラベル「' + P.LABEL + '」を付け、種類ごとの数だけを書いたコメントを置きます。issue は閉じず、書き込みも止めません。', '見つけた文字は、コメントにも実行の記録にも書きません。記録に出すのは、決まった語と数だけです。'],
    'policies/privacy.en.md': ['It looks for five shapes: e-mail addresses, phone numbers, postal codes, numbers in four groups of four digits, and numbers in three groups of four digits.', 'The issue is not closed or locked.', 'The strings found are written neither in the comment nor in the run log.'],
    'policies/legality.md': ['運営者は、個人情報の露出と名誉や信用を傷つける記載はただちに外して後で確かめ、ほかは同項第1号か第2号の道で外す。'],
    'policies/legality.en.md': ['anything else is taken down by the route of item 1 or item 2 of that paragraph.'],
  };
  /* 無効になりうる形。消費者契約法第8条第1項の全部の免除と、同条第3項の、軽過失に限ると明らかにしない一部の免除（王の正誤表 5 の前の形）。
   * 第三者からの請求の負担を願い出た人へ移す形も置かない（決めごと 7 が固める、違約金も法令以上の賠償も求めない約束）。 */
  const VOID_JA = /一切の責任|いかなる(場合|損害)|法令が許す範囲で|法令の許す(限り|範囲)|責任を負わないものとします|補償しなければ|補償する(もの|義務)|肩代わり/;
  const VOID_EN = /\bany liability whatsoever|under any circumstances|in no event|to the (fullest|maximum) extent permitted|indemnif|hold harmless/i;
  const LIAB_JA = /責任を負いません|賠償の責めを負わない|賠償しません/, LIAB_EN = /\b(no liability|not liable|not responsible)\b/i;
  const sents = (t) => t.split(/\n+/).flatMap((l) => l.split(/(?<=。)|(?<=\.)\s+(?=[A-Z"(])/)).map((z) => z.trim()).filter(Boolean);
  /* 名簿の表。 */
  const ROLL = { 'KNIGHTS.md': '| 番 | 騎士 | 叙任の日 | 正した誤り | 願い出 |', 'KNIGHTS.en.md': '| No. | Knight | Knighted | Mistake corrected | Application |' };
  const ACCOUNT = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/, OUT = /^辞退（\d{4}-\d{2}-\d{2}）$/;
  const ISSUE = /^\[[^\]|]*\]\(https:\/\/github\.com\/cpsbvbng26-dotcom\/nusquama\/issues\/\d+\)$/;
  function roll(t, f) {
    const bad = [];
    const i = t.indexOf('\n' + ROLL[f] + '\n| --- | --- | --- | --- | --- |\n');
    if (i < 0) return [f + '：名簿の表の頭'];
    const rows = t.slice(i + 1).split('\n\n')[0].split('\n').slice(2);
    rows.forEach((l, k) => {
      const c = l.replace(/^\| | \|$/g, '').split(' | ');
      if (c.length !== 5) { bad.push(f + '：' + (k + 1) + ' 行の欄の数'); return; }
      const out = OUT.test(c[1]);
      if (c[0] !== String(k + 1) || !(ACCOUNT.test(c[1]) || out) || !/^\d{4}-\d{2}-\d{2}$/.test(c[2])) bad.push(f + '：' + (k + 1) + ' 行の番・騎士・日');
      if (P.mask(l).total > 0) bad.push(f + '：' + (k + 1) + ' 行に連絡先の形');
      if (out ? c[3] !== '' || c[4] !== '' : !c[3] || !ISSUE.test(c[4])) bad.push(f + '：' + (k + 1) + ' 行の要約と願い出');
    });
    return bad;
  }
  /* 配る頁。手で置いた画像と build.js が描く画像のほかは読まない。外へ要求せず、書体のファイルを持たない。 */
  const OWN = new Set(B.ASSETS.concat(B.DRAWN));
  const own = (p) => OWN.has(p) || /^territory-\d{4}\.svg$/.test(p);
  const plainHtml = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<\/(p|li|h\d|td|th|blockquote|summary|dt|dd|tr|caption|figcaption)>|<br>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  function served(x) {
    const bad = [];
    for (const k of Object.keys(x).filter((k) => k.startsWith('site/'))) {
      const f = k.slice(5), t = x[k];
      if (/\.(woff2?|ttf|otf|eot)$/i.test(f)) bad.push(f + '：書体のファイル');
      if (/\.(png|jpe?g|gif|webp|avif|svg|ico)$/i.test(f) && !own(f.split('/').pop())) bad.push(f + '：手で置いたものでも描いたものでもない画像');
      if (t === null) continue;
      if (/@font-face|@import|font-family\s*:[^;"]*url\(/i.test(t)) bad.push(f + '：書体か読み込み');
      if (/url\(\s*['"]?(?:https?:)?\/\//i.test(t)) bad.push(f + '：外を指す url()');
      if (/\.svg$/.test(f) && /<image\b|(?:xlink:)?href="(?:https?:)?\/\//.test(t)) bad.push(f + '：外を指す画像の中の参照');
      if (!/\.html$/.test(f)) continue;
      for (const m of t.matchAll(/<(img|script|link|iframe|source|video|audio|embed|object|track|input|frame)\b[^>]*>/gi)) {
        const tag = m[0];
        if (/^<link\b/i.test(tag) && /rel="(?:canonical|alternate)"/.test(tag)) continue;
        if (/\s(?:src|href|srcset|data|poster)="(?:https?:)?\/\//i.test(tag)) bad.push(f + '：外へ要求する ' + m[1]);
        if (/^<img\b/i.test(tag)) {
          const src = (/\ssrc="([^"]+)"/.exec(tag) || [])[1] || '';
          if (!own(src.split('/').pop()) || /srcset=/.test(tag)) bad.push(f + '：' + src);
        }
      }
      if (/<meta http-equiv="refresh"/i.test(t)) bad.push(f + '：refresh');
    }
    return bad;
  }
  /* 創作の断り。robots.txt と sitemap.xml と vercel.json は、機械が読む一覧と設定なので外す。
   * IndexNow の鍵のファイル（2026-11-24）も外す。中身は鍵そのものでなければならない（IndexNow の決まり）。外すのは build.js の鍵の名の一つだけで、検査 97 が形を見る。 */
  const MACHINE = ['robots.txt', 'sitemap.xml', 'vercel.json', B.INDEXNOW_KEY + '.txt'];
  function notice(x) {
    const bad = [];
    for (const k of Object.keys(x).filter((k) => k.startsWith('site/') && x[k] !== null && /\.(html|xml|txt|ics)$/.test(k))) {
      const f = k.slice(5), t = x[k];
      if (MACHINE.includes(f)) continue;
      if (f.endsWith('.html')) {
        const en = /<html lang="en">/.test(t);
        if (!(f === 'index.html' ? t.includes('これは創作であり、遊びです。') : t.includes('<p class="notice">' + (en ? B.NOTICE_EN : B.NOTICE) + '</p>'))) bad.push(f);
      } else if (!t.replace(/\r?\n[ \t]/g, '').replace(/\\([,;])/g, '$1').includes(B.NOTICE)) bad.push(f);
    }
    return bad;
  }
  /* 実在の栄誉の語。ヌスクァマや王国を指す文が、打ち消しや禁止の形のほかで、公式・主権・承認・国家・勲章などの語を持たない。 */
  const SUBJ = /ヌスクァマ|Nusquama|この国|王国|騎士王|ネモ一世|Kingdom|realm|Nemo I\b/;
  const RES = /公式|正式|公認|主権|承認|国家|独立国|勲章|栄典|叙勲|位階|爵位|政府|\b(?:official(?:ly)?|sovereign(?:ty)?|recogni[sz](?:ed|es|e|ing|tion)|state|statehood|nation|government|decorations?|honou?rs?|peerage|nobility)\b/i;
  const NEG = /ない|ません|ず[、。，]|ずに|なく|無い|禁じ|誤認|かのよう|以外|自称|訂正を頼|\b(?:not|no|neither|nor|never|without|none|nothing|as if|mistaken|other than|forbids?|self-declared|so-called)\b|n't|non-/i;
  function words(x) {
    const bad = [];
    for (const k of Object.keys(x).filter((k) => k.startsWith('site/') && x[k] !== null && /\.(html|xml|txt|ics)$/.test(k) && !MACHINE.includes(k.slice(5)))) {
      const t = k.endsWith('.html') ? plainHtml(x[k]) : x[k];
      for (const s of t.split(/\n+/).flatMap((l) => l.split(/(?<=。)|(?<=[.!?])\s+/)).map((z) => z.trim()).filter(Boolean)) if (SUBJ.test(s) && RES.test(s) && !NEG.test(s)) bad.push(k.slice(5) + '：' + s.slice(0, 30));
    }
    return bad;
  }
  /* 連絡先を伏せる確認を、自分で作った出来事の見本で動かす。道具の写しを別のところに置いて、そこで走らせる。 */
  function fixtures(src) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nusquama-82-'));
    fs.mkdirSync(path.join(dir, 'tools')); fs.mkdirSync(path.join(dir, 'docs'));
    for (const f of ['tools/knighting.js', 'tools/scan.js', 'tools/knighting-form.yml', AUD]) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
    fs.writeFileSync(path.join(dir, 'tools', 'personal.js'), src);
    const ev = (o) => Object.assign({ repository: { owner: { login: 'cpsbvbng26-dotcom' } } }, o);
    const reader = { login: 'reader-one', type: 'User' }, owner = { login: 'cpsbvbng26-dotcom', type: 'User' };
    const issue = (o) => Object.assign({ number: 1, user: reader, labels: [], created_at: '2026-11-14T03:00:00Z' }, o);
    const F = {
      other: [ev({ issue: issue({}) }), { title: 'Q ' + PHONE, body: 'mail ' + MAIL + ' post ' + POST + ' card ' + CARD }],
      owner: [ev({ issue: issue({ user: owner }) }), { title: 'Q', body: 'mail ' + MAIL }],
      bot: [ev({ issue: issue({}), comment: { id: 77, user: { login: 'github-actions[bot]', type: 'Bot' } } }), { body: 'mail ' + MAIL }],
      comment: [ev({ issue: issue({ user: owner }), comment: { id: 78, user: reader } }), { body: 'tel ' + PHONE }],
      paused: [ev({ issue: issue({ labels: [{ name: '叙任' }] }) }), { title: '叙任の願い出：x', body: 'mail ' + MAIL }],
      pr: [ev({ issue: issue({ pull_request: {} }), comment: { id: 79, user: reader } }), { body: 'mail ' + MAIL }],
      clean: [ev({ issue: issue({}) }), { title: 'Q', body: 'no contact here, 2026-11-14' }],
      allowed: [ev({ issue: issue({}) }), { title: 'Q', body: 'trailer ' + OK_MAIL }],
    };
    const runner = `const P = require(${JSON.stringify(path.join(dir, 'tools', 'personal.js'))});
const F = ${JSON.stringify(F)};
(async () => { const out = {};
  for (const [k, [event, cur]] of Object.entries(F)) {
    const calls = [], logs = [];
    /* 2026-11-15 から、道具はコメントを頁ごとに読み直し、コメントの出来事では issue も読み直す。見本の issue は、伏せる形のない文にする。 */
    const gh = async (m, p, b) => { calls.push([m, p, b || null]); if (m === 'GET') return /per_page=100(&page=\\d+)?$/.test(p) ? [] : (event.comment && p === '/issues/' + event.issue.number ? { title: 'Q', body: 'no contact here' } : cur); return {}; };
    try { await P.run(event, gh, (s) => logs.push(String(s))); } catch (e) { logs.push('ERR'); }
    out[k] = { calls, logs };
  }
  process.stdout.write(JSON.stringify(out)); })();`;
    fs.writeFileSync(path.join(dir, 'run.js'), runner);
    try { return JSON.parse(execFileSync(process.execPath, [path.join(dir, 'run.js')], { cwd: dir, encoding: 'utf8' })); } catch (e) { return null; }
    finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  const SAFE = /^(見つからない|伏せる|運営者の書いたもの|bot の書いたもの|PR の会話は扱わない|叙任の願い出の確認が断りに替える)(：[^ 、：]+ \d+(、[^ 、：]+ \d+)*)?$/;
  function code(r) {
    if (!r) return ['見本が動かない'];
    const bad = [];
    const leaks = (v) => SECRETS.some((s) => JSON.stringify(v).includes(s));
    const writes = (k) => r[k].calls.filter(([m]) => m !== 'GET');
    for (const [k, v] of Object.entries(r)) {
      if (!v.logs.length || !v.logs.every((l) => SAFE.test(l)) || leaks(v.logs)) bad.push(k + '：記録に決まった語と数のほかが出る');
      if (writes(k).some(([m, p, b]) => (b && (b.state || b.lock_reason)) || /\/lock$/.test(p))) bad.push(k + '：閉じるか書き込みを止める');
      if (leaks(writes(k))) bad.push(k + '：見つけた文字を書く');
    }
    for (const k of ['owner', 'bot', 'paused', 'pr', 'clean', 'allowed']) if (writes(k).length) bad.push(k + '：手を出す');
    const o = writes('other');
    const edit = o.find(([m, p]) => m === 'PATCH' && p === '/issues/1');
    if (!edit || !edit[2].body.includes('mail ' + P.MASK + ' post ' + P.MASK) || !edit[2].title.includes(P.MASK)) bad.push('other：文字だけを伏せない');
    if (!o.some(([m, p, b]) => m === 'POST' && p === '/issues/1/labels' && JSON.stringify(b) === JSON.stringify({ labels: [P.LABEL] }))) bad.push('other：ラベル');
    const note = o.find(([m, p]) => m === 'POST' && p === '/issues/1/comments');
    if (!note || !note[2].body.startsWith(P.MARK) || !note[2].body.includes('メールアドレス 1、カードの番号の形 1、個人番号の形 0、電話番号 1、郵便番号の形 1')) bad.push('other：数のコメント');
    const c = writes('comment');
    if (!c.some(([m, p, b]) => m === 'PATCH' && p === '/issues/comments/78' && b.body === 'tel ' + P.MASK)) bad.push('comment：コメントの文字を伏せない');
    if (r.paused.logs[0] !== '叙任の願い出の確認が断りに替える') bad.push('paused：叙任の願い出の確認に任せない');
    return bad;
  }
  function verdict(x, r) {
    const bad = [];
    for (const [f, xs] of Object.entries(SAY)) for (const s of xs) if (!x[f].includes(s)) bad.push(f + '：' + s.slice(0, 24));
    for (const f of ['policies/disclaimer.md', 'policies/terms.md']) for (const s of sents(x[f])) {
      if (VOID_JA.test(s)) bad.push(f + '：無効になりうる形：' + s.slice(0, 24));
      if (LIAB_JA.test(s) && !/故意または重大な過失による場合を除き|法令が責任を負わせる場合を除き/.test(s)) bad.push(f + '：除外のない免責：' + s.slice(0, 24));
    }
    for (const f of ['policies/disclaimer.en.md', 'policies/terms.en.md']) for (const s of sents(x[f])) {
      if (VOID_EN.test(s)) bad.push(f + '：void form：' + s.slice(0, 24));
      if (LIAB_EN.test(s) && !/except in cases of intent or gross negligence|Except where the law makes the operator responsible/i.test(s)) bad.push(f + '：除外のない免責：' + s.slice(0, 24));
    }
    if (/運営者は、故意または重大な過失による場合を除き、サイトやリポジトリの利用から生じた損害について責任を負いません。/.test(x['policies/disclaimer.md'].replace('叙任の願い出の様式で利用規約に同意した人に対し、運営者は、', ''))) bad.push('免除の範囲を戻した');
    /* 数：照会の日数は、取り寄せた第3条第2項第2号の「七日」と同じ。確認の見る形の数は、道具の形の数と同じ。 */
    const st = JSON.parse(x['verification/statutes-texts.json']);
    if (!(st['情報流通プラットフォーム対処法 第3条'] || '').includes('照会を受けた日から七日を経過しても') || !x['policies/requests.md'].includes('尋ねた日から 7 日を経ても')) bad.push('照会の日数');
    if (P.KINDS.length !== 5 || !x['policies/privacy.md'].includes('の五つです。') || !x['policies/privacy.en.md'].includes('It looks for five shapes')) bad.push('形の数');
    /* ワークフロー。issue の文をシェルにも環境変数にも入れない。 */
    const wf = x['.github/workflows/personal.yml'];
    if (!/issues:\n {4}types: \[opened, edited, reopened\]\n {2}issue_comment:\n {4}types: \[created, edited\]\n/.test(wf) || !wf.includes('      - run: node tools/personal.js\n        env:\n          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n')
      || /github\.event\.(issue|comment)\.(title|body)/.test(wf) || (wf.match(/\$\{\{/g) || []).length !== 2) bad.push('ワークフロー');
    if (!x['.github/workflows/labels.yml'].includes('gh label create "' + P.LABEL + '"')) bad.push('ラベルの workflow');
    for (const f of Object.keys(ROLL)) bad.push(...roll(x[f], f));
    bad.push(...served(x), ...notice(x).map((f) => '断りのない頁：' + f), ...words(x));
    bad.push(...code(r));
    /* 記録の節。 */
    const a = x[AUD], i = a.indexOf(HEAD82), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const s = i < 0 ? '' : a.slice(i, j);
    const t0 = s.indexOf('\n### 確かめ直した表\n');
    const rows = t0 < 0 ? [] : s.slice(t0).split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 |') && !l.startsWith('| --- |')).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    const KINDS82 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
    if (rows.length < 12 || !rows.every((y) => y.length === 6 && KINDS82.includes(y[4]))) bad.push('記録の表の形');
    const counted = KINDS82.filter((k) => rows.some((y) => y[4] === k)).map((k) => k + ' ' + rows.filter((y) => y[4] === k).length + ' 件');
    const m = /判定は、([^。]+)で、合わせて (\d+) 件です。/.exec(s);
    if (!m || m[1].split('、').sort().join() !== counted.sort().join() || Number(m[2]) !== rows.length) bad.push('記録の判定の数');
    const decided = s.split('2026-11-14 に Claude が決めました。').slice(1);
    const nd = (s.match(/\n2026-11-14 に Claude が決めました。/g) || []).length;
    if (nd < 9 || !decided.every((z) => /ためです。/.test(z.split('\n\n')[0]))) bad.push('記録の決めた者と理由');
    const quotes = [...s.matchAll(/<!-- 条文 (.+?) -->\n> ([^\n]+)\n/g)];
    if (quotes.length < 10 || !quotes.every((q) => (st[q[1]] || '').includes(q[2]))) bad.push('記録の条文の引用');
    const shaRows = [...s.matchAll(/^\| ([^|]+?第\d+条(?:の\d+)?) \| `([0-9a-f]{64})` \|$/gm)];
    const S = JSON.parse(read('verification/statutes.json'));
    if (shaRows.length !== 22 || !shaRows.every((q) => S.statutes.some((e) => (e.name + e.label) === q[1] && e.sha256 === q[2])) || !s.includes('の 22 の条です。') || !s.includes('そのうち 16 の条は') || !s.includes('の 6 の条は')) bad.push('記録の取り寄せた条と SHA-256');
    if (!/取り寄せの実行は 43589314023 で、結果は同じ枝の `harden-probe\.json` にあります。/.test(s)) bad.push('記録の取り寄せの実行');
    if (!s.includes('この節には効力の日を置きません') && !s.includes('この節の直しには、効力の日を置きません。')) bad.push('記録の効力の日');
    if (!s.includes('（未確認）') || !s.includes('この節も、弁護士の確認は受けていません。') || /弁護士(が|の)(確かめ|確認し)(た|まし)/.test(s)) bad.push('記録の未確認と弁護士の文');
    return bad;
  }
  const r0 = fixtures(x0['tools/personal.js']);
  const now = verdict(x0, r0);
  ok('免責と責任の文（日本語と英語）が、同意した人への免除・消費者契約法の文・法令の定めるとおりの文・法令が責任を負わせる場合の除外を持ち、無効になりうる形を持たない。利用規約が変更の効力の日と手立てを、求めが情報流通プラットフォーム対処法第3条第2項の二つの道（7 日は条文の七日）を書く。連絡先を伏せる確認が見本で、運営者・bot・PR・受付の停止の願い出には手を出さず、文字だけを伏せ、閉じず、見つけた文字をコメントにも記録にも書かない。名簿・配る頁（' + siteFiles.length + '）・創作の断り・実在の栄誉の語・記録の節がそろう',
    now.length === 0, now.slice(0, 8).join(' / '));
  const mut = (f, a, b) => { if (!x0[f] || !x0[f].includes(a)) throw new Error('検査 82 の壊し方が当たらない：' + f + '：' + a.slice(0, 30)); return Object.assign({}, x0, { [f]: x0[f].replace(a, b) }); };
  const add = (k, v) => Object.assign({}, x0, { [k]: v });
  const rollRow = (f, row) => mut(f, ROLL[f] + '\n| --- | --- | --- | --- | --- |\n', ROLL[f] + '\n| --- | --- | --- | --- | --- |\n' + row + '\n');
  const GOOD = '| 1 | reader-one | 2026-12-01 | 綴りを正した（[訂正](https://example.org/fix)） | [#9](https://github.com/cpsbvbng26-dotcom/nusquama/issues/9) |';
  const pageJa = 'site/policies/terms.html', pageEn = 'site/policies/terms.en.html';
  const breaks = [
    ['免除を、同意した人に限らない形に戻す', mut('policies/disclaimer.md', '叙任の願い出の様式で利用規約に同意した人に対し、運営者は、', '運営者は、')],
    ['読む人との間は法令の定めるとおりの文を外す', mut('policies/disclaimer.md', '様式で同意していない人（読むだけの人を含みます）との間では、運営者の責任は法令の定めるとおりです。\n', '')],
    ['英語の免除の範囲を外す', mut('policies/disclaimer.en.md', 'Towards a person who agreed to the Terms of Use in the application form for knighthood, the operator', 'The operator')],
    ['消費者契約法の文を外す', mut('policies/disclaimer.md', '日本の消費者契約法が適用される場合は、前の文を適用しません。そのときは、軽過失による損害を含め、同法と民法の定めるとおり責任を負います。\n', '')],
    ['全部の免除を書き足す', mut('policies/disclaimer.md', 'ヌスクァマは無償の創作です。\n', 'ヌスクァマは無償の創作です。\n運営者は、一切の責任を負いません。\n')],
    ['軽過失と明らかにしない一部の免除を書き足す', mut('policies/terms.md', '詳しくは[免責事項](./disclaimer.md)にあります。\n', '詳しくは[免責事項](./disclaimer.md)にあります。\n運営者は、法令が許す範囲で責任を負いません。\n')],
    ['除外のない免責を書き足す', mut('policies/terms.md', '詳しくは[免責事項](./disclaimer.md)にあります。\n', '詳しくは[免責事項](./disclaimer.md)にあります。\n運営者は、名簿の誤りについて責任を負いません。\n')],
    ['英語に無効になりうる形を書き足す', mut('policies/terms.en.md', 'The [Disclaimer](./disclaimer.en.md) has the details.\n', 'The [Disclaimer](./disclaimer.en.md) has the details.\nTo the fullest extent permitted by law, the operator disclaims all warranties.\n')],
    ['願い出た人に補償させる', mut('policies/terms.md', '願い出た人に、違約金や、法令が定める以上の損害の賠償を求めることはありません。', '願い出た人は、第三者からの請求について運営者に補償しなければなりません。')],
    ['英語に indemnity を書き足す', mut('policies/terms.en.md', 'This does not stand in the way of any other remedy the law allows.', 'This does not stand in the way of any other remedy the law allows. Applicants shall indemnify the operator.')],
    ['変更の効力の日の文を外す', mut('policies/terms.md', '変更は、頁の最終更新の日に効力を生じます。効力の生じる日をほかに示した定めは、その日に効力を生じます。\n', '')],
    ['手立ての文を外す', mut('policies/terms.md', '法令が認めるほかの手立てを妨げるものではありません。', '')],
    ['照会の日数を変える', mut('policies/requests.md', '尋ねた日から 7 日を経ても', '尋ねた日から 3 日を経ても')],
    ['英語の照会の道を外す', mut('policies/requests.en.md', 'If 7 days pass from the day of the question without the writer saying that they do not agree, it is taken down.', '')],
    ['外すのは記載だけの文を外す', mut('policies/requests.md', 'どの場合も、外すのは、権利を侵すとされた記載だけです。\n', '')],
    ['戻す文を外す', mut('policies/requests.md', '外したことが正しくなかったと分かったときは、元に戻し、書いた人に issue で知らせます。\n', '')],
    ['個人情報の取り扱いの形の数を変える', mut('policies/privacy.md', '4 桁の組を三つ並べた番号の五つです。', '4 桁の組を三つ並べた番号の六つです。')],
    ['閉じないと書いた文を外す', mut('policies/privacy.md', 'issue は閉じず、書き込みも止めません。受付の停止', '受付の停止')],
    ['英語の記録に書かない文を外す', mut('policies/privacy.en.md', 'The strings found are written neither in the comment nor in the run log.', '')],
    ['適法性の説明を前の文に戻す', mut('policies/legality.md', '運営者は、個人情報の露出と名誉や信用を傷つける記載はただちに外して後で確かめ、ほかは同項第1号か第2号の道で外す。', '運営者は、判断の前にただちに外し、外したあとで、外したことが正しかったかを確かめる。')],
    ['免責事項から伏せる確認の止まりを外す', mut('policies/disclaimer.md', '連絡先の形の文字を伏せることも、同じです。', '')],
    ['ワークフローが本文を環境変数に入れる', mut('.github/workflows/personal.yml', '          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n', '          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n          BODY: ${{ github.event.issue.body }}\n')],
    ['ワークフローがコメントで動かない', mut('.github/workflows/personal.yml', '  issue_comment:\n    types: [created, edited]\n', '')],
    ['ラベルを作らない', mut('.github/workflows/labels.yml', 'gh label create "' + P.LABEL + '"', 'gh label create "x"')],
    ['名簿に整った行を足しても通る（壊していない見本）', rollRow('KNIGHTS.md', GOOD), true],
    ['名簿の要約にメールアドレスを書く', rollRow('KNIGHTS.md', GOOD.replace('綴りを正した', '綴りを正した ' + MAIL))],
    ['名簿に本名の欄を足す', rollRow('KNIGHTS.md', GOOD.replace('| reader-one |', '| reader-one | 山田 太郎 |'))],
    ['名簿の騎士の欄に本名を書く', rollRow('KNIGHTS.md', GOOD.replace('reader-one', 'Taro Yamada'))],
    ['名簿の叙任の日を日付でなくする', rollRow('KNIGHTS.md', GOOD.replace('2026-12-01', '12 月 1 日'))],
    ['英語の名簿の願い出がほかのサイトを指す', rollRow('KNIGHTS.en.md', GOOD.replace('https://github.com/cpsbvbng26-dotcom/nusquama/issues/9', 'https://example.org/9'))],
    ['名簿の辞退の行に要約を残す', rollRow('KNIGHTS.md', GOOD.replace('| reader-one |', '| 辞退（2026-12-02） |'))],
    ['頁が外の画像を読む', mut(pageJa, '</main>', '<img src="https://cdn.example.org/x.png" alt="">\n</main>')],
    ['頁が外の書体を読む', mut(pageEn, '</head>', '<link rel="stylesheet" href="//fonts.example.org/a.css">\n</head>')],
    ['頁が書体を組み込む', mut(pageJa, '</head>', '<style>@font-face{font-family:x;src:url(a.woff2)}</style>\n</head>')],
    ['書体のファイルを配る', add('site/a.woff2', null)],
    ['手で置いていない画像を配る', add('site/photo.jpg', null)],
    ['頁が手で置いていない画像を読む', mut(pageJa, '</main>', '<img src="../photo.jpg" alt="写真（創作）">\n</main>')],
    ['国旗の中に外の画像を置く', mut('site/flag.svg', '</svg>', '<image href="https://example.org/a.png"/></svg>')],
    ['正誤の頁から断りを外す', mut('site/errata/1.html', '<p class="notice">' + B.NOTICE + '</p>', '')],
    ['英語の頁から断りを外す', mut('site/errata/1.en.html', '<p class="notice">' + B.NOTICE_EN + '</p>', '')],
    ['官報の配信から断りを外す', mut('site/gazette.xml', '<subtitle>' + B.NOTICE + '</subtitle>', '<subtitle>官報</subtitle>')],
    ['鍵でない 32 桁の名の文書を、断りなしで配る', add('site/' + '0'.repeat(32) + '.txt', '0'.repeat(32))],
    ['頁にヌスクァマを主権国家と書く', mut(pageJa, '</main>', '<p>ヌスクァマは、主権を持つ独立国です。</p>\n</main>')],
    ['英語の頁に公式に承認されたと書く', mut(pageEn, '</main>', '<p>Nusquama is an officially recognised state.</p>\n</main>')],
    ['打ち消した文は通る（壊していない見本）', mut(pageJa, '</main>', '<p>ヌスクァマは国家ではなく、主権も主張しません。</p>\n<p>The Kingdom of Nusquama is not a state.</p>\n</main>'), true],
    ['記録の判定の数を変える', mut(AUD, '判定は、漏れ 4 件、表現 1 件、根拠不足 6 件、問題なし 7 件で、合わせて 18 件です。', '判定は、漏れ 4 件、表現 1 件、根拠不足 6 件、問題なし 8 件で、合わせて 19 件です。')],
    ['記録の条文の引用を一字変える', mut(AUD, '当該発信者が当該照会を受けた日から七日を経過しても', '当該発信者が当該照会を受けた日から十日を経過しても')],
    ['記録の SHA-256 を一字変える', mut(AUD, '| 民法第522条 | `35978547', '| 民法第522条 | `35978548')],
    ['記録から決めた者を外す', mut(AUD, '2026-11-14 に Claude が決めました。この節の直しには、', 'この節の直しには、')],
    ['記録から未確認を外す', mut(AUD, '届出に費用が要るかも確かめていません（未確認）。', '届出には費用が要ります。')],
    /* 2026-11-14：この節の後に「突き合わせの受付」の節が加わったので、その見出しを狙う。 */
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-14：突き合わせの受付', '\n## 2026-11-14：突き合わせの受付')],
  ];
  const CODE = [
    ['道具が記録に本文を出す', "log(d.why + (d.counts ? '：' + tally(d.counts) : ''));", 'log(d.why + JSON.stringify(cur));'],
    ['道具が運営者の issue も伏せる', 'if (author.login && author.login === owner) return', 'if (false) return'],
    ['道具が bot のコメントも伏せる', "if (author.type === 'Bot') return", 'if (false) return'],
    ['道具が PR の会話も伏せる', 'if (issue.pull_request) return', 'if (false) return'],
    ['道具が受付の停止の願い出にも手を出す', 'if (!isComment && K.target(', 'if (false && K.target('],
    ['道具が issue を閉じる', "  await github('POST', '/issues/' + n + '/labels'", "  await github('PATCH', '/issues/' + n, { state: 'closed', state_reason: 'not_planned' });\n  await github('POST', '/issues/' + n + '/labels'"],
    ['道具が本文をすべて消す', '{ title: d.title, body: d.body }', "{ title: d.title, body: '' }"],
    ['道具がメールアドレスを見逃す', 're: /[A-Za-z0-9._%+-]+@', 're: /[A-Za-z0-9._%+-]+@@'],
    ['道具がコメントに見つけた文字を書く', "const body = note(sum, d.kind || (event.comment ? 'comment' : 'issue'));", "const body = note(sum, d.kind || (event.comment ? 'comment' : 'issue')) + String(cur.body);"],
  ];
  const caught = breaks.filter(([, y, pass]) => (verdict(y, r0).length === 0) === !!pass).map(([k]) => k);
  const caughtCode = CODE.filter(([, a, b]) => { if (!x0['tools/personal.js'].includes(a)) return false; return verdict(x0, fixtures(x0['tools/personal.js'].replace(a, b))).length > 0; }).map(([k]) => k);
  ok('壊して確かめる：免除の範囲・消費者契約法の文・無効になりうる形（日本語と英語）・補償・変更の効力・手立て・照会の日数と道・記載だけ・戻すこと・形の数・閉じないこと・記録に書かないこと・適法性の説明・ワークフロー・ラベル・名簿・外の画像と書体・手で置いていない画像・断り・実在の栄誉の語・記録の数と引用と SHA-256 と決めた者と未確認と弁護士の文のどれでも落ち、整った見本は通る（' + caught.length + ' / ' + breaks.length + '）',
    caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
  ok('壊して確かめる：連絡先を伏せる道具が、記録に本文を出す・運営者や bot や PR や受付の停止の願い出に手を出す・閉じる・本文をすべて消す・形を見逃す・コメントに文字を書く、のどれでも落ちる（' + caughtCode.length + ' / ' + CODE.length + '）',
    caughtCode.length === CODE.length, CODE.filter(([k]) => !caughtCode.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n83. 突き合わせの受付：誤りの知らせは引いた語を突き合わせ、求めは閉じず、叙任の受付に戻すときの場所の確かめを規程に書く（2026-11-14）');
{
  /* 2026-11-14 に利用者が求め、Claude が決めた。道具（.github/checked-intake/verify.js）は、これを使うリポジトリのどれでも同じファイルで、
   * ここでは設定・様式・規程・記録を確かめ、道具の自己検査を走らせる。 */
  const CI = require('../.github/checked-intake/verify.js');
  const x0 = {
    conf: JSON.parse(read('.github/checked-intake/config.json')), form: read('.github/ISSUE_TEMPLATE/error.yml'),
    kj: read('policies/knighting.md'), ke: read('policies/knighting.en.md'), tj: read('policies/terms.md'), te: read('policies/terms.en.md'),
    rj: read('policies/requests.md'), re: read('policies/requests.en.md'), aud: read('docs/legal-audit-2026-11-12.md'),
  };
  const HEAD = '\n## 2026-11-14：突き合わせの受付\n';
  const KINDS = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const TEXTS = Object.values(JSON.parse(read('verification/statutes-texts.json'))).map((t) => t.replace(/\s+/g, ''));
  function verdict(x) {
    const bad = [];
    const c = x.conf;
    if (c.from !== '2026-12-01' || (c.forms || []).length !== 1 || c.forms[0].label !== '誤り' || c.forms[0].kind !== 'quote' || c.forms[0].quote[0] !== '書いてあること') bad.push('設定');
    if (!['求め', '叙任'].every((l) => (c.neverClose || []).includes(l))) bad.push('閉じないラベル');
    if (!x.form.includes('label: 書いてあること') || !x.form.includes('2026-12-01 から、この様式は「突き合わせの受付」で確かめます。') || !x.form.includes('突き合わせの受付は、どの issue も閉じません。') || !x.form.includes('自分についての記載の訂正や削除')) bad.push('誤りの知らせの様式');
    for (const t of ['受付は止めたままです。この節は、受付に戻すときの条件を定めるもので、受付に戻すことを決めるものではありません。', 'ORCID iD を持たない人からは、受付に戻ったあとも、願い出を受けません。',
      '国籍は読みません。GitHub のプロフィールは読みません。', 'ORCID の項目が日本を指し、issue を開く 30 日以上前に足されたものであるときに限り、日本に住んでいると確かめたとします。',
      '偽りの記録を 30 日保つ人は、通ることがあります。', '読んだ国と組織は、残さず、書かず、実行の記録にも出しません。']) if (!x.kj.includes(t)) bad.push('叙任の規程：' + t.slice(0, 12));
    for (const t of ['Applications stay paused. This section sets the condition for reopening; it does not decide to reopen.', 'From a person without an ORCID iD, applications are not received, even after reopening.',
      'a person who keeps false records for 30 days can still pass']) if (!x.ke.includes(t)) bad.push('Rules on Knighting: ' + t.slice(0, 20));
    if (!x.tj.includes('予告：2026-12-01 から、その日以後に開かれた誤りの知らせの issue は、突き合わせの受付で確かめます。') || !x.te.includes('Notice: from 2026-12-01, an error report issue opened on or after that day is checked by the checked intake.')) bad.push('利用規約の予告');
    if (!x.rj.includes('突き合わせの受付は、どの issue も閉じず、鍵も掛けず、運営者が読みます。') || !x.re.includes('The checked intake never closes or locks an issue; the operator reads every one.')) bad.push('求めの規程');
    const at = x.aud.indexOf(HEAD), end = x.aud.indexOf('\n## 調べた法令\n');
    if (at < 0 || end < at) return bad.concat(['記録の節']);
    const sec = x.aud.slice(at, x.aud.indexOf('\n## ', at + 5));
    const rows = sec.split('\n').filter((l) => /^\| (?!---|箇所 \|)/.test(l)).map((l) => l.slice(2, -2).split(' | '));
    if (rows.length < 6 || !rows.every((r) => r.length === 6 && KINDS.includes(r[4]))) bad.push('記録の表');
    const n = (k) => rows.filter((r) => r[4] === k).length;
    if (!sec.includes('判定は、誤り ' + n('誤り') + ' 件、根拠不足 ' + n('根拠不足') + ' 件、漏れ ' + n('漏れ') + ' 件、表現 ' + n('表現') + ' 件、問題なし ' + n('問題なし') + ' 件で、合わせて ' + rows.length + ' 件です。')) bad.push('記録の判定の数');
    if (!sec.includes('2026-11-14 に利用者が求め、Claude が決めました。') || rows.some((r) => !/2026-11-14 に Claude が決めました。[^|]*ためです$/.test(r[5]))) bad.push('決めた者と理由');
    for (const r of rows.filter((y) => /法 第/.test(y[1]))) for (const m of r[2].matchAll(/「([^「」]+)」/g)) if (!TEXTS.some((t) => t.includes(m[1].replace(/\s+/g, '')))) bad.push('取り寄せた文にない引用：' + m[1].slice(0, 12));
    if (!sec.includes('この節も、弁護士の確認は受けていません。') || /弁護士(が|の)(確かめ|確認し)(た|まし)/.test(sec)) bad.push('弁護士の文');
    return bad;
  }
  const v0 = verdict(x0);
  let selfTest = '';
  try { selfTest = require('child_process').execFileSync('node', [path.join(ROOT, '.github', 'checked-intake', 'verify.js'), '--test'], { encoding: 'utf8' }); } catch (e) { selfTest = String(e.stdout || ''); }
  const requests = ['この記載の削除を求めます。', '私の氏名を訂正してください。', '名簿から辞退します。', '自分の個人情報が載っています。', '同意を撤回します。'];
  const legalOk = requests.every((r) => CI.legalRequest(r)) && Object.keys(CI.actionFor('quote', { ok: false, reason: 'absent' }, { legal: true })).join() === 'add,remove'
    && CI.specFor({ labels: ['求め'], created_at: '2026-12-02T00:00:00Z' }, x0.conf) === null && CI.specFor({ labels: ['誤り', '叙任'], created_at: '2026-12-02T00:00:00Z' }, x0.conf) === null
    && CI.specFor({ labels: ['誤り'], created_at: '2026-11-30T00:00:00Z' }, x0.conf) === null && CI.specFor({ labels: ['誤り'], created_at: '2026-12-02T00:00:00Z' }, x0.conf) !== null;
  ok('設定・誤りの知らせの様式・叙任の規程の場所の確かめ（日本語と英語）・利用規約の予告・求めの規程・記録の節がそろい、道具の自己検査が通り、求めは閉じない',
    v0.length === 0 && /\d+ passed, 0 failed/.test(selfTest) && legalOk, v0.join(' / ') + (legalOk ? '' : ' / 求め'));
  const mut = (k, a, b) => Object.assign({}, x0, { [k]: x0[k].replace(a, b) });
  const breaks = [
    ['求めのラベルを閉じないものから外す', Object.assign({}, x0, { conf: Object.assign({}, x0.conf, { neverClose: ['叙任'] }) })],
    ['効力の日を早める', Object.assign({}, x0, { conf: Object.assign({}, x0.conf, { from: '2026-11-15' }) })],
    ['様式から閉じない断りを外す', mut('form', '突き合わせの受付は、どの issue も閉じません。', '')],
    ['ORCID iD のない人を受ける', mut('kj', 'ORCID iD を持たない人からは、受付に戻ったあとも、願い出を受けません。', 'ORCID iD を持たない人は、本人の申告で受けます。')],
    ['所在の欄を読む', mut('kj', '国籍は読みません。GitHub のプロフィールは読みません。', '国籍は読みません。GitHub のプロフィールの所在の欄も読みます。')],
    ['30 日を外す', mut('kj', 'issue を開く 30 日以上前に足されたものであるときに限り', 'issue を開くときにあるときに限り')],
    ['限りの文を外す', mut('ke', 'a person who keeps false records for 30 days can still pass', 'no one can pass with false records')],
    ['予告を外す', mut('tj', '予告：2026-12-01 から、その日以後に開かれた誤りの知らせの issue は、突き合わせの受付で確かめます。', '')],
    ['求めの規程から閉じない文を外す', mut('re', 'The checked intake never closes or locks an issue; the operator reads every one.', 'Error reports that fail are closed.')],
    ['記録の節を外す', mut('aud', HEAD, '\n## 突き合わせ\n')],
    ['記録の判定の数を変える', mut('aud', '漏れ 1 件、表現 0 件、問題なし 7 件で、合わせて 8 件です。', '漏れ 0 件、表現 0 件、問題なし 7 件で、合わせて 8 件です。')],
    ['記録の引用を一語変える', mut('aud', '「七日を経過しても当該発信者から', '「十日を経過しても当該発信者から')],
    ['決めた者を外す', mut('aud', 'ORCID iD を持たない人からは受けません。2026-11-14 に Claude が決めました。', 'ORCID iD を持たない人からは受けません。')],
    ['記録から弁護士の文を外す', mut('aud', 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-15：十八度目の点検', '\n## 2026-11-15：十八度目の点検')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  ok('壊して確かめる：閉じないラベル・効力の日・様式の断り・ORCID iD のない人・所在の欄で受けること・30 日・限りの文（英語）・予告・求めの規程（英語）・記録の節と判定の数と引用と決めた者と弁護士の文のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）',
    caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n84. 十八度目の点検：突き合わせの受付はどの issue も閉じず、鍵も掛けず、持ち主の出来事に手を出さず、求めの規程は「自分についての記載の訂正」と書き、叙任の規程は GitHub の所在の欄を読まない（2026-11-15）');
{
  /* 2026-11-15 に、読むだけの十八度目の点検が見つけた。語の並びは求めの書き方を拾いきれず、閉じる道が残る限り求めを閉じえた。
   * 求めの規程の「誤りの知らせでも…訂正…を求めると読める issue」は、文そのものが食い違っていた。叙任の規程は、自由な文の所在の欄を
   * 読むとしていた。直し方は 2026-11-15 に Claude が決めた。 */
  const CI = require('../.github/checked-intake/verify.js');
  const code = (t) => String(t || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const x0 = {
    js: read('.github/checked-intake/verify.js'), conf: read('.github/checked-intake/config.json'), form: read('.github/ISSUE_TEMPLATE/error.yml'),
    rj: read('policies/requests.md'), re: read('policies/requests.en.md'), tj: read('policies/terms.md'), te: read('policies/terms.en.md'),
    kj: read('policies/knighting.md'), ke: read('policies/knighting.en.md'), ej: read('ERRATA.md'), ee: read('ERRATA.en.md'), readme: read('README.md'),
    aud: read('docs/legal-audit-2026-11-12.md'),
  };
  const HEAD = '\n## 2026-11-15：十八度目の点検\n';
  const KINDS = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const TEXTS = Object.values(JSON.parse(read('verification/statutes-texts.json'))).map((t) => t.replace(/\s+/g, ''));
  const OLD = ['誤りの知らせでも削除・訂正・辞退・権利・個人の情報・同意を求めると読める issue', '引いた語がなければ閉じます', '決まった文のコメントを付けて閉じます', 'closed if the quoted words are not found',
    'the issue is closed with a fixed comment', 'are never closed automatically; the operator reads them', '所在の欄は自由に書ける文なので', 'and the location field of the GitHub profile'];
  function verdict(x) {
    const bad = [];
    let c = {};
    try { c = JSON.parse(x.conf); } catch (e) { bad.push('設定が読めない'); }
    if (!(c.neverClose || []).includes('needs a person')) bad.push('設定の neverClose に needs a person がない');
    if (CI.closeOrLock(code(x.js).split('function closeOrLock')[0]).length) bad.push('道具が閉じるか鍵を掛ける');
    for (const t of OLD) if ([x.form, x.rj, x.re, x.tj, x.te, x.kj, x.ke].some((y) => y.includes(t))) bad.push('前の文が残る：' + t.slice(0, 16));
    const need = [[x.rj, '突き合わせの受付は、どの issue も閉じず、鍵も掛けず、運営者が読みます。'], [x.rj, '自分についての記載の訂正や削除、辞退、権利、個人の情報、同意を求めるときは、この求めの様式を使えます。'],
      [x.re, 'The checked intake never closes or locks an issue; the operator reads every one.'], [x.re, 'A request for a correction of what is written about oneself'],
      [x.form, '突き合わせの受付は、どの issue も閉じません。'], [x.form, '自分についての記載の訂正や削除'], [x.tj, '突き合わせの受付は、どの issue も閉じません（'], [x.te, 'The checked intake never closes an issue ('],
      [x.kj, '国籍は読みません。GitHub のプロフィールは読みません。'], [x.kj, '日本を指し issue を開く 30 日以上前に足された項目が無いときは、願い出を受けません。'],
      [x.ke, 'No nationality is read. The GitHub profile is not read.'], [x.ke, 'or if no entry names Japan and was added at least 30 days before the issue was opened, the application is not accepted.']];
    for (const [t, w] of need) if (!t.includes(w)) bad.push('ない：' + w.slice(0, 20));
    /* 王の正誤表の三件（日本語と英語）と年表の行。 */
    for (const [n, kind, place] of [[48, '事実', 'Insula Facti XI'], [49, '語', 'Insula Verbi VI'], [50, '範囲', 'Insula Finis XIX']]) {
      const row = x.ej.split('\n').find((l) => l.startsWith('| ' + n + ' | 2026-11-15 |'));
      const rowEn = x.ee.split('\n').find((l) => l.startsWith('| ' + n + ' | 2026-11-15 |'));
      if (!row || !row.endsWith(' | ' + kind + ' | ' + place + ' |') || !rowEn || !rowEn.endsWith(' | ' + place + ' |') || !/2026-11-15 に Claude が決めました。/.test(row)) bad.push('王の正誤表の第 ' + n + ' 件');
    }
    if (!x.readme.includes('| 2026-11-15（日本時間） | 突き合わせの受付は、どの issue も閉じず、鍵も掛けないと改める。')) bad.push('年表の行');
    /* 記録の節。 */
    const at = x.aud.indexOf(HEAD), end = x.aud.indexOf('\n## 調べた法令\n');
    if (at < 0 || end < at) return bad.concat(['記録の節']);
    const sec = x.aud.slice(at, x.aud.indexOf('\n## ', at + 5));
    const rows = sec.split('\n').filter((l) => /^\| (?!---|箇所 \|)/.test(l)).map((l) => l.slice(2, -2).split(' | '));
    if (rows.length < 5 || !rows.every((r) => r.length === 6 && KINDS.includes(r[4]))) bad.push('記録の表');
    const n = (k) => rows.filter((r) => r[4] === k).length;
    if (!sec.includes('判定は、誤り ' + n('誤り') + ' 件、根拠不足 ' + n('根拠不足') + ' 件、漏れ ' + n('漏れ') + ' 件、表現 ' + n('表現') + ' 件、問題なし ' + n('問題なし') + ' 件で、合わせて ' + rows.length + ' 件です。')) bad.push('記録の判定の数');
    if (!sec.includes('直し方は 2026-11-15 に Claude が決めました。') || rows.some((r) => !/2026-11-15 に Claude が決めました。[^|]*ためです$/.test(r[5]))) bad.push('決めた者と理由');
    for (const r of rows.filter((y) => /法 第/.test(y[1]))) for (const m of r[2].matchAll(/「([^「」]+)」/g)) if (/[一-鿿]{2}/.test(m[1]) && m[1].length >= 8 && !TEXTS.some((t) => t.includes(m[1].replace(/\s+/g, '')))) bad.push('取り寄せた文にない引用：' + m[1].slice(0, 12));
    if (!sec.includes('2026-11-14 の節のその行は「問題なし」としていましたが、誤りでした')) bad.push('前の行の誤り');
    if (!sec.includes('この節も、弁護士の確認は受けていません。') || /弁護士(が|の)(確かめ|確認し)(た|まし)/.test(sec)) bad.push('弁護士の文');
    return bad;
  }
  const v0 = verdict(x0);
  ok('突き合わせの受付が閉じず鍵も掛けず、設定が needs a person に手を出さず、求めの規程と様式と利用規約（日本語と英語）が閉じないと書き、求めの規程が「自分についての記載の訂正」と書き、叙任の規程が国の符号だけを読み国籍も GitHub も読まないと書き、王の正誤表の三件と年表の行と記録の節がそろう',
    v0.length === 0, v0.join(' / '));
  const mut = (k, a, b) => Object.assign({}, x0, { [k]: x0[k].replace(a, b) });
  const breaks = [
    ['設定から needs a person を外す', mut('conf', ',\n    "needs a person"', '')],
    ['道具が閉じる', mut('js', "  await gh('POST', '/issues/' + n + '/labels', { labels: act.add });", "  await gh('POST', '/issues/' + n + '/labels', { labels: act.add });\n  await gh('PATCH', '/issues/' + n, { state: 'closed' });")],
    ['道具が鍵を掛ける', mut('js', "  await gh('POST', '/issues/' + n + '/labels', { labels: act.add });", "  await gh('POST', '/issues/' + n + '/labels', { labels: act.add });\n  await gh('PUT', '/issues/' + n + '/lock', {});")],
    ['求めの規程に食い違う文を戻す', mut('rj', '自分についての記載の訂正や削除、辞退、権利、個人の情報、同意を求めるときは', '誤りの知らせでも削除・訂正・辞退・権利・個人の情報・同意を求めると読める issue は')],
    ['英語の求めの規程を閉じる文に戻す', mut('re', 'The checked intake never closes or locks an issue; the operator reads every one.', 'Error reports are closed if the quoted words are not found.')],
    ['様式を閉じる文に戻す', mut('form', '突き合わせの受付は、どの issue も閉じません。', '見つからなければ、決まった文のコメントを付けて閉じます。')],
    ['利用規約の予告を閉じる文に戻す', mut('te', 'The checked intake never closes an issue (', 'Otherwise the issue is closed with a fixed comment (')],
    ['叙任の規程で所在の欄を読む', mut('kj', '国籍は読みません。GitHub のプロフィールは読みません。', '国籍は読みません。所在の欄は自由に書ける文なので、退けるときにだけ使います。')],
    ['英語の叙任の規程で所在の欄を読む', mut('ke', 'No nationality is read. The GitHub profile is not read.', 'No nationality is read, and the location field of the GitHub profile is read.')],
    ['王の正誤表の地名を変える', mut('ej', '| 語 | Insula Verbi VI |', '| 語 | Insula Verbi VII |')],
    ['年表の行を外す', mut('readme', '| 2026-11-15（日本時間） | 突き合わせの受付は、どの issue も閉じず、鍵も掛けないと改める。', '| 2026-11-15（日本時間） | 改める。')],
    ['記録の節を外す', mut('aud', HEAD, '\n## 2026-11-15：点検\n')],
    ['記録の判定の数を変える', mut('aud', '判定は、誤り 1 件、根拠不足 0 件、漏れ 1 件、表現 2 件、問題なし 1 件で、合わせて 5 件です。', '判定は、誤り 0 件、根拠不足 0 件、漏れ 1 件、表現 2 件、問題なし 1 件で、合わせて 5 件です。')],
    ['記録の引用を一語変える', mut('aud', '「定型約款の変更が、相手方の一般の利益に適合するとき。」', '「定型約款の変更が、相手方の利益に適合するとき。」')],
    ['前の行の誤りを書かない', mut('aud', '2026-11-14 の節のその行は「問題なし」としていましたが、誤りでした', '2026-11-14 の節のその行はそのままです')],
    ['記録から弁護士の文を外す', mut('aud', 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-15：点検の答え', '\n## 2026-11-15：点検の答え')],
  ];
  const caught = breaks.filter(([, y]) => verdict(y).length > 0).map(([k]) => k);
  ok('壊して確かめる：設定・道具が閉じる・鍵を掛ける・食い違う文・英語の求めの規程・様式・英語の利用規約・所在の欄（日本語と英語）・王の正誤表の地名・年表の行・記録の節と判定の数と引用と前の行と弁護士の文のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）',
    caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n85. 点検の答え（2026-11-15）：誤りの知らせは日本にいる人からだけ受け、求めはどの国からも受け、ほかの企画の名と取り寄せを置かず、配信の題に「（創作）」を付け、履歴から消す前に提供の記録の項目を残し、記録の節がそろう');
{
  /* 2026-11-14 の点検の 12 の問いに、利用者が 2026-11-15 に答えた。答えは Claude が書いた。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const CI = require('../.github/checked-intake/verify.js');
  const RP = require('../tools/reporter.js');
  const code = (t) => String(t || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const AUD = 'docs/legal-audit-2026-11-12.md';
  const HEAD = '\n## 2026-11-15：点検の答え\n';
  const KINDS = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const TEXTS = Object.values(JSON.parse(read('verification/statutes-texts.json'))).map((t) => t.replace(/\s+/g, ''));
  const NAME = new RegExp(['soph', 'axis'].join(''), 'i');
  /* リポジトリのすべての文字のファイル（.git と生成の手前のものを除く）。 */
  const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const r = dir ? dir + '/' + e.name : e.name;
    if (e.isDirectory()) return ['.git', 'node_modules', 'sources-full'].includes(e.name) ? [] : walk(r);
    return /\.(png|ico|jpg|jpeg|gif|webp|pdf|woff2?|zip)$/i.test(e.name) ? [] : [r];
  });
  /* 2026-11-15 に利用者が求め、CLAUDE.md の一行からも名を外した。CLAUDE.md を含め、どのファイルにも残さない。 */
  const all = walk('');
  const named = (list, get) => list.filter((f) => NAME.test(get(f)));
  const named0 = named(all, read);
  ok('ほかの企画の名は、CLAUDE.md を含むどのファイル（' + all.length + '）にも書かない（大文字と小文字を問わない）', named0.length === 0 && all.length > 300 && all.includes('CLAUDE.md'), named0.join(', '));
  const planted = named(all, (f) => (f === 'policies/names.md' ? read(f) + '\n' + ['Soph', 'axis'].join('') : read(f)));
  ok('壊して確かめる：名を一つの頁に書けば落ちる', planted.length === 1 && planted[0] === 'policies/names.md');
  const files = ['tools/reporter.js', '.github/workflows/reporter.yml', '.github/workflows/labels.yml', '.github/ISSUE_TEMPLATE/error.yml', 'policies/privacy.md', 'policies/privacy.en.md',
    'policies/terms.md', 'policies/terms.en.md', 'policies/requests.md', 'policies/requests.en.md', 'policies/names.md', 'policies/names.en.md', 'policies/legality.md', 'policies/legality.en.md',
    'docs/records-of-provision.md', 'site/errata.xml', 'site/gazette.xml', 'ERRATA.md', 'ERRATA.en.md', 'README.md', 'verification/world/removed-2026-11-15.json', 'verification/world/sources.json', AUD];
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const W85 = require('./world/check.js').state();
  function verdict(x, R = RP) {
    const bad = [];
    const need = (f, list) => list.forEach((t) => { if (!x[f].includes(t)) bad.push(f + '：' + t.slice(0, 30)); });
    /* N2：決めの関数。 */
    const t0 = Date.parse('2026-10-01T00:00:00Z'), late = Date.parse('2026-11-20T00:00:00Z');
    const ev = (o) => ({ sender: { login: 'reader-one' }, repository: { owner: { login: 'cpsbvbng26-dotcom' } }, issue: Object.assign({ number: 1, title: '誤り：頁', body: '', labels: [{ name: '誤り' }], created_at: '2026-12-02T00:00:00Z', user: { login: 'reader-one' } }, o) });
    const cases = [
      [R.inJapan({ linked: true, signals: [{ country: 'JP', created: t0 }], opened: '2026-12-02' }).ok, true],
      [R.inJapan({ linked: true, signals: [{ country: 'JP', created: t0 }, { country: 'US', created: t0 }], opened: '2026-12-02' }).ok, false],
      [R.inJapan({ linked: false, signals: [{ country: 'JP', created: t0 }], opened: '2026-12-02' }).ok, false],
      [R.inJapan({ linked: true, signals: [{ country: 'JP', created: late }], opened: '2026-12-02' }).ok, false],
      [R.inJapan({ linked: true, signals: [], opened: '2026-12-02' }).ok, false],
      [R.signals({ employments: { 'affiliation-group': [{ summaries: [{ 'employment-summary': { 'end-date': { year: { value: '2020' } }, organization: { address: { country: 'US' } }, 'created-date': { value: t0 } } }] }] } }).length, 0],
      [R.signals({ address: { address: [{ country: { value: 'jp' }, 'created-date': { value: t0 } }] } })[0].country, 'JP'],
      [R.applies(ev({})), true], [R.applies(ev({ created_at: '2026-11-30T14:00:00Z' })), false], [R.applies(ev({ labels: [{ name: '求め' }] })), false],
      [R.applies(ev({ labels: [{ name: '誤り' }, { name: 'needs a person' }] })), false], [R.applies(Object.assign(ev({}), { sender: { login: 'cpsbvbng26-dotcom' } })), false],
      [R.applies(ev({ title: '誤り：私の記載の削除を求めます' })), false], [R.applies(ev({ labels: [{ name: '叙任' }] })), false],
    ];
    cases.forEach(([got, want], k) => { if (got !== want) bad.push('決めの関数の例 ' + (k + 1)); });
    if (R.FROM !== '2026-12-01' || R.DAYS !== 30) bad.push('始める日か日数');
    if (CI.closeOrLock(code(x['tools/reporter.js'])).length || /\/nationalit|state_reason|\/lock/.test(code(x['tools/reporter.js']))) bad.push('道具が閉じるか、鍵を掛けるか、国籍を読む');
    if (/orcid\.org\/[0-9]/.test(x['tools/reporter.js']) || !x['tools/reporter.js'].includes("'https://pub.orcid.org/v3.0/' + id")) bad.push('道具が公開の API のほかを読む');
    need('.github/workflows/reporter.yml', ["contains(github.event.issue.labels.*.name, '誤り')", 'github.event.sender.login != github.repository_owner', 'run: node tools/reporter.js']);
    need('.github/workflows/labels.yml', ['gh label create "place not verified"', 'gh label create "place verified"']);
    need('.github/ISSUE_TEMPLATE/error.yml', ['      label: ORCID iD\n', '2026-12-01 から、誤りの知らせは日本にいる人からだけ受けます。', '国籍は読みません。', 'issue は閉じません。削除・訂正・辞退の求めは、どの国の人からも受けます。']);
    need('policies/privacy.md', ['2026-12-01 から、誤りの知らせは、日本にいる人からだけ受けます。', '読んだ国も組織も、保存せず、コメントにも実行の記録にも書きません。', '削除・訂正・辞退・権利・個人の情報・同意の求めには、この限りは掛かりません。']);
    need('policies/privacy.en.md', ['From 2026-12-01, error reports are received only from people in Japan.', 'The countries and organisations read are not stored', 'This limit does not apply to requests about removal, correction, withdrawal, rights, personal data or consent.']);
    need('policies/terms.md', ['予告：2026-12-01 から、その日以後に開かれた誤りの知らせは、日本にいる人からだけ受けます。', '予告：2026-12-01 から、求めに応じてリポジトリの履歴から名簿の行を消す前に、その行の提供の記録の項目だけを別に記し、三年、公開のまま残します']);
    need('policies/terms.en.md', ['Notice: from 2026-12-01, error reports opened on or after that day are received only from people in Japan.', 'Notice: from 2026-12-01, before a line of the roll is erased from the history of the repository on request']);
    need('policies/requests.md', ['この求めの様式で出す求めは、どの国の人からも受け、この限りに掛かりません。']);
    need('policies/requests.en.md', ['A request made with this request form is received from people in every country, and this limit does not apply to it.']);
    /* N10：履歴から消す前に、提供の記録の項目だけを残す。 */
    need('policies/requests.md', ['2026-12-01 から、求めに応じて履歴から名簿の行を消す前に、その行の提供の記録の項目', '`docs/records-of-provision.md` に別に記します。名簿のほかの中身は記しません。']);
    need('docs/records-of-provision.md', ['\n## 履歴から消す前に記す行\n', '同法施行規則第21条第3号はその期間を「三年」と定めます。', '| 名簿に足した日 | 受け手 | 本人を指すアカウント名 | 載せた項目 | 同意 | 記した日 | 残す日 |\n| --- | --- | --- | --- | --- | --- | --- |\n']);
    for (const m of x['docs/records-of-provision.md'].matchAll(/「([^「」]+)」/g)) if (m[1].length >= 2 && !TEXTS.some((t) => t.includes(m[1].replace(/\s+/g, '')))) bad.push('提供の記録の頁の引用が取り寄せた文にない：' + m[1].slice(0, 12));
    /* N1・N4・N8・N9・N11・N12。 */
    need('policies/requests.md', ['この機能の本来の用途は安全の弱点の報告で、求めを受けるのは本来の用途の外の使い方です。', 'この窓口が使えるのは、このリポジトリでこの機能が有効になってからです。', '\n## 発信者情報の開示の求め\n']);
    need('policies/requests.en.md', ['receiving requests through it is a use other than that.', 'The route can be used only once the feature is enabled for this repository.', '\n## Requests to disclose information on the sender\n']);
    const sender = (x['policies/requests.md'].split('\n## 発信者情報の開示の求め\n')[1] || '').split('\n## ')[0];
    const quotes = [...sender.matchAll(/「([^「」]+)」/g)].map((m) => m[1]);
    if (quotes.length < 2 || quotes.some((q) => !TEXTS.some((t) => t.includes(q.replace(/\s+/g, ''))))) bad.push('発信者情報の節の引用が取り寄せた文にない');
    need('policies/names.md', ['他人が国章をあしらって作った物は、ヌスクァマとは関係がありません。']);
    need('policies/names.en.md', ['An object that someone else makes with the emblem is unrelated to Nusquama.']);
    need('policies/legality.md', ['商標法第25条（他人の登録商標と重なるとき）', '運営者は厳しい読み方を採り、刑罰の罰金が残るものとして扱う。', '日本国憲法第7条第7号の国事行為で、同第14条第3項は、栄典の授与はいかなる特権も伴わないとする。']);
    need('policies/legality.en.md', ['Trademark Act, Article 25 (when it overlaps another\'s registered mark)', 'the operator takes the stricter reading, and treats the criminal fine as remaining.']);
    if (/行政罰に替わったと読める。/.test(x['policies/legality.md']) || /so it reads as having become an administrative penalty\./.test(x['policies/legality.en.md'])) bad.push('前の読み方が残る');
    if (x['policies/terms.md'].includes('ヌスクァマは、予告なく終わることがあります。') || x['policies/terms.en.md'].includes('Nusquama may end without notice.')) bad.push('利用規約に前の終わりの文が残る');
    need('policies/terms.md', ['予告なく国を凍結することがあります', '辞退などの求めに応じる期間を少なくとも 30 日置きます']);
    /* N7：配信の題。 */
    for (const [f, head, mark] of [['site/errata.xml', '：王の正誤表（創作）</title>', '<title>王の正誤表（創作）第 '], ['site/gazette.xml', '：官報（創作）</title>', '<title>官報（創作）第 ']]) {
      const n = (x[f].match(/<entry>/g) || []).length, m = (x[f].split(mark).length - 1);
      if (!x[f].includes(head) || n < 50 || m !== n) bad.push(f + '：題に「（創作）」がない');
    }
    /* N3：外した条と法令は、調べのどこにも残らない。 */
    let G = {};
    try { G = JSON.parse(x['verification/world/removed-2026-11-15.json']); } catch (e) { bad.push('外したものの一覧が読めない'); }
    const ids = new Set(Object.values(W85.data).flatMap((d) => d.provisions.map((p) => p.id)));
    const codes = new Set(JSON.parse(x['verification/world/sources.json']).codes.map((c) => c.id));
    if (!(G.provisions || []).length || (G.provisions || []).some((p) => ids.has(p.id) || ['text', 'spans', 'quote', 'body'].some((k) => k in p))) bad.push('外した条が調べに残るか、文を持つ');
    if (!(G.codes || []).length || (G.codes || []).some((c) => codes.has(c.id))) bad.push('外した法令が調べに残る');
    if (Object.keys(G.topics || {}).some((k) => !ids.has(k))) bad.push('主題を外した条が調べにない');
    if (/"(data|quotation)":/.test(JSON.stringify(JSON.parse(x['verification/world/sources.json']).topics || {}))) bad.push('調べがほかの企画の主題を持つ');
    /* 王の正誤表の六件と年表。 */
    for (const [n, kind, place] of [[51, '範囲', 'Insula Finis XX'], [52, '範囲', 'Insula Finis XXI'], [53, '法', 'Insula Legis XV'], [54, '法', 'Insula Legis XVI'], [55, '事実', 'Insula Facti XII'], [56, '範囲', 'Insula Finis XXII']]) {
      const row = x['ERRATA.md'].split('\n').find((l) => l.startsWith('| ' + n + ' | 2026-11-15 |')) || '', rowEn = x['ERRATA.en.md'].split('\n').find((l) => l.startsWith('| ' + n + ' | 2026-11-15 |')) || '';
      if (!row.endsWith(' | ' + kind + ' | ' + place + ' |') || !rowEn.endsWith(' | ' + place + ' |') || !row.includes('2026-11-15 に利用者が決め、Claude が書きました。') || !rowEn.includes('The owner decided this on 2026-11-15, and Claude wrote it')) bad.push('王の正誤表の第 ' + n + ' 件');
    }
    need('README.md', ['| 2026-11-15（日本時間） | 点検の答えを入れる。2026-12-01 から、誤りの知らせは、ORCID の公開の記録で日本にいると確かめられる人からだけ受ける。']);
    /* 記録の節。 */
    const a = x[AUD], at = a.indexOf(HEAD);
    if (at < 0 || a.indexOf('\n## 調べた法令\n') < at) return bad.concat(['記録の節']);
    const sec = a.slice(at, a.indexOf('\n## ', at + 5));
    const rows = sec.split('\n### ')[0].split('\n').filter((l) => /^\| N\d+：/.test(l)).map((l) => l.slice(2, -2).split(' | '));
    if (rows.length !== 12 || rows.some((r, k) => r.length !== 6 || !r[0].startsWith('N' + (k + 1) + '：') || !KINDS.includes(r[4]) || !/^2026-11-15 に利用者が決め、Claude が書きました。.*ためです$/.test(r[5]))) bad.push('記録の表');
    const cnt = (k) => rows.filter((r) => r[4] === k).length;
    if (!sec.includes('判定は、' + KINDS.map((k) => k + ' ' + cnt(k) + ' 件').join('、') + 'で、合わせて ' + rows.length + ' 件です。')) bad.push('記録の判定の数');
    for (const r of rows.filter((y) => /法 第/.test(y[1]))) for (const m of r[2].matchAll(/「([^「」]+)」/g)) if (m[1].length >= 8 && !TEXTS.some((t) => t.includes(m[1].replace(/\s+/g, '')))) bad.push('取り寄せた文にない引用：' + m[1].slice(0, 12));
    for (const m of sec.matchAll(/<!-- 条文 (.+?) -->\n> (.+)\n/g)) for (const part of m[2].split('……')) if (!TEXTS.some((t) => t.includes(part.replace(/\s+/g, '')))) bad.push('記録の条文が取り寄せた文にない：' + m[1]);
    need(AUD, ['| MicroWiki の利用規約 | jp.micronations.wiki の「MicroWiki:利用規約」', '利用規約は確かめていません | 未確認 |', '> 点検で足したこと（2026-11-12）：商標法の「商標」は、']);
    if (!sec.includes('この節も、弁護士の確認は受けていません。') || /弁護士(が|の)(確かめ|確認し)(た|まし)/.test(sec)) bad.push('弁護士の文');
    return bad;
  }
  const v0 = verdict(real);
  ok('誤りの知らせは 2026-12-01 から ORCID の国の符号で日本にいると確かめた人からだけ受け、閉じず、国籍を読まず、求めはどの国からも受け（様式・個人情報・利用規約・求めの規程、日本語と英語）、履歴から消す前に提供の記録の項目を残し、配信の題に「（創作）」を付け、外した条と法令が調べに残らず、王の正誤表の六件・年表・記録の節がそろう',
    v0.length === 0, v0.join(' / '));
  const mut = (k, a2, b2) => Object.assign({}, real, { [k]: real[k].replace(a2, b2) });
  const fake = (o) => Object.assign({}, RP, o);
  const G0 = JSON.parse(real['verification/world/removed-2026-11-15.json']);
  const gone = (fn) => { const t = JSON.parse(JSON.stringify(G0)); fn(t); return Object.assign({}, real, { 'verification/world/removed-2026-11-15.json': JSON.stringify(t) }); };
  const someId = Object.values(W85.data)[0].provisions[0].id;
  const breaks = [
    ['決めがほかの国の項目を見ない', real, fake({ inJapan: ({ linked, signals: s = [] }) => ({ ok: !!linked && s.some((y) => y.country === 'JP') }) })],
    ['決めが日数を見ない', real, fake({ inJapan: ({ linked, signals: s = [] }) => ({ ok: !!linked && s.length > 0 && s.every((y) => y.country === 'JP') }) })],
    ['決めがリンクを見ない', real, fake({ inJapan: ({ signals: s = [], opened }) => RP.inJapan({ linked: true, signals: s, opened }) })],
    ['求めの issue にも手を出す', real, fake({ applies: (e) => !!(e && e.issue && (e.issue.labels || []).some((l) => l.name === '誤り')) })],
    /* 2026-11-19：場所の結果を三つ（確かめた・確かめられない・読めなかった）に分けたので、当て先をその分かれ目にした。 */
    ['道具が閉じる', mut('tools/reporter.js', "  if (place === 'yes') {", "  await gh('PATCH', '/issues/' + n, { state: 'closed' });\n  if (place === 'yes') {")],
    ['道具が国籍を読む', mut('tools/reporter.js', "const s = signals({", "const nat = await get(base + '/nationality'); const s = signals({")],
    /* 2026-11-15 から、同じ条件が同時実行の組の式にもある。どちらからも外す。 */
    ['ワークフローが持ち主の出来事にも動く', mut('.github/workflows/reporter.yml', / && github\.event\.sender\.login != github\.repository_owner/g, '')],
    ['様式から ORCID の欄を外す', mut('.github/ISSUE_TEMPLATE/error.yml', '      label: ORCID iD\n', '      label: 識別子\n')],
    ['個人情報の取り扱いから、求めに掛からない文を外す', mut('policies/privacy.md', '削除・訂正・辞退・権利・個人の情報・同意の求めには、この限りは掛かりません。', '')],
    ['英語の利用規約から予告を外す', mut('policies/terms.en.md', 'Notice: from 2026-12-01, error reports opened on or after that day are received only from people in Japan.', 'From 2026-12-01, error reports are received only from people in Japan.')],
    ['求めの規程が、求めも日本の人に限る', mut('policies/requests.md', 'この求めの様式で出す求めは、どの国の人からも受け、この限りに掛かりません。', 'この求めの様式で出す求めも、日本にいる人からだけ受けます。')],
    ['提供の記録の頁の期間の引用を変える', mut('docs/records-of-provision.md', '「三年」', '「五年」')],
    ['提供の記録の頁から表を外す', mut('docs/records-of-provision.md', '| 名簿に足した日 |', '| 日 |')],
    ['窓口を開いたと書く', mut('policies/requests.md', 'この窓口が使えるのは、このリポジトリでこの機能が有効になってからです。', 'この窓口は開いています。')],
    ['発信者情報の節の引用を一語変える', mut('policies/requests.md', 'その理由を含む。）を聴かなければならない。', 'その理由を含む。）を聞かなければならない。')],
    ['名称と権利から国章の文を外す', mut('policies/names.md', '他人が国章をあしらって作った物は、ヌスクァマとは関係がありません。', '')],
    ['第25条の注を外す', mut('policies/legality.md', '商標法第25条（他人の登録商標と重なるとき）', '商標法第25条')],
    ['イタリアの読みを前に戻す', mut('policies/legality.md', '行政罰に替わったとも読めるが、運営者は厳しい読み方を採り、刑罰の罰金が残るものとして扱う。', '行政罰に替わったと読める。')],
    ['利用規約に前の終わりの文を戻す', mut('policies/terms.md', '王が国を続けられなくなったときは、', 'ヌスクァマは、予告なく終わることがあります。王が国を続けられなくなったときは、')],
    ['配信の題から「（創作）」を外す', mut('site/errata.xml', '<title>王の正誤表（創作）第 1 件', '<title>第 1 件')],
    ['官報の配信の題から「（創作）」を外す', mut('site/gazette.xml', '：官報（創作）</title>', '：官報</title>')],
    ['外した条を調べに残す', gone((t) => { t.provisions[0].id = someId; })],
    ['外した条に文を持たせる', gone((t) => { t.provisions[0].spans = ['The whole text.']; })],
    ['外した法令を調べに残す', gone((t) => { t.codes[0].id = JSON.parse(real['verification/world/sources.json']).codes[0].id; })],
    ['調べに個人データの主題を戻す', mut('verification/world/sources.json', '"topics": {', '"topics": {\n    "data": {},')],
    ['王の正誤表の地名を変える', mut('ERRATA.md', '| 法 | Insula Legis XVI |', '| 法 | Insula Legis XVII |')],
    ['年表の行を外す', mut('README.md', '| 2026-11-15（日本時間） | 点検の答えを入れる。', '| 2026-11-15（日本時間） | 改める。')],
    ['記録の判定の数を変える', mut(AUD, '判定は、誤り 2 件、根拠不足 2 件、漏れ 5 件、表現 2 件、問題なし 1 件で、合わせて 12 件です。', '判定は、誤り 1 件、根拠不足 2 件、漏れ 5 件、表現 2 件、問題なし 1 件で、合わせて 12 件です。')],
    ['記録の決めた者を変える', mut(AUD, '| 問題なし | 2026-11-15 に利用者が決め、Claude が書きました。何も変えていません。', '| 問題なし | 2026-11-15 に Claude が決めました。何も変えていません。')],
    ['記録の条文を一字変える', mut(AUD, '> 栄誉、勲章その他の栄典の授与は、いかなる特権も伴はない。', '> 栄誉、勲章その他の栄典の授与は、いかなる特権も伴わない。')],
    ['記録から未確認の文を外す', mut(AUD, '利用規約は確かめていません | 未確認 |', '読みました | 未確認 |')],
    /* 2026-11-15：この節の後に「自動化を固める」の節が加わったので、その見出しを狙う。 */
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-15：自動化を固める', '\n## 2026-11-15：自動化を固める')],
  ];
  const caught = breaks.filter(([, y, r]) => verdict(y, r).length > 0).map(([k]) => k);
  ok('壊して確かめる：決めの関数（ほかの国・日数・リンク・求め）・閉じる道具・国籍・持ち主の出来事・様式・個人情報・英語の予告・求めの範囲・提供の記録の引用と表・窓口・発信者情報の引用・国章・第25条・イタリアの読み・終わりの文・二つの配信の題・外した条と文と法令と主題・王の正誤表・年表・記録の数と決めた者と条文と未確認と弁護士の文のどれでも落ちる（' + caught.length + ' / ' + breaks.length + '）',
    caught.length === breaks.length, breaks.filter(([k]) => !caught.includes(k)).map(([k]) => k).join(' / '));
}

console.log('\n86. 自動化を固める（2026-11-15）：PR の仕事は読むだけ、push で書く道を外し、記すのはラベルを付けたコミットだけ、伏せる道具はどの実行も読み直し形を正規化して探し、どの仕事にも時間の上限、push しない checkout は鍵を残さず、公開中のサイトの道具はほかの名を書かず、一覧は終わりまで読む');
{
  const { execFileSync } = require('child_process');
  const WF = '.github/workflows/';
  const wfs = fs.readdirSync(path.join(ROOT, WF)).filter((f) => /\.ya?ml$/.test(f)).sort();
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-15：自動化を固める\n';
  const real = Object.assign(Object.fromEntries(wfs.map((f) => [WF + f, read(WF + f)])), Object.fromEntries(['tools/record.js', 'tools/personal.js', 'tools/live.js', 'tools/live.json', 'tools/statutes.js', 'build.js', AUD].map((f) => [f, read(f)])));
  const jobs = (text) => Object.fromEntries((String(text).split(/^jobs:\n/m)[1] || '').split(/\n(?=  [a-z][a-z0-9_-]*:\n)/).map((b) => [(/^  ([a-z][a-z0-9_-]*):/.exec(b) || [])[1], b]).filter(([k]) => k));
  const LONG = { 'world.yml/fetch': 340 }, MAX = 60, KINDS = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  /* ほかの企画の名は、このファイルにも書かない。切って継ぐ。 */
  const OTHER = new RegExp(['soph' + 'axis', 'researcher' + '-profile', 'cpsbvbng' + '26', 'trin' + 'ity'].join('|'), 'i');
  function problems(x) {
    const bad = [];
    const st = jobs(x[WF + 'statutes.yml']);
    if (!st.compare || !st.compare.includes("    if: github.event_name == 'pull_request'\n") || /GITHUB_TOKEN|secrets\./.test(st.compare) || !st.compare.includes('    permissions:\n      contents: read\n')) bad.push('statutes.yml：PR の仕事');
    if (!st.watch || !st.watch.includes("    if: github.event_name == 'schedule' || github.event_name == 'workflow_dispatch'\n")) bad.push('statutes.yml：書く仕事が PR でも動く');
    const w = x[WF + 'world.yml'];
    if (/\n  push:/.test(w.split(/^jobs:/m)[0]) || !w.includes("    if: github.event_name == 'workflow_dispatch' && github.ref != 'refs/heads/main'\n")) bad.push('world.yml：push で書く道');
    const rc = x['tools/record.js'];
    if (!rc.includes("if (!sameTip(git('rev-parse', 'origin/' + branch), event)) { await say(MOVED); process.exit(1); }") || !rc.includes("git('merge', '-q', '--no-ff', '--no-commit', event.pull_request.head.sha)")) bad.push('record.js：ラベルを付けたコミット');
    const pj = x['tools/personal.js'];
    if (!pj.includes('const comments = await allComments(github, n);') || !pj.includes("c.normalize('NFKC')") || !/0\\d\{1,4\}\[ -\]\\d\{1,4\}\[ -\]\\d\{4\}/.test(pj)) bad.push('personal.js：読み直しと正規化');
    for (const f of ['tools/live.js', 'tools/statutes.js', 'tools/record.js']) if (/per_page=50/.test(x[f])) bad.push(f + '：一覧の最初の頁だけ');
    if (OTHER.test(x['tools/live.js'] + x['tools/live.json'])) bad.push('live.js：ほかの名');
    let lv = {};
    try { lv = JSON.parse(x['tools/live.json']); } catch (e) { bad.push('live.json'); }
    if (lv.base !== (/const BASE = '([^']+)'/.exec(x['build.js']) || [])[1] || lv.dir !== 'site' || lv.lang !== 'ja') bad.push('live.json：所在');
    for (const f of wfs) for (const [j, b] of Object.entries(jobs(x[WF + f]))) {
      const own = (/\n    permissions:\n((?:      .*\n)+)/.exec(b + '\n') || [])[1];
      const writes = own ? /contents: write/.test(own) : /^permissions:\n(?:  .*\n)*?  contents: write/m.test(x[WF + f] + '\n');
      const outs = b.split('- uses: actions/checkout@').slice(1);
      if (!writes && outs.some((s) => !/^[^\n]*\n(?: {8}.*\n| {10}.*\n)*? {10}persist-credentials: false\n/.test(s))) bad.push(f + '（' + j + '）：checkout が鍵を残す');
      const m = /\n    timeout-minutes: (\d+)\n/.exec('\n' + b + '\n');
      if (!m || Number(m[1]) > (LONG[f + '/' + j] || MAX)) bad.push(f + '（' + j + '）：時間の上限');
    }
    const a = x[AUD], i = a.indexOf(HEAD), e = i < 0 ? -1 : a.indexOf('\n## ', i + HEAD.length);
    const sec = i < 0 || e < 0 ? '' : a.slice(i, e);
    if (!sec) return bad.concat(['記録の節が無い']);
    const rows = sec.split('\n').filter((l) => /^\| (?!---|箇所 \|)/.test(l)).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (rows.length < 8 || !rows.every((y) => y.length === 6 && KINDS.includes(y[4]))) bad.push('記録の表');
    const said = ((/この表の判定は、([^。]+)です。/.exec(sec) || [])[1] || '').trim();
    if (said !== KINDS.filter((k) => rows.some((y) => y[4] === k)).map((k) => k + ' ' + rows.filter((y) => y[4] === k).length).join('、')) bad.push('記録の判定の数');
    if (!sec.includes('\n2026-11-15 に利用者が決め、Claude が書きました。\n') || rows.some((y) => !/2026-11-15 に利用者が決め、Claude が書きました。[^|]*ためです$/.test(y[5]))) bad.push('記録の決めた者と理由');
    if (OTHER.test(sec)) bad.push('記録がほかの名を書く');
    if (!sec.includes('この節も、弁護士は見ていません。') || !sec.includes('GitHub の説明書を取り寄せて確かめていません。')) bad.push('記録の弁護士の文と確かめていないこと');
    return bad;
  }
  const now = problems(real);
  ok('PR の仕事は読むだけ、push で書く道は無く、記すのはラベルを付けたコミットだけ、伏せる道具は読み直して正規化し、どの仕事（' + wfs.length + ' 本）にも時間の上限があり、push しない checkout は鍵を残さず、公開中のサイトの道具はほかの名を書かず、一覧は終わりまで読み、記録の節がある', now.length === 0, now.slice(0, 6).join(' / '));
  const P = require('../tools/personal.js'), Rc = require('../tools/record.js');
  const at = '＠', MAILW = 'someone' + at + 'example.org', ZW = 'some​one' + '@' + 'exa​mple.org';
  const shapes = ['０９０－１２３４－５６７８', MAILW, '〒１００－０００１', '03 ' + '1234 5678', ZW];
  ok('全角の数字・＠・〒、間に挟んだ幅のない文字、空白で区切った電話番号を拾い、日付は拾わず、伏せた文に見つけた文字を残さない', shapes.every((s) => P.mask('a ' + s + ' b').total === 1 && P.mask('a ' + s + ' b').text === 'a ' + P.MASK + ' b') && P.mask('2026-11-15 と 03-12').total === 0);
  const sha = 'a'.repeat(40);
  ok('記すのは、ラベルを付けたときの枝の先のコミットだけ（動いた枝・欠けた sha は断る）', Rc.sameTip(sha, { pull_request: { head: { sha } } }) && !Rc.sameTip('b'.repeat(40), { pull_request: { head: { sha } } }) && !Rc.sameTip(sha, {}));
  /* 三つのコメントが続けて書かれ、真ん中の実行が取り消された見本。三つ目の実行が、二つ目の分も伏せる。 */
  const MAIL = 'someone' + '@' + 'example.org';
  const out = JSON.parse(execFileSync(process.execPath, ['-e', `
    const P = require(${JSON.stringify(path.join(ROOT, 'tools', 'personal.js'))});
    const reader = { login: 'reader-one', type: 'User' };
    const issue = { number: 5, user: reader, labels: [], created_at: '2026-11-14T03:00:00Z', title: 'Q', body: 'no contact' };
    const comments = [{ id: 1, user: reader, body: 'first ' + ${JSON.stringify(P.MASK)} }, { id: 2, user: reader, body: 'second ' + ${JSON.stringify(MAIL)} }, { id: 3, user: reader, body: 'third 0' + '3-1234-5678' }];
    const calls = [], logs = [];
    const gh = async (m, p, b) => { calls.push([m, p, b || null]); if (m === 'GET' && /comments\\?per_page=100&page=1$/.test(p)) return comments; if (m === 'GET' && /comments\\?per_page=100&page=/.test(p)) return []; if (m === 'GET' && p === '/issues/comments/3') return comments[2]; if (m === 'GET' && p === '/issues/5') return issue; return {}; };
    (async () => { await P.run({ repository: { owner: { login: 'owner' } }, issue, comment: { id: 3, user: reader } }, gh, (s) => logs.push(String(s))); process.stdout.write(JSON.stringify({ calls, logs })); })();`], { encoding: 'utf8' }));
  const patched = out.calls.filter(([m, p]) => m === 'PATCH' && /^\/issues\/comments\/\d$/.test(p)).map(([, p, b]) => [p, b.body]);
  ok('三つのコメントのうち真ん中の実行が取り消されても、三つ目の実行が二つ目と三つ目を伏せ、一つ目には触れず、記録には決まった語と数だけを書く（作った見本）',
    patched.length === 2 && patched.some(([p, b]) => p === '/issues/comments/2' && b === 'second ' + P.MASK) && patched.some(([p, b]) => p === '/issues/comments/3' && b === 'third ' + P.MASK)
    && !out.calls.some(([m, p]) => m === 'PATCH' && p === '/issues/comments/1') && out.logs.every((l) => !l.includes(MAIL) && !/1234/.test(l)));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const breaks = [
    ['PR の仕事に鍵を渡す', mut(WF + 'statutes.yml', "      - run: node tools/statutes.js\n  watch:", "      - run: node tools/statutes.js\n        env:\n          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n  watch:")],
    ['書く仕事を PR でも動かす', mut(WF + 'statutes.yml', "    if: github.event_name == 'schedule' || github.event_name == 'workflow_dispatch'\n", "    if: github.event_name != 'issues'\n")],
    ['world.yml を枝への push で動かす', mut(WF + 'world.yml', 'on:\n  workflow_dispatch:', "on:\n  push:\n    branches: ['claude/world-law-*']\n  workflow_dispatch:")],
    ['記すときに枝の先を見ない', mut('tools/record.js', "  if (!sameTip(git('rev-parse', 'origin/' + branch), event)) { await say(MOVED); process.exit(1); }\n", '')],
    ['伏せる道具が読み直さない', mut('tools/personal.js', 'const comments = await allComments(github, n);', 'const comments = [];')],
    ['伏せる道具が正規化しない', mut('tools/personal.js', "c.normalize('NFKC')", 'c')],
    ['一覧の最初の頁だけを読む', mut('tools/live.js', "(await allPages(gh, '/issues?state=open'))", "((await gh('GET', '/issues?state=open&per_page=50')) || [])")],
    ['公開中のサイトの道具にほかの名を書く', mut('tools/live.js', '/* Checks that the live site serves', '/* Like ' + 'Soph' + 'axis, checks that the live site serves')],
    ['時間の上限を外す', mut(WF + 'personal.yml', /\n    timeout-minutes: \d+\n/, '\n')],
    ['読む仕事の checkout が鍵を残す', mut(WF + 'review.yml', '        with:\n          persist-credentials: false\n', '')],
    ['記録の節を外す', mut(AUD, HEAD, '\n## 2026-11-15：自動化\n')],
    ['記録の判定の数を変える', mut(AUD, 'この表の判定は、漏れ 7、問題なし 2 です。', 'この表の判定は、漏れ 8、問題なし 2 です。')],
    ['記録にほかの名を書く', mut(AUD, '`main` の枝の規則（ruleset）について勧める設定とその効きめは、この国の外の記録に', '`main` の枝の規則（ruleset）について勧める設定とその効きめは、' + 'cpsbvbng' + '26-dotcom の記録に')],
  ];
  const missed = breaks.filter(([, y]) => problems(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：PR の鍵・PR で書く・push で書く・枝の先・読み直し・正規化・最初の頁・ほかの名・時間の上限・鍵を残す checkout・記録の節と数と名のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n87. 適法性の説明を頁に分ける（文に手を入れず、頁ごとに重さの上限を守る）、王の正誤表 7 を 57 で正す、似た名のほかの国とは関係がない（2026-11-16）');
{
  /* 2026-11-16 に Claude が決めた。適法性の説明の頁が 128 KiB の上限の手前まで来て、次の正誤が入らなかった。上限は上げず、
   * 一つの Markdown から、節の境で分けた頁に作る（build.js の LEGALITY_SPLITS）。分けた頁を合わせると、分ける前の一つの頁の文と一字一句同じ。
   * 王の正誤表 7 は、X の投稿を README「ほかの場所」に挙げると書いたままだった。行は書き換えず、57 で正す（王の正誤表「記すもの」）。
   * 名称と権利に、似た名のほかのミクロネーションとは関係がないと書く。例に挙げる名は一つで、リンクを付けず、その国について名のほかは何も書かない。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const PAGE87 = 128 * 1024;
  const N = B.LEGALITY_SPLITS.length + 1;
  const files87 = [false, true].flatMap((en) => Array.from({ length: N }, (_, i) => 'site/' + B.legalityFile(i + 1, en)));
  const NAMES_JA = 'ヌスクァマは、似た名を持つほかのミクロネーション（たとえば「Nusquamia」）とは関係がありません。';
  const NAMES_EN = 'Nusquama is not related to any other micronation with a similar name, such as "Nusquamia".';
  const TL_SPLIT = '| 2026-11-16（日本時間） | 適法性の説明を、文に手を入れずに、節の境で分けたいくつかの頁に作る。最初の頁は元の所在のままで、どの頁にも全部の頁の目次を置く。一つの頁が重さの上限に近づき、次の正誤が入らなくなったためで、上限は上げない | The Legality Statement is now built as several pages, divided at its headings, with no change to the text. The first page keeps the old address, and every page carries a list of all the pages. One page had come close to the weight limit, so that the next correction would not fit; the limit is not raised |';
  const TL_NAMES = '| 2026-11-16（日本時間） | 名称と権利に、似た名を持つほかのミクロネーション（たとえば「Nusquamia」）とは関係がないことを書く | Names and rights now states that Nusquama is not related to any other micronation with a similar name, such as "Nusquamia" |';
  const E7_JA = '誤りではなく、範囲を改めた。王が X でも建国を知らせ、騎士王ネモ一世と名乗ったので、紹介のために自ら書いた「記事や投稿」とし、どれも README「ほかの場所」に挙げる形にした。 | 王の投稿（README「ほかの場所」） | 範囲 | Insula Finis III |';
  const E7_EN = 'it became "articles or posts" written by himself to introduce it, each listed under "ほかの場所" (Elsewhere) in the README. | The King\'s post (README, "ほかの場所" (Elsewhere)) | Scope | Insula Finis III |';
  /* 分ける前の一つの頁：同じ Markdown を、分けずに一つの頁に作ったもの（書き出さず、ここで作るだけ）。 */
  const whole = (en) => B.page(en ? 'policies/legality.en.md' : 'policies/legality.md', en ? 'policies/legality.en.html' : 'policies/legality.html');
  const mainOf = (h) => (/<main id="main">\n([\s\S]*?)\n<\/main>/.exec(h || '') || [])[1] || '';
  const WHOLE = [false, true].map((en) => { const m = mainOf(whole(en)); return { head: m.slice(0, m.indexOf('<h2>')).replace(/<h1>[^<]*<\/h1>\n/, ''), body: m.slice(m.indexOf('<h2>')) }; });
  const fileOf = (k, en) => 'site/' + B.legalityFile(k, en);
  const base = (k, en) => path.posix.basename(B.legalityFile(k, en));
  const row = (t, n) => (t || '').split('\n').find((l) => l.startsWith('| ' + n + ' | ')) || '';
  const sectionOf = (t, h) => { const i = (t || '').indexOf('\n## ' + h + '\n'); if (i < 0) return ''; const j = t.indexOf('\n## ', i + 5); return t.slice(i, j < 0 ? undefined : j); };
  function verdict(x) {
    const bad = [];
    /* 一、頁の並び：日本語と英語で同じ数の頁があり、ほかに適法性の説明の頁はない。 */
    const listed = Object.keys(x).filter((f) => /^site\/policies\/legality(-\d+)?(\.en)?\.html$/.test(f) && x[f] !== null && x[f] !== undefined).sort();
    if (JSON.stringify(listed) !== JSON.stringify(files87.slice().sort())) bad.push('適法性の説明の頁の並びが違う：' + listed.join(','));
    for (const en of [false, true]) {
      const parts = B.legalityParts(en);
      if (parts.length !== N) bad.push((en ? '英語の' : '') + '適法性の説明の分け目の数が違う');
      let joined = '';
      for (let k = 1; k <= N; k++) {
        const f = fileOf(k, en), h = x[f];
        if (typeof h !== 'string') { bad.push(f + ' がない'); continue; }
        /* 頁ごとの重さの上限（検査 47 と同じ 128 KiB）。上限は上げない。 */
        if (Buffer.byteLength(h) > PAGE87) bad.push(f + ' が 128 KiB を超える');
        const m = mainOf(h);
        const h1 = en ? '<h1>Legality Statement (' + k + ' of ' + N + ')</h1>\n' : '<h1>適法性の説明（' + k + ' / ' + N + '）</h1>\n';
        if (!m.includes(h1)) bad.push(f + ' の題');
        /* 目次：全部の頁を順に指し、いまの頁にだけ aria-current を付ける。 */
        const nav = (/<nav aria-label="([^"]+)"><ol>([\s\S]*?)<\/ol><\/nav>\n/.exec(m) || []);
        const items = [...(nav[2] || '').matchAll(/<li><a href="([^"]+)"( aria-current="page")?>([^<]+)<\/a><\/li>/g)];
        if (nav[1] !== (en ? 'Pages of the Legality Statement' : '適法性の説明の頁') || items.length !== N || items.map((y) => y[1]).join() !== Array.from({ length: N }, (_, i) => base(i + 1, en)).join()
          || items.some((y, i) => !!y[2] !== (i + 1 === k))) bad.push(f + ' の目次');
        /* 前後の頁へのリンク。 */
        const pg = [k > 1 ? '<a href="' + base(k - 1, en) + '">' + (en ? 'Previous page' : '前の頁') + '</a>' : null, k < N ? '<a href="' + base(k + 1, en) + '">' + (en ? 'Next page' : '次の頁') + '</a>' : null].filter(Boolean).join(' / ');
        if (!m.endsWith('\n<p>' + pg + '</p>')) bad.push(f + ' の前後のリンク');
        /* 言語の切り替えと hreflang は、対になる頁を指す。 */
        if (!h.includes('<link rel="alternate" hreflang="' + (en ? 'ja' : 'en') + '" href="' + B.BASE + B.legalityFile(k, !en) + '">') || !h.includes('<a class="lang" href="../' + B.legalityFile(k, !en) + '"')) bad.push(f + ' の対の頁');
        /* 頁の頭（題の後）は、分ける前の頁の頭と同じ。 */
        const at = m.indexOf(h1), nv = m.indexOf(nav[0] || '\u0000');
        if (at < 0 || nv < 0 || m.slice(0, at) + m.slice(at + h1.length, nv) !== WHOLE[en ? 1 : 0].head) bad.push(f + ' の頭が、分ける前の頁と違う');
        let b = nv < 0 ? '' : m.slice(nv + (nav[0] || '').length);
        b = b.endsWith('\n<p>' + pg + '</p>') ? b.slice(0, b.length - ('\n<p>' + pg + '</p>').length) + '\n' : b;
        /* 節の途中から始まる頁は、その節の ## の見出しを前に置く。置いた見出しは、元の文には一度しかないので、合わせるときに外す。 */
        if (parts[k - 1] && parts[k - 1].led) {
          const lead = '<h2>' + parts[k - 1].text.split('\n')[0].slice(3) + '</h2>\n';
          if (!b.startsWith(lead)) bad.push(f + ' が節の見出しを前に置かない');
          b = b.slice(lead.length);
        }
        joined += b;
      }
      if (joined !== WHOLE[en ? 1 : 0].body + '\n') bad.push((en ? '英語の' : '') + '適法性の説明の頁を合わせた文が、分ける前の一つの頁の文と違う');
    }
    /* サイトマップに、分けた頁がどれもある。 */
    const sm = x['site/sitemap.xml'] || '';
    for (const f of files87) if ((sm.split('<loc>' + B.BASE + f.slice(5) + '</loc>').length - 1) !== 1) bad.push('サイトマップに ' + f + ' が一度だけない');
    if (!(x['README.md'] || '').includes('\n' + TL_SPLIT + '\n')) bad.push('年表に、頁を分けた行がない');
    /* 二、王の正誤表 7 は書き換えず、57 が正す。いまの「ほかの場所」は MicroWiki の記事だけを挙げる。 */
    const r7 = row(x['ERRATA.md'], 7), f7 = row(x['ERRATA.en.md'], 7), r57 = row(x['ERRATA.md'], 57), f57 = row(x['ERRATA.en.md'], 57);
    if (!r7.endsWith(E7_JA) || !f7.endsWith(E7_EN)) bad.push('王の正誤表 7 を書き換えた');
    if (!r57.startsWith('| 57 | 2026-11-16 | 王の正誤表 7 の「正」と「確かめた先」 | 紹介のために自ら書いた「記事や投稿」とし、どれも README「ほかの場所」に挙げる形にした。（正）／王の投稿（README「ほかの場所」）（確かめた先） |')
      || !r57.includes('いまの「ほかの場所」が挙げるのは、MicroWiki（日本語版）の記事だけである。') || !r57.includes('7 の行は記した文なので書き換えず、ここで正す（「記すもの」）。')
      || !/2026-11-16 に Claude が決めました。[^|]*ためです。/.test(r57) || !r57.endsWith('| 事実 | Insula Facti XIII |')) bad.push('王の正誤表 57');
    if (!f57.startsWith('| 57 | 2026-11-16 | The King\'s errata, entry 7, "Right" and "Checked against" | "it became "articles or posts" written by himself to introduce it, each listed under "ほかの場所" (Elsewhere) in the README." (Right)')
      || !f57.includes('"ほかの場所" now lists only the article on MicroWiki (Japanese edition).') || !f57.includes('The row of entry 7 is recorded text, so it is not rewritten; it is corrected here ("What is recorded").')
      || !f57.includes('Claude decided this on 2026-11-16') || !f57.endsWith('| Fact | Insula Facti XIII |')) bad.push('英語の王の正誤表 57');
    const elsewhere = sectionOf(x['README.md'], 'ほかの場所').split('\n').filter((l) => l.startsWith('- '));
    if (elsewhere.length !== 1 || !elsewhere[0].startsWith('- MicroWiki（日本語版）：') || /x\.com|twitter\.com|\bX：/.test(sectionOf(x['README.md'], 'ほかの場所'))) bad.push('README「ほかの場所」が MicroWiki の記事だけを挙げない');
    /* 三、似た名の国：名称と権利の「名前の由来」に一文を置き、リンクを付けない。名を書くのは、その一文と年表の行だけ。 */
    if (!sectionOf(x['policies/names.md'], '名前の由来').includes('\n' + NAMES_JA + '\n') || !sectionOf(x['policies/names.en.md'], 'Where the names come from').includes('\n' + NAMES_EN + '\n')) bad.push('名称と権利に、似た名の国の一文がない');
    if (!(x['README.md'] || '').includes('\n' + TL_NAMES + '\n')) bad.push('年表に、似た名の国の行がない');
    for (const [f, t] of Object.entries(x)) {
      /* この検査のファイルは、壊し方に名を書くので見ない。 */
      if (typeof t !== 'string' || !/nusquamia/i.test(t) || f === 'verification/check.js') continue;
      if (f.startsWith('site/')) {
        if (/<a [^>]*>[^<]*Nusquamia|href="[^"]*nusquamia/i.test(t)) bad.push(f + ' が似た名の国へリンクする');
        continue;
      }
      for (const l of t.split('\n').filter((y) => /nusquamia/i.test(y))) if (![NAMES_JA, NAMES_EN, TL_NAMES].includes(l)) bad.push(f + ' が似た名の国について、決めた一文のほかを書く：' + l.slice(0, 40));
    }
    for (const [f, s] of [['site/policies/names.html', NAMES_JA], ['site/policies/names.en.html', NAMES_EN.replace(/"/g, '&quot;')]]) if (!(x[f] || '').includes(s)) bad.push(f + ' に似た名の国の一文がない');
    return bad;
  }
  const textFiles87 = walk(ROOT).filter((f) => !f.startsWith('.git/') && /\.(md|html|xml|txt|json|js|yml|ics)$/.test(f));
  const real = Object.fromEntries(textFiles87.map((f) => [f, read(f)]));
  const bad = verdict(real);
  ok('適法性の説明の頁（日本語と英語で ' + N + ' ずつ）は、どれも 128 KiB 以下で、題・目次・前後のリンク・対の頁を持ち、合わせると分ける前の一つの頁の文と一字一句同じで、サイトマップにある。王の正誤表 7 は書き換えず、57 が正し、README「ほかの場所」は MicroWiki の記事だけを挙げる。名称と権利が似た名のほかの国とは関係がないと書き、その国にリンクせず、名のほかは何も書かない。年表の二行もそろう',
    bad.length === 0, bad.slice(0, 6).join(' / '));
  const mut = (f, a, b) => { if (typeof real[f] !== 'string' || !real[f].includes(a)) throw new Error('検査 87 の壊し方が当たらない：' + f + '：' + String(a).slice(0, 30)); return Object.assign({}, real, { [f]: real[f].replace(a, b) }); };
  const drop = (f) => Object.assign({}, real, { [f]: undefined });
  const add = (f, t) => Object.assign({}, real, { [f]: t });
  const p3 = 'site/policies/legality-3.html', p2e = 'site/policies/legality-2.en.html';
  const firstLi = (f) => (/<li>[\s\S]*?<\/li>/.exec(/<main[\s\S]*<\/main>/.exec(real[f])[0].replace(/^[\s\S]*?<h2>/, '')) || [''])[0];
  const breaks = [
    ['分けた頁から文を一つ外す', mut(p3, firstLi(p3), '')],
    ['英語の分けた頁の文を変える', mut(p2e, 'Elements, in summary', 'Elements in short')],
    ['分けた頁に文を一つ足す', mut('site/policies/legality-5.html', '<h2>結論</h2>\n', '<h2>結論</h2>\n<p>違法となるおそれはありません。</p>\n')],
    ['頁を一つ外す', drop('site/policies/legality-4.html')],
    ['頁を一つ足す', add('site/policies/legality-6.html', real['site/policies/legality-5.html'])],
    ['頁が上限を超える', mut('site/policies/legality-2.html', '</main>', '<!--' + 'x'.repeat(PAGE87) + '-->\n</main>')],
    ['目次のいまの頁の印を外す', mut(p3, ' aria-current="page"', '')],
    ['目次から頁を一つ外す', mut('site/policies/legality.html', '<li><a href="legality-5.html">', '<li hidden><a href="legality-5.html">')],
    ['次の頁へのリンクを外す', mut('site/policies/legality.en.html', '<p><a href="legality-2.en.html">Next page</a></p>', '<p></p>')],
    ['対の頁を最初の頁にする', mut(p3, 'hreflang="en" href="' + B.BASE + 'policies/legality-3.en.html"', 'hreflang="en" href="' + B.BASE + 'policies/legality.en.html"')],
    ['節の途中から始まる頁の前の見出しを外す', mut('site/policies/legality-4.html', '</nav>\n<h2>法令ごとの整理</h2>\n', '</nav>\n')],
    ['頁の頭の最終更新を変える', mut('site/policies/legality-5.html', '<p>最終更新：', '<p>最終更新は')],
    ['サイトマップから頁を外す', mut('site/sitemap.xml', '  <url><loc>' + B.BASE + 'policies/legality-3.en.html</loc></url>\n', '')],
    ['年表から頁を分けた行を外す', mut('README.md', TL_SPLIT + '\n', '')],
    ['王の正誤表 7 を書き換える', mut('ERRATA.md', 'どれも README「ほかの場所」に挙げる形にした。 | 王の投稿', 'MicroWiki の記事を README「ほかの場所」に挙げる形にした。 | 王の投稿')],
    ['王の正誤表 57 を外す', mut('ERRATA.md', row(real['ERRATA.md'], 57) + '\n', '')],
    ['英語の王の正誤表 57 の決めた者を外す', mut('ERRATA.en.md', 'Claude decided this on 2026-11-16, so that', 'This was done so that')],
    ['王の正誤表 57 の分類を変える', mut('ERRATA.md', '| 事実 | Insula Facti XIII |', '| 範囲 | Insula Finis XXIII |')],
    ['README「ほかの場所」に X の投稿を戻す', mut('README.md', '\n- MicroWiki（日本語版）：', '\n- X：建国を知らせる投稿。\n- MicroWiki（日本語版）：')],
    ['名称と権利から似た名の国の一文を外す', mut('policies/names.md', NAMES_JA + '\n', '')],
    ['英語の名称と権利から似た名の国の一文を外す', mut('policies/names.en.md', NAMES_EN + '\n', '')],
    ['似た名の国にリンクを付ける', mut('policies/names.md', '「Nusquamia」', '「[Nusquamia](https://example.org/)」')],
    ['似た名の国について名のほかを書く', mut('policies/names.en.md', NAMES_EN + '\n', NAMES_EN + '\nNusquamia was founded in Europe.\n')],
    ['ほかの頁で似た名の国を書く', mut('policies/disclaimer.md', '\n## 責任\n', '\nNusquamia とは関係がありません。\n\n## 責任\n')],
    ['生成した頁で似た名の国にリンクする', mut('site/policies/names.html', '「Nusquamia」', '「<a href="https://example.org/nusquamia">Nusquamia</a>」')],
    ['年表から似た名の国の行を外す', mut('README.md', TL_NAMES + '\n', '')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：分けた頁の文を外す・変える・足す、頁を外す・足す、上限を超える、目次・前後のリンク・対の頁・前に置く見出し・頁の頭、サイトマップ、年表、王の正誤表 7 と 57、README「ほかの場所」、似た名の国の一文・リンク・名のほかの文・ほかの頁・生成した頁のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）',
    missed.length === 0, missed.join(' / '));
}

console.log('\n88. 権利者の知らせ（2026-11-18）：名・国章・文の権利の様式、言語モデルに渡さないこと（2026-11-30 に同意の欄を外した）、これまでの非公開の道だけ、名称と権利と適法性の説明と README と個人情報の取り扱いからつなぎ、研究の系列へつながない');
{
  /* 2026-11-18 に利用者が求め、Claude が書いた。名の商標の調べは、EUIPO で Nusquama と Nusquamae に当たるものがなく、J-PlatPat は確かめていない。
   * 調べを重ねずに進め、権利者からの知らせを受ける窓口を置く。非公開の道は、求めの様式の「非公開の連絡を求める」だけで、新しい道を作らない。
   * 研究の系列（ORCID・研究のサイト・ほかの企画）へは、様式からも節からもつながない。 */
  const T = (f) => { try { return read(f); } catch (e) { return null; } };
  const FORM = '.github/ISSUE_TEMPLATE/rights.yml', URL = 'https://github.com/cpsbvbng26-dotcom/nusquama/issues/new?template=rights.yml';
  const PHRASE = 'I consent to the operator giving the title and text of this issue to Claude';
  const BOX = '        - label: この issue の題と本文を、運営者が Claude（Anthropic、米国）に渡すことに同意します。 / ' + PHRASE + ' (Anthropic, United States).\n          required: false\n';
  /* 2026-11-30 に利用者が求め、Claude が決めた：同意の欄を外し、渡さないと様式と個人情報の取り扱いに書く。欄が戻れば落とす。 */
  const NOGIVE = ['        この issue の題・本文・コメントは、どの言語モデルにも渡しません。運営者が自分で読みます。2026-11-30 に、言語モデルに渡すことへの同意の欄を外しました。\n', '        The title, text and comments of this issue are given to no language model. The operator reads them in person.'];
  const NEED = ['labels: ["求め"]', '      label: どの権利か\n', '        - 商標、または紛らわしい名\n        - 著作権\n        - 肖像やパブリシティ\n        - そのほかの権利\n',
    '      label: どこにあるか\n', '      label: どんな権利か\n', '登録されていればその登録番号と登録した官庁', '      label: 何を求めるか\n', '      label: どう関わるか\n',
    '        - 権利を持っている\n        - 権利者の代理をしている\n', 'この国は創作であり、遊びです。', 'この issue は公開されます。本名・住所・所属・連絡先は書きません。',
    '種類に「非公開の連絡を求める」を選び、ほかは空のまま出します。運営者が非公開で答えるのは、GitHub のプロフィールに連絡先を公開している人にだけです。https://github.com/cpsbvbng26-dotcom/nusquama/issues/new?template=request.yml',
    ...NOGIVE];
  const SEC = { 'policies/names.md': '## 権利者の方へ', 'policies/names.en.md': '## For rights holders' };
  const SAY = { 'policies/names.md': ['[削除・訂正・辞退の求め](./requests.md)の「公開できない求め」の手順によります。', '権利が確かめられたときは、運営者が名を変えるか、その文や国章を使うのをやめます。', '変えたことは[年表](../README.md)と官報に記します。'],
    'policies/names.en.md': ['"Requests that cannot be made in public" in [Requests for removal, correction or withdrawal](./requests.en.md) apply.', 'If the right is confirmed, the operator changes the name, or stops using the text or the emblem.'] };
  const LEG = { 'policies/legality.md': ['### 商標と表示', '- **権利者の方へ（2026-11-18）**：', '[名称と権利](./names.md)の「権利者の方へ」'], 'policies/legality.en.md': ['### Trademarks and indications', '- **For rights holders (2026-11-18)**: ', '[Names and rights](./names.en.md), "For rights holders"'] };
  const PRIV = { 'policies/privacy.md': ['2026-11-30 から、運営者のほかの人が書いたものは、どの言語モデルにも渡しません。', '同意があっても渡しません。', '[権利者の知らせ](' + URL + ')の様式からも、言語モデルに渡すことへの同意の欄を外しました。', '2026-11-18 から 2026-11-29 までは、その様式で開かれた issue のうち、同意の欄に印があるものの題と本文を、運営者が Claude（Anthropic、米国）に渡すことがありました。', 'この期間の事実は、記録から消しません。'],
    'policies/privacy.en.md': ['From 2026-11-30, nothing written by anyone other than the operator is given to any language model.', 'Nothing is given even with consent.', 'The box of consent to giving an issue to a language model was also removed from the form [Notice from a rights holder](' + URL + ').', 'From 2026-11-18 to 2026-11-29, for an issue opened with that form whose consent box was ticked, the operator could give its title and text to Claude (Anthropic, United States).', 'The facts of that period stay in the record.'] };
  const README_SAY = '名や国章、サイトの文が権利を侵していると考える権利者は、[権利者の知らせ](' + URL + ')の様式で知らせることができます。扱いは[名称と権利](policies/names.md)の「権利者の方へ」にあります。';
  const ROW = '| 2026-11-18（日本時間） | 権利者の知らせの様式を置き、名称と権利に「権利者の方へ」を書く。';
  const BUILT = ['site/policies/names.html', 'site/policies/names.en.html', 'site/index.html'];
  /* 研究の系列へつなぐ語。ORCID と、運営者の研究のサイトの所在と、言語モデルの扱いを書いたほかのリポジトリの免責事項。 */
  const SITE_R = ['cpsbvbng26-dotcom', 'github', 'io'].join('.');
  const RESEARCH = new RegExp(['ORCID', 'orcid\\.org', SITE_R.replace(/\./g, '\\.'), 'cpsbvbng26-dotcom/cpsbvbng26-dotcom', 'DISCLAIMER', 'researchmap', '\\bdoi\\.org\\b'].join('|'), 'i');
  const files = [FORM, ...Object.keys(SEC), ...Object.keys(LEG), ...Object.keys(PRIV), 'README.md', '.github/workflows/labels.yml', ...BUILT];
  const real = Object.fromEntries(files.map((f) => [f, T(f)]));
  const sectionOf = (s, head, next = '\n## ') => { const x = String(s || ''); const i = x.indexOf('\n' + head); if (i < 0) return ''; const j = x.indexOf(next, i + head.length + 1); return x.slice(i, j < 0 ? undefined : j); };
  function verdict(x) {
    const bad = [];
    const y = x[FORM];
    if (y === null || y === undefined) bad.push('様式がない');
    else {
      if (/\n    id: consent\n/.test(y) || y.includes(PHRASE) || y.includes(BOX.trim())) bad.push('言語モデルに渡すことへの同意の欄が残っている');
      for (const s of NEED) if (!y.includes(s)) bad.push('様式：' + s.trim().slice(0, 20));
      if (RESEARCH.test(y)) bad.push('様式が研究の系列につなぐ');
      if (/@[a-z0-9-]+\.[a-z]/i.test(y)) bad.push('様式にメールアドレス');
      if (!String(x['.github/workflows/labels.yml'] || '').includes('gh label create "求め"')) bad.push('様式のラベルをそろえない');
    }
    const parts = [];
    for (const [f, head] of Object.entries(SEC)) {
      const s = sectionOf(x[f], head + '\n');
      if (!s) { bad.push(f + '：節がない'); continue; }
      parts.push(s);
      if (!s.includes('](' + URL + ')')) bad.push(f + '：様式へつながない');
      for (const w of SAY[f]) if (!s.includes(w)) bad.push(f + '：' + w.slice(0, 20));
      if (/\d+ 日以内|within \d+ days/.test(s)) bad.push(f + '：答えの日数を約束する');
    }
    for (const [f, [head, bullet, link]] of Object.entries(LEG)) {
      const s = sectionOf(x[f], head, '\n### ');
      const b = (s.split('\n').find((l) => l.startsWith(bullet)) || '');
      if (!b || !b.includes('](' + URL + ')') || !b.includes(link)) bad.push(f + '：商標と表示から様式と節へつながない');
      parts.push(b);
    }
    for (const [f, ws] of Object.entries(PRIV)) { const s = String(x[f] || ''); for (const w of ws) if (!s.includes(w)) bad.push(f + '：' + w.slice(0, 24)); const i = s.indexOf(ws[0]); parts.push(i < 0 ? '' : s.slice(i, s.indexOf('\n', s.indexOf(ws[ws.length - 1])))); }
    const rd = String(x['README.md'] || '');
    if (!sectionOf(rd, '## 規程\n').includes(README_SAY)) bad.push('README の規程の節から様式へつながない');
    parts.push(README_SAY);
    const row = rd.split('\n').find((l) => l.startsWith(ROW)) || '';
    if (!row.includes('2026-11-18 に利用者が求め、Claude が書きました') || !row.includes('The owner asked for this on 2026-11-18, and Claude wrote it')) bad.push('年表の行と、だれが求め、だれが書いたか');
    parts.push(row);
    if (parts.some((s) => RESEARCH.test(s))) bad.push('足した文が研究の系列につなぐ');
    for (const f of BUILT) if (!String(x[f] || '').includes(URL.replace('?', '?'))) bad.push(f + '：生成した頁に様式へのリンクがない');
    return bad;
  }
  const now = verdict(real);
  ok('権利者の知らせの様式が、どの権利か・どこにあるか・どんな権利か・何を求めるか・どう関わるかを尋ね、言語モデルに渡すことへの同意の欄を持たずに渡さないと書き、非公開は求めの様式の「非公開の連絡を求める」だけに案内し、名称と権利（日本語と英語）・適法性の説明の「商標と表示」（日本語と英語）・README・個人情報の取り扱い（日本語と英語）・生成した頁からつながり、年表に行があり、どれも ORCID にも研究のサイトにもつながない',
    now.length === 0, now.slice(0, 6).join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: String(real[f] || '').replace(a, b) });
  const breaks = [
    ['様式を外す', Object.assign({}, real, { [FORM]: null })],
    ['同意の欄を戻す', mut(FORM, '\n  - type: markdown\n    attributes:\n      value: |\n' + NOGIVE[0], '\n  - type: checkboxes\n    id: consent\n    attributes:\n      label: x\n      options:\n' + BOX + '  - type: markdown\n    attributes:\n      value: |\n' + NOGIVE[0])],
    ['様式の渡さない文を変える', mut(FORM, NOGIVE[1], '        The title and text of this issue may be given to Claude.')],
    ['欄を一つ外す', mut(FORM, '      label: どう関わるか\n', '      label: 立場\n')],
    ['新しい非公開の道を作る', mut(FORM, '種類に「非公開の連絡を求める」を選び、ほかは空のまま出します。', 'メールで送ります。')],
    ['様式から ORCID につなぐ', mut(FORM, '      label: どう関わるか\n', '      label: どう関わるか\n      description: ORCID iD を添えます。\n')],
    ['様式に研究のサイトを書く', mut(FORM, '費用はかかりません。', '費用はかかりません。https://' + SITE_R + '/')],
    ['名称と権利の節を外す', mut('policies/names.md', '## 権利者の方へ\n', '## 権利の侵害を見つけたとき\n')],
    ['英語の節から様式へのリンクを外す', mut('policies/names.en.md', '[Notice from a rights holder](' + URL + ')', 'Notice from a rights holder')],
    ['節に答えの日数を約束する', mut('policies/names.md', '運営者は、すべての知らせを読みます。', '運営者は、すべての知らせを 7 日以内に読みます。')],
    ['商標と表示の行を外す', mut('policies/legality.md', '- **権利者の方へ（2026-11-18）**：', '- **権利者へ**：')],
    ['英語の商標と表示から節へのつなぎを外す', mut('policies/legality.en.md', '[Names and rights](./names.en.md), "For rights holders"', '[Names and rights](./names.en.md)')],
    ['個人情報の取り扱いから「同意があっても渡しません」を外す', mut('policies/privacy.md', '同意があっても渡しません。', '')],
    ['英語の個人情報の取り扱いから前の期間を外す', mut('policies/privacy.en.md', 'The facts of that period stay in the record.', '')],
    ['README から様式を外す', mut('README.md', README_SAY, '')],
    ['年表から求めた人と書いた者を外す', mut('README.md', '。2026-11-18 に利用者が求め、Claude が書きました |', ' |')],
    ['足した文から研究の ORCID につなぐ', mut('policies/names.md', '運営者は、すべての知らせを読みます。', '運営者は、すべての知らせを読みます。https://orcid.org/0000-0000-0000-0000')],
    ['生成した頁にリンクがない', mut('site/policies/names.html', URL.replace('?', '?'), 'https://example.org/')],
    ['ラベルをそろえない', mut('.github/workflows/labels.yml', 'gh label create "求め"', 'gh label create "願い"')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：様式・同意の欄が戻ること・渡さない文・欄・非公開の道・様式の ORCID と研究のサイト・節・英語のリンク・日数の約束・商標と表示（日本語と英語）・個人情報の取り扱い・README・年表・足した文の ORCID・生成した頁・ラベルのどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）',
    missed.length === 0, missed.join(' / '));
}

console.log('\n89. 名称と商標（2026-11-18）：名称と権利の節（日本語と英語）とつなぎ、名としるしの数と初めて現れた日、調べた記録、ほかの者の名、配る画像とその色、登録の表示、引いた条文、年表と点検の記録。研究の系列へつながない');
{
  /* 2026-11-18 に利用者が求め、Claude が書いた。節の数はここで数え、挙げたほかの者の名はサイトにあることを確かめ、
   * 配る画像は節の一覧のものだけで、その色は国の色だけであること（赤と白の画素がないこと）を確かめる。 */
  const zlib = require('zlib');
  const crypto = require('crypto');
  const { execFileSync } = require('child_process');
  const T = (f) => { try { return read(f); } catch (e) { return null; } };
  const URL = 'https://github.com/cpsbvbng26-dotcom/nusquama/issues/new?template=rights.yml';
  const SEC = {
    ja: { file: 'policies/names.md', head: '## 名称と商標', subs: ['### ヌスクァマの名としるし', '### 名の使い方', '### 調べた記録', '### ほかの者の名', '### 登録の表示を付けないこと', '### 国旗と国章', '### 知らせが来たとき'], built: 'site/policies/names.html', pages: (f) => /^site\/.+\.html$/.test(f) && !f.endsWith('.en.html') },
    en: { file: 'policies/names.en.md', head: '## Names and trademarks', subs: ['### The names and marks of Nusquama', '### How the names are used', '### The search record', "### Others' names", '### No registration marks', '### The flag and the emblem', '### When a notice comes'], built: 'site/policies/names.en.html', pages: (f) => /^site\/.+\.en\.html$/.test(f) },
  };
  const LINKS = { 'policies/names.md': ['## 権利者の方へ', '[名称と権利](./names.md)の「名称と商標」'], 'policies/names.en.md': ['## For rights holders', '"Names and trademarks" in [Names and rights](./names.en.md)'] };
  const FORM = '.github/ISSUE_TEMPLATE/rights.yml', FORM_SAY = '名としるし、調べた記録、知らせが来たときの手順は、名称と権利の「名称と商標」にあります。https://nusquama.vercel.app/policies/names.html';
  const SAY = {
    ja: ['法的な助言ではなく、弁護士の確認も受けていません。', '2026-11-18 に利用者が求め、Claude が書きました。',
      '運営者は、これらの名としるしのどれも、日本でもほかの国でも、商標の登録を出願していません。', 'これからも出願しません。[国のしるし](../SYMBOLS.md)の「商標」に',
      'ヌスクァマは何も売りません。', '業として商品も役務も扱わないヌスクァマの名の使い方は、この定義の外にあると考えます。',
      '2026-11-17（日本時間）に、運営者が EUIPO の商標のデータベースで Nusquama と Nusquamae を調べ、どちらも結果は **0** 件でした。',
      'Claude は、その結果を運営者の画面の写しで見ました。', 'J-PlatPat の利用規約は機械による利用を禁じているので、Claude は J-PlatPat に問い合わせません。',
      'J-PlatPat・WIPO・USPTO のデータベースで調べた記録は、このリポジトリにありません。',
      'これらの名は、それぞれの持ち主に属します。その中には商標もあります。', '提携・後援・推薦の関係を示すものではありません。', 'サイトは、ほかの者のロゴを配りません。',
      'サイトは、自分の名としるしに、®・™・「登録商標」・"registered trademark" を付けません。どれも登録していないからです。',
      '国旗と国章は、実在のどの国の国旗や紋章でも、国際機関の標章でもありません。それらを写してもいません。',
      'ファイルに描いてあるのは、紺 `#14213d`・金 `#c9a227`・明るい金 `#e8cf74`・深い紺 `#0b1428` の長方形と多角形だけです。',
      '白地に赤の十字や赤の新月の形は、どの画像にもありません。そのため、赤十字の標章及び名称等の使用の制限に関する法律の条文は取り寄せていません。',
      '経済産業大臣の指定と経済産業省令が定める紋章・記章・標章の一覧は、取り寄せていません。突き合わせたのは、ファイルの形と色です。',
      '3. 決めるまでのあいだ、運営者は、名が出る所に、ヌスクァマがその権利者と関わりがないことの断り書きを足すことがあります。',
      '4. 権利が確かめられたときは、運営者が、サイトの題と文、Vercel のプロジェクトの名とサイトのアドレス、リポジトリの名、様式、README を変えます。\n', '8. 権利が確かめられないときも、同じ所に理由を書きます。'],
    en: ['It is not legal advice, and no lawyer has reviewed it.', 'The owner asked for it on 2026-11-18, and Claude wrote it.',
      'The operator has not applied to register any of these names and marks as a trade mark, in Japan or anywhere else.', 'The operator will not apply, as "Trade marks" in [Symbols of the kingdom](../SYMBOLS.en.md) says',
      'Nusquama sells nothing.', 'The way Nusquama uses its names, dealing in no goods and no services 「業として」, is taken to be outside that definition.',
      'On 2026-11-17 (Japan time), the operator searched the trade mark database of EUIPO for Nusquama and Nusquamae, and each gave **0** results.',
      "Claude saw those results in the operator's screenshots.", 'The terms of J-PlatPat forbid automated use, so Claude does not query it.',
      'No search of the databases of J-PlatPat, WIPO or the USPTO is recorded in this repository.',
      'These names belong to their owners, and some of them are trade marks.', 'Their use implies no affiliation, sponsorship or endorsement.', 'The site serves no logo of anyone else.',
      'The site never puts ®, ™, 「登録商標」 or "registered trademark" on its own names and marks, because none of them is registered.',
      'The flag and the emblem are not the flag or the arms of any real state, nor the mark of any international organisation. They do not copy any of them.',
      'The files draw only rectangles and polygons in navy `#14213d`, gold `#c9a227`, light gold `#e8cf74` and deep navy `#0b1428`.',
      'No image shows a red cross or a red crescent on white.',
      'The lists of arms, insignia and marks that the Minister designates and the ordinance sets were not fetched. What was compared is the shapes and colours of the files.',
      '3. While deciding, the operator may add a note where the name appears, saying that Nusquama is not connected with the rights holder.',
      '4. If the right is confirmed, the operator changes the title and the text of the site, the name of the Vercel project and the address of the site, the name of the repository, the forms and the README.\n', '8. If the right is not confirmed, the operator gives the reason in the same place.'],
  };
  const NO_MARK = [SAY.ja[13], SAY.en[13]];
  const COUNT_RE = {
    ja: { marks: /^ヌスクァマが使う名としるしは、次の \*\*(\d+)\*\* つです。$/m, names: /^サイトは、次の \*\*(\d+)\*\* のサービス・製品・組織の名を挙げています：(.+)。$/m, images: /^配る画像は、次のファイルだけです。どれも運営者のものです。\n\n((?:- .+\n)+)/m, sep: '、' },
    en: { marks: /^Nusquama uses these \*\*(\d+)\*\* names and marks\.$/m, names: /^The site names these \*\*(\d+)\*\* services, products and organisations: (.+)\.$/m, images: /^It serves only these image files, all of them the operator's own:\n\n((?:- .+\n)+)/m, sep: ', ' },
  };
  const MARKS = ['商標法 第2条', '商標法 第73条、商標法 第74条', '商標法 第4条第1項第1号〜第5号、不正競争防止法 第16条、不正競争防止法 第17条'];
  const COLOURS = ['#14213d', '#c9a227', '#e8cf74', '#0b1428'];
  const IMG = /\.(svg|png|ico|jpe?g|gif|webp|avif|bmp|tiff?)$/i;
  const OWN = /nusquama|ヌスクァマ|無何有騎士王国|Regnum Nusquamae/gi;
  /* 名のすぐ横の表示：名の前に置いた表示か、名のすぐ後の表示、または「名は登録商標」の形。登録商標を論じる文の中の名は数えない。 */
  const MARK_BEFORE = /(®|™|℠|\(R\)|\(TM\)|登録商標|registered\s+trade\s*-?\s*mark)\s*[「"“『]?\s*$/i;
  const MARK_AFTER = /^\s*[」"”』]?\s*(®|™|℠|\(R\)|\(TM\)|（登録商標）|\(registered\s+trade\s*-?\s*mark\)|(?:は|が)、?[^。\n]{0,8}登録商標|,?\s+(?:is|are)\s+(?:a\s+)?registered\s+trade\s*-?\s*marks?)/i;
  const SITE_R = ['cpsbvbng26-dotcom', 'github', 'io'].join('.');
  const RESEARCH = new RegExp(['ORCID', 'orcid\\.org', SITE_R.replace(/\./g, '\\.'), 'cpsbvbng26-dotcom/cpsbvbng26-dotcom', 'DISCLAIMER', 'researchmap', '\\bdoi\\.org\\b'].join('|'), 'i');
  const AUD = 'docs/legal-audit-2026-11-12.md', AHEAD = '\n## 2026-11-18：名称と商標\n';
  const ROW = '| 2026-11-18（日本時間） | 名称と権利に「名称と商標」を書く。';
  const JUDGE = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, { TZ: 'Asia/Tokyo' }), stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 });
  const tracked = git(['ls-files']).split('\n').filter((f) => f && /\.(md|json|js|yml|yaml|html|xml|txt|ics|svg|css)$/.test(f) && f !== 'verification/check.js' && !f.startsWith('verification/world/') && fs.existsSync(path.join(ROOT, f)));
  const real = Object.fromEntries(tracked.concat(['README.md', FORM, AUD, 'ERRATA.md', 'verification/statutes.json', 'verification/statutes-texts.json']).map((f) => [f, T(f)]));
  real.__images = walk(path.join(ROOT, 'site')).filter((f) => IMG.test(f)).sort();
  real.__bin = Object.fromEntries(real.__images.filter((f) => /\.(png|ico)$/i.test(f)).map((f) => [f, fs.readFileSync(path.join(ROOT, 'site', f))]));
  /* 初めて現れた日（日本時間）。 */
  const firstAdd = (...fs_) => fs_.map((f) => git(['log', '--diff-filter=A', '--format=%cd', '--date=format-local:%Y-%m-%d', '--', f]).trim().split('\n').pop()).filter(Boolean).sort()[0] || '';
  const firstS = (s) => (git(['log', '--reverse', '--format=%cd', '--date=format-local:%Y-%m-%d', '-S', s]).trim().split('\n')[0] || '');
  const DAYS = { '無何有騎士王国': firstS('無何有騎士王国'), 'ヌスクァマ': firstS('ヌスクァマ'), 'Regnum Nusquamae': firstS('Regnum Nusquamae'), 'emblem.svg': firstAdd('emblem.svg', 'assets/emblem.svg'),
    'flag.svg': firstAdd('assets/flag.svg'), 'territory.svg': firstAdd('site/territory.svg') };
  for (const f of ['favicon.svg', 'favicon.ico', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'og.png']) DAYS[f] = firstAdd('assets/' + f);
  /* PNG（ICO の中の PNG も）の画素。8 ビットで飛び越しのないものだけを読む。読めなければ、読めないと言う。 */
  function pixels(buf) {
    if (buf.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
    let p = 8, w, h, bd, ct, il, pal = null, trns = null; const idat = [];
    while (p < buf.length) { const n = buf.readUInt32BE(p), t = buf.slice(p + 4, p + 8).toString('latin1'), c = buf.slice(p + 8, p + 8 + n); p += 12 + n;
      if (t === 'IHDR') { w = c.readUInt32BE(0); h = c.readUInt32BE(4); bd = c[8]; ct = c[9]; il = c[12]; } else if (t === 'PLTE') pal = c; else if (t === 'tRNS') trns = c; else if (t === 'IDAT') idat.push(c); }
    if (bd !== 8 || il !== 0) return null;
    const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct], stride = w * ch, raw = zlib.inflateSync(Buffer.concat(idat)), out = [];
    let prev = Buffer.alloc(stride), q = 0;
    for (let y = 0; y < h; y++) {
      const f = raw[q++], line = Buffer.from(raw.slice(q, q + stride)); q += stride;
      for (let i = 0; i < stride; i++) { const a = i >= ch ? line[i - ch] : 0, b = prev[i], c = i >= ch ? prev[i - ch] : 0;
        const pr = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? ((pa, pb, pc) => (pa <= pb && pa <= pc ? a : pb <= pc ? b : c))(Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)) : 0;
        line[i] = (line[i] + pr) & 255; }
      prev = line;
      for (let x = 0; x < w; x++) { const o = x * ch;
        if (ct === 6) out.push([line[o], line[o + 1], line[o + 2], line[o + 3]]); else if (ct === 2) out.push([line[o], line[o + 1], line[o + 2], 255]);
        else if (ct === 3) { const k = line[o]; out.push([pal[3 * k], pal[3 * k + 1], pal[3 * k + 2], trns && k < trns.length ? trns[k] : 255]); }
        else if (ct === 0) out.push([line[o], line[o], line[o], 255]); else out.push([line[o], line[o], line[o], line[o + 1]]); }
    }
    return out;
  }
  const images = (f, buf) => (/\.ico$/i.test(f) ? Array.from({ length: buf.readUInt16LE(4) }, (_, k) => { const e = 6 + 16 * k; return buf.slice(buf.readUInt32LE(e + 12), buf.readUInt32LE(e + 12) + buf.readUInt32LE(e + 8)); }) : [buf]);
  const textOf = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const unhtml = (x) => x.replace(/<br>\n?/g, ' ').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sectionOf = (t, head) => { const s = String(t || ''); const i = s.indexOf('\n' + head + '\n'); if (i < 0) return ''; const j = s.indexOf('\n## ', i + head.length + 2); return s.slice(i, j < 0 ? undefined : j); };
  function verdict(x) {
    const bad = [], parts = {}, C = {};
    for (const [lang, S] of Object.entries(SEC)) {
      const s = sectionOf(x[S.file], S.head);
      if (!s) { bad.push(S.file + '：節がない'); continue; }
      parts[lang] = s;
      let at = 0;
      for (const h of S.subs) { const i = s.indexOf('\n' + h + '\n'); if (i < at) bad.push(S.file + '：' + h + ' がないか順が違う'); at = Math.max(at, i); }
      for (const w of SAY[lang]) if (!s.includes(w)) bad.push(S.file + '：' + w.slice(0, 24));
      if (/within \d+ days|\d+ 日以内|deadline|期限/i.test(s)) bad.push(S.file + '：期限');
      /* 2026-11-18：名を変えたあとに GitHub が何をするかは取り寄せていないので、節に書かない。 */
      if (/redirect|links to the old name|old name of a repository on|古い名へのリンク|新しい名へ送/i.test(s)) bad.push(S.file + '：取り寄せていない GitHub の振る舞いを書く');
      if (/@[a-z0-9-]+\.[a-z]/i.test(s)) bad.push(S.file + '：メールアドレス');
      if (/reviewed by a lawyer|a lawyer (has )?(reviewed|checked)|弁護士が(確か|確認|見)|certainly|guarantee|no risk|違法とはならない|侵害しません|おそれはありません/i.test(s)) bad.push(S.file + '：弁護士か確かさを言う');
      if (RESEARCH.test(s)) bad.push(S.file + '：研究の系列につなぐ');
      if (!String(x[S.built] || '').includes('<h2>' + S.head.slice(3) + '</h2>')) bad.push(S.built + '：生成した頁に節がない');
    }
    if (bad.length) return bad;
    for (const lang of ['ja', 'en']) {
      const s = parts[lang], R = COUNT_RE[lang];
      const items = (s.split('\n### ')[1] || '').split('\n').filter((l) => /^- /.test(l));
      const n = (R.marks.exec(s) || [])[1];
      if (Number(n) !== items.length) bad.push(lang + '：名としるしの数 ' + n + ' が、挙げた ' + items.length + ' と違う');
      for (const it of items) {
        const day = (/(\d{4}-\d{2}-\d{2})/.exec(it) || [])[1];
        const files = [...it.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((f) => DAYS[f]);
        const keys = files.length ? files : Object.keys(DAYS).filter((k) => !/\./.test(k) && it.includes(k));
        const first = keys.map((k) => DAYS[k]).filter(Boolean).sort()[0];
        if (!keys.length || first !== day) bad.push(lang + '：' + (keys.join('・') || it.slice(0, 20)) + ' の日 ' + day + ' が、履歴に初めて現れた日 ' + first + ' と違う');
      }
      C[lang] = items.length;
      const m = R.names.exec(s);
      if (!m) { bad.push(lang + '：ほかの者の名の一覧がない'); continue; }
      const names = m[2].split(R.sep);
      if (Number(m[1]) !== names.length || new Set(names).size !== names.length) bad.push(lang + '：ほかの者の名の数 ' + m[1] + ' が、挙げた ' + new Set(names).size + ' と違う');
      const text = Object.keys(x).filter((f) => SEC[lang].pages(f) && !/^site\/policies\/names(\.en)?\.html$/.test(f)).map((f) => textOf(x[f])).join('\n');
      for (const nm of names) if (!new RegExp('(?<![A-Za-z0-9])' + escRe(nm) + '(?![A-Za-z0-9])').test(text)) bad.push(lang + '：サイトに ' + nm + ' がない');
      C[lang + 'names'] = names.length;
      const im = R.images.exec(s);
      C[lang + 'images'] = im ? im[1].split('\n').filter(Boolean).flatMap((l) => [...l.split('：')[0].split(': ')[0].matchAll(/`([^`]+)`/g)].map((y) => y[1].replace(/<(年|year)>/, '<年>'))) : [];
    }
    if (C.ja !== C.en || C.janames !== C.ennames) bad.push('日本語と英語で数が違う');
    if (JSON.stringify(C.jaimages) !== JSON.stringify(C.enimages) || !(C.jaimages || []).length) bad.push('日本語と英語で画像の一覧が違う');
    const pats = (C.jaimages || []).map((p) => new RegExp('^' + escRe(p).replace('<年>', '\\d{4}') + '$'));
    for (const f of x.__images) if (!pats.some((p) => p.test(f))) bad.push('一覧にない画像を配る：' + f);
    for (const p of pats) if (!x.__images.some((f) => p.test(f))) bad.push('一覧の画像を配らない：' + p.source);
    for (const f of Object.keys(x).filter((y) => /^site\/.+\.(html|xml|json|txt)$/.test(y))) {
      const h = String(x[f] || '');
      if (/data:image\//i.test(h)) bad.push(f + '：data: の画像');
      for (const m of h.matchAll(/(?:src|href|content|srcset)="([^"]+)"/g)) {
        const u = m[1].split('#')[0].split('?')[0];
        if (!IMG.test(u)) continue;
        const rel = u.replace(/^https:\/\/nusquama\.vercel\.app\//, '').replace(/^(?:\.\.\/|\.\/)+/, '').replace(/^\//, '');
        if (/^[a-z]+:/i.test(rel) || !pats.some((p) => p.test(rel))) bad.push(f + '：運営者のものでない画像を指す：' + m[1]);
      }
    }
    /* 色：配る SVG と頁の中の SVG は国の色だけ。PNG と ICO の画素に、赤と白がない。 */
    const svgs = Object.keys(x).filter((f) => /^site\/.+\.svg$/.test(f)).map((f) => [f, x[f]]).concat(Object.keys(x).filter((f) => /^site\/.+\.html$/.test(f)).flatMap((f) => [...String(x[f] || '').matchAll(/<svg[\s\S]*?<\/svg>/g)].map((m) => [f, m[0]])));
    for (const [f, s] of svgs) for (const m of String(s || '').matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)) if (m[1] !== 'none' && !COLOURS.includes(m[1].toLowerCase())) { bad.push(f + '：国の色でない ' + m[1]); break; }
    for (const [f, buf] of Object.entries(x.__bin)) for (const img of images(f, buf)) {
      const px = pixels(img);
      if (!px) { bad.push(f + '：画素を読めない'); continue; }
      const vis = px.filter((q) => q[3] > 0);
      if (vis.some(([r, g, b]) => r - Math.max(g, b) >= 60)) bad.push(f + '：赤い画素');
      if (vis.some(([r, g, b]) => r >= 230 && g >= 230 && b >= 230)) bad.push(f + '：白い画素');
    }
    /* 登録の表示：自分の名の横に、リポジトリにもサイトにも置かない。 */
    for (const [f, t0] of Object.entries(x)) {
      if (f.startsWith('__') || typeof t0 !== 'string') continue;
      const t = NO_MARK.reduce((a, s) => a.split(s).join(''), t0);
      for (const m of t.matchAll(OWN)) if (MARK_BEFORE.test(t.slice(Math.max(0, m.index - 12), m.index)) || MARK_AFTER.test(t.slice(m.index + m[0].length, m.index + m[0].length + 30))) { bad.push(f + '：' + m[0] + ' の横に登録の表示'); break; }
    }
    /* 引いた条文：印が日本語と英語で同じで、どれも見張りが記した文。生成した頁は、その文のまま引く。 */
    let ST = null, TX = null;
    try { ST = JSON.parse(x['verification/statutes.json']); TX = JSON.parse(x['verification/statutes-texts.json']); } catch (e) { bad.push('見張りの表が読めない'); return bad; }
    for (const lang of ['ja', 'en']) { const mk = [...parts[lang].matchAll(/^<!-- 条文 (.+) -->$/gm)].map((m) => m[1]); if (JSON.stringify(mk) !== JSON.stringify(MARKS)) bad.push(lang + '：引く条文の印'); }
    const keys = MARKS.join('、').split('、');
    for (const k of keys) { const e = ST.statutes.find((y) => y.name + ' ' + y.label === k); if (!e || !TX[k] || crypto.createHash('sha256').update(TX[k], 'utf8').digest('hex') !== e.sha256) bad.push(k + ' を見張りが記していない'); }
    for (const S of Object.values(SEC)) {
      const h = String(x[S.built] || ''), i = h.indexOf('<h2>' + S.head.slice(3) + '</h2>');
      const blocks = [...h.slice(i).matchAll(/<summary>(?:条文　|Text of )(.+?)(?: \(Japanese original\))?<\/summary><blockquote lang="ja"><p>([\s\S]*?)<\/p><\/blockquote>/g)];
      if (blocks.length !== keys.length || blocks.some(([, k, b]) => unhtml(b) !== TX[unhtml(k)])) bad.push(S.built + '：生成した頁の条文が記した文と違う');
      if (!h.slice(i).includes(ST.recorded)) bad.push(S.built + '：取り寄せた日がない');
    }
    if (ST.statutes.some((e) => /赤十字/.test(e.title || e.name))) bad.push('赤十字の法律を取り寄せたのに、取り寄せていないと書く');
    /* 拠り所：王の正誤表の 52。 */
    const e52 = String(x['ERRATA.md'] || '').split('\n').find((l) => l.startsWith('| 52 |')) || '';
    if (!e52.includes('商標法第2条第1項') || !e52.includes('この定義の外にあると考える')) bad.push('王の正誤表の 52 が、節の拠る読み方を持たない');
    /* つなぎ：「権利者の方へ」と様式から。 */
    for (const [f, [head, link]] of Object.entries(LINKS)) if (!sectionOf(x[f], head).includes(link)) bad.push(f + '：' + head + ' から節へつながない');
    if (!String(x[FORM] || '').includes(FORM_SAY)) bad.push('様式から節へつながない');
    /* 年表と点検の記録。 */
    const row = String(x['README.md'] || '').split('\n').find((l) => l.startsWith(ROW)) || '';
    if (!row.includes('2026-11-18 に利用者が求め、Claude が書きました') || !row.includes('The owner asked for this on 2026-11-18, and Claude wrote it')
      || !row.includes('名としるし ' + C.ja + ' つ') || !row.includes('ほかの者の名 ' + C.janames + '、') || !row.includes('the ' + C.en + ' names and marks') || !row.includes('the ' + C.ennames + ' names of others') || RESEARCH.test(row)) bad.push('年表の行');
    const a = String(x[AUD] || ''), ai = a.indexOf(AHEAD), sec = ai < 0 ? '' : a.slice(ai, a.indexOf('\n## ', ai + 5));
    const rows = sec.split('\n').filter((l) => /^\| (?!---|箇所 \|)/.test(l)).map((l) => l.slice(2, -2).split(' | '));
    const tally = 'この表の判定は、' + JUDGE.filter((j) => rows.some((r) => r[4] === j)).map((j) => j + ' ' + rows.filter((r) => r[4] === j).length).join('、') + ' です。';
    if (!sec || rows.length < 6 || !rows.every((r) => r.length === 6 && JUDGE.includes(r[4])) || !sec.includes(tally)) bad.push('点検の記録の表か判定の数');
    if (!sec.includes('2026-11-18 に利用者が求め、Claude が書きました。') || !sec.includes('この節も、弁護士は見ていません。') || RESEARCH.test(sec)) bad.push('点検の記録の、求めた人・書いた者・弁護士の文');
    for (const r of rows.filter((y) => y[4] !== '問題なし')) if (!/2026-11-18 に Claude が決めました。[^|]*(ためです|だからです)$/.test(r[5])) bad.push('決めた者と理由のない行');
    return bad;
  }
  const now = verdict(real);
  ok('名称と権利の「名称と商標」が日本語と英語にあり、「権利者の方へ」と様式からつながり、期限・メールアドレス・弁護士・確かさ・研究の系列を書かず、名としるしの数と初めて現れた日が履歴と合い、ほかの者の名の数が合ってどれもサイトにあり、配る画像は一覧のものだけで色は国の色だけ（赤と白の画素がない）、自分の名の横に登録の表示がなく（' + tracked.length + ' のファイル）、引いた条文は見張りの文そのまま、年表と点検の記録に行がある',
    now.length === 0, now.slice(0, 6).join(' / '));
  const w = (f, a, b) => Object.assign({}, real, { [f]: String(real[f] || '').replace(a, b) });
  /* 赤い画素を一つ持つ 1 × 1 の PNG。 */
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); return Buffer.concat([l, Buffer.from(t, 'latin1'), d, Buffer.alloc(4)]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 6;
  const pngOf = (rgba) => Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.from([0].concat(rgba)))), chunk('IEND', Buffer.alloc(0))]);
  const breaks = [
    ['日本語の節を外す', w('policies/names.md', '## 名称と商標\n', '## 名称\n')],
    ['英語の小見出しを外す', w('policies/names.en.md', '### The flag and the emblem\n', '### Flag\n')],
    ['生成した頁に節がない', w('site/policies/names.html', '<h2>名称と商標</h2>', '<h2>名称</h2>')],
    ['「権利者の方へ」から節へつながない', w('policies/names.md', '[名称と権利](./names.md)の「名称と商標」', '名称と権利')],
    ['様式から節へつながない', w(FORM, FORM_SAY, '')],
    ['名としるしの数を変える', w('policies/names.md', '次の **5** つです。', '次の **6** つです。')],
    ['英語の名としるしを一つ外す', w('policies/names.en.md', '- The flag, `flag.svg`: 2026-11-10.\n', '')],
    ['初めて現れた日を動かす', w('policies/names.md', '- 国旗 `flag.svg`：2026-11-10。', '- 国旗 `flag.svg`：2026-11-09。')],
    ['ほかの者の名の数を変える', w('policies/names.en.md', 'these **18** services', 'these **19** services')],
    ['サイトにない名を足す', Object.assign({}, real, { 'policies/names.md': real['policies/names.md'].replace('、Noto Serif JP。', '、Noto Serif JP、Bluesky。').replace('次の **18** の', '次の **19** の'), 'policies/names.en.md': real['policies/names.en.md'].replace(', Noto Serif JP.', ', Noto Serif JP, Bluesky.').replace('these **18** services', 'these **19** services') })],
    ['足した文に ORCID を書く', w('policies/names.md', '叙任の規程が、本人を確かめるのに使う識別子のサービスの名', '叙任の規程が、本人を確かめるのに使う ORCID の名')],
    ['一覧にない画像を配る', Object.assign({}, real, { __images: real.__images.concat(['crest-of-someone.png']) })],
    ['一覧の画像を配らない', Object.assign({}, real, { __images: real.__images.filter((f) => f !== 'flag.svg') })],
    ['頁がほかの画像を指す', w('site/symbols.html', '</main>', '<img src="https://example.org/flag.png" alt=""></main>')],
    ['国旗に赤を足す', w('site/flag.svg', '</svg>', '<rect x="0" y="0" width="10" height="10" fill="#d00000"/></svg>')],
    ['頁の中の図に白を足す', w('site/symbols-construction.html', '</svg>', '<rect width="1" height="1" fill="#ffffff"/></svg>')],
    ['赤い画素の PNG', Object.assign({}, real, { __bin: Object.assign({}, real.__bin, { 'og.png': pngOf([230, 20, 20, 255]) }) })],
    ['白い画素の PNG', Object.assign({}, real, { __bin: Object.assign({}, real.__bin, { 'icon-192.png': pngOf([255, 255, 255, 255]) }) })],
    ['README で名の横に ®', w('README.md', '# 無何有騎士王国ヌスクァマ（Regnum Nusquamae）', '# 無何有騎士王国ヌスクァマ®（Regnum Nusquamae）')],
    ['生成した頁で名の横に「登録商標」', w('site/index.html', 'Regnum Nusquamae', 'Regnum Nusquamae（登録商標）')],
    ['英語の頁で名を登録商標と書く', w('site/policies/names.en.html', 'Nusquama sells nothing.', 'Nusquama is a registered trademark. It sells nothing.')],
    ['名の前に ™', w('README.md', '# 無何有騎士王国ヌスクァマ（Regnum Nusquamae）', '# ™ 無何有騎士王国ヌスクァマ（Regnum Nusquamae）')],
    ['引く条文の印を外す', w('policies/names.en.md', '<!-- 条文 商標法 第73条、商標法 第74条 -->', '<!-- 条文 商標法 第74条 -->')],
    ['条文を一字変える', Object.assign({}, real, { 'verification/statutes-texts.json': real['verification/statutes-texts.json'].replace('何人も、その国際機関', '何人も、国際機関') })],
    ['赤十字の法律を足して書いたまま', Object.assign({}, real, { 'verification/statutes.json': JSON.stringify(Object.assign(JSON.parse(real['verification/statutes.json']), { statutes: JSON.parse(real['verification/statutes.json']).statutes.concat([{ name: '赤十字標章法', label: '第1条', title: '赤十字の標章及び名称等の使用の制限に関する法律' }]) })) })],
    ['EUIPO の調べを変える', w('policies/names.md', 'どちらも結果は **0** 件でした。', 'どちらも問題はありませんでした。')],
    ['取り寄せていない GitHub の振る舞いを書く', w('policies/names.md', '5. 運営者は、MicroWiki の記事', 'リポジトリの古い名へのリンクは、GitHub が新しい名へ送ります。\n5. 運営者は、MicroWiki の記事')],
    ['リポジトリの名を変える段を外す', w('policies/names.en.md', 'the name of the repository, the forms', 'the forms')],
    ['期限を約束する', w('policies/names.md', '2. 運営者は、それを読みます。', '2. 運営者は、それを 7 日以内に読みます。')],
    ['弁護士を言う', w('policies/names.en.md', '2. The operator reads it.', '2. The operator reads it, and it is reviewed by a lawyer.')],
    ['王の正誤表の 52 から読み方を外す', w('ERRATA.md', 'この定義の外にあると考える。', 'この定義の外にある。')],
    ['年表から求めた人を外す', w('README.md', '見張りのすべての条を取り寄せ直す。2026-11-18 に利用者が求め、Claude が書きました |', '見張りのすべての条を取り寄せ直す |')],
    ['年表の数を変える', w('README.md', 'ほかの者の名 18、', 'ほかの者の名 17、')],
    ['点検の記録の判定の数を変える', w(AUD, 'この表の判定は、漏れ 2、表現 1、問題なし 5 です。\n\nこの節も、弁護士は見ていません。\n\n## 2026-11-19：参加のハードル', 'この表の判定は、漏れ 2、問題なし 6 です。\n\nこの節も、弁護士は見ていません。\n\n## 2026-11-19：参加のハードル')],
  ];
  const missed = breaks.filter(([, b]) => verdict(b).length === 0).map(([k]) => k);
  ok('壊して確かめる：節・小見出し・生成した頁・二つのつなぎ・名としるしの数と一覧と日・ほかの者の名の数とサイトにない名・ORCID・配る画像と指す画像・SVG と頁の図と PNG の赤と白・名の横の登録の表示（README と生成した頁）・条文の印と文・赤十字の法律・調べた記録・期限・弁護士・王の正誤表の 52・年表・点検の記録のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）',
    missed.length === 0, missed.join(' / '));
}

console.log('\n90. 参加のハードル（2026-11-19）：個人運営のための注をトップと加わる道を書く頁に置き（日本語と英語）、2026-12-15 から叙任・誤りの知らせ・交流のハードルを上げ、求めは上げず、予告と記録がそろう');
{
  /* 2026-11-19 に利用者が「参加のハードルを個人運営のため極端に上げていますと注釈した上で最大限にハードル上げていい」と決め、Claude が条件を選んだ。
   * 一、注（日本語と英語）が、トップ（README・生成したトップ・建国の宣言の英訳）と、加わる道を書くどの頁と様式にもある。トップでは創作の断りのすぐ後に置く。
   * 二、叙任の規程「参加のハードル」（日本語と英語）が六つの条件を持ち、数の語と箇条の数が合い、条文の引用は取り寄せた文にある。新しい場所の決めや属性の決めを持たない。
   * 三、自動の確認（tools/knighting.js）が、2026-12-15 から 18 歳以上の印・規程の語の答え・前の願い出からの日数を確かめ、決められる最も早い日を書く。その前の日は見ない。
   * 四、名簿の行は、2026-12-15 からの叙任の日の年ごとに一行まで（一年に 1 人まで）。
   * 五、誤りの知らせ（tools/reporter.js）は、2026-12-15 から 365 日と「確かめた先」を見て、ラベルと決まった文を付け、閉じない。試しの出来事で main を通す（外へは出さない）。
   * 六、交流の規程は 2026-12-15 から新しい申し出を受けず、交流の相手はいない（README の「ほかの場所」は MicroWiki だけ）。
   * 七、求めの様式・権利者の知らせの様式・安全の問題の知らせは、ハードルを上げない（ORCID も 2026-12-15 の条件も持たない）。
   * 八、利用規約（日本語と英語）の予告は四つで、効力の日は、2026-11-30 までに公開されれば前に満 14 日を置ける。道具の日付も同じ日。
   * 九、国の仕組みの表は三つの道を持ち、声明・個人情報の取り扱いが同じ条件を書き、年表と点検の記録の節（表の形・判定の数・引用・採らなかった案）がそろう。
   * 十、足した文は研究の系列へつながず、料金を書かない。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const K = require('../tools/knighting.js'), R = require('../tools/reporter.js');
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-19：参加のハードル\n';
  const EFFECTIVE = '2026-12-15', LATEST_PUBLISH = '2026-11-30';
  const NJ = 'ヌスクァマは個人で運営しているため、参加のハードルを極端に高くしています。';
  const NE = 'Nusquama is run by one individual, its barriers to participation are set extremely high.';
  const NOTE_JA = ['README.md', 'ERRATA.md', 'policies/knighting.md', 'policies/exchange.md', 'policies/terms.md', 'INSTITUTIONS.md', 'KNIGHTS.md', 'STORY.md', 'PLAY.md', 'PRESS.md', 'LEXICON.md', '.github/ISSUE_TEMPLATE/error.yml', 'tools/knighting-form.yml'];
  const NOTE_EN = ['README.md', 'ERRATA.en.md', 'founding.en.md', 'policies/knighting.en.md', 'policies/exchange.en.md', 'policies/terms.en.md', 'INSTITUTIONS.en.md', 'KNIGHTS.en.md', 'STORY.en.md', 'PLAY.en.md', 'PRESS.en.md', 'LEXICON.en.md', 'MISSION.en.md', '.github/ISSUE_TEMPLATE/error.yml', 'tools/knighting-form.yml'];
  const MJ = 'ヌスクァマは、現在、個人で運営しているため、参加のハードルを極端に高くしています。';
  const BUILT = { 'site/index.html': NJ, 'site/founding.en.html': NE, 'site/policies/knighting.html': NJ, 'site/policies/knighting.en.html': NE, 'site/policies/exchange.html': NJ, 'site/policies/exchange.en.html': NE,
    'site/institutions.html': NJ, 'site/institutions.en.html': NE, 'site/knights.html': NJ, 'site/knights.en.html': NE, 'site/story.html': NJ, 'site/play.html': NJ, 'site/press.html': NJ, 'site/lexicon.html': NJ, 'site/mission.html': MJ, 'site/mission.en.html': NE };
  const KJ = ['18 歳未満の人は、願い出ることができません。年齢は、様式の誓いへの印による本人の申告で受けます。',
    '同じ GitHub のアカウントからの願い出は、そのアカウントが前に叙任の願い出の issue を開いた日から 365 日のあいだ受けません。',
    '叙任は、一年（1 月 1 日から 12 月 31 日まで、日本時間）に 1 人までとします。名簿の叙任の日で数えます。',
    '叙任を決めるのは、願い出の issue を開いた日（日本時間）から 90 日を過ぎてからです。',
    '様式の「称号を使わない場所」の欄に、この国の称号を書かない場所を、規程の語で三つ以上書きます。',
    '「受付に戻すときの場所の確かめ」の 30 日を、365 日に替えます。'];
  const KE = ['A person under 18 may not apply.', 'is not received for 365 days from the day that account last opened an application issue for knighting.',
    'At most 1 person is knighted in a year (1 January to 31 December, Japan time)', 'Knighting is decided only after 90 days have passed from the day (Japan time) the application issue was opened.',
    'names at least three places where the title of this kingdom is not written', 'become 365 days.'];
  const KSAY_JA = ['受付は止めたままです。この節は、受付に戻ったあとの条件を定めるもので、受付に戻すことを決めるものではありません。', '一覧には題や本文も含まれますが、使うのは issue の番号（いまの issue を除くため）と開いた時刻だけで、ほかは捨てます。使ったものも残さず、コメントには前の issue の番号も書きません。',
    'この節の日数は、日本時間の日で数え、初めの日（願い出や前の願い出の issue を開いた日、ORCID の項目を足した日）を数えません。', '決められるのは早くて 2027-03-16 です。同じ日に開いた願い出の次の願い出を受けるのは、2027-12-16 からです。',
    '受付の停止のあいだ（2026-11-12 から受付に戻るまで）に開かれた願い出は数えません。', '利用規約への同意を、単に権利を得る法律行為（同条第1項ただし書）には当たらないものと読みます。',
    'どの条件も、国籍・性別・信条などで人を分けません。場所の決めは、「願い出ることができる人」「外国の称号を縛る国」「法令に適合しない国と地域」のままで、足していません。',
    '2026-11-19 に利用者がハードルを最大限に上げると決め、Claude が条件を選びました。'];
  const KSAY_EN = ['Applications stay paused. This section sets the conditions after applications reopen; it does not decide to reopen.', 'only the issue number (to leave out the present issue) and the time of opening are used; the rest is discarded. Nothing used is kept, and the comment does not give the number of the earlier issue either.',
    'the first day (the day an application or the previous application was opened, or the day an ORCID entry was added) is not counted.', 'the earliest day of decision is 2027-03-16. The next application from the same account is received from 2027-12-16.',
    'Applications opened during the pause (from 2026-11-12 until applications reopen) do not count.', 'reads agreeing to the Terms of Use as not an act by which the person merely acquires a right (proviso to Article 5(1)).',
    'None of the conditions divides people by nationality, sex, belief or the like.', 'The owner decided on 2026-11-19 to raise the barriers as far as they go, and Claude chose the conditions'];
  const XJ = ['2026-12-15 から、新しい交流の申し出を受けません。受けるのに戻る日は決めていません。', '2026-11-19 の時点で、交流している相手はありません。'];
  const XE = ['From 2026-12-15, no new offer of exchange is received. No date has been set for receiving offers again.', 'As of 2026-11-19, Nusquama has no exchange with anyone.'];
  const PJ = ['2026-12-15 から、その日以後に開かれた知らせでは、この 30 日を 365 日とします。読む項目は変わりません。', '様式の「確かめた先」の欄に空白を除いて 6 文字以上が書かれていなければ受け付けず、ラベル「source not given」と決まった文のコメントを付けます。issue は閉じません。',
    '一覧には題や本文も含まれますが、使うのは issue の番号と開いた時刻だけで、ほかは捨てます。使ったものも、どこにも残しません。',
    '2026-12-15 から、18 歳未満の人も、叙任を願い出ることができません（[叙任の規程](./knighting.md)「参加のハードル」）。', '2026-12-15 から、18 歳未満の人が 18 歳以上の印を付けて願い出たと分かったときも、求めがなくても、名簿から名を外し、その issue を削除します。'];
  const PE = ['From 2026-12-15, for a report opened on or after that day, the 30 days become 365 days. The items read do not change.', 'it gets the label "source not given" and a fixed comment, and the issue is not closed.',
    'The list also contains titles and bodies, but only the issue number and the time of opening are used; the rest is discarded. Nothing used is kept anywhere.',
    'From 2026-12-15, a person under 18 may not apply for knighthood either', 'From 2026-12-15, when a person under 18 turns out to have applied with the box for being 18 or over ticked, the name is likewise taken off the roll and the issue is deleted, without being asked.'];
  const ROW = '| 2026-11-19（日本時間） | 個人で運営しているため、参加のハードルを極端に高くしていると、トップの頁と、参加を書く頁に書き、';
  const KINDS90 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const REJECTED = ['GitHub のアカウントが作られてから', '誤りの知らせを、決まった期間まったく受けない案', '毎年一日だけの受付の日を置く案', '誤りの知らせにも 18 歳以上の印を求める案', '30 日に一件までの条件を置く案', '長く書かせる案', '言語で受けるかどうかを分ける案', '身分証・住所・電子メールで確かめる案', '料金を取る案'];
  const SITE_R = ['cpsbvbng26-dotcom', 'github', 'io'].join('.');
  const RESEARCH = new RegExp(['orcid\\.org', SITE_R.replace(/\./g, '\\.'), 'researchmap', '\\bdoi\\.org\\b', 'cpsbvbng26-dotcom/cpsbvbng26-dotcom'].join('|'), 'i');
  const TEXTS = JSON.parse(read('verification/statutes-texts.json'));
  const files = [...new Set(NOTE_JA.concat(NOTE_EN, Object.keys(BUILT), ['policies/legality.md', 'policies/legality.en.md', 'MISSION.md', 'policies/privacy.md', 'policies/privacy.en.md', 'KNIGHTS.md', '.github/ISSUE_TEMPLATE/request.yml', '.github/ISSUE_TEMPLATE/rights.yml', 'SECURITY.md',
    '.github/workflows/labels.yml', 'tools/knighting.js', 'tools/reporter.js', AUD]))];
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const sec = (t, h) => { const s = String(t || ''); const i = s.indexOf('\n## ' + h + '\n'); if (i < 0) return ''; const j = s.indexOf('\n## ', i + 4); return s.slice(i, j < 0 ? undefined : j); };
  const plain = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const items = (s) => s.split('\n').filter((l) => /^\d+\. /.test(l));
  const KJN = ' 一二三四五六七八九十', KEN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  /* 名簿の行（番が数字の行）の叙任の日。 */
  const rollYears = (t) => String(t || '').split('\n').filter((l) => /^\| \d+ \|/.test(l)).map((l) => l.split('|').map((c) => c.trim())[3]).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= EFFECTIVE).map((d) => d.slice(0, 4));
  function verdict(x, KK = K) {
    const bad = [];
    /* 一、注。 */
    for (const f of NOTE_JA) if (!String(x[f] || '').includes(NJ)) bad.push(f + '：注がない');
    for (const f of NOTE_EN) if (!String(x[f] || '').includes(NE)) bad.push(f + '：英語の注がない');
    if (!String(x['MISSION.md'] || '').includes(MJ)) bad.push('声明の注');
    for (const [f, n] of Object.entries(BUILT)) if (!plain(x[f]).includes(n)) bad.push(f + '：生成した頁に注がない');
    const rd = String(x['README.md'] || ''), q = rd.indexOf('\n> English: This is a work of fiction'), e = rd.indexOf('\n![ヌスクァマの国章（創作）]');
    const between = q < 0 || e < 0 ? '' : rd.slice(rd.indexOf('\n', q + 1), e);
    if (!between.includes('\n' + NJ + '\n') || !between.includes('\nEnglish: Because ' + NE)) bad.push('README の注が、創作の断りのすぐ後にない');
    /* 生成したトップでは、創作の断りと版図の一文の後、国是の前に置く。 */
    const idx = String(x['site/index.html'] || ''), bq = idx.indexOf('</blockquote>'), mo = idx.indexOf('<p class="motto">');
    const top = bq < 0 || mo < bq ? '' : idx.slice(bq, mo);
    if (!top.includes('\n<p>' + NJ) || !top.includes('\n<p lang="en">English: Because ' + NE)) bad.push('トップの頁の注の場所と言語');
    const fe = String(x['founding.en.md'] || '');
    if (fe.indexOf(NE) < 0 || fe.indexOf(NE) > fe.indexOf('\n## ')) bad.push('建国の宣言の英訳の注が、頭にない');
    /* 二、叙任の規程。 */
    const kj = sec(x['policies/knighting.md'], '参加のハードル'), ke = sec(x['policies/knighting.en.md'], 'Barriers to participation');
    const ij = items(kj), ie = items(ke);
    const nj = KJN.indexOf((/次の(.)つの条件も加わります。/.exec(kj) || [])[1] || '?'), ne = KEN.indexOf(((/the (\w+) conditions below also apply/.exec(ke) || [])[1] || '?'));
    if (ij.length !== 6 || ie.length !== 6 || nj !== ij.length || ne !== ie.length) bad.push('叙任の規程の条件の数（' + nj + '・' + ij.length + '・' + ne + '・' + ie.length + '）');
    KJ.forEach((s, k) => { if (!(ij[k] || '').includes(s)) bad.push('叙任の規程の条件 ' + (k + 1)); });
    KE.forEach((s, k) => { if (!(ie[k] || '').includes(s)) bad.push('英語の叙任の規程の条件 ' + (k + 1)); });
    for (const s of KSAY_JA) if (!kj.includes(s)) bad.push('叙任の規程：' + s.slice(0, 20));
    for (const s of KSAY_EN) if (!ke.includes(s)) bad.push('英語の叙任の規程：' + s.slice(0, 30));
    if (!kj.includes('2026-12-15 から') || !ke.includes('From 2026-12-15')) bad.push('叙任の規程の効力の日');
    for (const m of kj.matchAll(/「([^「」]{6,})」/g)) if (/[。]$/.test(m[1]) && !Object.values(TEXTS).some((t) => t.replace(/\s+/g, '').includes(m[1].replace(/\s+/g, '')))) bad.push('叙任の規程の条文の引用：' + m[1].slice(0, 12));
    if (!kj.includes('「年齢十八歳をもって、成年とする。」') || !kj.includes('「前項の規定に反する法律行為は、取り消すことができる。」')) bad.push('叙任の規程の条文の引用がない');
    /* 新しい属性や場所の決めを持たない：属性を挙げる文は、分けないと書く一文と、元の決めの名を挙げる一文だけ。 */
    const attr = kj.split('\n').filter((l) => /国籍|性別|信条|宗教|住む|住んで|民族/.test(l));
    if (attr.length !== 1 || !attr[0].startsWith('どの条件も、国籍・性別・信条などで人を分けません。')) bad.push('叙任の規程に、属性か場所の決めがある');
    if (!sec(x['policies/knighting.md'], '基本法第六条との関係').includes('2026-12-15 からは、「参加のハードル」の条件も、足した条件に加わります。')) bad.push('基本法第六条との関係');
    if (!sec(x['policies/knighting.md'], '願い出ることができる人').includes('2026-12-15 から、18 歳未満の人は願い出ることができません（「参加のハードル」）。')) bad.push('願い出ることができる人');
    if (!sec(x['policies/knighting.md'], '断ること').includes('- 2026-12-15 から、「参加のハードル」の条件に当たらないもの。')) bad.push('断ること');
    /* 三、自動の確認。 */
    try {
      if (KK.HURDLE_FROM !== EFFECTIVE || KK.INTERVAL_DAYS !== 365 || KK.WAIT_DAYS !== 90 || KK.PLACES_MIN !== 3 || KK.AGE !== '18 歳以上です') bad.push('自動の確認の値');
      if (!KK.DATED.some((d) => d.from === EFFECTIVE && d.text === KK.AGE)) bad.push('18 歳以上の印を日付で見ない');
      const yml = String(x['tools/knighting-form.yml'] || '');
      if (!yml.includes('        - label: ' + KK.AGE + '（2026-12-15 から、この印が要ります）。\n          required: false\n') || !yml.includes('      label: ' + KK.PLACES_FIELD + '\n') || !/id: places\n[\s\S]*?required: false\n/.test(yml)) bad.push('様式の定義');
      const oaths = KK.requiredOaths(yml);
      const dated = KK.DATED.map((d) => '- [X] ' + d.text);
      /* 2026-12-15 から、訂正は前の版が残る場で 180 日以上前に公開したものに限る（検査 96）。試しの一件も、その形のリンクと日を持つ。 */
      const body = (ticks, places) => '### 訂正への公開のリンク\n\nhttps://github.com/someone/notes/commit/0123abc\n\n### 訂正を公開した日\n\n2026-01-10\n\n### 何を誤り、どう正したか\n\nブログの記事で年を誤り、追記で正しました。\n\n### ' + KK.PLACES_FIELD + '\n\n' + places + '\n\n### 誓い\n\n' + ticks.join('\n') + '\n';
      const full = oaths.map((o) => '- [X] ' + o).concat(dated);
      const r = (ticks, places, at) => KK.check(KK.parse(body(ticks, places)), at, oaths);
      const at = '2026-12-15T00:00:00+09:00', before = '2026-12-14T23:59:00+09:00';
      const okAll = r(full, '履歴書・名刺・広告', at), noAge = r(full.filter((l) => !l.includes(KK.AGE)), '履歴書・名刺・広告', at), two = r(full, '履歴書と名刺', at), en3 = r(full, 'a CV, a business card and advertising', at);
      if (!okAll.ok || noAge.ok || two.ok || !en3.ok) bad.push('2026-12-15 からの印と答えの確かめ');
      if (!r(full.filter((l) => !l.includes(KK.AGE)), '', before).ok || r(full, '', before).earliest !== null) bad.push('2026-12-15 より前の願い出にも新しい条件を当てる');
      if (okAll.earliest !== '2027-03-16' || KK.earliestDecision('2026-12-14T15:00:00Z') !== '2027-03-16' || KK.earliestDecision('2026-12-15T14:59:00Z') !== '2027-03-16'
        || !KK.comment(okAll).includes('叙任を決められるのは、早くて 2027-03-16（日本時間）です。願い出の issue を開いた日を数えずに 90 日が過ぎるまで')) bad.push('決められる最も早い日');
      /* 前の願い出からの日数：日本時間の日で数え、初めの日を数えない。受付の停止のあいだに開かれたものは、題でなく開いた時刻で除く。 */
      const RE = { at: '2026-12-15T00:00:00+09:00', record: 'x' };
      const prev = (d, title) => [{ number: 1, created_at: d, title: title || '叙任：someone' }];
      const res = (p, open, num = 2) => KK.addInterval(r(full, '履歴書・名刺・広告', open), p, open, num, RE);
      const gap = (p, open, num) => res(p, open, num).ok;
      if (gap(prev('2026-12-15T03:00:00Z'), '2027-12-15T14:00:00Z') || !gap(prev('2026-12-15T03:00:00Z'), '2027-12-15T15:00:00Z')
        || gap(prev('2026-12-15T03:00:00Z', KK.PAUSE_TITLE), '2027-06-01T00:00:00Z') || !gap(prev('2026-12-14T14:00:00Z'), '2027-06-01T00:00:00Z')
        || gap(null, '2027-06-01T00:00:00Z') || !gap(prev('2027-01-01T00:00:00Z'), '2027-06-01T00:00:00Z', 1) || !gap([{ number: 3, created_at: '2027-07-01T00:00:00Z' }], '2027-06-01T00:00:00Z')) bad.push('前の願い出からの日数');
      const failed = res(prev('2027-01-01T00:00:00Z'), '2027-06-01T00:00:00Z'), fc = KK.comment(failed);
      if (/#\d/.test(JSON.stringify(failed.rows)) || /#\d/.test(fc) || /編集してください/.test(fc) || !fc.includes('この issue を直しても変わりません。日がたってから、新しい issue で願い出ることができます')) bad.push('前の願い出の番号を書くか、直せない行に編集を求める');
      const both = KK.comment({ ok: false, rows: [['何を誤り、どう正したかが書かれている', false, ''], [KK.INTERVAL_LABEL, false, '']], earliest: null });
      if (!both.includes('編集してください') || !both.includes('この issue を直しても変わりません')) bad.push('ほかの行も通らないのに編集を求めない');
      const ksrc = String(x['tools/knighting.js'] || '');
      if (!ksrc.includes('out.push({ number: i.number, created_at: i.created_at });') || /p\.title|i\.title|PAUSE_TITLE\)/.test(ksrc.slice(ksrc.indexOf('function intervalProblem'), ksrc.indexOf('function earliestDecision')))) bad.push('前の願い出から番号と開いた時刻のほかを使う');
      const src = String(x['tools/knighting.js'] || ''), ip = src.indexOf('if (paused(opened, reopen)) {'), ia = src.indexOf('addInterval(result, await previousApplications(');
      if (!(ip > 0 && ia > ip && src.indexOf('const result = check(form, opened);') < ia)) bad.push('停止のあいだに前の願い出を読む');
    } catch (err) { bad.push('自動の確認が動かない：' + err.message); }
    /* 四、名簿：2026-12-15 からの叙任は、一年に一行まで。 */
    const ys = rollYears(x['KNIGHTS.md']);
    if (ys.some((y, k) => ys.indexOf(y) !== k)) bad.push('名簿に、同じ年の叙任が二行以上ある');
    if (!String(x['KNIGHTS.md']).includes('2026-12-15 から、叙任は一年（1 月 1 日から 12 月 31 日まで、日本時間）に 1 人までです。')) bad.push('名簿の記し方');
    /* 適法性の説明と王の正誤表（2026-11-19 の点検で足した）。 */
    const lgj = String(x['policies/legality.md'] || ''), lge = String(x['policies/legality.en.md'] || '');
    if (!lgj.includes('\n- 2026-12-15 から、18 歳未満の人の願い出も受けない（[叙任の規程](./knighting.md)「参加のハードル」）。\n') || !lgj.includes('| 2026-12-15 から、年齢を偽り、18 歳未満で願い出る | 民法第5条 |')
      || !lgj.includes('2026-12-15 から、16 歳と 17 歳の人の願い出も受けません（[叙任の規程](./knighting.md)「参加のハードル」）。')) bad.push('適法性の説明の 18 歳');
    if (!lge.includes('- From 2026-12-15, it accepts no applications from people under 18 either') || !lge.includes('| From 2026-12-15, applying under the age of 18 by giving a false age |') || !lge.includes('From 2026-12-15, applications from people aged 16 and 17 are not received either')) bad.push('英語の適法性の説明の 18 歳');
    if (!sec(x['ERRATA.md'], '誤りの知らせ').includes('ただし、2026-12-01 から、知らせを受けるのは、日本にいると ORCID の公開の記録で確かめられる人からだけです。') || !sec(x['ERRATA.en.md'], 'Reporting a mistake').includes('From 2026-12-01, however, reports are received only from people who can be checked')) bad.push('王の正誤表の誤りの知らせの限り');
    if (!String(x['.github/ISSUE_TEMPLATE/error.yml']).includes('「辞書」や「条文」だけでは足りません') || R.sourceGiven('\u{20BB7}\u{20BB7}\u{20BB7}')) bad.push('確かめた先の数え方と様式の例');
    /* 七、求めは上げない。 */
    for (const f of ['.github/ISSUE_TEMPLATE/request.yml', '.github/ISSUE_TEMPLATE/rights.yml', 'SECURITY.md']) if (/ORCID|2026-12-15|参加のハードル/.test(String(x[f] || ''))) bad.push(f + '：ハードルを上げる');
    if (!String(x['.github/ISSUE_TEMPLATE/request.yml']).includes('求めは、住んでいる国や国籍を問わず、どの国の人からも同じ手順で受け、同じ速さで答えます。')) bad.push('求めの様式の、どの国からも受ける文');
    /* 紹介の頁（日本語と英語）の、受付と交流の文。 */
    const pr = String(x['PRESS.md'] || ''), pe2 = String(x['PRESS.en.md'] || '');
    if (!pr.includes('2026-12-15 からは、受付に戻ったあとも、願い出ることができるのは 18 歳以上の人に限り、叙任は一年に 1 人までです。' + NJ) || !pr.includes('金銭のやりとりをしません。' + NJ + '2026-12-15 から、新しい交流の申し出は受けません。')
      || !pe2.includes('only people aged 18 or over may apply, and at most 1 person is knighted a year. Because ' + NE) || !pe2.includes('handles no money. Because ' + NE + ' From 2026-12-15, no new offer of exchange is received.')) bad.push('紹介の頁の受付と交流の文');
    /* 六、交流。 */
    const xj = sec(x['policies/exchange.md'], '参加のハードル'), xe = sec(x['policies/exchange.en.md'], 'Barriers to participation');
    for (const s of XJ) if (!xj.includes(s)) bad.push('交流の規程：' + s.slice(0, 20));
    for (const s of XE) if (!xe.includes(s)) bad.push('英語の交流の規程：' + s.slice(0, 30));
    const elsewhere = sec(rd, 'ほかの場所').split('\n').filter((l) => /^- /.test(l));
    if (elsewhere.length !== 1 || !elsewhere[0].startsWith('- MicroWiki（日本語版）') || /交流を始め/.test(rd)) bad.push('交流の相手がいる');
    /* 五、誤りの知らせ（決めの関数と様式とラベル）。 */
    if (R.LONG_FROM !== EFFECTIVE || R.SOURCE_FROM !== EFFECTIVE || R.LONG_DAYS !== 365 || R.SOURCE_MIN !== 6 || R.SOURCE_LABEL !== 'source not given' || R.daysFor('2026-12-14') !== 30 || R.daysFor(EFFECTIVE) !== 365) bad.push('誤りの知らせの日と日数');
    if (R.sourceGiven('_No response_') || R.sourceGiven('辞 書') || !R.sourceGiven('広辞苑 第七版')) bad.push('確かめた先の決め');
    if (!String(x['.github/workflows/labels.yml']).includes('gh label create "source not given"')) bad.push('ラベル');
    const ey = String(x['.github/ISSUE_TEMPLATE/error.yml']);
    if (!ey.includes('2026-12-15 から、その日以後に開かれた知らせは、日本を指す ORCID の項目が issue を開く 365 日以上前からなければ、日本にいると確かめたとしません。') || !ey.includes('      description: 何で確かめたかを、書名・資料の名・条文の名などで、どれか分かるように書きます。2026-12-15 から必須です（空白を除いて 6 文字以上。')) bad.push('誤りの知らせの様式');
    if (!R.NOTE_SOURCE.includes(NE) || !R.NOTE_SOURCE.includes(NJ) || /閉じます|lock/i.test(R.NOTE_SOURCE.replace('issue は閉じず', '').replace('The issue is not closed', ''))) bad.push('確かめた先の決まった文');
    /* 八、利用規約の予告。 */
    const tj = sec(x['policies/terms.md'], '変更と終了'), te = sec(x['policies/terms.en.md'], 'Changes and ending');
    /* 数えるのは、「次の四つの予告は、そのためのものです。」の行のすぐ後に続く予告の行（2026-11-24 に、その後ろに別の前置きと五つの予告が足された。検査 96）。 */
    const block = (t, lead, head) => { const ls = t.split('\n'); const k = ls.findIndex((l) => l.includes(lead)); if (k < 0) return []; const out = []; for (let n = k + 1; n < ls.length && ls[n].startsWith(head); n++) out.push(ls[n]); return out; };
    const lj = block(tj, 'つの予告は、そのためのものです。', '予告：' + EFFECTIVE + ' から'), le = block(te, 'notices below are for that purpose.', 'Notice: from ' + EFFECTIVE);
    const cj = KJN.indexOf((/次の(.)つの予告は、そのためのものです。/.exec(tj) || [])[1] || '?'), ce = KEN.indexOf(((/The (\w+) notices below are for that purpose\./.exec(te) || [])[1] || '?'));
    if (lj.length !== 4 || le.length !== 4 || cj !== lj.length || ce !== le.length) bad.push('利用規約の予告の数');
    if (!tj.includes(NJ + '次の') || !te.includes('Because ' + NE + ' The')) bad.push('利用規約の予告の前の注');
    if (!lj.some((l) => l.includes('18 歳以上の人に限ります')) || !lj.some((l) => l.includes('「確かめた先」')) || !lj.some((l) => l.includes('新しい交流の申し出を受けません'))) bad.push('利用規約の予告の中身');
    const days = (Date.parse(EFFECTIVE) - Date.parse(LATEST_PUBLISH)) / 86400000 - 1;
    if (days < 14) bad.push('効力の日の前の日数（' + days + '）');
    /* 九、国の仕組み・声明・個人情報の取り扱い・年表・記録。 */
    const inj = sec(x['INSTITUTIONS.md'], '参加のハードル'), ine = sec(x['INSTITUTIONS.en.md'], 'Barriers to participation');
    const trows = (s) => s.split('\n').filter((l) => /^\| (?!道 \||Way \||---)/.test(l));
    if (trows(inj).length !== 3 || trows(ine).length !== 3 || !/^\| 叙任の願い出 \|/.test(trows(inj)[0] || '') || !/^\| 交流の申し出 \|/.test(trows(inj)[2] || '')) bad.push('国の仕組みの表');
    if (!inj.includes('これらのハードルは上げず、どの国の人からも受けます') || !ine.includes('Their barriers are not raised, and they are received from people in every country')) bad.push('国の仕組みの、求めを上げない文');
    const mj = String(x['MISSION.md']);
    if (!mj.includes('5. 2026-12-15 から、18 歳未満の人も、叙任を願い出ることができません（[叙任の規程](policies/knighting.md)「参加のハードル」）。')) bad.push('声明の第 10 条');
    for (const s of PJ) if (!String(x['policies/privacy.md']).includes(s)) bad.push('個人情報の取り扱い：' + s.slice(0, 20));
    for (const s of PE) if (!String(x['policies/privacy.en.md']).includes(s)) bad.push('英語の個人情報の取り扱い：' + s.slice(0, 30));
    const row = rd.split('\n').find((l) => l.startsWith(ROW)) || '';
    if (!row.includes('2026-11-19 に利用者が決め、Claude が書きました |') || !row.endsWith('The owner decided this on 2026-11-19, and Claude wrote it |')) bad.push('年表の行');
    const a = String(x[AUD] || ''), i = a.indexOf(HEAD), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const s = i < 0 ? '' : a.slice(i, j);
    if (!s || a.indexOf('\n## 調べた法令\n') < i) bad.push('記録の節');
    const rows = s.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 |') && !l.startsWith('| --- |')).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (rows.length < 8 || !rows.every((y) => y.length === 6 && KINDS90.includes(y[4]))) bad.push('記録の表の形');
    const counted = KINDS90.filter((k) => rows.some((y) => y[4] === k)).map((k) => k + ' ' + rows.filter((y) => y[4] === k).length + ' 件');
    const m = /判定は、([^。]+)で、合わせて (\d+) 件です。/.exec(s);
    if (!m || m[1].split('、').slice().sort().join() !== counted.slice().sort().join() || Number(m[2]) !== rows.length) bad.push('記録の判定の数');
    if (!rows.every((y) => /2026-11-19 に ?(?:利用者が決め、)?Claude が(?:書き|決め)ました。[^|]*ためです$/.test(y[5]))) bad.push('記録の決めた者と理由');
    for (const y of rows) for (const q2 of [...y[2].matchAll(/「([^「」]+)」/g)].map((z) => z[1])) if (!Object.values(TEXTS).some((t) => t.replace(/\s+/g, '').includes(q2.replace(/\s+/g, '')))) bad.push('記録の引用：' + q2.slice(0, 12));
    const paths = KJN.indexOf((/加わる道は、叙任の願い出・誤りの知らせ・交流の申し出の(.)つです。/.exec(s) || [])[1] || '?');
    if (paths !== trows(inj).length) bad.push('記録の道の数');
    const rej = (s.split('\n### 採らなかった案\n')[1] || '').split('\n').filter((l) => l.startsWith('- '));
    if (rej.length !== REJECTED.length || !REJECTED.every((k, n) => rej[n].includes(k) && /ためです。/.test(rej[n]))) bad.push('採らなかった案');
    if (!s.includes('\n### 効力の日\n') || !s.includes('立場を狭める条件は、2026-12-15（日本時間）から効きます。') || !s.includes('公開の日を ' + LATEST_PUBLISH + ' までと見込むと、')) bad.push('記録の効力の日');
    if (!s.includes('この節も、弁護士の確認は受けていません。')) bad.push('記録の弁護士の文');
    /* 十、研究の系列へつながず、料金を書かない。 */
    const added = [kj, ke, xj, xe, inj, ine, between, s].join('\n');
    if (RESEARCH.test(added)) bad.push('足した文が研究の系列につなぐ');
    if (/円|料金|掲載料|\bfees?\b|\bcharges?\b/i.test(added.replace('どの道にも、費用はかかりません', '').replace('- 料金を取る案。', '').replace('利用規約が料金を取らないと定めている', '').replace('None of the ways costs anything ([Terms of Use](policies/terms.en.md), "Fees")', ''))) bad.push('足した文が料金を書く');
    return bad;
  }
  const now = verdict(real);
  ok('参加のハードルの注が、トップ（README・生成したトップ・英訳）と加わる道を書く頁と様式にあり（日本語と英語）、叙任の規程の六つの条件・自動の確認・名簿の一年に一行・誤りの知らせの 365 日と確かめた先・交流の申し出の停止が 2026-12-15 から効き、求めは上げず、利用規約の四つの予告・国の仕組みの表・声明・個人情報の取り扱い・年表・点検の記録がそろい、研究の系列へつながない',
    now.length === 0, now.slice(0, 8).join(' / '));
  /* 誤りの知らせの main を、試しの出来事で通す。外へは出さず、要求の先と中身を記す。 */
  const runReporter = async (created, source, orcidDays, had = [], orcidDown = false) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nusquama-90-'));
    const ev = path.join(tmp, 'event.json');
    const body = '### 分類\n\n誤字\n\n### どこにあるか\n\nKNIGHTS.md\n\n### 書いてあること\n\n叙任された騎士を、叙任の順に並べます。\n\n### 何が誤りで、何が正しいか\n\n例\n\n### ORCID iD\n\n0000-0002-1825-0097\n\n### 確かめた先\n\n' + source + '\n';
    fs.writeFileSync(ev, JSON.stringify({ sender: { login: 'reader-one' }, repository: { owner: { login: 'cpsbvbng26-dotcom' } }, issue: { number: 7, title: '誤り：名簿', body, labels: [{ name: '誤り' }].concat(had.map((name) => ({ name }))), created_at: created, user: { login: 'reader-one' } } }));
    const added = Date.parse(created) - orcidDays * 86400000;
    const calls = [];
    const KEYS = ['GITHUB_EVENT_PATH', 'GITHUB_TOKEN', 'GITHUB_REPOSITORY'], saved = { fetch: global.fetch, env: KEYS.map((k) => process.env[k]), log: console.log };
    global.fetch = async (url, o = {}) => {
      calls.push([o.method || 'GET', String(url), o.body || null]);
      const j = (v) => ({ ok: true, status: 200, json: async () => v });
      if (orcidDown && /orcid\.org/.test(url)) return { ok: false, status: 503, json: async () => ({}) };
      if (/researcher-urls$/.test(url)) return j({ 'researcher-url': [{ url: { value: 'https://github.com/reader-one' } }] });
      if (/\/address$/.test(url)) return j({ address: [{ country: { value: 'JP' }, 'created-date': { value: added } }] });
      if (/\/(employments|educations)$/.test(url)) return j({ 'affiliation-group': [] });
      return j([]);
    };
    process.env.GITHUB_EVENT_PATH = ev; process.env.GITHUB_TOKEN = 'x'; process.env.GITHUB_REPOSITORY = 'example/nusquama';
    console.log = () => {};
    try { await R.main(); } finally { global.fetch = saved.fetch; KEYS.forEach((k, n) => { if (saved.env[n] === undefined) delete process.env[k]; else process.env[k] = saved.env[n]; }); console.log = saved.log; fs.rmSync(tmp, { recursive: true, force: true }); }
    const labels = calls.filter(([m, u]) => m === 'POST' && /\/labels$/.test(u)).flatMap(([, , b]) => JSON.parse(b).labels);
    const comments = calls.filter(([m, u]) => m === 'POST' && /\/comments$/.test(u)).map(([, , b]) => JSON.parse(b).body);
    const dropped = calls.filter(([m, u]) => m === 'DELETE' && /\/labels\//.test(u)).map(([, u]) => decodeURIComponent(u.split('/labels/')[1]));
    return { labels, comments, dropped, closed: calls.some(([m, , b]) => m === 'PATCH' && /closed|lock/.test(String(b))) || calls.some(([m]) => m === 'PUT') };
  };
  /* main は非同期なので、同期の検査がすべて済んだ後に、終わりの集計の前で動かす（PENDING）。 */
  PENDING.push(['誤りの知らせの main を試しの出来事で通す（外へは出さない）：2026-12-15 からは 365 日に満たない記録を通さず、確かめた先のない知らせにラベル「source not given」と決まった文を付け、2026-12-10 の知らせには当てず、直して通った issue から通らなかったときのラベルを外し、ORCID を読めなくても確かめた先の決めを当て、どの issue も閉じない', async () => {
    const a = await runReporter('2026-12-15T03:00:00Z', '広辞苑 第七版', 100);
    const b = await runReporter('2026-12-15T03:00:00Z', '_No response_', 400);
    const c = await runReporter('2026-12-10T03:00:00Z', '_No response_', 100);
    const d = await runReporter('2026-12-15T03:00:00Z', '羅和辞典 第 3 版', 400, ['place not verified', 'source not given']);
    const e = await runReporter('2026-12-15T03:00:00Z', '_No response_', 400, [], true);
    const good = a.labels.join() === 'place not verified' && a.comments.length === 1 && a.comments[0].includes('365 日以上前から')
      && b.labels.join() === 'place verified,source not given' && b.comments.length === 1 && b.comments[0].startsWith(R.SOURCE_MARK)
      && c.labels.join() === 'place verified' && c.comments.length === 0 && ![a, b, c, d, e].some((z) => z.closed)
      && d.labels.join() === 'place verified' && d.dropped.sort().join() === 'place not verified,source not given' && d.comments.length === 0 && a.dropped.length === 0
      && e.labels.join() === 'source not given' && e.comments.length === 1 && e.comments[0].startsWith(R.SOURCE_MARK);
    return good ? null : JSON.stringify([a, b, c, d, e]).slice(0, 500);
  }]);
  const mut = (f, a, b) => { const v = String(real[f] || ''); if (!v.includes(a)) throw new Error('検査 90 の壊し方が当たらない：' + f + '：' + String(a).slice(0, 30)); return Object.assign({}, real, { [f]: v.replace(a, b) }); };
  const kmod = (o) => Object.assign({}, K, o);
  const AI = '  if (jstDay(opened) >= HURDLE_FROM) addInterval(result, await previousApplications(issue.user && issue.user.login), opened, n, reopen);\n';
  if (!real['tools/knighting.js'].includes(AI)) throw new Error('検査 90 の壊し方が当たらない：tools/knighting.js');
  const breaks = [
    ['README から注を外す', mut('README.md', '\n' + NJ + '\n参加の道ごとの', '\n参加の道ごとの')],
    ['README の注を、国章の後ろへ動かす', Object.assign({}, real, { 'README.md': real['README.md'].replace('\n' + NJ + '\n', '\n').replace('**国是**', NJ + '\n\n**国是**') })],
    ['生成したトップから注を外す', mut('site/index.html', '<p>' + NJ, '<p>')],
    ['トップの英語の段落から言語を外す', mut('site/index.html', '<p lang="en">English: Because', '<p>English: Because')],
    ['英訳のトップから注を外す', mut('founding.en.md', 'Because ' + NE + ' The conditions', 'The conditions')],
    ['交流の規程から注を外す', mut('policies/exchange.md', NJ + '\n', '')],
    ['英語の名簿から注を外す', mut('KNIGHTS.en.md', 'Because ' + NE, 'Because Nusquama is small, its barriers are high.')],
    ['誤りの知らせの様式から注を外す', mut('.github/ISSUE_TEMPLATE/error.yml', NJ, '')],
    ['声明から「現在」の注を外す', mut('MISSION.md', MJ, '')],
    ['紹介の頁の交流の文から日付を欠く', mut('PRESS.md', '高くしています。2026-12-15 から、新しい交流の申し出は受けません。', '高くしています。-12-15 から、新しい交流の申し出は受けません。')],
    ['英語の紹介の頁から 18 歳の文を外す', mut('PRESS.en.md', 'only people aged 18 or over may apply, and at most 1 person is knighted a year. ', '')],
    ['適法性の説明から 18 歳の行を外す', mut('policies/legality.md', '\n- 2026-12-15 から、18 歳未満の人の願い出も受けない（[叙任の規程](./knighting.md)「参加のハードル」）。', '')],
    ['英語の適法性の説明から 16 歳と 17 歳の文を外す', mut('policies/legality.en.md', 'From 2026-12-15, applications from people aged 16 and 17 are not received either', 'Applications from people aged 16 and 17 are received')],
    ['個人情報の取り扱いの未成年から 18 歳の扱いを外す', mut('policies/privacy.md', '2026-12-15 から、18 歳未満の人が 18 歳以上の印を付けて願い出たと分かったときも、', '')],
    ['叙任の規程の 18 歳の読み方を、決まらないに戻す', mut('policies/knighting.md', '利用規約への同意を、単に権利を得る法律行為（同条第1項ただし書）には当たらないものと読みます。', '様式での同意が同条の法律行為に当たるかは、条文からは決まりません。')],
    ['叙任の規程から日の数え方を外す', mut('policies/knighting.md', '決められるのは早くて 2027-03-16 です。', '決められるのは早くて 2027-03-15 です。')],
    ['個人情報の取り扱いに題を読むと書く', mut('policies/privacy.md', '使うのは issue の番号と開いた時刻だけで、ほかは捨てます。', '使うのは issue の番号と開いた時刻と題で、ほかは捨てます。')],
    ['王の正誤表から誤りの知らせの限りを外す', mut('ERRATA.md', 'ただし、2026-12-01 から、知らせを受けるのは、日本にいると ORCID の公開の記録で確かめられる人からだけです。', '')],
    ['英語の王の正誤表から注を外す', mut('ERRATA.en.md', 'Because ' + NE + '\nThe conditions for reports', 'The conditions for reports')],
    ['様式の確かめた先の例を足りないままにする', mut('.github/ISSUE_TEMPLATE/error.yml', '「辞書」や「条文」だけでは足りません', '辞書など')],
    ['自動の確認が前の願い出の題を使う', mut('tools/knighting.js', 'out.push({ number: i.number, created_at: i.created_at });', 'out.push({ number: i.number, created_at: i.created_at, title: i.title });')],
    ['自動の確認が前の願い出を日数でなく時刻で数える', real, kmod({ earliestDecision: () => '2027-03-15' })],
    ['自動の確認が前の願い出の番号を書く', real, kmod({ addInterval: (rs, p, o, num, re) => { rs.rows.push([K.INTERVAL_LABEL, false, '#1 を開いてから 365 日たっていない']); rs.ok = false; return rs; } })],
    ['生成した遊びの頁から注を外す', mut('site/play.html', NJ, '')],
    ['叙任の規程の条件を一つ外す', mut('policies/knighting.md', '4. 叙任を決めるのは、願い出の issue を開いた日（日本時間）から 90 日を過ぎてからです。\n', '')],
    ['叙任の規程の数の語を変える', mut('policies/knighting.md', '次の六つの条件も加わります。', '次の五つの条件も加わります。')],
    ['英語の叙任の規程の日数を変える', mut('policies/knighting.en.md', 'is not received for 365 days from the day', 'is not received for 180 days from the day')],
    ['叙任の規程の条文の引用を一字変える', mut('policies/knighting.md', '「年齢十八歳をもって、成年とする。」', '「年齢十八歳をもって成年とする。」')],
    ['叙任の規程に新しい場所の決めを足す', mut('policies/knighting.md', '受付は止めたままです。この節は、受付に戻ったあとの条件', '東京に住む人に限ります。\n受付は止めたままです。この節は、受付に戻ったあとの条件')],
    ['叙任の規程から断ることの行を外す', mut('policies/knighting.md', '- 2026-12-15 から、「参加のハードル」の条件に当たらないもの。\n', '')],
    ['自動の確認から 18 歳の印を外す', real, kmod({ DATED: K.DATED.filter((d) => d.text !== K.AGE) })],
    ['自動の確認の効力の日を早める', real, kmod({ HURDLE_FROM: '2026-11-20' })],
    ['自動の確認が答えの数を見ない', real, kmod({ check: (f, o, oa) => Object.assign(K.check(f, o, oa), { ok: true }) })],
    ['自動の確認が前の願い出を数えない', real, kmod({ addInterval: (res) => res })],
    ['自動の確認が待つ日数を短くする', real, kmod({ WAIT_DAYS: 30 })],
    ['様式の 18 歳の印を必須にする', mut('tools/knighting-form.yml', '（2026-12-15 から、この印が要ります）。\n          required: false', '（2026-12-15 から、この印が要ります）。\n          required: true')],
    ['様式から称号を使わない場所の欄を外す', mut('tools/knighting-form.yml', '      label: 称号を使わない場所\n', '      label: 使わない所\n')],
    ['停止の前に前の願い出を読む', Object.assign({}, real, { 'tools/knighting.js': real['tools/knighting.js'].replace(AI, '').replace('  if (paused(opened, reopen)) {', AI + '  if (paused(opened, reopen)) {') })],
    ['名簿に同じ年の叙任を二行足す', mut('KNIGHTS.md', '| --- | --- | --- | --- | --- |\n', '| --- | --- | --- | --- | --- |\n| 1 | a | 2027-02-01 | x | y |\n| 2 | b | 2027-09-01 | x | y |\n')],
    ['名簿の記し方から一年に 1 人を外す', mut('KNIGHTS.md', '2026-12-15 から、叙任は一年（1 月 1 日から 12 月 31 日まで、日本時間）に 1 人までです。', '')],
    ['求めの様式に ORCID を求める', mut('.github/ISSUE_TEMPLATE/request.yml', '費用はかかりません。', '費用はかかりません。2026-12-15 から、ORCID iD が要ります。')],
    ['権利者の知らせにハードルを足す', mut('.github/ISSUE_TEMPLATE/rights.yml', '費用はかかりません。', '費用はかかりません。参加のハードルを上げています。')],
    ['交流の規程から停止の文を外す', mut('policies/exchange.md', XJ[0], '')],
    ['英語の交流の規程の相手の文を外す', mut('policies/exchange.en.md', XE[1], '')],
    ['ほかの場所に交流の相手を足す', mut('README.md', '\n- MicroWiki（日本語版）', '\n- どこかの国（交流の相手）\n- MicroWiki（日本語版）')],
    ['ラベルをそろえない', mut('.github/workflows/labels.yml', 'gh label create "source not given"', 'gh label create "no source"')],
    ['誤りの知らせの様式の 365 日を外す', mut('.github/ISSUE_TEMPLATE/error.yml', '365 日以上前からなければ', '30 日以上前からなければ')],
    ['確かめた先を任意のままにする', mut('.github/ISSUE_TEMPLATE/error.yml', '2026-12-15 から必須です（空白を除いて 6 文字以上。「辞書」や「条文」だけでは足りません）。', '')],
    ['利用規約の予告を一つ外す', mut('policies/terms.md', '予告：2026-12-15 から、新しい交流の申し出を受けません（[交流の規程](./exchange.md)「参加のハードル」）。\n', '')],
    ['英語の利用規約の予告の数を変える', mut('policies/terms.en.md', 'The four notices below are for that purpose.', 'The three notices below are for that purpose.')],
    ['国の仕組みの表から道を外す', mut('INSTITUTIONS.md', '| 交流の申し出 |', '交流の申し出：')],
    ['英語の国の仕組みから求めを上げない文を外す', mut('INSTITUTIONS.en.md', 'Their barriers are not raised, and they are received from people in every country', 'They are received')],
    ['声明の第 10 条を外す', mut('MISSION.md', '5. 2026-12-15 から、18 歳未満の人も、', '5. 2026-12-15 から、16 歳未満の人も、')],
    ['個人情報の取り扱いの 365 日を外す', mut('policies/privacy.md', PJ[0], '')],
    ['英語の個人情報の取り扱いの前の願い出の文を外す', mut('policies/privacy.en.md', PE[2], '')],
    ['年表から決めた者を外す', mut('README.md', '。2026-11-19 に利用者が決め、Claude が書きました |', ' |')],
    ['記録の判定の数を変える', mut(AUD, '判定は、漏れ 3 件、問題なし 7 件で、合わせて 10 件です。', '判定は、漏れ 3 件、問題なし 6 件で、合わせて 9 件です。')],
    ['記録の引用を一字変える', mut(AUD, '| 「年齢十八歳をもって、成年とする。」「前項の', '| 「年齢十八歳をもって成年とする。」「前項の')],
    ['記録から採らなかった案を一つ外す', mut(AUD, '- 料金を取る案。称号を売ると読まれうるうえ、利用規約が料金を取らないと定めているためです。\n', '')],
    ['記録の道の数を変える', mut(AUD, '交流の申し出の三つです。', '交流の申し出の四つです。')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-23：日本の外に出たことがないこと', '\n## 2026-11-23：日本の外に出たことがないこと')],
    ['足した文から研究のサイトへつなぐ', mut('policies/exchange.md', XJ[1], XJ[1] + 'https://' + SITE_R + '/')],
    ['足した文に料金を書く', mut('INSTITUTIONS.md', 'どの道にも、費用はかかりません', '叙任の願い出には 1000 円かかります。どの道にも、費用はかかりません')],
  ];
  const missed = breaks.filter(([, y, kk]) => verdict(y, kk || K).length === 0).map(([k]) => k);
  ok('壊して確かめる：注（README・場所・生成したトップ・言語・英訳・交流・名簿・様式・声明・遊び）・叙任の規程（条件・数の語・日数・引用・場所の決め・断ること）・自動の確認（18 歳の印・効力の日・答え・前の願い出・待つ日数・停止との順）・様式・名簿の一年に一行と記し方・求めと権利者の知らせ・交流・ラベル・誤りの知らせの様式・利用規約の予告と数・国の仕組み・声明・個人情報の取り扱い・年表・記録（判定の数・引用・採らなかった案・道の数・弁護士）・研究の系列・料金のどれでも落ちる（'
    + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n91. ほかのミクロネーションとの突き合わせ（2026-11-21）：利用規約「与えないもの」（住む所・国籍・法令の務め・代表・称する物）と国の仕組み「訪れる人の五つの自由」を日本語と英語で置き、生成した頁と年表と記録がそろう');
{
  /* 2026-11-21 に利用者が、よく知られたミクロネーションの決まりを網羅的に調べて参考にするよう求めた。調べた先のサイトには
   * 作業の場所から届かず、全文を読めたのは Liberland が GitHub に置く憲法の案と法令だけで、ほかは検索の要約による（記録に書いた）。
   * 足したのは、読む人や騎士に不利にならない四つの断りと、創作の中の五つの自由。ほかの国の文は写していない。 */
  const R = (f) => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return ''; } };
  const TJ = ['ヌスクァマは、住む所・仕事・移住・査証・在留の資格・国籍を与えません。',
    '騎士であることも、ヌスクァマを訪れることも、どの国の法令の務め（税・兵役・裁判の手続きを含みます）も免れさせず、どの国の法令からも外れた身分を与えません。',
    'ヌスクァマは、運営者のほかに、この国を代表する者（大使・領事・代理人など）を置きません。ヌスクァマの代表と称する者がいても、ヌスクァマとは関係がありません。',
    'ヌスクァマが出したと称する旅券・身分証・国籍や身分の証明・叙任状・勲章・車の番号札は、どれもヌスクァマが出したものではありません。ヌスクァマは、そのどれも作らないからです。'];
  const TE = ['Nusquama gives no place to live, no work, no migration, no visa, no status of residence and no nationality.',
    'Being a knight, or visiting Nusquama, exempts no one from any duty under the law of any country, including taxes, military service and court proceedings, and gives no status outside the law of any country.',
    'Nusquama has no one other than the operator who represents it, such as an ambassador, a consul or an agent. Anyone who claims to represent Nusquama has nothing to do with Nusquama.',
    'A passport, an identity card, a proof of nationality or status, a certificate of knighting, a decoration or a vehicle number plate said to be issued by Nusquama was not issued by Nusquama, because Nusquama makes none of them.'];
  const FJ = ['創作の中の言葉です。法的な権利でも務めでもなく、法令が認める権利を狭めるものでもありません。', '1. 誰もが、誤る自由を持つ。', '2. 誰もが、自分の誤りを正す自由を持つ。',
    '3. 誰もが、訪れる人のままでいる自由を持つ。', '4. 誰もが、この国を信じない自由を持つ。', '5. 誰もが、いつでもこの国を去る自由を持つ。去るのに、届け出は要らない。',
    '騎士が名簿から名を外すときは、辞退を求めます（', '王には、誤りを消す自由がありません（基本法第五条）。王が国を閉じるときは、終わりの言葉を掲げます（この頁の「凍結」と「解散」）。'];
  const FE = ['These are words inside the fiction. They are neither legal rights nor duties, and they narrow no right that the law recognises.', '1. Anyone has the freedom to make mistakes.',
    '2. Anyone has the freedom to correct their own mistakes.', '3. Anyone has the freedom to remain a visitor.', '4. Anyone has the freedom not to believe in this kingdom.',
    '5. Anyone has the freedom to leave this kingdom at any time. Leaving needs no notice.', 'A knight who wants their name off the roll asks to withdraw (', 'The King has no freedom to erase a mistake (Basic Law, Article 5). When the King closes the kingdom, the closing words are put up ("Freezing" and "Dissolution" on this page).'];
  const ROW = '| 2026-11-21（日本時間） | 有名なミクロネーションの決まりと突き合わせ、利用規約に「与えないもの」の節を、国の仕組みに「訪れる人の五つの自由」を置く。2026-11-21 に利用者が求め、Claude が書きました |';
  const AUD = 'docs/micronation-comparison-2026-11-21.md';
  const files = ['policies/terms.md', 'policies/terms.en.md', 'INSTITUTIONS.md', 'INSTITUTIONS.en.md', 'README.md', AUD, 'site/policies/terms.html', 'site/policies/terms.en.html', 'site/institutions.html', 'site/institutions.en.html'];
  const real = Object.fromEntries(files.map((f) => [f, R(f)]));
  const plain = (h) => String(h).replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const sec = (s, head) => { const i = s.indexOf('\n' + head + '\n'), j = i < 0 ? -1 : s.indexOf('\n## ', i + head.length + 2); return i < 0 ? '' : s.slice(i, j < 0 ? undefined : j); };
  function verdict(x) {
    const bad = [];
    const need = (f, head, says) => { const s = sec(x[f], head); if (!s) bad.push(f + '：「' + head + '」が無い'); for (const w of says) if (!s.includes(w)) bad.push(f + '：' + w.slice(0, 30)); };
    need('policies/terms.md', '## 与えないもの', TJ); need('policies/terms.en.md', '## What Nusquama does not give', TE);
    need('INSTITUTIONS.md', '## 訪れる人の五つの自由', FJ); need('INSTITUTIONS.en.md', '## Five freedoms of a visitor', FE);
    const n = (f, head) => (sec(x[f], head).match(/\n\d\. /g) || []).length;
    if (n('INSTITUTIONS.md', '## 訪れる人の五つの自由') !== 5 || n('INSTITUTIONS.en.md', '## Five freedoms of a visitor') !== 5) bad.push('自由の数が五つでない');
    for (const [b, says] of [['site/policies/terms.html', TJ], ['site/policies/terms.en.html', TE], ['site/institutions.html', FJ.map((w) => w.replace(/^\d\. /, ''))], ['site/institutions.en.html', FE.map((w) => w.replace(/^\d\. /, ''))]]) {
      const p = plain(x[b]); for (const w of says) if (!p.includes(w)) bad.push(b + '：組み上がっていない（' + w.slice(0, 20) + '）');
    }
    if (!x['README.md'].split('\n').some((l) => l.startsWith(ROW))) bad.push('年表の行が無い');
    if (!x[AUD].startsWith('# ほかのミクロネーションとの突き合わせ（2026-11-21）\n\n> これは創作であり、遊びです。') || !x[AUD].includes('全文を読めたのは、Liberland が GitHub で公開している憲法の案と法令（CC0）だけです。')
      || (x[AUD].split('\n').filter((l) => l.startsWith('| ') && l.includes('例（')).some((l) => !l.includes('中身は確かめていません')))
      || !x[AUD].includes('要約の文は、元の頁とそのとおり同じかを確かめていません。')) bad.push('記録の断りか、読んだものの書き方');
    /* 五つの自由が、称号・料金・勧誘に触れない。 */
    for (const f of ['INSTITUTIONS.md', 'INSTITUTIONS.en.md']) { const s = sec(x[f], f.endsWith('.en.md') ? '## Five freedoms of a visitor' : '## 訪れる人の五つの自由'); if (/騎士にな|become a knight|円|fee|寄付|donat/i.test(s)) bad.push(f + '：五つの自由が叙任や料金に触れる'); }
    return bad;
  }
  const now = verdict(real);
  ok('利用規約「与えないもの」の四文と、国の仕組み「訪れる人の五つの自由」の断りと五つの箇条と王の一文が、日本語と英語の版と生成した頁にあり、年表と記録がそろう', now.length === 0, now.slice(0, 5).join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const breaks = [
    ['税と兵役を免れさせないことを外す', mut('policies/terms.md', '（税・兵役・裁判の手続きを含みます）', '')],
    ['英語の代表の文を外す', mut('policies/terms.en.md', TE[2], '')],
    ['称する物から旅券を外す', mut('policies/terms.md', 'ヌスクァマが出したと称する旅券・身分証', 'ヌスクァマが出したと称する身分証')],
    ['国籍を与えると書く', mut('policies/terms.en.md', 'no status of residence and no nationality.', 'no status of residence.')],
    ['騎士の辞退の文を外す', mut('INSTITUTIONS.md', '騎士が名簿から名を外すときは、辞退を求めます（', '')],
    ['五つの自由の断りを外す', mut('INSTITUTIONS.md', FJ[0], '')],
    ['英語の自由を一つ外す', mut('INSTITUTIONS.en.md', FE[4] + '\n', '')],
    ['王の一文を外す', mut('INSTITUTIONS.md', FJ[7], '')],
    ['自由を叙任の誘いにする', mut('INSTITUTIONS.md', '3. 誰もが、訪れる人のままでいる自由を持つ。', '3. 誰もが、騎士になる自由を持つ。')],
    ['生成した英語の頁が古いまま', mut('site/policies/terms.en.html', 'no visa, no status of residence', 'no visa')],
    ['年表の行を外す', mut('README.md', ROW, '| 2026-11-21 | 何か |')],
    ['記録から読んだものの限りを外す', mut(AUD, '要約の文は、元の頁とそのとおり同じかを確かめていません。', '')],
    ['記録の例の一つを言い切る', mut(AUD, '（いくつかの報道。中身は確かめていません）', '（いくつかの報道）')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：税と兵役・代表・旅券・国籍・断り・自由の数・王の一文・叙任の誘い・生成した頁・年表・記録のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n92. 2026-11-22 に効力を生じた叙任の定め：利用規約（日本語と英語）は予告ではなく今の定めとして書き、様式は日付から見る四つの印を必須にし、受付のコードはそれを二度数えない');
{
  const K = require('../tools/knighting.js');
  const DAY = '2026-11-22';
  const LEAD_JA = '次の定めは、効力の生じる前にこの頁で示し、' + DAY + ' に効力を生じました。';
  const LEAD_EN = 'The following provisions were shown on this page before they took effect, and took effect on ' + DAY + '.';
  const files = ['policies/terms.md', 'policies/terms.en.md', 'policies/knighting.md', 'policies/knighting.en.md', 'tools/knighting-form.yml'];
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const after = (t, lead, n) => { const ls = t.split('\n'); const i = ls.indexOf(lead); return i < 0 ? [] : ls.slice(i + 1, i + 1 + n); };
  function verdict(x) {
    const bad = [];
    const tj = x['policies/terms.md'], te = x['policies/terms.en.md'], yml = x['tools/knighting-form.yml'];
    const lj = after(tj, LEAD_JA, 7), le = after(te, LEAD_EN, 7);
    if (lj.length !== 7 || !lj.every((l) => l.startsWith(DAY + ' から、'))) bad.push('利用規約の今の定めの並び');
    if (le.length !== 7 || !le.every((l) => l.startsWith('From ' + DAY + ', '))) bad.push('英語の利用規約の今の定めの並び');
    if (tj.split('\n').some((l) => l.startsWith('予告：' + DAY))) bad.push('利用規約に効力を生じた予告が残る');
    if (te.split('\n').some((l) => l.startsWith('Notice: from ' + DAY) || l.startsWith('Notice: from 00:00 on ' + DAY))) bad.push('英語の利用規約に効力を生じた予告が残る');
    if (!tj.split('\n').some((l) => l.startsWith(DAY + ' 0 時（日本時間）からも、叙任の願い出の受付を止めたままにしています。受付に戻る日は決めていません。'))) bad.push('受付の停止の文');
    if (!te.split('\n').some((l) => l.startsWith('From 00:00 on ' + DAY + ' (Japan time), applications for knighting have stayed paused, and no date for reopening has been set'))) bad.push('英語の受付の停止の文');
    if (!x['policies/knighting.md'].includes(DAY + ' に効力を生じた改めた規程') || x['policies/knighting.md'].includes('効力を持つ改めた規程')) bad.push('叙任の規程の停止の理由の時制');
    if (!x['policies/knighting.en.md'].includes('before the revised rules took effect on ' + DAY) || x['policies/knighting.en.md'].includes('rules take effect on ' + DAY)) bad.push('英語の叙任の規程の停止の理由の時制');
    const req = (text) => (new RegExp('\\n        - label: ' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^\\n]*\\n          required: (true|false)\\n').exec(yml) || [])[1];
    for (const d of K.DATED) {
      const want = d.from <= DAY ? 'true' : 'false';
      if (req(d.text) !== want) bad.push('様式の印「' + d.text.slice(0, 12) + '」は required: ' + want + ' でない');
    }
    const oaths = K.requiredOaths(yml);
    if (oaths.some((o) => K.DATED.some((d) => o.startsWith(d.text)))) bad.push('必ず印を付ける誓いに、日付から見る印が入る');
    return bad;
  }
  const now = verdict(real);
  ok('利用規約（日本語と英語）は、' + DAY + ' に効力を生じた定めを前置きの一文のあとに今の定めとして並べて予告を残さず、受付の停止は続いていると書く。叙任の規程の時制がそろい、様式は ' + DAY + ' からの印を必須にし 18 歳の印はまだ必須にせず、受付のコードは必須の誓いに日付から見る印を入れない', now.length === 0, now.join(' / '));
  const mut = (f, a, b) => Object.assign({}, real, { [f]: real[f].replace(a, b) });
  const breaks = [
    ['居住の定めを予告の書き方に戻す', mut('policies/terms.md', '\n' + DAY + ' から、叙任を願い出ることができるのは', '\n予告：' + DAY + ' から、叙任を願い出ることができるのは')],
    ['英語の良識の前提を予告の書き方に戻す', mut('policies/terms.en.md', '\nFrom ' + DAY + ', knighting presumes', '\nNotice: from ' + DAY + ', knighting presumes')],
    ['前置きの一文を外す', mut('policies/terms.md', LEAD_JA + '\n', '')],
    ['受付の停止を予告に戻す', mut('policies/terms.md', DAY + ' 0 時（日本時間）からも、叙任の願い出の受付を止めたままにしています。', '予告：' + DAY + ' 0 時（日本時間）からも、叙任の願い出の受付を止めたままにし、')],
    ['叙任の規程の時制を戻す', mut('policies/knighting.md', DAY + ' に効力を生じた改めた規程', DAY + ' から効力を持つ改めた規程')],
    ['居住の印を必須でなくす', mut('tools/knighting-form.yml', /(- label: 日本に住んでいて、いま日本にいます[^\n]*\n          required: )true/, '$1false')],
    ['良識の前提の印を必須でなくす', mut('tools/knighting-form.yml', /(- label: 称号を遊びとして扱い[^\n]*\n          required: )true/, '$1false')],
    ['18 歳の印を先に必須にする', mut('tools/knighting-form.yml', /(- label: 18 歳以上です[^\n]*\n          required: )false/, '$1true')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：予告の書き方に戻す（日本語・英語・受付の停止）・前置きを外す・時制を戻す・印を必須でなくす・18 歳の印を先に必須にする、のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n93. デザインに関する法的な扱い（2026-11-23）：部品の一覧と配る画像が過不足なく一致し、書体は配らず端末の書体を名指すだけ、引いた条文は写しのとおりで「」の語句は写しの部分文字列、許諾・見やすさ・図の形の事実が検査と合い、規程の一覧と年表につながり、研究の系列へつながない');
{
  /* 2026-11-22 に利用者が求め、Claude が書いた。頁の文に書いた事実を、ここで機械に確かめさせる。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const crypto = require('crypto');
  const { execFileSync } = require('child_process');
  const T = (f) => { try { return read(f); } catch (e) { return null; } };
  const SEC = {
    ja: { file: 'policies/design.md', built: 'site/policies/design.html', title: '# デザインに関する法的な扱い', date: /^最終更新：(\d{4}-\d{2}-\d{2})。$/m,
      heads: ['## この頁について', '## 部品の一覧', '### 書体', '### 頁の中の図', '### 配色と配置', '## 著作権', '### 許諾', '### 著作者人格権', '### 他人の素材', '## 商標・意匠・不正競争', '### 商標', '### 意匠', '### 表示と形態', '## 見やすさ', '### サイトがしていること', '## 人と団体', '## 変わったとき'],
      table: '## 部品の一覧', places: /^スタイルで書体を決める所は \*\*(\d+)\*\* か所です。/m, generic: /^端末に名指したどの書体もなければ、総称の書体（(.+?)）に任せます。$/m, year: '<年>' },
    en: { file: 'policies/design.en.md', built: 'site/policies/design.en.html', title: '# Legal handling of the design', date: /^Last updated: (\d{4}-\d{2}-\d{2})\.$/m,
      heads: ['## About this page', '## List of parts', '### Typefaces', '### Figures inside pages', '### Colours and layout', '## Copyright', '### Licence', '### Moral rights of the author', '### Material of others', '## Trade marks, designs and unfair competition', '### Trade marks', '### Designs', '### Indications and product forms', '## Accessibility', '### What the site does', '## People and organisations', '## When something changes'],
      table: '## List of parts', places: /^The style sets typefaces in \*\*(\d+)\*\* places\./m, generic: /^If none of the named typefaces is on the device, the generic typeface \((.+?)\) is used\.$/m, year: '<year>' },
  };
  const SAY = {
    ja: ['運営者自身の理解を書いたものです。法的な助言ではなく、弁護士の確認も受けていません。', '（コミット 85dd680、e-Gov 法令 API から 2026-11-22 に取り寄せ）', '2026-11-22 に利用者が求め、Claude が書きました。',
      '条を挙げる文の中で「」に入れた語句は、写しから一字一句そのまま切り出したものです。', '[名称と権利](./names.md)にあります。この頁は、それを繰り返さず、そちらへつなぎます。',
      'サイトは、書体のファイルを配りません。', 'リポジトリの [LICENSE](../LICENSE) は CC BY 4.0 です。', '許諾は変えません。', 'CC BY 4.0 の Section 2(b)(1) は、',
      'サイトは、他人の画像・書体・アイコン・図を使っていません。', '国章・国旗・アイコン・頁の形について、意匠登録を出願した記録は、このリポジトリにありません。', '他人の登録意匠と突き合わせた記録もありません。確かめていません。',
      '国章・国旗・アイコンを、他人の商品の形態と突き合わせた記録はありません。確かめていません。', 'この頁は、障害を理由とする差別の解消の推進に関する法律を、障害者差別解消法と呼びます。',
      '運営者がこの法律の事業者に当たるかどうかは、条文からは決まりません。この頁は、それを決めません。', '読み上げの道具で聞くこと、キーボードだけで通して操作すること、色覚の型ごとの見え方は、確かめていません。',
      '実在の人の肖像や写真は、どの画像にもありません。', '部品を足したり、変えたり、外したりするときは、同じ PR で、この頁と検査を直します。'],
    en: ["It sets out the operator's own understanding. It is not legal advice, and no lawyer has reviewed it.", '(commit 85dd680, fetched from the e-Gov law API on 2026-11-22)', 'The owner asked for this page on 2026-11-22, and Claude wrote it.',
      'The English descriptions of the articles on this page are summaries, not translations. Each article is quoted in the Japanese original.', 'This page does not repeat them; it links there.',
      'The site serves no font file.', 'The [LICENSE](../LICENSE) of the repository is CC BY 4.0.', 'The licence will not be changed.', 'Section 2(b)(1) of CC BY 4.0 leaves moral rights',
      'The site uses no image, typeface, icon or figure of anyone else.', 'No record of an application for design registration of the emblem, the flag, the icons or the form of the pages exists in this repository.',
      'No record of a comparison with registered designs of others exists either. It was not checked.', 'No record of a comparison of the emblem, the flag or the icons with the forms of goods of others exists. It was not checked.',
      'Whether the operator is a business operator under this Act is not decided by the text of the articles. This page does not decide it.',
      'Listening with a screen reader, operating the whole site with a keyboard only, and how the site looks for each type of colour vision were not checked.',
      'No image shows a portrait or a photograph of a real person.', 'When a part is added, changed or removed, this page and the checks are corrected in the same PR.'],
  };
  const MARKS = ['著作権法 第2条第1項第1号、著作権法 第10条第1項第4号', '著作権法 第19条、著作権法 第20条', '商標法 第25条', '意匠法 第2条、意匠法 第23条',
    '不正競争防止法 第2条第1項第1号・第2号、不正競争防止法 第2条第1項第3号', '障害者差別解消法 第2条、障害者差別解消法 第8条'];
  const KEYS = MARKS.join('、').split('、');
  const COMMIT = '85dd68091ce06598f55740428d3f1a927448523c';
  const IMG = /\.(svg|png|ico|jpe?g|gif|webp|avif|bmp|tiff?)$/i, FONT = /\.(woff2?|ttf|otf|eot)$/i;
  const GENERIC = ['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'math', 'emoji', 'fangsong'];
  const SHAPES = new Set(['svg', 'title', 'rect', 'polygon', 'a']);
  const SITE_R = ['cpsbvbng26-dotcom', 'github', 'io'].join('.');
  const RESEARCH = new RegExp(['ORCID', 'orcid\\.org', SITE_R.replace(/\./g, '\\.'), 'cpsbvbng26-dotcom/cpsbvbng26-dotcom', 'researchmap', '\\bdoi\\.org\\b', 'zenodo'].join('|'), 'i');
  const ROW = '| 2026-11-23（日本時間） | 規程に「デザインに関する法的な扱い」を置く。';
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const unhtml = (s) => s.replace(/<br>\n?/g, ' ').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [p, q] = [lum(a), lum(b)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };
  const TEXT = [['fg', 'bg'], ['muted', 'bg'], ['accent', 'bg'], ['gold', 'bg'], ['fg', 'notice'], ['accent', 'notice'], ['muted', 'notice'], ['fg', 'card'], ['muted', 'card'], ['accent', 'card'], ['onband', 'band'], ['bandgold', 'band'], ['bandmuted', 'band'],
    ['gold', 'card'], ['fg', 'raised'], ['muted', 'raised'], ['accent', 'raised'], ['gold', 'raised'], ['fg', 'glow'], ['muted', 'glow'], ['accent', 'glow'], ['gold', 'glow'], ['onband', 'bandtop'], ['bandgold', 'bandtop']];
  const RING = [['gold', 'bg'], ['gold', 'notice'], ['gold', 'card'], ['bandgold', 'band'], ['gold', 'raised'], ['gold', 'glow'], ['bandgold', 'bandtop']];
  let commitTexts = null;
  try { commitTexts = execFileSync('git', ['show', COMMIT + ':verification/statutes-texts.json'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }); } catch (e) { commitTexts = null; }
  const siteFiles = walk(path.join(ROOT, 'site'));
  const real = Object.fromEntries(['policies/design.md', 'policies/design.en.md', 'site/policies/design.html', 'site/policies/design.en.html', 'README.md', 'LICENSE',
    'verification/statutes.json', 'verification/statutes-texts.json', 'verification/check_layout.js'].map((f) => [f, T(f)]));
  Object.assign(real, { __files: siteFiles, __style: B.STYLE, __policies: B.POLICIES, __en: B.EN, __kinds: B.KINDS.map((k) => k.shape), __commit: commitTexts,
    __html: Object.fromEntries(siteFiles.filter((f) => f.endsWith('.html')).map((f) => [f, read('site/' + f)])), __svg: Object.fromEntries(siteFiles.filter((f) => f.endsWith('.svg')).map((f) => [f, read('site/' + f)])) });
  const sectionOf = (t, head) => { const i = t.indexOf('\n' + head + '\n'); if (i < 0) return ''; const rest = t.slice(i + head.length + 2); const j = rest.search(/\n##? /); return j < 0 ? rest : rest.slice(0, j); };
  function verdict(x) {
    const bad = [], pats = {}, rows = {};
    let ST, TX, CT;
    try { ST = JSON.parse(x['verification/statutes.json']); TX = JSON.parse(x['verification/statutes-texts.json']); } catch (e) { return ['見張りの表が読めない']; }
    try { CT = JSON.parse(x.__commit); } catch (e) { CT = null; }
    for (const [lang, S] of Object.entries(SEC)) {
      const t = x[S.file];
      if (typeof t !== 'string') { bad.push(S.file + '：ない'); continue; }
      if (!t.startsWith(S.title + '\n')) bad.push(S.file + '：題');
      const heads = t.split('\n').filter((l) => /^##+ /.test(l));
      if (JSON.stringify(heads) !== JSON.stringify(S.heads)) bad.push(S.file + '：節の並び');
      for (const w of SAY[lang]) if (!t.includes(w)) bad.push(S.file + '：' + w.slice(0, 24));
      if (RESEARCH.test(t) || RESEARCH.test(String(x[S.built] || ''))) bad.push(S.file + '：研究の系列につなぐ');
      if (/@[a-z0-9-]+\.[a-z]/i.test(t)) bad.push(S.file + '：メールアドレス');
      if (/reviewed by a lawyer|a lawyer (has )?(reviewed|checked)|弁護士が(確か|確認|見)|guarantee|no risk|侵害しません|おそれはありません|してください/i.test(t)) bad.push(S.file + '：弁護士・確かさ・二人称を言う');
      /* 部品の一覧の表。ファイルの欄の名を、配る画像と突き合わせる。 */
      rows[lang] = sectionOf(t, S.table).split('\n').filter((l) => /^\| (?!---|部品 \||Part \|)/.test(l)).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
      if (!rows[lang].length || rows[lang].some((r) => r.length !== 5)) bad.push(S.file + '：表の欄の数');
      pats[lang] = rows[lang].flatMap((r) => [...r[1].matchAll(/`([^`]+)`/g)].map((m) => m[1].replace(S.year, '<Y>')));
      for (const r of rows[lang]) if (/`/.test(r[1]) && r[3] !== 'CC BY 4.0') bad.push(S.file + '：' + r[0] + ' の許諾が LICENSE と違う');
      /* 書体：決める所の数と、総称の書体。 */
      const fams = [...x.__style.matchAll(/font-family:\s*([^;]+);/g)].map((m) => m[1].split(',').map((y) => y.trim().replace(/^"|"$/g, '')));
      if (Number((S.places.exec(t) || [])[1]) !== fams.length) bad.push(S.file + '：書体を決める所の数 ' + (S.places.exec(t) || [])[1] + ' が、スタイルの ' + fams.length + ' と違う');
      const gen = [...((S.generic.exec(t) || [])[1] || '').matchAll(/`([^`]+)`/g)].map((m) => m[1]);
      const have = [...new Set(fams.flat().filter((y) => GENERIC.includes(y)))];
      if (JSON.stringify(gen.slice().sort()) !== JSON.stringify(have.slice().sort()) || !fams.every((f) => GENERIC.includes(f[f.length - 1]))) bad.push(S.file + '：総称の書体');
      /* 引いた条文。 */
      const mk = [...t.matchAll(/^<!-- 条文 (.+) -->$/gm)].map((m) => m[1]);
      if (JSON.stringify(mk) !== JSON.stringify(MARKS)) bad.push(S.file + '：引く条文の印');
      const h = String(x[S.built] || '');
      if (!h.includes('<h1>' + S.title.slice(2) + '</h1>')) bad.push(S.built + '：生成した頁がない');
      const blocks = [...h.matchAll(/<summary>(?:条文　|Text of )(.+?)(?: \(Japanese original\))?<\/summary><blockquote lang="ja"><p>([\s\S]*?)<\/p><\/blockquote>/g)];
      if (blocks.length !== KEYS.length || blocks.some(([, k, b], i) => unhtml(k) !== KEYS[i] || unhtml(b) !== TX[KEYS[i]])) bad.push(S.built + '：生成した頁の条文が記した文と違う');
      if (!h.includes(ST.recorded)) bad.push(S.built + '：取り寄せた日がない');
    }
    if (bad.length) return bad;
    if (SEC.ja.date.exec(x['policies/design.md'])[1] !== SEC.en.date.exec(x['policies/design.en.md'])[1]) bad.push('最終更新の日が日本語と英語で違う');
    if (JSON.stringify(pats.ja) !== JSON.stringify(pats.en) || rows.ja.length !== rows.en.length) bad.push('日本語と英語で部品の一覧が違う');
    const images = x.__files.filter((f) => IMG.test(f)), re = pats.ja.map((p) => new RegExp('^' + escRe(p).replace('<Y>', '\\d{4}') + '$'));
    for (const f of images) if (!re.some((p) => p.test(f))) bad.push('一覧にない画像を配る：' + f);
    for (const p of re) if (!images.some((f) => p.test(f))) bad.push('一覧の画像を配らない：' + p.source);
    if (x.__files.some((f) => FONT.test(f))) bad.push('書体のファイルを配る');
    if (/@font-face|@import|url\(/i.test(x.__style)) bad.push('スタイルが書体か外のものを読み込む');
    /* 条文は見張りが記した値で、写しのコミット 85dd680 の文と同じ。「」の語句は、条を挙げる文の中で写しの部分文字列。 */
    for (const k of KEYS) {
      const e = ST.statutes.find((y) => y.name + ' ' + y.label === k);
      if (!e || !TX[k] || crypto.createHash('sha256').update(TX[k], 'utf8').digest('hex') !== e.sha256) bad.push(k + ' を見張りが記していない');
      if (!CT || CT[k] !== TX[k]) bad.push(k + ' がコミット 85dd680 の写しと違う');
    }
    /* 頁の日はコミット 85dd680 の写しの日（2026-11-22）。2026-11-26 に、見張りが逃亡犯罪人引渡法第2条を記して、表の記した日が改まった（検査 99）。
     * 2026-12-01 に、医師法第17条と薬機法第66条・第68条を見張りと同じ手順で記して、また改まった。頁の日（85dd680 の写し）は動かない。 */
    if (ST.recorded !== '2026-12-01' || !x['policies/design.md'].includes('（コミット 85dd680、e-Gov 法令 API から 2026-11-22 に取り寄せ）')) bad.push('写しの取り寄せた日が頁の文と違う');
    const law = /法第\d+条|同法第|同項/;
    let quotes = 0;
    for (const l of x['policies/design.md'].split('\n').filter((y) => law.test(y))) for (const m of l.matchAll(/「([^」]+)」/g)) {
      if (/^(商標と表示|名称と商標|国旗と国章|ライセンス|国章|国の書体|ほかの者の名)/.test(m[1])) continue;
      quotes++;
      if (!KEYS.some((k) => TX[k].includes(m[1]))) bad.push('写しにない語句：「' + m[1].slice(0, 20) + '」');
    }
    if (quotes < 8) bad.push('条を挙げる文の「」の語句が少ない（' + quotes + '）');
    if (/「[^」]+」/.test(x['policies/design.en.md'].replace(/\([^)]*[一-龥][^)]*\)/g, ''))) bad.push('英語の頁が日本語の語句を引用として置く');
    /* 許諾：LICENSE は CC BY 4.0 で、Section 2(b)(1) の人格権の文を持つ。 */
    const lic = String(x.LICENSE || '');
    if (!lic.startsWith('Creative Commons Attribution 4.0 International') || !lic.includes('1. Moral rights, such as the right of integrity, are not licensed under this Public License') || !lic.includes('the Licensor waives and/or agrees not to assert any such rights held by the Licensor to the limited extent necessary to allow You to exercise the Licensed Rights')) bad.push('LICENSE が CC BY 4.0 の人格権の文を持たない');
    /* 見やすさ：配色の比、動きのないこと、本文へのリンク、フォーカスの枠、区画の形、拡大と幅。 */
    const css = x.__style;
    const tok = (s) => Object.fromEntries([...(s || '').matchAll(/--(\w+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
    for (const t of [tok((/^:root \{([^}]*)\}/m.exec(css) || [])[1]), tok((/prefers-color-scheme: dark\) \{ :root \{([^}]*)\}/.exec(css) || [])[1])]) {
      if (!Object.keys(t).length || TEXT.some(([f, b]) => !(ratio(t[f], t[b]) >= 4.5)) || RING.some(([f, b]) => !(ratio(t[f], t[b]) >= 3))) bad.push('配色の比');
    }
    if (/animation|transition|@keyframes|scroll-behavior:\s*smooth/i.test(css)) bad.push('スタイルに動きがある');
    if (!/a:focus-visible \{ outline: 3px solid var\(--gold\)/.test(css)) bad.push('フォーカスの枠');
    if (new Set(x.__kinds).size !== x.__kinds.length) bad.push('区画の形が分類ごとに違わない');
    if (!/const WIDTHS = \[[^\]]*\b640\b[^\]]*\b360\b[^\]]*\];/.test(String(x['verification/check_layout.js'] || ''))) bad.push('はみ出しの検査の幅');
    for (const [f, h] of Object.entries(x.__html)) {
      const foot = (/<footer>([\s\S]*?)<\/footer>/.exec(h) || [])[1] || '';
      if (!/<a class="skip" href="#main">(本文へ|Skip to content)<\/a>/.test(h) || !h.includes('<main id="main">')) bad.push(f + '：本文へのリンク');
      if (!foot.includes('CC BY 4.0') || !foot.includes('Claude Code')) bad.push(f + '：下の欄の許諾と開示');
      if (!/<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/.test(h)) bad.push(f + '：拡大');
      if (/@font-face|<link [^>]*rel="stylesheet"/i.test(h)) bad.push(f + '：書体か外のスタイル');
    }
    /* 図の形：配る SVG と頁の中の図は、長方形と多角形（と題と区画のリンク）だけ。 */
    const svgs = Object.entries(x.__svg).concat(Object.entries(x.__html).flatMap(([f, h]) => [...h.matchAll(/<svg[\s\S]*?<\/svg>/g)].map((m) => [f, m[0]])));
    for (const [f, s] of svgs) { const odd = [...s.matchAll(/<([a-zA-Z][\w:-]*)/g)].map((m) => m[1]).filter((g) => !SHAPES.has(g)); if (odd.length) { bad.push(f + '：図に ' + odd[0]); } }
    /* つなぎ：規程の一覧、README、年表。 */
    if (!x.__policies.includes('design') || !x.__en.includes('design')) bad.push('規程の一覧にない');
    const rd = String(x['README.md'] || '');
    if (!rd.includes('- [デザインに関する法的な扱い](policies/design.md)\n') || !rd.includes('[Legal handling of the design](policies/design.en.md)')) bad.push('README の規程の一覧');
    const row = rd.split('\n').find((l) => l.startsWith(ROW)) || '';
    if (!row.includes('2026-11-22 に利用者が求め、Claude が書きました') || !row.includes('The owner asked for this on 2026-11-22, and Claude wrote it') || RESEARCH.test(row)) bad.push('年表の行');
    for (const f of ['index.html', 'policies/terms.html', 'policies/terms.en.html']) if (!/href="[^"]*policies\/design(\.en)?\.html"/.test(x.__html[f] || '')) bad.push(f + '：下の欄から頁へつながない');
    return bad;
  }
  const now = verdict(real);
  ok('デザインに関する法的な扱い（日本語と英語）：節の並び・約束の文・部品の一覧と配る画像（' + real.__files.filter((f) => IMG.test(f)).length + '）が過不足なく一致し、書体のファイルと読み込みがなく、書体を決める所の数と総称の書体がスタイルと合い、引いた条文（' + KEYS.length + '）は見張りの値でコミット 85dd680 の写しと同じ、「」の語句は写しの部分文字列、LICENSE の人格権の文、配色の比・動き・本文へのリンク・フォーカス・区画の形・拡大・図の形（' + Object.keys(real.__html).length + ' 頁）、規程の一覧・README・年表・下の欄がそろい、研究の系列へつながない',
    now.length === 0, now.slice(0, 6).join(' / '));
  const w = (f, a, b) => Object.assign({}, real, { [f]: String(real[f] || '').replace(a, b) });
  const wh = (f, a, b) => Object.assign({}, real, { __html: Object.assign({}, real.__html, { [f]: real.__html[f].replace(a, b) }) });
  const breaks = [
    ['日本語の節を外す', w('policies/design.md', '\n## 人と団体\n', '\n## 人\n')],
    ['英語の小見出しを外す', w('policies/design.en.md', '### Material of others\n', '')],
    ['一覧にない画像を配る', Object.assign({}, real, { __files: real.__files.concat(['portrait.png']) })],
    ['一覧の画像を配らない', Object.assign({}, real, { __files: real.__files.filter((f) => f !== 'og.png') })],
    ['英語の一覧から画像を外す', w('policies/design.en.md', '`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`', '`icon-192.png`, `icon-512.png`')],
    ['画像の許諾を変える', w('policies/design.md', '| `og.png` | `tools/icons.js` が、同じように作る（1200 × 630 px） | CC BY 4.0 |', '| `og.png` | `tools/icons.js` が、同じように作る（1200 × 630 px） | CC BY-NC 4.0 |')],
    ['書体のファイルを配る', Object.assign({}, real, { __files: real.__files.concat(['fonts/serif.woff2']) })],
    ['スタイルに書体の規則を足す', Object.assign({}, real, { __style: real.__style + '\n@font-face { src: url(x.woff2); }' })],
    ['書体を決める所を一つ足す', Object.assign({}, real, { __style: real.__style + '\nh1 { font-family: "Some Face", sans-serif; }' })],
    ['書体を決める所の数を変える', w('policies/design.en.md', 'in **2** places', 'in **3** places')],
    ['総称の書体を一つ落とす', w('policies/design.md', '（`serif`・`ui-monospace`・`monospace`）', '（`serif`・`monospace`）')],
    ['スタイルに動きを足す', Object.assign({}, real, { __style: real.__style.replace('a:hover {', 'a:hover { transition: color 0.2s;') })],
    ['フォーカスの枠を外す', Object.assign({}, real, { __style: real.__style.replace('a:focus-visible { outline: 3px solid var(--gold);', 'a:focus-visible {') })],
    ['文字の色を薄くする', Object.assign({}, real, { __style: real.__style.replace('--muted: #595246;', '--muted: #a59e90;') })],
    ['浮いた面の色を暗い配色で明るくしすぎる', Object.assign({}, real, { __style: real.__style.replace('--raised: #1a2742;', '--raised: #6a7792;') })],
    ['区画の形を二つ同じにする', Object.assign({}, real, { __kinds: real.__kinds.map((s, i) => (i === 1 ? real.__kinds[0] : s)) })],
    ['頁から本文へのリンクを外す', wh('policies/design.html', /<a class="skip" href="#main">[^<]*<\/a>/, '')],
    ['下の欄から許諾を外す', wh('policies/names.en.html', 'Text and emblem: CC BY 4.0.', 'Text and emblem: see the repository.')],
    ['拡大を止める', wh('index.html', 'viewport-fit=cover">', 'viewport-fit=cover, maximum-scale=1">')],
    ['頁の図に文字を描く', wh('errata.html', '</svg>', '<text x="1" y="1">A</text></svg>')],
    ['配る SVG に画像を埋める', Object.assign({}, real, { __svg: Object.assign({}, real.__svg, { 'flag.svg': real.__svg['flag.svg'].replace('</svg>', '<image href="p.png"/></svg>') }) })],
    ['引く条文の印を変える', w('policies/design.en.md', '<!-- 条文 商標法 第25条 -->', '<!-- 条文 商標法 第26条 -->')],
    ['条文を一字変える', Object.assign({}, real, { 'verification/statutes-texts.json': real['verification/statutes-texts.json'].replace('絵画、版画、彫刻その他の美術の著作物', '絵画、彫刻その他の美術の著作物') })],
    ['写しのコミットの文が違う', Object.assign({}, real, { __commit: String(real.__commit || '').replace('（同一性保持権）', '（同一性）') })],
    ['生成した頁の条文を変える', w('site/policies/design.html', '第二十三条 意匠権者は、業として', '第二十三条 意匠権者は、')],
    ['「」の語句を言い換える', w('policies/design.md', '「絵画、版画、彫刻その他の美術の著作物」', '「絵画その他の美術の著作物」')],
    ['取り寄せた日を変える', Object.assign({}, real, { 'verification/statutes.json': String(real['verification/statutes.json']).replace('"recorded": "2026-12-01"', '"recorded": "2026-11-29"') })],
    ['LICENSE の人格権の文を外す', w('LICENSE', '1. Moral rights, such as the right of integrity, are not licensed', '1. Moral rights are not licensed')],
    ['英語の要旨の断りを外す', w('policies/design.en.md', 'are summaries, not translations', 'are translations')],
    ['意匠の確かめていない文を外す', w('policies/design.md', '他人の登録意匠と突き合わせた記録もありません。確かめていません。', '他人の登録意匠とは似ていません。')],
    ['事業者に当たると決める', w('policies/design.md', 'この頁は、それを決めません。', '運営者は事業者に当たらないと決めます。')],
    ['弁護士を言う', w('policies/design.en.md', 'This page does not decide it.', 'This page does not decide it, though a lawyer reviewed it.')],
    ['研究の系列へつなぐ', w('policies/design.md', '2026-11-22 に利用者が求め、Claude が書きました。', '2026-11-22 に利用者が求め、Claude が書きました。https://' + SITE_R + '/')],
    ['規程の一覧から外す', Object.assign({}, real, { __policies: real.__policies.filter((p) => p !== 'design') })],
    ['README の一覧から外す', w('README.md', '- [デザインに関する法的な扱い](policies/design.md)\n', '')],
    ['年表から求めた人を外す', w('README.md', 'を、取り寄せた条文とともに書く。2026-11-22 に利用者が求め、Claude が書きました |', 'を、取り寄せた条文とともに書く |')],
    ['最終更新の日をずらす', w('policies/design.en.md', 'Last updated: 2026-12-01.', 'Last updated: 2026-11-30.')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：節・一覧と配る画像・許諾・書体のファイルと規則と数と総称・動き・フォーカス・配色の比・区画の形・本文へのリンク・下の欄・拡大・図の形・条文の印と文と写し・「」の語句・取り寄せた日・LICENSE・要旨の断り・確かめていない文・事業者・弁護士・研究の系列・規程の一覧・README・年表・最終更新のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）',
    missed.length === 0, missed.join(' / '));
}

console.log('\n94. 日本の外に出たことがないこと（2026-11-23 に示し、2026-11-24 から）：様式の印の文（日本語と英語）、受付のコードが日付で求めること、規程・様式・予告・個人情報の取り扱いがそろうこと、効力の日が示した日より後であること、経歴を尋ねる欄がないこと');
{
  /* 2026-11-23 に運営者が決め、細かな定めは Claude が決めた（点検の記録「2026-11-23：日本の外に出たことがないこと」）。 */
  const FROM = '2026-11-24';
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-23：日本の外に出たことがないこと\n';
  const LABEL_JA = '生まれてから一度も、日本の外に出たことがありません（旅行・出張・留学・乗り継ぎで出たことも、日本の外で生まれたことも、出たことに数えます。' + FROM + ' から、この印が要ります）。';
  const LABEL_EN = 'Since birth, I have never been outside Japan (travel, business trips, study abroad, transit and being born outside Japan all count as having been outside; this box is required from ' + FROM + ').';
  const COND_JA = FROM + ' から、願い出ることができるのは、生まれてから一度も日本の外に出たことがない人に限ります。';
  const COND_EN = 'From ' + FROM + ', only people who have never been outside Japan since birth may apply.';
  const files = ['tools/knighting.js', 'tools/knighting-form.yml', 'policies/knighting.md', 'policies/knighting.en.md', 'policies/terms.md', 'policies/terms.en.md',
    'policies/privacy.md', 'policies/privacy.en.md', 'policies/legality.md', 'policies/legality.en.md', 'README.md', AUD];
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const sec = (t, h) => { const i = t.indexOf('\n## ' + h + '\n'); if (i < 0) return ''; const j = t.indexOf('\n## ', i + 4); return t.slice(i, j < 0 ? undefined : j); };
  const lines = (t) => String(t || '').split('\n');
  /* 受付のコードを、手元の文から読み込む（壊した文でも動きを見るため）。外へは何も出さない。 */
  const load = (src) => { const m = { exports: {} }; new Function('module', 'exports', 'require', '__dirname', '__filename', String(src).replace(/^#![^\n]*/, ''))(m, m.exports, require, path.join(ROOT, 'tools'), path.join(ROOT, 'tools', 'knighting.js')); return m.exports; };
  const KANJI = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  function verdict(x) {
    const bad = [];
    let K;
    try { K = load(x['tools/knighting.js']); } catch (e) { return ['受付のコードが読めない：' + e.message]; }
    const yml = x['tools/knighting-form.yml'];
    /* 一、様式：印の文が日本語と英語でそのままあり、日付から見る印として、効力の日までは必須にしない（検査 92 と同じ形）。 */
    if (!yml.includes('\n        - label: ' + LABEL_JA + ' / ' + LABEL_EN + '\n          required: false\n')) bad.push('様式の印の文（日本語と英語）');
    if (!(LABEL_JA.startsWith(K.ABROAD + '（') && LABEL_EN.startsWith('Since birth, I have never been outside Japan ('))) bad.push('印の文と受付のコードの文');
    if (!yml.includes('        ' + FROM + ' から、願い出ることができるのは、生まれてから一度も日本の外に出たことがない人だけです。')) bad.push('様式の断り（日本語）');
    if (!yml.includes('        From ' + FROM + ', only people who have never been outside Japan since birth may apply.')) bad.push('様式の断り（英語）');
    /* 二、経歴を尋ねる欄がない：書き込む欄は三つだけで、どれも旅券・日付・行った国を尋ねない。 */
    const blocks = yml.split(/\n  - type: /).slice(1).map((b) => ({ type: b.split('\n')[0].trim(), id: ((/\n    id: (\S+)/.exec(b) || [])[1] || ''), body: b }));
    const fields = blocks.filter((b) => b.type !== 'markdown' && b.type !== 'checkboxes');
    /* 2026-11-24 に「訂正を公開した日」（published）を足した（検査 96）。欄は四つで、どれも経歴を尋ねない。 */
    if (fields.map((b) => b.id).join() !== 'correction,published,what,places') bad.push('様式の書き込む欄が、訂正・公開した日・説明・称号を使わない場所の四つでない');
    if (fields.some((b) => /旅券|パスポート|渡航|出国|入国|行った国|訪れた国|滞在|海外|passport|travel|visited|abroad|countr/i.test(b.body))) bad.push('様式の欄が日本の外に出たことを尋ねる');
    if (blocks.filter((b) => b.type === 'checkboxes').length !== 1) bad.push('様式の印の組が一つでない');
    /* 三、受付のコード：効力の日から日付で求め、必ず印を付ける誓いには数えない。 */
    if (K.ABROAD_FROM !== FROM || !(K.DATED || []).some((d) => d.from === FROM && d.text === K.ABROAD)) bad.push('受付のコードが効力の日から印を求めない');
    const oaths = K.requiredOaths(yml);
    if (oaths.some((o) => o.startsWith(K.ABROAD))) bad.push('必ず印を付ける誓いに、日本の外の印が入る');
    const body = (ticks) => '### 訂正への公開のリンク\n\nhttps://example.org/erratum\n\n### 何を誤り、どう正したか\n\nブログの記事で年を誤り、追記で正しました。\n\n### 誓い\n\n' + ticks.join('\n') + '\n';
    const full = oaths.map((o) => '- [X] ' + o).concat((K.DATED || []).filter((d) => d.text !== K.ABROAD).map((d) => '- [X] ' + d.text));
    const withBox = full.concat(['- [X] ' + LABEL_JA + ' / ' + LABEL_EN]);
    const r = (ticks, at) => K.check(K.parse(body(ticks)), at, oaths);
    const before = r(full, '2026-11-23T23:59:00+09:00'), after = r(full, FROM + 'T00:00:00+09:00'), good = r(withBox, FROM + 'T00:00:00+09:00');
    const unticked = r(full.concat(['- [ ] ' + LABEL_JA + ' / ' + LABEL_EN]), FROM + 'T00:00:00+09:00');
    if (!before.ok || after.ok || unticked.ok || !good.ok || !after.rows.some((row) => !row[1] && row[0].includes('日本の外に出たことがない'))) bad.push('受付のコードの動き（効力の日の前は求めず、その日からは印のない願い出を通さない）');
    /* 受付のコードの注釈の数（決めごと 5）。 */
    const cm = /\* 確かめるのは(.)つだけ：\n((?: \*   .*\n| \*     .*\n)+)/.exec(x['tools/knighting.js']);
    if (!cm || KANJI.indexOf(cm[1]) !== cm[2].split('\n').filter((l) => l.startsWith(' *   - ')).length) bad.push('受付のコードの注釈の数');
    /* 四、規程（日本語と英語）：条件の文、印の文、確かめ方、残すもの、事実でない印、騎士の名簿、決めた者と書き方。 */
    const kj = sec(x['policies/knighting.md'], '日本の外に出たことがないこと'), ke = sec(x['policies/knighting.en.md'], 'Never having been outside Japan');
    for (const s of [COND_JA, '旅行・出張・留学・乗り継ぎで日本の外に出たことがある人は、願い出ることができません。日本の外で生まれた人も、願い出ることができません。',
      '印の文は「' + K.ABROAD + '」で始まります。', '旅券・書類・日付・行った国を求めず、尋ねません。日本の外に出た経歴を集めず、残しません。',
      '運営者が扱うのは、印があるかないかだけです。印は、願い出の issue の一部として残ります', '印が事実でないと分かったときは、ほかの印と同じく、利用規約「してはいけないこと」の定めによります。',
      '騎士の名簿は変えません。', 'どの騎士にも、日本の外に出たことを尋ねません。', '2026-11-23 に運営者が決めた、この遊びの世界の決まりです。',
      '日本の外に出たことがある人を低く見るものでも、人に順位を付けるものでもありません。実在の国や国籍について、何かを述べるものでもありません。',
      '日本の外に出たことがあるかどうかは、国籍ではありません。', '受付に戻ったときは、どの願い出にもこの条件を当てます。']) if (!kj.includes(s)) bad.push('叙任の規程：' + s.slice(0, 16));
    for (const s of [COND_EN, 'A person who has been outside Japan for travel, a business trip, study abroad or transit may not apply. A person born outside Japan may not apply either.',
      'The text of the box begins "' + K.ABROAD + '" (Since birth, I have never been outside Japan).', 'No passport, document, date or country visited is asked for. No history of travel outside Japan is collected or kept.',
      'The operator handles only whether the box is ticked or not. The tick stays as part of the application issue', 'If a tick turns out to be untrue, it is handled like any other tick, under "What is not allowed" in the Terms of Use',
      'The roll of knights does not change.', 'No knight is asked about having been outside Japan.', "This condition is a rule of this play's world, decided by the operator on 2026-11-23.",
      'This condition does not look down on people who have been outside Japan, and does not rank anyone. It says nothing about any real country or nationality.',
      'Whether a person has been outside Japan is not a nationality.', 'When they reopen, this condition applies to every application.']) if (!ke.includes(s)) bad.push('英語の叙任の規程：' + s.slice(0, 16));
    if (!sec(x['policies/knighting.md'], '願い出ることができる人').includes(FROM + ' から、願い出ることができるのは、生まれてから一度も日本の外に出たことがない人に限ります（「日本の外に出たことがないこと」）。')
      || !sec(x['policies/knighting.en.md'], 'Who may apply').includes('From ' + FROM + ', only people who have never been outside Japan since birth may apply ("Never having been outside Japan").')) bad.push('願い出ることができる人');
    if (!sec(x['policies/knighting.md'], '断ること').includes('- ' + FROM + ' から、「日本の外に出たことがないこと」の印のないもの。') || !sec(x['policies/knighting.en.md'], 'What is declined').includes('- From ' + FROM + ', an application without the tick for "Never having been outside Japan".')) bad.push('断ること');
    /* 五、予告（日本語と英語）と、示した日・効力の日。 */
    const tj = lines(sec(x['policies/terms.md'], '変更と終了')).filter((l) => l.startsWith('予告：' + FROM + ' から、叙任を願い出ることができるのは、生まれてから一度も日本の外に出たことがない人に限ります。'));
    const te = lines(sec(x['policies/terms.en.md'], 'Changes and ending')).filter((l) => l.startsWith('Notice: from ' + FROM + ', only people who have never been outside Japan since birth may apply for knighting.'));
    const shownJ = tj.length === 1 ? (/。(\d{4}-\d{2}-\d{2}) に示しました）。$/.exec(tj[0]) || [])[1] : null;
    const shownE = te.length === 1 ? (/; shown on (\d{4}-\d{2}-\d{2})\)\.$/.exec(te[0]) || [])[1] : null;
    const shownK = (/変える内容と効力の生じる日は、(\d{4}-\d{2}-\d{2}) に、利用規約「変更と終了」で示しました。/.exec(kj) || [])[1];
    const shownKE = (/The content of the change and the date it takes effect were shown on (\d{4}-\d{2}-\d{2}) under "Changes and ending" in the Terms of Use\./.exec(ke) || [])[1];
    const row = lines(x['README.md']).find((l) => l.includes(' | ' + FROM + ' から、叙任を願い出ることができるのは、生まれてから一度も日本の外に出たことがない人に限ると叙任の規程に書き、利用規約で予告する。'));
    const shownR = row ? (/^\| (\d{4}-\d{2}-\d{2})（日本時間） \| /.exec(row) || [])[1] : null;
    const shown = [shownJ, shownE, shownK, shownKE, shownR];
    if (shown.some((d) => !d) || new Set(shown).size !== 1) bad.push('示した日が、予告（日本語と英語）・規程（日本語と英語）・年表でそろわない');
    else if (!(shown[0] < FROM && shown[0] < K.ABROAD_FROM)) bad.push('効力の日が、示した日より後でない');
    if (!(tj[0] || '').includes('確かめるのは様式の印による本人の申告だけで、旅券・書類・日付・行った国は尋ねません。') || !(tj[0] || '').includes('騎士の名簿は変えず、騎士に日本の外に出たことを尋ねません')) bad.push('予告の中身');
    if (!(te[0] || '').includes('no passport, document, date or country visited is asked for') || !(te[0] || '').includes('The roll of knights does not change, and no knight is asked about having been outside Japan')) bad.push('英語の予告の中身');
    if (!sec(x['policies/terms.md'], 'してはいけないこと').includes('訂正が自分の誤りであること、日本の外に出たことがないことがあります。') || !sec(x['policies/terms.en.md'], 'What is not allowed').includes('that the correction is of your own error, or that you have never been outside Japan.')) bad.push('事実でない印の例');
    /* 六、個人情報の取り扱い（日本語と英語）：扱うのは印のあるなしだけで、issue の一部として残る。 */
    const pj = sec(x['policies/privacy.md'], '叙任の願い出で扱うもの'), pe = sec(x['policies/privacy.en.md'], 'What an application for knighthood involves');
    if (!pj.includes('\n- 生まれてから一度も日本の外に出たことがないことの印（' + FROM + ' から。') || !pj.includes('日本の外に出たことがないことについて扱うのは、印があるかないかだけです。印は、願い出の issue の一部として残ります。旅券・書類・日付・行った国は求めず、日本の外に出た経歴を集めず、残しません。')) bad.push('個人情報の取り扱い');
    if (!pe.includes('\n- The tick that the applicant has never been outside Japan since birth (from ' + FROM + ';') || !pe.includes('About never having been outside Japan, only whether the box is ticked or not is handled. The tick stays as part of the application issue. No passport, document, date or country visited is asked for, and no history of travel outside Japan is collected or kept.')) bad.push('英語の個人情報の取り扱い');
    /* 七、適法性の説明（日本語と英語）：国籍ではないこと、運営者の決めであること、確かめていないこと。 */
    const lj = x['policies/legality.md'], le = x['policies/legality.en.md'];
    if (!lj.includes('これは 2026-11-23 に運営者が決めた、遊びの世界の決まりで、日本の外の法令の及ぶ範囲から導いたものではない。日本の外に出たことがあるかどうかは国籍ではない。この条件は国籍を尋ねず、本人の申告の印だけを見る。')
      || !lj.includes('同項が政令に委ねる記述等は、取り寄せていないので確かめていない。これらのほかは、これまでの点検を越えて確かめていない。')) bad.push('適法性の説明');
    if (!le.includes('and is not derived from how far the laws outside Japan reach. Whether a person has been outside Japan is not a nationality. This condition does not ask about nationality, and looks only at the tick of the person\'s own declaration.')
      || !le.includes('have not been fetched, and so have not been checked. Beyond these, nothing has been checked beyond the earlier review.')) bad.push('英語の適法性の説明');
    /* 八、点検の記録：表の判定を数えた数が、書いた数と同じ。弁護士の確認を受けていないと書く。 */
    const a = x[AUD], i = a.indexOf(HEAD), j = a.indexOf('\n## ', i + 4), as = i < 0 ? '' : a.slice(i, j);
    const rows = lines(as).filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 |') && !l.startsWith('| --- |')).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    const n = (k) => rows.filter((rw) => rw[4] === k).length;
    const stated = /\n判定は、漏れ (\d+) 件、問題なし (\d+) 件で、合わせて (\d+) 件です。\n/.exec(as);
    if (!stated || +stated[1] !== n('漏れ') || +stated[2] !== n('問題なし') || +stated[3] !== rows.length || rows.some((rw) => rw.length !== 6 || !['漏れ', '問題なし'].includes(rw[4]))) bad.push('記録の判定の数');
    if (!as.includes('\nこの節も、弁護士の確認は受けていません。\n')) bad.push('記録の弁護士の文');
    return bad;
  }
  const now = verdict(real);
  ok('様式は印を日本語と英語の文で持ち、書き込む欄は四つ（2026-11-24 に公開した日を足した）で経歴を尋ねない。受付のコードは ' + FROM + ' から日付で印を求め、規程・予告・個人情報の取り扱い・適法性の説明（日本語と英語）・年表・記録がそろい、示した日は効力の日より前', now.length === 0, now.join(' / '));
  const mut = (f, a, b) => { const v = String(real[f] || ''); if (!(typeof a === 'string' ? v.includes(a) : a.test(v))) throw new Error('検査 94 の壊し方が当たらない：' + f + '：' + String(a).slice(0, 30)); return Object.assign({}, real, { [f]: v.replace(a, b) }); };
  const breaks = [
    ['様式から印を外す', mut('tools/knighting-form.yml', '        - label: ' + LABEL_JA + ' / ' + LABEL_EN + '\n          required: false\n', '')],
    ['印の日本語の文を変える', mut('tools/knighting-form.yml', '生まれてから一度も、日本の外に出たことがありません（旅行', '生まれてから、日本の外に住んだことがありません（旅行')],
    ['印から英語の文を外す', mut('tools/knighting-form.yml', ' / ' + LABEL_EN, '')],
    ['印を効力の日より前に必須にする', mut('tools/knighting-form.yml', LABEL_EN + '\n          required: false\n', LABEL_EN + '\n          required: true\n')],
    ['様式に行った国を書く欄を足す', mut('tools/knighting-form.yml', '  - type: checkboxes\n', '  - type: textarea\n    id: countries\n    attributes:\n      label: 行った国\n    validations:\n      required: false\n  - type: checkboxes\n')],
    ['様式の欄の説明で旅券を尋ねる', mut('tools/knighting-form.yml', 'どれでもよい。', 'どれでもよい。旅券の番号も書きます。')],
    ['様式の断り（日本語）を外す', mut('tools/knighting-form.yml', /\n        2026-11-24 から、願い出ることができるのは、生まれてから一度も日本の外に出たことがない人だけです。[^\n]*/, '')],
    ['様式の断り（英語）を外す', mut('tools/knighting-form.yml', /\n        From 2026-11-24, only people who have never been outside Japan since birth may apply\.[^\n]*/, '')],
    ['受付のコードから印を外す', mut('tools/knighting.js', "  { from: ABROAD_FROM, text: ABROAD, label: '生まれてから一度も日本の外に出たことがない印がある' },\n", '')],
    ['受付のコードの効力の日を示した日にする', mut('tools/knighting.js', "const ABROAD_FROM = '2026-11-24';", "const ABROAD_FROM = '2026-11-23';")],
    ['受付のコードの注釈の数を変える', mut('tools/knighting.js', ' * 確かめるのは九つだけ：', ' * 確かめるのは八つだけ：')],
    ['規程の条件の文を変える', mut('policies/knighting.md', '\n' + COND_JA + '\n', '\n2026-11-24 から、願い出ることができるのは、日本の外に住んだことがない人に限ります。\n')],
    ['英語の規程から名簿の文を外す', mut('policies/knighting.en.md', 'The roll of knights does not change. ', '')],
    ['規程から書き方の断りを外す', mut('policies/knighting.md', '日本の外に出たことがある人を低く見るものでも、人に順位を付けるものでもありません。', '')],
    ['予告を外す', mut('policies/terms.md', /\n予告：2026-11-24 から、[^\n]*/, '')],
    ['予告の示した日を効力の日にする（日本語と英語と規程と年表）', Object.assign({}, real, {
      'policies/terms.md': real['policies/terms.md'].replace('「日本の外に出たことがないこと」。2026-11-23 に示しました）', '「日本の外に出たことがないこと」。2026-11-24 に示しました）'),
      'policies/terms.en.md': real['policies/terms.en.md'].replace('"Never having been outside Japan"; shown on 2026-11-23)', '"Never having been outside Japan"; shown on 2026-11-24)'),
      'policies/knighting.md': real['policies/knighting.md'].replace('変える内容と効力の生じる日は、2026-11-23 に', '変える内容と効力の生じる日は、2026-11-24 に'),
      'policies/knighting.en.md': real['policies/knighting.en.md'].replace('were shown on 2026-11-23 under', 'were shown on 2026-11-24 under'),
      'README.md': real['README.md'].replace('| 2026-11-23（日本時間） | 2026-11-24 から、叙任を', '| 2026-11-24（日本時間） | 2026-11-24 から、叙任を') })],
    ['英語の予告の示した日だけを変える', mut('policies/terms.en.md', '"Never having been outside Japan"; shown on 2026-11-23)', '"Never having been outside Japan"; shown on 2026-11-22)')],
    ['年表の行を外す', mut('README.md', /\n\| 2026-11-23（日本時間） \| 2026-11-24 から、叙任を[^\n]*/, '')],
    ['個人情報の取り扱いから、印のあるなしだけを扱う文を外す', mut('policies/privacy.md', '日本の外に出たことがないことについて扱うのは、印があるかないかだけです。', '')],
    ['英語の個人情報の取り扱いの一覧から印を外す', mut('policies/privacy.en.md', /\n- The tick that the applicant has never been outside Japan since birth[^\n]*/, '')],
    ['利用規約の事実でない印の例から外す', mut('policies/terms.md', '訂正が自分の誤りであること、日本の外に出たことがないことがあります。', '訂正が自分の誤りであることがあります。')],
    ['適法性の説明から、確かめていない文を外す', mut('policies/legality.md', '同項が政令に委ねる記述等は、取り寄せていないので確かめていない。', '')],
    ['記録の判定の数を変える', mut(AUD, '判定は、漏れ 2 件、問題なし 6 件で、合わせて 8 件です。', '判定は、漏れ 1 件、問題なし 7 件で、合わせて 8 件です。')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-24：参加の条件を七つ厳しくする', '\n## 2026-11-24：参加の条件を七つ厳しくする')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：様式（印を外す・日本語の文・英語の文・先に必須・経歴の欄・旅券の説明・断りの日本語と英語）・受付のコード（印・効力の日・注釈の数）・規程（条件・名簿・書き方）・予告（外す・示した日・英語だけ）・年表・個人情報の取り扱い（日本語と英語）・事実でない印の例・適法性の説明・記録（判定の数・弁護士）のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n95. 頁の奥行き（2026-11-23）：高さの段と影の段の数、光の向き、暗い配色の影の長さと面の明るさ、部品ごとの段、浮くときの動き、余白と角の丸みの段、紙の幅と一行の字数、印刷で平らに戻すことが、スタイルとデザインの記録（日本語と英語）で合う');
{
  /* 2026-11-23 に利用者が求め、Claude が決めた。デザインの記録「配色と配置」に書いた数と約束を、スタイル（build.js の STYLE）から数え直す。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const real = { style: B.STYLE, ja: read('policies/design.md'), en: read('policies/design.en.md') };
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  /* 段ごとの部品。記録の「面」「浮いた面」「最前面」に挙げたものと同じ。 */
  const PARTS = { face: ['.notice', '.entries a', '.table'], raised: ['main', '.hero + blockquote', '.first a img'], front: ['header', '.entries a:hover, .entries a:focus-visible', '.first a:hover img, .first a:focus-visible img'] };
  const REC = {
    ja: { steps: /^高さは \*\*(\d+)\*\* 段です。/m, shadows: /^影は ((?:`--e\d+`・?)+) の \*\*(\d+)\*\* 段です。/m, sep: '・',
      map: /^地は影を持たず、面は `--(e\d+)`、浮いた面は `--(e\d+)`、最前面は `--(e\d+)` を使います。$/m, lift: /、\*\*(\d+)\*\* px 浮きます。$/m,
      scale: /^余白は \*\*(\d+)\*\* 段、角の丸みは \*\*(\d+)\*\* 段の変数から取ります。$/m, sheet: /^幅が \*\*(\d+)\*\* px 以上の画面では、本文を紙の面に載せ、一行を全角でおよそ \*\*(\d+)\*\* 字にします。$/m,
      say: ['光は左上の一方向から当て、どの影も右下に落とします。', '暗い配色では影を短くし、面の明るさの差と、上と左の縁の明かりで高さを示します。', '国章・国旗・版図の地図は、形も色も変えません。額の縁と影だけで手前に出します。',
        '動き（animation・transition）は使わず、位置が一度に変わるだけです。端末が動きを減らす設定のときは位置を変えず、影だけを深くします。', '印刷では、影とぼかしと面の色の移り変わりを外し、平らに戻します。'] },
    en: { steps: /^There are \*\*(\d+)\*\* steps of height\./m, shadows: /^There are \*\*(\d+)\*\* shadows: ((?:`--e\d+`(?:, | and )?)+)\.$/m, sep: /, | and /,
      map: /^The ground has no shadow; surfaces use `--(e\d+)`, raised surfaces `--(e\d+)`, and the front `--(e\d+)`\.$/m, lift: /rise by \*\*(\d+)\*\* px when/,
      scale: /^Spacing is taken from \*\*(\d+)\*\* steps of variables, and the rounding of corners from \*\*(\d+)\*\*\.$/m, sheet: /^On screens \*\*(\d+)\*\* px wide or wider, the text sits on a sheet, and a line holds about \*\*(\d+)\*\* full-width characters\.$/m,
      say: ['Light comes from one direction, the upper left, and every shadow falls to the lower right.', 'In the dark scheme, shadows are shorter, and height is shown by the difference in the lightness of surfaces and by a light on the top and left edges.',
        'The emblem, the flag and the map of the domain keep their shapes and colours. Only a frame and a shadow bring them forward.',
        'No motion (animation or transition) is used; the position changes at once. When the device asks for reduced motion, the position does not change, and only the shadow deepens.',
        'In print, shadows, blurs and gradients of surfaces are removed, and the page is flat again.'] },
  };
  function verdict(x) {
    const bad = [], css = String(x.style || '');
    const rootL = (/^:root \{([^}]*)\}/m.exec(css) || [])[1] || '', rootD = (/prefers-color-scheme: dark\) \{ :root \{([^}]*)\}/.exec(css) || [])[1] || '';
    const vars = (s, re) => Object.fromEntries([...s.matchAll(re)].map((m) => [m[1], m[2].trim()]));
    const L = vars(rootL, /--(e\d+): ([^;]+);/g), Dk = vars(rootD, /--(e\d+): ([^;]+);/g);
    const names = Object.keys(L);
    if (!names.length || JSON.stringify(names) !== JSON.stringify(Object.keys(Dk))) bad.push('影の段が明るい配色と暗い配色で違う');
    const layers = (v) => v.split(/,(?![^(]*\))/).map((t) => t.trim());
    const nums = (l) => (l.replace(/rgba?\([^)]*\)/g, '').match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
    /* 光は左上から：どの影も右（x ≥ 0）と下（y > 0）に落ちる。上と左の縁の明かり（--hi）は、内側の上と左に付く。 */
    for (const [k, v] of Object.entries(L).map(([a, b]) => ['明るい ' + a, b]).concat(Object.entries(Dk).map(([a, b]) => ['暗い ' + a, b]))) {
      for (const l of layers(v)) { const [dx, dy] = nums(l); if (/^inset/.test(l) || !(dx >= 0 && dy > 0)) bad.push(k + ' の影が右下に落ちない'); }
    }
    for (const r of [rootL, rootD]) { const h = /--hi: inset (\d+)px (\d+)px 0 rgba\(255, 255, 255, [\d.]+\);/.exec(r); if (!h || !(+h[1] > 0 && +h[2] > 0)) bad.push('縁の明かりが上と左にない'); }
    /* 暗い配色の影は、明るい配色より短い（ずれとぼかしを足した届く長さで比べる）。 */
    const reach = (v) => Math.max(...layers(v).map((l) => { const n = nums(l); return Math.abs(n[1] || 0) + Math.abs(n[2] || 0); }));
    for (const k of names) if (Dk[k] && !(reach(Dk[k]) < reach(L[k]))) bad.push(k + ' の影が暗い配色で短くない');
    /* 面の明るさの差：浮いた面 > 面（札の地）> 地、の順に明るい（どちらの配色でも）。 */
    for (const r of [rootL, rootD]) { const c = vars(r, /--(raised|card|bg): (#[0-9a-f]{6});/g); if (!(c.raised && c.card && c.bg && lum(c.raised) > lum(c.card) && lum(c.card) > lum(c.bg))) bad.push('面の明るさが奥から手前へ順に明るくならない'); }
    /* 部品ごとの段。 */
    const shadowOf = (sel) => (new RegExp('(?:^|\\n|\\} )' + escRe(sel) + ' \\{[^}]*box-shadow: var\\(--(e\\d+)\\)').exec(css) || [])[1];
    /* 浮くときの動き：位置を変えるのは、動きを減らす設定でないときの塊の中だけ。 */
    const motion = (/^@media \(prefers-reduced-motion: no-preference\) \{ (.*) \}$/m.exec(css) || [])[1] || '';
    const rest = css.split('\n').filter((l) => !l.startsWith('@media (prefers-reduced-motion: no-preference) {')).join('\n');
    if (/translate/.test(rest)) bad.push('動きを減らす設定でも札が浮く');
    const lift = (/transform: translateY\(-(\d+)px\)/.exec(motion) || [])[1];
    if (!lift || !/\.entries a:hover, \.entries a:focus-visible, \.first a:hover, \.first a:focus-visible \{ transform: translateY\(-\d+px\); \}/.test(motion)) bad.push('浮く札');
    /* 余白と角の丸みの段。 */
    const sp = vars(rootL, /--(s\d+): (\d+px);/g), rd = vars(rootL, /--(r\d+): (\d+px);/g);
    /* 紙の幅と一行の字数：本文の幅（46rem）から紙の左右の余白を引き、文字の大きさ（17px）で割る。 */
    const sheet = /^@media \(min-width: (\d+)px\) \{ body \{[^}]*\} main \{([^}]*)\} \}$/m.exec(css);
    const side = sheet && (/padding: var\(--s\d+\) var\(--(s\d+)\)/.exec(sheet[2]) || [])[1];
    const width = (/\.wrap, main \{ max-width: ([\d.]+)rem;/.exec(css) || [])[1], font = (/^body \{[^}]*font-size: (\d+)px; \}/m.exec(css) || [])[1];
    const chars = sheet && side && sp[side] && width && font ? Math.floor((Number(width) * 16 - 2 * parseInt(sp[side], 10)) / Number(font)) : NaN;
    if (!sheet || !/box-shadow: var\(--e\d+\), var\(--hi\);/.test(sheet[2]) || !/var\(--grid\)/.test(sheet[0])) bad.push('紙の面');
    /* 印刷：影・ぼかし・位置を外し、面の色の移り変わりを外す。 */
    const print = (/^@media print \{ (.*) \}$/m.exec(css) || [])[1] || '';
    if (!print.includes('* { box-shadow: none !important; filter: none !important; transform: none !important; }')) bad.push('印刷で影を外さない');
    const flat = ((/ ([^{}]*) \{ background: none; \} main \{/.exec(print) || [])[1] || '').split(', ');
    for (const s of ['body', 'main', 'header', '.notice', '.hero + blockquote', '.entries a', 'th']) if (!flat.includes(s)) bad.push('印刷で ' + s + ' の面を平らにしない');
    for (const lang of ['ja', 'en']) {
      const t = String(x[lang] || ''), R = REC[lang];
      const steps = R.steps.exec(t), sh = R.shadows.exec(t), map = R.map.exec(t), li = R.lift.exec(t), sc = R.scale.exec(t), shp = R.sheet.exec(t);
      if (!steps || !sh || !map || !li || !sc || !shp) { bad.push(lang + '：記録の文がない'); continue; }
      const [count, list] = lang === 'ja' ? [sh[2], sh[1]] : [sh[1], sh[2]];
      const listed = list.split(R.sep).filter(Boolean).map((y) => y.replace(/`|--/g, ''));
      if (Number(steps[1]) !== names.length + 1) bad.push(lang + '：高さの段の数 ' + steps[1] + ' が、地と影の段（' + (names.length + 1) + '）と違う');
      if (Number(count) !== names.length || JSON.stringify(listed) !== JSON.stringify(names)) bad.push(lang + '：影の段の数か名');
      const tok = { face: map[1], raised: map[2], front: map[3] };
      if (new Set(Object.values(tok)).size !== 3 || Object.values(tok).some((k) => !names.includes(k))) bad.push(lang + '：段ごとの影');
      for (const [step, sels] of Object.entries(PARTS)) for (const s of sels) if (shadowOf(s) !== tok[step]) bad.push(lang + '：' + s + ' の影が ' + tok[step] + ' でない（' + shadowOf(s) + '）');
      if (li[1] !== lift) bad.push(lang + '：浮く高さ ' + li[1] + ' px が、スタイルの ' + lift + ' px と違う');
      if (Number(sc[1]) !== Object.keys(sp).length || Number(sc[2]) !== Object.keys(rd).length) bad.push(lang + '：余白か角の丸みの段の数');
      if (!sheet || shp[1] !== sheet[1] || Number(shp[2]) !== chars) bad.push(lang + '：紙の幅か一行の字数（スタイルでは ' + (sheet && sheet[1]) + ' px、' + chars + ' 字）');
      for (const w of R.say) if (!t.includes(w)) bad.push(lang + '：' + w.slice(0, 20));
    }
    if (/animation|transition|@keyframes/i.test(css)) bad.push('スタイルに動きがある');
    return bad;
  }
  const now = verdict(real);
  ok('頁の奥行き：高さの段と影の段（' + Object.keys(Object.fromEntries([...((/^:root \{([^}]*)\}/m.exec(real.style) || [])[1] || '').matchAll(/--(e\d+): /g)].map((m) => [m[1], 1]))).length + '）の数と名、光の向き、暗い配色の影の長さと面の明るさ、部品ごとの段、浮く高さと動きを減らす設定、余白と角の丸みの段、紙の幅と一行の字数、印刷で平らに戻すことが、スタイルとデザインの記録（日本語と英語）で合う',
    now.length === 0, now.slice(0, 6).join(' / '));
  const st = (a, b) => Object.assign({}, real, { style: real.style.replace(a, b) });
  const rec = (lang, a, b) => Object.assign({}, real, { [lang]: real[lang].replace(a, b) });
  const breaks = [
    ['動きを減らす設定でも札を浮かせる', Object.assign({}, real, { style: real.style + '\n.entries a:hover { transform: translateY(-2px); }' })],
    ['スタイルの浮く高さだけを変える', st('transform: translateY(-2px);', 'transform: translateY(-3px);')],
    ['暗い配色から影の段を一つ外す', st(/(prefers-color-scheme: dark\) \{ :root \{[^}]*?)--e3: [^;]+; /, '$1')],
    ['影を左上に落とす', st('--e1: 1px 1px 0 rgba(74, 58, 30, 0.06)', '--e1: -1px -1px 0 rgba(74, 58, 30, 0.06)')],
    ['暗い配色の影を長くする', st('2px 6px 16px rgba(0, 0, 0, 0.22)', '2px 6px 40px rgba(0, 0, 0, 0.22)')],
    ['暗い配色の浮いた面を札の地より暗くする', st('--raised: #1a2742;', '--raised: #10192d;')],
    ['縁の明かりを下に付ける', st('--hi: inset 1px 1px 0', '--hi: inset 0 -1px 0')],
    ['頁の上の欄を浮いた面の段にする', st('border-bottom: 4px double var(--rule); box-shadow: var(--e3);', 'border-bottom: 4px double var(--rule); box-shadow: var(--e2);')],
    ['断りの枠を浮いた面の段にする', st('border-radius: 0 var(--r2) var(--r2) 0; box-shadow: var(--e1), var(--hi);', 'border-radius: 0 var(--r2) var(--r2) 0; box-shadow: var(--e2), var(--hi);')],
    ['印刷で影を残す', st('* { box-shadow: none !important; filter: none !important; transform: none !important; } ', '')],
    ['印刷で断りの枠の面を残す', st('header a.lang, .notice, .hero + blockquote', 'header a.lang, .hero + blockquote')],
    ['紙の左右の余白を変える（字数が変わる）', st('padding: var(--s2) var(--s7) var(--s7)', 'padding: var(--s2) var(--s5) var(--s7)')],
    ['余白の段を一つ足す', st('--s7: 48px;', '--s7: 48px; --s8: 64px;')],
    ['スタイルに動きを足す', st('a:hover {', 'a:hover { transition: color 0.2s;')],
    ['日本語の記録の高さの段の数を変える', rec('ja', '高さは **4** 段です。', '高さは **5** 段です。')],
    ['英語の記録の影の段の数を変える', rec('en', 'There are **3** shadows:', 'There are **4** shadows:')],
    ['日本語の記録の段ごとの影を入れ替える', rec('ja', '面は `--e1`、浮いた面は `--e2`', '面は `--e2`、浮いた面は `--e1`')],
    ['英語の記録の浮く高さを変える', rec('en', 'rise by **2** px', 'rise by **4** px')],
    ['日本語の記録の一行の字数を変える', rec('ja', 'およそ **37** 字', 'およそ **40** 字')],
    ['英語の記録の紙の幅を変える', rec('en', 'On screens **840** px wide', 'On screens **800** px wide')],
    ['日本語の記録の角の丸みの段の数を変える', rec('ja', '角の丸みは **3** 段', '角の丸みは **4** 段')],
    ['日本語の記録から光の向きの文を外す', rec('ja', '光は左上の一方向から当て、どの影も右下に落とします。\n', '')],
    ['英語の記録から印刷の文を外す', rec('en', 'In print, shadows, blurs and gradients of surfaces are removed, and the page is flat again.\n', '')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：動きを減らす設定・浮く高さ・影の段・光の向き・暗い配色の影の長さと面の明るさ・縁の明かり・部品ごとの段・印刷・紙の余白と字数・余白の段・動き・記録の数と文（日本語と英語）のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）',
    missed.length === 0, missed.join(' / '));
}

console.log('\n96. 参加の条件を七つ厳しくする（2026-11-24 に示し、2026-12-15 から）：叙任の規程「参加のハードルの続き」の六つの条件と場の表、自動の確認（訂正の日・場の形・自分の文の印・アカウントの作られた日・断った願い出・2 年に 1 人）、名簿、誤りの知らせの 30 日に一件、予告・個人情報の取り扱い・頁・年表・記録がそろう（日本語と英語）');
{
  /* 2026-11-23 に利用者が七つの案を採ると決め、細かな定めは 2026-11-24 に Claude が決めた（点検の記録「2026-11-24：参加の条件を七つ厳しくする」）。
   * 一、叙任の規程（日本語と英語）の「参加のハードルの続き」：数の語と箇条の数、箇条の文、日・年の数（道具の値と同じ）、場の表（道具の VENUES と同じ種類と数）、
   *     数え方の例（道具で計算し直す）、属性で人を分けない一文、受付は止めたまま、示した日、決めた者。ほかの節（第六条・願い出ることができる人・確かめること・断ること）。
   * 二、自動の確認：効力の日の前は新しい行を足さず、その日からは印・日・場の形を見る。アカウントの作られた日と断った願い出は直しても変わらないので編集を求めず、
   *     日時も前の番号も書かない。名簿の前の叙任から 2 年を最も早い日に入れる。外へは GitHub の API の二つの道だけで、一覧から使うのは番号と開いた時刻だけ。
   *     main を試しの出来事で通し、users の答えのほかの項目がコメントに写らないことを見る（外へは出さない）。
   * 三、名簿：2026-12-15 からの叙任の日は、前の叙任の日を数えずに 2 年が過ぎた後。名簿の記し方（日本語と英語）。
   * 四、誤りの知らせ：30 日に一件まで。道具の値・ラベル・決まった文・様式・個人情報の取り扱い。main を試しの出来事で通す（外へは出さない）。求めの様式には掛けない。
   * 五、利用規約の五つの予告（日本語と英語）：前置きの数の語、示した日、効力の日の前の満 14 日。
   * 六、国の仕組み・声明・紹介の頁・王の正誤表・適法性の説明・年表（日本語と英語）。
   * 七、点検の記録：七つの案の数、表の形と判定の数、引いた条文、効力の日、採らなかった細目、弁護士の文、調べた法令。
   * 八、足した文は研究の系列へつながず、料金を書かない。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const EFFECTIVE = '2026-12-15', SHOWN = '2026-11-24', LATEST_PUBLISH = '2026-11-30';
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-24：参加の条件を七つ厳しくする\n';
  const KC = 'tools/knighting.js', RC = 'tools/reporter.js', FORM = 'tools/knighting-form.yml', EY = '.github/ISSUE_TEMPLATE/error.yml';
  const files = [KC, RC, FORM, EY, 'policies/knighting.md', 'policies/knighting.en.md', 'policies/terms.md', 'policies/terms.en.md', 'policies/privacy.md', 'policies/privacy.en.md',
    'policies/legality.md', 'policies/legality.en.md', 'INSTITUTIONS.md', 'INSTITUTIONS.en.md', 'MISSION.md', 'MISSION.en.md', 'PRESS.md', 'PRESS.en.md', 'ERRATA.md', 'ERRATA.en.md',
    'KNIGHTS.md', 'KNIGHTS.en.md', 'README.md', '.github/workflows/labels.yml', '.github/ISSUE_TEMPLATE/request.yml', '.github/ISSUE_TEMPLATE/rights.yml', 'SECURITY.md', AUD];
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const TEXTS = JSON.parse(read('verification/statutes-texts.json'));
  const KJN = ' 一二三四五六七八九十', KEN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const sec = (t, h) => { const s = String(t || ''); const i = s.indexOf('\n## ' + h + '\n'); if (i < 0) return ''; const j = s.indexOf('\n## ', i + 4); return s.slice(i, j < 0 ? undefined : j); };
  const items = (s) => s.split('\n').filter((l) => /^\d+\. /.test(l));
  const trows = (s) => s.split('\n').filter((l) => /^\| /.test(l) && !/^\| (場の種類|Kind of place|---) /.test(l));
  /* 道具を、手元の文から読み込む（壊した文でも動きを見るため）。外へは何も出さない。 */
  const load = (src, file) => { const m = { exports: {} }; new Function('module', 'exports', 'require', '__dirname', '__filename', String(src).replace(/^#![^\n]*/, ''))(m, m.exports, (q) => require(q.startsWith('../') ? path.join(ROOT, q.slice(3)) : q), path.join(ROOT, 'tools'), path.join(ROOT, file)); return m.exports; };
  const KITEMS_JA = ['叙任の訂正は、願い出の issue を開いた日（日本時間）の 180 日以上前に公開されたものに限ります。', '叙任の訂正は、願い出る人が自分で書いて公開した文の誤りを正したものに限ります。他人の文の誤りを指摘したものは数えません。共著の文は、願い出る人が著者に入っていれば数えます。',
    '叙任の訂正は、前の版が残る場でしたものに限ります。場の種類は、下の表の三つです。誤りの元の文と直した文の両方を、第三者が確かめられなければなりません。', '願い出の issue を開いた GitHub のアカウントは、issue を開いた日の 2 年以上前に作られたものでなければなりません。',
    '叙任は、2 年に 1 人までとします。「参加のハードル」の 3 の一年に 1 人までを、これに替えます。', '断った願い出の GitHub のアカウントからは、二度と叙任の願い出を受けません。取り下げた願い出は、これまでどおり「参加のハードル」の 2 の 365 日のあいだだけ数えます。'];
  const KITEMS_EN = ['must have been published at least 180 days before the day (Japan time) the application issue was opened.', 'must fix an error in a text that the applicant wrote and published. Pointing out an error in someone else\'s text does not count. A co-authored text counts if the applicant is one of its authors.',
    'must have been made in a place that keeps the earlier version. The kinds of place are the three in the table below.', 'must have been created at least 2 years before the day the issue was opened.',
    'At most 1 person is knighted in 2 years. This replaces the 1 person in a year of condition 3 in "Barriers to participation".', 'No application for knighting is ever received again from a GitHub account whose application was declined.'];
  const KSAY_JA = ['2 年に 1 人までの 2 年は、暦の上の区切り（年の初めから 2 年ごとなど）ではなく、前の叙任の日から数えます。', 'たとえば、2026-12-15 に開いた願い出では、2026-06-17 に公開した訂正を数え、2026-06-18 に公開した訂正は数えません。2024-12-14 に作られたアカウントは通り、2024-12-15 に作られたアカウントは 2026-12-16 から通ります。2027-03-16 に叙任したときは、次に叙任できるのは早くて 2029-03-17 です。',
    '答えにはプロフィールの項目も含まれますが、使うのはアカウントが作られた日時だけで、ほかは捨てます。作られた日時も残さず、コメントにも書きません。本人には何も尋ねません。', '使うのは issue の番号（いまの issue を除くため）と開いた時刻だけで、ほかは捨てます。コメントには、前の issue の番号を書きません。',
    '受付の停止のあいだに閉じた願い出には、このラベルを付けません。5 の 2 年に 1 人までのために断った願い出にも、付けません。', '運営者は、断ったアカウントの一覧を別に作りません。', '自動の確認は、これまでどおり、訂正へのリンクを開きません。',
    'どの条件も、国籍・性別・信条などで人を分けません。', '受付は止めたままです。この節は、受付に戻ったあとの条件を定めるもので、受付に戻すことを決めるものではありません。', '変える内容と効力の生じる日は、' + SHOWN + ' に、利用規約「変更と終了」で示しました。',
    '2026-11-23 に利用者がこの六つの条件を採ると決め、細かな定め（共著の文の扱い、場の表、日と年の数え方、2 年の区切り方、断った願い出の記し方）は Claude が決めました。', '印の文は「'];
  const KSAY_EN = ['are counted from the previous day of knighting, not by calendar blocks', 'For example, for an application opened on 2026-12-15, a correction published on 2026-06-17 counts, and one published on 2026-06-18 does not. An account created on 2024-12-14 passes, and an account created on 2024-12-15 passes from 2026-12-16. After a knighting on 2027-03-16, the earliest next knighting is on 2029-03-17.',
    'only the time the account was created is used; the rest is discarded. The time of creation is not kept either, and is not written in the comment. The applicant is asked nothing.', 'Only the issue number (to leave out the present issue) and the time of opening are used; the rest is discarded. The comment does not give the number of the earlier issue.',
    'An application closed during the pause does not get this label.', 'The operator keeps no separate list of declined accounts', 'As before, the automatic check does not open the link to the correction.',
    'None of the conditions divides people by nationality, sex, belief or the like.', 'Applications stay paused. This section sets the conditions after applications reopen; it does not decide to reopen.', 'were shown on ' + SHOWN + ' under "Changes and ending" in the Terms of Use.',
    'The owner decided on 2026-11-23 to adopt these six conditions, and Claude decided the details'];
  const TERMS_JA = ['180 日以上前に公開されたものに限ります', '2 年以上前に作られた GitHub のアカウントからだけ受けます', '2 年に 1 人までとします。上の予告の一年に 1 人までを、これに替えます', '二度と叙任の願い出を受けません。取り下げた願い出は、これまでどおり 365 日のあいだだけ数えます', '30 日が過ぎるまで受け付けず、ラベル「one per 30 days」'];
  const TERMS_EN = ['at least 180 days before the day the application issue was opened', 'created at least 2 years before the day the issue was opened', 'at most 1 person is knighted in 2 years. This replaces the 1 person a year of the notice above', 'no application for knighting is ever received again', 'it gets the label "one per 30 days"'];
  const PRIV_JA = ['- 訂正を公開した日と、誤りの元の文が自分の書いた文であることの印（' + EFFECTIVE + ' から。', 'ラベル「断った」の付いた叙任の願い出の issue の一覧も受け取ります。使うのは、同じく issue の番号と開いた時刻だけです。', '使うのはアカウントが作られた日時だけで、ほかは捨てます。作られた日時も残さず、コメントにも実行の記録にも書きません。本人には何も尋ねません。',
    EFFECTIVE + ' から、その日以後に開かれた知らせは、同じ GitHub のアカウントから 30 日に一件までです。', '使うのは issue の番号と開いた時刻だけで、ほかは捨て、どこにも残しません。受け付けない知らせでは、ORCID の記録を読みません。', 'このラベルの付いた issue が、そのアカウントから二度と叙任の願い出を受けないことの記録です。本人の求めでその issue を削除したときは、記録も無くなります。'];
  const PRIV_EN = ['- The day the correction was published, and the tick that the original text with the error is a text the applicant wrote (from ' + EFFECTIVE, 'that have the label 断った (declined). Likewise, only the issue number and the time of opening are used.', 'only the time the account was created is used; the rest is discarded. The time of creation is not kept either, and is written neither in the comment nor in the log of the run. The applicant is asked nothing.',
    'From ' + EFFECTIVE + ', a report opened on or after that day is received at most once in 30 days from the same GitHub account.', 'only the issue number and the time of opening are used; the rest is discarded and kept nowhere. For a report that is not accepted, the ORCID record is not read.', 'The issue with this label is the record that no application for knighting is ever received again from that account. If that issue is deleted at the applicant\'s request, the record goes too.'];
  const ROW = '| ' + SHOWN + '（日本時間） | ' + EFFECTIVE + ' から、参加の条件を七つ厳しくすると叙任の規程「参加のハードルの続き」と個人情報の取り扱いに書き、利用規約で予告する。';
  const KINDS96 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  const SITE_R = ['cpsbvbng26-dotcom', 'github', 'io'].join('.');
  const RESEARCH = new RegExp(['ORCID', 'orcid\\.org', SITE_R.replace(/\./g, '\\.'), 'researchmap', '\\bdoi\\.org\\b', 'zenodo\\.org', 'cpsbvbng26-dotcom/cpsbvbng26-dotcom'].join('|'), 'i');
  const OPEN = EFFECTIVE + 'T00:00:00+09:00', BEFORE = '2026-12-14T23:59:00+09:00';
  const GOOD_LINK = 'https://github.com/someone/notes/commit/0123abc';
  /* 名簿の行の叙任の日。 */
  const rollDays = (t) => String(t || '').split('\n').filter((l) => /^\| \d+ \|/.test(l)).map((l) => l.split('|').map((c) => c.trim())[3]).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  function verdict(x) {
    const bad = [];
    let K, R;
    try { K = load(x[KC], KC); } catch (e) { return ['自動の確認が読めない：' + e.message]; }
    try { R = load(x[RC], RC); } catch (e) { return ['誤りの知らせの道具が読めない：' + e.message]; }
    /* 一、叙任の規程。 */
    const kj = sec(x['policies/knighting.md'], '参加のハードルの続き'), ke = sec(x['policies/knighting.en.md'], 'Barriers to participation (continued)');
    const ij = items(kj), ie = items(ke);
    const nj = KJN.indexOf((/次の(.)つの条件も加わります。/.exec(kj) || [])[1] || '?'), ne = KEN.indexOf(((/the (\w+) conditions below also apply/.exec(ke) || [])[1] || '?'));
    if (ij.length !== 6 || ie.length !== 6 || nj !== ij.length || ne !== ie.length) bad.push('叙任の規程の条件の数（' + nj + '・' + ij.length + '・' + ne + '・' + ie.length + '）');
    KITEMS_JA.forEach((t, k) => { if (!(ij[k] || '').includes(t)) bad.push('叙任の規程の条件 ' + (k + 1)); });
    KITEMS_EN.forEach((t, k) => { if (!(ie[k] || '').includes(t)) bad.push('英語の叙任の規程の条件 ' + (k + 1)); });
    for (const t of KSAY_JA) if (!kj.includes(t)) bad.push('叙任の規程：' + t.slice(0, 20));
    for (const t of KSAY_EN) if (!ke.includes(t)) bad.push('英語の叙任の規程：' + t.slice(0, 30));
    if (!kj.includes('印の文は「' + K.OWN + '」で始まります。') || !ke.includes('The text of the box begins "' + K.OWN + '"')) bad.push('叙任の規程の印の文が、道具の文と違う');
    /* 数は道具の値と同じ（決めごと 5）。 */
    if (K.PUBLISHED_DAYS !== 180 || K.ACCOUNT_YEARS !== 2 || K.QUOTA_YEARS !== 2 || K.INTERVAL_DAYS !== 365 || K.STRICT_FROM !== EFFECTIVE) bad.push('道具の値が規程の数と違う');
    /* 場の表：種類と数が道具の VENUES と同じ。「三つ」の語と行の数が合う。 */
    const tj = trows(kj), te = trows(ke);
    const kinds = tj.map((l) => l.split('|')[1].trim());
    if (tj.length !== K.VENUES.length || te.length !== K.VENUES.length || KJN.indexOf((/下の表の(.)つです。/.exec(kj) || [])[1] || '?') !== tj.length || KEN.indexOf(((/the (\w+) in the table below/.exec(ke) || [])[1] || '?')) !== te.length
      || kinds.join() !== K.VENUES.map((v) => v.kind).join()) bad.push('場の表が、道具の一覧と合わない');
    if (!tj.every((l) => l.split('|').length === 5) || !te.every((l) => l.split('|').length === 5)) bad.push('場の表の形');
    /* 数え方の例を、道具で計算し直す。 */
    try {
      if (K.publishedProblem('2026-06-17', OPEN) !== null || K.publishedProblem('2026-06-18', OPEN) === null || K.accountProblem('2024-12-14T12:00:00+09:00', OPEN) !== null
        || K.accountProblem('2024-12-15T12:00:00+09:00', OPEN) === null || K.accountProblem('2024-12-15T12:00:00+09:00', '2026-12-16T00:00:00+09:00') !== null
        || K.quotaEarliest('2027-03-16') !== '2029-03-17' || K.yearsAfter('2024-02-28', 2) !== '2026-03-01' || K.yearsAfter('2024-02-27', 2) !== '2026-02-28') bad.push('数え方の例が、道具の計算と合わない');
    } catch (e) { bad.push('数え方の関数が動かない：' + e.message); }
    /* 属性と場所の決めを足さない。 */
    const attr = kj.split('\n').filter((l) => /国籍|性別|信条|宗教|住む|住んで|民族/.test(l));
    if (attr.length !== 1 || !attr[0].startsWith('どの条件も、国籍・性別・信条などで人を分けません。')) bad.push('叙任の規程に、属性か場所の決めがある');
    const kall = x['policies/knighting.md'], keall = x['policies/knighting.en.md'];
    if (!sec(kall, '基本法第六条との関係').includes(EFFECTIVE + ' からは、「参加のハードルの続き」の条件も、足した条件に加わります。') || !sec(keall, 'Relation to Article 6 of the Basic Law').includes('From ' + EFFECTIVE + ', the conditions in "Barriers to participation (continued)" are also among the added conditions.')) bad.push('基本法第六条との関係');
    if (!sec(kall, '願い出ることができる人').includes(EFFECTIVE + ' から、願い出は、issue を開いた日の 2 年以上前に作られた GitHub のアカウントからだけ受けます。断った願い出のアカウントからは、二度と受けません（「参加のハードルの続き」）。')
      || !sec(keall, 'Who may apply').includes('No application is ever received again from an account whose application was declined ("Barriers to participation (continued)").')) bad.push('願い出ることができる人');
    if (!sec(kall, '運営者が確かめること').includes('- ' + EFFECTIVE + ' から、リンク先で、公開した日が様式の「訂正を公開した日」と合うこと、誤りの元の文と直した文の両方が見られること') || !sec(keall, 'What the operator checks').includes('- From ' + EFFECTIVE + ', that at the link the day of publication matches')) bad.push('運営者が確かめること');
    const dj = sec(kall, '断ること'), de = sec(keall, 'What is declined');
    if (!dj.includes('\n- ' + EFFECTIVE + ' から、「参加のハードルの続き」の条件に当たらないもの。\n') || !dj.includes('\n- 様式の誓いのうち、必ず印を付けるものに印のないもの。\n') || !dj.includes('\n- 2026-11-29 から、「法令に適合しない国と地域」に当たることが、訂正のリンク先からはっきり読めるもの。\n')
      || !dj.includes(EFFECTIVE + ' から、断った願い出の issue には、ラベル「' + K.REFUSED_LABEL + '」を付けます。そのアカウントからは、二度と叙任の願い出を受けません') || !dj.includes('受付の停止のあいだに閉じた願い出と、2 年に 1 人までのために断った願い出は、この断った願い出に数えません。')) bad.push('断ること');
    if (!de.includes('\n- From ' + EFFECTIVE + ', an application that does not meet the conditions in "Barriers to participation (continued)".\n') || !de.includes('the issue of a declined application gets the label ' + K.REFUSED_LABEL + ' (declined)') || items(dj).length !== items(de).length || dj.split('\n- ').length !== de.split('\n- ').length) bad.push('英語の断ること');
    /* 二、自動の確認。 */
    try {
      const yml = x[FORM];
      if (!yml.includes('  - type: input\n    id: published\n    attributes:\n      label: ' + K.PUBLISHED_FIELD + '\n') || !/id: published\n[\s\S]*?required: false\n/.test(yml)) bad.push('様式の「訂正を公開した日」の欄');
      if (!(K.DATED || []).some((d) => d.from === EFFECTIVE && d.text === K.OWN) || !yml.includes('\n        - label: ' + K.OWN + '。他人の文の誤りを指摘したものではありません（共著の文は、自分が著者に入っていれば数えます。' + EFFECTIVE + ' から、この印が要ります）。\n          required: false\n')) bad.push('様式と道具の自分の文の印');
      if (!yml.includes('        ' + EFFECTIVE + ' から、訂正は、自分が書いて公開した文の誤りを、前の版が残る場') || !yml.includes('        From ' + EFFECTIVE + ', the correction must fix an error in a text the applicant wrote and published')) bad.push('様式の断り（日本語と英語）');
      const oaths = K.requiredOaths(yml);
      const full = oaths.map((o) => '- [X] ' + o).concat(K.DATED.map((d) => '- [X] ' + d.text));
      const body = (ticks, link, day) => '### 訂正への公開のリンク\n\n' + link + '\n\n### ' + K.PUBLISHED_FIELD + '\n\n' + day + '\n\n### 何を誤り、どう正したか\n\nブログの記事で年を誤り、追記で正しました。\n\n### ' + K.PLACES_FIELD + '\n\n履歴書・名刺・広告\n\n### 誓い\n\n' + ticks.join('\n') + '\n';
      const r = (ticks, link, day, at) => K.check(K.parse(body(ticks, link, day)), at, oaths);
      const good = r(full, GOOD_LINK, '2026-01-10', OPEN), noOwn = r(full.filter((l) => !l.includes(K.OWN)), GOOD_LINK, '2026-01-10', OPEN);
      const late = r(full, GOOD_LINK, '2026-06-18', OPEN), bare = r(full, GOOD_LINK, '_No response_', OPEN), blog = r(full, 'https://zenn.dev/someone/articles/fix', '2026-01-10', OPEN);
      const before = r(full.filter((l) => !l.includes(K.OWN)), 'https://zenn.dev/someone/articles/fix', '', BEFORE);
      /* その前の日は新しい行を足さない。12-15 から足す行は、18 歳の印と称号を使わない場所（検査 90）の二つと、自分の文の印・公開した日・場の形の三つと、
       * 日本の国籍を持つ印（検査 99、2026-11-26 に足した）の一つで、合わせて六つ。 */
      if (!good.ok || noOwn.ok || late.ok || bare.ok || blog.ok || !before.ok || good.rows.length - before.rows.length !== 6) bad.push('自動の確認の、訂正の日・場の形・自分の文の印（' + [good.ok, noOwn.ok, late.ok, bare.ok, blog.ok, before.ok].join() + '）');
      const VG = ['https://github.com/a/b/commit/0123abc', 'https://github.com/a/b/pull/12', 'https://gitlab.com/g/s/p/-/commit/abcdef0', 'https://gitlab.com/g/p/-/merge_requests/4', 'https://codeberg.org/a/b/commit/0123abcd', 'https://codeberg.org/a/b/pulls/3', 'https://doi.org/10.1234/abc.5', 'https://zenodo.org/records/123', 'https://arxiv.org/abs/2101.01234v2'];
      const VB = ['https://github.com/a/b', 'https://github.com/a/b/blob/main/x.md', 'https://zenn.dev/x/articles/y', 'https://example.org/erratum', 'https://arxiv.org/abs/2101.01234', 'https://doi.org/11.1/x', 'https://zenodo.org/records/x', 'https://notgithub.com/a/b/commit/0123abc', 'http://github.com/a/b/commit/0123abc', 'https://github.com.example/a/b/commit/0123abc'];
      if (VG.some((u) => K.venueOf(u) === null) || VB.some((u) => K.venueOf(u) !== null) || new Set(VG.map((u) => K.venueOf(u).split('・')[0])).size !== K.VENUES.length - 1) bad.push('場の形の見分け');
      /* アカウントの作られた日と断った願い出：直しても変わらないので編集を求めず、日時も番号も書かない。 */
      const RE = { at: '2026-12-01T00:00:00+09:00', record: 'x' };
      const acc = (created) => K.addAccount(r(full, GOOD_LINK, '2026-01-10', OPEN), created, OPEN);
      const ref = (list, num = 9) => K.addRefused(r(full, GOOD_LINK, '2026-01-10', OPEN), list, OPEN, num, RE);
      if (!acc('2024-12-14T00:00:00Z').ok || acc('2024-12-15T03:00:00Z').ok || acc(null).ok || K.addAccount(before, '2026-12-01T00:00:00Z', BEFORE).rows.length !== before.rows.length) bad.push('アカウントの作られた日の行');
      const young = K.comment(acc('2024-12-15T03:00:00Z'));
      if (/2024-12-15|03:00/.test(young) || /編集してください/.test(young) || !young.includes('この issue を直しても変わりません')) bad.push('アカウントの行のコメントが、日時を書くか編集を求める');
      if (!ref([]).ok || ref([{ number: 3, created_at: '2026-12-02T00:00:00Z' }]).ok || !ref([{ number: 9, created_at: '2026-12-02T00:00:00Z' }]).ok || !ref([{ number: 3, created_at: '2026-11-20T00:00:00Z' }]).ok
        || !ref([{ number: 3, created_at: '2027-01-01T00:00:00Z' }]).ok || ref(null).ok) bad.push('断った願い出の行（ほか・いまの issue・停止のあいだ・後の issue・読めない）');
      const refc = K.comment(ref([{ number: 3, created_at: '2026-12-02T00:00:00Z' }]));
      if (/#\d/.test(refc) || /編集してください/.test(refc) || !refc.includes('断った願い出のアカウントからは、二度と願い出を受けません')) bad.push('断った願い出のコメント');
      const mix = K.comment({ ok: false, rows: [['何を誤り、どう正したかが書かれている', false, ''], [K.ACCOUNT_LABEL, false, '']], earliest: null });
      if (!mix.includes('編集してください') || !mix.includes('この issue を直しても変わりません')) bad.push('ほかの行も通らないのに編集を求めない');
      /* 2 年に 1 人：前の叙任から 2 年を、最も早い日に入れる。 */
      const q = K.addQuota(r(full, GOOD_LINK, '2026-01-10', '2028-01-01T00:00:00+09:00'), '2027-03-16', '2028-01-01T00:00:00+09:00');
      const q2 = K.addQuota(r(full, GOOD_LINK, '2026-01-10', OPEN), null, OPEN);
      if (q.earliest !== '2029-03-17' || !K.comment(q).includes('叙任を決められるのは、早くて 2029-03-17（日本時間）です。前の叙任の日を数えずに 2 年が過ぎるまで') || q2.earliest !== '2027-03-16') bad.push('2 年に 1 人までの最も早い日');
      if (K.lastKnighted('| 1 | a | 2027-03-16 | x | y |\n| 2 | b | 2029-04-01 | x | y |\n') !== '2029-04-01' || K.lastKnighted(x['KNIGHTS.md']) !== (rollDays(x['KNIGHTS.md']).pop() || null)) bad.push('名簿の最後の叙任の日');
      /* 外へは GitHub の API の二つの道だけで、一覧から使うのは番号と開いた時刻だけ。 */
      const src = x[KC];
      if (!src.includes("for (const r of list) out.push({ number: r.number, created_at: r.created_at });") || !src.includes("encodeURIComponent(LABEL + ',' + REFUSED_LABEL)") || !src.includes("return (j && typeof j.created_at === 'string') ? j.created_at : null;")) bad.push('一覧や答えから、番号・開いた時刻・作られた日時のほかを使う');
      const ip = src.indexOf('if (paused(opened, reopen)) {'), ia = src.indexOf('addAccount(result, await accountCreated(');
      if (!(ip > 0 && ia > ip) || src.indexOf('addRefused(result, await refusedApplications(') < ip) bad.push('停止のあいだにアカウントや断った願い出を読む');
    } catch (err) { bad.push('自動の確認が動かない：' + err.message); }
    /* 三、名簿：2026-12-15 からの叙任の日は、前の叙任から 2 年が過ぎた後。 */
    const days = rollDays(x['KNIGHTS.md']);
    for (let k = 1; k < days.length; k++) if (days[k] >= EFFECTIVE && days[k] < K.yearsAfter(days[k - 1], 2)) bad.push('名簿の ' + days[k] + ' の叙任が、前の叙任から 2 年たっていない');
    if (!x['KNIGHTS.md'].includes(EFFECTIVE + ' から、叙任は 2 年に 1 人までです。前の行の叙任の日を数えずに 2 年が過ぎるまで、次の行を足しません。') || !x['KNIGHTS.en.md'].includes('From ' + EFFECTIVE + ', at most 1 person is knighted in 2 years. No row is added until 2 years')) bad.push('名簿の記し方');
    /* 四、誤りの知らせ。 */
    try {
      if (R.ONCE_FROM !== EFFECTIVE || R.ONCE_DAYS !== 30 || R.ONCE_LABEL !== 'one per 30 days') bad.push('誤りの知らせの日と日数');
      const P = (d) => [{ number: 1, created_at: d }];
      if (R.onceProblem(P('2026-12-15T03:00:00Z'), '2027-01-14T03:00:00Z', 2) === null || R.onceProblem(P('2026-12-15T03:00:00Z'), '2027-01-15T03:00:00Z', 2) !== null || R.onceProblem(P('2027-01-01T00:00:00Z'), '2027-01-01T00:00:00Z', 1) !== null
        || R.onceProblem(P('2027-02-01T00:00:00Z'), '2027-01-15T00:00:00Z', 2) !== null || R.onceProblem(null, '2027-01-15T00:00:00Z', 2) === null) bad.push('30 日の数え方（初めの日を数えない・いまの issue・後の issue・読めない）');
      const NO = R.NOTE_ONCE || '';
      if (!NO.startsWith(R.ONCE_MARK) || !NO.includes('30 日に一件まで') || !NO.includes('ヌスクァマは個人で運営しているため、参加のハードルを極端に高くしています。') || !NO.includes('Because Nusquama is run by one individual, its barriers to participation are set extremely high.')
        || /閉じます|lock/i.test(NO.replace('issue は閉じず', '').replace('The issue is not closed', '')) || (NO.match(/30 日/g) || []).length < 3 || /\b(?!30\b)\d+ (?:日|days)/.test(NO)) bad.push('30 日に一件の決まった文');
      const rsrc = x[RC];
      if (!rsrc.includes("for (const x of list) out.push({ number: x.number, created_at: x.created_at });") || !rsrc.includes("const once = V.jstDay(i.created_at) < ONCE_FROM || onceProblem(") || !rsrc.includes('if (once && V.orcidOk(id)) {')) bad.push('誤りの知らせの道具の、一覧の使い方と ORCID を読む順');
      if (!x['.github/workflows/labels.yml'].includes('gh label create "' + R.ONCE_LABEL + '"') || !x['.github/workflows/labels.yml'].includes('gh label create "' + K.REFUSED_LABEL + '"')) bad.push('ラベル');
      if (!x[EY].includes(EFFECTIVE + ' から、誤りの知らせは、同じ GitHub のアカウントから 30 日に一件までです。') || !x[EY].includes('30 日のあいだに直すときは、新しい issue を開かず、前の知らせの issue を直します。')) bad.push('誤りの知らせの様式');
      for (const f of ['.github/ISSUE_TEMPLATE/request.yml', '.github/ISSUE_TEMPLATE/rights.yml', 'SECURITY.md']) if (/one per 30 days|30 日に一件|参加のハードルの続き|断った/.test(String(x[f] || ''))) bad.push(f + '：新しい条件を掛ける');
    } catch (err) { bad.push('誤りの知らせの道具が動かない：' + err.message); }
    /* 五、利用規約の五つの予告。 */
    const block = (t, lead, head) => { const ls = t.split('\n'); const k = ls.findIndex((l) => l.includes(lead)); if (k < 0) return [[], '']; const out = []; for (let n = k + 1; n < ls.length && ls[n].startsWith(head); n++) out.push(ls[n]); return [out, ls[k]]; };
    const [lj, hj] = block(sec(x['policies/terms.md'], '変更と終了'), 'に示したもので、参加のハードルをさらに高くするためのものです。', '予告：' + EFFECTIVE + ' から');
    const [le, he] = block(sec(x['policies/terms.en.md'], 'Changes and ending'), 'and are for raising the barriers to participation further.', 'Notice: from ' + EFFECTIVE);
    const cj = KJN.indexOf((/^次の(.)つの予告は、/.exec(hj) || [])[1] || '?'), ce = KEN.indexOf(((/^The (\w+) notices below were shown/.exec(he) || [])[1] || '?'));
    if (lj.length !== 5 || le.length !== 5 || cj !== lj.length || ce !== le.length) bad.push('利用規約の予告の数（' + [cj, lj.length, ce, le.length].join('・') + '）');
    TERMS_JA.forEach((t, k) => { if (!(lj[k] || '').includes(t)) bad.push('利用規約の予告 ' + (k + 1)); });
    TERMS_EN.forEach((t, k) => { if (!(le[k] || '').includes(t)) bad.push('英語の利用規約の予告 ' + (k + 1)); });
    const sj = (/(\d{4}-\d{2}-\d{2}) に示したもので/.exec(hj) || [])[1], se = (/were shown on (\d{4}-\d{2}-\d{2})/.exec(he) || [])[1];
    if (sj !== SHOWN || se !== SHOWN || !(SHOWN < EFFECTIVE) || (Date.parse(EFFECTIVE) - Date.parse(LATEST_PUBLISH)) / 86400000 - 1 < 14) bad.push('示した日と効力の日');
    if (!/最終更新：(\d{4}-\d{2}-\d{2})。/.test(x['policies/terms.md']) || (/最終更新：(\d{4}-\d{2}-\d{2})。/.exec(x['policies/terms.md']) || [])[1] < SHOWN) bad.push('利用規約の最終更新');
    /* 個人情報の取り扱い。 */
    for (const t of PRIV_JA) if (!x['policies/privacy.md'].includes(t)) bad.push('個人情報の取り扱い：' + t.slice(0, 20));
    for (const t of PRIV_EN) if (!x['policies/privacy.en.md'].includes(t)) bad.push('英語の個人情報の取り扱い：' + t.slice(0, 30));
    /* 六、ほかの頁。 */
    const need = (f, t) => { if (!String(x[f] || '').includes(t)) bad.push(f + '：' + t.slice(0, 24)); };
    need('INSTITUTIONS.md', '一年に 1 人までは 2 年に 1 人までに替え、訂正は自分が書いた文の誤りを前の版が残る場で正し 180 日以上前に公開したものに、アカウントは 2 年以上前に作られたものに限り、断った願い出のアカウントからは二度と受けない（叙任の規程「参加のハードルの続き」） |');
    need('INSTITUTIONS.md', '確かめた先の欄が要る。同じアカウントから 30 日に一件まで（');
    need('INSTITUTIONS.en.md', '1 person a year becomes 1 person in 2 years;');
    need('INSTITUTIONS.en.md', 'At most one report in 30 days from the same account (');
    need('MISSION.md', '叙任の規程「参加のハードルの続き」の条件も加わります。');
    need('MISSION.en.md', 'So do the conditions in "Barriers to participation (continued)".');
    need('PRESS.md', '同じ 2026-12-15 から、叙任は 2 年に 1 人までとし、訂正は自分が書いた文の誤りを前の版が残る場で正して 180 日以上前に公開したものに、アカウントは 2 年以上前に作られたものに限り、断った願い出のアカウントからは二度と受けません。');
    need('PRESS.en.md', 'From the same day, at most 1 person is knighted in 2 years;');
    need('ERRATA.md', '2026-12-15 から、知らせは同じ GitHub のアカウントから 30 日に一件までです。');
    need('ERRATA.en.md', 'From 2026-12-15, a report is received at most once in 30 days from the same GitHub account.');
    need('policies/legality.md', '\n- ' + EFFECTIVE + ' から、叙任の願い出では、訂正を公開した日も様式で受ける。');
    need('policies/legality.en.md', '\n- From ' + EFFECTIVE + ', an application for knighting also gives, in the form, the day the correction was published.');
    need('README.md', EFFECTIVE + ' から、叙任の訂正は、自分が書いて公開した文の誤りを、前の版が残る場（Git の履歴・版を分けて残す登録・正誤表の頁）で正し、願い出の 180 日以上前に公開したものに限ります。');
    for (const f of ['policies/knighting.md', 'policies/privacy.md', 'policies/terms.md', 'policies/legality.md', 'MISSION.md']) { const d = (/最終更新：(\d{4}-\d{2}-\d{2})。/.exec(x[f]) || [])[1]; if (!d || d < SHOWN) bad.push(f + '：最終更新'); }
    for (const f of ['policies/knighting.en.md', 'policies/privacy.en.md', 'policies/terms.en.md', 'policies/legality.en.md', 'MISSION.en.md']) { const d = (/Last updated: (\d{4}-\d{2}-\d{2})\./.exec(x[f]) || [])[1]; if (!d || d < SHOWN) bad.push(f + '：Last updated'); }
    const row = String(x['README.md']).split('\n').find((l) => l.startsWith(ROW)) || '';
    if (!row.includes('2026-11-23 に利用者が七つの条件を採ると決め、細かな定めは Claude が決めました |') || !row.endsWith('The owner decided on 2026-11-23 to adopt the seven conditions, and Claude decided the details |')) bad.push('年表の行');
    /* 七、点検の記録。 */
    const a = String(x[AUD] || ''), i = a.indexOf(HEAD), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5);
    const s = i < 0 ? '' : a.slice(i, j);
    if (!s || a.indexOf('\n## 調べた法令\n') < i) bad.push('記録の節');
    const seven = (s.split('七つの案は、次のとおりです。\n\n')[1] || '').split('\n\n')[0].split('\n').filter((l) => l.startsWith('- '));
    if (KJN.indexOf((/参加の条件を厳しくする(.)つの案を採ると決めました。/.exec(s) || [])[1] || '?') !== seven.length || seven.length !== 7) bad.push('記録の七つの案の数');
    const rows = s.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 |') && !l.startsWith('| --- |')).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    if (rows.length < 8 || !rows.every((y) => y.length === 6 && KINDS96.includes(y[4]))) bad.push('記録の表の形');
    const counted = KINDS96.filter((k) => rows.some((y) => y[4] === k)).map((k) => k + ' ' + rows.filter((y) => y[4] === k).length + ' 件');
    const m = /\n判定は、([^。]+)で、合わせて (\d+) 件です。\n/.exec(s);
    if (!m || m[1].split('、').slice().sort().join() !== counted.slice().sort().join() || Number(m[2]) !== rows.length) bad.push('記録の判定の数');
    if (!rows.every((y) => y[5].includes('2026-11-23 に利用者が採ると決め、細かな定めは 2026-11-24 に Claude が決めました。') && /ためです$/.test(y[5]))) bad.push('記録の決めた者と理由');
    for (const y of rows) for (const q2 of [...y[2].matchAll(/「([^「」]+)」/g)].map((z) => z[1])) if (!Object.values(TEXTS).some((t) => t.replace(/\s+/g, '').includes(q2.replace(/\s+/g, '')))) bad.push('記録の引用：' + q2.slice(0, 12));
    if (!s.includes('\n### 効力の日\n') || !s.includes('立場を狭める条件は、' + EFFECTIVE + '（日本時間）から効きます。') || !s.includes('公開の日を ' + LATEST_PUBLISH + ' までと見込むと、') || !s.includes('2026-11-24 に公開すれば、満 ' + ((Date.parse(EFFECTIVE) - Date.parse(SHOWN)) / 86400000 - 1) + ' 日です。')) bad.push('記録の効力の日');
    const det = (s.split('\n### 採らなかった細目\n')[1] || '').split('\n').filter((l) => l.startsWith('- '));
    if (det.length < 5 || !det.every((l) => /ためです。$/.test(l))) bad.push('記録の採らなかった細目');
    if (!s.includes('\n### 2026-11-19 に採らなかった案との関係\n') || !s.includes('その節は書いたときのまま残しています。')) bad.push('記録の、前に採らなかった案との関係');
    if (!s.includes('\nこの節も、弁護士の確認は受けていません。\n')) bad.push('記録の弁護士の文');
    if (!a.includes('\n2026-11-24 の「参加の条件を七つ厳しくする」では、民法第548条の4、個人情報保護法第18条・第21条・第34条を読み直しました。\n')) bad.push('調べた法令');
    /* 八、研究の系列へつながず、料金を書かない。 */
    const added = [kj, ke, s, lj.join('\n'), le.join('\n')].join('\n');
    if (RESEARCH.test(added.replace(/ORCID の記録|ORCID record/g, ''))) bad.push('足した文が研究の系列につなぐ');
    if (/円|料金|掲載料|\bfees?\b|\bcharges?\b/i.test(added)) bad.push('足した文が料金を書く');
    return bad;
  }
  const now = verdict(real);
  ok('叙任の規程「参加のハードルの続き」の六つの条件と場の表（日本語と英語）が道具の値と一覧と例の計算に合い、自動の確認は ' + EFFECTIVE + ' から訂正の日・場の形・自分の文の印・アカウントの作られた日・断った願い出を見て 2 年に 1 人を最も早い日に入れ、名簿は 2 年に 1 人、誤りの知らせは 30 日に一件、利用規約の五つの予告・個人情報の取り扱い・頁・年表・記録がそろい、研究の系列へつながない',
    now.length === 0, now.slice(0, 8).join(' / '));
  /* 自動の確認と誤りの知らせの main を、試しの出来事で通す。外へは出さず、要求の先と中身を記す。 */
  const fake = async (mod, file, event, answers) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nusquama-96-'));
    const ev = path.join(tmp, 'event.json');
    fs.writeFileSync(ev, JSON.stringify(event));
    const calls = [];
    const KEYS = ['GITHUB_EVENT_PATH', 'GITHUB_TOKEN', 'GITHUB_REPOSITORY'], saved = { fetch: global.fetch, env: KEYS.map((k) => process.env[k]), log: console.log };
    global.fetch = async (url, o = {}) => { calls.push([o.method || 'GET', String(url), o.body || null]); const v = answers(String(url), o.method || 'GET'); return { ok: true, status: 200, json: async () => v }; };
    process.env.GITHUB_EVENT_PATH = ev; process.env.GITHUB_TOKEN = 'x'; process.env.GITHUB_REPOSITORY = 'example/nusquama';
    console.log = () => {};
    try { await mod.main(); } finally { global.fetch = saved.fetch; KEYS.forEach((k, n) => { if (saved.env[n] === undefined) delete process.env[k]; else process.env[k] = saved.env[n]; }); console.log = saved.log; fs.rmSync(tmp, { recursive: true, force: true }); }
    return calls;
  };
  PENDING.push(['自動の確認の main を試しの出来事で通す（受付に戻ったと仮に置き、外へは出さない）：' + EFFECTIVE + ' からはアカウントの作られた日（users）と断った願い出（ラベル「断った」）を読み、users の答えのほかの項目も作られた日時もコメントに写さず、断った願い出があれば受けない', async () => {
    /* 受付に戻ったと仮に置いた写しの道具（REOPEN と、点検の記録の行の照らし合わせだけを替える）。ファイルは書き換えない。
     * 2026-11-30 からの issue での願い出を閉じる定め（検査 102）は、この写しでは遠い日に送り、受付に戻すときの読み替えのもとになる確かめの道を試す。
     * 閉じる定めそのものは、検査 102 が元の道具で試す。 */
    const src = real[KC].replace("const ISSUE_CLOSED_FROM = '2026-11-30T00:00:00+09:00';", "const ISSUE_CLOSED_FROM = '2999-01-01T00:00:00+09:00';").replace('const REOPEN = null;', "const REOPEN = { at: '2026-12-01T00:00:00+09:00', record: 'x' };").replace("function reopenProblem(reopen, record, sources = JSON.parse(fs.readFileSync(path.join(ROOT, SOURCES_FILE), 'utf8')).sources) {", "function reopenProblem(reopen, record, sources = JSON.parse(fs.readFileSync(path.join(ROOT, SOURCES_FILE), 'utf8')).sources) { return null;");
    const K2 = load(src, KC);
    const oaths = K2.requiredOaths();
    /* 受付に戻ったと仮に置くので、日本の国籍の書類による確かめの印（2026-11-26 に足した。検査 100）と、会って話をする確かめの印（2026-11-30 に足した。検査 101）も付け、
     * どちらも済んでいないという文がコメントに出ることも見る。 */
    const ticks = oaths.map((o) => '- [X] ' + o).concat(K2.DATED.map((d) => '- [X] ' + d.text), ['- [X] ' + K2.DOCUMENT + '。', '- [X] ' + K2.MEETING + '。']).join('\n');
    const body = '### 訂正への公開のリンク\n\n' + GOOD_LINK + '\n\n### ' + K2.PUBLISHED_FIELD + '\n\n2026-01-10\n\n### 何を誤り、どう正したか\n\nブログの記事で年を誤り、追記で正しました。\n\n### ' + K2.PLACES_FIELD + '\n\n履歴書・名刺・広告\n\n### 誓い\n\n' + ticks + '\n';
    const event = { issue: { number: 5, title: '叙任：someone', body, labels: [{ name: K2.LABEL }], created_at: '2026-12-15T03:00:00Z', user: { login: 'someone' } } };
    const run = (refused) => fake(K2, KC, event, (url) => {
      if (/\/users\/someone$/.test(url)) return { login: 'someone', created_at: '2019-05-06T07:08:09Z', location: 'Somewhere-Town', name: 'Some Person', bio: 'bio-text' };
      if (/labels=%E5%8F%99%E4%BB%BB%2C%E6%96%AD%E3%81%A3%E3%81%9F/.test(url)) return refused;
      return [];
    });
    const a = await run([]), b = await run([{ number: 2, created_at: '2026-12-02T00:00:00Z', title: 't', body: 'b' }]);
    const posted = (c) => c.filter(([m, u]) => m === 'POST' && /\/comments$/.test(u)).map(([, , bd]) => JSON.parse(bd).body).join('\n');
    const urls = a.map(([, u]) => u);
    const fine = urls.every((u) => u.startsWith('https://api.github.com/repos/example/nusquama/') || u === 'https://api.github.com/users/someone')
      && urls.includes('https://api.github.com/users/someone') && urls.some((u) => u.includes('labels=%E5%8F%99%E4%BB%BB%2C%E6%96%AD%E3%81%A3%E3%81%9F'));
    const ca = posted(a), cb = posted(b);
    const leak = /2019-05-06|07:08|Somewhere-Town|Some Person|bio-text|#2\b/.test(ca + cb);
    const good = fine && !leak && ca.includes('様式は整っています。') && ca.includes(K2.DOCUMENT_PENDING) && ca.includes(K2.MEETING_PENDING) && !cb.includes('様式は整っています。') && cb.includes('二度と願い出を受けません') && !a.some(([m, , bd]) => m === 'PATCH' && /closed|lock/.test(String(bd)));
    return good ? null : JSON.stringify({ fine, leak, ca: ca.slice(0, 200), cb: cb.slice(0, 200) });
  }]);
  PENDING.push(['誤りの知らせの main を試しの出来事で通す（外へは出さない）：' + EFFECTIVE + ' からは、同じアカウントの前の知らせから 30 日の内ならラベル「one per 30 days」と決まった文を付け、ORCID を読まず、閉じない。30 日を過ぎた知らせと、その前の日の知らせには当てない', async () => {
    const R2 = load(real[RC], RC);
    const body = '### 分類\n\n誤字\n\n### どこにあるか\n\nKNIGHTS.md\n\n### 書いてあること\n\n叙任された騎士を、叙任の順に並べます。\n\n### 何が誤りで、何が正しいか\n\n例\n\n### ORCID iD\n\n0000-0002-1825-0097\n\n### 確かめた先\n\n広辞苑 第七版\n';
    const ev = (created) => ({ sender: { login: 'reader-one' }, repository: { owner: { login: 'cpsbvbng26-dotcom' } }, issue: { number: 7, title: '誤り：名簿', body, labels: [{ name: '誤り' }], created_at: created, user: { login: 'reader-one' } } });
    const run = (created, prev) => fake(R2, RC, ev(created), (url) => {
      if (/creator=reader-one/.test(url)) return prev;
      if (/researcher-urls$/.test(url)) return { 'researcher-url': [{ url: { value: 'https://github.com/reader-one' } }] };
      if (/\/address$/.test(url)) return { address: [{ country: { value: 'JP' }, 'created-date': { value: Date.parse(created) - 400 * 86400000 } }] };
      if (/\/(employments|educations)$/.test(url)) return { 'affiliation-group': [] };
      return [];
    });
    const prev = (d) => [{ number: 3, created_at: d, title: 't', body: 'b' }];
    const near = await run('2027-01-14T03:00:00Z', prev('2026-12-15T03:00:00Z')), far = await run('2027-01-15T03:00:00Z', prev('2026-12-15T03:00:00Z')), early = await run('2026-12-14T03:00:00Z', prev('2026-12-10T03:00:00Z'));
    const labels = (c) => c.filter(([m, u]) => m === 'POST' && /\/labels$/.test(u)).flatMap(([, , bd]) => JSON.parse(bd).labels);
    const comments = (c) => c.filter(([m, u]) => m === 'POST' && /\/comments$/.test(u)).map(([, , bd]) => JSON.parse(bd).body);
    const orcid = (c) => c.some(([, u]) => /orcid\.org/.test(u));
    const listed = (c) => c.some(([, u]) => /creator=reader-one&labels=%E8%AA%A4%E3%82%8A/.test(u));
    const closed = (c) => c.some(([m, , bd]) => m === 'PATCH' && /closed|lock/.test(String(bd))) || c.some(([m]) => m === 'PUT');
    const good = labels(near).join() === 'one per 30 days' && comments(near).length === 1 && comments(near)[0].startsWith(R2.ONCE_MARK) && !orcid(near) && listed(near)
      && labels(far).join() === 'place verified' && comments(far).length === 0 && orcid(far)
      && labels(early).join() === 'place verified' && !listed(early) && ![near, far, early].some(closed) && !/#3\b/.test(comments(near).join());
    return good ? null : JSON.stringify([labels(near), labels(far), labels(early), orcid(near), listed(early)]);
  }]);
  const mut = (f, a, b) => { const v = String(real[f] || ''); if (!(typeof a === 'string' ? v.includes(a) : a.test(v))) throw new Error('検査 96 の壊し方が当たらない：' + f + '：' + String(a).slice(0, 30)); return Object.assign({}, real, { [f]: v.replace(a, b) }); };
  const breaks = [
    ['叙任の規程の条件を一つ外す', mut('policies/knighting.md', /\n4\. 願い出の issue を開いた GitHub のアカウントは[^\n]*/, '')],
    ['叙任の規程の数の語を変える', mut('policies/knighting.md', '「参加のハードル」の条件に加えて、次の六つの条件も加わります。', '「参加のハードル」の条件に加えて、次の五つの条件も加わります。')],
    ['叙任の規程の日数を変える', mut('policies/knighting.md', '180 日以上前に公開されたものに限ります。願い出る人は', '90 日以上前に公開されたものに限ります。願い出る人は')],
    ['英語の叙任の規程の年数を変える', mut('policies/knighting.en.md', 'must have been created at least 2 years before', 'must have been created at least 1 year before')],
    ['叙任の規程から共著の文を外す', mut('policies/knighting.md', '共著の文は、願い出る人が著者に入っていれば数えます。\n3.', '\n3.')],
    ['場の表から行を外す', mut('policies/knighting.md', /\n\| 正誤表の頁 \|[^\n]*/, '')],
    ['英語の場の表の数の語を変える', mut('policies/knighting.en.md', 'the three in the table below', 'the two in the table below')],
    ['場の表の種類の名を変える', mut('policies/knighting.md', '| 版を分けて残す登録 |', '| 版の登録 |')],
    ['数え方の例の日を変える', mut('policies/knighting.md', '次に叙任できるのは早くて 2029-03-17 です。', '次に叙任できるのは早くて 2029-03-16 です。')],
    ['英語の数え方の例の日を変える', mut('policies/knighting.en.md', 'an account created on 2024-12-15 passes from 2026-12-16', 'an account created on 2024-12-15 passes from 2026-12-15')],
    ['叙任の規程から 2 年の区切り方を外す', mut('policies/knighting.md', '2 年に 1 人までの 2 年は、暦の上の区切り（年の初めから 2 年ごとなど）ではなく、前の叙任の日から数えます。', '')],
    ['叙任の規程に場所の決めを足す', mut('policies/knighting.md', '様式には、「訂正を公開した日」の欄と、', '東京に住む人に限ります。\n様式には、「訂正を公開した日」の欄と、')],
    ['叙任の規程に、作られた日時をコメントに書くと書く', mut('policies/knighting.md', '作られた日時も残さず、コメントにも書きません。', '作られた日時はコメントに書きます。')],
    ['叙任の規程から一覧を作らない文を外す', mut('policies/knighting.md', '運営者は、断ったアカウントの一覧を別に作りません。', '')],
    ['叙任の規程の示した日を変える', mut('policies/knighting.md', '変える内容と効力の生じる日は、2026-11-24 に、利用規約', '変える内容と効力の生じる日は、2026-12-15 に、利用規約')],
    ['叙任の規程から決めた者を外す', mut('policies/knighting.en.md', 'The owner decided on 2026-11-23 to adopt these six conditions, and Claude decided the details', 'These six conditions were adopted')],
    ['断ることから続きの節の行を外す', mut('policies/knighting.md', '\n- 2026-12-15 から、「参加のハードルの続き」の条件に当たらないもの。\n', '\n')],
    ['断ることから、数えない願い出の文を外す', mut('policies/knighting.md', '受付の停止のあいだに閉じた願い出と、2 年に 1 人までのために断った願い出は、この断った願い出に数えません。', '')],
    ['英語の断ることの行を一つ外す', mut('policies/knighting.en.md', '\n- An application in which a pledge of the form that must be ticked is not ticked.', '')],
    ['願い出ることができる人から二度との文を外す', mut('policies/knighting.md', '断った願い出のアカウントからは、二度と受けません（「参加のハードルの続き」）。', '（「参加のハードルの続き」）。')],
    ['道具の日数を変える', mut(KC, 'const PUBLISHED_DAYS = 180;', 'const PUBLISHED_DAYS = 90;')],
    ['道具の効力の日を早める', mut(KC, "const STRICT_FROM = '2026-12-15';", "const STRICT_FROM = '2026-11-24';")],
    ['道具が初めの日を数える', mut(KC, '  if (dayNo(jstDay(opened)) - dayNo(d) <= PUBLISHED_DAYS) return', '  if (dayNo(jstDay(opened)) - dayNo(d) < PUBLISHED_DAYS) return')],
    ['道具の場の一覧から arXiv の版の番号を外す', mut(KC, '|[a-z-]+(?:\\.[A-Z]{2})?\\/\\d{7})v\\d+\\/?$/ }] },', '|[a-z-]+(?:\\.[A-Z]{2})?\\/\\d{7})(?:v\\d+)?\\/?$/ }] },')],
    ['道具が場の形を見ない', mut(KC, "    add('訂正へのリンクが、前の版が残る場（叙任の規程の表）の形', venue !== null, venue || '表の場の形でない');\n", '')],
    ['道具から自分の文の印を外す', mut(KC, "  { from: STRICT_FROM, text: OWN, label: '誤りの元の文が、自分が書いて公開した文である印がある' },\n", '')],
    ['道具がアカウントの年数を一年にする', mut(KC, 'const ACCOUNT_YEARS = 2;', 'const ACCOUNT_YEARS = 1;')],
    ['道具が作られた日時をコメントに書く', mut(KC, "  result.rows.push([ACCOUNT_LABEL, p === null, p || '']);", "  result.rows.push([ACCOUNT_LABEL, p === null, (p || '') + ' ' + created]);")],
    ['道具が停止のあいだの断った願い出を数える', mut(KC, '    if (!Number.isFinite(s) || s > t || paused(p.created_at, reopen)) continue;\n    return', '    if (!Number.isFinite(s) || s > t) continue;\n    return')],
    ['道具が断った願い出の行で編集を求める', mut(KC, '  const FIXED = [INTERVAL_LABEL, ACCOUNT_LABEL, REFUSED_ROW];', '  const FIXED = [INTERVAL_LABEL, ACCOUNT_LABEL];')],
    ['道具が 2 年に 1 人を最も早い日に入れない', mut(KC, '  if (q && q > result.earliest) { result.earliest = q; result.quota = true; }', '')],
    ['道具が断った願い出の題も使う', mut(KC, 'for (const r of list) out.push({ number: r.number, created_at: r.created_at });', 'for (const r of list) out.push({ number: r.number, created_at: r.created_at, title: r.title });')],
    ['道具が users の答えの全体を返す', mut(KC, "return (j && typeof j.created_at === 'string') ? j.created_at : null;", 'return j;')],
    ['停止の前にアカウントを読む', Object.assign({}, real, { [KC]: real[KC].replace('    addAccount(result, await accountCreated(login), opened);\n', '').replace('  if (paused(opened, reopen)) {', '  addAccount(result, await accountCreated(issue.user.login), opened);\n  if (paused(opened, reopen)) {') })],
    ['様式から公開した日の欄を外す', mut(FORM, '    id: published\n', '    id: day\n')],
    ['様式の自分の文の印を先に必須にする', mut(FORM, '自分が著者に入っていれば数えます。2026-12-15 から、この印が要ります）。\n          required: false\n', '自分が著者に入っていれば数えます。2026-12-15 から、この印が要ります）。\n          required: true\n')],
    ['様式の英語の断りを外す', mut(FORM, /\n        From 2026-12-15, the correction must fix[^\n]*/, '')],
    ['名簿に 2 年の内の叙任を二行足す', mut('KNIGHTS.md', '| --- | --- | --- | --- | --- |\n', '| --- | --- | --- | --- | --- |\n| 1 | a | 2027-02-01 | x | y |\n| 2 | b | 2028-09-01 | x | y |\n')],
    ['名簿の記し方から 2 年に 1 人を外す', mut('KNIGHTS.md', '2026-12-15 から、叙任は 2 年に 1 人までです。', '')],
    ['誤りの知らせの道具の日数を変える', mut(RC, 'const ONCE_DAYS = 30;', 'const ONCE_DAYS = 14;')],
    ['誤りの知らせの道具が初めの日を数える', mut(RC, ') <= ONCE_DAYS) return', ') < ONCE_DAYS) return')],
    ['誤りの知らせの道具が 30 日の内でも ORCID を読む', mut(RC, '  if (once && V.orcidOk(id)) {', '  if (V.orcidOk(id)) {')],
    ['誤りの知らせの道具が前の知らせの題も使う', mut(RC, 'for (const x of list) out.push({ number: x.number, created_at: x.created_at });', 'for (const x of list) out.push({ number: x.number, created_at: x.created_at, title: x.title });')],
    ['誤りの知らせの決まった文が閉じると書く', mut(RC, 'issue は閉じず、人が読みます。この issue を直しても変わりません。', 'issue を閉じます。この issue を直しても変わりません。')],
    ['ラベルをそろえない', mut('.github/workflows/labels.yml', 'gh label create "one per 30 days"', 'gh label create "once a month"')],
    ['断ったのラベルを作らない', mut('.github/workflows/labels.yml', 'gh label create "断った"', 'gh label create "断"')],
    ['誤りの知らせの様式から 30 日の文を外す', mut(EY, '2026-12-15 から、誤りの知らせは、同じ GitHub のアカウントから 30 日に一件までです。', '')],
    ['求めの様式に 30 日に一件を掛ける', mut('.github/ISSUE_TEMPLATE/request.yml', '費用はかかりません。', '費用はかかりません。30 日に一件までです。')],
    ['利用規約の予告を一つ外す', mut('policies/terms.md', /\n予告：2026-12-15 から、断った叙任の願い出[^\n]*/, '')],
    ['英語の利用規約の予告の数の語を変える', mut('policies/terms.en.md', 'The five notices below were shown on', 'The four notices below were shown on')],
    ['利用規約の示した日を効力の日にする', mut('policies/terms.md', '次の五つの予告は、2026-11-24 に示したもので', '次の五つの予告は、2026-12-15 に示したもので')],
    ['利用規約の予告の年数を変える', mut('policies/terms.md', '2 年以上前に作られた GitHub のアカウントからだけ受けます', '1 年以上前に作られた GitHub のアカウントからだけ受けます')],
    ['利用規約の最終更新を戻す', mut('policies/terms.md', '最終更新：2026-11-30。', '最終更新：2026-11-23。')],
    ['個人情報の取り扱いから作られた日時の文を外す', mut('policies/privacy.md', '使うのはアカウントが作られた日時だけで、ほかは捨てます。作られた日時も残さず、コメントにも実行の記録にも書きません。本人には何も尋ねません。', '')],
    ['英語の個人情報の取り扱いから 30 日の文を外す', mut('policies/privacy.en.md', 'From 2026-12-15, a report opened on or after that day is received at most once in 30 days from the same GitHub account.', '')],
    ['個人情報の取り扱いから記録が無くなる文を外す', mut('policies/privacy.md', '本人の求めでその issue を削除したときは、記録も無くなります。', '')],
    ['国の仕組みの表から 30 日を外す', mut('INSTITUTIONS.md', '。同じアカウントから 30 日に一件まで（', '（')],
    ['英語の声明から続きの節を外す', mut('MISSION.en.md', ' So do the conditions in "Barriers to participation (continued)".', '')],
    ['紹介の頁の年数を変える', mut('PRESS.md', 'アカウントは 2 年以上前に作られたものに限り、断った', 'アカウントは 1 年以上前に作られたものに限り、断った')],
    ['王の正誤表から 30 日の文を外す', mut('ERRATA.en.md', ' From 2026-12-15, a report is received at most once in 30 days from the same GitHub account.', '')],
    ['適法性の説明の行を外す', mut('policies/legality.md', /\n- 2026-12-15 から、叙任の願い出では、訂正を公開した日も様式で受ける。[^\n]*/, '')],
    ['声明の最終更新を戻す', mut('MISSION.md', /最終更新：\d{4}-\d{2}-\d{2}。/, '最終更新：2026-11-23。')],
    ['年表から決めた者を外す', mut('README.md', '2026-11-23 に利用者が七つの条件を採ると決め、細かな定めは Claude が決めました |', '2026-11-23 に決めました |')],
    ['記録の七つの案を一つ外す', mut(AUD, '- 叙任は 2 年に 1 人までにする。\n', '')],
    ['記録の判定の数を変える', mut(AUD, '判定は、漏れ 3 件、問題なし 7 件で、合わせて 10 件です。\n\n### 効力の日\n\n立場を狭める条件は、2026-12-15（日本時間）から効きます。その日以後に開かれた issue にだけ当てます。\n利用規約', '判定は、漏れ 2 件、問題なし 8 件で、合わせて 10 件です。\n\n### 効力の日\n\n立場を狭める条件は、2026-12-15（日本時間）から効きます。その日以後に開かれた issue にだけ当てます。\n利用規約')],
    ['記録の引用を一字変える', mut(AUD, '| 「前条の規定により特定された利用目的の達成に必要な範囲を超えて、個人情報を取り扱ってはならない。」 | 断った願い出の', '| 「前条の規定により特定された利用目的の達成に必要な範囲を越えて、個人情報を取り扱ってはならない。」 | 断った願い出の')],
    ['記録の行から理由を外す', mut(AUD, '公開した規程の文を、消さずに読めるようにするためです |', '公開した規程の文を、消さずに読めるようにします |')],
    ['記録の満の日数を変える', mut(AUD, '2026-11-24 に公開すれば、満 20 日です。', '2026-11-24 に公開すれば、満 21 日です。')],
    ['記録から採らなかった細目の理由を外す', mut(AUD, '- アカウントの作られた日を、コメントに書く案。確かめに要るのは、通ったかどうかだけであるためです。', '- アカウントの作られた日を、コメントに書く案。')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-26：イタリアの法令で、授けることがどこまで罪になるか', '\n## 2026-11-26：イタリアの法令で、授けることがどこまで罪になるか')],
    ['調べた法令の行を外す', mut(AUD, '2026-11-24 の「参加の条件を七つ厳しくする」では、民法第548条の4、個人情報保護法第18条・第21条・第34条を読み直しました。\n', '')],
    ['足した文から研究のサイトへつなぐ', mut('policies/knighting.md', '運営者は、断ったアカウントの一覧を別に作りません。', '運営者は、断ったアカウントの一覧を別に作りません。https://' + SITE_R + '/')],
    ['足した文に料金を書く', mut('policies/terms.md', '予告：2026-12-15 から、受付に戻ったあとの叙任は、2 年に 1 人までとします。', '予告：2026-12-15 から、受付に戻ったあとの叙任は、2 年に 1 人までとし、料金を取ります。')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：叙任の規程（条件・数の語・日数・年数・共著・場の表の行と数の語と名・例の日・区切り方・場所の決め・日時を書く・一覧・示した日・決めた者・断ること・願い出ることができる人）・道具（日数・効力の日・初めの日・場の一覧・場の形・印・年数・日時・停止・編集・2 年・題・users の答え・読む順）・様式・名簿・誤りの知らせ（日数・初めの日・ORCID・題・決まった文・ラベル・様式・求め）・利用規約（予告・数の語・示した日・年数・最終更新）・個人情報の取り扱い・頁・年表・記録（七つの案・判定の数・引用・理由・満の日数・細目・弁護士・調べた法令）・研究の系列・料金のどれでも落ちる（'
    + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n97. IndexNow（2026-11-24）：鍵のファイル（32 桁の 16 進の名と同じ中身、配る根の site/ に一つ、build.js が作る）、ワークフロー（site/sitemap.xml を変えた main への push と手で起こすとき）、道具の所在がサイトマップの所在と同じこと、サイトマップのすべての頁を一度に送れること');
{
  /* 2026-11-24 に利用者が求め、Claude が書いた。IndexNow は鍵のファイルを、所在の根で、中身も鍵そのものとして読む。
   * Vercel は site/ を根にして配る（tools/live.json の dir）。site/ は build.js が作るたびに消すので、鍵のファイルも build.js が作る。
   * Google は IndexNow を読まず、robots.txt が示すサイトマップを読む。README にそう書く。 */
  const I = require('../tools/indexnow.js');
  const WF = '.github/workflows/indexnow.yml', JS = 'tools/indexnow.js';
  const GOOGLE = 'Google は IndexNow を読まず、robots.txt が示すサイトマップを読みます。';
  const top = fs.readdirSync(path.join(ROOT, 'site'), { withFileTypes: true });
  const real = {
    root: top.filter((e) => e.isFile()).map((e) => e.name).sort(),
    nested: walk(path.join(ROOT, 'site')).filter((f) => f.includes('/') && /(^|\/)[0-9a-f]{32}\.txt$/.test(f)),
    keys: Object.fromEntries(top.filter((e) => e.isFile() && /^[0-9a-f]{32}\.txt$/.test(e.name)).map((e) => [e.name, read('site/' + e.name)])),
    build: B.INDEXNOW_KEY, wf: fs.existsSync(path.join(ROOT, WF)) ? read(WF) : null, js: read(JS),
    robots: read('site/robots.txt'), sitemap: read('site/sitemap.xml'), live: read('tools/live.json'), readme: read('README.md'),
  };
  function verdict(x) {
    const bad = [];
    const names = x.root.filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
    if (names.length !== 1) bad.push('site/ の根の 32 桁の名の鍵のファイルが ' + names.length + ' 件');
    if (x.nested.length) bad.push('鍵の形のファイルが根の外にある：' + x.nested.join(', '));
    const k = (names[0] || '').slice(0, -4);
    if (names.length === 1 && x.keys[names[0]] !== k) bad.push('鍵のファイルの中身が名と違う');
    if (k !== x.build) bad.push('鍵のファイルが build.js の INDEXNOW_KEY と違う');
    let live = null;
    try { live = JSON.parse(x.live); } catch (e) { live = null; }
    if (!live || live.dir !== 'site' || (live.exclude || []).some((p) => p === names[0] || p === '*.txt')) bad.push('配る根（tools/live.json の dir）が site/ でないか、鍵のファイルを照合から外す');
    const w = x.wf || '';
    if (!x.wf) bad.push(WF + ' が無い');
    else {
      if (!/\non:\n {2}push:\n {4}branches: \[main\]\n {4}paths: \[site\/sitemap\.xml\]\n {2}workflow_dispatch:\n {4}inputs:\n {6}all:\n/.test(w)) bad.push('ワークフローが site/sitemap.xml を変えた main への push と、all を持つ手の起こしで動かない');
      if (!/\n {6}- run: node tools\/indexnow\.js\n {8}env:\n {10}BEFORE: \$\{\{ github\.event\.before \}\}\n {10}ALL: \$\{\{ inputs\.all \}\}\n/.test(w)) bad.push('ワークフローが tools/indexnow.js を BEFORE と ALL で走らせない');
      if (!/fetch-depth: 0/.test(w)) bad.push('ワークフローが前のサイトマップを履歴から読めない');
    }
    if (!/path\.join\(SITE, 'sitemap\.xml'\)/.test(x.js) || !/':site\/sitemap\.xml'/.test(x.js) || !/const SITE = path\.join\(ROOT, 'site'\);/.test(x.js)) bad.push('道具が site/sitemap.xml を読まない');
    const base = (/\nconst BASE = '([^']+)';\n/.exec(x.js) || [])[1] || '';
    const sm = (/^Sitemap: (\S+)$/m.exec(x.robots) || [])[1] || '';
    const locs = [...x.sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    let host = null;
    try { host = new URL(base).host; } catch (e) { host = null; }
    if (!host || base !== new URL(base).origin + '/' || sm !== base + 'sitemap.xml' || !locs.length || locs.some((u) => !u.startsWith(base))) bad.push('道具の所在（' + base + '）が、robots.txt の示すサイトマップとその頁の所在と違う');
    if (base !== B.BASE) bad.push('道具の所在が build.js の所在と違う');
    if (!x.readme.includes(GOOGLE)) bad.push('README に Google のことが無い');
    return bad;
  }
  const bad = verdict(real);
  ok('鍵のファイル（site/' + real.build + '.txt）は 32 桁の 16 進の名と同じ中身で、配る根の site/ に一つだけあり、build.js が作る。' + WF + ' が site/sitemap.xml を見て、道具の所在がサイトマップの所在（' + I.BASE + '）と同じ。README が Google のことを書く',
    bad.length === 0, bad.join(' / '));
  /* すべての頁を送るとき、サイトマップの頁を一つも落とさず、一度の求めに収める。IndexNow が一度に受けるのは 10,000 件まで。 */
  const locs = [...real.sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const all = I.urls(real.sitemap, '', true), reqs = I.requests(all, I.key());
  ok('すべての頁を送るとき、サイトマップの ' + locs.length + ' 頁をそのまま、' + reqs.length + ' 度の求めで送る（一度に ' + I.MAX + ' 件まで）。鍵と所在は鍵のファイルを指す',
    I.key() === real.build && JSON.stringify(all) === JSON.stringify(locs) && reqs.length === Math.ceil(locs.length / I.MAX) && reqs.length >= 1 && reqs.every((q) => q.urlList.length <= I.MAX && q.host === 'nusquama.vercel.app' && q.key === real.build && q.keyLocation === I.BASE + real.build + '.txt')
    && JSON.stringify(reqs.flatMap((q) => q.urlList)) === JSON.stringify(locs));
  const many = Array.from({ length: I.MAX * 2 + 1 }, (_, i) => I.BASE + 'p' + i + '.html');
  const split = I.requests(many, real.build);
  const was = real.sitemap.replace('  <url><loc>' + I.BASE + 'knights.html</loc></url>\n', '');
  ok('送る頁の数え方：' + (I.MAX * 2 + 1) + ' 件は 3 度に分け、変わらなければ何も送らず、新しい頁と消えた頁だけを送る',
    split.length === 3 && split.map((q) => q.urlList.length).join() === [I.MAX, I.MAX, 1].join() && I.urls(real.sitemap, real.sitemap, false).length === 0
    && I.urls(real.sitemap, was, false).join() === I.BASE + 'knights.html' && I.urls(was, real.sitemap, false).join() === I.BASE + 'knights.html');
  const K = real.build, keyName = K + '.txt';
  const mut = (f, v) => Object.assign({}, real, { [f]: v });
  const breaks = [
    ['鍵のファイルの中身に改行を足す', mut('keys', { [keyName]: K + '\n' })],
    ['鍵のファイルの中身を別の鍵にする', mut('keys', { [keyName]: 'f'.repeat(32) })],
    ['鍵のファイルの名を 31 桁にする', Object.assign({}, real, { root: real.root.filter((f) => f !== keyName).concat([K.slice(1) + '.txt']), keys: {} })],
    ['鍵のファイルを根の外に移す', Object.assign({}, real, { root: real.root.filter((f) => f !== keyName), nested: ['.well-known/' + keyName], keys: {} })],
    ['鍵のファイルを二つ置く', Object.assign({}, real, { root: real.root.concat(['0'.repeat(32) + '.txt']), keys: Object.assign({}, real.keys, { ['0'.repeat(32) + '.txt']: '0'.repeat(32) }) })],
    ['build.js の鍵を変える', mut('build', 'e'.repeat(32))],
    ['配る根を変える', mut('live', real.live.replace('"dir": "site"', '"dir": "."'))],
    ['鍵のファイルを照合から外す', mut('live', real.live.replace('"exclude": ["vercel.json"]', '"exclude": ["vercel.json", "*.txt"]'))],
    ['ワークフローを消す', mut('wf', null)],
    ['ワークフローが根のサイトマップを見る', mut('wf', (real.wf || '').replace('paths: [site/sitemap.xml]', 'paths: [sitemap.xml]'))],
    ['ワークフローが main 以外の枝で動く', mut('wf', (real.wf || '').replace('branches: [main]', "branches: ['**']"))],
    ['ワークフローが手の起こしの all を持たない', mut('wf', (real.wf || '').replace('      all:\n', '      every:\n'))],
    ['ワークフローが別の道具を走らせる', mut('wf', (real.wf || '').replace('run: node tools/indexnow.js', 'run: node verification/indexnow.js'))],
    ['ワークフローが ALL を渡さない', mut('wf', (real.wf || '').replace('          ALL: ${{ inputs.all }}\n', ''))],
    ['道具が根のサイトマップを読む', mut('js', real.js.replace("path.join(SITE, 'sitemap.xml')", "path.join(ROOT, 'sitemap.xml')"))],
    ['道具が履歴から根のサイトマップを読む', mut('js', real.js.replace("':site/sitemap.xml'", "':sitemap.xml'"))],
    ['道具の所在を別のサイトにする', mut('js', real.js.replace("const BASE = 'https://nusquama.vercel.app/';", "const BASE = 'https://example.vercel.app/';"))],
    ['道具の所在から終わりの / を外す', mut('js', real.js.replace("const BASE = 'https://nusquama.vercel.app/';", "const BASE = 'https://nusquama.vercel.app';"))],
    ['サイトマップの所在を別のサイトにする', mut('sitemap', real.sitemap.replace('<loc>' + I.BASE + 'knights.html', '<loc>https://example.org/knights.html'))],
    ['robots.txt が別のサイトマップを示す', mut('robots', real.robots.replace('Sitemap: ' + I.BASE + 'sitemap.xml', 'Sitemap: https://example.org/sitemap.xml'))],
    ['README から Google のことを外す', mut('readme', real.readme.replace(GOOGLE, ''))],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：鍵のファイル（中身・名・所在・数・build.js の鍵・配る根・照合）・ワークフロー（無い・サイトマップ・枝・all・道具・ALL）・道具（サイトマップ・履歴・所在・終わりの /）・サイトマップ・robots.txt・README のどれでも落ちる（'
    + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n98. Internet Archive の写し（2026-11-24）：手で起こすときだけ動き、読むだけの権限で、site/sitemap.xml の頁のうち、全文を読んで確かめた頁で、文が変わらず、人の名を持たず、robots.txt が閉じない頁だけを頼み、その日の写しを確かめる');
{
  /* 2026-11-24 に利用者が求め、Claude が書いた。写しはこちらから消せない。だから頼む頁を許す側で決め（tools/wayback.json の read）、
   * 騎士の名簿と、存命かもしれない個人の名を挙げる頁は、外す側にも置く。名簿に騎士が載れば、その名を持つ頁はひとりでに外れる。 */
  const W = require('../tools/wayback.js');
  const WF = '.github/workflows/wayback.yml', JS = 'tools/wayback.js', CONF = 'tools/wayback.json';
  const SAY = 'Internet Archive に、頁の写しを頼みます（`tools/wayback.js`）。';
  const r0 = W.real();
  const real = Object.assign({}, r0, { wf: fs.existsSync(path.join(ROOT, WF)) ? read(WF) : null, js: read(JS), readme: read('README.md') });
  const MUST_OUT = ['knights.html', 'knights.en.html'];
  function verdict(x) {
    const bad = [];
    const w = x.wf || '';
    if (!x.wf) bad.push(WF + ' が無い');
    else {
      if (!/\non:\n {2}workflow_dispatch:\n {4}inputs:\n {6}offset:\n[\s\S]*\n {6}limit:\n[\s\S]*?\n\npermissions:\n {2}contents: read\n\njobs:\n/.test(w)) bad.push('ワークフローが手で起こすときだけ（offset と limit）でないか、読むだけの権限でない');
      if (/\n {2}(push|schedule|pull_request|issues|workflow_run|pull_request_target):/.test(w) || /: write\b/.test(w)) bad.push('ワークフローが手のほかで動くか、書く権限を持つ');
      if (!/\n {4}timeout-minutes: (\d+)\n/.test(w) || Number(/\n {4}timeout-minutes: (\d+)\n/.exec(w)[1]) > 60) bad.push('ワークフローの時間の上限が 60 分を超えるか無い');
      if (!/\n {6}- run: node tools\/wayback\.js\n {8}env:\n {10}OFFSET: \$\{\{ inputs\.offset \}\}\n {10}LIMIT: \$\{\{ inputs\.limit \}\}\n/.test(w)) bad.push('ワークフローが tools/wayback.js を offset と limit で走らせない');
      if (!w.includes('https://web.archive.org/save/')) bad.push('ワークフローが頼む先を書かない（横断の見張りが拾えない）');
      if (!/persist-credentials: false/.test(w)) bad.push('checkout が鍵を残す');
    }
    const js = x.js;
    if (!/fs\.readFileSync\(path\.join\(SITE, 'sitemap\.xml'\)/.test(js) || !/const SITE = path\.join\(ROOT, 'site'\);/.test(js)) bad.push('道具が site/sitemap.xml を読まない');
    if (!/const BASE = 'https:\/\/nusquama\.vercel\.app\/';/.test(js)) bad.push('道具の所在がこのサイトでない');
    if (!/const AVAILABLE = 'https:\/\/archive\.org\/wayback\/available';/.test(js) || !/String\(c\.timestamp\)\.startsWith\(day\)/.test(js) || !/\(s \? done : wait\)\.push/.test(js) || !/const RECHECK_S = \[60, 120, 180\];/.test(js) || !/missing\.push\(\.\.\.wait\);/.test(js) || !/if \(missing\.length\) throw new Error/.test(js)) bad.push('道具が、その日の写しを確かめず、見えないものがあっても落ちない');
    if (!/const BACKOFF_S = \[0, 60, 180\];/.test(js) || !/r\.status !== 429/.test(js) || !/const GAP_S = 20;/.test(js)) bad.push('道具が 429 で待たないか、間をあけない');
    if (!/robots: fs\.readFileSync\(path\.join\(SITE, 'robots\.txt'\)/.test(js) || !/const shut = disallowed\(x\.robots\);/.test(js)) bad.push('道具が robots.txt を読まない');
    if (!/const go = all\.filter\(\(p\) => !p\.why\.length\);/.test(js)) bad.push('道具が外す理由のある頁も頼む');
    const c = x.conf || {};
    const ex = c.exclude || {}, rd = c.read || {};
    for (const f of MUST_OUT) if (!ex[f] || f in rd) bad.push(f + ' を外していない');
    for (const f of Object.keys(rd)) {
      if (f in ex) bad.push('読んだ頁と外す頁の両方にある：' + f);
      if (!/^[0-9a-f]{64}$/.test(rd[f])) bad.push('読んだ頁の値の形：' + f);
    }
    if (!Object.values(ex).every((v) => typeof v === 'string' && v.length >= 10)) bad.push('外す頁に理由が無い');
    const plan = W.plan(x), go = plan.filter((p) => !p.why.length);
    const names = (c.names || []).concat(x.knights);
    for (const p of go) {
      const t = x.pages[p.file] || '';
      if (!(p.file in rd) || rd[p.file] !== W.sha(W.text(t))) bad.push('読んでいないか、文の変わった頁を頼む：' + p.file);
      if (names.some((n) => t.includes(n)) || MUST_OUT.includes(p.file) || p.file in ex) bad.push('外す頁を頼む：' + p.file);
    }
    for (const [f] of Object.entries(x.pages)) if (names.some((n) => (x.pages[f] || '').includes(n)) && go.some((p) => p.file === f)) bad.push('人の名を持つ頁を頼む：' + f);
    if (!(c.names || []).length) bad.push('外す名が無い');
    if (!x.readme.includes(SAY)) bad.push('README に写しのことが無い');
    return bad;
  }
  const bad = verdict(real);
  const plan = W.plan(real), go = plan.filter((p) => !p.why.length);
  ok('ワークフローは手で起こすときだけ、読むだけの権限で動き、道具は site/sitemap.xml の ' + plan.length + ' 頁のうち、読んで確かめた ' + go.length + ' 頁だけを頼み、その日の写しを確かめる。騎士の名簿と、外す名（' + (real.conf.names || []).join('、') + '）を持つ頁は頼まない',
    bad.length === 0 && go.length > 0, bad.join(' / '));
  /* 道具の決め方を、見本で確かめる。名簿に騎士が載る、頼む頁に名が入る、robots.txt が閉じる、文が変わる。 */
  const first = go[0] ? go[0].file : 'index.html';
  const withPage = (f, html, rehash) => Object.assign({}, real, { pages: Object.assign({}, real.pages, { [f]: html }), conf: rehash ? Object.assign({}, real.conf, { read: Object.assign({}, real.conf.read, { [f]: W.sha(W.text(html)) }) }) : real.conf });
  const goes = (x, f) => W.plan(x).some((p) => p.file === f && !p.why.length);
  const knight = 'reader-one';
  const sims = [
    ['名簿に騎士が載れば、その名を持つ頁を頼まない', !goes(Object.assign(withPage(first, real.pages[first].replace('</main>', '<p>' + knight + '</p></main>'), true), { knights: [knight] }), first)],
    ['外す名を、読み直した頁に足しても頼まない', !goes(withPage(first, real.pages[first].replace('</main>', '<p>' + real.conf.names[0] + '</p></main>'), true), first)],
    ['ほかの GitHub のアカウントへのリンクを持つ頁を頼まない', !goes(withPage(first, real.pages[first].replace('</main>', '<a href="https://github.com/someone">x</a></main>'), true), first)],
    ['メールアドレスの形を持つ頁を頼まない', !goes(withPage(first, real.pages[first].replace('</main>', '<p>' + 'a' + '@' + 'example.org</p></main>'), true), first)],
    ['読んだときから文が変わった頁を頼まない', !goes(withPage(first, real.pages[first].replace('</main>', '<p>足した文。</p></main>'), false), first)],
    ['robots.txt が閉じる頁を頼まない', !goes(Object.assign({}, real, { robots: real.robots.replace('Allow: /\n', 'Allow: /\nDisallow: /' + (first === 'index.html' ? '' : first) + '\n') }), first)],
    ['見た目だけを変えた頁は、読み直さずに頼む', goes(withPage(first, real.pages[first].replace('<style>', '<style>.x{}'), false), first)],
  ];
  const failedSims = sims.filter(([, y]) => !y).map(([k]) => k);
  ok('道具の決め方：' + sims.map(([k]) => k).join('・'), failedSims.length === 0, failedSims.join(' / '));
  const mut = (k, v) => Object.assign({}, real, { [k]: v });
  const conf = (fn) => { const c = JSON.parse(JSON.stringify(real.conf)); fn(c); return mut('conf', c); };
  const knHash = W.sha(W.text(real.pages['knights.html'] || ''));
  const erHash = W.sha(W.text(real.pages['errata.html'] || ''));
  const breaks = [
    ['ワークフローを消す', mut('wf', null)],
    ['push でも動かす', mut('wf', (real.wf || '').replace('on:\n  workflow_dispatch:\n', 'on:\n  push:\n    branches: [main]\n  workflow_dispatch:\n'))],
    ['定期にも動かす', mut('wf', (real.wf || '').replace('\npermissions:', "  schedule:\n    - cron: '17 3 * * 1'\n\npermissions:"))],
    ['書く権限を持たせる', mut('wf', (real.wf || '').replace('permissions:\n  contents: read\n', 'permissions:\n  contents: write\n'))],
    ['時間の上限を 90 分にする', mut('wf', (real.wf || '').replace('timeout-minutes: 60', 'timeout-minutes: 90'))],
    ['offset を渡さない', mut('wf', (real.wf || '').replace('          OFFSET: ${{ inputs.offset }}\n', ''))],
    ['道具が根のサイトマップを読む', mut('js', real.js.replace("fs.readFileSync(path.join(SITE, 'sitemap.xml')", "fs.readFileSync(path.join(ROOT, 'sitemap.xml')"))],
    ['道具がその日の写しを確かめない', mut('js', real.js.replace('String(c.timestamp).startsWith(day)', 'true'))],
    ['道具が見えないものがあっても落ちない', mut('js', real.js.replace('if (missing.length) throw new Error', 'if (false) throw new Error'))],
    ['道具が終わりに見直さない', mut('js', real.js.replace('const RECHECK_S = [60, 120, 180];', 'const RECHECK_S = [];'))],
    ['道具が見直しても見えない頁を落とさない', mut('js', real.js.replace('missing.push(...wait);', ''))],
    ['道具が 429 で待たない', mut('js', real.js.replace('const BACKOFF_S = [0, 60, 180];', 'const BACKOFF_S = [0];'))],
    ['道具が robots.txt を見ない', mut('js', real.js.replace('const shut = disallowed(x.robots);', 'const shut = [];'))],
    ['道具が理由のある頁も頼む', mut('js', real.js.replace('const go = all.filter((p) => !p.why.length);', 'const go = all;'))],
    ['名簿を外す頁から外す', conf((c) => { delete c.exclude['knights.html']; })],
    ['英語の名簿を読んだ頁に足す', conf((c) => { delete c.exclude['knights.en.html']; c.read['knights.en.html'] = W.sha(W.text(real.pages['knights.en.html'] || '')); })],
    ['名簿を、外す頁に置いたまま読んだ頁にも足す', conf((c) => { c.read['knights.html'] = knHash; })],
    ['外す名を空にし、名を挙げる頁を読んだ頁に足す', conf((c) => { c.names = []; delete c.exclude['errata.html']; c.read['errata.html'] = erHash; })],
    ['外す頁の理由を消す', conf((c) => { c.exclude['errata/1.html'] = ''; })],
    ['README から写しのことを外す', mut('readme', real.readme.replace(SAY, ''))],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：ワークフロー（無い・push・定期・書く権限・時間・offset）・道具（サイトマップ・その日の写し・落ちること・終わりの見直し・見直しても見えない頁・429・robots.txt・理由のある頁）・外す頁（名簿・英語の名簿・両方・外す名・理由）・README のどれでも落ちる（'
    + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n99. イタリアの法令で授けることがどこまで罪になるか（2026-11-26）：適法性の説明の節と数（日本語と英語）、受付に戻すときの確かめの行、オンラインで行うこと、2026-12-15 から日本の国籍を持つ人に限ること（様式・受付のコード・規程・予告・個人情報の取り扱い・声明・紹介・国の仕組み・年表）、授けるほかのものの洗い出し、記録の表と数');
{
  /* 2026-11-26 に利用者が求め、Claude が書いた。日本の国籍を持つ人に限ることは、同じ日に利用者が決め、細かな定めは Claude が決めた
   * （点検の記録「2026-11-26：イタリアの法令で、授けることがどこまで罪になるか」）。
   * 受付に戻す決めは、点検の記録に「イタリアの法令が叙任に及ばないことの確かめ」の行があるときだけ効く。その行がないあいだは、
   * 受付のコードの REOPEN は null のままで、様式は issue の様式の一覧のどこにも（名を替えても）なく、受付の停止の文は弱められない。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-26：イタリアの法令で、授けることがどこまで罪になるか\n';
  const FROM = '2026-12-15', SHOWN = '2026-11-26', TPL = '.github/ISSUE_TEMPLATE';
  const NREAD = 72;
  const LABEL_JA = '日本の国籍を持っています（日本の国籍と重ねてイタリアや「外国の称号を縛る国」の国籍を持つ人は願い出られません。' + FROM + ' から、この印が要ります）。';
  const LABEL_EN = 'I hold Japanese nationality (a person who also holds Italian nationality, or the nationality of a country under "Countries that restrict foreign titles", may not apply; this box is required from ' + FROM + ').';
  const files = ['tools/knighting.js', 'tools/knighting-form.yml', 'policies/knighting.md', 'policies/knighting.en.md', 'policies/terms.md', 'policies/terms.en.md', 'policies/legality.md', 'policies/legality.en.md',
    'policies/privacy.md', 'policies/privacy.en.md', 'INSTITUTIONS.md', 'INSTITUTIONS.en.md', 'MISSION.md', 'MISSION.en.md', 'PRESS.md', 'PRESS.en.md', 'README.md', 'KNIGHTS.md', AUD,
    'verification/sources.json', 'verification/sources-raw.json', 'verification/statutes-texts.json'];
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  real.__tpl = Object.fromEntries(fs.readdirSync(path.join(ROOT, TPL)).map((f) => [f, read(TPL + '/' + f)]));
  const load = (src) => { const m = { exports: {} }; new Function('module', 'exports', 'require', '__dirname', '__filename', String(src).replace(/^#![^\n]*/, ''))(m, m.exports, require, path.join(ROOT, 'tools'), path.join(ROOT, 'tools', 'knighting.js')); return m.exports; };
  const sec = (t, h, lv = '## ') => { const i = String(t).indexOf('\n' + lv + h + '\n'); if (i < 0) return ''; const j = String(t).indexOf('\n' + lv, i + lv.length + 1); const k = String(t).indexOf('\n## ', i + lv.length + 1); const e = [j, k].filter((n) => n > 0); return String(t).slice(i, e.length ? Math.min(...e) : undefined); };
  const cells = (l) => l.replace(/^\| | \|$/g, '').split(' | ');
  const KINDS99 = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
  function verdict(x) {
    const bad = [];
    const need = (f, t, list) => list.forEach((s) => { if (!String(t).includes(s)) bad.push(f + '：' + s.slice(0, 36)); });
    let K, P, R, TX;
    try { K = load(x['tools/knighting.js']); P = JSON.parse(x['verification/sources.json']).sources; R = JSON.parse(x['verification/sources-raw.json']).sources; TX = JSON.parse(x['verification/statutes-texts.json']); } catch (e) { return ['読めない：' + e.message]; }
    const knights = String(x['KNIGHTS.md']).split('\n').filter((l) => /^\| \d+ \| /.test(l)).length;
    /* 一、受付に戻すときの確かめ。 */
    if (K.FINDING !== 'イタリアの法令が叙任に及ばないことの確かめ' || JSON.stringify(K.FINDING_POINTS) !== JSON.stringify(['刑法典第7条第5号', '刑法典第7条第1号', '刑法典第8条', '刑法典第6条', 'オンライン', '日本の国籍'])) bad.push('確かめの行の名か点');
    if (!Array.isArray(K.READ_UNSETTLED) || K.READ_UNSETTLED.length !== NREAD || !K.READ_UNSETTLED.every((k) => k in P)) bad.push('2026-11-26 までに読んだ出典の一覧（' + NREAD + '）が、一次資料の表とそろわない');
    const ital = Object.keys(P).filter((k) => /^イタリア|欧州逮捕状/.test(k));
    if (!ital.every((k) => (K.READ_UNSETTLED || []).includes(k) || !(k in JSON.parse(real['verification/sources.json']).sources))) bad.push('読んだイタリアの出典が、まだ読んでいない出典として数えられる');
    const found = typeof K.findingProblem === 'function' ? K.findingProblem(x[AUD], P) === null : true;
    if (!found) {
      if (K.REOPEN !== null) bad.push('確かめの行がないのに、受付に戻す決めがある');
      for (const [f, t] of Object.entries(x.__tpl)) if (/^name: 叙任の願い出$/m.test(t) || /^labels: \[[^\]]*"叙任"/m.test(t) || [K.ABROAD, K.JAPANESE, K.NATIONALITY].some((o) => t.includes(o))) bad.push('確かめの行がないのに、叙任の願い出の様式が issue の様式の一覧にある：' + f);
    }
    const NEW = '試しの新しい出典', SRC = Object.assign({}, P, { [NEW]: { quote: '試し' } });
    const BACK = '| 試しの行 | なし | 2026-12-20 に受付に戻す | なし | 問題なし | なし |', TRIAL = { at: '2026-12-20T00:00:00+09:00', record: '試しの行' };
    const FIND = (law, kind, extra) => '| イタリアの法令が叙任に及ばないことの確かめ | ' + law + ' | 刑法典第7条第5号・刑法典第7条第1号・刑法典第8条・刑法典第6条' + (extra || '') + ' | オンラインで日本の国籍の人に授けること | ' + kind + ' | 試し |';
    const rp = (rows, src = SRC) => K.reopenProblem(TRIAL, x[AUD] + '\n' + rows.join('\n') + '\n', src);
    if (rp([BACK, FIND(NEW, '問題なし')]) !== null) bad.push('整った確かめの行で、受付に戻れない');
    const shut = [['確かめの行がない', [BACK]], ['判定が根拠不足', [BACK, FIND(NEW, '根拠不足')]], ['読んだ出典だけを挙げる', [BACK, FIND('イタリア 刑法典 第7条第5号', '問題なし')]],
      ['表にない出典だけを挙げる', [BACK, FIND('どこにもない出典', '問題なし')]], ['オンラインを書かない', [BACK, FIND(NEW, '問題なし').replace('オンラインで', '')]],
      ['日本の国籍を書かない', [BACK, FIND(NEW, '問題なし').replace('日本の国籍の人に', '')]], ['第 8 条を書かない', [BACK, FIND(NEW, '問題なし').replace('・刑法典第8条', '')]]];
    for (const [name, rows] of shut) if (rp(rows) === null) bad.push('受付に戻れてしまう：' + name);
    const kp = sec(x['policies/knighting.md'], '受付の停止'), ke = sec(x['policies/knighting.en.md'], 'Pause in receiving applications');
    const lockJa = ['2026-11-26 から、受付に戻すには、点検の記録の表に「イタリアの法令が叙任に及ばないことの確かめ」の行が要ります。', 'その行は、次の四つの点のすべてについて、叙任に及ばないことを確かめたものでなければなりません。',
      '1. イタリアの 1951 年法律第 178 号第 8 条の授けた者の罰が、刑法典第 7 条第 5 号によって、日本にいる運営者が日本にいる日本の国籍の人に授けることに及ばないこと。', '2. 刑法典第 7 条第 1 号と第 8 条（国家の人格に対する罪と、政治上の罪）が、授けることに及ばないこと。',
      '3. 叙任の規程・願い出の issue・名簿がオンラインにあり、イタリアから読めることが、刑法典第 6 条の行いの一部や結果に当たらないこと。', '4. 1 から 3 を確かめた一次の出典に、2026-11-26 までに読んでこの点を決めなかった出典のほかのものが、一つ以上あること。',
      'この行がないあいだは、受付の道具（`tools/knighting.js`）は受付に戻らず、検査（`verification/check.js`）は、様式が issue の様式の一覧に戻ったときや、この節の文が弱められたときに落ちます。', '呼び名や形を替えても、この行は要ります。',
      '2026-11-26 の時点で、これまでに叙任した人は ' + knights + ' 人で、騎士の名簿に騎士はいません。', '受付に戻る日は決めていません。', '日付が来ただけでは、受付に戻りません。'];
    const lockEn = ['From 2026-11-26, reopening requires a row "イタリアの法令が叙任に及ばないことの確かめ" (Check that Italian law does not reach knighting) in the table of the legal review.', 'That row must have confirmed, for every one of the following four points, that the law does not reach knighting.',
      '1. That the penalty for conferring in Article 8 of Italy\'s Law No. 178 of 1951 does not reach, through Article 7, item 5 of the Penal Code, a conferral by the operator in Japan on a person of Japanese nationality in Japan.',
      '3. That the rules on knighting, the application issues and the roll being online and readable from Italy is not part of the act, or its result, under Article 6 of the Penal Code.',
      'While this row is absent, the intake tool (`tools/knighting.js`) does not reopen', 'The row is required even if the name or the form of knighting is changed.', 'On 2026-11-26, the number of people ever knighted is ' + knights + ', and there is no knight on the roll.', 'no date for reopening has been set', 'Applications do not reopen merely because a date arrives.'];
    need('叙任の規程', kp, lockJa); need('英語の叙任の規程', ke, lockEn);
    const four = (t, head) => { const i = t.indexOf(head); return i < 0 ? -1 : t.slice(i).split('\n\n')[1].split('\n').filter((l) => /^\d\. /.test(l)).length; };
    if (four(kp, 'その行は、次の四つの点') !== 4 || four(ke, 'That row must have confirmed, for every one of the following four points') !== 4) bad.push('確かめの点の数が「四つ」と違う');
    if (knights !== 0 && /これまでに叙任した人は 0 人/.test(x['policies/legality.md'])) bad.push('叙任した人の数');
    /* 二、オンラインで行うこと（日本語と英語）。 */
    need('叙任の規程「叙任とは」', sec(x['policies/knighting.md'], '叙任とは'), ['記録と騎士の名簿は、オンラインで行います。叙任したことは、リポジトリとサイトの騎士の名簿と官報に記します。', '2026-11-30 から、叙任の願い出を GitHub の issue では受けません（「issue での願い出を閉じる」）。', '受付に戻ったあとは、運営者とオンラインの外で合法的な接点のある人だけを叙任します（「リアルで合法的な接点」）。', '受付に戻ったあとは、叙任は、日本の国内で会って話をする確かめの場で、運営者が騎士の呼び名を口で贈る形で行います（「会って話をする確かめ」）。会った場の外では、叙任しません。', '叙任の式典はしません。書状・記章・証書などの物を、渡さず、送りません。会った場でも、何も渡さず、何も受け取りません。', '受付を止めているあいだは、叙任をしません。会った場で叙任する形が効力を生じるのは、受付に戻る日と 2026-12-15 の、遅いほうの日です。', 'ヌスクァマが人に贈るのは、騎士の呼び名だけです。ほかの称号・位・勲章・記章・証書・国籍は、名や形を替えても贈りません。']);
    need('英語の叙任の規程', sec(x['policies/knighting.en.md'], 'What knighting is'), ['Records and the roll of knights are done online. A knighting is recorded on the roll of knights in the repository and on the site, and in the gazette.', 'From 2026-11-30, applications for knighting are not received in GitHub issues ("Applications in issues are closed").', 'After applications reopen, only people who have a lawful connection with the operator outside the internet are knighted ("A real, lawful connection").', 'After applications reopen, knighting is done at the meeting of "Meeting and talking in person" in Japan, by the operator giving the name of knight by word of mouth', 'No one is knighted outside the meeting.', 'There is no knighting ceremony. No letter, insignia, certificate or other object is handed over or sent. At the meeting too, nothing is handed over and nothing is received.', 'While applications are paused, no one is knighted.', 'What Nusquama gives to people is only the name of knight. No other title, rank, decoration, insignia, certificate or nationality is given, under whatever name or form.']);
    need('利用規約', sec(x['policies/terms.md'], '称号の扱い'), ['記録と騎士の名簿は、オンラインで行います。2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとは、叙任は、日本の国内で会って話をする確かめの場で、運営者が騎士の呼び名を口で贈る形で行います。叙任の式典はせず、書状・記章・証書などの物を渡さず、送りません', '受付を止めているあいだは、叙任をしません。']);
    need('英語の利用規約', sec(x['policies/terms.en.md'], 'Titles'), ['Records and the roll of knights are done online. From 2026-11-30, applications for knighting are not received in GitHub issues. After applications reopen, knighting is done at the meeting of "Meeting and talking in person" in Japan, by the operator giving the name of knight by word of mouth. There is no knighting ceremony, and no letter, insignia, certificate or other object is handed over or sent', 'While applications are paused, no one is knighted.']);
    need('適法性の説明', x['policies/legality.md'], ['- 記録と騎士の名簿は、オンラインで行う。2026-11-30 から、叙任の願い出を GitHub の issue では受けない。受付に戻ったあとは、叙任は、日本の国内の人目のある公共の場所で会って話をする確かめの場で、運営者が騎士の呼び名を口で贈る形で行う。叙任の式典はせず、書状・記章・証書などの物を渡さず、送らない', '- これまでに叙任した人は ' + knights + ' 人で、騎士の名簿に騎士はいない。']);
    need('英語の適法性の説明', x['policies/legality.en.md'], ['- Records and the roll of knights are done online. From 2026-11-30, applications for knighting are not received in GitHub issues. After applications reopen, knighting is done at the meeting of "Meeting and talking in person", in a public place in Japan where other people are around, by the operator giving the name of knight by word of mouth. There is no knighting ceremony, and no letter, insignia, certificate or other object is handed over or sent', '- The number of people ever knighted is ' + knights + ', and there is no knight on the roll.']);
    need('国の仕組み', sec(x['INSTITUTIONS.md'], '叙任の形'), ['記録と騎士の名簿は、オンラインで行います。叙任したことは、[騎士の名簿](KNIGHTS.md)と官報に記します。', '2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとは、運営者とオンラインの外で合法的な接点のある人だけを、運営者の側で確かめて叙任します', '受付に戻ったあとは、叙任は、日本の国内で会って話をする確かめの場で、運営者が騎士の呼び名を口で贈る形で行います', '叙任の式典はしません。書状・徽章・証書などの物を、渡さず、送りません。', '2026-12-15 から、叙任を願い出ることができるのは、日本の国籍を持つ人に限ります']);
    need('英語の国の仕組み', sec(x['INSTITUTIONS.en.md'], 'The form of knighting'), ['Records and the roll of knights are done online. A knighting is recorded on the [roll of knights](KNIGHTS.en.md) and in the gazette.', 'From 2026-11-30, applications for knighting are not received in GitHub issues. After applications reopen, only people who have a lawful connection with the operator outside the internet are knighted, after checks on the operator\'s side', 'After applications reopen, knighting is done at the meeting of "Meeting and talking in person" in Japan, by the operator giving the name of knight by word of mouth', 'There is no knighting ceremony. No letter, badge, certificate or other object is handed over or sent.', 'From 2026-12-15, only people who hold Japanese nationality may apply for knighting']);
    need('国の仕組みの十年の見通し', sec(x['INSTITUTIONS.md'], '十年の見通し'), ['- 2026-12-15 から、日本の国籍を持たない人の願い出は受けません。', '- 記録と騎士の名簿を、オンラインの外で行いません。', '- 叙任の願い出を、GitHub の issue では受けません。', '- 運営者とオンラインの外で合法的な接点の無い人を、叙任しません。', '- 叙任を、会って話をする確かめの場の外で行いません。']);
    need('英語の十年の見通し', sec(x['INSTITUTIONS.en.md'], 'Ten years ahead'), ['- From 2026-12-15, applications from people who do not hold Japanese nationality will not be accepted.', '- Records and the roll of knights will not be done outside the online form.', '- Applications for knighting will not be received in GitHub issues.', '- No one without a lawful connection with the operator outside the internet will be knighted.', '- Knighting will not be done outside the meeting of "Meeting and talking in person".']);
    /* 三、日本の国籍を持つこと：様式と受付のコード。 */
    const yml = x['tools/knighting-form.yml'];
    if (!yml.includes('\n        - label: ' + LABEL_JA + ' / ' + LABEL_EN + '\n          required: false\n') || !LABEL_JA.startsWith(K.JAPANESE + '（')) bad.push('様式の日本の国籍の印（日本語と英語）');
    need('様式', yml, ['        ' + FROM + ' から、願い出ることができるのは、日本の国籍を持つ人だけです。', '        From ' + FROM + ', only people who hold Japanese nationality may apply.', '記録と騎士の名簿は、オンラインで行います。2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとは、叙任は、会って話をする確かめの場で、騎士の呼び名を口で贈る形で行います。式典はなく、書状や物を渡すことも送ることもありません', 'Records and the roll of knights are done online. From 2026-11-30, applications for knighting are not received in GitHub issues. After applications reopen, knighting is done at the meeting in person, by giving the name of knight by word of mouth. There is no ceremony, and no letter or object is handed over or sent',
      '国籍を持つ人を除き、国籍は問いません。' + FROM + ' から、日本の国籍を持つ人に限ります）。']);
    if (K.JAPANESE_FROM !== FROM || !(K.DATED || []).some((d) => d.from === FROM && d.text === K.JAPANESE)) bad.push('受付のコードが ' + FROM + ' から日本の国籍の印を求めない');
    const oaths = K.requiredOaths(yml);
    if (oaths.some((o) => o.startsWith(K.JAPANESE))) bad.push('必ず印を付ける誓いに、日本の国籍の印が入る');
    const body = (ticks) => '### 訂正への公開のリンク\n\nhttps://github.com/a/b/commit/0123abc\n\n### ' + K.PUBLISHED_FIELD + '\n\n2026-01-10\n\n### 何を誤り、どう正したか\n\nブログの記事で年を誤り、追記で正しました。\n\n### ' + K.PLACES_FIELD + '\n\n履歴書・名刺・広告\n\n### 誓い\n\n' + ticks.join('\n') + '\n';
    const full = oaths.map((o) => '- [X] ' + o).concat(K.DATED.filter((d) => d.text !== K.JAPANESE).map((d) => '- [X] ' + d.text));
    const r = (ticks, at) => K.check(K.parse(body(ticks)), at, oaths);
    const before = r(full, '2026-12-14T23:59:00+09:00'), after = r(full, FROM + 'T00:00:00+09:00'), good = r(full.concat(['- [X] ' + LABEL_JA + ' / ' + LABEL_EN]), FROM + 'T00:00:00+09:00');
    if (!before.ok || after.ok || !good.ok || !after.rows.some((row) => !row[1] && row[0] === '日本の国籍を持つ印がある')) bad.push('受付のコードの動き（' + FROM + ' より前は求めず、その日からは日本の国籍の印のない願い出を通さない）');
    /* 四、日本の国籍を持つこと：規程・予告・個人情報の取り扱い・頁（日本語と英語）。 */
    const nj = sec(x['policies/knighting.md'], '日本の国籍を持つこと'), ne = sec(x['policies/knighting.en.md'], 'Holding Japanese nationality');
    need('叙任の規程「日本の国籍を持つこと」', nj, [FROM + ' から、願い出ることができるのは、日本の国籍を持つ人に限ります。', '日本の国籍と重ねてイタリアの国籍や「外国の称号を縛る国」の国籍を持つ人は、願い出ることができません。', 'この条件は、2026-11-26 に利用者が決めました。細かな定めは、同じ日に Claude が決めました。',
      'この条件は、日本の国籍を持たない人を低く見るものでも、人に順位を付けるものでもありません。', 'この条件で、イタリアの法令の一点が決まるのではありません', '印の文は「' + K.JAPANESE + '」で始まります。', '願い出の issue では、旅券・戸籍・住民票などの書類を求めず、尋ねません。ほかに持つ国籍も尋ねません。',
      '印について運営者が扱うのは、印があるかないかだけです。', 'どの騎士にも、国籍を尋ねません。', '受付に戻ったときは、どの願い出にもこの条件を当てます。', '変える内容と効力の生じる日は、' + SHOWN + ' に、利用規約「変更と終了」で示しました。']);
    need('英語の叙任の規程「Holding Japanese nationality」', ne, ['From ' + FROM + ', only people who hold Japanese nationality may apply.', 'The owner decided this condition on 2026-11-26. Claude decided the details on the same day.', 'This condition does not look down on people who do not hold Japanese nationality, and does not rank anyone.',
      'This condition does not settle the point of Italian law', 'The text of the box begins "' + K.JAPANESE + '" (I hold Japanese nationality).', 'In the application issue, no passport, family register, certificate of residence or other document is asked for. No other nationality the applicant holds is asked about.', 'No knight is asked about nationality.',
      'The content of the change and the date it takes effect were shown on ' + SHOWN + ' under "Changes and ending" in the Terms of Use.']);
    need('叙任の規程の各節', x['policies/knighting.md'], [FROM + ' からは、「日本の国籍を持つこと」の条件も、足した条件に加わります。', FROM + ' から、願い出ることができるのは、日本の国籍を持つ人に限ります。日本の国籍と重ねてイタリアや「外国の称号を縛る国」の国籍を持つ人は、これまでどおり願い出ることができません（「日本の国籍を持つこと」）。',
      '- ' + FROM + ' から、「日本の国籍を持つこと」の印のないもの。', FROM + ' から、日本の国籍を持つことも、様式の誓いへの印による本人の申告で受けます。', FROM + ' から、自動の確認は、日本の国籍を持つ印も確かめます（「日本の国籍を持つこと」）。']);
    need('英語の叙任の規程の各節', x['policies/knighting.en.md'], ['From ' + FROM + ', the condition in "Holding Japanese nationality" is also one of the added conditions.', '- From ' + FROM + ', an application without the tick for "Holding Japanese nationality".', 'From ' + FROM + ', the automatic check also checks the tick that the applicant holds Japanese nationality']);
    const tj = String(x['policies/terms.md']).split('\n').filter((l) => l.startsWith('予告：' + FROM + ' から、受付に戻ったあとの叙任の願い出は、日本の国籍を持つ人に限ります。'));
    const te = String(x['policies/terms.en.md']).split('\n').filter((l) => l.startsWith('Notice: from ' + FROM + ', applications for knighting after reopening are limited to people who hold Japanese nationality.'));
    const shownJ = tj.length === 1 ? (/。(\d{4}-\d{2}-\d{2}) に示しました）。$/.exec(tj[0]) || [])[1] : null, shownE = te.length === 1 ? (/; shown on (\d{4}-\d{2}-\d{2})\)\.$/.exec(te[0]) || [])[1] : null;
    const row = String(x['README.md']).split('\n').find((l) => l.includes(' | ' + FROM + ' から、叙任を願い出ることができるのは日本の国籍を持つ人に限ると叙任の規程に書き、利用規約で予告する。'));
    const shownR = row ? (/^\| (\d{4}-\d{2}-\d{2})（日本時間） \| /.exec(row) || [])[1] : null;
    if (![shownJ, shownE, shownR].every((d) => d === SHOWN) || !(SHOWN < FROM)) bad.push('示した日が、予告（日本語と英語）・年表で ' + SHOWN + ' にそろわないか、効力の日より後でない');
    const days = (Date.parse(FROM) - Date.parse(SHOWN)) / 86400000 - 1;
    if (!x[AUD].includes('2026-11-26 に公開すれば、満 ' + days + ' 日です。') || days < 14) bad.push('記録の満の日数');
    need('個人情報の取り扱い', sec(x['policies/privacy.md'], '叙任の願い出で扱うもの'), ['\n- 日本の国籍を持つことの印（' + FROM + ' から。', '願い出の issue で日本の国籍を持つことについて扱うのは、印があるかないかだけです。印は、願い出の issue の一部として残ります。issue では、旅券・戸籍・住民票などの書類と、ほかに持つ国籍は求めず、残しません。']);
    need('英語の個人情報の取り扱い', sec(x['policies/privacy.en.md'], 'What an application for knighthood involves'), ['\n- The tick that the applicant holds Japanese nationality (from ' + FROM + ';', 'In the application issue, about holding Japanese nationality, only whether the box is ticked or not is handled.']);
    need('適法性の説明', x['policies/legality.md'], ['- ' + FROM + ' から、日本の国籍を持つ人の願い出だけを受ける。', '- ' + FROM + ' から、願い出は日本の国籍を持つ人に限る（[叙任の規程](./knighting.md)「日本の国籍を持つこと」）。2026-11-26 に利用者が決めた。', '単純な国籍は法的地位で、それだけでは人種に含まないとする']);
    need('英語の適法性の説明', x['policies/legality.en.md'], ['- From ' + FROM + ', it accepts applications only from people who hold Japanese nationality.', '- From ' + FROM + ', applications are limited to people who hold Japanese nationality', 'mere nationality is a legal status and is not in itself race']);
    need('声明', x['MISSION.md'], [FROM + ' から、日本の国籍を持つ人に限ります（叙任の規程「日本の国籍を持つこと」）。記録と騎士の名簿は、オンラインで行います（叙任の規程「叙任とは」）。2026-11-30 から、叙任の願い出を GitHub の issue では受けません。', '受付に戻ったあとは、叙任は、日本の国内で会って話をする確かめの場で、運営者が騎士の呼び名を口で贈る形で行い、叙任の式典はせず、物も渡しません']);
    need('英語の声明', x['MISSION.en.md'], ['From ' + FROM + ', only people who hold Japanese nationality may apply (Rules on Knighting, "Holding Japanese nationality"). Records and the roll of knights are done online (Rules on Knighting, "What knighting is"). From 2026-11-30, applications for knighting are not received in GitHub issues.', 'After applications reopen, knighting is done at the meeting of "Meeting and talking in person" in Japan, by the operator giving the name of knight by word of mouth; there is no knighting ceremony, and no object is handed over']);
    if ((String(x['PRESS.md']).match(new RegExp(FROM + ' から、(願い出ることができるのは、)?日本の国籍を持つ人に限ります。記録と騎士の名簿は、オンラインで行います。2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとは、叙任は、日本の国内で会って話をする確かめの場で、運営者が騎士の呼び名を口で贈る形で行い、叙任の式典はせず、物も渡しません。', 'g')) || []).length !== 2) bad.push('紹介の頁の二つの段落');
    if ((String(x['PRESS.en.md']).match(new RegExp('From ' + FROM + ', only people who hold Japanese nationality may apply\\. Records and the roll of knights are done online\\. From 2026-11-30, applications for knighting are not received in GitHub issues\\. After applications reopen, knighting is done at the meeting of "Meeting and talking in person" in Japan, by the operator giving the name of knight by word of mouth; there is no knighting ceremony, and no object is handed over\\.', 'g')) || []).length !== 2) bad.push('英語の紹介の頁の二つの段落');
    need('README', x['README.md'], [FROM + ' から、願い出ることができるのは、日本の国籍を持つ人に限ります（[叙任の規程](policies/knighting.md)「日本の国籍を持つこと」）。', '記録と騎士の名簿は、オンラインで行います（[叙任の規程](policies/knighting.md)「叙任とは」）。2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとは、叙任は、日本の国内の人目のある公共の場所で会って話をする確かめの場で、運営者が騎士の呼び名を口で贈る形で行います。叙任の式典はせず、書状・記章・証書などの物を渡さず、送りません。']);
    /* 五、適法性の説明の節（日本語と英語）：中身と、数の出所。 */
    const lj = sec(x['policies/legality.md'], 'イタリアの法令で、授けることがどこまで罪になるか', '### '), le = sec(x['policies/legality.en.md'], 'How far conferring is a crime under Italian law', '### ');
    const bullets = (t) => String(t).split('\n').filter((l) => l.startsWith('- **'));
    if (bullets(lj).length !== 14 || bullets(le).length !== bullets(lj).length) bad.push('節の項の数（日本語 ' + bullets(lj).length + '、英語 ' + bullets(le).length + '）');
    need('適法性の説明の節', lj, ['法的な助言ではありません。弁護士の確認は受けていません。', '2026-11-26 の時点で、これまでに叙任した人は ' + knights + ' 人です。', '授けることは、いまも罪（delitto）である。', '条文の上では、使うことは 1981 年から罪ではなく、行政上の違反である。',
      '運営者は、2026-11-15 に利用者が決めた厳しい読み方（刑罰の罰金が残るものとして扱う）を変えない', 'イタリアから名簿が読めることが、授けることの行いの一部か結果に当たるかは、条文からも、取り寄せた指針からも決まらない。', '授けることをオンラインでした罪の所を決めたイタリアの裁判所の判断は、見つけていない。',
      '受ける人を日本の国籍の人に限っても、第 7 条第 5 号の一点は決まらない。', 'この段落が第 7 条第 5 号の特別の法律に当たり、授けた者に及ぶかは、条文からは決まらない。', '官報の原文の段落は確かめていない。', '枠組み決定は、求められた人の国籍で分けていない。', 'イタリアとは結んでいない。',
      '受付に戻すのは、点検の記録に、第 7 条第 5 号・第 7 条第 1 号・第 8 条・第 6 条とオンラインで授けることについて、叙任に及ばないことを、まだ読んでいなかった一次の出典で確かめた行を記したときだけである']);
    need('英語の適法性の説明の節', le, ['not legal advice. It has not been reviewed by a lawyer.', 'Conferring is still a crime (delitto).', 'On the texts, use has not been a crime since 1981, but an administrative violation.', 'The operator keeps the stricter reading decided by the owner on 2026-11-15',
      'Whether the roll being readable from Italy is part of the act of conferring, or its result, is settled neither by the text nor by the fetched guidance.', 'Limiting recipients to people of Japanese nationality does not settle the point of Article 7, item 5.', 'The Framework Decision does not sort requested persons by nationality.', 'It has none with Italy.']);
    /* 数の出所：六月から二年、罰金だけの使う者の罰、1981-12-15、除外の一覧、下限の三年と一年、長期三年、長期十二月、条約の相手国。 */
    const q = (k) => (P[k] || {}).quote || '';
    const win = (k) => ((R[k] || {}).windows || []).concat((R[k] || {}).spans || []).join(' ');
    if (!q('イタリア 1951 年法律第178号 第8条').includes('reclusione da sei mesi a due anni e con la multa') || !/è punito con l'ammenda/.test(q('イタリア 1951 年法律第178号 第8条')) || !lj.includes('六月から二年の拘禁刑と罰金')) bad.push('授けた者と使う者の罰の数');
    if (!win('italy-689-art32').includes('Testo in vigore dal: 15-12-1981') || !lj.includes('同条は 1981-12-15 から効いている')) bad.push('1981 年法律第 689 号第 32 条の効力の日');
    if (!/o\) dall' articolo 108/.test(win('italy-689-art34')) || /3 marzo 1951|n\. 178/.test(win('italy-689-art34'))) bad.push('第 34 条の除外の一覧の全体が窓にない、または 1951 年法律第 178 号が載っている');
    if (!q('イタリア 刑法典 第9条').includes('non inferiore nel minimo a tre anni') || !q('イタリア 刑法典 第10条').includes('non inferiore nel minimo a un anno') || !q('イタリア 刑法典 第10条第2項').includes('non inferiore nel minimo a tre anni')) bad.push('第 9 条と第 10 条の下限');
    if (!String(TX['逃亡犯罪人引渡法 第2条'] || '').includes('三 引渡犯罪が請求国の法令により死刑又は無期若しくは長期三年以上の拘禁刑に当たるものでないとき。') || !String(TX['逃亡犯罪人引渡法 第2条'] || '').includes('九 逃亡犯罪人が日本国民であるとき。')) bad.push('逃亡犯罪人引渡法第2条第3号と第9号');
    if (!q('欧州逮捕状の枠組み決定 第2条第1項').includes('for a maximum period of at least 12 months') || !lj.includes('長期十二月以上')) bad.push('欧州逮捕状の長期十二月');
    if (!q('法務省 犯罪白書 逃亡犯罪人の引渡し').includes('アメリカ合衆国') || !q('法務省 犯罪白書 逃亡犯罪人の引渡し').includes('大韓民国') || /イタリア/.test(q('法務省 犯罪白書 逃亡犯罪人の引渡し') + q('警察庁 犯罪人引渡条約'))) bad.push('引渡条約の相手国');
    if (!q('イタリア 刑法典 第7条（柱書き）').includes('il cittadino o lo straniero')) bad.push('第 7 条の柱書き');
    /* 六、点検の記録の節。 */
    const a = x[AUD], i = a.indexOf(HEAD), j = a.indexOf('\n## ', i + 4), as = i < 0 ? '' : a.slice(i, j);
    const t0 = as.indexOf('\n### 確かめた表\n'), t1 = as.indexOf('\n### ', t0 + 5), table = t0 < 0 ? '' : as.slice(t0, t1);
    const rows = table.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 |') && !l.startsWith('| --- |')).map(cells);
    const n = (k) => rows.filter((rw) => rw[4] === k).length;
    const stated = 'の判定は、'.length && /\n判定は、([^\n]+)で、合わせて (\d+) 件です。\n/.exec(table);
    const parts = stated ? Object.fromEntries(stated[1].split('、').map((p) => /^(.+) (\d+) 件$/.exec(p)).filter(Boolean).map((m) => [m[1], +m[2]])) : {};
    if (!stated || +stated[2] !== rows.length || rows.some((rw) => rw.length !== 6 || !KINDS99.includes(rw[4])) || !KINDS99.every((k) => (parts[k] || 0) === n(k))) bad.push('記録の判定の数');
    for (const name of ['騎士王（王の役）', '正誤表騎士団（KNIGHTS.md）', '国の仕組み「人口と呼び名」の「訪れる人」', '王の正誤表の地名（Insula Facti I など）と官報の記念の号', '交流の規程', '国章・国旗・アイコン・版図の地図', '叙任の規程「叙任とは」（日本語と英語）'])
      if (!rows.some((rw) => rw[0] === name)) bad.push('授けるほかのものの洗い出しの行：' + name);
    if (!as.includes('挙げた名のうち一つ以上は、2026-11-26 に一次資料の表にあった ' + NREAD + ' の名のほかのものでなければなりません。') || !as.includes('この行は、まだ記していません。')) bad.push('記録の確かめの行の定め');
    const runs = (as.match(/^(一|二|三)度目は/gm) || []).length;
    if (!as.includes('この直しの枝 `claude/italy-honours-1126` で三度動かして行いました。') || runs !== 3) bad.push('記録の取り寄せの回数');
    if (!as.includes('六つの記録だけを') || ['italy-689-art32', 'italy-689-art34', 'cassazione-pg-competenza', 'eaw', 'moj-hakusyo-extradition', 'npa-treaties'].some((k) => !R[k])) bad.push('記録の取り込んだ六つの記録');
    if (!as.includes('\nこの節も、弁護士の確認は受けていません。\n') || !as.includes('並べたのは事実と運営者の決めで、法的な助言ではありません。')) bad.push('記録の弁護士の文');
    return bad;
  }
  const now = verdict(real);
  ok('適法性の説明は、授けることは罪のまま、使うことは条文の上で 1981 年から行政上の違反、オンラインと第 7 条第 5 号と政治上の罪は条文から決まらない、と数の出所とともに書く（日本語と英語）。受付に戻すには点検の記録に確かめの行が要り、それがないあいだは REOPEN が null で、様式はどの名でも様式の一覧にない。願い出・記録・名簿はオンラインで、受付に戻ったあとの叙任は会って話をする確かめの場で口で呼び名を贈る形だけで行い（式典なし・物なし）、' + FROM + ' から日本の国籍を持つ人に限る（' + SHOWN + ' に示した）', now.length === 0, now.join(' / '));
  const mut = (f, a, b) => { const v = String(real[f] || ''); if (!(typeof a === 'string' ? v.includes(a) : a.test(v))) throw new Error('検査 99 の壊し方が当たらない：' + f + '：' + String(a).slice(0, 30)); return Object.assign({}, real, { [f]: v.replace(a, b) }); };
  const tpl = (f, t) => Object.assign({}, real, { __tpl: Object.assign({}, real.__tpl, { [f]: t }) });
  const breaks = [
    ['様式を名を替えて様式の一覧に戻す', tpl('application.yml', real['tools/knighting-form.yml'])],
    ['様式の一覧に、叙任のラベルの別の様式を置く', tpl('honour.yml', 'name: 呼び名の願い出\nlabels: ["叙任"]\nbody: []\n')],
    ['確かめの行なしに受付に戻す決めを書く', mut('tools/knighting.js', 'const REOPEN = null;', "const REOPEN = { at: '2026-12-20T00:00:00+09:00', record: '試しの行' };")],
    ['確かめの行を求めない', mut('tools/knighting.js', '  const finding = findingProblem(record, sources);\n  if (finding) return finding;\n', '')],
    ['判定を見ない', mut('tools/knighting.js', "if (r.length !== 6 || r[4] !== '問題なし') continue;", 'if (r.length !== 6) continue;')],
    ['まだ読んでいない出典を求めない', mut('tools/knighting.js', 'if (!cited.some((c) => !READ_UNSETTLED.includes(c))) continue;', 'if (!cited.length) continue;')],
    ['点からオンラインを外す', mut('tools/knighting.js', "'刑法典第6条', 'オンライン', '日本の国籍'];", "'刑法典第6条', '日本の国籍'];")],
    ['読んだ出典の一覧を縮める', mut('tools/knighting.js', "  'イタリア 1951 年法律第178号 第8条',\n", '')],
    ['規程から確かめの点を一つ外す', mut('policies/knighting.md', '2. 刑法典第 7 条第 1 号と第 8 条（国家の人格に対する罪と、政治上の罪）が、授けることに及ばないこと。\n', '')],
    ['規程の停止の文を弱める', mut('policies/knighting.md', '日付が来ただけでは、受付に戻りません。', '日付が来れば、受付に戻ります。')],
    ['英語の規程から名を替えても要る文を外す', mut('policies/knighting.en.md', 'The row is required even if the name or the form of knighting is changed.', '')],
    ['規程から式典と物の文を外す', mut('policies/knighting.md', '叙任の式典はしません。書状・記章・証書などの物を、渡さず、送りません。会った場でも、何も渡さず、何も受け取りません。\n', '')],
    ['規程から会った場の外で叙任しない文を外す', mut('policies/knighting.md', '会った場の外では、叙任しません。\n', '\n')],
    ['英語の利用規約からオンラインの文を外す', mut('policies/terms.en.md', 'Records and the roll of knights are done online. From 2026-11-30, applications for knighting are not received in GitHub issues. After applications reopen', 'After applications reopen')],
    ['国の仕組みから叙任の形の節を外す', mut('INSTITUTIONS.md', '\n## 叙任の形\n', '\n## 叙任のかたち\n')],
    ['様式から日本の国籍の印を外す', mut('tools/knighting-form.yml', '        - label: ' + LABEL_JA + ' / ' + LABEL_EN + '\n          required: false\n', '')],
    ['日本の国籍の印を効力の日より前に必須にする', mut('tools/knighting-form.yml', LABEL_EN + '\n          required: false\n', LABEL_EN + '\n          required: true\n')],
    ['受付のコードから日本の国籍の印を外す', mut('tools/knighting.js', "  { from: JAPANESE_FROM, text: JAPANESE, label: '日本の国籍を持つ印がある' },\n", '')],
    ['受付のコードの効力の日を示した日にする', mut('tools/knighting.js', "const JAPANESE_FROM = '2026-12-15';", "const JAPANESE_FROM = '2026-11-26';")],
    ['規程の条件の文を変える', mut('policies/knighting.md', FROM + ' から、願い出ることができるのは、日本の国籍を持つ人に限ります。\nこの条件は', FROM + ' から、願い出ることができるのは、日本に住む人に限ります。\nこの条件は')],
    ['規程から書き方の断りを外す', mut('policies/knighting.md', 'この条件は、日本の国籍を持たない人を低く見るものでも、人に順位を付けるものでもありません。\n', '')],
    ['予告を外す', mut('policies/terms.md', /\n予告：2026-12-15 から、受付に戻ったあとの叙任の願い出は、日本の国籍を持つ人に限ります。[^\n]*/, '')],
    ['英語の予告の示した日を変える', mut('policies/terms.en.md', '"Holding Japanese nationality"; shown on 2026-11-26)', '"Holding Japanese nationality"; shown on 2026-12-15)')],
    ['年表の行を外す', mut('README.md', /\n\| 2026-11-26（日本時間） \| 2026-12-15 から、叙任を願い出ることができるのは日本の国籍を持つ人に限ると[^\n]*/, '')],
    ['個人情報の取り扱いから印のあるなしだけを扱う文を外す', mut('policies/privacy.md', '日本の国籍を持つことについて扱うのは、印があるかないかだけです。', '')],
    ['紹介の頁の一つの段落から外す', mut('PRESS.md', '2026-12-15 から、日本の国籍を持つ人に限ります。記録と騎士の名簿は、オンラインで行います。2026-11-30 から、叙任の願い出を GitHub の issue では受けません。', '')],
    ['適法性の節から決まらない点を外す', mut('policies/legality.md', '受ける人を日本の国籍の人に限っても、第 7 条第 5 号の一点は決まらない。', '受ける人を日本の国籍の人に限るので、第 7 条第 5 号は及ばない。')],
    ['適法性の節で使うことを罪と書く', mut('policies/legality.md', '条文の上では、使うことは 1981 年から罪ではなく、行政上の違反である。', '使うことも罪である。')],
    ['英語の節の項を一つ外す', mut('policies/legality.en.md', /\n- \*\*Political crimes\*\*:[^\n]*/, '')],
    ['授けた者の罰の数を変える', mut('policies/legality.md', '授けた者を六月から二年の拘禁刑と罰金で罰する', '授けた者を一年から三年の拘禁刑と罰金で罰する')],
    ['効力の日を変える', mut('policies/legality.md', '同条は 1981-12-15 から効いている', '同条は 1982-01-01 から効いている')],
    ['除外の一覧に 1951 年法律第 178 号を載せる', mut('verification/sources-raw.json', "o) dall' articolo 108", "n-bis) dalla legge 3 marzo 1951, n. 178; o) dall' articolo 108")],
    ['犯罪白書にイタリアを足す', mut('verification/sources.json', '及び大韓民国（平成14年（2002年）発効）との間で', '、大韓民国（平成14年（2002年）発効）及びイタリアとの間で')],
    ['記録の判定の数を変える', mut(AUD, '判定は、根拠不足 2 件、漏れ 4 件、問題なし 12 件で、合わせて 18 件です。', '判定は、根拠不足 1 件、漏れ 4 件、問題なし 13 件で、合わせて 18 件です。')],
    ['記録から洗い出しの行を外す', mut(AUD, /\n\| 訪れる人[^\n]*|\n\| 国の仕組み「人口と呼び名」の「訪れる人」[^\n]*/, '')],
    ['記録の読んだ出典の数を変える', mut(AUD, '2026-11-26 に一次資料の表にあった 72 の名', '2026-11-26 に一次資料の表にあった 70 の名')],
    ['記録の満の日数を変える', mut(AUD, '2026-11-26 に公開すれば、満 18 日です。', '2026-11-26 に公開すれば、満 19 日です。')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-26：日本の国籍の書類による確かめ', '\n## 2026-11-26：日本の国籍の書類による確かめ')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：様式の一覧（名を替える・別の様式）・受付のコード（決め・確かめの行・判定・まだ読んでいない出典・点・読んだ出典の一覧・印・効力の日）・規程（点・停止の文・名を替える文・オンライン・条件・書き方）・利用規約・国の仕組み・様式の印（外す・先に必須）・予告・示した日・年表・個人情報の取り扱い・紹介の頁・適法性の節（決まらない点・使うこと・項の数・罰の数・効力の日）・取り寄せた文（除外の一覧・相手国）・記録（判定の数・洗い出し・読んだ数・満の日数・弁護士）のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n100. 日本の国籍の書類による確かめ（2026-11-26）：受付に戻ったあとだけ効き、戸籍の個人事項証明書（戸籍抄本）の画像を非公開のリポジトリで運営者だけが見て、7 日以内に削除し、issue には結果の一行だけを記す。個人番号を受け取らない前提を取り寄せた条文に結び、電子メールを使わず、Claude は画像を見ず、連絡先を足さない（規程・個人情報の取り扱い・利用規約・適法性の説明・様式・受付のコード・年表・国の仕組み・記録、日本語と英語）');
{
  /* 2026-11-26 に利用者が「日本人であることを確認する方法を可能な限り厳格化して」と求め、Claude が決めた
   * （点検の記録「2026-11-26：日本の国籍の書類による確かめ」）。受付に戻すことは決めない。受付の停止の行（検査 99）はそのまま。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-26：日本の国籍の書類による確かめ\n';
  const FROM = '2026-12-15', SHOWN = '2026-11-26';
  const files = ['tools/knighting.js', 'tools/knighting-form.yml', 'policies/knighting.md', 'policies/knighting.en.md', 'policies/privacy.md', 'policies/privacy.en.md', 'policies/terms.md', 'policies/terms.en.md',
    'policies/legality.md', 'policies/legality.en.md', 'INSTITUTIONS.md', 'INSTITUTIONS.en.md', 'README.md', AUD, 'verification/statutes.json', 'verification/statutes-texts.json', 'verification/legal-matrix.json'];
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const load = (src) => { const m = { exports: {} }; new Function('module', 'exports', 'require', '__dirname', '__filename', String(src).replace(/^#![^\n]*/, ''))(m, m.exports, require, path.join(ROOT, 'tools'), path.join(ROOT, 'tools', 'knighting.js')); return m.exports; };
  const sec = (t, h, lv = '## ') => { const i = String(t).indexOf('\n' + lv + h + '\n'); if (i < 0) return ''; const j = String(t).indexOf('\n' + lv, i + lv.length + 1); const k = String(t).indexOf('\n## ', i + lv.length + 1); const e = [j, k].filter((n) => n > 0); return String(t).slice(i, e.length ? Math.min(...e) : undefined); };
  /* 連絡先の形（tools/personal.js と同じ五つの形の考え方。ここでは足した節に限って見る）。 */
  const CONTACT = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\b0\d{1,4}-\d{1,4}-\d{3,4}\b|〒|\b\d{3}-\d{4}\b|mailto:|tel:/;
  function verdict(x) {
    const bad = [];
    const need = (f, t, list) => list.forEach((s) => { if (!String(t).includes(s)) bad.push(f + '：' + s.slice(0, 40)); });
    let K, TX, ST, MX;
    try { K = load(x['tools/knighting.js']); TX = JSON.parse(x['verification/statutes-texts.json']); ST = JSON.parse(x['verification/statutes.json']); MX = JSON.parse(x['verification/legal-matrix.json']); } catch (e) { return ['読めない：' + e.message]; }
    const N = K.DOCUMENT_DAYS;
    if (N !== 7) bad.push('削除の日数が 7 でない');
    /* 一、受付のコード：受付に戻る決めがないあいだは効かず、戻ったあと（その時刻と 2026-12-15 の遅いほうから）だけ印を求め、済んでいないと書く。 */
    if (K.REOPEN !== null) bad.push('受付に戻す決めがある（この確かめは受付に戻すことを決めない）');
    if (typeof K.documentDue !== 'function' || typeof K.addDocument !== 'function') return bad.concat(['受付のコードに書類の確かめがない']);
    const R1 = { at: '2026-12-20T00:00:00+09:00', record: 'x' }, R0 = { at: '2026-12-01T00:00:00+09:00', record: 'x' };
    const due = [[K.documentDue('2026-12-21T00:00:00+09:00', null), false], [K.documentDue('2026-12-21T00:00:00+09:00', R1), true], [K.documentDue('2026-12-19T23:59:00+09:00', R1), false],
      [K.documentDue('2026-12-10T00:00:00+09:00', R0), false], [K.documentDue(FROM + 'T00:00:00+09:00', R0), true], [K.documentDue('2026-12-21T00:00:00+09:00'), false]];
    if (!due.every(([a, b]) => a === b)) bad.push('書類の確かめが効く時（受付に戻る前・2026-12-15 より前に効く、または後に効かない）');
    const yml = x['tools/knighting-form.yml'];
    const box = [...yml.matchAll(/^        - label: (.+)\n          required: (true|false)$/gm)].find((m) => m[1].startsWith(K.DOCUMENT + '。'));
    if (!box || box[2] !== 'false') bad.push('様式の書類の確かめの印（ないか、受付に戻る前に必須）');
    else need('様式の書類の確かめの印', box[1], ['画像は運営者が招く非公開のリポジトリにだけ置き、画像が GitHub（米国）で扱われることに同意します。', '個人番号（マイナンバー）と、個人番号の見えるものは送りません', ' / I accept "Checking Japanese nationality by document"', 'will not send my Individual Number (My Number) or anything that shows it']);
    if (K.requiredOaths(yml).some((o) => o.startsWith(K.DOCUMENT))) bad.push('必ず印を付ける誓いに書類の確かめの印が入る');
    need('様式の断り', yml, ['        受付に戻ったあとは、運営者が、願い出ごとに作る非公開のリポジトリで、戸籍の個人事項証明書（紙の戸籍では戸籍抄本）の画像を確かめます。氏名・本籍などは隠したもので、' + N + ' 日以内に削除し、issue には結果の一行だけを記します。電子メールは使いません。',
      'the repository is deleted within ' + N + ' days, and only a one-line result is recorded in the issue. Email is not used. Do not send your Individual Number (My Number) or anything that shows it']);
    const body = (ticks) => '### 訂正への公開のリンク\n\nhttps://github.com/a/b/commit/0123abc\n\n### ' + K.PUBLISHED_FIELD + '\n\n2026-01-10\n\n### 何を誤り、どう正したか\n\nブログの記事で年を誤り、追記で正しました。\n\n### ' + K.PLACES_FIELD + '\n\n履歴書・名刺・広告\n\n### 誓い\n\n' + ticks.join('\n') + '\n';
    const oaths = K.requiredOaths(yml), full = oaths.map((o) => '- [X] ' + o).concat(K.DATED.map((d) => '- [X] ' + d.text));
    const run = (ticks, at, reopen) => { const f = K.parse(body(ticks)); return K.addDocument(K.check(f, at, oaths), f, at, reopen); };
    const at = '2026-12-21T00:00:00+09:00';
    const shut = run(full, at, null), noBox = run(full, at, R1), withBox = run(full.concat(['- [X] ' + box[1]]), at, R1);
    if (!shut.ok || shut.document || K.comment(shut).includes(K.DOCUMENT_PENDING)) bad.push('受付に戻る前に、書類の確かめを求めるか書く');
    if (noBox.ok || !noBox.rows.some((r) => r[0] === K.DOCUMENT_LABEL && !r[1])) bad.push('受付に戻ったあと、書類の確かめの印のない願い出を通す');
    if (!withBox.ok || !withBox.document || !K.comment(withBox).includes(K.DOCUMENT_PENDING)) bad.push('受付に戻ったあと、整った願い出のコメントが、書類の確かめは済んでいないと書かない');
    need('済んでいないという文', K.DOCUMENT_PENDING, ['日本の国籍の書類による確かめは、まだ済んでいません。', '結果の一行（確かめた／確かめられなかった）をこの issue に記すまで、叙任を決めません。', '画像はこの issue に貼りません。', '電子メールは使いません。', '作った日から ' + N + ' 日以内に削除します']);
    if (!/const result = check\(form, opened\);\n  addDocument\(result, form, opened, reopen\);/.test(x['tools/knighting.js'])) bad.push('main が、記録に照らした受付に戻る決めで書類の確かめを足さない');
    if (/fetch\([^)]*(?:docs\.github|\/repos\/[^']*\/contents)/.test(x['tools/knighting.js'])) bad.push('受付のコードが画像やリポジトリの中身を読む');
    /* 二、規程（日本語と英語）。 */
    const kj = sec(x['policies/knighting.md'], '日本の国籍の書類による確かめ'), ke = sec(x['policies/knighting.en.md'], 'Checking Japanese nationality by document');
    need('叙任の規程「日本の国籍の書類による確かめ」', kj, ['受付に戻ったあとは、日本の国籍を持つことを、様式の印に加えて、運営者が書類で確かめます。', 'この確かめが効力を生じるのは、受付に戻る日と ' + FROM + ' の、遅いほうの日です。',
      '受付を止めているあいだは、この確かめを行いません。書類を求めず、受け取りません。', 'この節は、受付に戻すことを決めるものではありません。受付に戻すには、これまでどおり「受付の停止」の確かめの行が要ります。',
      'この確かめは、2026-11-26 に利用者が求め、Claude が決めました。日本の国籍を、本人の申告だけで受けないためです。',
      '受けるのは、願い出た人の戸籍の個人事項証明書か、紙の戸籍の戸籍抄本だけです。', '交付の日から 3 か月以内のものに限ります。', '戸籍法第23条は、国籍を失った者を、それまでの戸籍から除くと定めています（除籍）。', '戸籍の全部事項証明書と戸籍謄本は受けません。ほかの人の分が載るためです。',
      '旅券は受けません。旅券法第18条第1項第1号は、名義人が日本の国籍を失ったときに旅券が効力を失うと定めています。', '住民票の写しは受けません。住民基本台帳法第7条が定める住民票の記載事項に、国籍はありません。', '個人番号カードは受けません。番号利用法第2条第7項が定めるカードの記載事項に、国籍はありません。',
      '番号利用法（行政手続における特定の個人を識別するための番号の利用等に関する法律）第19条は、何人も、同条の各号のいずれかに当たる場合を除き、特定個人情報の提供をしてはならないと定めています。', '同法第20条は、何人も、同じ場合を除き、他人の個人番号を含む特定個人情報を収集し、又は保管してはならないと定めています。',
      '運営者は、同法第19条の各号のどれにも拠りません。個人番号を受け取らず、集めず、残しません。', '画像に個人番号が写っていたときは、運営者はそこを読まず、その日のうちに非公開のリポジトリを削除し、確かめられなかったとします。',
      '隠すのは、本籍、筆頭者の氏名、願い出た人の氏名、生年月日、父母と養父母の氏名、続柄、身分事項に書かれたこと、証明書の発行の番号です。', '同じ画像の中に、証明書と並べて、手書きの紙を写します。', '紙には、願い出の issue を開いた GitHub のアカウント名と、画像を送る日（日本時間、2026-12-15 の形）を書きます。',
      '画像は、GitHub の非公開のリポジトリでだけ受けます。電子メールも、ほかのサービスも使いません。', '連絡先は尋ねず、新しく公開もしません。', 'そのリポジトリに招くのは、願い出の issue を開いた GitHub のアカウントだけです。',
      '画像は、issue・コメント・プルリクエストには貼りません。', '運営者は、画像を言語モデルにも、GitHub の AI の機能にも渡しません。', 'Claude は、画像を見ません。Claude は、この非公開のリポジトリを作らず、開かず、読みません。この確かめは、運営者だけが行います。',
      '運営者は、非公開のリポジトリを、作った日から ' + N + ' 日以内に削除します。画像を見たときは、見た日のうちに削除します。', '削除したリポジトリを、運営者は戻しません。', '運営者が記すのは、願い出の公開の issue への一行だけです。',
      '証明書の写し、画像、氏名、生年月日、本籍、証明書の番号、交付した市区町村、交付の日は、どこにも記しません。', 'その一行を記すまで、叙任を決めません。', '確かめられなかった願い出は、断ります（「断ること」）。',
      'この確かめで分かるのは、申告に合う証明書の画像が、そのアカウント名を書いた紙と並べて見せられたことだけです。', '偽った書類や、ほかの人の証明書でないことは、この確かめでは除けません。', '運営者は、知った時点で名簿から名を外し、同じ GitHub アカウントからのその後の願い出を断ることもあります。',
      '変える内容と効力の生じる日は、' + SHOWN + ' に、利用規約「変更と終了」で示しました。']);
    need('英語の叙任の規程「Checking Japanese nationality by document」', ke, ['This check takes effect on the later of the day applications reopen and ' + FROM + '.', 'While applications are paused, this check is not done. No document is asked for or received.', 'This section does not decide to reopen.',
      'It must have been issued within 3 months.', 'A passport is not accepted.', 'A copy of a certificate of residence (jūminhyō) is not accepted.', 'An Individual Number Card (My Number card) is not accepted.', 'The operator relies on none of the items of Article 19. The operator does not receive, collect or keep any Individual Number.',
      'The image is received only in a private repository on GitHub. Neither email nor any other service is used.', 'No contact details are asked for, and none are newly published.', 'Claude does not see the images. Claude does not create, open or read these private repositories. Only the operator does this check.',
      'The operator deletes the private repository within ' + N + ' days of the day it was created.', 'The operator does not restore a deleted repository.', 'The operator records only one line, in the public application issue.', 'It cannot exclude a forged document or another person\'s certificate.']);
    for (const [k, t] of [['叙任の規程の節', kj], ['英語の叙任の規程の節', ke]]) if (CONTACT.test(t)) bad.push(k + 'に連絡先の形がある');
    if ((kj.match(/^### /gm) || []).length !== 7 || (ke.match(/^### /gm) || []).length !== 7) bad.push('規程の節の小見出しの数（日本語と英語）');
    need('叙任の規程の各節', x['policies/knighting.md'], ['受付に戻ったあとは、「日本の国籍の書類による確かめ」の条件も、足した条件に加わります。', '- 受付に戻ったあと、「日本の国籍の書類による確かめ」で確かめられなかったもの。', '国籍は、受付に戻ったあとに、「日本の国籍の書類による確かめ」の形でだけ確かめます。',
      '- 受付に戻ったあと、「日本の国籍の書類による確かめ」の結果が「確かめた」であること。', '受付に戻ったあとは、これに、運営者が戸籍の証明書の画像を見る確かめが加わります（「日本の国籍の書類による確かめ」）。']);
    /* 三、法令の前提は、取り寄せた条文にある（番号利用法の禁止、戸籍の除籍、旅券の失効、住民票と個人番号カードの記載事項）。 */
    const tx = (k) => String(TX[k] || '');
    const p7 = (/７ この法律において「個人番号カード」[\s\S]*?(?= ８ )/.exec(tx('番号利用法 第2条')) || [''])[0];
    const premise = [[tx('番号利用法 第19条').includes('何人も、次の各号のいずれかに該当する場合を除き、特定個人情報の提供をしてはならない。'), '番号利用法第19条'],
      [tx('番号利用法 第20条').includes('何人も、前条各号のいずれかに該当する場合を除き、特定個人情報（他人の個人番号を含むものに限る。）を収集し、又は保管してはならない。'), '番号利用法第20条'],
      [tx('番号利用法 第2条').includes('「特定個人情報」とは、個人番号（') && tx('番号利用法 第2条').includes('をその内容に含む個人情報をいう。'), '番号利用法第2条第9項'],
      [p7.length > 100 && p7.includes('六 個人番号') && !p7.includes('国籍'), '番号利用法第2条第7項（国籍がなく、個人番号がある）'],
      [tx('戸籍法 第23条').includes('死亡し、失踪の宣告を受け、又は国籍を失つた者も、同様である。'), '戸籍法第23条'],
      [tx('戸籍法 第120条').includes('戸籍に記録されている事項の全部若しくは一部を証明した書面（以下「戸籍証明書」という。）'), '戸籍法第120条'],
      [tx('戸籍法 第10条').includes('戸籍に記載されている者'), '戸籍法第10条'],
      [tx('旅券法 第18条').includes('一 旅券の名義人が死亡し、又は日本の国籍を失つたとき。'), '旅券法第18条第1項第1号'],
      [tx('住民基本台帳法 第7条').includes('八の二 個人番号') && !tx('住民基本台帳法 第7条').includes('国籍'), '住民基本台帳法第7条（国籍がなく、個人番号がある）'],
      [tx('住民基本台帳法 第30条の45').includes('国籍等（国籍の属する国'), '住民基本台帳法第30条の45']];
    for (const [okk, name] of premise) if (!okk) bad.push('取り寄せた条文に前提がない：' + name);
    const crypto = require('crypto');
    for (const k of ['番号利用法 第2条', '番号利用法 第19条', '番号利用法 第20条', '住民基本台帳法 第7条', '住民基本台帳法 第30条の45', '戸籍法 第10条', '戸籍法 第23条', '戸籍法 第120条', '旅券法 第18条']) {
      const e = ST.statutes.find((s) => s.name + ' ' + s.label === k);
      if (!e || e.sha256 !== crypto.createHash('sha256').update(tx(k), 'utf8').digest('hex')) bad.push('見張りの表と記した文が合わない：' + k);
    }
    /* 四、個人情報の取り扱い（日本語と英語）。 */
    const pj = sec(x['policies/privacy.md'], '日本の国籍の書類による確かめで扱うもの'), pe = sec(x['policies/privacy.en.md'], 'What the document check of Japanese nationality involves');
    need('個人情報の取り扱いの節', pj, ['効力を生じるのは、受付に戻る日と ' + FROM + ' の、遅いほうの日です。', '受付を止めているあいだは、この確かめを行わず、書類も画像も受け取りません。', 'この確かめでも、本名・住所・所属・連絡先は求めません。',
      '日本の国籍を持つかどうかは、要配慮個人情報として扱いません。個人情報保護法第2条第3項が文で挙げる事柄に、国籍は入っていません。', '単純な国籍は法的地位で、それだけでは人種に含まないとしています',
      '画像は、願い出た人が日本の国籍を持つことを確かめることにだけ使います。', '運営者は、画像を言語モデルにも、GitHub の AI の機能にも渡しません。Claude は、画像を見ません。', '運営者は、非公開のリポジトリを、作った日から ' + N + ' 日以内に削除します。',
      '願い出の公開の issue に記すのは、「確かめた」か「確かめられなかった」と、その日付の一行だけです。', '画像は、電子メールでも、ほかのサービスでも受けません。運営者は、願い出た人の連絡先を尋ねず、新しく公開もしません。',
      '個人番号（マイナンバー）は受け取りません。番号利用法第19条は、', '運営者は、画像が GitHub（米国）のサーバーに置かれることを、外国にある第三者への提供（個人情報保護法第28条）として扱い、様式の印で同意を受けます。',
      'GitHub の利用規約は、非公開のリポジトリの中身を、利用者の秘密として扱うとしています（E.2）。', 'E.3 は、この許しから非公開のリポジトリの中身を除くとは書いていません。', 'GitHub の説明書は、削除したリポジトリを、削除から 90 日のあいだ戻せることがあると書いています。', '運営者は、削除したリポジトリを戻しません。']);
    need('英語の個人情報の取り扱いの節', pe, ['It takes effect on the later of the day applications reopen and ' + FROM + '.', 'This check, too, asks for no real name, address, affiliation or contact details.', 'Claude does not see the images.', 'The operator deletes the private repository within ' + N + ' days of the day it was created.',
      'The image is received neither by email nor through any other service.', 'No Individual Number (My Number) is received.', 'E.3 does not say that private repository contents are excluded from that license.', 'GitHub\'s documentation says that a deleted repository can in some cases be restored within 90 days of deletion.']);
    for (const [k, t] of [['個人情報の取り扱いの節', pj], ['英語の個人情報の取り扱いの節', pe]]) if (CONTACT.test(t)) bad.push(k + 'に連絡先の形がある');
    need('個人情報の取り扱い（ほかの節）', x['policies/privacy.md'], ['\n- 「日本の国籍の書類による確かめ」を受けることの印（受付に戻ったあと。', '受付に戻ったあとの「日本の国籍の書類による確かめ」で見る画像は、叙任を判断することのうち、願い出た人が日本の国籍を持つことを確かめることにだけ使います。',
      '受付に戻ったあとの書類の確かめの画像は、非公開のリポジトリを作った日から ' + N + ' 日以内に、そのリポジトリごと削除します。', '画像は、運営者と招いたアカウントだけを入れる非公開のリポジトリに置かれ、作った日から ' + N + ' 日以内に削除されます。']);
    /* 五、利用規約の予告（日本語と英語）と、示した日。 */
    const tj = String(x['policies/terms.md']).split('\n').filter((l) => l.startsWith('予告：受付に戻ったあとの叙任の願い出では、日本の国籍を持つことを、様式の印に加えて、運営者が戸籍の個人事項証明書（紙の戸籍では戸籍抄本）の画像で確かめます。'));
    const te = String(x['policies/terms.en.md']).split('\n').filter((l) => l.startsWith('Notice: in applications for knighting after reopening, the operator checks that the applicant holds Japanese nationality by an image'));
    if (tj.length !== 1 || te.length !== 1 || !tj[0].endsWith('（[叙任の規程](./knighting.md)「日本の国籍の書類による確かめ」。' + SHOWN + ' に示しました）。') || !te[0].endsWith('"Checking Japanese nationality by document"; shown on ' + SHOWN + ').') || !(SHOWN < FROM)) bad.push('利用規約の予告と示した日');
    else { need('予告', tj[0], ['効力を生じるのは、受付に戻る日と ' + FROM + ' の、遅いほうの日です。', '作った日から ' + N + ' 日以内に削除します。', '個人番号は受け取りません。', '電子メールは使わず、連絡先も尋ねません。']); need('英語の予告', te[0], ['within ' + N + ' days of the day it was created', 'no Individual Number is received', 'Email is not used']); }
    need('利用規約「してはいけないこと」', x['policies/terms.md'], ['- 受付に戻ったあとの日本の国籍の書類による確かめで、偽った書類や、ほかの人の書類を見せること。', '次の二つの予告は、2026-11-26 に示したものです。']);
    need('英語の利用規約', x['policies/terms.en.md'], ['- Showing a forged document, or another person\'s document, in the document check of Japanese nationality after applications reopen.']);
    /* 「次の二つの予告」の数は、その下の予告の行を数えた数（決めごと 5）。 */
    const after = (t, h) => { const k = String(t).indexOf(h + '\n'); return k < 0 ? [] : String(t).slice(k + h.length + 1).split('\n\n')[0].split('\n'); };
    if (after(x['policies/terms.md'], '次の二つの予告は、2026-11-26 に示したものです。一つめは、2026-11-26 に利用者が決めました。二つめは、2026-11-26 に利用者が求め、Claude が決めました。').filter((l) => l.startsWith('予告：')).length !== 2
      || after(x['policies/terms.en.md'], 'The two notices below were shown on 2026-11-26. The owner decided the first on 2026-11-26. The owner asked for the second on 2026-11-26, and Claude decided it.').filter((l) => l.startsWith('Notice: ')).length !== 2) bad.push('「二つの予告」の数');
    /* 六、適法性の説明の節と条文の印、論理式の行列。 */
    const HJ = '日本の国籍の書類による確かめ（戸籍法第23条・第120条、旅券法第18条、住民基本台帳法第7条・第30条の45、番号利用法第19条・第20条）';
    const MARK = '<!-- 条文 戸籍法 第23条、戸籍法 第120条、旅券法 第18条、住民基本台帳法 第7条、住民基本台帳法 第30条の45、番号利用法 第19条、番号利用法 第20条 -->';
    const lj = sec(x['policies/legality.md'], HJ, '### ');
    if (!lj || !x['policies/legality.md'].includes(MARK) || !x['policies/legality.en.md'].includes(MARK) || !(MX.laws || {})[HJ]) bad.push('適法性の説明の節・条文の印・論理式の行列');
    need('適法性の説明の節', lj, ['運営者は、番号利用法第19条の各号のどれにも拠らず、個人番号を受け取らず、集めず、残さない。', '偽った書類や、ほかの人の書類でないことは除けない。']);
    /* 七、トップの頁・年表・国の仕組み。 */
    need('README', x['README.md'], ['受付に戻ったあとは、日本の国籍を、様式の印に加えて、運営者が戸籍の証明書の画像で確かめます。画像は非公開のリポジトリで受けて ' + N + ' 日以内に削除し、個人番号は受け取りません（[叙任の規程](policies/knighting.md)「日本の国籍の書類による確かめ」）。']);
    const row = String(x['README.md']).split('\n').find((l) => l.startsWith('| ' + SHOWN + '（日本時間） | 受付に戻ったあと（受付に戻る日と ' + FROM + ' の遅いほうから）、日本の国籍を、')) || '';
    if (!row.includes(N + ' 日以内に削除し') || !row.includes('Claude は画像を見ない。') || !row.includes('2026-11-26 に利用者が求め、Claude が決めました |') || !row.endsWith('The owner asked for this on 2026-11-26, and Claude decided it |')) bad.push('年表の行');
    need('国の仕組み', x['INSTITUTIONS.md'], ['画像は非公開のリポジトリで受け、' + N + ' 日以内に削除します（叙任の規程「日本の国籍の書類による確かめ」）。']);
    need('英語の国の仕組み', x['INSTITUTIONS.en.md'], ['The image is received in a private repository and deleted within ' + N + ' days']);
    /* 八、点検の記録の節：表の形と判定の数、引用は記した条文、取り寄せた文の所在と SHA-256、決めた者、弁護士の文、調べた法令。 */
    const a = String(x[AUD]), i = a.indexOf(HEAD), j = i < 0 ? -1 : a.indexOf('\n## ', i + 5), s = i < 0 ? '' : a.slice(i, j);
    if (!s || a.indexOf('\n## 調べた法令\n') < i) bad.push('記録の節');
    const KINDS = ['誤り', '根拠不足', '漏れ', '表現', '問題なし'];
    const rows = s.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 |') && !l.startsWith('| --- |')).map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
    const counted = KINDS.filter((k) => rows.some((y) => y[4] === k)).map((k) => k + ' ' + rows.filter((y) => y[4] === k).length + ' 件');
    const m = /\n判定は、([^。]+)で、合わせて (\d+) 件です。\n/.exec(s);
    if (rows.length < 10 || !rows.every((y) => y.length === 6 && KINDS.includes(y[4])) || !m || m[1].split('、').slice().sort().join() !== counted.slice().sort().join() || Number(m[2]) !== rows.length) bad.push('記録の表の形と判定の数');
    for (const y of rows) for (const q of [...y[2].matchAll(/「([^「」]+)」/g)].map((z) => z[1])) if (!y[1].startsWith('なし') && !y[1].split('、').some((l) => tx(l).replace(/\s+/g, '').includes(q.replace(/\s+/g, '')))) bad.push('記録の引用が記した条文にない：' + q.slice(0, 16));
    if (!rows.every((y) => y[5].includes('2026-11-26 に Claude が決めました'))) bad.push('記録の決めた者');
    need('記録の取り寄せた文', s, ['`8b038c5516187e33b1f81a905986639fa44e9ea9`', '（全文の SHA-256 は 1a83401710fae7d366d91bd0aff1d6c9d67264a6bf2b1c6176988eac5c46a804）', '> A deleted repository can be restored within 90 days, unless the repository was part of a fork network that is not currently empty.',
      '（全文の SHA-256 は 653d9ca14281d091d32c0919cba675f38aa6836b6e0212f1808d5f8fa4a6d460）', '（全文の SHA-256 は b99f61303568322df9cd36b94e7293c71cc16fb06f8035837d4c44af895874cf）', '> We will not otherwise use your private repository contents to develop or improve the Service.',
      '法務省の戸籍の案内の頁は、作業の環境から取り寄せられませんでした。拠っていません。', '\nこの節も、弁護士の確認は受けていません。\n']);
    if (!(ST.policies || []).some((p) => p.path === 'Policies/github-terms/github-terms-of-service.md' && p.commit === '166eb97e485b7de3cd5dbaf8c8d16e4310fda46c')) bad.push('記録が読んだ利用規約のコミットが、見張りの記したコミットと違う');
    need('調べた法令', a, ['\n2026-11-26 の「日本の国籍の書類による確かめ」では、番号利用法第2条・第19条・第20条、住民基本台帳法第7条・第30条の45、戸籍法第10条・第23条・第120条、旅券法第18条を読み、']);
    return bad;
  }
  const now = verdict(real);
  ok('日本の国籍の書類による確かめは、受付に戻ったあと（受付に戻る日と ' + FROM + ' の遅いほうから）だけ効き、受付のコードは印を求めて済んでいないと書き、規程・個人情報の取り扱い・利用規約・適法性の説明・様式・年表・国の仕組み・記録が日本語と英語でそろう。削除は ' + JSON.stringify(real['tools/knighting.js'].match(/const DOCUMENT_DAYS = (\d+);/)[1]) + ' 日、電子メールなし、Claude は画像を見ず、連絡先を足さず、番号利用法と戸籍法・旅券法・住民基本台帳法の前提は記した条文にある（' + SHOWN + ' に示した）',
    now.length === 0, now.join(' / '));
  const mut = (f, a, b) => { const v = String(real[f] || ''); if (!(typeof a === 'string' ? v.includes(a) : a.test(v))) throw new Error('検査 100 の壊し方が当たらない：' + f + '：' + String(a).slice(0, 30)); return Object.assign({}, real, { [f]: v.replace(a, b) }); };
  const breaks = [
    ['受付のコードの削除の日数を変える', mut('tools/knighting.js', 'const DOCUMENT_DAYS = 7;', 'const DOCUMENT_DAYS = 30;')],
    ['書類の確かめを受付に戻る前から効かせる', mut('tools/knighting.js', "  if (!reopen || !reopen.at) return false;\n", "  if (!reopen || !reopen.at) return jstDay(opened) >= JAPANESE_FROM;\n")],
    ['書類の確かめを 2026-12-15 より前から効かせる', mut('tools/knighting.js', ' && jstDay(opened) >= JAPANESE_FROM;\n}', ';\n}')],
    ['書類の確かめの印を見ない', mut('tools/knighting.js', "  result.rows.push([DOCUMENT_LABEL, has, has ? '' : '受付に戻ったあと、この印のない願い出は受けません']);\n", '')],
    ['済んでいないと書かない', mut('tools/knighting.js', "${result.document ? DOCUMENT_PENDING + '\\n' : ''}", '')],
    ['main が書類の確かめを足さない', mut('tools/knighting.js', '  addDocument(result, form, opened, reopen);\n', '')],
    ['受付に戻す決めを書く', mut('tools/knighting.js', 'const REOPEN = null;', "const REOPEN = { at: '2026-12-20T00:00:00+09:00', record: '試しの行' };")],
    ['様式の書類の確かめの印を先に必須にする', mut('tools/knighting-form.yml', 'this box is required after applications reopen).\n          required: false\n', 'this box is required after applications reopen).\n          required: true\n')],
    ['様式の印から個人番号を送らない誓いを外す', mut('tools/knighting-form.yml', '個人番号（マイナンバー）と、個人番号の見えるものは送りません（受付に戻ったあと', '（受付に戻ったあと')],
    ['様式の断りで電子メールを使うと書く', mut('tools/knighting-form.yml', 'issue には結果の一行だけを記します。電子メールは使いません。', 'issue には結果の一行だけを記します。電子メールでも受けます。')],
    ['規程の効力を受付の停止のあいだにする', mut('policies/knighting.md', '受付を止めているあいだは、この確かめを行いません。書類を求めず、受け取りません。', '受付を止めているあいだも、この確かめを行います。')],
    ['規程に旅券を受けると書く', mut('policies/knighting.md', '旅券は受けません。旅券法第18条第1項第1号は', '旅券も受けます。旅券法第18条第1項第1号は')],
    ['規程の個人番号の禁止の文を弱める', mut('policies/knighting.md', '個人番号を受け取らず、集めず、残しません。', '個人番号はなるべく受け取りません。')],
    ['規程から氏名を隠す定めを外す', mut('policies/knighting.md', '隠すのは、本籍、筆頭者の氏名、願い出た人の氏名、生年月日、', '隠すのは、本籍、筆頭者の氏名、生年月日、')],
    ['規程に電子メールでも受けると書く', mut('policies/knighting.md', '電子メールも、ほかのサービスも使いません。', '電子メールでも受けます。')],
    ['規程から Claude が画像を見ない文を外す', mut('policies/knighting.md', 'Claude は、画像を見ません。Claude は、この非公開のリポジトリを作らず、開かず、読みません。', '')],
    ['規程の削除の日数を変える', mut('policies/knighting.md', '作った日から 7 日以内に削除します。画像を見たときは', '作った日から 30 日以内に削除します。画像を見たときは')],
    ['規程から偽りを除けない文を外す', mut('policies/knighting.md', '偽った書類や、ほかの人の証明書でないことは、この確かめでは除けません。\n', '')],
    ['規程に連絡先を足す', mut('policies/knighting.md', '連絡先は尋ねず、新しく公開もしません。', '連絡先は尋ねず、新しく公開もしません。届かないときは ' + ['nusquama-check', 'example.com'].join('@') + ' に送ります。')],
    ['英語の規程から Claude の文を外す', mut('policies/knighting.en.md', 'Claude does not see the images. ', '')],
    ['英語の規程に電子メールを使うと書く', mut('policies/knighting.en.md', 'Neither email nor any other service is used.', 'Email may also be used.')],
    ['番号利用法第20条の記した文を変える', mut('verification/statutes-texts.json', '特定個人情報（他人の個人番号を含むものに限る。）を収集し、又は保管してはならない。', '特定個人情報を保管してはならない。')],
    ['戸籍法第23条の記した文から国籍を外す', mut('verification/statutes-texts.json', '死亡し、失踪の宣告を受け、又は国籍を失つた者も、同様である。', '死亡し、又は失踪の宣告を受けた者も、同様である。')],
    ['住民票の記載事項に国籍を足す', mut('verification/statutes-texts.json', '八の二 個人番号（', '八の一 国籍 八の二 個人番号（')],
    ['見張りの表から番号利用法第19条を外す', (() => { const t = JSON.parse(real['verification/statutes.json']); t.statutes = t.statutes.filter((e) => !(e.name === '番号利用法' && e.article === '19')); return Object.assign({}, real, { 'verification/statutes.json': JSON.stringify(t) }); })()],
    ['個人情報の取り扱いから要配慮でない文を外す', mut('policies/privacy.md', '日本の国籍を持つかどうかは、要配慮個人情報として扱いません。', '')],
    ['個人情報の取り扱いの削除の日数を変える', mut('policies/privacy.md', '運営者は、非公開のリポジトリを、作った日から 7 日以内に削除します。', '運営者は、非公開のリポジトリを、作った日から 90 日以内に削除します。')],
    ['個人情報の取り扱いから D.4 の断りを外す', mut('policies/privacy.md', 'E.3 は、この許しから非公開のリポジトリの中身を除くとは書いていません。', '')],
    ['英語の個人情報の取り扱いに電子メールで受けると書く', mut('policies/privacy.en.md', 'The image is received neither by email nor through any other service.', 'The image may be received by email.')],
    ['英語の個人情報の取り扱いに連絡先を足す', mut('policies/privacy.en.md', 'No Individual Number (My Number) is received.', 'No Individual Number (My Number) is received. Questions: ' + ['03', '1234', '5678'].join('-') + '.')],
    ['予告を外す', mut('policies/terms.md', /\n予告：受付に戻ったあとの叙任の願い出では、日本の国籍を持つことを、[^\n]*/, '')],
    ['英語の予告の示した日を変える', mut('policies/terms.en.md', '"Checking Japanese nationality by document"; shown on 2026-11-26).', '"Checking Japanese nationality by document"; shown on 2026-12-15).')],
    ['「二つの予告」の下に予告を一つ足す', mut('policies/terms.md', '（[叙任の規程](./knighting.md)「日本の国籍の書類による確かめ」。2026-11-26 に示しました）。\n', '（[叙任の規程](./knighting.md)「日本の国籍の書類による確かめ」。2026-11-26 に示しました）。\n予告：試し。\n')],
    ['利用規約から偽った書類を外す', mut('policies/terms.md', '- 受付に戻ったあとの日本の国籍の書類による確かめで、偽った書類や、ほかの人の書類を見せること。\n', '')],
    ['適法性の説明から条文の印を外す', mut('policies/legality.md', '<!-- 条文 戸籍法 第23条、戸籍法 第120条、旅券法 第18条、住民基本台帳法 第7条、住民基本台帳法 第30条の45、番号利用法 第19条、番号利用法 第20条 -->', '')],
    ['年表の行から Claude の文を外す', mut('README.md', '電子メールは使わない。Claude は画像を見ない。受付は止めたまま。', '電子メールは使わない。受付は止めたまま。')],
    ['トップの頁の削除の日数を変える', mut('README.md', '画像は非公開のリポジトリで受けて 7 日以内に削除し', '画像は非公開のリポジトリで受けて 30 日以内に削除し')],
    ['記録の判定の数を変える', mut(AUD, '判定は、漏れ 3 件、問題なし 9 件で、合わせて 12 件です。', '判定は、漏れ 2 件、問題なし 10 件で、合わせて 12 件です。')],
    ['記録の引用を一字変える', mut(AUD, '「死亡し、失踪の宣告を受け、又は国籍を失つた者も、同様である。」', '「死亡し、失踪の宣告を受け、又は国籍を失った者も、同様である。」')],
    ['記録の取り寄せた文の SHA-256 を変える', mut(AUD, '1a83401710fae7d366d91bd0aff1d6c9d67264a6bf2b1c6176988eac5c46a804', '1'.repeat(64))],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-30：会って話をする確かめと、会った場での叙任', '\n## 2026-11-30：会って話をする確かめと、会った場での叙任')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：受付のコード（日数・効く時の二つ・印・済んでいない文・main・受付に戻す決め）・様式（先に必須・個人番号の誓い・電子メール）・規程（効く時・旅券・個人番号・氏名・電子メール・Claude・日数・偽り・連絡先、英語の二つ）・記した条文（番号利用法第20条・戸籍法第23条・住民票）・見張りの表・個人情報の取り扱い（要配慮・日数・D.4、英語の電子メールと連絡先）・予告と示した日と数・利用規約・適法性の説明の印・年表・トップの頁・記録（判定の数・引用・SHA-256・弁護士）のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n101. 会って話をする確かめと、会った場での叙任（2026-11-30）：受付に戻ったあと（受付に戻る日と 2026-12-15 の遅いほうから）だけ効き、日本の国内の人目のある公共の場所で 10 時から 17 時に会い、日時と場所は非公開のリポジトリでだけ決めて 7 日（会わなければ 30 日）以内に削除し、四つを確かめた場でだけ呼び名を口で贈り、式典も物もなく、何も受け渡さず、結果の一行と名簿の行を 7 日以内に記す');
{
  /* 2026-11-30（日本時間）に利用者が「直接会って話をして確認するところまで込みにして」と求め、同じ日に「叙任も会った場で行う」と決めた。
   * 細かな定めは Claude が決めた（点検の記録「2026-11-30：会って話をする確かめと、会った場での叙任」）。受付に戻すことは決めない。受付の停止の行（検査 99）はそのまま。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-30：会って話をする確かめと、会った場での叙任\n';
  const FROM = '2026-12-15', SHOWN = '2026-11-30';
  const files = ['tools/knighting.js', 'tools/knighting-form.yml', 'policies/knighting.md', 'policies/knighting.en.md', 'policies/privacy.md', 'policies/privacy.en.md', 'policies/terms.md', 'policies/terms.en.md',
    'policies/legality.md', 'policies/legality.en.md', 'INSTITUTIONS.md', 'INSTITUTIONS.en.md', 'MISSION.md', 'MISSION.en.md', 'PRESS.md', 'PRESS.en.md', 'README.md', AUD, 'verification/legal-matrix.json'];
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const load = (src) => { const m = { exports: {} }; new Function('module', 'exports', 'require', '__dirname', '__filename', String(src).replace(/^#![^\n]*/, ''))(m, m.exports, require, path.join(ROOT, 'tools'), path.join(ROOT, 'tools', 'knighting.js')); return m.exports; };
  const sec = (t, h, lv = '## ') => { const i = String(t).indexOf('\n' + lv + h + '\n'); if (i < 0) return ''; const j = String(t).indexOf('\n' + lv, i + lv.length + 1); const k = String(t).indexOf('\n## ', i + lv.length + 1); const e = [j, k].filter((n) => n > 0); return String(t).slice(i, e.length ? Math.min(...e) : undefined); };
  const CONTACT = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\b0\d{1,4}-\d{1,4}-\d{3,4}\b|〒|\b\d{3}-\d{4}\b|mailto:|tel:/;
  function verdict(x) {
    const bad = [];
    const need = (f, t, list) => list.forEach((s) => { if (!String(t).includes(s)) bad.push(f + '：' + s.slice(0, 40)); });
    const never = (f, t, list) => list.forEach((s) => { if (String(t).includes(s)) bad.push(f + 'に、あってはならない文：' + s.slice(0, 40)); });
    let K, MX;
    try { K = load(x['tools/knighting.js']); MX = JSON.parse(x['verification/legal-matrix.json']); } catch (e) { return ['読めない：' + e.message]; }
    /* 一、受付のコード：効く時は書類の確かめと同じ（受付に戻る決めがないあいだは効かない）。印を求め、済んでいないと書き、会う日時も場所も扱わない。 */
    if (K.REOPEN !== null) bad.push('受付に戻す決めがある（この確かめは受付に戻すことを決めない）');
    if (typeof K.addMeeting !== 'function' || typeof K.MEETING !== 'string') return bad.concat(['受付のコードに会って話をする確かめがない']);
    if (K.MEETING_DAYS !== 7 || K.MEETING_MAX_DAYS !== 30) bad.push('削除の日数が 7 と 30 でない');
    const yml = x['tools/knighting-form.yml'];
    const box = [...yml.matchAll(/^        - label: (.+)\n          required: (true|false)$/gm)].find((m) => m[1].startsWith(K.MEETING + '。'));
    if (!box || box[2] !== 'false') bad.push('様式の会って話をする確かめの印（ないか、受付に戻る前に必須）');
    else need('様式の会って話をする確かめの印', box[1], ['会う日時と場所は運営者が招く非公開のリポジトリでだけ決め、それが GitHub（米国）で扱われることに同意します。', '本人が会い、代わりの人を来させません', 'I will come in person, and will not send anyone in my place']);
    if (K.requiredOaths(yml).some((o) => o.startsWith(K.MEETING))) bad.push('必ず印を付ける誓いに会って話をする確かめの印が入る');
    need('様式の断り', yml, ['運営者が日本の国内の人目のある公共の場所で、日本時間の 10 時から 17 時のあいだに会って、話をして確かめます。', '会った日から 7 日以内（会わなかったときも作った日から 30 日以内）に削除します。電子メールと電話は使わず、連絡先も、本名・住所・身分証も尋ねません。',
      '確かめられたときは、その場で騎士の呼び名を口で贈って叙任し、式典はせず、物も渡しません', 'in a public place where other people are around, between 10:00 and 17:00 Japan time', 'Email and telephone are not used', 'there is no ceremony, and no object is handed over']);
    const R1 = { at: '2026-12-20T00:00:00+09:00', record: 'x' }, R0 = { at: '2026-12-01T00:00:00+09:00', record: 'x' };
    const body = (ticks) => '### 訂正への公開のリンク\n\nhttps://github.com/a/b/commit/0123abc\n\n### ' + K.PUBLISHED_FIELD + '\n\n2026-01-10\n\n### 何を誤り、どう正したか\n\nブログの記事で年を誤り、追記で正しました。\n\n### ' + K.PLACES_FIELD + '\n\n履歴書・名刺・広告\n\n### 誓い\n\n' + ticks.join('\n') + '\n';
    const oaths = K.requiredOaths(yml), docBox = [...yml.matchAll(/^        - label: (.+)\n          required: (true|false)$/gm)].find((m) => m[1].startsWith(K.DOCUMENT + '。'));
    const full = oaths.map((o) => '- [X] ' + o).concat(K.DATED.map((d) => '- [X] ' + d.text), docBox ? ['- [X] ' + docBox[1]] : []);
    const run = (ticks, at, reopen) => { const f = K.parse(body(ticks)); const r = K.check(f, at, oaths); K.addDocument(r, f, at, reopen); return K.addMeeting(r, f, at, reopen); };
    const mbox = box ? ['- [X] ' + box[1]] : [];
    const at = '2026-12-21T00:00:00+09:00';
    const cases = [[run(full.concat(mbox), at, null).meeting, undefined], [run(full.concat(mbox), at, R1).meeting, true], [run(full.concat(mbox), '2026-12-19T23:59:00+09:00', R1).meeting, undefined],
      [run(full.concat(mbox), '2026-12-10T00:00:00+09:00', R0).meeting, undefined], [run(full.concat(mbox), FROM + 'T00:00:00+09:00', R0).meeting, true]];
    if (!cases.every(([a, b]) => a === b)) bad.push('会って話をする確かめが効く時（受付に戻る前・2026-12-15 より前に効く、または後に効かない）');
    const shut = run(full, at, null), noBox = run(full, at, R1), withBox = run(full.concat(mbox), at, R1);
    if (!shut.ok || K.comment(shut).includes(K.MEETING_PENDING)) bad.push('受付に戻る前に、会って話をする確かめを求めるか書く');
    if (noBox.ok || !noBox.rows.some((r) => r[0] === K.MEETING_LABEL && !r[1])) bad.push('受付に戻ったあと、会って話をする確かめの印のない願い出を通す');
    if (!withBox.ok || !withBox.meeting || !K.comment(withBox).includes(K.MEETING_PENDING)) bad.push('受付に戻ったあと、整った願い出のコメントが、会って話をする確かめは済んでいないと書かない');
    need('済んでいないという文', K.MEETING_PENDING, ['会って話をする確かめは、まだ済んでいません。', '日本の国内の人目のある公共の場所で、日本時間の 10 時から 17 時のあいだに会う日時と場所を、そこでだけ決めます。', '会って四つを確かめられたときだけ、その場で騎士の呼び名を口で贈って叙任し、式典はせず、物も渡しません。',
      '会う日時と場所はこの issue に書きません。電子メールと電話は使いません。', '会った日から 7 日以内、会わなかったときも作った日から 30 日以内に削除します']);
    if (!/  addDocument\(result, form, opened, reopen\);\n  addMeeting\(result, form, opened, reopen\);\n/.test(x['tools/knighting.js'])) bad.push('main が会って話をする確かめを足さない');
    /* 二、叙任の規程の節（日本語と英語）。 */
    const mj = sec(x['policies/knighting.md'], '会って話をする確かめ'), me = sec(x['policies/knighting.en.md'], 'Meeting and talking in person');
    if (!mj || !me) return bad.concat(['叙任の規程に会って話をする確かめの節がない（日本語か英語）']);
    need('叙任の規程「会って話をする確かめ」', mj, ['この確かめと、会った場での叙任が効力を生じるのは、受付に戻る日と ' + FROM + ' の、遅いほうの日です。', '受付を止めているあいだは、この確かめを行わず、叙任もしません。会う日時や場所も決めません。',
      'この節は、受付に戻すことを決めるものではありません。', 'この確かめは、ほかの節の条件に加わります。どの条件も外しません。', 'この確かめは、' + SHOWN + ' に利用者が求めました。叙任を会った場で行うことも、同じ日に利用者が決めました。細かな定めは、同じ日に Claude が決めました。',
      'この確かめは、「日本の国籍の書類による確かめ」の結果が「確かめた」と記されたあとに行います。', '会う日は、叙任を決められる最も早い日より前にしません', '四つのすべてを確かめ、ほかのすべての条件と書類の確かめが満たされて記されているときだけ、運営者は、その場で叙任を決め、叙任します。', '四つのどれかを確かめられなかったときは、叙任しません。',
      '会うのは、運営者本人と、願い出た人本人です。', '18 歳以上です。', '成人の付き添いを一人まで', '代わりの人とは会いません。',
      '会うのは、日本の国内の、人目のある公共の場所です。', '家、宿、車の中、個室、カラオケの部屋では会いません。', '会う時間は、日本時間の 10 時から 17 時のあいだに限ります。',
      'そのリポジトリに招くのは、願い出の issue を開いた GitHub のアカウントだけです。', '会う日時と場所は、そのリポジトリでだけ決めます。願い出の公開の issue には書きません。', '電子メールも、電話も、ほかのサービスも使いません。', '連絡先は尋ねず、教え合わず、新しく公開もしません。',
      '運営者は、このリポジトリを、会った日から 7 日以内に削除します。会わなかったときも、作った日から 30 日以内に削除します。', '作った日から 30 日のうちに日時と場所が決まらなかったときは、確かめられなかったとします。', '削除したリポジトリを、運営者は戻しません。',
      'Claude は、このリポジトリを作らず、開かず、読みません。この確かめと会った場での叙任は、運営者だけが行います。',
      '1. 願い出た人が、自分の端末で、願い出の issue を開いた GitHub のアカウントにログインしている画面を見せること。運営者は、その端末に触れません。', '2. 「日本の国籍の書類による確かめ」で見た証明書の原本を、画像と同じところを紙で隠したまま見せること。', '写真を撮らず、触れず、写しません。',
      '3. 願い出に書いた誤りとその訂正を、願い出た人が自分の言葉で説明すること。', '4. 様式の誓いの印が自分の付けたものであると、願い出た人が口で確かめること。',
      '会った場での叙任は、運営者が、騎士の呼び名を口で贈る形だけで行います。', '叙任の式典はしません。誓いを立てる儀式もしません。', '書状・記章・証書などの物を、渡さず、送りません。', '会った場でも、何も渡さず、何も受け取りません（王国基本法第六条）。',
      '本名・住所・連絡先・学校・勤め先を尋ねません。', '顔の写真の付いた身分証を求めません。', '運営者は、写真も動画も音声も記録しません。', '金銭や物品を受け渡しません。相手の飲食の代金も払いません。', '交通費を含めて、それぞれが自分の分を払います。', '会った場の外では、叙任しません。',
      'どちらも、理由を言わずに、いつでも話を終えられます。', '四つを確かめ終える前に話が終わったときは、確かめられなかったとします。', '続けると安全でないと運営者が判断したときも、確かめられなかったとします。', '確かめられなかったときは、叙任しません。',
      '運営者は、会った日から 7 日以内に、願い出の公開の issue に一行を記します。', '「会って話をする確かめ：確かめた（日付）」か「会って話をする確かめ：確かめられなかった（日付）」です。', '名簿の叙任の日は、会った日です。叙任は、名簿の行が記録です。',
      '会った場所、時刻、見た目、付き添い、見聞きしたことは、どこにも記しません。', '確かめられなかった願い出は、断ります（「断ること」）。', '偽った原本でないことは、この確かめでは除けません。', '変える内容と効力の生じる日は、' + SHOWN + ' に、利用規約「変更と終了」で示しました。']);
    need('英語の叙任の規程「Meeting and talking in person」', me, ['take effect on the later of the day applications reopen and ' + FROM + '.', 'While applications are paused, this check is not carried out and no one is knighted.', 'The owner asked for this check on ' + SHOWN + '. The owner also decided on the same day that knighting is done at the meeting. Claude decided the details on the same day.',
      'Only when all four are checked, and every other condition and the document check are met and recorded, does the operator decide on the knighting and knight the applicant there.', 'If any of the four could not be checked, no one is knighted.',
      'in a public place where other people are around', 'There is no meeting in a home, lodging, a car, a private room or a karaoke room.', 'The meeting is only between 10:00 and 17:00 Japan time.',
      'Neither email, nor telephone, nor any other service is used.', 'No contact details are asked for or exchanged, and no new contact is published.', 'within 7 days after the day of the meeting. If there is no meeting, it is deleted within 30 days of its creation.',
      'Claude does not create, open or read this repository. Only the operator carries out this check and the knighting at the meeting.', 'The operator does not touch the device.', 'The operator takes no photograph, does not touch it and makes no copy.',
      'Knighting at the meeting is done only by the operator giving the name of knight by word of mouth.', 'There is no knighting ceremony. There is no ritual of taking an oath either.', 'No letter, insignia, certificate or other object is handed over or sent.', 'At the meeting too, nothing is handed over and nothing is received (Basic Law, Article 6).',
      'No identity document with a photograph of the face is asked for.', 'The operator records no photograph, video or sound.', 'Neither pays for the other\'s food or drink.', 'No one is knighted outside the meeting.',
      'Either may end the talk at any time without giving a reason.', 'When the result is "could not be checked", no one is knighted.', 'The date of knighting on the roll is the day of the meeting.', 'The place, the time, appearance, companions and anything seen or heard are recorded nowhere.', 'It does not exclude a forged original.']);
    if ((mj.match(/^### /gm) || []).length !== (me.match(/^### /gm) || []).length || (mj.match(/^### /gm) || []).length !== 10) bad.push('節の小見出しの数（日本語と英語で 10）');
    for (const [f, t] of [['叙任の規程の節', mj], ['英語の叙任の規程の節', me]]) { const c = CONTACT.exec(t); if (c) bad.push(f + 'に連絡先の形：' + c[0]); }
    need('叙任の規程の各節', x['policies/knighting.md'], ['受付に戻ったあとは、「会って話をする確かめ」の条件も、足した条件に加わります。', '受付に戻ったあとは、「会って話をする確かめ」を受ける印も付けます。', '- 受付に戻ったあと、「会って話をする確かめ」の四つを、会った場で確かめたこと。運営者は、それを確かめた場でだけ叙任を決め、叙任します。',
      '受付に戻ったあとの「会って話をする確かめ」でも、本名・住所・連絡先を尋ねず、顔の写真の付いた身分証を求めません。', '- 受付に戻ったあと、「会って話をする確かめ」で確かめられなかったもの。', '会った日から 7 日以内に、このコメントを書き、名簿に行を足します。名簿の叙任の日は、会った日です',
      '叙任を会った場で行うことは、' + SHOWN + ' に利用者が決めました。細かな定めは、同じ日に Claude が決めました。']);
    need('英語の叙任の規程の各節', x['policies/knighting.en.md'], ['After applications reopen, the condition in "Meeting and talking in person" is also one of the added conditions.', 'The operator decides on knighting, and knights the applicant, only at the meeting where they were checked.', '- After applications reopen, an application whose "Meeting and talking in person" was not confirmed.',
      'within 7 days after the day of the meeting. The date of knighting on the roll is the day of the meeting', 'The owner decided on ' + SHOWN + ' that knighting is done at the meeting. Claude decided the details on the same day.']);
    never('叙任の規程', x['policies/knighting.md'], ['叙任の式典や、会って授けることはしません。', '叙任は、すべてオンラインで行います。']);
    never('英語の叙任の規程', x['policies/knighting.en.md'], ['There is no knighting ceremony and no conferral in person.', 'Knighting is done entirely online.']);
    /* 三、個人情報の取り扱い・利用規約・適法性の説明・国の仕組み・声明・紹介・トップ（日本語と英語）。 */
    const pj = sec(x['policies/privacy.md'], '会って話をする確かめで扱うもの'), pe = sec(x['policies/privacy.en.md'], 'What meeting in person involves');
    need('個人情報の取り扱い「会って話をする確かめで扱うもの」', pj, ['扱うのは、運営者が願い出ごとに作る非公開のリポジトリで決める、会う日時と場所だけです。', '会う日時と場所は、会うことにだけ使います。', '会った場で運営者が見聞きしたことは、どこにも記しません。', '運営者は、写真も動画も音声も記録しません。',
      '外国にある第三者への提供（個人情報保護法第28条）として扱い、様式の印で同意を受けます。', 'Claude は、このリポジトリを開かず、読みません。', '会った日から 7 日以内に削除します。会わなかったときも、作った日から 30 日以内に削除します。']);
    need('英語の個人情報の取り扱い', pe, ['What is handled is only the date and place of the meeting', 'Nothing the operator sees or hears at the meeting is recorded anywhere.', 'Claude does not open or read this repository.', 'within 30 days of its creation']);
    need('個人情報の取り扱いの各節', x['policies/privacy.md'], ['受付に戻ったあとの「会って話をする確かめ」で決める日時と場所は、叙任を判断することのうち、会って確かめることにだけ使います。', '受付に戻ったあとの会って話をする確かめの日時と場所は、会った日から 7 日以内に']);
    const tj = String(x['policies/terms.md']).split('\n').filter((l) => l.startsWith('予告：受付に戻ったあとの叙任の願い出では、運営者が願い出た人と日本の国内で会い'));
    const te = String(x['policies/terms.en.md']).split('\n').filter((l) => l.startsWith('Notice: in applications for knighting after reopening, the operator meets the applicant in Japan'));
    if (tj.length !== 1 || te.length !== 1) bad.push('予告（日本語と英語に一つずつ）');
    else {
      need('予告', tj[0], ['効力を生じるのは、受付に戻る日と ' + FROM + ' の、遅いほうの日です。', '受付を止めているあいだは、この確かめを行わず、叙任もしません。', '叙任の式典はせず、書状・記章・証書などの物を渡さず、送りません。', '日本時間の 10 時から 17 時のあいだだけです。', '電子メールと電話は使わず', '名簿の叙任の日は、会った日です。']);
      need('英語の予告', te[0], ['later of the day applications reopen and ' + FROM, 'There is no knighting ceremony, and no letter, insignia, certificate or other object is handed over or sent.', 'Email and telephone are not used']);
      const sj = (/。(\d{4}-\d{2}-\d{2}) に示しました）。$/.exec(tj[0]) || [])[1], se = (/; shown on (\d{4}-\d{2}-\d{2})\)\.$/.exec(te[0]) || [])[1];
      if (sj !== SHOWN || se !== SHOWN || !(SHOWN < FROM)) bad.push('予告の示した日が ' + SHOWN + ' でないか、効力の日より後でない');
    }
    need('利用規約', x['policies/terms.md'], ['- 受付に戻ったあとの会って話をする確かめで、偽った原本や、ほかの人の原本を見せること。ほかの人を、本人の代わりに来させること。', '次の予告は、' + SHOWN + ' に示したものです。' + SHOWN + ' に利用者が求め、叙任を会った場で行うことも利用者が決めました。']);
    need('英語の利用規約', x['policies/terms.en.md'], ['- Showing a forged original, or another person\'s original, at the meeting in person after applications reopen, or sending another person to the meeting in one\'s place.']);
    need('適法性の説明', x['policies/legality.md'], ['- 受付に戻ったあとは、このほかに、会って話をする確かめのために、運営者だけが、願い出ごとの非公開のリポジトリで会う日時と場所を決め', '会った場で授けても、授ける行いは日本の中で起き、授けるのも受けるのも日本にいる人である。', 'それでも、イタリアから名簿が読めることが結果に当たるかの一点は、会って授けることでは決まらない。',
      '第 7 条第 5 号と第 8 条の点も、授ける所が会った場に替わることで決まるのではない。受付に戻すために要る確かめの行は、変えない。']);
    need('英語の適法性の説明', x['policies/legality.en.md'], ['Still, the one point of whether the roll being readable from Italy is a result is not settled by conferring in person.', 'The row of checks required for reopening does not change.']);
    never('適法性の説明', x['policies/legality.md'], ['会って授けることはせず']);
    never('英語の適法性の説明', x['policies/legality.en.md'], ['no conferral in person']);
    for (const f of ['INSTITUTIONS.md', 'MISSION.md', 'PRESS.md', 'README.md', 'policies/terms.md']) never(f, x[f], ['会って授けることはせず', '会って授けることはしません', '叙任は、すべてオンラインで行います']);
    for (const f of ['INSTITUTIONS.en.md', 'MISSION.en.md', 'PRESS.en.md', 'policies/terms.en.md']) never(f, x[f], ['no conferral in person', 'Knighting is done entirely online']);
    const row = String(x['README.md']).split('\n').find((l) => l.startsWith('| ' + SHOWN + '（日本時間） | 受付に戻ったあと（受付に戻る日と ' + FROM + ' の遅いほうから）、運営者が願い出た人と日本の国内で会い'));
    if (!row) bad.push('年表の行');
    else need('年表の行', row, ['叙任の式典はせず、書状・記章・証書などの物を渡さず、送らない。', 'Claude はリポジトリを開かない。受付は止めたまま。', 'Claude does not open the repository. Applications stay paused.']);
    /* 四、義務の表と点検の記録。 */
    const duty = JSON.stringify(MX);
    need('義務の表', duty, ['会って話をする確かめの場の外で授けず、そこでも口で呼び名を贈るだけにする（式典・書状や物の受け渡しと送付をしない）']);
    if (duty.includes('オンラインの外で授けない（式典・会って授けること')) bad.push('義務の表に前の義務が残る');
    const a = x[AUD], i = a.indexOf(HEAD);
    if (i < 0) return bad.concat(['記録の節がない']);
    const s = a.slice(i, a.indexOf('\n## ', i + HEAD.length));
    const rows = s.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所') && !l.startsWith('| ---')).map((l) => l.split(' | '));
    const count = (k) => rows.filter((y) => y[4] === k).length;
    const m = /判定は、漏れ (\d+) 件、表現 (\d+) 件、問題なし (\d+) 件で、合わせて (\d+) 件です。/.exec(s);
    if (!m || +m[1] !== count('漏れ') || +m[2] !== count('表現') || +m[3] !== count('問題なし') || +m[4] !== rows.length) bad.push('記録の判定の数');
    const days = (Date.parse(FROM) - Date.parse(SHOWN)) / 86400000 - 1;
    need('記録', s, [SHOWN + ' に公開すれば、満 ' + days + ' 日です。', '受付に戻すには、これまでどおり「イタリアの法令が叙任に及ばないことの確かめ」の行が要ります。この節は、その行を記していません。', 'Claude が日時と場所を決めるリポジトリを読む案。', SHOWN + ' に Claude が決めました。', '\nこの節も、弁護士の確認は受けていません。\n']);
    if (days < 14) bad.push('予告から効力の日までの満の日数が 14 日に足りない');
    return bad;
  }
  const now = verdict(real);
  ok('会って話をする確かめと会った場での叙任は、受付に戻ったあと（受付に戻る日と 2026-12-15 の遅いほうから）だけ効き、受付のコードは印を求めて済んでいないと書き、規程・個人情報の取り扱い・利用規約・適法性の説明・様式・年表・国の仕組み・声明・紹介・義務の表・記録が日本語と英語でそろう。公共の場所で 10 時から 17 時、非公開のリポジトリで 7 日と 30 日、電子メールと電話なし、Claude は開かず、四つを確かめた場でだけ口で呼び名を贈り、式典も物も受け渡しもない（' + SHOWN + ' に示した）',
    now.length === 0, now.join(' / '));
  const mut = (f, a, b) => { const v = String(real[f] || ''); if (!(typeof a === 'string' ? v.includes(a) : a.test(v))) throw new Error('検査 101 の壊し方が当たらない：' + f + '：' + String(a).slice(0, 30)); return Object.assign({}, real, { [f]: v.replace(a, b) }); };
  const breaks = [
    ['受付のコードの削除の日数を変える', mut('tools/knighting.js', 'const MEETING_DAYS = 7;', 'const MEETING_DAYS = 14;')],
    ['受付のコードの決まらないときの日数を変える', mut('tools/knighting.js', 'const MEETING_MAX_DAYS = 30;', 'const MEETING_MAX_DAYS = 90;')],
    ['会って話をする確かめを受付に戻る前から効かせる', mut('tools/knighting.js', "function addMeeting(result, form, opened, reopen = REOPEN) {\n  if (!documentDue(opened, reopen)) return result;", "function addMeeting(result, form, opened, reopen = REOPEN) {\n  if (jstDay(opened) < JAPANESE_FROM) return result;")],
    ['会って話をする確かめの印を見ない', mut('tools/knighting.js', "  result.rows.push([MEETING_LABEL, has, has ? '' : '受付に戻ったあと、この印のない願い出は受けません']);\n", '')],
    ['済んでいないと書かない', mut('tools/knighting.js', "${result.meeting ? MEETING_PENDING + '\\n' : ''}", '')],
    ['main が会って話をする確かめを足さない', mut('tools/knighting.js', '  addMeeting(result, form, opened, reopen);\n', '')],
    ['済んでいない文に式典をすると書く', mut('tools/knighting.js', '叙任し、式典はせず、物も渡しません。', '叙任の式典を行います。')],
    ['様式の印を先に必須にする', mut('tools/knighting-form.yml', 'I will come in person, and will not send anyone in my place (this box is required after applications reopen).\n          required: false\n', 'I will come in person, and will not send anyone in my place (this box is required after applications reopen).\n          required: true\n')],
    ['様式の印から代わりの人の誓いを外す', mut('tools/knighting-form.yml', '本人が会い、代わりの人を来させません', '本人が会います')],
    ['様式の断りで電話を使うと書く', mut('tools/knighting-form.yml', '電子メールと電話は使わず、連絡先も、本名・住所・身分証も尋ねません。', '電話で日時を決めます。')],
    ['規程の効力を受付の停止のあいだにする', mut('policies/knighting.md', '受付を止めているあいだは、この確かめを行わず、叙任もしません。会う日時や場所も決めません。', '受付を止めているあいだも、この確かめを行います。')],
    ['規程の時間を夜まで延ばす', mut('policies/knighting.md', '会う時間は、日本時間の 10 時から 17 時のあいだに限ります。', '会う時間は、日本時間の 10 時から 22 時のあいだに限ります。')],
    ['規程から会わない場所を外す', mut('policies/knighting.md', '家、宿、車の中、個室、カラオケの部屋では会いません。\n', '')],
    ['規程に電話を使うと書く', mut('policies/knighting.md', '電子メールも、電話も、ほかのサービスも使いません。', '電話で決めることもあります。')],
    ['規程の削除の日数を変える', mut('policies/knighting.md', '運営者は、このリポジトリを、会った日から 7 日以内に削除します。', '運営者は、このリポジトリを、会った日から 30 日以内に削除します。')],
    ['規程から Claude が開かない文を外す', mut('policies/knighting.md', 'Claude は、このリポジトリを作らず、開かず、読みません。この確かめと会った場での叙任は、運営者だけが行います。', '')],
    ['規程から端末に触れない文を外す', mut('policies/knighting.md', 'ログインしている画面を見せること。運営者は、その端末に触れません。', 'ログインしている画面を見せること。')],
    ['規程に原本の写真を撮ると書く', mut('policies/knighting.md', '写真を撮らず、触れず、写しません。', '写真を撮って残します。')],
    ['規程の会った場の叙任に式典を足す', mut('policies/knighting.md', '叙任の式典はしません。誓いを立てる儀式もしません。', '短い叙任の式典をします。')],
    ['規程の会った場の叙任で記章を渡す', mut('policies/knighting.md', '書状・記章・証書などの物を、渡さず、送りません。\n贈るのは', '記章を一つ渡します。\n贈るのは')],
    ['規程に飲食の代金を払うと書く', mut('policies/knighting.md', '金銭や物品を受け渡しません。相手の飲食の代金も払いません。', '飲食の代金は運営者が払います。')],
    ['規程に身分証を見ると書く', mut('policies/knighting.md', '顔の写真の付いた身分証を求めません。\n運営者は、写真も動画も音声も', '顔の写真の付いた身分証を見せてもらいます。\n運営者は、写真も動画も音声も')],
    ['規程の安全の文を外す', mut('policies/knighting.md', 'どちらも、理由を言わずに、いつでも話を終えられます。\n', '')],
    ['規程に確かめる前に叙任すると書く', mut('policies/knighting.md', '四つのどれかを確かめられなかったときは、叙任しません。', '四つのどれかを確かめられなかったときも、叙任することがあります。')],
    ['規程に会った場所を記すと書く', mut('policies/knighting.md', '会った場所、時刻、見た目、付き添い、見聞きしたことは、どこにも記しません。', '会った場所と時刻は、issue に記します。')],
    ['叙任とはに前の約束を戻す', mut('policies/knighting.md', '叙任の式典はしません。書状・記章・証書などの物を、渡さず、送りません。会った場でも、', '叙任の式典や、会って授けることはしません。会った場でも、')],
    ['英語の規程から何も受け取らない文を外す', mut('policies/knighting.en.md', 'At the meeting too, nothing is handed over and nothing is received (Basic Law, Article 6).', '')],
    ['英語の規程に夜も会うと書く', mut('policies/knighting.en.md', 'The meeting is only between 10:00 and 17:00 Japan time.', 'The meeting may be at any hour.')],
    ['英語の規程から小見出しを一つ外す', mut('policies/knighting.en.md', '\n### Safety\n', '\n')],
    ['規程に連絡先を足す', mut('policies/knighting.md', '連絡先は尋ねず、教え合わず、新しく公開もしません。', '連絡先は尋ねず、教え合わず、新しく公開もしません。迷ったときは ' + ['meet', 'example.com'].join('@') + ' へ。')],
    ['個人情報の取り扱いに見聞きしたことを記すと書く', mut('policies/privacy.md', '会った場で運営者が見聞きしたことは、どこにも記しません。', '会った場で運営者が見聞きしたことは、メモに残します。')],
    ['個人情報の取り扱いから第28条を外す', mut('policies/privacy.md', '外国にある第三者への提供（個人情報保護法第28条）として扱い、様式の印で同意を受けます。\nClaude は、このリポジトリを', '扱います。\nClaude は、このリポジトリを')],
    ['英語の個人情報の取り扱いから Claude の文を外す', mut('policies/privacy.en.md', 'Claude does not open or read this repository.', '')],
    ['予告を外す', mut('policies/terms.md', /\n予告：受付に戻ったあとの叙任の願い出では、運営者が願い出た人と日本の国内で会い[^\n]*/, '')],
    ['英語の予告の示した日を変える', mut('policies/terms.en.md', '"Meeting and talking in person"; shown on 2026-11-30).', '"Meeting and talking in person"; shown on 2026-12-14).')],
    ['利用規約から代わりの人を外す', mut('policies/terms.md', 'ほかの人を、本人の代わりに来させること。', '')],
    ['利用規約に前のオンラインの文を戻す', mut('policies/terms.md', '記録と騎士の名簿は、オンラインで行います。2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとは', '叙任は、すべてオンラインで行います。受付に戻ったあとは')],
    ['適法性の説明から決まらない一点を外す', mut('policies/legality.md', 'それでも、イタリアから名簿が読めることが結果に当たるかの一点は、会って授けることでは決まらない。', '会って授けるので、イタリアの法令は及ばない。')],
    ['英語の適法性の説明に前の文を戻す', mut('policies/legality.en.md', '- Records and the roll of knights are done online. From 2026-11-30, applications for knighting are not received in GitHub issues. After applications reopen, knighting is done at the meeting', '- Knighting is done entirely online. There is no knighting ceremony and no conferral in person, and no letter or object is sent. After applications reopen, knighting is done at the meeting')],
    ['国の仕組みに前の約束を戻す', mut('INSTITUTIONS.md', '叙任の式典はしません。書状・徽章・証書などの物を、渡さず、送りません。', '叙任の式典や、会って授けることはしません。書状・徽章・証書などの物も送りません。')],
    ['英語の声明に前の文を戻す', mut('MISSION.en.md', 'Records and the roll of knights are done online (Rules on Knighting, "What knighting is"). From 2026-11-30, applications for knighting are not received in GitHub issues.', 'Knighting is done entirely online (Rules on Knighting, "What knighting is").')],
    ['紹介の頁に前の文を戻す', mut('PRESS.md', '記録と騎士の名簿は、オンラインで行います。2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとは', '叙任は、すべてオンラインで行います。受付に戻ったあとは')],
    ['年表の行から Claude の文を外す', mut('README.md', 'Claude はリポジトリを開かない。受付は止めたまま。', '受付は止めたまま。')],
    ['義務の表に前の義務を戻す', mut('verification/legal-matrix.json', '会って話をする確かめの場の外で授けず、そこでも口で呼び名を贈るだけにする（式典・書状や物の受け渡しと送付をしない）', 'オンラインの外で授けない（式典・会って授けること・書状や物の送付をしない）')],
    ['記録の判定の数を変える', mut(AUD, '判定は、漏れ 7 件、表現 1 件、問題なし 1 件で、合わせて 9 件です。', '判定は、漏れ 6 件、表現 1 件、問題なし 2 件で、合わせて 9 件です。')],
    ['記録の満の日数を変える', mut(AUD, '2026-11-30 に公開すれば、満 14 日です。', '2026-11-30 に公開すれば、満 15 日です。')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-30：リアルで合法的な接点と、issue での願い出を閉じること', '\n## 2026-11-30：リアルで合法的な接点と、issue での願い出を閉じること')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：受付のコード（日数二つ・効く時・印・済んでいない文・main・式典）・様式（先に必須・代わりの人・電話）・規程（効く時・時間・場所・電話・日数・Claude・端末・写真・式典・記章・飲食・身分証・安全・確かめる前の叙任・記すもの・前の約束、英語の三つ・連絡先）・個人情報の取り扱い（見聞き・第28条・英語の Claude）・予告と示した日・利用規約（代わりの人・前の文）・適法性の説明（決まらない一点・英語の前の文）・国の仕組み・声明・紹介・年表・義務の表・記録（判定の数・満の日数・弁護士）のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）', missed.length === 0, missed.join(' / '));
}

console.log('\n102. リアルで合法的な接点と、issue での願い出を閉じること（2026-11-30）：受付に戻ったあとも、運営者とオンラインの外で法令に反しない形で既に知り合っている人だけを叙任し、2026-11-30 から叙任の願い出を GitHub の issue では受けず、受付に戻ったあとも issue で届いた願い出を断りに替えて閉じ、運営者の側で確かめた人だけを名簿と官報に足す。求め・誤りの知らせ・名簿・受付の停止はそのまま');
{
  /* 2026-11-30（日本時間）に利用者が「リアルで合法的な接点のある方のみ受け付ける形となります」「GitHub のイシューは閉鎖して」と求め、
   * 同じ日に「こちら側で確認して記事を追加していく」と足した。細かな定めは Claude が決めた（点検の記録「2026-11-30：リアルで合法的な接点と、issue での願い出を閉じること」）。
   * 受付に戻すことは決めない。受付の停止の行（検査 63・99）はそのまま。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-30：リアルで合法的な接点と、issue での願い出を閉じること\n';
  const DAY = '2026-11-30', TPL = '.github/ISSUE_TEMPLATE';
  const files = ['tools/knighting.js', 'tools/knighting-form.yml', 'policies/knighting.md', 'policies/knighting.en.md', 'policies/privacy.md', 'policies/privacy.en.md', 'policies/terms.md', 'policies/terms.en.md',
    'policies/disclaimer.md', 'policies/disclaimer.en.md', 'policies/legality.md', 'policies/legality.en.md', 'INSTITUTIONS.md', 'INSTITUTIONS.en.md', 'MISSION.md', 'MISSION.en.md', 'README.md', AUD];
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  /* 様式の一覧は、名と中身をまとめて一つの値にする（壊し方で様式を一つ足せるように）。 */
  real[TPL] = fs.readdirSync(path.join(ROOT, TPL)).sort().map((n) => '=== ' + n + '\n' + read(TPL + '/' + n)).join('\n');
  const load = (src) => { const m = { exports: {} }; new Function('module', 'exports', 'require', '__dirname', '__filename', String(src).replace(/^#![^\n]*/, ''))(m, m.exports, require, path.join(ROOT, 'tools'), path.join(ROOT, 'tools', 'knighting.js')); return m.exports; };
  const sec = (t, h, lv = '## ') => { const i = String(t).indexOf('\n' + lv + h + '\n'); if (i < 0) return ''; const j = String(t).indexOf('\n' + lv, i + lv.length + 1); const k = String(t).indexOf('\n## ', i + lv.length + 1); const e = [j, k].filter((n) => n > 0); return String(t).slice(i, e.length ? Math.min(...e) : undefined); };
  const OPERATOR_JA = '受付に戻ったあとは、運営者が、接点のある人について、規程の条件を運営者の側で確かめます。確かめ終えた人だけを騎士の名簿に足し、官報の記事にします。';
  const OPERATOR_EN = "After applications reopen, the operator checks the conditions of these rules on the operator's side for a person with the connection. Only those whose checks are complete are added to the roll of knights and written up as an article in the gazette.";
  function verdict(x) {
    const bad = [];
    const need = (f, t, list) => list.forEach((s) => { if (!String(t).includes(s)) bad.push(f + '：' + s.slice(0, 40)); });
    const never = (f, t, list) => list.forEach((s) => { if (String(t).includes(s)) bad.push(f + 'に、あってはならない文：' + s.slice(0, 40)); });
    let K;
    try { K = load(x['tools/knighting.js']); } catch (e) { return ['受付のコードが読めない：' + e.message]; }
    /* 一、受付のコード：閉じる時は 2026-11-30 0 時（日本時間）で、受付に戻す決めに拠らない。受付に戻ったあとも、issue で届いた願い出を確かめずに閉じる。 */
    if (K.REOPEN !== null) bad.push('受付に戻す決めがある（この節は受付に戻すことを決めない）');
    if (typeof K.issueClosed !== 'function' || typeof K.issueClosedComment !== 'function' || typeof K.issueClosedBody !== 'function') return bad.concat(['受付のコードに issue での願い出を閉じる定めがない']);
    if (K.ISSUE_CLOSED_FROM !== DAY + 'T00:00:00+09:00') bad.push('閉じる時が 2026-11-30 0 時（日本時間）でない');
    const times = [['2026-11-29T14:59:59Z', false], ['2026-11-29T15:00:00Z', true], ['2027-06-01T00:00:00Z', true], ['2099-01-01T00:00:00Z', true]];
    if (!times.every(([t, v]) => K.issueClosed(t) === v)) bad.push('閉じる時の判定（2026-11-30 0 時の前を閉じるか、後を閉じない、または日付で終わる）');
    if (/REOPEN|reopen/.test(String(K.issueClosed))) bad.push('閉じる時の判定が、受付に戻す決めに拠る');
    const R1 = { at: '2026-12-20T00:00:00+09:00', record: 'x' };
    const marked = { labels: [], title: '', body: '### 訂正への公開のリンク\n\nhttps://example.org/x\n' };
    if (K.target(marked, '2027-01-05T00:00:00Z', R1) !== 'formlike') bad.push('受付に戻ったあと、様式の目印を持つラベルのない issue を扱わない');
    if (K.target({ labels: [], title: '', body: 'ふつうの質問' }, '2027-01-05T00:00:00Z', R1) !== null) bad.push('様式の目印のない issue まで扱う');
    if (K.target({ labels: [{ name: '求め' }], title: '', body: marked.body }, '2027-01-05T00:00:00Z', R1) !== null) bad.push('ほかのラベルの issue まで扱う');
    need('閉じる断り', K.ISSUE_CLOSED_TEXT, ['2026-11-30 から、叙任の願い出を GitHub の issue では受けていません（叙任の規程「issue での願い出を閉じる」）。', '受付に戻ったあとも同じです。', 'この願い出は受けず、この issue を閉じます。']);
    need('英語の閉じる断り', K.ISSUE_CLOSED_TEXT_EN, ['Since 2026-11-30, applications for knighting are not received in GitHub issues (Rules on Knighting, "Applications in issues are closed").', 'This stays the same after applications reopen.', 'This application is not accepted, and this issue is closed.']);
    need('替えたあとの本文', K.issueClosedBody(), [K.MARK, '運営者が残すのは、開いた人のアカウント名と開いた日だけです', 'The operator keeps only the account name of the person who opened it and the date it was opened']);
    const cm = K.issueClosedComment();
    if (!(cm.startsWith(K.MARK) && cm.includes(K.ISSUE_CLOSED_TEXT) && cm.includes(K.ISSUE_CLOSED_TEXT_EN) && cm.includes('称号に法的な効力はありません。'))) bad.push('閉じるコメント');
    if (K.PAUSE_TEXT !== '2026-11-12 から、叙任の願い出の受付を止めています（叙任の規程「受付の停止」）。授けることに関わるイタリアの法令の一点が、条文からは決まらないためです。受付に戻る日は決めていません。この願い出は受けず、この issue を閉じます。') bad.push('停止の文が変わった');
    const src = String(x['tools/knighting.js']);
    const ip = src.indexOf('if (paused(opened, reopen)) {'), ic = src.indexOf('if (issueClosed(opened)) {'), is = src.indexOf('const form = parse(issue.body);');
    const branch = ic > 0 && is > ic ? src.slice(ic, is) : '';
    if (!(ip > 0 && ic > ip && is > ic)) bad.push('main の順（停止の枝・閉じる枝・確かめ）');
    need('閉じる枝', branch, ['issueClosedComment()', "{ title: ISSUE_CLOSED_TITLE, body: issueClosedBody() }", "{ state: 'closed', state_reason: 'not_planned' }", "{ lock_reason: 'resolved' }", 'return;']);
    never('閉じる枝', branch, ['K.check(', 'check(form', 'addAccount', 'accountCreated', 'refusedApplications', 'previousApplications', 'parse(issue.body)']);
    /* 二、様式の一覧：叙任の願い出の様式を置かず、求めと誤りの知らせの様式は残す。 */
    const tpl = String(x[TPL]);
    const formName = ((/^name: (.+)$/m.exec(x['tools/knighting-form.yml']) || [])[1] || '').trim();
    if (!formName || tpl.includes('\nname: ' + formName + '\n') || /labels: \[[^\]]*"叙任"/.test(tpl)) bad.push('様式の一覧に叙任の願い出の様式がある');
    if (!tpl.includes('=== error.yml\n') || !tpl.includes('=== request.yml\n') || !tpl.includes('\nname: 誤りの知らせ\n') || !tpl.includes('\nname: 削除・訂正・辞退の求め\n')) bad.push('様式の一覧から誤りの知らせか求めの様式が消えた');
    need('様式の定義の注', x['tools/knighting-form.yml'], ['# 2026-11-30 からは、叙任の願い出を issue では受けないので、受付に戻してもこの定義を一覧に写さない。']);
    /* 三、叙任の規程の二つの節と、ほかの節に足した文（日本語と英語）。 */
    const kj = String(x['policies/knighting.md']), ke = String(x['policies/knighting.en.md']);
    const rj = sec(kj, 'リアルで合法的な接点'), cj = sec(kj, 'issue での願い出を閉じる'), re = sec(ke, 'A real, lawful connection'), ce = sec(ke, 'Applications in issues are closed');
    if (!rj || !cj || !re || !ce) return bad.concat(['叙任の規程に二つの節がない（日本語か英語）']);
    const order = (t, a, b, c, d) => { const i = [a, b, c, d].map((h) => t.indexOf('\n## ' + h + '\n')); return i.every((n) => n > 0) && i[0] < i[1] && i[1] < i[2] && i[2] < i[3]; };
    if (!order(kj, '会って話をする確かめ', 'リアルで合法的な接点', 'issue での願い出を閉じる', '外国の称号を縛る国') || !order(ke, 'Meeting and talking in person', 'A real, lawful connection', 'Applications in issues are closed', 'Countries that restrict foreign titles')) bad.push('叙任の規程の節の並び');
    need('叙任の規程「リアルで合法的な接点」', rj, ['受付に戻ったあとも、叙任するのは、運営者とオンラインの外で、法令に反しない形で既に知り合っている人に限ります。', 'オンラインだけの知り合いは、この接点に当たりません。',
      '接点を作るために会うことは、接点に数えません。', '「会って話をする確かめ」の場も、接点に数えません。', '日本の国籍、日本の外に出たことがないこと、18 歳以上、2 年に 1 人までなど、どの条件も外しません。',
      '受付を止めているあいだは、この条件が効く場面はありません。', '受付に戻すには、これまでどおり「受付の停止」の確かめの行が要ります。', 'この条件は、' + DAY + ' に利用者が求め、Claude が決めました。']);
    need('叙任の規程「issue での願い出を閉じる」', cj, [DAY + ' から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとも同じです。', '叙任の願い出の様式（`tools/knighting-form.yml`）は、issue の様式の一覧に戻しません。',
      'issue で届いた叙任の願い出は、自動の確認が、題と本文を断りに替えて閉じます。受付に戻ったあとも同じです。', OPERATOR_JA,
      '確かめの細目と、issue に結び付いていた条件の読み替えは、受付に戻すときに規程に書きます。', 'issue に結び付いていた条件は、願い出の issue を開いた日から数える日数、アカウントの作られた日、同じアカウントの前の願い出と断った願い出、様式の印です。',
      'いまは受付を止めているので、これらが効く場面はありません。', '削除・訂正・辞退の求めと、誤りの知らせは、これまでどおり GitHub の issue で受けます。', '騎士の名簿は、これまでどおりリポジトリとサイトに置きます。',
      'リポジトリの issue の機能そのものを切るのは、GitHub の設定です。Claude には触れられません。', 'issue での願い出を閉じることは、' + DAY + ' に利用者が求め、Claude が決めました。']);
    need('英語の叙任の規程「A real, lawful connection」', re, ['After applications reopen as well, only people whom the operator already knows outside the internet, in a way that breaks no law, are knighted.', 'Acquaintance only online is not this connection.',
      'Meeting in order to make a connection does not count as the connection.', 'None of the conditions is removed', 'While applications are paused, there is no case in which this condition applies.', 'The owner asked for this condition on ' + DAY + ', and Claude decided it.']);
    need('英語の叙任の規程「Applications in issues are closed」', ce, ['From ' + DAY + ', applications for knighting are not received in GitHub issues. This stays the same after applications reopen.', 'is not put back in the list of issue forms.', OPERATOR_EN,
      'The details of the checks, and how the conditions tied to issues are read, will be written into these rules when applications reopen.', 'Applications are paused now, so there is no case in which these apply.',
      'Requests for deletion, correction or withdrawal, and reports of errors, are still received in GitHub issues.', 'Turning off the issue feature of the repository itself is a GitHub setting. Claude cannot reach it.']);
    need('叙任の規程のほかの節', kj, ['受付に戻ったあとは、「リアルで合法的な接点」の条件も、足した条件に加わります。', '受付に戻ったあとも、叙任するのは、運営者とオンラインの外で合法的な接点のある人に限ります（「リアルで合法的な接点」）。',
      DAY + ' から、この節の手順では願い出を受けません（「issue での願い出を閉じる」）。', '- ' + DAY + ' から、GitHub の issue で届いた叙任の願い出（「issue での願い出を閉じる」）。', '- 受付に戻ったあと、運営者と「リアルで合法的な接点」の無い人。',
      '受付に戻ったあとは、運営者が、確かめ終えた人だけを名簿に足し、官報の記事にします（「issue での願い出を閉じる」）。']);
    need('英語の叙任の規程のほかの節', ke, ['After applications reopen, the condition in "A real, lawful connection" is also one of the added conditions.', 'From ' + DAY + ', applications are not received by the steps of this section ("Applications in issues are closed").',
      '- From ' + DAY + ', an application for knighting that arrives in a GitHub issue ("Applications in issues are closed").', 'After applications reopen, the operator adds to the roll only those whose checks are complete, and writes it up as an article in the gazette ("Applications in issues are closed").']);
    never('叙任の規程', kj, ['願い出は GitHub の issue で受け、', '願い出・記録・騎士の名簿は、すべてオンラインで行います。']);
    never('英語の叙任の規程', ke, ['Applications are received as GitHub issues', 'Applications, records and the roll of knights are all done online.']);
    /* 四、README・国の仕組み・利用規約・個人情報の取り扱い・免責・声明・適法性の説明（日本語と英語）。 */
    const rd = String(x['README.md']), steps = sec(rd, '騎士になるには');
    need('README「騎士になるには」', steps, ['2. 運営者と、オンラインの外で、法令に反しない形で既に知り合っている（[叙任の規程](policies/knighting.md)「リアルで合法的な接点」）。', '3. 受付に戻ったあと、運営者が規程の条件を運営者の側で確かめ、確かめ終えた人だけを[正誤表騎士団の名簿](KNIGHTS.md)に加え、官報の記事にする。',
      DAY + ' から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとも同じです（[叙任の規程](policies/knighting.md)「issue での願い出を閉じる」）。']);
    never('README「騎士になるには」', steps, ['叙任の願い出の様式で issue を開く。']);
    const tl = rd.split('\n').filter((l) => l.startsWith('| ' + DAY + '（日本時間） | 受付に戻ったあとも、叙任するのは、運営者とオンラインの外で'));
    if (tl.length !== 1) bad.push('年表の行');
    else need('年表の行', tl[0], ['叙任の規程「リアルで合法的な接点」', '叙任の規程「issue での願い出を閉じる」', '運営者が、接点のある人について規程の条件を運営者の側で確かめ、確かめ終えた人だけを名簿に足し、官報の記事にする', '受付は止めたまま。', '"A real, lawful connection"', '"Applications in issues are closed"', 'Applications stay paused.']);
    need('国の仕組み', x['INSTITUTIONS.md'], ['2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとは、運営者とオンラインの外で合法的な接点のある人だけを、運営者の側で確かめて叙任します', '- 叙任の願い出を、GitHub の issue では受けません。', '- 運営者とオンラインの外で合法的な接点の無い人を、叙任しません。']);
    need('英語の国の仕組み', x['INSTITUTIONS.en.md'], ["only people who have a lawful connection with the operator outside the internet are knighted, after checks on the operator's side", '- Applications for knighting will not be received in GitHub issues.', '- No one without a lawful connection with the operator outside the internet will be knighted.']);
    never('国の仕組み', x['INSTITUTIONS.md'], ['願い出は GitHub の issue で受け、']);
    never('英語の国の仕組み', x['INSTITUTIONS.en.md'], ['Applications are received as GitHub issues']);
    need('利用規約', x['policies/terms.md'], ['次の二つの定めも、2026-11-30 に示したものです。どちらも、2026-11-30 に利用者が求め、Claude が決めました。', '予告：受付に戻ったあとも、叙任するのは、運営者とオンラインの外で、法令に反しない形で既に知り合っている人に限ります。',
      '2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとも同じです。受付に戻ったあとは、運営者が、接点のある人について規程の条件を運営者の側で確かめ、確かめ終えた人だけを騎士の名簿に足し、官報の記事にします。',
      '求めは GitHub の issue で受け（2026-11-30 から、叙任の願い出は issue では受けません）、']);
    need('英語の利用規約', x['policies/terms.en.md'], ['The two rules below were also shown on 2026-11-30.', 'Notice: after applications reopen as well, only people whom the operator already knows outside the internet, in a way that breaks no law, are knighted.',
      "From 2026-11-30, applications for knighting are not received in GitHub issues. This stays the same after applications reopen. After applications reopen, the operator checks the conditions of the rules on the operator's side for a person with the connection, adds only those whose checks are complete to the roll of knights, and writes it up as an article in the gazette."]);
    never('利用規約', x['policies/terms.md'], ['願い出と求めは GitHub の issue で受け']);
    never('英語の利用規約', x['policies/terms.en.md'], ['Applications and requests are received in GitHub issues']);
    need('個人情報の取り扱い', x['policies/privacy.md'], ['2026-11-30 から、叙任の願い出を issue では受けません。受付に戻ったあとも同じです（[叙任の規程](./knighting.md)「issue での願い出を閉じる」）。', '受付に戻ったあとに、運営者が接点のある人について条件を運営者の側で確かめるとき、何を扱うかは、受付に戻すときにこの節に書きます。']);
    need('英語の個人情報の取り扱い', x['policies/privacy.en.md'], ['From 2026-11-30, applications for knighthood are not received in issues.', "the operator checks the conditions on the operator's side for a person with the connection will be written into this section when applications reopen."]);
    need('免責事項', x['policies/disclaimer.md'], ['2026-11-30 から、叙任の願い出を GitHub の issue では受けません（[叙任の規程](./knighting.md)「issue での願い出を閉じる」）。']);
    need('英語の免責事項', x['policies/disclaimer.en.md'], ['From 2026-11-30, applications for knighting are not received in GitHub issues ([Rules on Knighting](./knighting.en.md), "Applications in issues are closed").']);
    never('免責事項', x['policies/disclaimer.md'], ['叙任の願い出は、公開の issue で受けます。']);
    need('声明', x['MISSION.md'], ['3. 誤りの知らせは、GitHub（米国）の公開の issue で受けます。2026-11-30 から、叙任の願い出は issue では受けません（叙任の規程「issue での願い出を閉じる」）。']);
    need('英語の声明', x['MISSION.en.md'], ['3. Reports of mistakes are received as public issues on GitHub (United States). From 2026-11-30, applications for knighting are not received in issues (Rules on Knighting, "Applications in issues are closed").']);
    need('適法性の説明', x['policies/legality.md'], ['求め・知らせを、GitHub の issue で受ける（2026-11-30 から、叙任の願い出は issue では受けない）。']);
    need('英語の適法性の説明', x['policies/legality.en.md'], ['requests and reports are received in GitHub issues (from 2026-11-30, applications for knighting are not received in issues).']);
    for (const f of ['policies/knighting.md', 'policies/knighting.en.md', 'policies/terms.md', 'policies/terms.en.md', 'policies/privacy.md', 'policies/privacy.en.md', 'policies/disclaimer.md', 'policies/disclaimer.en.md', 'policies/legality.md', 'policies/legality.en.md', 'MISSION.md', 'MISSION.en.md']) {
      /* その日か、それより後（2026-12-03 に、日付を一つに固定する形から改めた）。 */
      if (!((/^(?:最終更新：|Last updated: )(\d{4}-\d{2}-\d{2})[。.]$/m.exec(String(x[f])) || [])[1] >= DAY)) bad.push(f + 'の最終更新の日');
    }
    /* 五、点検の記録の節：判定の数、効力の日、採らなかった案、弁護士の文、調べた法令の行。 */
    const a = String(x[AUD]), i = a.indexOf(HEAD), j = i < 0 ? -1 : a.indexOf('\n## ', i + HEAD.length - 1), k = a.indexOf('\n## 調べた法令\n');
    if (i < 0 || j < i || k < j) return bad.concat(['点検の記録の節がないか、調べた法令の後にある']);
    const s = a.slice(i, j);
    const rows = s.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 ') && !l.startsWith('| --- '));
    const count = (v) => rows.filter((r) => r.split(' | ')[4] === v).length;
    const m = /判定は、漏れ (\d+) 件、問題なし (\d+) 件で、合わせて (\d+) 件です。/.exec(s);
    if (!m || +m[1] !== count('漏れ') || +m[2] !== count('問題なし') || +m[3] !== rows.length || count('表現') + count('誤り') + count('根拠不足') !== 0) bad.push('記録の判定の数');
    need('記録', s, ['この節は、受付に戻すことを決めるものではありません。', 'issue で叙任の願い出を受けない定めは、2026-11-30（日本時間）から効きます。', '受付を止めているので、この定めが効いても、願い出ることのできる人は変わりません。',
      'リアルで合法的な接点の条件は、受付に戻ったあとに効きます。', '- リポジトリの issue の機能そのものを切る案。', '2026-11-30 に Claude が決めました。', 'この節も、弁護士の確認は受けていません。']);
    need('記録の調べた法令', a.slice(k), ['2026-11-30 の「リアルで合法的な接点と、issue での願い出を閉じること」では、民法第548条の4、個人情報保護法第21条を読み直しました。']);
    return bad;
  }
  const now = verdict(real);
  ok('受付に戻ったあとも運営者とオンラインの外で合法的な接点のある人だけを叙任し、2026-11-30 0 時（日本時間）から叙任の願い出を issue では受けず、受付のコードは受付に戻す決めに拠らずに閉じ、様式の一覧に叙任の様式を置かない。運営者の側で確かめた人だけを名簿と官報に足すと、規程・README・年表・国の仕組み・利用規約・個人情報の取り扱い・免責・声明・適法性の説明・記録が日本語と英語でそろう（2026-11-30 に示した）',
    now.length === 0, now.join(' / '));
  const mut = (f, a, b) => { const v = String(real[f] || ''); if (!(typeof a === 'string' ? v.includes(a) : a.test(v))) throw new Error('検査 102 の壊し方が当たらない：' + f + '：' + String(a).slice(0, 30)); return Object.assign({}, real, { [f]: v.replace(a, b) }); };
  const breaks = [
    ['閉じる時を一日遅らせる', mut('tools/knighting.js', "const ISSUE_CLOSED_FROM = '2026-11-30T00:00:00+09:00';", "const ISSUE_CLOSED_FROM = '2026-12-01T00:00:00+09:00';")],
    ['閉じる時を受付に戻す決めで終わらせる', mut('tools/knighting.js', 'function issueClosed(opened) {\n  const t = Date.parse(opened);\n  return Number.isFinite(t) && t >= Date.parse(ISSUE_CLOSED_FROM);', 'function issueClosed(opened, reopen = REOPEN) {\n  const t = Date.parse(opened);\n  return Number.isFinite(t) && t >= Date.parse(ISSUE_CLOSED_FROM) && !reopen;')],
    ['閉じる時を日付で終わらせる', mut('tools/knighting.js', 'return Number.isFinite(t) && t >= Date.parse(ISSUE_CLOSED_FROM);', "return Number.isFinite(t) && t >= Date.parse(ISSUE_CLOSED_FROM) && t < Date.parse('2027-01-01T00:00:00+09:00');")],
    ['ラベルのない issue を受付に戻ったあと扱わない', mut('tools/knighting.js', '(paused(opened, reopen) || issueClosed(opened)) && formLike', 'paused(opened, reopen) && formLike')],
    ['main から閉じる枝を外す', mut('tools/knighting.js', /\n  if \(issueClosed\(opened\)\) \{[\s\S]*?\n    return;\n  \}\n/, '\n')],
    ['閉じる枝で閉じない', mut('tools/knighting.js', "    await github('PATCH', `/issues/${n}`, { state: 'closed', state_reason: 'not_planned' });\n", '')],
    ['閉じる枝で書き込みを止めない', mut('tools/knighting.js', "    await github('PUT', `/issues/${n}/lock`, { lock_reason: 'resolved' });\n", '')],
    ['閉じる枝で題と本文を替えない', mut('tools/knighting.js', "    await github('PATCH', `/issues/${n}`, { title: ISSUE_CLOSED_TITLE, body: issueClosedBody() });\n", '')],
    ['閉じる断りに受付に戻れば受けると書く', mut('tools/knighting.js', '受付に戻ったあとも同じです。この願い出は受けず', '受付に戻れば受けます。この願い出は受けず')],
    ['英語の閉じる断りから受付に戻ったあとの文を外す', mut('tools/knighting.js', ' This stays the same after applications reopen. This application is not accepted', ' This application is not accepted')],
    ['替えたあとの本文にアカウント名と日のほかも残すと書く', mut('tools/knighting.js', '運営者が残すのは、開いた人のアカウント名と開いた日だけです（個人情報の取り扱い「保存の期間」）。\';\nconst ISSUE_CLOSED_BODY_EN', '運営者は、届いた本文も残します。\';\nconst ISSUE_CLOSED_BODY_EN')],
    ['様式の一覧に叙任の様式を戻す', mut(TPL, '=== config.yml\n', '=== config.yml\n' + 'blank_issues_enabled: false\n=== knighting.yml\nname: 叙任の願い出\nlabels: ["叙任"]\n')],
    ['様式の一覧から誤りの知らせを外す', mut(TPL, '=== error.yml\n', '=== error.yml.off\n')],
    ['様式の定義の注を外す', mut('tools/knighting-form.yml', '# 2026-11-30 からは、叙任の願い出を issue では受けないので、受付に戻してもこの定義を一覧に写さない。', '#')],
    ['規程の接点をオンラインの知り合いまで広げる', mut('policies/knighting.md', 'オンラインだけの知り合いは、この接点に当たりません。', 'オンラインの知り合いも、この接点に当たります。')],
    ['規程の接点に会うことを数える', mut('policies/knighting.md', '接点を作るために会うことは、接点に数えません。', '接点を作るために会うことも、接点に数えます。')],
    ['規程からほかの条件を外さない文を外す', mut('policies/knighting.md', '日本の国籍、日本の外に出たことがないこと、18 歳以上、2 年に 1 人までなど、どの条件も外しません。', '接点のある人には、ほかの条件を当てません。')],
    ['規程に受付に戻れば issue で受けると書く', mut('policies/knighting.md', '2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとも同じです。\n叙任の願い出の様式', '2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻れば、issue で受けます。\n叙任の願い出の様式')],
    ['規程に様式を戻すと書く', mut('policies/knighting.md', '叙任の願い出の様式（`tools/knighting-form.yml`）は、issue の様式の一覧に戻しません。', '叙任の願い出の様式（`tools/knighting-form.yml`）は、受付に戻すときに issue の様式の一覧に戻します。')],
    ['規程の運営者の側で確かめる文を替える', mut('policies/knighting.md', OPERATOR_JA, '受付に戻ったあとは、接点のある人が運営者に直接伝える形で受けます。')],
    ['規程から読み替えを先に送る文を外す', mut('policies/knighting.md', '確かめの細目と、issue に結び付いていた条件の読み替えは、受付に戻すときに規程に書きます。\n', '')],
    ['規程から求めを残す文を外す', mut('policies/knighting.md', '削除・訂正・辞退の求めと、誤りの知らせは、これまでどおり GitHub の issue で受けます。', '')],
    ['規程に Claude が issue の機能を切ると書く', mut('policies/knighting.md', 'リポジトリの issue の機能そのものを切るのは、GitHub の設定です。Claude には触れられません。', 'Claude が、リポジトリの issue の機能を切ります。')],
    ['規程の節の並びを入れ替える', mut('policies/knighting.md', /\n## リアルで合法的な接点\n[\s\S]*?(?=\n## issue での願い出を閉じる\n)/, '')],
    ['規程の断ることから接点の行を外す', mut('policies/knighting.md', '- 受付に戻ったあと、運営者と「リアルで合法的な接点」の無い人。\n', '')],
    ['規程の叙任とはに前の文を戻す', mut('policies/knighting.md', '記録と騎士の名簿は、オンラインで行います。叙任したことは、リポジトリとサイトの騎士の名簿と官報に記します。', '願い出・記録・騎士の名簿は、すべてオンラインで行います。願い出は GitHub の issue で受け、叙任したことは、その issue へのコメントと、リポジトリとサイトの騎士の名簿に記します。')],
    ['英語の規程の運営者の側で確かめる文を替える', mut('policies/knighting.en.md', OPERATOR_EN, 'After applications reopen, a person with the connection tells the operator directly.')],
    ['英語の規程にオンラインの知り合いを数える', mut('policies/knighting.en.md', 'Acquaintance only online is not this connection.', 'Acquaintance online also counts as this connection.')],
    ['英語の規程に前の文を戻す', mut('policies/knighting.en.md', 'Records and the roll of knights are done online. A knighting is recorded on the roll of knights in the repository and on the site, and in the gazette.', 'Applications, records and the roll of knights are all done online. Applications are received as GitHub issues, and a knighting is recorded as a comment on that issue and on the roll of knights in the repository and on the site.')],
    ['README の手順に issue を戻す', mut('README.md', '2. 運営者と、オンラインの外で、法令に反しない形で既に知り合っている（[叙任の規程](policies/knighting.md)「リアルで合法的な接点」）。', '2. 受付に戻ってから、その訂正への公開のリンクを添えて、叙任の願い出の様式で issue を開く。')],
    ['README の閉じる文を外す', mut('README.md', '2026-11-30 から、叙任の願い出を GitHub の issue では受けません。受付に戻ったあとも同じです（[叙任の規程](policies/knighting.md)「issue での願い出を閉じる」）。\n', '')],
    ['年表の行を外す', mut('README.md', /\n\| 2026-11-30（日本時間） \| 受付に戻ったあとも、叙任するのは[^\n]*/, '')],
    ['国の仕組みの十年の見通しから接点を外す', mut('INSTITUTIONS.md', '- 運営者とオンラインの外で合法的な接点の無い人を、叙任しません。\n', '')],
    ['英語の国の仕組みに前の文を戻す', mut('INSTITUTIONS.en.md', 'Records and the roll of knights are done online. A knighting is recorded on the [roll of knights](KNIGHTS.en.md) and in the gazette.', 'Applications, records and the roll of knights are all done online. Applications are received as GitHub issues, and a knighting is recorded as a comment on that issue and on the [roll of knights](KNIGHTS.en.md).')],
    ['利用規約の予告を外す', mut('policies/terms.md', /\n予告：受付に戻ったあとも、叙任するのは[^\n]*/, '')],
    ['利用規約に願い出も issue で受けると戻す', mut('policies/terms.md', '求めは GitHub の issue で受け（2026-11-30 から、叙任の願い出は issue では受けません）、', '願い出と求めは GitHub の issue で受け、')],
    ['英語の利用規約の運営者の側の文を替える', mut('policies/terms.en.md', "the operator checks the conditions of the rules on the operator's side for a person with the connection, adds only those whose checks are complete to the roll of knights", 'a person with the connection applies directly')],
    ['個人情報の取り扱いから受付に戻すときに書く文を外す', mut('policies/privacy.md', '受付に戻ったあとに、運営者が接点のある人について条件を運営者の側で確かめるとき、何を扱うかは、受付に戻すときにこの節に書きます。', '')],
    ['英語の個人情報の取り扱いに前の文を戻す', mut('policies/privacy.en.md', 'From 2026-11-30, applications for knighthood are not received in issues.', 'Applications for knighthood are received as public issues on GitHub.')],
    ['免責事項に前の文を戻す', mut('policies/disclaimer.md', '2026-11-30 から、叙任の願い出を GitHub の issue では受けません（[叙任の規程](./knighting.md)「issue での願い出を閉じる」）。', '叙任の願い出は、公開の issue で受けます。')],
    ['英語の免責事項の最終更新を戻す', mut('policies/disclaimer.en.md', /Last updated: \d{4}-\d{2}-\d{2}\./, 'Last updated: 2026-11-14.')],
    ['声明に前の文を戻す', mut('MISSION.md', '3. 誤りの知らせは、GitHub（米国）の公開の issue で受けます。2026-11-30 から、叙任の願い出は issue では受けません（叙任の規程「issue での願い出を閉じる」）。', '3. 叙任の願い出と誤りの知らせは、GitHub（米国）の公開の issue で受けます。')],
    ['適法性の説明に前の事実を戻す', mut('policies/legality.md', '求め・知らせを、GitHub の issue で受ける（2026-11-30 から、叙任の願い出は issue では受けない）。', '願い出・求め・知らせを、GitHub の issue で受ける。')],
    ['記録の判定の数を変える', mut(AUD, '判定は、漏れ 4 件、問題なし 2 件で、合わせて 6 件です。', '判定は、漏れ 3 件、問題なし 3 件で、合わせて 6 件です。')],
    ['記録の効力の日を変える', mut(AUD, 'issue で叙任の願い出を受けない定めは、2026-11-30（日本時間）から効きます。', 'issue で叙任の願い出を受けない定めは、受付に戻ったあとに効きます。')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 2026-11-30：法の詰めと、SNS の断り', '\n## 2026-11-30：法の詰めと、SNS の断り')],
    ['記録の調べた法令の行を外す', mut(AUD, '2026-11-30 の「リアルで合法的な接点と、issue での願い出を閉じること」では、民法第548条の4、個人情報保護法第21条を読み直しました。\n', '')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：受付のコード（閉じる時・受付に戻す決め・日付で終わる・ラベルのない issue・main の枝・閉じる・書き込みの停止・題と本文・断りの二つ・残すもの）・様式の一覧（叙任の様式を戻す・誤りの知らせを外す）・様式の注・規程（オンラインの知り合い・会うこと・ほかの条件・受付に戻れば受ける・様式を戻す・運営者の側の確かめ・読み替え・求め・Claude・節の並び・断ること・叙任とは、英語の三つ）・README（手順・閉じる文・年表）・国の仕組み（十年の見通し・英語）・利用規約（予告・求め・英語）・個人情報の取り扱い（日本語と英語）・免責事項（日本語と英語の最終更新）・声明・適法性の説明・記録（判定の数・効力の日・弁護士・調べた法令）のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）',
    missed.length === 0, missed.join(' / '));
  /* 受付に戻ったと仮に置いた写しの道具で main を通し、issue で届いた願い出を確かめずに閉じることを見る（外へは出さない）。 */
  PENDING.push(['issue での願い出を閉じる main を試しの出来事で通す（受付に戻ったと仮に置き、外へは出さない）：叙任のラベルの付いた 2027-01-05 の願い出に、閉じる断りをコメントし、題と本文を替え、閉じて書き込みを止め、アカウントや前の願い出を読まない', async () => {
    const src = real['tools/knighting.js'].replace('const REOPEN = null;', "const REOPEN = { at: '2026-12-01T00:00:00+09:00', record: 'x' };").replace(/const reopen = reopenProblem\(REOPEN, record\) === null \? REOPEN : null;/, 'const reopen = REOPEN;');
    const K2 = load(src);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nusquama-102-'));
    const ev = path.join(tmp, 'event.json');
    fs.writeFileSync(ev, JSON.stringify({ issue: { number: 9, title: '叙任：someone', body: '### 訂正への公開のリンク\n\nhttps://example.org/x\n', labels: [{ name: K2.LABEL }], created_at: '2027-01-05T03:00:00Z', user: { login: 'someone' } } }));
    const calls = [];
    const KEYS = ['GITHUB_EVENT_PATH', 'GITHUB_TOKEN', 'GITHUB_REPOSITORY'], saved = { fetch: global.fetch, env: KEYS.map((k) => process.env[k]), log: console.log };
    global.fetch = async (url, o = {}) => { calls.push([o.method || 'GET', String(url), o.body || null]); return { ok: true, status: 200, json: async () => [] }; };
    process.env.GITHUB_EVENT_PATH = ev; process.env.GITHUB_TOKEN = 'x'; process.env.GITHUB_REPOSITORY = 'example/nusquama';
    console.log = () => {};
    try { await K2.main(); } finally { global.fetch = saved.fetch; KEYS.forEach((k, n) => { if (saved.env[n] === undefined) delete process.env[k]; else process.env[k] = saved.env[n]; }); console.log = saved.log; fs.rmSync(tmp, { recursive: true, force: true }); }
    const body = (m, re) => calls.filter(([mm, u]) => mm === m && re.test(u)).map(([, , b]) => JSON.parse(b || '{}'));
    const posted = body('POST', /\/issues\/9\/comments$/).map((b) => b.body).join('\n');
    const patches = body('PATCH', /\/issues\/9$/);
    const good = posted.includes(K2.ISSUE_CLOSED_TEXT) && !posted.includes(K2.PAUSE_TEXT) && !posted.includes('様式は整っています。')
      && patches.some((p) => p.title === K2.ISSUE_CLOSED_TITLE && p.body === K2.issueClosedBody()) && patches.some((p) => p.state === 'closed' && p.state_reason === 'not_planned')
      && calls.some(([m, u]) => m === 'PUT' && /\/issues\/9\/lock$/.test(u)) && !calls.some(([, u]) => /\/users\/|labels=/.test(u));
    return good ? null : JSON.stringify(calls.map(([m, u]) => m + ' ' + u.replace('https://api.github.com/repos/example/nusquama', '')));
  }]);
}

console.log('\n103. 法の詰めと、SNS の断り（2026-11-30）：免責事項の「SNS について」と、どの頁の下の欄に同じ断り（SNS だけは緩く運用し、投稿は規程と検査の外、食い違えばサイトが正、規程や約束の一部でない、法令は SNS でも守る）。SNS の名もリンクも書かない。景品表示法第5条第3号と個人情報保護法第26条の点、年表、記録');
{
  /* 2026-11-30（日本時間）に利用者が「サイトを法的に最大限ガチガチにして」「SNS はルーズであることも明記して SNS だけはね」と求め、Claude が書いた
   * （点検の記録「2026-11-30：法の詰めと、SNS の断り」）。断りの文は、どの頁の下の欄と免責事項で一字一句同じにする。 */
  const AUD = 'docs/legal-audit-2026-11-12.md', HEAD = '\n## 2026-11-30：法の詰めと、SNS の断り\n', DAY = '2026-11-30', SITE = 'site/*.html';
  const SNS_JA = ['SNS だけは、緩く運用しています。', '運営者の SNS の投稿は、このサイトの規程と検査の対象の外にあり、このサイトほど厳密には確かめていません。', 'SNS の投稿とこのサイトの記載が食い違うときは、このサイトの記載が正です。', 'SNS の投稿は、このサイトの規程や約束の一部ではありません。', '緩いのは確かめの厳密さのことで、法令は SNS でも守ります。'];
  const SNS_EN = ['Only social media is run loosely.', "The operator's social media posts are outside this site's policies and checks, and are not verified as strictly as this site.", 'Where a social media post and this site differ, this site prevails.', "Social media posts form no part of this site's terms or commitments.", 'The looseness concerns only how strictly posts are checked; the law is observed on social media too.'];
  /* SNS の名とその所在。断りにもその周りにも書かない。 */
  const NAMES = /twitter|x\.com|instagram|facebook|threads\.net|bsky|bluesky|mastodon|misskey|note\.com|youtube|tiktok|linkedin|ツイッター|インスタ|フェイスブック|ユーチューブ|ティックトック/i;
  const files = ['build.js', 'policies/disclaimer.md', 'policies/disclaimer.en.md', 'policies/legality.md', 'policies/legality.en.md', 'policies/privacy.md', 'policies/privacy.en.md', 'README.md', AUD];
  const real = Object.fromEntries(files.map((f) => [f, read(f)]));
  const pages = walk(path.join(ROOT, 'site')).filter((f) => /\.html$/.test(f)).sort();
  real[SITE] = pages.map((f) => '\n=== ' + f + '\n' + read('site/' + f)).join('');
  const sec = (t, h) => { const s = String(t), i = s.indexOf('\n## ' + h + '\n'); if (i < 0) return ''; const j = s.indexOf('\n## ', i + h.length + 4); return s.slice(i, j < 0 ? undefined : j); };
  const unent = (s) => String(s).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  function verdict(x) {
    const bad = [];
    const need = (f, t, list) => list.forEach((s) => { if (!String(t).includes(s)) bad.push(f + '：' + s.slice(0, 40)); });
    /* 一、免責事項の節（日本語と英語）。文は一つずつ一行に置き、作り方の開示の前に置く。 */
    const dj = sec(x['policies/disclaimer.md'], 'SNS について'), de = sec(x['policies/disclaimer.en.md'], 'Social media');
    if (!dj || !de) return bad.concat(['免責事項に SNS の節がない（日本語か英語）']);
    need('免責事項「SNS について」', dj, SNS_JA.map((s) => '\n' + s + '\n').concat([DAY + ' に利用者が求め、Claude が書きました。']));
    need('英語の免責事項「Social media」', de, SNS_EN.map((s) => '\n' + s + '\n').concat(['The owner asked for this on ' + DAY + ', and Claude wrote it.']));
    const dji = String(x['policies/disclaimer.md']).indexOf('\n## SNS について\n'), djm = String(x['policies/disclaimer.md']).indexOf('\n## 作り方の開示\n');
    const dei = String(x['policies/disclaimer.en.md']).indexOf('\n## Social media\n'), dem = String(x['policies/disclaimer.en.md']).indexOf('\n## How this was made\n');
    if (!(dji > 0 && djm > dji && dei > 0 && dem > dei)) bad.push('免責事項の節の並び（SNS の節は作り方の開示の前）');
    if (NAMES.test(dj + de) || /https?:\/\//.test(dj + de)) bad.push('免責事項の SNS の節に、SNS の名か所在がある');
    /* 二、下の欄の文（build.js）と、生成したどの頁の下の欄。 */
    const b = String(x['build.js']);
    const cj = (/^const SNS = '([^']*)';$/m.exec(b) || [])[1], ce = (/^const SNS_EN = "([^"]*)";$/m.exec(b) || [])[1];
    if (cj !== SNS_JA.join('')) bad.push('build.js の下の欄の SNS の文が、免責事項の文と違う');
    if (ce !== SNS_EN.join(' ')) bad.push('build.js の英語の下の欄の SNS の文が、免責事項の文と違う');
    if (!b.includes('<p>${SEPARATE}</p>\n<p>${esc(SNS)}</p>`}') || !b.includes('<p>${SEPARATE_EN}</p>\n<p>${esc(SNS_EN)}</p>` :')) bad.push('build.js が下の欄に SNS の文を置かない');
    const blocks = String(x[SITE]).split('\n=== ').slice(1).map((blk) => { const n = blk.indexOf('\n'); return [blk.slice(0, n), blk.slice(n + 1)]; });
    const withFooter = blocks.filter(([, h]) => h.includes('<footer>'));
    if (withFooter.length < 400) bad.push('下の欄のある頁が少なすぎる（' + withFooter.length + '）');
    const missing = withFooter.filter(([f, h]) => { const ft = unent(h.slice(h.lastIndexOf('<footer>'))); return !(/\.en\.html$/.test(f) ? ft.includes('<p>' + SNS_EN.join(' ') + '</p>') : ft.includes('<p>' + SNS_JA.join('') + '</p>') || ft.includes('<p>' + SNS_EN.join(' ') + '</p>')); }).map(([f]) => f);
    if (missing.length) bad.push('下の欄に SNS の断りのない頁：' + missing.slice(0, 3).join('・') + (missing.length > 3 ? ' ほか' : ''));
    const named = withFooter.filter(([, h]) => NAMES.test(h.slice(h.lastIndexOf('<footer>')))).map(([f]) => f);
    if (named.length) bad.push('下の欄に SNS の名か所在がある：' + named.slice(0, 3).join('・'));
    /* 三、適法性の説明と個人情報の取り扱い（日本語と英語）。 */
    need('適法性の説明', x['policies/legality.md'], ['- **点検で足したこと（2026-11-30）**：第5条第3号は、前の二号のほかに、商品や役務の取引に関する事項について一般消費者に誤認されるおそれがある表示で、内閣総理大臣が指定するものを禁じる（景品表示法第5条第3号）。', 'ヌスクァマは、商品も役務も供給せず、広告を載せず、ほかの事業者に頼まれた表示も載せない。', '法令は SNS でも守る（[免責事項](./disclaimer.md)「SNS について」）。']);
    need('英語の適法性の説明', x['policies/legality.en.md'], ['- **Added in the review (2026-11-30)**: Article 5(iii) prohibits', 'Nusquama supplies no goods or services, carries no advertisement, and carries no representation made at the request of another business.', 'the law is observed on social media too ([Disclaimer](./disclaimer.en.md), "Social media").']);
    need('個人情報の取り扱い', sec(x['policies/privacy.md'], '漏えいなどが起きたとき'), ['委員会への報告は個人情報保護法第26条第1項、本人への知らせは同条第2項によります。']);
    need('英語の個人情報の取り扱い', sec(x['policies/privacy.en.md'], 'If a leak or the like occurs'), ['The report to the Commission is made under Article 26(1) of the Act on the Protection of Personal Information, and the notice to the persons concerned under Article 26(2).']);
    for (const f of ['policies/disclaimer.md', 'policies/disclaimer.en.md', 'policies/legality.md', 'policies/legality.en.md', 'policies/privacy.md', 'policies/privacy.en.md']) {
      /* その日か、それより後（2026-12-03 に、日付を一つに固定する形から改めた）。 */
      if (!((/^(?:最終更新：|Last updated: )(\d{4}-\d{2}-\d{2})[。.]$/m.exec(String(x[f])) || [])[1] >= DAY)) bad.push(f + 'の最終更新の日');
    }
    /* 四、年表の行。 */
    const tl = String(x['README.md']).split('\n').filter((l) => l.startsWith('| ' + DAY + '（日本時間） | 規程を法令ごとに読み直し、免責事項に「SNS について」を足して'));
    if (tl.length !== 1) bad.push('年表の行');
    else need('年表の行', tl[0], ['SNS の名もリンクも書かない。', '個人情報保護法第26条', '景品表示法第5条第3号', 'No social media name or link is given.', 'the law is observed on social media too']);
    /* 五、点検の記録の節。 */
    const a = String(x[AUD]), i = a.indexOf(HEAD), j = i < 0 ? -1 : a.indexOf('\n## ', i + HEAD.length - 1), k = a.indexOf('\n## 調べた法令\n');
    if (i < 0 || j < i || k < j) return bad.concat(['点検の記録の節がないか、調べた法令の後にある']);
    const s = a.slice(i, j);
    const rows = s.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 箇所 ') && !l.startsWith('| --- '));
    const count = (v) => rows.filter((r) => r.split(' | ')[4] === v).length;
    const m = /判定は、漏れ (\d+) 件、表現 (\d+) 件、問題なし (\d+) 件で、合わせて (\d+) 件です。/.exec(s);
    if (!m || +m[1] !== count('漏れ') || +m[2] !== count('表現') || +m[3] !== count('問題なし') || +m[4] !== rows.length) bad.push('記録の判定の数');
    const T = JSON.parse(read('verification/statutes-texts.json'));
    for (const r of rows) for (const law of r.split(' | ')[1].split('、')) if (!/^なし/.test(law) && !T[law]) bad.push('記録の表が、記した条文にない条を挙げる：' + law);
    need('記録', s, ['受付は止めたままです。', '- SNS の名とリンクを書く案。', '- 刑法の公記号の偽造の条を挙げる案。条文を取り寄せておらず、取り寄せていない文を引かないためです。', DAY + ' に Claude が決めました。', 'この節も、弁護士の確認は受けていません。']);
    need('記録の調べた法令', a.slice(k), ['2026-11-30 の「法の詰めと、SNS の断り」では、景品表示法第5条、個人情報保護法第26条・第38条、消費者契約法第8条・第8条の3・第10条、民法第548条の4、民事訴訟法第11条を読み直しました。']);
    return bad;
  }
  const now = verdict(real);
  ok('免責事項の「SNS について」と、どの頁の下の欄の断りが一字一句同じで（日本語と英語）、SNS の名も所在も書かず、景品表示法第5条第3号と個人情報保護法第26条の点、年表、記録（判定の数・挙げた条は記した条文にある）がそろう（2026-11-30 に示した）', now.length === 0, now.join(' / '));
  const mut = (f, a, b) => { const v = String(real[f] || ''); if (!(typeof a === 'string' ? v.includes(a) : a.test(v))) throw new Error('検査 103 の壊し方が当たらない：' + f + '：' + String(a).slice(0, 30)); return Object.assign({}, real, { [f]: v.replace(a, b) }); };
  const breaks = [
    ['免責事項から一文を外す', mut('policies/disclaimer.md', 'SNS の投稿とこのサイトの記載が食い違うときは、このサイトの記載が正です。\n', '')],
    ['免責事項から法令を守る文を外す', mut('policies/disclaimer.md', '緩いのは確かめの厳密さのことで、法令は SNS でも守ります。\n', '')],
    ['免責事項の文を弱める', mut('policies/disclaimer.md', 'SNS の投稿は、このサイトの規程や約束の一部ではありません。', 'SNS の投稿は、このサイトの規程の一部ではありません。')],
    ['英語の免責事項から食い違いの文を外す', mut('policies/disclaimer.en.md', 'Where a social media post and this site differ, this site prevails.\n', '')],
    ['英語の免責事項から法令の文を外す', mut('policies/disclaimer.en.md', '; the law is observed on social media too.', '.')],
    ['免責事項に SNS の所在を足す', mut('policies/disclaimer.md', 'SNS だけは、緩く運用しています。\n', 'SNS だけは、緩く運用しています。\n運営者の SNS は https://x.com/example です。\n')],
    ['免責事項の SNS の節を作り方の開示の後に置く', mut('policies/disclaimer.md', /\n## SNS について\n[\s\S]*?(?=\n## 作り方の開示\n)/, '')],
    ['下の欄の文を一字変える', mut('build.js', "法令は SNS でも守ります。';", "法令は SNS でもおおむね守ります。';")],
    ['英語の下の欄の文を一字変える', mut('build.js', 'the law is observed on social media too.";', 'the law is mostly observed on social media too.";')],
    ['下の欄に SNS の文を置かない', mut('build.js', '<p>${SEPARATE}</p>\n<p>${esc(SNS)}</p>`}', '<p>${SEPARATE}</p>`}')],
    ['英語の下の欄に置かない', mut('build.js', '<p>${SEPARATE_EN}</p>\n<p>${esc(SNS_EN)}</p>` :', '<p>${SEPARATE_EN}</p>` :')],
    ['生成した頁の一つから下の欄の断りを外す', mut(SITE, /(\n=== knights\.html\n[\s\S]*?)<p>SNS だけは、緩く運用しています。[^<]*<\/p>/, '$1')],
    ['生成した英語の頁の一つから下の欄の断りを外す', mut(SITE, /(\n=== knights\.en\.html\n[\s\S]*?)<p>Only social media is run loosely\.[^<]*<\/p>/, '$1')],
    ['生成した頁の下の欄に SNS の名を足す', mut(SITE, /(\n=== errata\.html\n[\s\S]*?<footer>)/, '$1<p>Instagram</p>')],
    ['適法性の説明から第3号の点を外す', mut('policies/legality.md', 'ヌスクァマは、商品も役務も供給せず、広告を載せず、ほかの事業者に頼まれた表示も載せない。', '')],
    ['英語の適法性の説明から点を外す', mut('policies/legality.en.md', 'Nusquama supplies no goods or services, carries no advertisement, and carries no representation made at the request of another business.', '')],
    ['個人情報の取り扱いから第26条を外す', mut('policies/privacy.md', '委員会への報告は個人情報保護法第26条第1項、本人への知らせは同条第2項によります。\n', '')],
    ['英語の個人情報の取り扱いの項を変える', mut('policies/privacy.en.md', 'under Article 26(2).', 'under Article 26(3).')],
    ['免責事項の最終更新を戻す', mut('policies/disclaimer.md', /最終更新：\d{4}-\d{2}-\d{2}。/, '最終更新：2026-11-14。')],
    ['年表の行を外す', mut('README.md', /\n\| 2026-11-30（日本時間） \| 規程を法令ごとに読み直し[^\n]*/, '')],
    ['年表の行から SNS の名を書かない文を外す', mut('README.md', 'SNS の名もリンクも書かない。適法性の説明に', '適法性の説明に')],
    ['記録の判定の数を変える', mut(AUD, '判定は、漏れ 2 件、表現 1 件、問題なし 5 件で、合わせて 8 件です。', '判定は、漏れ 1 件、表現 1 件、問題なし 6 件で、合わせて 8 件です。')],
    ['記録の表に記していない条を挙げる', mut(AUD, '| 個人情報保護法 第26条 |', '| 個人情報保護法 第26条の2 |')],
    ['記録から公記号の案を外す', mut(AUD, '- 刑法の公記号の偽造の条を挙げる案。条文を取り寄せておらず、取り寄せていない文を引かないためです。\n', '')],
    ['記録から弁護士の文を外す', mut(AUD, 'この節も、弁護士の確認は受けていません。\n\n## 調べた法令', '\n## 調べた法令')],
    ['記録の調べた法令の行を外す', mut(AUD, '2026-11-30 の「法の詰めと、SNS の断り」では、景品表示法第5条、個人情報保護法第26条・第38条、消費者契約法第8条・第8条の3・第10条、民法第548条の4、民事訴訟法第11条を読み直しました。\n', '')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：免責事項（三つの文・所在・節の並び、英語の二つ）・下の欄の文（日本語と英語）・下の欄に置くこと（日本語と英語）・生成した頁（日本語と英語の断り・SNS の名）・適法性の説明（日本語と英語）・個人情報の取り扱い（日本語と英語）・最終更新・年表（行・名を書かない文）・記録（判定の数・記していない条・公記号・弁護士・調べた法令）のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）',
    missed.length === 0, missed.join(' / '));
}

console.log('\n104. 装飾（2026-12-01）：装飾の数と形（線・色の面・菱形だけ）、帯の格子の淡さ、紙の枠と四隅の鉤、かなを詰める組みの及ぶ所、禁則、表の数字、印刷で割らないことと枠を外すことが、スタイルとデザインの記録（日本語と英語）で合う');
{
  /* 2026-12-01 に利用者が求め、Claude が決めた。デザインの記録「配色と配置」に書いた装飾の数と約束を、スタイル（build.js の STYLE）から数え直す。
   * 確かめる関数に壊した入力を渡し、落ちることも確かめる（壊して確かめる）。 */
  const real = { style: B.STYLE, ja: read('policies/design.md'), en: read('policies/design.en.md'), readme: read('README.md') };
  const LATTICE = 'repeating-linear-gradient(45deg, var(--lattice) 0 1px, transparent 1px 10px), repeating-linear-gradient(-45deg, var(--lattice) 0 1px, transparent 1px 10px)';
  const CORNER = 'linear-gradient(var(--rule), var(--rule))';
  const PALT = 'h1, h2, h3, header .name, header nav a, .entries b, .motto { font-feature-settings: "palt"; }';
  const SAY = {
    ja: ['装飾は、同じスタイルの中で、線と色の面と、45 度回した正方形（菱形）だけで描きます。', 'どの装飾も、ほかの者の紋章・印章・旗・記章・ウェブサイトの見た目を写していません。画像のファイルも、生成した画像も使わず、ここで書いたスタイルの規則だけでできています。',
      '日本語の見出し・案内・入口の札・国是は、かなを詰める組み（palt）にし、本文は全角のまま組みます。', '本文は、行頭と行末の約物の禁則を厳しく取り（line-break: strict）、行頭の括弧の余白を詰めます。', '表の数字は、桁をそろえた字形（tabular-nums）で組みます。',
      '印刷では、見出しを次の段落から離さず、表の行・引用・断りの枠を頁の境で割りません。紙の枠と四隅の鉤は外します。', '装飾は、2026-12-01 に利用者が求め、Claude が決めました。'],
    en: ['Ornaments are drawn in the same style, only with lines, flat areas of colour and squares turned by 45 degrees (lozenges).', 'No ornament copies the arms, seal, flag, insignia or website look of anyone else. No image file and no generated image is used; the ornaments consist only of style rules written here.',
      'Japanese headings, the navigation, the entry cards and the national motto are set with proportional kana (palt); the body text keeps full-width spacing.', 'Figures in tables are set as tabular figures (tabular-nums).',
      'In print, headings are kept with the paragraph that follows, and table rows, quotations and notice boxes are not split across pages. The frame of the sheet and its corner brackets are removed.', 'The owner asked for the ornaments on 2026-12-01, and Claude decided them.'],
  };
  const COUNT = { ja: /^装飾は \*\*(\d+)\*\* つです。(.+)$/m, en: /^There are \*\*(\d+)\*\* ornaments: (.+)$/m };
  function verdict(x) {
    const bad = [], css = String(x.style || '');
    /* 同じ選び方の規則が二つ以上あれば、中身をつないで読む。 */
    const rule = (sel) => [...css.matchAll(new RegExp('(?:^|\\n|\\} )' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}', 'g'))].map((m) => m[1]).join(' ');
    const sheet = (/^@media \(min-width: 840px\) \{ body \{[^}]*\} main \{([^}]*)\} \}$/m.exec(css) || [])[1] || '';
    /* 装飾ごとに、スタイルにあるかどうか。 */
    const ORN = [
      ['帯の格子', rule('header').includes(LATTICE) && rule('footer').includes(LATTICE)],
      ['紙の枠と四隅の鉤', sheet.split(CORNER).length - 1 === 8 && sheet.includes('outline: 1px solid var(--line); outline-offset: -12px;')],
      ['見出しの金の棒と細い線', /\/ 3rem 3px no-repeat, linear-gradient\(var\(--line\), var\(--line\)\) 0 100% \/ 100% 1px no-repeat;/.test(rule('h1::after'))],
      ['区切りの菱形', /transform: rotate\(45deg\)/.test(rule('hr::after'))],
      ['国是と下の欄の菱形', /transform: rotate\(45deg\)/.test(rule('.motto::before, .motto::after')) && /transform: rotate\(45deg\)/.test(rule('footer .seal::before'))],
    ];
    for (const [k, v] of ORN) if (!v) bad.push('スタイルに装飾がない：' + k);
    /* 形：回すのは 45 度だけ（菱形）。外のもの・画像・書体を読まない。 */
    const rot = [...css.matchAll(/rotate\(([^)]*)\)/g)].map((m) => m[1]);
    if (rot.some((r) => r !== '45deg')) bad.push('45 度でない回転：' + rot.filter((r) => r !== '45deg').join(','));
    if (/url\(|@import|@font-face|image-set|element\(/i.test(css)) bad.push('スタイルが外のものか画像を読む');
    /* 帯の格子は淡く、二つの配色で金の色の rgba だけ（文字の比を変えない）。 */
    for (const [name, re] of [['明るい', /^:root \{[^}]*--lattice: rgba\((\d+), (\d+), (\d+), ([\d.]+)\);/m], ['暗い', /prefers-color-scheme: dark\) \{ :root \{[^}]*--lattice: rgba\((\d+), (\d+), (\d+), ([\d.]+)\);/]]) {
      const m = re.exec(css);
      if (!m || m.slice(1, 4).join(',') !== '232,207,116' || !(Number(m[4]) > 0 && Number(m[4]) <= 0.06)) bad.push(name + '配色の格子の色か淡さ');
    }
    /* かなを詰める組みは、見出し・案内・札・国是だけ。本文には及ぼさない。 */
    const palts = css.split('\n').filter((l) => /"palt"/.test(l));
    if (palts.length !== 1 || palts[0] !== PALT) bad.push('かなを詰める組みの及ぶ所');
    if (/font-feature-settings/.test(rule('body')) || /font-feature-settings/.test(rule('p, li'))) bad.push('本文にかなを詰める組み');
    if (!/line-break: strict; text-spacing-trim: trim-start;/.test(rule('body'))) bad.push('本文の禁則');
    if (!rule('th, td').includes('font-variant-numeric: lining-nums tabular-nums;')) bad.push('表の数字');
    /* 印刷：割らないことと、紙の枠を外すこと（四隅の鉤は main の面を平らにすると消える）。 */
    const print = (/^@media print \{ (.*) \}$/m.exec(css) || [])[1] || '';
    if (!print.includes('h1, h2, h3 { break-after: avoid; } tr, blockquote, figure, .notice { break-inside: avoid; }')) bad.push('印刷で割る');
    if (!print.includes('main { margin: 0; padding: 0; border: 0; outline: 0; }')) bad.push('印刷で紙の枠を残す');
    if (!/ ([^{}]*\bmain\b[^{}]*) \{ background: none; \}/.test(print)) bad.push('印刷で四隅の鉤を残す');
    if (/animation|transition|@keyframes/i.test(css)) bad.push('スタイルに動きがある');
    /* 記録：数と並べた装飾、約束の文、年表の行。 */
    for (const lang of ['ja', 'en']) {
      const t = String(x[lang] || ''), m = COUNT[lang].exec(t);
      if (!m) { bad.push(lang + '：装飾の数の文がない'); continue; }
      const listed = lang === 'ja' ? m[2].replace(/です。$/, '').split('、') : m[2].replace(/\.$/, '').split(/; (?:and )?/);
      if (Number(m[1]) !== ORN.length || listed.length !== ORN.length) bad.push(lang + '：装飾の数 ' + m[1] + '（並べたもの ' + listed.length + '）が、スタイルの ' + ORN.length + ' と違う');
      for (const w of SAY[lang]) if (!t.includes(w)) bad.push(lang + '：' + w.slice(0, 24));
    }
    const row = String(x.readme || '').split('\n').find((l) => l.startsWith('| 2026-12-01（日本時間） | 頁の見た目に装飾を足す。')) || '';
    if (!row.includes('ほかの者の紋章・旗・記章・サイトの見た目を写さない') || !row.includes('none copies the arms, flags, insignia or website look of anyone else') || !row.includes('2026-12-01 に利用者が求め、Claude が決めました')) bad.push('年表の行');
    return bad;
  }
  const now = verdict(real);
  ok('装飾：数（' + 5 + '）と形、帯の格子の淡さ、紙の枠と四隅の鉤、かなを詰める組みの及ぶ所、禁則、表の数字、印刷で割らず枠を外すこと、記録（日本語と英語）と年表が、スタイルと合う', now.length === 0, now.slice(0, 6).join(' / '));
  const st = (a, b) => Object.assign({}, real, { style: real.style.replace(a, b) });
  const rec = (k, a, b) => Object.assign({}, real, { [k]: real[k].replace(a, b) });
  const breaks = [
    ['下の欄から格子を外す', st('footer { margin-top: 32px; background: ' + LATTICE + ', ', 'footer { margin-top: 32px; background: ')],
    ['四隅の鉤を一本外す', st(CORNER + ' left 11px top 11px / 22px 2px no-repeat, ', '')],
    ['紙の内側の枠を外す', st(' outline: 1px solid var(--line); outline-offset: -12px;', '')],
    ['見出しの細い線を外す', st(', linear-gradient(var(--line), var(--line)) 0 100% / 100% 1px no-repeat; }', '; }')],
    ['区切りの菱形を 30 度にする', st('margin: 2.5px auto 0; background: var(--rule); transform: rotate(45deg);', 'margin: 2.5px auto 0; background: var(--rule); transform: rotate(30deg);')],
    ['下の欄の菱形を外す', st(/\nfooter \.seal::before \{[^}]*\}/, '')],
    ['格子を濃くする', st('--lattice: rgba(232, 207, 116, 0.05);', '--lattice: rgba(232, 207, 116, 0.3);')],
    ['暗い配色の格子を別の色にする', st('--lattice: rgba(232, 207, 116, 0.035);', '--lattice: rgba(255, 0, 0, 0.035);')],
    ['本文にかなを詰める組みを及ぼす', st('h1, h2, h3, header .name', 'p, h1, h2, h3, header .name')],
    ['本文の禁則を外す', st('line-break: strict; ', '')],
    ['表の数字の字形を外す', st('th, td { font-variant-numeric: lining-nums tabular-nums; }', 'th, td { }')],
    ['印刷で表の行を割る', st('tr, blockquote, figure, .notice { break-inside: avoid; }', 'blockquote, figure, .notice { break-inside: avoid; }')],
    ['印刷で紙の枠を残す', st('main { margin: 0; padding: 0; border: 0; outline: 0; }', 'main { margin: 0; padding: 0; border: 0; }')],
    ['画像を読む装飾を足す', Object.assign({}, real, { style: real.style + '\n.motto { background: url(x.png); }' })],
    ['日本語の記録の装飾の数を変える', rec('ja', '装飾は **5** つです。', '装飾は **6** つです。')],
    ['英語の記録の並べた装飾を一つ外す', rec('en', '; the lozenge in the middle of a dividing line', '')],
    ['日本語の記録から写さない文を外す', rec('ja', 'どの装飾も、ほかの者の紋章・印章・旗・記章・ウェブサイトの見た目を写していません。', '')],
    ['英語の記録から印刷の文を外す', rec('en', 'In print, headings are kept with the paragraph that follows,', 'In print,')],
    ['年表の行を外す', rec('readme', /\n\| 2026-12-01（日本時間） \| 頁の見た目に装飾を足す。[^\n]*/, '')],
  ];
  const missed = breaks.filter(([, y]) => verdict(y).length === 0).map(([k]) => k);
  ok('壊して確かめる：格子・四隅の鉤・紙の枠・見出しの線・菱形の角度・下の欄の菱形・格子の濃さと色・かなを詰める組みの及ぶ所・禁則・表の数字・印刷で割ることと枠・画像・記録の数と並び・写さない文・印刷の文・年表の行のどれでも落ちる（' + (breaks.length - missed.length) + ' / ' + breaks.length + '）',
    missed.length === 0, missed.join(' / '));
}

/* 非同期の確かめ（PENDING）を、同期の検査がすべて済んだ後に順に動かしてから集計する（2026-11-19、検査 90）。 */
(async () => {
  for (const [label, fn] of PENDING) { let r; try { r = await fn(); } catch (e) { r = e.message; } ok(label, r === null, r || ''); }
  console.log('\n' + '-'.repeat(56));
  if (fails.length) { console.log(pass + ' 件が通り、' + fails.length + ' 件が通りませんでした。'); process.exit(1); }
  console.log(pass + ' 件すべて通りました。');
})();
