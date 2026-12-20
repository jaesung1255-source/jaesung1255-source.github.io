#!/usr/bin/env node
/* 정적 사이트 생성기. 실행: node build.js  →  dist/ 에 사이트 전체가 만들어집니다. */
const fs = require('fs');
const path = require('path');
const C = require('./src/calc.js');

const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const R = cfg.rates;
const SITE = (process.env.SITE_URL || cfg.siteUrl).replace(/\/$/, '');
const ADSENSE = process.env.ADSENSE_CLIENT || cfg.adsenseClient;
const OUT = path.join(__dirname, 'dist');
const TODAY = new Date().toISOString().slice(0, 10);
const Y = R.year;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { won, man } = C;
const pages = [];

function write(rel, html) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

const NAV = [
  ['/salary/', '연봉 실수령액'], ['/hourly/', '시급·월급'], ['/severance/', '퇴직금'],
  ['/loan/', '대출 이자'], ['/savings/', '적금 이자']
];

function ad() {
  if (!ADSENSE) return '';
  return `<div class="ad"><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(ADSENSE)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>`;
}
function coupang() {
  if (!cfg.coupangBannerHtml) return '';
  return `<div class="ad">${cfg.coupangBannerHtml}<p class="note">이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p></div>`;
}

/** 공통 레이아웃. url은 '/salary/' 형태 */
function page({ url, title, desc, body, script = '', faq = [], priority = 0.6 }) {
  pages.push({ url, priority });
  const faqLd = faq.length ? `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
  })}</script>` : '';
  const faqHtml = faq.length ? `<h2>자주 묻는 질문</h2><dl class="faq">${faq.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>` : '';
  const fullTitle = url === '/' ? title : `${title} | ${cfg.siteName}`;
  const html = `<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${url}">
<meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="${esc(cfg.siteName)}">
<link rel="stylesheet" href="/style.css">
${ADSENSE ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(ADSENSE)}" crossorigin="anonymous"></script>` : ''}
${faqLd}
</head><body>
<header class="top"><div class="in"><a class="logo" href="/">${esc(cfg.siteName)}</a>
<nav>${NAV.map(([u, t]) => `<a href="${u}">${t}</a>`).join('')}</nav></div></header>
<main>
${body}
${faqHtml}
${coupang()}
</main>
<footer><div class="in">© ${new Date().getFullYear()} ${esc(cfg.siteName)} · <a href="/about/">소개</a> · <a href="/privacy/">개인정보처리방침</a><br>
계산 결과는 참고용 추정치이며 실제 금액은 회사·개인 사정에 따라 다를 수 있습니다. 기준일 ${TODAY}</div></footer>
<script src="/calc.js"></script><script>const RATES=${JSON.stringify(R)};${script}</script>
</body></html>`;
  write(url === '/' ? 'index.html' : path.join(url, 'index.html'), html);
}

/* ---------------- 연봉 실수령액 ---------------- */
const SAL_STEPS = [];
for (let m = 1500; m <= 20000; m += 100) SAL_STEPS.push(m);

function salaryRows(list, current) {
  return `<table><thead><tr><th>연봉</th><th>월 실수령액</th><th>월 공제액</th><th>실수령 비율</th></tr></thead><tbody>${
    list.map((m) => {
      const s = C.salary(m * 1e4, { rates: R });
      return `<tr${m === current ? ' class="hl"' : ''}><td><a href="/salary/${m}/">${man(m * 1e4)}</a></td><td>${won(s.net)}</td><td>${won(s.deductions)}</td><td>${(s.ratio * 100).toFixed(1)}%</td></tr>`;
    }).join('')}</tbody></table>`;
}

function breakdown(s) {
  return `<table><tbody>
