/* 자산랜드 app: 화면 */
(function () {
  const A = window.A, { $, $$, esc } = A;
  const UIKEY = 'assetland.ui';
  A.ui = Object.assign({ tab: 'dash', period: 12, profitPeriod: 6, market: '전체', broker: '전체', sortBy: '평가 총액', sortDir: 'desc', year: String(new Date().getFullYear()), spark: 90 },
    (() => { try { return JSON.parse(localStorage.getItem(UIKEY)) || {}; } catch (e) { return {}; } })());
  const saveUi = () => { try { localStorage.setItem(UIKEY, JSON.stringify(A.ui)); } catch (e) {} };

  const TABS = [['dash', '📊 대시보드'], ['stocks', '📈 주식내역'], ['savings', '🌱 예적금'], ['cash', '💰 입출금'], ['ins', '🏠 보험'], ['settings', '⚙️ 설정']];
  let status = '', busy = false;

  /* ---------- 작은 UI 헬퍼 ---------- */
  const optList = (list, cur) => { const l = list.slice(); if (cur && !l.includes(cur)) l.unshift(cur); return l; };
  const selectUi = (key, opts, cur) => `<select data-ui="${key}">${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const cell = (n, id, k, t, val, o = {}) => {
    const base = `data-n="${n}" data-id="${id}" data-k="${k}" data-t="${t}"`;
    if (t === 'select') return `<select ${base}>${optList(o.options, val).map((x) => `<option${x === val ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
    if (t === 'check') return `<input type="checkbox" ${base}${val ? ' checked' : ''}>`;
    if (t === 'date') return `<input type="date" ${base} value="${esc(val)}">`;
    if (t === 'number') return `<input type="text" inputmode="decimal" ${base} value="${val === '' || val == null ? '' : esc(val)}" placeholder="${esc(o.ph || '')}" class="num">`;
    return `<input type="text" ${base} value="${esc(val)}"${o.list ? ` list="${o.list}"` : ''} placeholder="${esc(o.ph || '')}">`;
  };
  const delBtn = (n, id) => `<button class="x" data-act="del" data-n="${n}" data-id="${id}" title="삭제">✕</button>`;
  const card = (title, body, right = '', cls = '') => `<section class="card ${cls}"><header><h3>${title}</h3><div class="right">${right}</div></header>${body}</section>`;
  const money = (n, mk) => A.money(n, mk);
  const sign = (n, mk) => (n > 0 ? '+' : n < 0 ? '-' : '') + A.money(Math.abs(n), mk);

  /* ---------- 대시보드 ---------- */
  function kpi(label, cur, prev, cls = '') {
    const d = cur - prev, p = prev ? d / prev : 0;
    return `<div class="kpi ${cls}"><small>${label}</small><b>${A.krw(cur)}</b><span class="${A.cls(d)}">${A.arrow(d)} ${A.krw(Math.abs(d))} (${(p * 100).toFixed(1)}%)</span></div>`;
  }

  function dash() {
    const t = A.today(), now = A.summaryAt(t), prev = A.summaryAt(A.addMonths(t, -1));
    let h = `<div class="kpis">${kpi('총 자산', now.total, prev.total, 'big')}${kpi('현금', now.cash, prev.cash)}${kpi('예적금', now.sav, prev.sav)}${kpi('주식', now.stk, prev.stk)}${kpi('보험', now.ins, prev.ins)}</div><p class="note">증감은 한 달 전 대비 · 단위 ${selectUi('unit', Object.keys(A.UNITS).map((u) => [u, u]), A.state.settings.unit)}</p>`;

    // 자산 추이
    h += card('· 월별 자산 성장 추이', '<div id="ch-growth" class="chart"></div><div class="chips" id="lg"></div>',
      selectUi('period', [[6, '6개월'], [12, '1년'], [36, '3년'], [0, '전체']], A.ui.period));

    // 현금 / 예적금
    const cash = A.balanceAt(t).per.slice().sort((a, b) => b.balanceK - a.balanceK).slice(0, 10);
    const cashT = cash.length ? `<table class="t"><thead><tr><th>계좌</th><th>은행</th><th>통화</th><th class="r">잔액</th></tr></thead><tbody>${cash.map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(c.bank)}</td><td>${esc(c.currency)}</td><td class="r">${c.currency === 'KRW' ? A.n0(c.balance) + '원' : A.curInfo(c.currency).symbol + A.n2(c.balance)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">입출금 탭에서 계좌를 추가하세요</div>';
    const sav = A.state.savings.filter((p) => p.start && p.start <= t && A.savingCalc(p).maturity > t)
      .map((p) => ({ p, c: A.savingCalc(p) })).sort((a, b) => (a.c.maturity < b.c.maturity ? -1 : 1)).slice(0, 10);
    const savT = sav.length ? `<table class="t"><thead><tr><th>구분</th><th>은행</th><th>만기일</th><th class="r">D-day</th><th class="r">이율</th><th class="r">만기해지금액</th></tr></thead><tbody>${sav.map(({ p, c }) => `<tr><td>${esc(p.type)}</td><td>${esc(p.bank)}</td><td>${c.maturity}</td><td class="r">D-${A.diffDays(c.maturity, t)}</td><td class="r">${A.num(p.rate).toFixed(2)}%</td><td class="r">${A.n0(c.afterK)}원</td></tr>`).join('')}</tbody></table>` : '<div class="empty">진행 중인 예적금이 없어요</div>';
    h += `<div class="grid2">${card('· 현금 보유 현황 (상위 10개)', cashT)}${card('· 예적금 보유 현황 (상위 10개)', savT)}</div>`;

    // 주식
    const markets = ['전체', ...new Set(A.state.stocks.map((s) => s.market).filter(Boolean))];
    const flt = { market: A.ui.market, broker: A.ui.broker };
    const hs = A.holdings(flt);
    const filters = `<div class="filters"><div class="chips">${markets.map((m) => `<button class="chip${A.ui.market === m ? ' on' : ''}" data-act="market" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
      ${selectUi('broker', [['전체', '증권사 전체'], ...optList(A.state.settings.brokers, '').map((b) => [b, b])], A.ui.broker)}</div>`;
    h += `<h2 class="sec">주식 시장</h2>${filters}`;

    const bySector = {};
    hs.forEach((x) => (bySector[x.sector] = (bySector[x.sector] || 0) + x.evalK));
    const secItems = Object.entries(bySector).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
    const totEval = hs.reduce((s, x) => s + x.evalK, 0), totCost = hs.reduce((s, x) => s + x.costK, 0), totProf = totEval - totCost;
    const real = A.realizedByYear();
    const years = [...new Set([...Object.keys(real), String(new Date().getFullYear())])].sort().reverse();
    const sumBox = `<div class="sumbox"><div><small>총 보유 현황 (KRW)</small><b>${A.n0(totEval)}원</b></div>
      <div><small>총 보유 수익</small><b class="${A.cls(totProf)}">${sign(totProf, '국내')} (${totCost ? A.pct(totProf / totCost) : '0%'})</b></div>
      <div><small>매도 실현 손익 ${selectUi('year', years.map((y) => [y, y + '년']), A.ui.year)}</small><b class="${A.cls(real[A.ui.year] || 0)}">${sign(real[A.ui.year] || 0, '국내')}</b></div></div>`;
    h += `<div class="grid2">${card('· 섹터별 주식 포트폴리오', '<div id="ch-donut"></div>')}${card('· 기간별 수익과 손실 : 자산 변화 추적', '<div id="ch-profit" class="chart"></div>' + sumBox,
      selectUi('profitPeriod', [[1, '1개월'], [3, '3개월'], [6, '6개월'], [12, '1년'], [0, '전체']], A.ui.profitPeriod))}</div>`;

    // 종목 리스트
    const keyMap = { '평가 총액': 'evalK', '총 수익': 'profK', '총 수익률': 'profPct', '일간 수익': 'dayK', '일간 수익률': 'dayPct' };
    const k = keyMap[A.ui.sortBy] || 'evalK', dir = A.ui.sortDir === 'asc' ? 1 : -1;
    hs.sort((a, b) => (a[k] - b[k]) * dir);
    const sortSel = `${selectUi('sortBy', Object.keys(keyMap).map((x) => [x, x]), A.ui.sortBy)} ${selectUi('sortDir', [['desc', '내림차순 ▼'], ['asc', '오름차순 ▲']], A.ui.sortDir)} ${selectUi('spark', [[30, '1개월'], [90, '3개월'], [180, '6개월'], [365, '1년']], A.ui.spark)}`;
    const rows = hs.map((x) => {
      const q = A.priceOf(x.code), hist = q && q.history ? q.history.filter((r) => r[0] >= A.addDays(A.today(), -A.ui.spark)) : [];
      const sp = hist.length > 1 ? A.spark(hist.map((r) => r[1]), { color: '#d5ff00' }) + A.spark(hist.map((r) => r[2]), { color: '#8f8f8f', type: 'bar' }) : '<span class="mute">시세 연결 시 표시</span>';
      return `<tr>
        <td><b>${esc(x.name)}</b><small>${A.n0(x.qty)}주 · ${esc(x.code)}${x.hasPrice ? '' : ' · <em class="warn">시세없음</em>'}</small></td>
        <td class="r"><b class="${A.cls(x.profL)}">${A.pct(x.profPct)}</b><small class="${A.cls(x.profL)}">${sign(x.profL, x.market)}</small></td>
        <td class="r"><b>${money(x.cur, x.market)}</b><small>평단가 ${money(x.avg, x.market)}</small></td>
        <td class="r"><b>${money(x.evalL, x.market)}</b><small>원금 ${money(x.costL, x.market)}</small></td>
        <td class="r"><b class="${A.cls(x.dayL)}">${A.pct(x.dayPct, 2)}</b><small class="${A.cls(x.dayL)}">${sign(x.dayL, x.market)}</small></td>
        <td class="spk">${sp}</td></tr>`;
    }).join('');
    h += card('· 보유 종목', hs.length ? `<div class="scroll"><table class="t stock"><thead><tr><th>종목명</th><th class="r">총 수익</th><th class="r">현재가</th><th class="r">총 금액</th><th class="r">일간 수익</th><th>가격 &amp; 거래량</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">주식내역 탭에서 매수 내역을 입력하세요</div>', sortSel);
    return h;
  }

  function dashAfter() {
    const pts = A.assetSeries(+A.ui.period);
    const g = $('#ch-growth');
    if (g) {
      const S = [['현금', 'cash', '#3182F6'], ['예적금', 'sav', '#d5ff00'], ['주식', 'stk', '#9f2cf5'], ['보험', 'ins', '#f44bbd']];
      A.lineChart(g, { xs: pts.map((p) => p.date), stacked: true, series: S.map(([name, k, color]) => ({ name, color, ys: pts.map((p) => p[k]) })) });
      $('#lg').innerHTML = S.map(([n, , c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
    }
    const hs = A.holdings({ market: A.ui.market, broker: A.ui.broker });
    const by = {}; hs.forEach((x) => (by[x.sector] = (by[x.sector] || 0) + x.evalK));
    A.donut($('#ch-donut'), Object.entries(by).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value));
    const ps = A.profitSeries(+A.ui.profitPeriod, { market: A.ui.market, broker: A.ui.broker });
    if (ps.length) A.lineChart($('#ch-profit'), {
      xs: ps.map((p) => p.date), height: 210,
      series: [{ name: '평가금액', color: '#d5ff00', ys: ps.map((p) => p.value), type: 'area' }, { name: '투자원금', color: '#8f8f8f', ys: ps.map((p) => p.cost) }],
      extra: (i) => `<div class="${A.cls(ps[i].profit)}">손익 ${ps[i].profit >= 0 ? '+' : '-'}${A.krw(Math.abs(ps[i].profit))}</div>`,
    }); else $('#ch-profit').innerHTML = '<div class="empty">거래 내역이 없어요</div>';
  }

  /* ---------- 입력 표 ---------- */
  const lastOf = (arr) => arr[0] || {};
  function stocksView() {
    const s = A.state.settings;
    const hint = `<p class="note">매수·매도 내역을 입력하세요. 수량은 항상 <b>양수</b>로 입력하고 <b>매매구분</b>으로 구분합니다. 환율을 비워두면 현재(또는 과거) 환율을 자동 적용해요. 국내 종목은 환율 1.</p>`;
    const rows = A.state.stocks.map((r) => `<tr data-n="stocks" data-id="${r.id}">
      <td>${cell('stocks', r.id, 'date', 'date', r.date)}</td>
      <td>${cell('stocks', r.id, 'broker', 'select', r.broker, { options: s.brokers })}</td>
      <td>${cell('stocks', r.id, 'side', 'select', r.side, { options: ['매수', '매도'] })}</td>
      <td>${cell('stocks', r.id, 'name', 'text', r.name, { list: 'dl-names' })}</td>
      <td>${cell('stocks', r.id, 'code', 'text', r.code, { ph: 'AAPL / 005930' })}</td>
      <td>${cell('stocks', r.id, 'market', 'select', r.market, { options: s.markets.map((m) => m.market) })}</td>
      <td>${cell('stocks', r.id, 'sector', 'text', r.sector, { list: 'dl-sectors' })}</td>
      <td>${cell('stocks', r.id, 'price', 'number', r.price)}</td>
      <td>${cell('stocks', r.id, 'qty', 'number', r.qty)}</td>
      <td>${cell('stocks', r.id, 'fx', 'number', r.fx, { ph: '자동' })}</td>
      <td class="comp r" data-ci="0"></td><td class="comp r" data-ci="1"></td><td class="comp r" data-ci="2"></td><td>${delBtn('stocks', r.id)}</td></tr>`).join('');
    const names = [...new Map(A.state.stocks.filter((x) => x.name).map((x) => [x.name, x])).keys()];
    return `${hint}<div class="bar-actions"><button class="btn" data-act="add" data-n="stocks">＋ 거래 추가</button><button class="btn ghost" data-act="sortStocks">날짜순 정렬</button></div>
      <datalist id="dl-names">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="dl-sectors">${s.sectors.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="scroll"><table class="t edit"><thead><tr><th>구매일</th><th>증권사</th><th>매매</th><th>종목명</th><th>종목코드</th><th>시장</th><th>섹터</th><th>단가(현지통화)</th><th>수량</th><th>환율</th><th class="r">총액(원)</th><th class="r">실평단가</th><th class="r">실현손익(원)</th><th></th></tr></thead><tbody>${rows || ''}</tbody></table></div>${rows ? '' : '<div class="empty">거래를 추가해 보세요</div>'}`;
  }
  function stocksComp() {
    const { rows } = A.processTrades(A.state.stocks);
    const o = {}; rows.forEach((r) => {
      const m = r.market;
      o[r.id] = [A.n0(r.amountKRW), r.avgAtTrade ? A.money(r.avgAtTrade, m) : '–', r.side === '매도' ? `<span class="${A.cls(r.realized)}">${A.n0(r.realized)}</span>` : '–'];
    });
    return o;
  }

  function savingsView() {
    const s = A.state.settings;
    const rows = A.state.savings.map((r) => `<tr data-n="savings" data-id="${r.id}">
      <td>${cell('savings', r.id, 'type', 'select', r.type, { options: ['예금', '적금'] })}</td>
      <td>${cell('savings', r.id, 'bank', 'select', r.bank, { options: s.banks })}</td>
      <td>${cell('savings', r.id, 'start', 'date', r.start)}</td>
      <td>${cell('savings', r.id, 'rate', 'number', r.rate)}</td>
      <td>${cell('savings', r.id, 'months', 'number', r.months)}</td>
      <td>${cell('savings', r.id, 'amount', 'number', r.amount)}</td>
      <td class="c">${cell('savings', r.id, 'taxfree', 'check', r.taxfree)}</td>
      <td>${cell('savings', r.id, 'currency', 'select', r.currency, { options: s.markets.map((m) => m.currency) })}</td>
      <td class="comp" data-ci="0"></td><td class="comp r" data-ci="1"></td><td class="comp r" data-ci="2"></td><td class="comp r" data-ci="3"></td><td>${delBtn('savings', r.id)}</td></tr>`).join('');
    return `<p class="note">예금은 <b>예치금</b>, 적금은 <b>월 납입금</b>을 금액에 입력하세요. 이율은 연 %, 세금 15.4%(비과세 체크 시 제외). 적금 이자는 월복리 아닌 <b>단리(월 납입 기준)</b>로 계산합니다.</p>
      <div class="bar-actions"><button class="btn" data-act="add" data-n="savings">＋ 상품 추가</button></div>
      <div class="scroll"><table class="t edit"><thead><tr><th>구분</th><th>은행</th><th>가입일</th><th>이율(%)</th><th>기간(개월)</th><th>금액</th><th>비과세</th><th>통화</th><th>만기일</th><th class="r">만기(세전)</th><th class="r">만기(세후)</th><th class="r">상태</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${rows ? '' : '<div class="empty">상품을 추가해 보세요</div>'}`;
  }
  function savingsComp() {
    const o = {}, t = A.today();
    A.state.savings.forEach((r) => {
      if (!r.start) { o[r.id] = ['–', '–', '–', '–']; return; }
      const c = A.savingCalc(r), cur = r.currency, fmt = (n) => (cur === 'KRW' ? A.n0(n) : A.curInfo(cur).symbol + A.n2(n));
      const st = c.maturity <= t ? '<span class="mute">만기</span>' : r.start > t ? '<span class="mute">예정</span>' : `D-${A.diffDays(c.maturity, t)}`;
      o[r.id] = [c.maturity, fmt(c.pre), fmt(c.after), st];
    });
    return o;
  }

  function cashView() {
    const s = A.state.settings, accs = A.state.accounts;
    const accRows = accs.map((a) => `<tr data-n="accounts" data-id="${a.id}"><td>${cell('accounts', a.id, 'name', 'text', a.name)}</td><td>${cell('accounts', a.id, 'bank', 'select', a.bank, { options: s.banks })}</td><td>${cell('accounts', a.id, 'currency', 'select', a.currency, { options: s.markets.map((m) => m.currency) })}</td><td>${delBtn('accounts', a.id)}</td></tr>`).join('');
    const bals = A.state.balances.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const balRows = bals.map((b) => `<tr data-n="balances" data-id="${b.id}"><td>${cell('balances', b.id, 'date', 'date', b.date)}</td>${accs.map((a) => `<td>${cell('balances', b.id, 'v:' + a.id, 'number', b.values[a.id] ?? '')}</td>`).join('')}<td class="comp r" data-ci="0"></td><td>${delBtn('balances', b.id)}</td></tr>`).join('');
    return `${card('· 계좌', `<div class="bar-actions"><button class="btn" data-act="add" data-n="accounts">＋ 계좌 추가</button></div><table class="t edit"><thead><tr><th>계좌명</th><th>은행</th><th>통화</th><th></th></tr></thead><tbody>${accRows}</tbody></table>`)}
      ${card('· 잔액 기록 (날짜별 스냅샷)', `<p class="note">월말(또는 원하는 날짜)의 잔액을 기록하세요. 각 날짜 기준 가장 최근 기록이 자산 추이에 반영돼요. 외화 계좌는 현재 환율로 환산합니다.</p><div class="bar-actions"><button class="btn" data-act="add" data-n="balances">＋ 오늘 잔액 기록</button></div>
      <div class="scroll"><table class="t edit"><thead><tr><th>날짜</th>${accs.map((a) => `<th>${esc(a.name)}<small>${esc(a.currency)}</small></th>`).join('')}<th class="r">합계(원)</th><th></th></tr></thead><tbody>${balRows}</tbody></table></div>${balRows ? '' : '<div class="empty">잔액을 기록해 보세요</div>'}`)}`;
  }
  function cashComp() {
    const o = {};
    A.state.balances.forEach((b) => { o[b.id] = [A.n0(A.state.accounts.reduce((s, a) => s + A.num(b.values[a.id]) * A.fxNow(a.currency), 0))]; });
    return o;
  }

  function insView() {
    const rows = A.state.insurance.map((r) => `<tr data-n="insurance" data-id="${r.id}">
      <td>${cell('insurance', r.id, 'company', 'text', r.company)}</td><td>${cell('insurance', r.id, 'desc', 'text', r.desc)}</td>
      <td>${cell('insurance', r.id, 'start', 'date', r.start)}</td><td>${cell('insurance', r.id, 'end', 'date', r.end)}</td>
      <td>${cell('insurance', r.id, 'monthly', 'number', r.monthly)}</td><td class="comp r" data-ci="0"></td><td class="comp r" data-ci="1"></td><td>${delBtn('insurance', r.id)}</td></tr>`).join('');
    return `<p class="note">연금·보험·공제 등 <b>납입한 금액 누계</b>를 자산으로 집계합니다. 종료일이 비어 있으면 현재까지 계속 납입 중으로 봐요.</p>
      <div class="bar-actions"><button class="btn" data-act="add" data-n="insurance">＋ 보험 추가</button></div>
      <div class="scroll"><table class="t edit"><thead><tr><th>보험사</th><th>설명</th><th>가입일</th><th>종료일</th><th>월 납입금액</th><th class="r">납입 개월</th><th class="r">총 납입액</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${rows ? '' : '<div class="empty">보험을 추가해 보세요</div>'}`;
  }
  function insComp() {
    const o = {}, t = A.today();
    A.state.insurance.forEach((r) => { const i = A.insuranceInfo(r, t); o[r.id] = [i.months + '개월', A.n0(i.total) + '원']; });
    return o;
  }

  /* ---------- 설정 ---------- */
  function settingsView() {
    const s = A.state.settings;
    const mk = s.markets.map((m, i) => `<tr data-n="markets" data-id="${i}"><td>${cell('markets', i, 'market', 'text', m.market)}</td><td>${cell('markets', i, 'currency', 'text', m.currency)}</td><td>${cell('markets', i, 'symbol', 'text', m.symbol)}</td><td>${cell('markets', i, 'rate', 'number', m.rate)}</td><td>${cell('markets', i, 'suffix', 'text', m.suffix, { ph: '.KS / .T' })}</td></tr>`).join('');
    const hs = A.holdings();
    const pr = hs.map((h) => {
      const q = A.priceOf(h.code) || {};
      return `<tr data-n="prices" data-id="${esc(h.code)}"><td>${esc(h.name)}<small>${esc(h.code)}</small></td><td>${cell('prices', h.code, 'price', 'number', q.price ?? '', { ph: h.market === '국내' ? '원' : '현지통화' })}</td><td>${cell('prices', h.code, 'prev', 'number', q.prev ?? '')}</td><td>${cell('prices', h.code, 'sym', 'text', q.sym ?? '', { ph: A.yahooSymbol(h.code, h.market) })}</td><td class="mute">${q.manual === false ? '자동 ' + esc((q.at || '').slice(5, 16).replace('T', ' ')) : '수동'}${q.history ? ' · 차트 ' + q.history.length + '일' : ''}</td></tr>`;
    }).join('');
    return `
    ${card('· 외부 데이터 (시세 · 환율)', `<p class="note">환율은 open.er-api.com, 시세는 Yahoo Finance에서 읽어옵니다. 브라우저에서 막히면 아래 표의 <b>현재가를 직접 입력</b>하면 되고, GitHub Actions를 켜 두면 매일 자동으로 <code>data/market.json</code>을 갱신해 줘요.</p>
      <div class="bar-actions"><button class="btn" data-act="refresh">🔄 시세·환율 지금 불러오기</button><button class="btn ghost" data-act="copyTickers">Actions용 tickers.json 복사</button></div><div class="note">${esc(status)}</div>`)}
    ${card('· 보유 종목 현재가 (직접 입력 / 야후 심볼 지정)', hs.length ? `<div class="scroll"><table class="t edit"><thead><tr><th>종목</th><th>현재가</th><th>전일 종가</th><th>야후 심볼(선택)</th><th>상태</th></tr></thead><tbody>${pr}</tbody></table></div>` : '<div class="empty">보유 종목이 없어요</div>')}
    ${card('· 시장 · 통화 · 환율', `<div class="scroll"><table class="t edit"><thead><tr><th>시장</th><th>통화</th><th>기호</th><th>환율(원)</th><th>야후 접미사</th></tr></thead><tbody>${mk}</tbody></table></div><p class="note">환율은 1통화 단위당 원화입니다. 불러오기 시 자동 갱신돼요.</p>`)}
    <div class="grid3">
      ${card('· 증권사', `<textarea data-lines="brokers" rows="6">${esc(s.brokers.join('\n'))}</textarea>`)}
      ${card('· 은행', `<textarea data-lines="banks" rows="6">${esc(s.banks.join('\n'))}</textarea>`)}
      ${card('· 섹터', `<textarea data-lines="sectors" rows="6">${esc(s.sectors.join('\n'))}</textarea>`)}
    </div>
    ${card('· 데이터 관리', `<p class="note">입력한 데이터는 <b>이 브라우저(localStorage)</b>에만 저장돼요. 기기를 바꾸거나 브라우저 데이터를 지우기 전에 꼭 내보내기 하세요.</p>
      <div class="bar-actions"><button class="btn" data-act="export">⬇ 내보내기(JSON)</button><label class="btn ghost">⬆ 가져오기<input type="file" id="imp" accept=".json" hidden></label><button class="btn ghost" data-act="sample">예시 데이터 불러오기</button><button class="btn danger" data-act="clear">전체 비우기</button></div>
      <label class="row">앱 이름 <input type="text" data-set="title" value="${esc(s.title)}"></label>`)}`;
  }

  /* ---------- 렌더 ---------- */
  const comps = { stocks: stocksComp, savings: savingsComp, cash: cashComp, ins: insComp };
  const compKey = { stocks: 'stocks', savings: 'savings', balances: 'cash', insurance: 'ins' };
  const VIEWS = { dash, stocks: stocksView, savings: savingsView, cash: cashView, ins: insView, settings: settingsView };

  function applyComputed() {
    const tab = A.ui.tab, fn = comps[tab]; if (!fn) return;
    const m = fn();
    $$('#main tr[data-id]').forEach((tr) => {
      const vals = m[tr.dataset.id]; if (!vals) return;
      $$('td.comp', tr).forEach((td) => (td.innerHTML = vals[+td.dataset.ci] ?? ''));
    });
  }

  function render() {
    const y = window.scrollY;
    const s = A.state.settings;
    $('#app').innerHTML = `
      <header class="top"><div class="brand"><span class="logo">◐</span><h1>${esc(s.title)}</h1></div>
        <nav>${TABS.map(([k, l]) => `<button class="tab${A.ui.tab === k ? ' on' : ''}" data-act="tab" data-v="${k}">${l}</button>`).join('')}</nav>
        <div class="sync"><button class="btn sm" data-act="refresh"${busy ? ' disabled' : ''}>${busy ? '불러오는 중…' : '🔄 시세 갱신'}</button><small>${esc(status || (A.state.updated ? '시세 ' + A.state.updated.slice(5, 16).replace('T', ' ') : '시세: 수동 입력값'))}</small></div>
      </header>
      <main id="main">${VIEWS[A.ui.tab]()}</main>
      <footer>입력 데이터는 이 기기 브라우저에만 저장돼요 · 예시 값은 자유롭게 수정하세요 · 투자 판단의 책임은 본인에게 있어요</footer>`;
    applyComputed();
    if (A.ui.tab === 'dash') dashAfter();
    window.scrollTo(0, y);
  }
  A.render = render;

  /* ---------- 이벤트 ---------- */
  const listOf = (n) => (n === 'markets' ? A.state.settings.markets : A.state[n]);
  const getObj = (n, id) => {
    if (n === 'prices') return (A.state.prices[id] = A.state.prices[id] || {});
    if (n === 'markets') return A.state.settings.markets[+id];
    return listOf(n).find((x) => x.id === id);
  };

  function autofill(row, k) {
    if (k !== 'name' && k !== 'code') return false;
    const other = A.state.stocks.find((x) => x !== row && x.name && x.code && (k === 'name' ? x.name === row.name : x.code === row.code));
    if (!other) return false;
    if (k === 'name') row.code = other.code; else row.name = other.name;
    row.market = other.market; row.sector = other.sector;
    if (!row.fx) row.fx = other.market === '국내' ? 1 : '';
    return true;
  }

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'imp') {
      const f = el.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { try { const j = JSON.parse(rd.result); if (!j.v) throw 0; if (confirm('현재 데이터를 가져온 파일로 교체할까요?')) { A.reset(j); A.load(); render(); } } catch (err) { alert('올바른 자산랜드 JSON 파일이 아니에요.'); } };
      rd.readAsText(f); return;
    }
    if (el.dataset.ui) {
      const k = el.dataset.ui, v = el.value;
      if (k === 'unit') { A.state.settings.unit = v; A.save(true); } else A.ui[k] = /^\d+$/.test(v) && k !== 'year' ? +v : v;
      saveUi(); render(); return;
    }
    if (el.dataset.lines) { A.state.settings[el.dataset.lines] = el.value.split('\n').map((x) => x.trim()).filter(Boolean); A.save(true); return; }
    if (el.dataset.set) { A.state.settings[el.dataset.set] = el.value; A.save(true); render(); return; }
    if (el.dataset.k) {
      const { n, id, k, t } = el.dataset, o = getObj(n, id); if (!o) return;
      let v = t === 'check' ? el.checked : t === 'number' ? (el.value.trim() === '' ? '' : A.num(el.value)) : el.value;
      if (n === 'prices') { if (k === 'price' || k === 'prev') { o[k] = v === '' ? undefined : v; o.manual = true; if (k === 'price' && !o.prev) o.prev = v; } else o[k] = v || undefined; }
      else if (k.startsWith('v:')) o.values[k.slice(2)] = v;
      else o[k] = v;
      let full = false;
      if (n === 'stocks') { full = autofill(o, k); if (k === 'market' && !o.fx) full = true; }
      if (n === 'markets' || n === 'accounts' || n === 'prices') full = true;
      A.save(true);
      if (full) render(); else applyComputed();
    }
  });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, n = b.dataset.n, st = A.state;
    if (act === 'tab') { A.ui.tab = b.dataset.v; saveUi(); render(); window.scrollTo(0, 0); }
    else if (act === 'market') { A.ui.market = b.dataset.v; saveUi(); render(); }
    else if (act === 'add') {
      const t = A.today();
      if (n === 'stocks') { const l = lastOf(st.stocks); const mk = l.market || '국내'; st.stocks.unshift({ id: A.uid(), date: t, broker: l.broker || st.settings.brokers[0] || '', side: '매수', name: '', code: '', market: mk, sector: '', price: '', qty: '', fx: mk === '국내' ? 1 : '' }); }
      if (n === 'savings') st.savings.unshift({ id: A.uid(), type: '예금', bank: st.settings.banks[0] || '', start: t, rate: 3, months: 12, amount: '', taxfree: false, currency: 'KRW' });
      if (n === 'accounts') st.accounts.push({ id: A.uid(), name: '새 통장', bank: st.settings.banks[0] || '', currency: 'KRW' });
      if (n === 'balances') { const last = st.balances.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0]; st.balances.push({ id: A.uid(), date: t, values: Object.assign({}, last ? last.values : {}) }); }
      if (n === 'insurance') st.insurance.unshift({ id: A.uid(), company: '', desc: '', start: t, end: '', monthly: '' });
      A.save(true); render();
    }
    else if (act === 'del') {
      if (!confirm('이 행을 삭제할까요?')) return;
      const l = listOf(n); const i = l.findIndex((x) => x.id === b.dataset.id); if (i >= 0) l.splice(i, 1);
      if (n === 'accounts') st.balances.forEach((x) => delete x.values[b.dataset.id]);
      A.save(true); render();
    }
    else if (act === 'sortStocks') { st.stocks.sort((a, b) => (a.date < b.date ? 1 : -1)); A.save(true); render(); }
    else if (act === 'refresh') doRefresh();
    else if (act === 'copyTickers') { const j = A.tickersJson(); (navigator.clipboard ? navigator.clipboard.writeText(j) : Promise.reject()).then(() => alert('복사했어요. 저장소의 data/tickers.json 에 붙여넣고 커밋하세요.')).catch(() => prompt('아래 내용을 data/tickers.json 에 붙여넣으세요', j)); }
    else if (act === 'export') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], { type: 'application/json' })); a.download = `assetland-${A.today()}.json`; a.click(); }
    else if (act === 'sample') { if (confirm('예시 데이터로 교체할까요? (현재 입력은 사라져요)')) { A.reset(A.sample()); render(); } }
    else if (act === 'clear') { if (confirm('모든 데이터를 비울까요? 먼저 내보내기를 해 두면 안전해요.')) { const d = A.sample(); d.stocks = []; d.savings = []; d.accounts = []; d.balances = []; d.insurance = []; d.prices = {}; A.reset(d); render(); } }
  });

  async function doRefresh(quiet) {
    if (busy) return; busy = true; status = '불러오는 중…'; render();
    try {
      const r = await A.refreshAll((i, n, name) => { status = `시세 ${i}/${n} ${name}`; const s = $('.sync small'); if (s) s.textContent = status; });
      const parts = [];
      parts.push(r.fx ? '환율 ✓' : '환율 ✗');
      parts.push(r.total ? `시세 ${r.ok}/${r.total}` + (r.fromFile ? ' (+market.json)' : '') : '보유 종목 없음');
      status = parts.join(' · ') + (r.total && r.ok < r.total ? ' — 일부는 설정에서 직접 입력하세요' : '');
    } catch (e) { status = '불러오기 실패 — 설정에서 직접 입력하세요'; }
    busy = false; render();
  }

  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => A.ui.tab === 'dash' && render(), 200); });

  /* ---------- 시작 ---------- */
  A.load(); render();
  (async () => {
    const ok = await A.loadMarketJson();
    if (ok) { status = 'market.json 반영'; render(); }
    const stale = !A.state.updated || Date.now() - new Date(A.state.updated).getTime() > 3 * 3600e3;
    if (A.holdings().length && stale) doRefresh(true);
  })();
})();
