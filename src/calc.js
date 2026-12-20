/* 계산 로직: 빌드(Node)와 브라우저에서 같이 쓰입니다. 모든 금액은 원 단위. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Calc = factory();
})(this, function () {
  const floor10 = (n) => Math.floor(n / 10) * 10;

  function earnedIncomeDeduction(g) {
    let d;
    if (g <= 5e6) d = g * 0.7;
    else if (g <= 15e6) d = 3.5e6 + (g - 5e6) * 0.4;
    else if (g <= 45e6) d = 7.5e6 + (g - 15e6) * 0.15;
    else if (g <= 1e8) d = 12e6 + (g - 45e6) * 0.05;
    else d = 14.75e6 + (g - 1e8) * 0.02;
    return Math.min(d, 2e7);
  }

  const BRACKETS = [
    [14e6, 0.06, 0], [50e6, 0.15, 1.26e6], [88e6, 0.24, 5.76e6],
    [150e6, 0.35, 15.44e6], [300e6, 0.38, 19.94e6], [500e6, 0.40, 25.94e6],
    [1e9, 0.42, 35.94e6], [Infinity, 0.45, 65.94e6]
  ];
  function progressiveTax(base) {
    if (base <= 0) return 0;
    for (const [limit, rate, minus] of BRACKETS) if (base <= limit) return base * rate - minus;
    return 0;
  }

  function earnedIncomeTaxCredit(tax, g) {
    const c = tax <= 1.3e6 ? tax * 0.55 : 715000 + (tax - 1.3e6) * 0.3;
    let cap;
    if (g <= 33e6) cap = 740000;
    else if (g <= 70e6) cap = Math.max(660000, 740000 - (g - 33e6) * 0.008);
    else if (g <= 120e6) cap = Math.max(500000, 660000 - (g - 70e6) / 2);
    else cap = Math.max(200000, 500000 - (g - 120e6) / 2);
    return Math.min(c, cap);
  }

  /**
   * 연봉 실수령액 (연말정산 기준 추정치)
   * @param annual 세전 연봉(원)  @param opt {nonTaxMonthly, dependents, rates}
   */
  function salary(annual, opt) {
    const r = opt.rates;
    const nonTaxMonthly = opt.nonTaxMonthly ?? 200000;
    const dependents = Math.max(1, opt.dependents ?? 1);
    const monthlyGross = annual / 12;
    const taxableMonthly = Math.max(0, monthlyGross - nonTaxMonthly);
    const pensionBase = Math.min(Math.max(taxableMonthly, r.pensionMin), r.pensionMax);
    const pension = floor10(pensionBase * r.pension);
    const health = floor10(taxableMonthly * r.health);
    const care = floor10(health * r.longTermCareOfHealth);
    const employment = floor10(taxableMonthly * r.employment);

    const g = taxableMonthly * 12;
    const earnedIncome = g - earnedIncomeDeduction(g);
    const base = Math.max(0, earnedIncome - 1.5e6 * dependents - pension * 12 - (health + care + employment) * 12);
    const calculated = progressiveTax(base);
    const decided = Math.max(0, calculated - earnedIncomeTaxCredit(calculated, g) - 130000);
    const incomeTax = floor10(decided / 12);
    const localTax = floor10(incomeTax * 0.1);

    const deductions = pension + health + care + employment + incomeTax + localTax;
    const net = Math.round(monthlyGross - deductions);
    return { annual, monthlyGross: Math.round(monthlyGross), pension, health, care, employment,
      incomeTax, localTax, deductions, net, netAnnual: net * 12,
      ratio: monthlyGross ? net / monthlyGross : 0 };
  }

  /** 시급 → 월급 (주휴수당 포함). weeklyHours: 주 소정근로시간 */
  function hourly(wage, weeklyHours) {
    const h = Math.min(Math.max(weeklyHours, 0), 40);
    const holiday = h >= 15 ? (h / 40) * 8 : 0;
    const weekly = wage * (h + holiday);
    const monthlyHours = Math.round((h + holiday) * (365 / 7 / 12)); // 고용노동부 관행: 주 40시간 → 월 209시간
    const monthly = Math.round(wage * monthlyHours);
    return { wage, weeklyHours: h, holidayHours: holiday, weekly: Math.round(weekly),
      weeklyHolidayPay: Math.round(wage * holiday), monthlyHours,
      monthly, annual: monthly * 12 };
  }

  /** 퇴직금: 입사일/퇴사일(YYYY-MM-DD), 최근 3개월 임금총액, 연간 상여금, 연차수당 */
  function severance(start, end, wage3m, annualBonus, annualLeavePay) {
    const s = new Date(start), e = new Date(end);
    const days = Math.round((e - s) / 864e5);
    const p = new Date(e); p.setMonth(p.getMonth() - 3);
    const periodDays = Math.round((e - p) / 864e5);
    const total3m = wage3m + (annualBonus + annualLeavePay) * 3 / 12;
    const avgDaily = periodDays > 0 ? total3m / periodDays : 0;
    const eligible = days >= 365;
    const pay = eligible ? Math.round(avgDaily * 30 * (days / 365)) : 0;
    return { days, periodDays, avgDaily: Math.round(avgDaily), eligible, pay };
  }

  /** 대출: 원금, 연이율(%), 개월, 방식(equal|principal|bullet) */
  function loan(principal, ratePct, months, method) {
    const i = ratePct / 100 / 12;
    const rows = [];
    let bal = principal, totalInterest = 0;
    const pmt = i === 0 ? principal / months : principal * i / (1 - Math.pow(1 + i, -months));
    for (let m = 1; m <= months; m++) {
      const interest = bal * i;
      let princ;
      if (method === 'principal') princ = principal / months;
      else if (method === 'bullet') princ = m === months ? bal : 0;
      else princ = pmt - interest;
      bal -= princ; totalInterest += interest;
      rows.push({ m, payment: Math.round(princ + interest), principal: Math.round(princ),
        interest: Math.round(interest), balance: Math.max(0, Math.round(bal)) });
    }
    return { rows, totalInterest: Math.round(totalInterest), total: Math.round(principal + totalInterest),
      firstPayment: rows[0] ? rows[0].payment : 0 };
  }

  /** 적금: 월 납입액, 연이율(%), 개월, 복리여부, 세율 */
  function savings(monthly, ratePct, months, compound, taxRate) {
    const r = ratePct / 100;
    let interest = 0;
    for (let k = 1; k <= months; k++) {
      const remain = months - k + 1;
      interest += compound ? monthly * (Math.pow(1 + r / 12, remain) - 1) : monthly * r * remain / 12;
    }
    interest = Math.round(interest);
    const tax = floor10(interest * taxRate);
    const paid = monthly * months;
    return { paid, interest, tax, net: paid + interest - tax };
  }

  const won = (n) => Math.round(n).toLocaleString('ko-KR') + '원';
  function man(n) {
    n = Math.round(n);
    const eok = Math.floor(n / 1e8), m = Math.floor((n % 1e8) / 1e4);
    if (eok && m) return eok + '억 ' + m.toLocaleString('ko-KR') + '만원';
    if (eok) return eok + '억원';
    return m.toLocaleString('ko-KR') + '만원';
  }

  return { salary, hourly, severance, loan, savings, won, man };
});