<tr><td>세전 월급</td><td>${won(s.monthlyGross)}</td></tr>
<tr><td>국민연금 (${(R.pension * 100).toFixed(2)}%)</td><td>-${won(s.pension)}</td></tr>
<tr><td>건강보험 (${(R.health * 100).toFixed(3)}%)</td><td>-${won(s.health)}</td></tr>
<tr><td>장기요양보험 (건강보험료의 ${(R.longTermCareOfHealth * 100).toFixed(2)}%)</td><td>-${won(s.care)}</td></tr>
<tr><td>고용보험 (${(R.employment * 100).toFixed(1)}%)</td><td>-${won(s.employment)}</td></tr>
<tr><td>근로소득세</td><td>-${won(s.incomeTax)}</td></tr>
<tr><td>지방소득세</td><td>-${won(s.localTax)}</td></tr>
<tr class="hl"><td>월 실수령액</td><td>${won(s.net)}</td></tr></tbody></table>`;
}

const SALARY_FORM = (def) => `<div class="card"><div class="grid">
<div><label for="a">세전 연봉 (만원)</label><input id="a" type="number" inputmode="numeric" value="${def}" min="0" step="100"></div>
<div><label for="nt">비과세액 (월, 식대 등)</label><input id="nt" type="number" inputmode="numeric" value="200000" step="10000"></div>
<div><label for="dp">부양가족 수 (본인 포함)</label><input id="dp" type="number" inputmode="numeric" value="1" min="1" max="11"></div>
</div>
<div style="margin-top:16px"><div class="result-label">예상 월 실수령액</div><div class="big" id="net">-</div>
<div class="note" id="sub"></div></div><div id="bd" style="margin-top:12px"></div></div>`;

const SALARY_SCRIPT = `
const $=id=>document.getElementById(id);
function run(){const a=+$('a').value*1e4;const s=Calc.salary(a,{rates:RATES,nonTaxMonthly:+$('nt').value,dependents:+$('dp').value});
$('net').textContent=Calc.won(s.net);$('sub').textContent='연 실수령 약 '+Calc.man(s.netAnnual)+' · 월 공제 합계 '+Calc.won(s.deductions);
$('bd').innerHTML='<table><tbody>'+[['국민연금',s.pension],['건강보험',s.health],['장기요양보험',s.care],['고용보험',s.employment],['근로소득세',s.incomeTax],['지방소득세',s.localTax]].map(r=>'<tr><td>'+r[0]+'</td><td>-'+Calc.won(r[1])+'</td></tr>').join('')+'</tbody></table>';}
['a','nt','dp'].forEach(i=>$(i).addEventListener('input',run));run();`;

const SAL_FAQ = [
  ['실수령액은 어떻게 계산하나요?', `세전 월급에서 4대보험(국민연금 ${(R.pension * 100).toFixed(2)}%, 건강보험 ${(R.health * 100).toFixed(3)}%, 장기요양보험, 고용보험 ${(R.employment * 100).toFixed(1)}%)과 근로소득세·지방소득세를 뺀 금액입니다.`],
  ['비과세액은 무엇인가요?', '식대(월 20만원까지) 등 세금과 4대보험이 붙지 않는 급여입니다. 비과세가 많을수록 실수령액이 늘어납니다.'],
  ['회사 급여명세서와 금액이 다른 이유는?', '회사는 국세청 간이세액표로 매달 소득세를 원천징수하고, 이 계산기는 연말정산 기준으로 추정합니다. 차액은 연말정산 때 정산됩니다.']
];

page({
  url: '/salary/', priority: 1.0,
  title: `${Y} 연봉 실수령액 계산기 (4대보험·세금 자동 계산)`,
  desc: `${Y}년 4대보험 요율과 소득세를 반영한 연봉 실수령액 계산기와 연봉별 월 실수령액 표.`,
  body: `<h1>${Y} 연봉 실수령액 계산기</h1><p class="lead">연봉을 입력하면 4대보험과 세금을 뺀 월 실수령액을 바로 보여드립니다.</p>
