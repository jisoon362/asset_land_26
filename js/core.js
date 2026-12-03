/* 자산랜드 core: 유틸 · 저장소 · 계산 */
(function () {
  const A = (window.A = {});
  A.$ = (s, r = document) => r.querySelector(s);
  A.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  A.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  A.uid = () => Math.random().toString(36).slice(2, 9);
  A.num = (v) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };

  /* ---------- 날짜 (YYYY-MM-DD 문자열) ---------- */
  const p2 = (n) => String(n).padStart(2, '0');
  A.ymd = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  A.today = () => A.ymd(new Date());
  A.parse = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  A.addMonths = (s, n) => { // EDATE
    const d = A.parse(s); const day = d.getDate();
    const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
    const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    t.setDate(Math.min(day, last)); return A.ymd(t);
  };
  A.addDays = (s, n) => { const d = A.parse(s); d.setDate(d.getDate() + n); return A.ymd(d); };
  A.diffDays = (a, b) => Math.round((A.parse(a) - A.parse(b)) / 864e5);
  A.monthEnd = (s) => { const d = A.parse(s); return A.ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
  A.monthsInclusive = (from, to) => { const a = A.parse(from), b = A.parse(to); return Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1); };

  /* ---------- 숫자 포맷 ---------- */
  A.UNITS = { 원: 1, 천원: 1e3, 만원: 1e4, 백만원: 1e6, 억원: 1e8 };
  A.n0 = (n) => Math.round(n).toLocaleString('ko-KR');
  A.n2 = (n) => n.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  A.pct = (n, d = 1) => (n >= 0 ? '+' : '') + (n * 100).toFixed(d) + '%';
  A.krw = (n, unit) => {
    unit = unit || A.state.settings.unit || '원';
    const d = A.UNITS[unit] || 1;
    return d === 1 ? A.n0(n) + '원' : (n / d).toLocaleString('ko-KR', { maximumFractionDigits: d >= 1e6 ? 1 : 0 }) + unit;
  };
  A.cls = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : '');
  A.arrow = (n) => (n > 0 ? '▲' : n < 0 ? '▼' : '–');

  /* ---------- 기본값 / 예시 데이터 ---------- */
  const KEY = 'assetland.v1';
  A.defaultSettings = () => ({
    title: '자산랜드',
    unit: '원',
    brokers: ['증권사A', '증권사B'],
    banks: ['은행A', '은행B', '은행C'],
    markets: [
      { market: '국내', currency: 'KRW', symbol: '₩', rate: 1, suffix: '.KS' },
      { market: '미국', currency: 'USD', symbol: '$', rate: 1380, suffix: '' },
      { market: '일본', currency: 'JPY', symbol: '￥', rate: 9.2, suffix: '.T' },
      { market: '중국', currency: 'CNY', symbol: '元', rate: 190, suffix: '' },
      { market: '홍콩', currency: 'HKD', symbol: 'HK$', rate: 177, suffix: '.HK' },
    ],
    sectors: ['반도체', '기술주', '클라우드', '자동차', '금융', '전력', 'ETF', '기타'],
  });

  A.sample = () => {
    const t = A.today();
    const m = (n) => A.addMonths(t, -n);
    const accA = A.uid(), accB = A.uid();
    const s = A.defaultSettings();
    s.fxUpdated = '';
    return {
      v: 1,
      settings: s,
      /* 예시 값입니다. 자유롭게 지우고 본인 데이터를 입력하세요. */
      stocks: [
        { id: A.uid(), date: m(14), broker: '증권사A', side: '매수', name: '애플', code: 'AAPL', market: '미국', sector: '기술주', price: 190, qty: 10, fx: 1330 },
        { id: A.uid(), date: m(11), broker: '증권사A', side: '매수', name: '엔비디아', code: 'NVDA', market: '미국', sector: '반도체', price: 120, qty: 8, fx: 1360 },
        { id: A.uid(), date: m(10), broker: '증권사B', side: '매수', name: '삼성전자', code: '005930', market: '국내', sector: '반도체', price: 72000, qty: 20, fx: 1 },
        { id: A.uid(), date: m(8), broker: '증권사A', side: '매수', name: '마이크로소프트', code: 'MSFT', market: '미국', sector: '클라우드', price: 420, qty: 5, fx: 1370 },
        { id: A.uid(), date: m(6), broker: '증권사B', side: '매수', name: '한국전력', code: '015760', market: '국내', sector: '전력', price: 21000, qty: 50, fx: 1 },
        { id: A.uid(), date: m(4), broker: '증권사A', side: '매도', name: '엔비디아', code: 'NVDA', market: '미국', sector: '반도체', price: 150, qty: 3, fx: 1400 },
        { id: A.uid(), date: m(2), broker: '증권사A', side: '매수', name: '애플', code: 'AAPL', market: '미국', sector: '기술주', price: 230, qty: 4, fx: 1420 },
      ],
      savings: [
        { id: A.uid(), type: '예금', bank: '은행A', start: m(8), rate: 3.5, months: 12, amount: 5000000, taxfree: false, currency: 'KRW' },
        { id: A.uid(), type: '적금', bank: '은행B', start: m(5), rate: 4.0, months: 12, amount: 300000, taxfree: false, currency: 'KRW' },
        { id: A.uid(), type: '적금', bank: '은행C', start: m(20), rate: 4.8, months: 36, amount: 200000, taxfree: true, currency: 'KRW' },
      ],
      accounts: [
        { id: accA, name: '주거래통장', bank: '은행A', currency: 'KRW' },
        { id: accB, name: '생활비통장', bank: '은행B', currency: 'KRW' },
      ],
      balances: [12, 9, 6, 3, 0].map((k, i) => ({ id: A.uid(), date: m(k), values: { [accA]: 1800000 + i * 350000, [accB]: 600000 + i * 120000 } })),
      insurance: [
        { id: A.uid(), company: '국민연금', desc: '국민연금', start: m(30), end: '', monthly: 99270 },
        { id: A.uid(), company: '노란우산', desc: '노란우산공제', start: m(18), end: '', monthly: 50000 },
      ],
      snaps: [
        { id: A.uid(), date: m(6), items: [
          { id: A.uid(), broker: '증권사A', name: '애플', code: 'AAPL', market: '미국', sector: '기술주', qty: 10, avg: 190, fx: 1330 },
          { id: A.uid(), broker: '증권사A', name: '엔비디아', code: 'NVDA', market: '미국', sector: '반도체', qty: 8, avg: 120, fx: 1360 },
          { id: A.uid(), broker: '증권사B', name: '삼성전자', code: '005930', market: '국내', sector: '반도체', qty: 20, avg: 72000, fx: 1 }] },
        { id: A.uid(), date: t, items: [
          { id: A.uid(), broker: '증권사A', name: '애플', code: 'AAPL', market: '미국', sector: '기술주', qty: 14, avg: 201.43, fx: '' },
          { id: A.uid(), broker: '증권사A', name: '엔비디아', code: 'NVDA', market: '미국', sector: '반도체', qty: 5, avg: 120, fx: '' },
          { id: A.uid(), broker: '증권사B', name: '삼성전자', code: '005930', market: '국내', sector: '반도체', qty: 20, avg: 72000, fx: 1 },
          { id: A.uid(), broker: '증권사A', name: '마이크로소프트', code: 'MSFT', market: '미국', sector: '클라우드', qty: 5, avg: 420, fx: '' },
          { id: A.uid(), broker: '증권사B', name: '한국전력', code: '015760', market: '국내', sector: '전력', qty: 50, avg: 21000, fx: 1 }] },
      ],
      prices: {
        AAPL: { price: 255, prev: 253, manual: true },
        NVDA: { price: 180, prev: 183, manual: true },
        '005930': { price: 98000, prev: 97000, manual: true },
        MSFT: { price: 480, prev: 478, manual: true },
        '015760': { price: 26000, prev: 26200, manual: true },
      },
      fxHist: {},
      updated: '',
    };
  };

  /* ---------- 저장소 ---------- */
  const subs = [];
  A.onChange = (fn) => subs.push(fn);
  A.save = (silent) => {
    if (A.state && !A._noStamp) A.state.savedAt = new Date().toISOString();
    try { localStorage.setItem(KEY, JSON.stringify(A.state)); } catch (e) { console.warn('저장 실패(용량?)', e); }
    if (!silent) subs.forEach((f) => f());
    if (A.onSaved && !A._noStamp) A.onSaved();
  };
  A.saveQuiet = () => { A._noStamp = true; try { A.save(true); } finally { A._noStamp = false; } }; // 시세·환율 갱신: 사용자 입력이 아니므로 동기화 시각을 바꾸지 않음
  A.load = () => {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    A.state = s && s.v ? s : A.sample();
    A.normalize();
    return A.state;
  };
  A.normalize = () => {
    A.state.settings = Object.assign(A.defaultSettings(), A.state.settings);
    A.state.prices = A.state.prices || {};
    A.state.fxHist = A.state.fxHist || {};
    A.state.deposits = A.state.deposits || [];
    A.state.xfers = A.state.xfers || [];
    A.state.plans = A.state.plans || [];
    A.state.spent = A.state.spent || [];
    A.state.settings.budget = Object.assign({ income: '', acct: '월급통장', day: 17 }, A.state.settings.budget);
    const st0 = A.state.settings;
    st0.targets = Object.assign({ 주식: '', 현금: '', 예적금: '', 보험: '' }, st0.targets);
    st0.isa = Object.assign({ type: '일반형', open: '', paidTotal: '', paidYear: '', limitYear: 20000000, limitNow: 40000000, limitTotal: 100000000, taxFree: 2000000 }, st0.isa);
    ['stocks', 'savings', 'accounts', 'balances', 'insurance', 'snaps'].forEach((k) => (A.state[k] = A.state[k] || []));
    return A.state;
  };
  A.reset = (data) => { A.state = data; A.normalize(); A.save(); };

  /* ---------- 시장/환율 ---------- */
  A.market = (name) => A.state.settings.markets.find((m) => m.market === name) || A.state.settings.markets[0];
  A.curInfo = (cur) => A.state.settings.markets.find((m) => m.currency === cur) || { currency: cur, symbol: cur, rate: 1 };
  A.fxNow = (cur) => (!cur || cur === 'KRW' ? 1 : A.num(A.curInfo(cur).rate) || 1);
  // 과거 환율: 외부(Actions)에서 받아온 히스토리가 있으면 사용, 없으면 현재 환율
  A.fxAt = (cur, date) => {
    if (!cur || cur === 'KRW') return 1;
    const h = A.state.fxHist[cur];
    if (h && h.length) {
      let lo = 0, hi = h.length - 1, ans = -1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (h[mid][0] <= date) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
      return h[ans >= 0 ? ans : 0][1];
    }
    return A.fxNow(cur);
  };
  A.symOf = (marketName) => A.market(marketName).symbol;
  A.money = (n, marketName) => {
    const m = A.market(marketName);
    return m.currency === 'KRW' ? A.n0(n) + '원' : (n < 0 ? '-' : '') + m.symbol + A.n2(Math.abs(n));
  };

  /* ---------- 주식 계산 ---------- */
  // 거래를 날짜순 이동평균법으로 처리
  A.processTrades = (trades) => {
    const list = trades.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.side === '매도') - (b.side === '매도')));
    const pos = {}; // code -> {qty, costL, costK}
    const rows = [];
    for (const t of list) {
      if (t.side === '배당') { // 배당·분배금: 금액만 기록, 보유수량에는 영향 없음
        const fx = A.num(t.fx) || A.fxAt(A.market(t.market).currency, t.date), amt = A.num(t.price) * (A.num(t.qty) || 1);
        rows.push({ ...t, fx, amount: amt, amountKRW: amt * fx, avgAtTrade: 0, realized: 0, dividend: true });
        continue;
      }
      const qty = Math.abs(A.num(t.qty)), price = A.num(t.price), fx = A.num(t.fx) || A.fxAt(A.market(t.market).currency, t.date);
      const p = (pos[t.code] = pos[t.code] || { qty: 0, costL: 0, costK: 0, t });
      const r = { ...t, fx, amount: price * qty, amountKRW: price * qty * fx, avgAtTrade: 0, realized: 0 };
      if (t.side === '매도') {
        const avg = p.qty > 0 ? p.costL / p.qty : 0;
        const sellQty = Math.min(qty, p.qty);
        r.avgAtTrade = avg;
        r.realized = (price - avg) * sellQty * fx;
        const ratio = p.qty > 0 ? sellQty / p.qty : 0;
        p.costL -= p.costL * ratio; p.costK -= p.costK * ratio; p.qty -= sellQty;
      } else {
        p.qty += qty; p.costL += price * qty; p.costK += price * qty * fx;
        r.avgAtTrade = p.costL / p.qty;
      }
      p.t = t;
      rows.push(r);
    }
    return { rows, pos };
  };

  A.priceOf = (code) => A.state.prices[code] || null;

  /* ---------- 보유잔고(스냅샷) ---------- */
  A.hasSnaps = () => A.state.snaps.length > 0;
  A.latestSnap = (date) => A.state.snaps.filter((x) => x.date <= date).sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
  const okFlt = (it, flt) => (!flt || !flt.broker || flt.broker === '전체' || it.broker === flt.broker) && (!flt || !flt.market || flt.market === '전체' || it.market === flt.market);

  // 현재 보유 종목: 보유잔고가 있으면 최신 잔고 기준, 없으면 거래내역(이동평균)
  A.holdings = (opt = {}) => {
    const pos = {};
    if (A.hasSnaps()) {
      const sn = A.latestSnap(A.today()) || A.state.snaps.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      for (const it of sn.items) {
        if (!it.code || !(A.num(it.qty) > 0) || !okFlt(it, opt)) continue;
        const cur = A.market(it.market).currency, qty = A.num(it.qty), costL = qty * A.num(it.avg);
        const fx = A.num(it.fx) || (cur === 'KRW' ? 1 : A.fxAt(cur, sn.date));
        const p = (pos[it.code] = pos[it.code] || { qty: 0, costL: 0, costK: 0, t: it });
        p.qty += qty; p.costL += costL; p.costK += costL * fx;
      }
    } else {
      let trades = A.state.stocks.filter((t) => t.code && t.side !== '배당' && A.num(t.qty) > 0 && okFlt(t, opt));
      const r = A.processTrades(trades).pos;
      for (const code in r) if (r[code].qty > 1e-9) pos[code] = r[code];
    }
    const out = [];
    for (const code in pos) {
      const p = pos[code], t = p.t, m = A.market(t.market);
      const q = A.priceOf(code);
      const avg = p.costL / p.qty;
      const cur = q && q.price ? A.num(q.price) : avg;
      const prev = q && q.prev ? A.num(q.prev) : cur;
      const fxNow = A.fxNow(m.currency);
      const evalL = cur * p.qty, evalK = evalL * fxNow;
      const profL = evalL - p.costL, profK = evalK - p.costK;
      out.push({
        code, name: t.name, market: t.market, sector: t.sector || '기타', currency: m.currency,
        qty: p.qty, avg, costL: p.costL, costK: p.costK, avgFx: p.costK / p.costL,
        cur, prev, hasPrice: !!(q && q.price), evalL, evalK, profL, profK,
        profPct: p.costL ? profL / p.costL : 0, profPctK: p.costK ? profK / p.costK : 0,
        dayL: (cur - prev) * p.qty, dayPct: prev ? cur / prev - 1 : 0, dayK: (cur - prev) * p.qty * fxNow,
      });
    }
    return out;
  };

  A.realizedByYear = () => {
    const { rows } = A.processTrades(A.state.stocks.filter((t) => t.code));
    const by = {};
    rows.forEach((r) => { if (r.side === '매도') { const y = r.date.slice(0, 4); by[y] = (by[y] || 0) + r.realized; } });
    return by;
  };

  A.dividendsByYear = () => {
    const { rows } = A.processTrades(A.state.stocks.filter((t) => t.side === '배당'));
    const by = {};
    rows.forEach((r) => { const y = r.date.slice(0, 4); by[y] = (by[y] || 0) + r.amountKRW; });
    return by;
  };

  /* ---------- 예적금 ---------- */
  A.TAX = 0.154;
  A.savingCalc = (p) => {
    const F = A.num(p.amount), E = Math.max(1, A.num(p.months)), r = A.num(p.rate) / 100;
    const isInst = p.type === '적금';
    const principal = isInst ? F * E : F;
    const interest = isInst ? F * (r / 12) * (E * (E + 1)) / 2 : F * r * E / 12;
    const pre = principal + interest;
    const after = p.taxfree ? pre : principal + interest * (1 - A.TAX);
    const fx = A.num(p.fx) || A.fxAt(p.currency, p.start);
    return { principal, interest, pre, after, fx, preK: pre * fx, afterK: after * fx, maturity: A.addMonths(p.start, E), isInst, E, F, r };
  };
  // 특정 날짜의 평가액(원, 세후 기준 경과 이자 반영)
  A.savingValueAt = (p, date) => {
    if (!p.start || date < p.start) return 0;
    const c = A.savingCalc(p);
    if (date >= c.maturity) return 0; // 만기 이후는 입출금통장으로 이동했다고 가정
    const tax = p.taxfree ? 1 : 1 - A.TAX;
    if (c.isInst) {
      const n = Math.min(c.E, A.monthsInclusive(p.start, date));
      const paid = c.F * n, it = c.F * (c.r / 12) * (n * (n + 1)) / 2;
      return (paid + it * tax) * c.fx;
    }
    const days = A.diffDays(date, p.start), total = A.diffDays(c.maturity, p.start);
    return (c.F + c.interest * tax * Math.min(1, days / total)) * c.fx;
  };

  /* ---------- 입출금 ---------- */
  A.balanceAt = (date) => {
    const snaps = A.state.balances.filter((b) => b.date <= date).sort((a, b) => (a.date < b.date ? 1 : -1));
    const acc = {}; // 계좌별 최신값
    for (const s of snaps) for (const id in s.values) if (!(id in acc)) acc[id] = A.num(s.values[id]);
    let sum = 0;
    const per = A.state.accounts.map((a) => { const v = (acc[a.id] || 0) * A.fxNow(a.currency); sum += v; return { ...a, balance: acc[a.id] || 0, balanceK: v }; });
    return { sum, per };
  };

  /* ---------- 보험 ---------- */
  A.insuranceInfo = (i, date) => {
    const to = i.end && i.end < date ? i.end : date;
    const n = i.start && i.start <= to ? A.monthsInclusive(i.start, to) : 0;
    return { months: n, total: n * A.num(i.monthly) };
  };
  A.insuranceAt = (date) => A.state.insurance.reduce((s, i) => s + A.insuranceInfo(i, date).total, 0);

  /* ---------- 가격 히스토리 ---------- */
  A.priceAt = (code, date, fallback) => {
    const q = A.priceOf(code); const h = q && q.history;
    if (q && q.price && date >= A.today()) return A.num(q.price);
    if (h && h.length) {
      if (date < h[0][0]) return fallback; // 히스토리 이전은 거래가 기준
      let lo = 0, hi = h.length - 1, ans = 0;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (h[mid][0] <= date) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
      return h[ans][1];
    }
    return fallback;
  };

  // 날짜 d 시점의 주식 평가 (원)
  A.stocksAt = (date, processed, flt) => {
    if (A.hasSnaps()) {
      const sn = A.latestSnap(date);
      if (!sn) return { value: 0, cost: 0 };
      let value = 0, cost = 0;
      for (const it of sn.items) {
        if (!it.code || !(A.num(it.qty) > 0) || !okFlt(it, flt)) continue;
        const cur = A.market(it.market).currency, qty = A.num(it.qty), avg = A.num(it.avg);
        const fxc = A.num(it.fx) || (cur === 'KRW' ? 1 : A.fxAt(cur, sn.date));
        value += A.priceAt(it.code, date, avg) * qty * A.fxAt(cur, date); cost += avg * qty * fxc;
      }
      return { value, cost };
    }
    const { rows } = processed;
    const pos = {};
    for (const r of rows) {
      if (r.date > date) break;
      if (r.dividend) continue;
      const p = (pos[r.code] = pos[r.code] || { qty: 0, costK: 0, costL: 0, last: r.price, market: r.market });
      const qty = Math.abs(A.num(r.qty));
      if (r.side === '매도') { const ratio = p.qty ? Math.min(1, qty / p.qty) : 0; p.costK -= p.costK * ratio; p.costL -= p.costL * ratio; p.qty -= Math.min(qty, p.qty); }
      else { p.qty += qty; p.costK += r.amountKRW; p.costL += r.amount; }
      p.last = A.num(r.price);
    }
    let value = 0, cost = 0;
    for (const code in pos) {
      const p = pos[code]; if (p.qty <= 1e-9) continue;
      const cur = A.market(p.market).currency;
      const px = A.priceAt(code, date, p.last);
      value += px * p.qty * A.fxAt(cur, date); cost += p.costK;
    }
    return { value, cost };
  };

  A.firstDate = () => {
    const ds = [];
    A.state.stocks.forEach((s) => s.date && ds.push(s.date));
    A.state.snaps.forEach((s) => s.date && ds.push(s.date));
    A.state.savings.forEach((s) => s.start && ds.push(s.start));
    A.state.balances.forEach((s) => s.date && ds.push(s.date));
    A.state.insurance.forEach((s) => s.start && ds.push(s.start));
    return ds.sort()[0] || A.today();
  };

  // 월별 자산 추이
  A.assetSeries = (months) => {
    const end = A.today();
    const first = A.firstDate();
    let startM = months ? A.addMonths(end, -months) : first;
    if (startM < first) startM = first;
    const processed = A.processTrades(A.state.stocks.filter((t) => t.code));
    const pts = [];
    let d = A.ymd(new Date(A.parse(startM).getFullYear(), A.parse(startM).getMonth(), 1));
    while (true) {
      let at = A.monthEnd(d); if (at > end) at = end;
      if (at < startM && pts.length === 0 && A.monthEnd(d) < startM) { d = A.addMonths(d, 1); continue; }
      const cash = A.balanceAt(at).sum;
      const sav = 0; // 예적금·보험 기능은 사용하지 않음
      const stk = A.stocksAt(at, processed).value;
      const ins = 0;
      pts.push({ date: at, cash, sav, stk, ins, total: cash + sav + stk + ins });
      if (at >= end) break;
      d = A.addMonths(d, 1);
      if (pts.length > 400) break;
    }
    return pts;
  };

  // 기간별 손익 (일/주 단위)
  A.profitSeries = (months, flt = {}) => {
    const end = A.today();
    const processed = A.processTrades(A.state.stocks.filter((t) => t.code &&
      (!flt.market || flt.market === '전체' || t.market === flt.market) &&
      (!flt.broker || flt.broker === '전체' || t.broker === flt.broker)));
    if (!processed.rows.length && !A.hasSnaps()) return [];
    const first = A.hasSnaps() ? A.state.snaps.map((x) => x.date).sort()[0] : processed.rows[0].date;
    let from = months ? A.addMonths(end, -months) : first;
    if (from < first) from = first;
    const span = A.diffDays(end, from);
    const step = Math.max(1, Math.ceil(span / 220));
    const pts = [];
    for (let i = 0; ; i += step) {
      let d = A.addDays(from, i); if (d > end) d = end;
      const r = A.stocksAt(d, processed, flt);
      pts.push({ date: d, value: r.value, cost: r.cost, profit: r.value - r.cost });
      if (d >= end) break;
    }
    return pts;
  };

  // 전체 요약 (오늘 / 한 달 전)
  A.summaryAt = (date) => {
    const processed = A.processTrades(A.state.stocks.filter((t) => t.code));
    const cash = A.balanceAt(date).sum;
    const sav = 0;
    const stk = A.stocksAt(date, processed).value;
    const ins = 0;
    return { cash, sav, stk, ins, total: cash + sav + stk + ins };
  };
})();