${SALARY_FORM(4000)}${ad()}
<h2>${Y} 연봉 실수령액 표</h2>${salaryRows(SAL_STEPS.filter((m) => m <= 10000 && m % 500 === 0 || (m >= 2000 && m <= 6000 && m % 100 === 0)))}
<p class="note">비과세 식대 월 20만원, 부양가족 1명(본인) 기준입니다.</p>`,
  script: SALARY_SCRIPT, faq: SAL_FAQ
});

for (const m of SAL_STEPS) {
  const s = C.salary(m * 1e4, { rates: R });
  const near = SAL_STEPS.filter((x) => Math.abs(x - m) <= 500 && x % 100 === 0);
  const label = man(m * 1e4);
  page({
    url: `/salary/${m}/`, priority: m <= 8000 ? 0.8 : 0.6,
    title: `연봉 ${label} 실수령액 (${Y}년) 월 ${won(s.net)}`,
    desc: `${Y}년 기준 연봉 ${label}의 월 실수령액은 약 ${won(s.net)}입니다. 국민연금, 건강보험, 소득세 등 공제 내역을 확인하세요.`,
    body: `<p class="crumb"><a href="/">홈</a> › <a href="/salary/">연봉 실수령액</a> › ${label}</p>
<h1>연봉 ${label} 실수령액 (${Y}년 기준)</h1>
<p class="lead">연봉 ${label}을 받으면 매달 통장에 들어오는 돈은 약 <b>${won(s.net)}</b>, 1년이면 약 ${man(s.netAnnual)}입니다. 세전 월급 ${won(s.monthlyGross)} 중 ${won(s.deductions)}(${((1 - s.ratio) * 100).toFixed(1)}%)이 공제됩니다.</p>
<div class="card"><h2 style="margin-top:0">공제 내역</h2>${breakdown(s)}<p class="note">비과세 식대 월 20만원, 부양가족 1명(본인) 기준.</p></div>
${ad()}
<h2>조건을 바꿔서 계산하기</h2>${SALARY_FORM(m)}
<h2>비슷한 연봉 실수령액</h2>${salaryRows(near, m)}
<div class="chips" style="margin-top:14px">${SAL_STEPS.filter((x) => x % 1000 === 0).map((x) => `<a href="/salary/${x}/">${man(x * 1e4)}</a>`).join('')}</div>`,
    script: SALARY_SCRIPT,
    faq: [[`연봉 ${label}의 월 실수령액은 얼마인가요?`, `${Y}년 기준 약 ${won(s.net)}입니다(비과세 20만원, 부양가족 1명 기준).`],
      [`연봉 ${label}의 세금은 얼마인가요?`, `근로소득세 월 ${won(s.incomeTax)}, 지방소득세 월 ${won(s.localTax)}으로 추정됩니다.`],
      [`연봉 ${label}의 4대보험료는 얼마인가요?`, `국민연금 ${won(s.pension)}, 건강보험 ${won(s.health)}, 장기요양 ${won(s.care)}, 고용보험 ${won(s.employment)}으로 월 ${won(s.pension + s.health + s.care + s.employment)}입니다.`]]
  });
}

/* ---------------- 시급 → 월급 ---------------- */
const WAGES = [R.minimumWage];
for (let w = Math.ceil((R.minimumWage + 1) / 500) * 500; w <= 30000; w += 500) WAGES.push(w);

const HOURLY_FORM = (w) => `<div class="card"><div class="grid">
<div><label for="w">시급 (원)</label><input id="w" type="number" inputmode="numeric" value="${w}" step="10"></div>
<div><label for="h">주 근무시간</label><input id="h" type="number" inputmode="numeric" value="40" min="1" max="40"></div>
</div><div style="margin-top:16px"><div class="result-label">예상 월급 (주휴수당 포함, 세전)</div><div class="big" id="mo">-</div><div class="note" id="sub"></div></div></div>`;
const HOURLY_SCRIPT = `const $=id=>document.getElementById(id);
function run(){const r=Calc.hourly(+$('w').value,+$('h').value);$('mo').textContent=Calc.won(r.monthly);
$('sub').textContent='월 '+r.monthlyHours+'시간 기준 · 주급 '+Calc.won(r.weekly)+' (주휴수당 '+Calc.won(r.weeklyHolidayPay)+') · 연 '+Calc.man(r.annual);}
['w','h'].forEach(i=>$(i).addEventListener('input',run));run();`;

function wageTable(cur) {
  return `<table><thead><tr><th>시급</th><th>주급(40h)</th><th>월급(209h)</th><th>연봉 환산</th></tr></thead><tbody>${WAGES.map((w) => {
    const r = C.hourly(w, 40);
    return `<tr${w === cur ? ' class="hl"' : ''}><td><a href="/hourly/${w}/">${won(w)}</a></td><td>${won(r.weekly)}</td><td>${won(r.monthly)}</td><td>${man(r.annual)}</td></tr>`;
  }).join('')}</tbody></table>`;
}
const mw = C.hourly(R.minimumWage, 40);
page({
  url: '/hourly/', priority: 0.9,
  title: `시급 월급 계산기 (${Y} 최저시급 ${won(R.minimumWage)}, 주휴수당 포함)`,
  desc: `시급을 월급으로 환산합니다. ${Y}년 최저시급 ${won(R.minimumWage)}의 월급은 ${won(mw.monthly)}(주 40시간, 주휴 포함).`,
  body: `<h1>시급 → 월급 계산기</h1><p class="lead">${Y}년 최저시급은 ${won(R.minimumWage)}, 주 40시간 기준 월급은 <b>${won(mw.monthly)}</b>입니다.</p>
${HOURLY_FORM(R.minimumWage)}${ad()}<h2>시급별 월급표</h2>${wageTable()}`,
  script: HOURLY_SCRIPT,
  faq: [['주휴수당은 누가 받나요?', '1주 소정근로시간이 15시간 이상이고 그 주를 개근한 근로자는 하루치 임금(주휴수당)을 받습니다.'],
    ['월 209시간은 어떻게 나오나요?', '(주 40시간 + 주휴 8시간) × 365일 ÷ 7일 ÷ 12개월 ≈ 209시간입니다.']]
});
for (const w of WAGES) {
  const r = C.hourly(w, 40);
  const s = C.salary(r.annual, { rates: R });
  page({
    url: `/hourly/${w}/`, priority: 0.6,
    title: `시급 ${won(w)} 월급 얼마? 주휴수당 포함 ${won(r.monthly)}`,
    desc: `시급 ${won(w)}의 월급은 주 40시간 기준 ${won(r.monthly)}(주휴수당 포함), 4대보험·세금 공제 후 약 ${won(s.net)}입니다.`,
    body: `<p class="crumb"><a href="/">홈</a> › <a href="/hourly/">시급·월급</a> › ${won(w)}</p>
<h1>시급 ${won(w)} 월급 계산</h1>
<p class="lead">주 40시간 일하면 월급은 <b>${won(r.monthly)}</b>(세전, 주휴수당 포함), 공제 후 실수령액은 약 <b>${won(s.net)}</b>입니다.</p>
<div class="card"><table><tbody><tr><td>일급 (8시간)</td><td>${won(w * 8)}</td></tr><tr><td>주급 (주휴 포함)</td><td>${won(r.weekly)}</td></tr>
<tr><td>월급 (209시간)</td><td>${won(r.monthly)}</td></tr><tr><td>연봉 환산</td><td>${man(r.annual)}</td></tr>
<tr class="hl"><td>월 실수령액 (추정)</td><td>${won(s.net)}</td></tr></tbody></table></div>
${ad()}<h2>근무시간 바꿔서 계산하기</h2>${HOURLY_FORM(w)}<h2>시급별 월급표</h2>${wageTable(w)}`,
    script: HOURLY_SCRIPT
  });
}

/* ---------------- 퇴직금 ---------------- */
page({
  url: '/severance/', priority: 0.9,
  title: '퇴직금 계산기 (평균임금·재직일수 자동 계산)',
  desc: '입사일, 퇴사일, 최근 3개월 급여만 넣으면 퇴직금을 자동으로 계산합니다.',
  body: `<h1>퇴직금 계산기</h1><p class="lead">퇴직금 = 1일 평균임금 × 30일 × (재직일수 ÷ 365)</p>
<div class="card"><div class="grid">
<div><label for="s">입사일</label><input id="s" type="date" value="${Y - 3}-01-02"></div>
<div><label for="e">퇴사일 (마지막 근무 다음 날)</label><input id="e" type="date" value="${Y}-01-02"></div>
<div><label for="p">최근 3개월 급여 합계 (세전)</label><input id="p" type="number" inputmode="numeric" value="9000000" step="10000"></div>
<div><label for="b">연간 상여금</label><input id="b" type="number" inputmode="numeric" value="0" step="10000"></div>
<div><label for="l">연차수당 (연간)</label><input id="l" type="number" inputmode="numeric" value="0" step="10000"></div>
</div><div style="margin-top:16px"><div class="result-label">예상 퇴직금 (세전)</div><div class="big" id="r">-</div><div class="note" id="sub"></div></div></div>${ad()}`,
  script: `const $=id=>document.getElementById(id);
function run(){const r=Calc.severance($('s').value,$('e').value,+$('p').value,+$('b').value,+$('l').value);
$('r').textContent=r.eligible?Calc.won(r.pay):'대상 아님 (1년 미만)';$('sub').textContent='재직 '+r.days+'일 · 1일 평균임금 '+Calc.won(r.avgDaily)+' (3개월 '+r.periodDays+'일 기준)';}
['s','e','p','b','l'].forEach(i=>$(i).addEventListener('input',run));run();`,
  faq: [['퇴직금은 누가 받을 수 있나요?', '같은 사업장에서 1년 이상, 주 15시간 이상 일한 근로자가 받을 수 있습니다.'],
    ['평균임금은 어떻게 계산하나요?', '퇴직 전 3개월 동안 받은 임금 총액(상여금·연차수당은 연간액의 3/12 포함)을 그 기간의 총 일수로 나눈 금액입니다.'],
    ['퇴직금은 언제까지 받아야 하나요?', '퇴직일로부터 14일 이내에 지급해야 합니다.']]
});

/* ---------------- 대출 이자 ---------------- */
page({
  url: '/loan/', priority: 0.9,
  title: '대출 이자 계산기 (원리금균등·원금균등·만기일시)',
  desc: '대출금, 금리, 기간을 넣으면 월 상환액과 총 이자를 상환 방식별로 비교해 드립니다.',
  body: `<h1>대출 이자 계산기</h1><p class="lead">주택담보대출, 신용대출, 전세대출의 월 상환액과 총 이자를 계산합니다.</p>
<div class="card"><div class="grid">
<div><label for="a">대출금 (만원)</label><input id="a" type="number" inputmode="numeric" value="10000" step="100"></div>
<div><label for="r">연 금리 (%)</label><input id="r" type="number" inputmode="decimal" value="4.5" step="0.01"></div>
<div><label for="n">기간 (개월)</label><input id="n" type="number" inputmode="numeric" value="360" step="12"></div>
<div><label for="m">상환 방식</label><select id="m"><option value="equal">원리금균등</option><option value="principal">원금균등</option><option value="bullet">만기일시</option></select></div>
</div><div style="margin-top:16px"><div class="result-label">첫 달 상환액</div><div class="big" id="f">-</div><div class="note" id="sub"></div></div>
<div id="cmp" style="margin-top:12px"></div></div>${ad()}<h2>월별 상환 스케줄 (처음 12개월)</h2><div id="tb"></div>`,
  script: `const $=id=>document.getElementById(id);const N={equal:'원리금균등',principal:'원금균등',bullet:'만기일시'};
function run(){const a=+$('a').value*1e4,r=+$('r').value,n=Math.max(1,Math.round(+$('n').value)),m=$('m').value;if(!a)return;const x=Calc.loan(a,r,n,m);
$('f').textContent=Calc.won(x.firstPayment);$('sub').textContent='총 이자 '+Calc.won(x.totalInterest)+' · 총 상환액 '+Calc.won(x.total);
$('cmp').innerHTML='<table><thead><tr><th>방식</th><th>첫 달</th><th>총 이자</th></tr></thead><tbody>'+Object.keys(N).map(k=>{const y=Calc.loan(a,r,n,k);return '<tr'+(k===m?' class="hl"':'')+'><td>'+N[k]+'</td><td>'+Calc.won(y.firstPayment)+'</td><td>'+Calc.won(y.totalInterest)+'</td></tr>'}).join('')+'</tbody></table>';
$('tb').innerHTML='<table><thead><tr><th>회차</th><th>상환액</th><th>원금</th><th>이자</th><th>잔액</th></tr></thead><tbody>'+x.rows.slice(0,12).map(o=>'<tr><td>'+o.m+'</td><td>'+Calc.won(o.payment)+'</td><td>'+Calc.won(o.principal)+'</td><td>'+Calc.won(o.interest)+'</td><td>'+Calc.won(o.balance)+'</td></tr>').join('')+'</tbody></table>';}
['a','r','n','m'].forEach(i=>$(i).addEventListener('input',run));run();`,
  faq: [['원리금균등과 원금균등 중 뭐가 유리한가요?', '총 이자는 원금균등이 더 적지만 초기 상환 부담이 큽니다. 원리금균등은 매달 같은 금액을 내서 계획 세우기가 쉽습니다.']]
});

/* ---------------- 적금 이자 ---------------- */
page({
  url: '/savings/', priority: 0.9,
  title: '적금 이자 계산기 (단리·월복리, 세후 수령액)',
  desc: `월 납입액과 금리를 넣으면 만기 세후 수령액을 계산합니다. 이자소득세 ${(R.interestTax * 100).toFixed(1)}% 반영.`,
  body: `<h1>적금 이자 계산기</h1><p class="lead">만기에 실제로 받는 돈(세후)을 계산합니다.</p>
<div class="card"><div class="grid">
<div><label for="a">월 납입액 (원)</label><input id="a" type="number" inputmode="numeric" value="500000" step="10000"></div>
<div><label for="r">연 금리 (%)</label><input id="r" type="number" inputmode="decimal" value="3.5" step="0.01"></div>
<div><label for="n">기간 (개월)</label><input id="n" type="number" inputmode="numeric" value="12"></div>
<div><label for="c">이자 방식</label><select id="c"><option value="0">단리</option><option value="1">월복리</option></select></div>
<div><label for="t">과세</label><select id="t"><option value="${R.interestTax}">일반과세 ${(R.interestTax * 100).toFixed(1)}%</option><option value="0.014">세금우대 1.4%</option><option value="0">비과세</option></select></div>
</div><div style="margin-top:16px"><div class="result-label">만기 세후 수령액</div><div class="big" id="r2">-</div><div class="note" id="sub"></div></div></div>${ad()}`,
  script: `const $=id=>document.getElementById(id);
function run(){const x=Calc.savings(+$('a').value,+$('r').value,Math.max(1,Math.round(+$('n').value)),$('c').value==='1',+$('t').value);
$('r2').textContent=Calc.won(x.net);$('sub').textContent='원금 '+Calc.won(x.paid)+' · 세전 이자 '+Calc.won(x.interest)+' · 세금 '+Calc.won(x.tax);}
['a','r','n','c','t'].forEach(i=>$(i).addEventListener('input',run));run();`,
  faq: [['적금 금리 5%면 이자가 5%인가요?', '아닙니다. 적금은 매달 넣은 돈마다 예치 기간이 달라서, 12개월 단리 기준 실제 이자는 원금의 약 2.7% 수준입니다.']]
});

/* ---------------- 홈·소개·개인정보 ---------------- */
page({
  url: '/', priority: 1.0,
  title: `${cfg.siteName} - ${Y} 연봉 실수령액·시급·퇴직금·대출 이자 계산기`,
  desc: cfg.description,
  body: `<h1>${Y} 생활 계산기</h1><p class="lead">${esc(cfg.description)}</p>
<div class="tiles">
<a class="tile" href="/salary/"><b>연봉 실수령액 계산기</b><span>4대보험·세금 빼고 월급이 얼마인지</span></a>
<a class="tile" href="/hourly/"><b>시급 → 월급 계산기</b><span>주휴수당 포함, ${Y} 최저시급 ${won(R.minimumWage)}</span></a>
<a class="tile" href="/severance/"><b>퇴직금 계산기</b><span>평균임금과 재직일수 자동 계산</span></a>
<a class="tile" href="/loan/"><b>대출 이자 계산기</b><span>원리금균등·원금균등·만기일시 비교</span></a>
<a class="tile" href="/savings/"><b>적금 이자 계산기</b><span>단리·월복리, 세후 수령액</span></a>
</div>${ad()}
<h2>많이 찾는 연봉</h2><div class="chips">${[2800, 3000, 3200, 3500, 3800, 4000, 4500, 5000, 5500, 6000, 7000, 8000, 10000].map((m) => `<a href="/salary/${m}/">연봉 ${man(m * 1e4)}</a>`).join('')}</div>
<h2>많이 찾는 시급</h2><div class="chips">${WAGES.slice(0, 10).map((w) => `<a href="/hourly/${w}/">시급 ${won(w)}</a>`).join('')}</div>`
});
page({
  url: '/about/', priority: 0.3, title: '소개', desc: `${cfg.siteName} 소개`,
  body: `<h1>소개</h1><div class="card"><p>${esc(cfg.siteName)}은 직장인과 아르바이트생이 자주 궁금해하는 돈 계산을 쉽고 빠르게 할 수 있도록 만든 무료 계산기 모음입니다.</p>
<p>${Y}년 4대보험 요율(국민연금 ${(R.pension * 100).toFixed(2)}%, 건강보험 ${(R.health * 100).toFixed(3)}%, 장기요양 건강보험료의 ${(R.longTermCareOfHealth * 100).toFixed(2)}%, 고용보험 ${(R.employment * 100).toFixed(1)}%)과 소득세법의 세율·공제를 반영했습니다. 결과는 참고용 추정치입니다.</p>
${cfg.contactEmail ? `<p>문의: ${esc(cfg.contactEmail)}</p>` : ''}</div>`
});
page({
  url: '/privacy/', priority: 0.2, title: '개인정보처리방침', desc: '개인정보처리방침',
  body: `<h1>개인정보처리방침</h1><div class="card">
<p>이 사이트는 회원가입이 없으며, 계산기에 입력한 값은 사용자의 브라우저 안에서만 계산되고 서버로 전송·저장되지 않습니다.</p>
<p>이 사이트는 Google AdSense 등 제3자 광고를 게재할 수 있습니다. Google을 포함한 제3자 공급업체는 쿠키를 사용해 사용자의 이전 방문 기록을 바탕으로 광고를 게재할 수 있습니다. 사용자는 <a href="https://adssettings.google.com" rel="nofollow">Google 광고 설정</a>에서 맞춤 광고를 해제할 수 있습니다.</p>
<p>쿠팡 파트너스 링크를 통해 구매가 이루어질 경우 사이트 운영자가 일정액의 수수료를 받을 수 있습니다.</p>
${cfg.contactEmail ? `<p>문의: ${esc(cfg.contactEmail)}</p>` : ''}<p>시행일: ${TODAY}</p></div>`
});

/* ---------------- 정적 파일 ---------------- */
fs.copyFileSync(path.join(__dirname, 'src/style.css'), path.join(OUT, 'style.css'));
fs.copyFileSync(path.join(__dirname, 'src/calc.js'), path.join(OUT, 'calc.js'));
// static/ 폴더의 파일(검색엔진 소유 확인 파일 등)은 그대로 복사
const STATIC = path.join(__dirname, 'static');
if (fs.existsSync(STATIC)) fs.cpSync(STATIC, OUT, { recursive: true });
write('404.html', `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>페이지를 찾을 수 없습니다</title><link rel="stylesheet" href="/style.css"></head><body><main><h1>페이지를 찾을 수 없습니다</h1><p><a href="/">홈으로 가기</a></p></main></body></html>`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${SITE}${p.url}</loc><lastmod>${TODAY}</lastmod><priority>${p.priority.toFixed(1)}</priority></url>`).join('\n')}\n</urlset>\n`);
if (ADSENSE) write('ads.txt', `google.com, ${ADSENSE.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`);
const KEY = process.env.INDEXNOW_KEY || cfg.indexNowKey;
if (KEY) write(`${KEY}.txt`, KEY);
const host = SITE.replace(/^https?:\/\//, '');
if (host && !/(^|\.)github\.io$/.test(host) && !/example\.com$/.test(host)) write('CNAME', host + '\n');
write('urls.txt', pages.map((p) => SITE + p.url).join('\n') + '\n');

console.log(`built ${pages.length} pages → ${OUT}`);
