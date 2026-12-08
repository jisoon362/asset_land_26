/* 자산랜드 app: 화면 */
(function () {
  const A = window.A, { $, $$, esc } = A;
  const UIKEY = 'assetland.ui';
  A.ui = Object.assign({ tab: 'dash', period: 12, profitPeriod: 6, market: '전체', broker: '전체', sortBy: '평가 총액', sortDir: 'desc', year: String(new Date().getFullYear()), spark: 90, sview: 'trade' },
    (() => { try { return JSON.parse(localStorage.getItem(UIKEY)) || {}; } catch (e) { return {}; } })());
  const saveUi = () => { try { localStorage.setItem(UIKEY, JSON.stringify(A.ui)); } catch (e) {} };

  const TABS = [['dash', '대시보드'], ['book', '가계부'], ['snaps', '주식'], ['cash', '입출금'], ['settings', '설정']];
  if (!TABS.some(([k]) => k === A.ui.tab)) A.ui.tab = 'dash';
  if (!TABS.some(([k]) => k === A.ui.tab)) A.ui.tab = 'dash';
  let status = '', busy = false;

  /* ---------- 작은 UI 헬퍼 ---------- */
  const optList = (list, cur) => { const l = list.slice(); if (cur && !l.includes(cur)) l.unshift(cur); return l; };
  const selectUi = (key, opts, cur) => `<select data-ui="${key}">${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const MONEYK = ['amt', 'amount', 'income', 'paidTotal', 'paidYear', 'limitYear', 'limitTotal', 'limitNow', 'taxFree', 'avg', 'price', 'prev', 'monthly', 'save', 'fixed', 'principal'];
  const cell = (n, id, k, t, val, o = {}) => {
    const base = `data-n="${n}" data-id="${id}" data-k="${k}" data-t="${t}"`;
    if (t === 'select') return `<select ${base}>${optList(o.options, val).map((x) => `<option${x === val ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
    if (t === 'check') return `<input type="checkbox" ${base}${val ? ' checked' : ''}>`;
    if (t === 'date') return `<input type="date" ${base} value="${esc(val)}">`;
    if (t === 'number') {
      const money = o.money ?? (MONEYK.includes(k) || String(k).startsWith('v:') || n === 'realizedManual');
      const shown = val === '' || val == null ? '' : money && Number.isFinite(Number(val)) ? Number(val).toLocaleString('ko-KR', { maximumFractionDigits: 6 }) : val;
      return `<input type="text" inputmode="decimal" ${base}${money ? ' data-money="1"' : ''} value="${esc(shown)}" placeholder="${esc(o.ph || '')}" class="num">`;
    }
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
    const kp = (l, c, p) => `<div class="kpis one">${kpi(l, c, p, 'big')}</div>`;
    const kC = kp('현금·적립', now.cash, prev.cash), kS = kp('주식', now.stk, prev.stk), kT = kp('총 자산', now.total, prev.total);
    const unitNote = `<p class="note">증감은 한 달 전 대비 · 단위 ${selectUi('unit', Object.keys(A.UNITS).map((u) => [u, u]), A.state.settings.unit)}</p>`;
    let h = '';

    // 자산 추이
    const gCard = card('· 월별 자산 성장 추이', '<div id="ch-growth" class="chart"></div><div class="chips" id="lg"></div>',
      selectUi('period', [[6, '6개월'], [12, '1년'], [36, '3년'], [0, '전체']], A.ui.period));

    // 현금 / 예적금
    const cash = A.balanceAt(t).per.slice().sort((a, b) => b.balanceK - a.balanceK).slice(0, 10);
    const cashT = cash.length ? `<table class="t"><thead><tr><th>계좌</th><th class="r">금리</th><th class="r">잔액</th></tr></thead><tbody>${cash.map((c) => `<tr><td>${esc(c.name)}${c.memo ? `<small>${esc(c.memo)}</small>` : ''}</td><td class="r">${A.num(c.rate) ? A.num(c.rate).toFixed(1) + '%' : '<span class="mute">–</span>'}</td><td class="r">${c.currency === 'KRW' ? A.n0(c.balance) + '원' : A.curInfo(c.currency).symbol + A.n2(c.balance)}</td></tr>`).join('')}</tbody></table>${(() => { const all = A.balanceAt(t).per; const yr = all.reduce((x, c) => x + c.balanceK * A.num(c.rate) / 100, 0); const nr = all.filter((c) => c.balanceK > 0 && !A.num(c.rate)).length; return yr ? `<p class="note">세전 예상 이자 연 <b>${A.n0(yr)}원</b> (월 약 ${A.n0(yr / 12)}원) · 평균 ${((yr / (all.reduce((x, c) => x + c.balanceK, 0) || 1)) * 100).toFixed(2)}%${nr ? ` · 금리 미입력 ${nr}곳 제외` : ''}</p>` : ''; })()}` : '<div class="empty">입출금 탭에서 계좌를 추가하세요</div>';
    const sav = A.state.savings.filter((p) => p.start && p.start <= t && A.savingCalc(p).maturity > t)
      .map((p) => ({ p, c: A.savingCalc(p) })).sort((a, b) => (a.c.maturity < b.c.maturity ? -1 : 1)).slice(0, 10);
    const savT = sav.length ? `<table class="t"><thead><tr><th>구분</th><th>은행</th><th>만기일</th><th class="r">D-day</th><th class="r">이율</th><th class="r">만기해지금액</th></tr></thead><tbody>${sav.map(({ p, c }) => `<tr><td>${esc(p.type)}</td><td>${esc(p.bank)}</td><td>${c.maturity}</td><td class="r">D-${A.diffDays(c.maturity, t)}</td><td class="r">${A.num(p.rate).toFixed(2)}%</td><td class="r">${A.n0(c.afterK)}원</td></tr>`).join('')}</tbody></table>` : '<div class="empty">진행 중인 예적금이 없어요</div>';
    const cashCard = card('· 현금 보유 현황 (상위 10개)', cashT);

    // 주식
    const markets = ['전체', ...new Set(A.state.stocks.map((s) => s.market).filter(Boolean))];
    const flt = { market: A.ui.market, broker: A.ui.broker };
    const hs = A.holdings(flt);
    const nBrk = new Set(A.state.snaps.flatMap((x) => x.items.map((i) => i.broker)).concat(A.state.stocks.map((x) => x.broker)).filter(Boolean)).size;
    const filters = (markets.length <= 2 && nBrk <= 1) ? '' : `<div class="filters"><div class="chips">${markets.map((m) => `<button class="chip${A.ui.market === m ? ' on' : ''}" data-act="market" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
      ${selectUi('broker', [['전체', '증권사 전체'], ...optList(A.state.settings.brokers, '').map((b) => [b, b])], A.ui.broker)}</div>`;
    const stockHead = `<h2 class="sec">주식 시장</h2>${filters}`;

    const bySector = {};
    hs.forEach((x) => (bySector[x.sector] = (bySector[x.sector] || 0) + x.evalK));
    const secItems = Object.entries(bySector).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
    const totEval = hs.reduce((s, x) => s + x.evalK, 0), totCost = hs.reduce((s, x) => s + x.costK, 0), totProf = totEval - totCost;
    const real = A.realizedByYear();
    const divs = A.dividendsByYear();
    const RM = A.state.settings.realizedManual || {};
    Object.keys(RM).forEach((y) => { if (RM[y] !== '' && RM[y] != null) real[y] = A.num(RM[y]); });
    const years = [...new Set([...Object.keys(real), String(new Date().getFullYear())])].sort().reverse();
    const sumBox = `<div class="sumbox"><div><small>총 보유 현황 (KRW)</small><b>${A.n0(totEval)}원</b></div>
      <div><small>총 보유 수익</small><b class="${A.cls(totProf)}">${sign(totProf, '국내')} (${totCost ? A.pct(totProf / totCost) : '0%'})</b></div>
</div><p class="note">총 보유 수익 = 지금 평가금액 − 산 금액 (아직 안 판 이익이에요)</p>`;
    const donutCard = card('· 종목별 주식 포트폴리오', '<div id="ch-donut"></div>' + sumBox);

    // 종목 리스트
    const keyMap = { '평가 총액': 'evalK', '총 수익': 'profK', '총 수익률': 'profPct', '일간 수익': 'dayK', '일간 수익률': 'dayPct' };
    const k = keyMap[A.ui.sortBy] || 'evalK', dir = A.ui.sortDir === 'asc' ? 1 : -1;
    hs.sort((a, b) => (a[k] - b[k]) * dir);
    const sortSel = `${selectUi('sortBy', Object.keys(keyMap).map((x) => [x, x]), A.ui.sortBy)} ${selectUi('sortDir', [['desc', '내림차순 ▼'], ['asc', '오름차순 ▲']], A.ui.sortDir)}`;
    const rows = hs.map((x) => {
      const q = A.priceOf(x.code), hist = q && q.history ? q.history.filter((r) => r[0] >= A.addDays(A.today(), -A.ui.spark)) : [];
      const sp = hist.length > 1 ? A.spark(hist.map((r) => r[1]), { color: '#2a7f5f' }) + A.spark(hist.map((r) => r[2]), { color: '#b5b09f', type: 'bar' }) : '<span class="mute">시세 연결 시 표시</span>';
      return `<tr>
        <td><b>${esc(x.name)}</b><small>${A.n0(x.qty)}주 · ${esc(x.code)}${x.hasPrice ? '' : ' · <em class="warn">시세없음</em>'}</small></td>
        <td class="r"><b class="${A.cls(x.profL)}">${A.pct(x.profPct)}</b><small class="${A.cls(x.profL)}">${sign(x.profL, x.market)}</small></td>
        <td class="r"><b>${money(x.cur, x.market)}</b><small>평단가 ${money(x.avg, x.market)}</small></td>
        <td class="r"><b>${money(x.evalL, x.market)}</b><small>원금 ${money(x.costL, x.market)}</small></td>
        <td class="r"><b class="${A.cls(x.dayL)}">${A.pct(x.dayPct, 2)}</b><small class="${A.cls(x.dayL)}">${sign(x.dayL, x.market)}</small></td></tr>`;
    }).join('');
    const holdCard = card('· 보유 종목', hs.length ? `<div class="scroll"><table class="t stock"><thead><tr><th>종목명</th><th class="r">총 수익</th><th class="r">현재가</th><th class="r">총 금액</th><th class="r">일간 수익</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">보유잔고 탭에서 보유 종목을 입력하세요</div>', sortSel);
    return cashCard + kC + stockHead + donutCard + holdCard + kS + kT + gCard + unitNote;
  }

  function dashAfter() {
    const pts = A.assetSeries(+A.ui.period);
    const g = $('#ch-growth');
    if (g) {
      const S = [['현금·적립', 'cash', '#7aa6c2'], ['주식', 'stk', '#e0a43b']];
      A.lineChart(g, { xs: pts.map((p) => p.date), stacked: true, series: S.map(([name, k, color]) => ({ name, color, ys: pts.map((p) => p[k]) })) });
      $('#lg').innerHTML = S.map(([n, , c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
    }
    const hs = A.holdings({ market: A.ui.market, broker: A.ui.broker });
    const by = {}; hs.forEach((x) => (by[x.name] = (by[x.name] || 0) + x.evalK));
    A.donut($('#ch-donut'), Object.entries(by).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value));
  }

  /* ---------- 입력 표 ---------- */
  const lastOf = (arr) => arr[0] || {};
  /* ---------- 보유잔고 (월 1회 스냅샷) ---------- */
  const snapsSorted = () => A.state.snaps.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  const curSnap = () => { const ss = snapsSorted(); return ss.find((x) => x.id === A.ui.snapId) || ss[0] || null; };
  function snapsView() {
    const st = A.state, s = st.settings, sn = curSnap();
    const hint = `<p class="note">증권사 앱의 <b>잔고 화면</b>을 보고 종목별 <b>보유수량·매입단가</b>만 입력하세요. 거래마다 입력할 필요 없이 <b>월 1회(또는 매매한 날)</b> 새 기록을 추가하면 자산 추이가 만들어져요. 현재가·환율은 자동으로 읽어옵니다. 잔고 기록이 있으면 대시보드의 보유 종목은 <b>가장 최근 기록</b> 기준이에요.</p>`;
    if (!sn) return `${hint}<div class="bar-actions"><button class="btn" data-act="add" data-n="snaps">＋ 첫 잔고 기록 만들기</button></div>`;
    const top = `<div class="filters"><div class="bar-actions" style="margin:0">${selectUi('snapId', snapsSorted().map((x) => [x.id, `${x.date} (${x.items.length}종목)`]), sn.id)}
      <label>기록일 ${cell('snaps', sn.id, 'date', 'date', sn.date)}</label></div>
      <div class="bar-actions" style="margin:0"><button class="btn" data-act="add" data-n="snaps">＋ 새 잔고 기록(오늘)</button><button class="btn ghost" data-act="del" data-n="snaps" data-id="${sn.id}">이 기록 삭제</button></div></div>`;
    const D = !!A.ui.stockDetail;
    const rows = sn.items.map((r) => {
      const q = A.priceOf(r.code) || {};
      return `<tr data-n="snapitems" data-id="${r.id}">
      ${D ? `<td>${cell('snapitems', r.id, 'broker', 'text', r.broker, { list: 'dl-brokers', ph: '증권사' })}</td>` : ''}
      <td>${cell('snapitems', r.id, 'name', 'text', r.name, { list: 'dl-names' })}</td>
      ${D ? `<td>${cell('snapitems', r.id, 'code', 'text', r.code, { ph: 'AAPL / 005930' })}</td>
      <td>${cell('snapitems', r.id, 'market', 'select', r.market, { options: s.markets.map((m) => m.market) })}</td>
      <td>${cell('snapitems', r.id, 'sector', 'text', r.sector, { list: 'dl-sectors' })}</td>` : ''}
      <td>${cell('snapitems', r.id, 'qty', 'number', r.qty)}</td>
      <td>${cell('snapitems', r.id, 'avg', 'number', r.avg)}</td>
      ${D ? `<td>${cell('snapitems', r.id, 'fx', 'number', r.fx, { ph: '자동' })}</td>
      <td>${r.code ? cell('prices', r.code, 'price', 'number', q.price ?? '', { ph: '자동' }) : '<span class="mute">–</span>'}</td>
      <td class="comp r" data-ci="0"></td>` : ''}<td class="comp r" data-ci="1"></td><td class="comp r" data-ci="2"></td><td>${delBtn('snapitems', r.id)}</td></tr>`;
    }).join('');
    const names = [...new Set([...st.stocks, ...st.snaps.flatMap((x) => x.items)].filter((x) => x.name).map((x) => x.name))];
    return `${hint}${top}<datalist id="dl-brokers">${[...new Set([...s.brokers, ...st.snaps.flatMap((x) => x.items.map((i) => i.broker))].filter(Boolean))].map((n) => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="dl-names">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="dl-sectors">${s.sectors.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="bar-actions"><button class="btn" data-act="add" data-n="snapitems">＋ 종목 추가</button><button class="btn ghost" data-act="togStockD">${D ? '간단히 보기' : '세부 항목 보기'}</button></div>
      ${D ? '' : '<p class="note">종목명·수량·매입단가만 적으면 돼요. 증권사·코드·시장·섹터는 「세부 항목 보기」에서 새 종목을 처음 넣을 때만 채우세요.</p>'}
      <div class="scroll"><table class="t edit"><thead><tr>${D ? '<th>증권사</th>' : ''}<th>종목명</th>${D ? '<th>코드</th><th>시장</th><th>섹터</th>' : ''}<th>보유수량</th><th>매입단가</th>${D ? '<th>평균환율</th><th>현재가</th><th class="r">매입금액(원)</th>' : ''}<th class="r">평가금액(원)</th><th class="r">수익률</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${rows ? '' : '<div class="empty">종목을 추가해 보세요</div>'}`;
  }
  function snapsComp() {
    const sn = curSnap(), o = {}; if (!sn) return o;
    sn.items.forEach((r) => {
      const m = A.market(r.market), qty = A.num(r.qty), avg = A.num(r.avg), q = A.priceOf(r.code);
      const cur = q && q.price ? A.num(q.price) : avg;
      const fxc = A.num(r.fx) || (m.currency === 'KRW' ? 1 : A.fxAt(m.currency, sn.date));
      const costK = qty * avg * fxc, evalK = qty * cur * A.fxNow(m.currency), pr = costK ? evalK / costK - 1 : 0;
      o[r.id] = [A.n0(costK), A.n0(evalK), `<span class="${A.cls(pr)}">${A.pct(pr)}</span>`];
    });
    return o;
  }

  function stocksView() {
    if (A.ui.sview === 'div') A.ui.sview = 'trade';
    const s = A.state.settings, sv = A.ui.sview;
    const all = A.state.stocks;
    const isDiv = (r) => r.side === '배당';
    const need = (r) => !isDiv(r) && !(A.num(r.qty) > 0);
    const shown = all.filter((r) => (sv === 'all' ? true : sv === 'div' ? isDiv(r) : !isDiv(r)));
    const nNeed = all.filter(need).length;
    const nDiv = all.filter(isDiv).length;
    const divs = A.dividendsByYear();
    const hint = `<p class="note">${A.hasSnaps() ? '<b>보유 종목은 「주식」 탭 기준</b>이에요. 여기서는 <b>배당·분배금과 매도 실현손익</b> 기록용으로 쓰세요. ' : ''}매수·매도·배당 내역을 입력하세요. 수량은 항상 <b>양수</b>로 입력하고 <b>매매구분</b>으로 구분합니다. <b>거래금액</b>만 알면 수량을 넣을 때 단가가 자동 계산돼요. 환율은 비워두면 자동 적용(국내는 1).</p>`;
    const chips = `<div class="chips">${[['trade', `매수·매도 ${all.length - nDiv}`], ['all', '전체']].map(([k, l]) => `<button class="chip${sv === k ? ' on' : ''}" data-act="sview" data-v="${k}">${l}</button>`).join('')}</div>`;
    const banner = nNeed ? `<div class="banner">⚠️ 수량이 비어 있는 거래 <b>${nNeed}건</b> — 수량을 넣어야 보유 종목·손익에 반영돼요. (노란 줄 표시)</div>` : '';
    const divBox = sv === 'div' && nDiv ? `<div class="sumbox" style="margin:0 0 12px">${Object.keys(divs).sort().reverse().map((y) => `<div><small>${y}년 배당·분배금</small><b class="up">${A.n0(divs[y])}원</b></div>`).join('')}</div>` : '';
    const rows = shown.map((r) => {
      const amt = isDiv(r) ? r.price : (A.num(r.price) > 0 && A.num(r.qty) > 0 ? +(A.num(r.price) * A.num(r.qty)).toFixed(2) : (r.amtHint || ''));
      return `<tr data-n="stocks" data-id="${r.id}"${need(r) ? ' class="need"' : ''}>
      <td>${cell('stocks', r.id, 'date', 'date', r.date)}</td>
      <td>${cell('stocks', r.id, 'broker', 'select', r.broker, { options: s.brokers })}</td>
      <td>${cell('stocks', r.id, 'side', 'select', r.side, { options: ['매수', '매도', '배당'] })}</td>
      <td>${cell('stocks', r.id, 'name', 'text', r.name, { list: 'dl-names' })}</td>
      <td>${cell('stocks', r.id, 'code', 'text', r.code, { ph: 'AAPL / 005930' })}</td>
      <td>${cell('stocks', r.id, 'market', 'select', r.market, { options: s.markets.map((m) => m.market) })}</td>
      <td>${cell('stocks', r.id, 'sector', 'text', r.sector, { list: 'dl-sectors' })}</td>
      <td>${isDiv(r) ? '<span class="mute">–</span>' : cell('stocks', r.id, 'price', 'number', r.price, { ph: '자동' })}</td>
      <td>${isDiv(r) ? '<span class="mute">–</span>' : cell('stocks', r.id, 'qty', 'number', r.qty, { ph: '필요' })}</td>
      <td>${cell('stocks', r.id, 'amt', 'number', amt, { ph: isDiv(r) ? '배당금' : '거래금액' })}</td>
      <td>${cell('stocks', r.id, 'fx', 'number', r.fx, { ph: '자동' })}</td>
      <td class="comp r" data-ci="0"></td><td class="comp r" data-ci="1"></td><td class="comp r" data-ci="2"></td><td>${delBtn('stocks', r.id)}</td></tr>`;
    }).join('');
    const names = [...new Map(all.filter((x) => x.name).map((x) => [x.name, x])).keys()];
    return `${hint}<div class="filters">${chips}<div class="bar-actions" style="margin:0"><button class="btn" data-act="add" data-n="stocks">＋ 거래 추가</button><button class="btn ghost" data-act="sortStocks">날짜순 정렬</button></div></div>${banner}${divBox}
      <datalist id="dl-names">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="dl-sectors">${s.sectors.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="scroll"><table class="t edit"><thead><tr><th>날짜</th><th>증권사</th><th>구분</th><th>종목명</th><th>종목코드</th><th>시장</th><th>섹터</th><th>단가(현지통화)</th><th>수량</th><th>거래금액</th><th>환율</th><th class="r">총액(원)</th><th class="r">실평단가</th><th class="r">실현손익(원)</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${rows ? '' : '<div class="empty">표시할 내역이 없어요</div>'}`;
  }
  function stocksComp() {
    const { rows } = A.processTrades(A.state.stocks);
    const o = {}; rows.forEach((r) => {
      const m = r.market;
      o[r.id] = r.dividend ? [A.n0(r.amountKRW), '–', '<span class="mute">배당</span>']
        : [(A.num(r.price) > 0 && A.num(r.qty) > 0) || !A.num(r.amtHint) ? A.n0(r.amountKRW) : `<span class="mute" title="수량 입력 전 — 거래금액 기준">${A.n0(A.num(r.amtHint) * r.fx)}</span>`, r.avgAtTrade ? A.money(r.avgAtTrade, m) : '–', r.side === '매도' ? `<span class="${A.cls(r.realized)}">${A.n0(r.realized)}</span>` : '–'];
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
    const accRows = accs.map((a) => `<tr data-n="accounts" data-id="${a.id}"><td>${cell('accounts', a.id, 'name', 'text', a.name)}</td>${A.ui.showBank ? `<td>${cell('accounts', a.id, 'bank', 'select', a.bank, { options: s.banks })}</td>` : ''}<td>${cell('accounts', a.id, 'rate', 'number', a.rate ?? '', { ph: '연 %' })}</td>${A.ui.showProd ? `<td>${cell('accounts', a.id, 'principal', 'number', a.principal ?? '')}</td><td>${cell('accounts', a.id, 'open', 'date', a.open ?? '')}</td><td>${cell('accounts', a.id, 'end', 'date', a.end ?? '')}</td>` : ''}<td>${cell('accounts', a.id, 'memo', 'text', a.memo ?? '', { ph: '우대조건·메모' })}</td><td>${delBtn('accounts', a.id)}</td></tr>`).join('');
    const bals = A.state.balances.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const balRows = bals.map((b) => `<tr data-n="balances" data-id="${b.id}"><td>${cell('balances', b.id, 'date', 'date', b.date)}</td>${accs.map((a) => `<td>${cell('balances', b.id, 'v:' + a.id, 'number', b.values[a.id] ?? '')}</td>`).join('')}<td class="comp r" data-ci="0"></td><td>${delBtn('balances', b.id)}</td></tr>`).join('');
    const todayS = A.today(), balNow = A.balanceAt(todayS).per;
    const dd = (d) => Math.round((new Date(d + 'T00:00:00') - new Date(todayS + 'T00:00:00')) / 864e5);
    const prodRows = accs.filter((a) => A.num(a.principal) > 0).map((a) => {
      const pr = A.num(a.principal), ev = (balNow.find((x) => x.id === a.id) || {}).balance || 0, pf = ev - pr;
      const dl = a.end ? (dd(a.end) >= 0 ? `D-${dd(a.end)}` : '만기 지남') : '';
      return `<tr><td>${esc(a.name)}</td><td class="r">${A.n0(pr)}</td><td class="r">${A.n0(ev)}</td><td class="r"><span class="${A.cls(pf)}">${pf > 0 ? '+' : ''}${A.n0(pf)} (${A.pct(pr ? pf / pr : 0)})</span></td><td class="r">${a.open ? esc(a.open) : ''}${a.end ? ' ~ ' + esc(a.end) : ''}${dl ? ' <b>' + dl + '</b>' : ''}</td></tr>`;
    }).join('');
    const prodCard = prodRows ? card('· 투자·적금 현황', `<div class="scroll"><table class="t"><thead><tr><th>상품</th><th class="r">넣은 원금</th><th class="r">지금 평가</th><th class="r">손익</th><th class="r">기간</th></tr></thead><tbody>${prodRows}</tbody></table></div><p class="note">평가금액은 아래 잔액 기록의 가장 최근 숫자예요. 손익은 자동 계산돼요.</p>`) : '';
    return `${prodCard}${card('· 계좌', `<div class="bar-actions"><button class="btn" data-act="add" data-n="accounts">＋ 계좌 추가</button><button class="btn ghost" data-act="togBank">🏦 은행 ${A.ui.showBank ? '숨기기' : '보기'}</button><button class="btn ghost" data-act="togProd">📌 원금·만기 ${A.ui.showProd ? '숨기기' : '입력'}</button></div><table class="t edit"><thead><tr><th>계좌명</th>${A.ui.showBank ? '<th>은행</th>' : ''}<th>금리(연%)</th>${A.ui.showProd ? '<th>넣은 원금(원)</th><th>가입일</th><th>만기일</th>' : ''}<th>메모</th><th></th></tr></thead><tbody>${accRows}</tbody></table>`)}
      ${card('· 잔액 기록 (날짜별 스냅샷)', `<p class="note">월말(또는 원하는 날짜)의 잔액을 기록하세요. 각 날짜 기준 가장 최근 기록이 자산 추이에 반영돼요. 외화 계좌는 현재 환율로 환산합니다.</p><div class="bar-actions"><button class="btn" data-act="add" data-n="balances">＋ 오늘 잔액 기록</button></div>
      <div class="scroll"><table class="t edit"><thead><tr><th>날짜</th>${accs.map((a) => `<th>${esc(a.name)}</th>`).join('')}<th class="r">합계(원)</th><th></th></tr></thead><tbody>${balRows}</tbody></table></div>${balRows ? '' : '<div class="empty">잔액을 기록해 보세요</div>'}`)}`;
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
    <details class="fold card" data-fold="가끔 보는 것"${(A.ui.fold || {})['가끔 보는 것'] ? ' open' : ''}><summary>🎯 목표 비중 · 내가 넣은 돈 · ISA (가끔만 보세요)</summary>${checkView()}</details>
    ${card('· 외부 데이터 (시세 · 환율)', `<p class="note">환율은 open.er-api.com, 시세는 Yahoo Finance에서 읽어옵니다. 브라우저에서 막히면 아래 표의 <b>현재가를 직접 입력</b>하면 되고, GitHub Actions를 켜 두면 매일 자동으로 <code>data/market.json</code>을 갱신해 줘요.</p>
      <div class="bar-actions"><button class="btn" data-act="refresh">🔄 시세·환율 지금 불러오기</button><button class="btn ghost" data-act="copyTickers">Actions용 tickers.json 복사</button></div><div class="note">${esc(status)}</div>`)}
    ${card('· 보유 종목 현재가 (직접 입력 / 야후 심볼 지정)', hs.length ? `<div class="scroll"><table class="t edit"><thead><tr><th>종목</th><th>현재가</th><th>전일 종가</th><th>야후 심볼(선택)</th><th>상태</th></tr></thead><tbody>${pr}</tbody></table></div>` : '<div class="empty">보유 종목이 없어요</div>')}
    ${card('· 시장 · 통화 · 환율', `<div class="scroll"><table class="t edit"><thead><tr><th>시장</th><th>통화</th><th>기호</th><th>환율(원)</th><th>야후 접미사</th></tr></thead><tbody>${mk}</tbody></table></div><p class="note">환율은 1통화 단위당 원화입니다. 불러오기 시 자동 갱신돼요.</p>`)}
    <div class="grid3">
      ${card('· 증권사', `<textarea data-lines="brokers" rows="6">${esc(s.brokers.join('\n'))}</textarea>`)}
      ${card('· 은행', `<textarea data-lines="banks" rows="6">${esc(s.banks.join('\n'))}</textarea>`)}
      ${card('· 섹터', `<textarea data-lines="sectors" rows="6">${esc(s.sectors.join('\n'))}</textarea>`)}
    </div>
    ${card('· 어디서든 이어쓰기 (자동 동기화)', `<p class="note">휴대폰·PC 어디서 입력해도 같은 데이터가 보이도록, <b>내 GitHub 계정의 비공개 Gist</b>에 자동 저장해요. 다른 사람에게는 보이지 않아요.</p>
      ${A.sync.cfg().token ? `<p class="note syncst">${esc(A.sync.status || '☁ 연결됨')}</p><div class="bar-actions"><button class="btn" data-act="syncnow">지금 동기화</button><button class="btn ghost" data-act="syncoff">이 기기 연결 해제</button></div>` : `<ol class="note" style="line-height:1.9;padding-left:18px"><li>github.com → 우측 상단 프로필 → Settings → Developer settings → Personal access tokens → <b>Tokens (classic)</b> → Generate new token (classic)</li><li>이름은 아무거나, 만료는 "No expiration", 권한은 <b>gist</b> 하나만 체크</li><li>만들어진 토큰(ghp_...)을 아래에 붙여넣고 연결</li><li>다른 기기에서도 <b>같은 토큰</b>을 한 번만 넣으면 데이터가 자동으로 따라와요</li></ol>
      <div class="bar-actions"><input type="password" id="synctoken" placeholder="ghp_..." style="min-width:260px"><button class="btn" data-act="syncon">연결</button></div><p class="note">토큰은 이 기기 브라우저에만 저장돼요. gist 권한만 있어서 저장소 코드에는 접근하지 못해요.</p>`}`)}
    ${card('· 데이터 관리', `<p class="note">입력한 데이터는 <b>이 브라우저(localStorage)</b>에만 저장돼요. 기기를 바꾸거나 브라우저 데이터를 지우기 전에 꼭 내보내기 하세요.</p>
      <div class="bar-actions"><button class="btn" data-act="export">⬇ 내보내기(JSON)</button><label class="btn ghost">⬆ 가져오기<input type="file" id="imp" accept=".json" hidden></label><button class="btn ghost" data-act="sample">예시 데이터 불러오기</button><button class="btn danger" data-act="clear">전체 비우기</button></div>
      <label class="row">앱 이름 <input type="text" data-set="title" value="${esc(s.title)}"></label>`)}`;
  }


  /* ---------- 가계부 (유동비 패턴 중심) ---------- */
  const CATC = ['#2a7f5f', '#e0a43b', '#7aa6c2', '#c76b4a', '#8fb996', '#b08ad0'];
  const catEmoji = (n) => (/외식|식|밥|카페/.test(n) ? '🍽' : /약속|술|모임/.test(n) ? '🥂' : /데이트/.test(n) ? '💕' : /쇼핑|옷|구매/.test(n) ? '🛍' : '🌸');
  const fold = (title, body, open) => { const st = (A.ui.fold || {})[title]; return `<details class="fold card" data-fold="${esc(title)}"${(st === undefined ? open : st) ? ' open' : ''}><summary>${title}</summary>${body}</details>`; };

  function bookView() {
    const B = A.state.settings.budget, X = A.state.xfers, P = A.state.plans, M = A.state.spent;
    const income = A.num(B.income), W = (n) => A.n0(n) + '원';
    const mo = (p) => A.num(p.amt) / (p.per === '년' ? 12 : 1);
    const sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
    const saveX = sum(X.filter((x) => x.use === '저축·투자'), (x) => A.num(x.amt)), spendX = sum(X.filter((x) => x.use !== '저축·투자'), (x) => A.num(x.amt));
    const left = income - saveX - spendX;
    const fixedMo = sum(P.filter((p) => p.kind === '고정'), mo), flexMo = sum(P.filter((p) => p.kind === '유동'), mo);
    const NONE = '계좌 미정', nm0 = (s) => ((s || '').trim() || NONE);
    const flexAccts = new Set(P.filter((p) => p.kind === '유동').map((p) => nm0(p.acct)));
    const fb = sum(X.filter((x) => x.use !== '저축·투자' && flexAccts.has(nm0(x.to))), (x) => A.num(x.amt)); // 유동비 계좌로 보내는 생활비
    const pc = (v) => (income ? Math.round(v / income * 100) + '%' : '');
    const cats = [...new Set(P.filter((p) => p.kind === '유동' && p.name).map((p) => p.name))];
    const ms = M.slice().sort((a, b) => (a.ym < b.ym ? 1 : -1));
    const val = (r, c) => A.num((r.values || {})[c]), tot = (r) => sum(cats, (c) => val(r, c));
    const withData = ms.filter((r) => tot(r) > 0);
    const curYm = A.today().slice(0, 7);
    const inMonth = (d) => String(d || '').slice(0, 7) === curYm;

    // 0) 이번 달 할 일
    const chk = [
      [M.some((r) => r.ym === curYm && tot(r) > 0), '🧾 이번 달 유동비 적기', '카드앱에서 항목별 합계만! (아래 1번 카드)', null],
      [A.state.snaps.some((x) => inMonth(x.date)), '📈 주식 갱신', '증권앱 잔고 화면대로 수량·평단가', 'snaps'],
      [A.state.balances.some((x) => inMonth(x.date)), '💰 통장 잔액 갱신', '잔액만 새 숫자로', 'cash'],
      [A.state.deposits.some((x) => inMonth(x.date)), '🎯 이번 달 투자로 넣은 돈 적기', '월급에서 투자 계좌로 보낸 금액', 'settings'],
    ];
    const done = chk.filter((c) => c[0]).length;
    const chipL = ['유동비', '주식', '잔액', '투자 입금'];
    const c0 = `<section class="card slim"><div class="slimrow"><b>이번 달 할 일</b><small>${done}/${chk.length}</small></div><div class="tchips">${chk.map(([ok, t, d, tab], i) => tab ? `<button class="tchip${ok ? ' ok' : ''}" data-act="tab" data-open="1" data-v="${tab}">${ok ? '✓' : i + 1} ${chipL[i]}</button>` : `<span class="tchip${ok ? ' ok' : ''}">${ok ? '✓' : i + 1} ${chipL[i]}</span>`).join('')}</div></section>`;

    // 1) 월별 가계부 (월을 골라 적기)
    const ym = A.ui.bookYm || curYm, row = M.find((r) => r.ym === ym);
    const monthOpts = [...new Set([...Array.from({ length: 25 }, (_, i) => A.addMonths(curYm + '-01', -i).slice(0, 7)), ...M.map((r) => r.ym)])].sort().reverse();
    const nav = `<div class="monthnav"><button class="btn sm ghost" data-act="bkm" data-d="-1">◀</button>${selectUi('bookYm', monthOpts.map((m) => [m, m.replace('-', '년 ') + '월']), ym)}<button class="btn sm ghost" data-act="bkm" data-d="1">▶</button></div>`;
    const ov = (r, k, d) => (r && r[k] !== undefined && r[k] !== '' ? A.num(r[k]) : d);
    let body;
    if (!cats.length) body = '<div class="empty">아래 "계좌별 계획"에서 구분이 <b>유동</b>인 항목(외식·쇼핑 등)을 먼저 만들어 주세요</div>';
    else if (!row) body = `<div class="empty">${ym.replace('-', '년 ')}월은 아직 기록이 없어요</div><div class="bar-actions"><button class="btn" data-act="add" data-n="spent" data-ym="${ym}">＋ ${ym.replace('-', '년 ')}월 적기 시작</button></div>`;
    else {
      const inc = ov(row, 'income', income), sv = ov(row, 'save', saveX), fx = ov(row, 'fixed', fixedMo), fl = tot(row), rest = inc - sv - fx - fl;
      body = `<div class="sumbox" style="margin:10px 0"><div><small>고정비</small><b>${W(fx)}</b></div><div><small>유동비</small><b>${W(fl)}</b></div><div><small>남은 돈</small><b class="${rest < 0 ? 'down' : 'up'}">${W(rest)}</b></div><div><small>저축률</small><b>${inc ? Math.round(sv / inc * 100) : 0}%</b></div></div>
        <details class="fold2" data-fold="직접고치기"${(A.ui.fold || {})['직접고치기'] ? ' open' : ''}><summary>✏️ 숫자 직접 고치기</summary><p class="note">월급·저축·고정비는 이번 달만 다를 때만 적어요 (비우면 기본 계획 숫자로 계산돼요).</p>
        <div class="bkrow"><label class="fld am2">💗 월급${cell('spent', row.id, 'income', 'number', row.income ?? '', { ph: A.n0(income) })}</label><label class="fld am2">🌱 저축·투자${cell('spent', row.id, 'save', 'number', row.save ?? '', { ph: A.n0(saveX) })}</label><label class="fld am2">🏠 고정비${cell('spent', row.id, 'fixed', 'number', row.fixed ?? '', { ph: A.n0(fixedMo) })}</label></div>
        <div class="bkrow">${cats.map((c) => `<label class="fld am2">${catEmoji(c)} ${esc(c)}${cell('spent', row.id, 'v:' + c, 'number', (row.values || {})[c] ?? '', { ph: '원' })}</label>`).join('')}</div>
        <div class="bar-actions">${delBtn('spent', row.id)}<small style="align-self:center">이 달 기록 지우기</small></div></details>`;
    }
    const pasteBox = `<details class="fold2" data-fold="bs붙여넣기"${((A.ui.fold || {})['bs붙여넣기'] ?? true) ? ' open' : ''}><summary>📋 뱅크샐러드 숫자 붙여넣기</summary><p class="note">매달 17일 이후, 뱅크샐러드 카테고리 목록을 캡처 → 사진 속 글자를 길게 눌러 <b>복사</b> → 아래에 붙여넣고 반영. <b>고)</b>는 고정비, <b>유)</b>와 이름만 있는 항목은 유동비로 들어가요. 같은 달에 다시 하면 덮어써요.</p><textarea id="bsText" rows="5" class="bs-text" placeholder="고) 교육비 24% 500,000원&#10;유) 여행 17% 356,058원 …"></textarea><div class="bar-actions"><button class="btn" data-act="bsApply" data-ym="${ym}">${ym.replace('-', '년 ')}월에 반영</button></div></details>`;
    const c1 = card('1️⃣ 월별 가계부', nav + pasteBox + body);

    // 2) 내 유동비 패턴
    let pat = '<div class="empty">월별 기록이 쌓이면 나의 소비 패턴이 여기에 나타나요 🌱</div>', avg = 0, sug = '';
    if (withData.length) {
      const last = withData.slice(0, 3), n3 = last.length;
      avg = sum(last, tot) / n3;
      const catAvg = cats.map((c, i) => ({ c, i, v: sum(last, (r) => val(r, c)) / n3 })).sort((a, b) => b.v - a.v);
      const maxV = catAvg[0].v || 1;
      const bars = catAvg.map((x) => `<div class="pbar"><span class="l">${catEmoji(x.c)} ${esc(x.c)}</span><span class="b"><i style="width:${x.v / maxV * 100}%;background:${CATC[x.i % CATC.length]}"></i></span><span class="v">${W(x.v)} · ${avg ? Math.round(x.v / avg * 100) : 0}%</span></div>`).join('');
      const asc = withData.slice(0, 6).reverse(), maxT = Math.max(...asc.map(tot), 1);
      const cols = asc.map((r) => `<div class="mcol"><small><b>${W(tot(r))}</b></small><div class="mstack" style="height:${tot(r) / maxT * 100}px">${cats.map((c, i) => `<i style="height:${val(r, c) / (tot(r) || 1) * 100}%;background:${CATC[i % CATC.length]}"></i>`).join('')}</div><small>${esc(r.ym.slice(2))}</small></div>`).join('');
      const L = withData[0], Pm = withData[1], parts = [`가장 큰 항목은 <b>${catEmoji(catAvg[0].c)} ${esc(catAvg[0].c)}</b> (평균의 ${Math.round(catAvg[0].v / avg * 100)}%)예요.`];
      if (Pm) { const d = cats.map((c) => [c, val(L, c) - val(Pm, c)]).sort((a, b) => b[1] - a[1])[0]; parts.push(d && d[1] > 0 ? `지난달보다 <b>${esc(d[0])}</b> 항목이 ${W(d[1])} 늘었어요.` : '지난달보다 늘어난 항목은 없어요 👏'); const t1 = tot(L) - tot(Pm); parts.push(`전체는 ${t1 > 0 ? W(t1) + ' 늘었어요' : t1 < 0 ? W(-t1) + ' 줄었어요' : '비슷해요'}.`); }
      pat = `<div class="mbars">${cols}</div><div class="lgcat">${cats.map((c, i) => `<span><i style="background:${CATC[i % CATC.length]}"></i>${esc(c)}</span>`).join('')}</div>
        <h4 class="mini">최근 ${n3}개월 평균 · 한 달 <b>${W(avg)}</b></h4>${bars}<div class="fbbox">${parts.join(' ')}</div>`;
    }
    const c2 = card('2️⃣ 내 유동비 패턴', pat);

    // 3) 비율 조정
    let c3;
    if (income && fb) {
      const simWon = A.ui.simFlex !== undefined && A.ui.simFlex !== '' ? A.num(A.ui.simFlex) : (avg ? Math.ceil(avg * 1.05 / 1e4) * 1e4 : fb);
      const newFb = simWon, delta = fb - newFb, newSave = saveX + delta;
      const two = (label, s, f, x, r) => { const segs = [['저축·투자', s, '#2a7f5f'], ['고정비', f, '#7aa6c2'], ['유동비', x, '#e0a43b'], ['남음', Math.max(0, r), '#dfe9df']]; return `<div class="cmp"><b>${label}</b><div class="stackbar">${segs.map(([n, v, c]) => `<i style="width:${v / income * 100}%;background:${c}" title="${n}"></i>`).join('')}</div><small>저축·투자 ${Math.round(s / income * 100)}% · 고정비 ${Math.round(f / income * 100)}% · 유동비 ${Math.round(x / income * 100)}%</small></div>`; };
      let msg = '';
      if (avg) msg = avg < fb ? `평균 <b>${W(avg)}</b>만 쓰고 있어서 매달 <b class="up">${W(fb - avg)}</b> 여유가 있어요.` : `평균 <b>${W(avg)}</b>을 써서 매달 <b class="down">${W(avg - fb)}</b> 넘게 쓰고 있어요. 부족분은 다른 돈으로 메꾸고 있을 수 있어요.`;
      c3 = card('3️⃣ 비율 조정해 보기', `<p class="note">${msg || '유동비 기록이 쌓이면 추천 금액을 알려 드려요.'} 지금 생활비 이체는 <b>${W(fb)}</b>이에요.</p>
        <label class="fld">생활비를 얼마로 바꿔 볼까요? (원) <input type="text" inputmode="numeric" class="num" data-ui="simFlex" data-money="1" value="${A.n0(simWon)}"></label>
        ${two('지금', saveX, fixedMo, fb, income - saveX - fixedMo - fb)}${two('바꾸면', newSave, fixedMo, newFb, income - newSave - fixedMo - newFb)}
        <p class="note">${delta === 0 ? '지금과 같아요.' : delta > 0 ? `생활비를 <b>${W(delta)}</b> 줄이면 저축·투자가 월 <b class="up">${W(newSave)}</b>(${pc(newSave)})이 돼요 🌱` : `생활비를 <b>${W(-delta)}</b> 늘리면 저축·투자가 월 <b>${W(newSave)}</b>(${pc(newSave)})로 줄어요.`}</p>
        <p class="note">숫자는 계산용이에요. 실제 이체 금액은 아래 "월급날 자동이체"에서 바꿔요.</p>`);
    } else c3 = card('3️⃣ 비율 조정해 보기', '<div class="empty">월급과 생활비 이체를 아래에 입력하면 조정해 볼 수 있어요</div>');

    // 3.5) 월별 한눈에
    const mrow = ms.filter((r) => tot(r) > 0 || r.income || r.save || r.fixed).slice(0, 12).map((r) => { const inc = ov(r, 'income', income), sv = ov(r, 'save', saveX), fx = ov(r, 'fixed', fixedMo), rest = inc - sv - fx - tot(r); return `<tr><td>${esc(r.ym)}</td><td class="r">${A.n0(inc)}</td><td class="r">${inc ? Math.round(sv / inc * 100) : 0}%</td><td class="r">${A.n0(tot(r))}</td><td class="r"><b class="${rest < 0 ? 'down' : 'up'}">${A.n0(rest)}</b></td></tr>`; }).join('');
    const c35 = card('📅 월별 한눈에', mrow ? `<div class="scroll"><table class="t"><thead><tr><th>월</th><th class="r">월급</th><th class="r">저축률</th><th class="r">유동비</th><th class="r">남은 돈</th></tr></thead><tbody>${mrow}</tbody></table></div><p class="note">남은 돈 = 월급 − 저축·투자 − 고정비 − 유동비예요. 위 "월별 가계부"에서 달마다 적은 숫자가 모여요.</p>` : '<div class="empty">달마다 적으면 월별 흐름이 여기 모여요</div>');

    // 4) 월급 흐름 / 이체 / 계좌별 (접어 둠)
    const segs = [['저축·투자', saveX, '#2a7f5f'], ['고정비', fixedMo, '#7aa6c2'], ['유동비 계획', flexMo, '#e0a43b'], ['남은 돈', Math.max(0, income - saveX - fixedMo - flexMo), '#dfe9df']];
    const base = Math.max(income, saveX + fixedMo + flexMo) || 1, free = income - saveX - fixedMo - flexMo;
    const c4 = fold('💗 월급 흐름', `<div class="bkrow"><label class="fld nm">월급(원) ${cell('budget', 'b', 'income', 'number', B.income, { ph: '2500000' })}</label><label class="fld nm">월급 받는 계좌 ${cell('budget', 'b', 'acct', 'text', B.acct, { list: 'acctlist' })}</label></div>
      ${income ? `<div class="stackbar">${segs.map(([n, v, c]) => `<i style="width:${v / base * 100}%;background:${c}" title="${n}"></i>`).join('')}</div><div class="lg2">${segs.map(([n, v, c]) => `<span><i style="background:${c}"></i>${n} <b>${W(v)}</b> ${pc(v)}</span>`).join('')}</div><p class="note">저축·투자는 월급의 <b>${pc(saveX)}</b>예요. <b class="${free < 0 ? 'down' : 'up'}">${free < 0 ? '약 ' + W(-free) + ' 부족해요' : '약 ' + W(free) + ' 남아요'}</b>.</p>` : '<div class="empty">월급을 입력하면 흐름이 보여요</div>'}`);
    const xr = X.map((x) => `<div class="bkrow" data-n="xfers" data-id="${x.id}"><span class="nm">${cell('xfers', x.id, 'name', 'text', x.name, { ph: '이름' })}</span><span class="am">${cell('xfers', x.id, 'amt', 'number', x.amt, { ph: '금액' })}</span><span class="ac">${cell('xfers', x.id, 'to', 'text', x.to, { ph: '받는 계좌', list: 'acctlist' })}</span><span class="ac">${cell('xfers', x.id, 'use', 'select', x.use, { options: ['저축·투자', '쓸 돈'] })}</span>${delBtn('xfers', x.id)}</div>`).join('');
    const c5 = fold(`🏦 월급날 자동이체 (매월 ${esc(B.day)}일)`, `<p class="note">어느 계좌로 얼마를 보내는지 적어요. <b>저축·투자</b>는 모으는 돈, <b>쓸 돈</b>은 그 계좌에서 쓰는 돈이에요.</p>${xr || '<div class="empty">아직 비어 있어요. 설정 → 가져오기에서 assetland-budget.json을 불러오면 채워져요</div>'}<div class="bar-actions"><button class="btn" data-act="add" data-n="xfers">＋ 이체 추가</button></div><p class="note">이체 합계 <b>${W(saveX + spendX)}</b> · 월급 계좌에 남는 돈 <b class="${left < 0 ? 'down' : ''}">${W(left)}</b></p>`, true);
    const names = []; const addN = (n) => { n = nm0(n); if (!names.includes(n)) names.push(n); return n; };
    addN(B.acct); X.filter((x) => x.use !== '저축·투자').forEach((x) => addN(x.to)); P.forEach((p) => addN(p.acct));
    const blocks = names.map((nm) => {
      const inc = (nm === nm0(B.acct) ? left : 0) + sum(X.filter((x) => x.use !== '저축·투자' && nm0(x.to) === nm), (x) => A.num(x.amt));
      const ps = P.filter((p) => nm0(p.acct) === nm), out = sum(ps, mo), rest = inc - out;
      const rows = ps.map((p) => `<div class="bkrow" data-n="plans" data-id="${p.id}"><span class="nm">${cell('plans', p.id, 'name', 'text', p.name, { ph: '항목' })}</span><span class="am">${cell('plans', p.id, 'amt', 'number', p.amt, { ph: '금액' })}</span><span class="ac">${cell('plans', p.id, 'per', 'select', p.per, { options: ['월', '년'] })}</span><span class="ac">${cell('plans', p.id, 'kind', 'select', p.kind, { options: ['고정', '유동'] })}</span><span class="ac">${cell('plans', p.id, 'acct', 'text', p.acct, { ph: '계좌', list: 'acctlist' })}</span>${delBtn('plans', p.id)}${p.per === '년' && A.num(p.amt) ? `<small class="mute" style="flex-basis:100%">월 환산 ${A.n0(mo(p))}원</small>` : ''}</div>`).join('');
      return `<div class="acctbox"><div class="ah"><b>${esc(nm)}</b><span>들어오는 돈 ${W(inc)} − 쓸 계획 ${W(out)} = <b class="${rest < 0 ? 'down' : rest > 0 ? 'up' : ''}">${rest < 0 ? W(-rest) + ' 부족' : W(rest) + ' 여유'}</b></span></div>${rows}<div class="bar-actions"><button class="btn sm ghost" data-act="add" data-n="plans" data-acct="${nm === NONE ? '' : esc(nm)}">＋ 이 계좌에서 쓸 항목</button></div></div>`;
    }).join('');
    const c6 = fold('🗂 계좌별 계획 (어디서 무엇을 쓸까)', `<p class="note">계좌마다 들어오는 돈과 쓸 계획을 비교해요. 부족하면 빨간색이에요. <b>고정</b>=매달 정해진 지출, <b>유동</b>=외식·쇼핑처럼 달라지는 지출(여기 만든 유동 항목이 1번 카드 입력칸이 돼요). 연초에 미리 낸 연간 결제는 적지 않아도 돼요.</p>${blocks}
      <datalist id="acctlist">${[...new Set([...A.state.accounts.map((a) => a.name), ...names.filter((n) => n !== NONE)])].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`);
    const plan = `<details class="fold card" data-fold="기본 계획"${(A.ui.fold || {})['기본 계획'] ? ' open' : ''}><summary>⚙️ 기본 계획 (월급·자동이체·계좌별 계획) — 거의 안 바꿔요</summary>${(c5 + c4 + c6).split('class="fold card"').join('class="fold2"')}</details>`;
    return c1 + c2 + c35 + c3 + plan;
  }

  /* ---------- 점검 (목표 비중 · 원금 대비 수익 · ISA 한도) ---------- */
  function checkView() {
    const t = A.today(), now = A.summaryAt(t), s = A.state.settings, tg = s.targets;

    const items = [['주식', now.stk], ['현금', now.cash]];
    const tot = now.total || 1, tsum = items.reduce((x, [k]) => x + A.num(tg[k]), 0);
    const rows = items.map(([k, v]) => {
      const cur = v / tot * 100, goal = A.num(tg[k]), diff = goal ? cur - goal : 0, move = goal ? (goal / 100 * tot - v) : 0;
      return `<tr><td><b>${k === '현금' ? '현금·적립' : k}</b></td><td class="r">${A.n0(v)}원</td><td class="r">${cur.toFixed(1)}%</td><td class="r">${cell('targets', 't', k, 'number', tg[k], { ph: '목표 %' })}</td>
        <td class="r">${goal ? `<b class="${Math.abs(diff) < 3 ? '' : diff > 0 ? 'up' : 'down'}">${diff > 0 ? '+' : ''}${diff.toFixed(1)}%p</b><small>${Math.abs(move) < 1 ? '딱 맞아요' : (move > 0 ? '약 ' + A.n0(move) + '원 더 담기' : '약 ' + A.n0(-move) + '원 줄이기')}</small>` : '<span class="mute">–</span>'}</td></tr>`;
    }).join('');
    const c1 = card('· 목표 비중', `<p class="note">"내 자산을 어떤 비율로 나눌지" 목표를 적으면, 지금 비율과 비교해서 얼마를 더 담고 줄일지 알려줘요. 차이가 ±3%p 이내면 괜찮은 편이에요.</p>
      <table class="t edit"><thead><tr><th>구분</th><th class="r">현재 금액</th><th class="r">현재 비중</th><th class="r">목표 비중(%)</th><th class="r">차이 / 조정</th></tr></thead><tbody>${rows}</tbody></table>
      ${tsum && Math.round(tsum) !== 100 ? `<p class="note"><em class="warn">목표 합계가 ${tsum}%예요. 100%로 맞춰 주세요.</em></p>` : ''}`);

    const dep = A.state.deposits.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const principal = dep.filter((d) => d.date <= t).reduce((x, d) => x + A.num(d.amount), 0);
    const gain = now.total - principal;
    const dr = dep.map((d) => `<tr data-n="deposits" data-id="${d.id}"><td>${cell('deposits', d.id, 'date', 'date', d.date)}</td><td>${cell('deposits', d.id, 'amount', 'number', d.amount, { ph: '입금 +, 출금 -' })}</td><td>${cell('deposits', d.id, 'memo', 'text', d.memo, { ph: '메모' })}</td><td>${delBtn('deposits', d.id)}</td></tr>`).join('');
    const c2 = card('· 내가 넣은 돈 대비 수익', `<p class="note">월급처럼 <b>내 돈을 더 넣은 것</b>과 <b>시세가 올라서 늘어난 것</b>은 달라요. 넣은 돈(입금은 +, 뺀 돈은 -)을 기록해 두면 진짜 수익이 얼마인지 알 수 있어요. 처음에는 "지금까지 넣은 총액"을 한 줄로 적어도 돼요.</p>
      <div class="sumbox" style="margin:0 0 12px"><div><small>내가 넣은 돈</small><b>${A.n0(principal)}원</b></div><div><small>지금 총 자산</small><b>${A.n0(now.total)}원</b></div>
      <div><small>진짜 수익</small><b class="${A.cls(gain)}">${principal ? `${gain > 0 ? '+' : ''}${A.n0(gain)}원 (${A.pct(gain / principal)})` : '<span class="mute">입금 기록 필요</span>'}</b></div></div>
      <div class="bar-actions"><button class="btn" data-act="add" data-n="deposits">＋ 입출금 기록</button></div>
      ${dr ? `<table class="t edit"><thead><tr><th>날짜</th><th>금액(원)</th><th>메모</th><th></th></tr></thead><tbody>${dr}</tbody></table>` : ''}`);

    const I = s.isa, lim = A.num(I.limitNow) || A.num(I.limitYear), pt = A.num(I.paidTotal);
    const dot = (d) => String(d || '').replace(/-/g, '.');
    const c3 = card('· ISA', `<div class="isa-line"><b>${esc(I.type)}</b>${I.open ? `<span>${dot(I.open)}${I.end ? ' ~ ' + dot(I.end) : ''}</span>` : ''}<span>비과세 ${A.n0(I.taxFree)}원</span></div>
      <p class="isa-nums">넣은 돈 <b>${A.n0(pt)}원</b> / 한도 ${A.n0(lim)}원</p><div class="meter"><i style="width:${lim ? Math.min(100, pt / lim * 100) : 0}%"></i></div>
      <p class="isa-nums">더 넣을 수 있는 돈 <b>${A.n0(Math.max(0, lim - pt))}원</b></p>
      <details class="fold2" data-fold="isa수정"${(A.ui.fold || {})['isa수정'] ? ' open' : ''}><summary>수정하기</summary><div class="grid2"><label class="fld">유형 ${cell('isa', 'i', 'type', 'select', I.type, { options: ['일반형', '서민형', '농어민형'] })}</label><label class="fld">비과세 한도(원) ${cell('isa', 'i', 'taxFree', 'number', I.taxFree)}</label>
      <label class="fld">가입일 ${cell('isa', 'i', 'open', 'date', I.open)}</label><label class="fld">만기일 ${cell('isa', 'i', 'end', 'date', I.end || '')}</label>
      <label class="fld">넣은 돈(납입원금, 원) ${cell('isa', 'i', 'paidTotal', 'number', I.paidTotal)}</label><label class="fld">최대 한도(원) · 앱 "최대 한도" ${cell('isa', 'i', 'limitNow', 'number', I.limitNow)}</label></div></details>`);
    return c1 + c2 + c3;
  }

  /* ---------- 렌더 ---------- */
  const comps = { snaps: snapsComp, stocks: stocksComp, savings: savingsComp, cash: cashComp, ins: insComp };
  const compKey = { stocks: 'stocks', savings: 'savings', balances: 'cash', insurance: 'ins' };
  const VIEWS = { dash, book: bookView, check: checkView, snaps: snapsView, stocks: stocksView, savings: savingsView, cash: cashView, ins: insView, settings: settingsView };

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
      <nav class="topnav">${TABS.map(([k, l]) => `<button class="tab${A.ui.tab === k ? ' on' : ''}" data-act="tab" data-v="${k}">${l}</button>`).join('')}</nav>
      <header class="top"><div class="brand"><span class="logo">🌿</span><h1>${esc(s.title)}</h1></div>
        <div class="sync"><button class="btn sm" data-act="refresh"${busy ? ' disabled' : ''}>${busy ? '불러오는 중…' : '🔄 시세 갱신'}</button><small>${esc(status || (A.state.updated ? '시세 ' + A.state.updated.slice(5, 16).replace('T', ' ') : '시세: 수동 입력값'))}</small></div>
      </header>
      <main id="main">${VIEWS[A.ui.tab]()}</main>
      <footer>입력 데이터는 이 기기 브라우저에만 저장돼요 · 예시 값은 자유롭게 수정하세요 · 투자 판단의 책임은 본인에게 있어요 · 버전 20261207-0002</footer>`;
    applyComputed();
    if (A.ui.tab === 'dash') dashAfter();
    window.scrollTo(0, y);
  }
  A.render = render;

  /* ---------- 이벤트 ---------- */
  const listOf = (n) => (n === 'markets' ? A.state.settings.markets : n === 'snapitems' ? (curSnap() || { items: [] }).items : A.state[n]);
  const getObj = (n, id) => {
    if (n === 'prices') return (A.state.prices[id] = A.state.prices[id] || {});
    if (n === 'markets') return A.state.settings.markets[+id];
    if (n === 'targets') return A.state.settings.targets;
    if (n === 'isa') return A.state.settings.isa;
    if (n === 'budget') return A.state.settings.budget;
    if (n === 'realizedManual') return (A.state.settings.realizedManual = A.state.settings.realizedManual || {});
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

  function autofillSnap(row, k) {
    if (k !== 'name' && k !== 'code') return false;
    const pool = [...A.state.stocks, ...A.state.snaps.flatMap((x) => x.items)];
    const other = pool.find((x) => x !== row && x.name && x.code && (k === 'name' ? x.name === row.name : x.code === row.code));
    if (!other) return false;
    if (k === 'name') row.code = other.code; else row.name = other.name;
    row.market = other.market; row.sector = other.sector; return true;
  }

  document.addEventListener('toggle', (e) => { const d = e.target; if (d && d.dataset && d.dataset.fold !== undefined) { A.ui.fold = A.ui.fold || {}; if (A.ui.fold[d.dataset.fold] !== d.open) { A.ui.fold[d.dataset.fold] = d.open; saveUi(); } } }, true);

  document.addEventListener('input', (e) => {
    const el = e.target; if (!el.dataset || !el.dataset.money) return;
    const raw = el.value.replace(/[^0-9.\-]/g, ''), neg = raw.startsWith('-'), parts = raw.replace(/-/g, '').split('.');
    const ip = parts[0] ? Number(parts[0]).toLocaleString('ko-KR') : '';
    el.value = (neg ? '-' : '') + ip + (parts.length > 1 ? '.' + parts.slice(1).join('') : '');
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'imp') {
      const f = el.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { try { const j = JSON.parse(rd.result); if (!j.v) throw 0;
        if (j.merge) { // 기존 데이터에 추가
          const st = A.state, key = (x) => [x.date, x.side, x.code, Math.round(A.num(x.price) > 0 && A.num(x.qty) > 0 ? A.num(x.price) * A.num(x.qty) : A.num(x.amtHint))].join('|');
          const have = new Set(st.stocks.map(key)); let cnt = 0;
          (j.stocks || []).forEach((x) => { if (!have.has(key(x))) { st.stocks.push({ ...x, id: A.uid() }); cnt++; } });
          ['brokers', 'sectors', 'banks'].forEach((k) => ((j.settings || {})[k] || []).forEach((x) => { if (!st.settings[k].includes(x)) st.settings[k].push(x); }));
          let removed = 0;
          if (j.cleanPending) { const before = st.stocks.length; st.stocks = st.stocks.filter((x) => x.side === '배당' || A.num(x.qty) > 0 || !A.num(x.amtHint)); removed = before - st.stocks.length; } // 수량 없는 임시 거래 정리
          if (j.isa) Object.assign(st.settings.isa, j.isa);
          if (j.budget) Object.assign(st.settings.budget, j.budget);
          if (j.xfers) st.xfers = j.xfers.map((x) => ({ ...x, id: A.uid() }));
          if (j.plans) st.plans = j.plans.map((x) => ({ ...x, id: A.uid() }));
          (j.spent || []).forEach((r) => { if (!st.spent.find((x) => x.ym === r.ym)) st.spent.push({ ...r, id: A.uid() }); });
          if (j.realizedManual) Object.assign(st.settings.realizedManual = st.settings.realizedManual || {}, j.realizedManual);
          Object.entries(j.accountPatch || {}).forEach(([nm, p]) => { const ac = st.accounts.find((x) => x.name === nm); if (ac) Object.assign(ac, p); });
          (j.accounts || []).forEach((a) => { if (!st.accounts.find((x) => x.name === a.name)) st.accounts.push({ currency: 'KRW', ...a, id: A.uid() }); });
          (j.balances || []).forEach((b) => {
            let snap = st.balances.find((x) => x.date === b.date);
            if (!snap) { snap = { id: A.uid(), date: b.date, values: {} }; st.balances.push(snap); }
            Object.entries(b.byName || {}).forEach(([nm, amt]) => { const ac = st.accounts.find((x) => x.name === nm); if (ac) snap.values[ac.id] = amt; });
          });
          if (j.replaceTradesOfBroker) st.stocks = st.stocks.filter((x) => x.side === '배당' || x.broker !== j.replaceTradesOfBroker);
          (j.snaps || []).forEach((sn) => { st.snaps = st.snaps.filter((x) => x.date !== sn.date); st.snaps.push({ ...sn, id: A.uid(), items: sn.items.map((x) => ({ ...x, id: A.uid() })) }); });
          Object.entries(j.prices || {}).forEach(([c, q]) => { st.prices[c] = { ...(st.prices[c] || {}), ...q }; });
          st.stocks.sort((a, b) => (a.date < b.date ? 1 : -1)); A.save(true); render(); alert(`가져오기 완료 — 거래·배당 ${cnt}건` + ((j.accounts || []).length ? `, 계좌 ${(j.accounts || []).length}개·잔액` : '') + ((j.snaps || []).length ? ', 보유잔고' : '') + (removed ? ` (수량 없는 임시 거래 ${removed}건 정리)` : '') + ' 이미 있는 내역은 건너뜁니다.'); return;
        }
        if (confirm('현재 데이터를 가져온 파일로 교체할까요?')) { A.reset(j); A.load(); render(); } } catch (err) { alert('올바른 자산랜드 JSON 파일이 아니에요.'); } };
      rd.readAsText(f); return;
    }
    if (el.dataset.ui) {
      const k = el.dataset.ui, v = el.value;
      if (k === 'unit') { A.state.settings.unit = v; A.save(true); } else A.ui[k] = /^\d+$/.test(v) && k !== 'year' && k !== 'snapId' ? +v : v;
      saveUi(); render(); return;
    }
    if (el.dataset.lines) { A.state.settings[el.dataset.lines] = el.value.split('\n').map((x) => x.trim()).filter(Boolean); A.save(true); return; }
    if (el.dataset.set) { A.state.settings[el.dataset.set] = el.value; A.save(true); render(); return; }
    if (el.dataset.k) {
      const { n, id, k, t } = el.dataset, o = getObj(n, id); if (!o) return;
      let v = t === 'check' ? el.checked : t === 'number' ? (el.value.trim() === '' ? '' : A.num(el.value)) : el.value;
      let special = false;
      if (n === 'stocks' && k === 'amt') { // 거래금액 ↔ 단가·수량 연동
        const a = v === '' ? 0 : v; special = true;
        if (o.side === '배당') { o.price = a; o.qty = 1; } else { o.amtHint = a; if (A.num(o.qty) > 0 && a) o.price = +(a / A.num(o.qty)).toFixed(6); }
      }
      if (special) { /* 위에서 처리 */ }
      else if (n === 'prices') { if (k === 'price' || k === 'prev') { o[k] = v === '' ? undefined : v; o.manual = true; if (k === 'price' && !o.prev) o.prev = v; } else o[k] = v || undefined; }
      else if (k.startsWith('v:')) o.values[k.slice(2)] = v;
      else o[k] = v;
      if (n === 'isa' && k === 'type') o.taxFree = v === '일반형' ? 2000000 : 4000000;
      let full = special;
      if (n === 'stocks' && !special) {
        full = autofill(o, k) || full; if (k === 'market' && !o.fx) full = true;
        if (k === 'qty' && A.num(o.qty) > 0 && !A.num(o.price) && A.num(o.amtHint)) o.price = +(A.num(o.amtHint) / A.num(o.qty)).toFixed(6); // 거래금액만 있던 거래
        if (k === 'qty' || k === 'price') { if (A.num(o.price) > 0 && A.num(o.qty) > 0) o.amtHint = +(A.num(o.price) * A.num(o.qty)).toFixed(2); }
        if (k === 'side') { if (v === '배당') { if (!A.num(o.price)) o.price = A.num(o.amtHint) || ''; o.qty = 1; } full = true; }
        if (k === 'qty' || k === 'price') full = true;
      }
      if (n === 'snapitems') full = autofillSnap(o, k) || k === 'market' || k === 'code';
      if (n === 'snaps' && k === 'date') full = true;
      if (n === 'markets' || n === 'accounts' || n === 'prices' || n === 'targets' || n === 'isa' || n === 'deposits' || n === 'realizedManual' || n === 'budget' || n === 'xfers' || n === 'plans' || n === 'spent') full = true;
      A.save(true);
      if (full) render(); else applyComputed();
    }
  });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, n = b.dataset.n, st = A.state;
    if (act === 'tab') { A.ui.tab = b.dataset.v; saveUi(); render(); window.scrollTo(0, 0); }
    else if (act === 'bkm') { const cur = A.ui.bookYm || A.today().slice(0, 7); A.ui.bookYm = A.addMonths(cur + '-01', +b.dataset.d).slice(0, 7); saveUi(); render(); }
    else if (act === 'togStockD') { A.ui.stockDetail = !A.ui.stockDetail; saveUi(); render(); }
    else if (act === 'togProd') { A.ui.showProd = !A.ui.showProd; saveUi(); render(); }
    else if (act === 'togBank') { A.ui.showBank = !A.ui.showBank; saveUi(); render(); }
    else if (act === 'sview') { A.ui.sview = b.dataset.v; saveUi(); render(); }
    else if (act === 'market') { A.ui.market = b.dataset.v; saveUi(); render(); }
    else if (act === 'add') {
      const t = A.today();
      if (n === 'stocks') { const l = lastOf(st.stocks); const mk = l.market || '국내'; st.stocks.unshift({ id: A.uid(), date: t, broker: l.broker || st.settings.brokers[0] || '', side: (A.ui.sview === 'div' ? '배당' : '매수'), name: '', code: '', market: mk, sector: '', price: '', qty: A.ui.sview === 'div' ? 1 : '', fx: mk === '국내' ? 1 : '' }); }
      if (n === 'savings') st.savings.unshift({ id: A.uid(), type: '예금', bank: st.settings.banks[0] || '', start: t, rate: 3, months: 12, amount: '', taxfree: false, currency: 'KRW' });
      if (n === 'accounts') st.accounts.push({ id: A.uid(), name: '새 통장', bank: st.settings.banks[0] || '', currency: 'KRW' });
      if (n === 'balances') { const last = st.balances.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0]; st.balances.push({ id: A.uid(), date: t, values: Object.assign({}, last ? last.values : {}) }); }
      if (n === 'snaps') {
        const ex = st.snaps.find((x) => x.date === t);
        if (ex) A.ui.snapId = ex.id;
        else { const last = snapsSorted()[0]; const ns = { id: A.uid(), date: t, items: last ? last.items.map((x) => ({ ...x, id: A.uid() })) : [] }; st.snaps.push(ns); A.ui.snapId = ns.id; }
        saveUi();
      }
      if (n === 'snapitems') { let sn = curSnap(); if (!sn) { sn = { id: A.uid(), date: t, items: [] }; st.snaps.push(sn); A.ui.snapId = sn.id; } const l = sn.items[sn.items.length - 1] || {}; sn.items.push({ id: A.uid(), broker: l.broker || st.settings.brokers[0] || '', name: '', code: '', market: l.market || '국내', sector: '', qty: '', avg: '', fx: '' }); }
      if (n === 'xfers') st.xfers.push({ id: A.uid(), name: '', amt: '', to: '', use: '저축·투자' });
      if (n === 'plans') st.plans.push({ id: A.uid(), name: '', amt: '', per: '월', kind: '고정', acct: b.dataset.acct || '' });
      if (n === 'spent') { const ym = b.dataset.ym || t.slice(0, 7); if (!st.spent.find((x) => x.ym === ym)) st.spent.push({ id: A.uid(), ym, values: {} }); }
      if (n === 'deposits') st.deposits.unshift({ id: A.uid(), date: t, amount: '', memo: '' });
      if (n === 'insurance') st.insurance.unshift({ id: A.uid(), company: '', desc: '', start: t, end: '', monthly: '' });
      A.save(true); render();
    }
    else if (act === 'del') {
      if (!confirm('이 행을 삭제할까요?')) return;
      const l = listOf(n); const i = l.findIndex((x) => x.id === b.dataset.id); if (i >= 0) l.splice(i, 1);
      if (n === 'accounts') st.balances.forEach((x) => delete x.values[b.dataset.id]);
      if (n === 'snaps') A.ui.snapId = null;
      A.save(true); render();
    }
    else if (act === 'sortStocks') { st.stocks.sort((a, b) => (a.date < b.date ? 1 : -1)); A.save(true); render(); }
    else if (act === 'syncon') { const v = ($('#synctoken') || {}).value || ''; if (v.trim()) A.sync.connect(v).then((ch) => ch && render()); }
    else if (act === 'syncoff') { if (confirm('이 기기의 연결만 해제할까요? (클라우드 데이터는 남아요)')) A.sync.disconnect(); }
    else if (act === 'bsApply') {
      const txt = ((document.getElementById('bsText') || {}).value || '').replace(/\s+/g, ' ');
      const re = /(?:(고|유)\)\s*)?([가-힣A-Za-z]+)\s*(\d+)\s*%\s*([\d,]+)\s*원/g, vals = {}; let fixed = 0, n = 0, m;
      while ((m = re.exec(txt))) {
        const amt = A.num(m[4]); n++;
        if (m[1] === '고') fixed += amt; else { const k = m[2] === '알수없음' ? '미분류' : m[2]; vals[k] = (vals[k] || 0) + amt; }
      }
      if (!n) { alert('읽은 항목이 없어요. "고) 교육비 24% 500,000원" 같은 줄이 붙여넣어졌는지 확인해 주세요.'); return; }
      const st = A.state, ym = b.dataset.ym;
      const acct = ((st.plans.find((p) => p.kind === '유동') || {}).acct) || '';
      Object.keys(vals).forEach((k) => { if (!st.plans.some((p) => p.kind === '유동' && p.name === k)) st.plans.push({ id: A.uid(), name: k, amt: '', per: '월', kind: '유동', acct }); });
      let r = st.spent.find((x) => x.ym === ym);
      if (!r) { r = { id: A.uid(), ym, values: {} }; st.spent.push(r); }
      r.values = vals; r.fixed = fixed;
      A.save(); render();
      const msg = document.createElement('div'); msg.className = 'banner'; msg.textContent = `✅ ${ym.replace('-', '년 ')}월 ${n}개 항목 반영 · 고정비 ${A.n0(fixed)}원 · 유동비 ${A.n0(Object.values(vals).reduce((a, v) => a + v, 0))}원`;
      const mainEl = document.getElementById('main'); if (mainEl) mainEl.prepend(msg);
    }
    else if (act === 'syncnow') { A.sync.status = '동기화 중…'; A.sync.run(true).then(() => render()); }
    else if (act === 'refresh') doRefresh();
    else if (act === 'copyTickers') { const j = A.tickersJson(); (navigator.clipboard ? navigator.clipboard.writeText(j) : Promise.reject()).then(() => alert('복사했어요. 저장소의 data/tickers.json 에 붙여넣고 커밋하세요.')).catch(() => prompt('아래 내용을 data/tickers.json 에 붙여넣으세요', j)); }
    else if (act === 'export') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], { type: 'application/json' })); a.download = `assetland-${A.today()}.json`; a.click(); }
    else if (act === 'sample') { if (confirm('예시 데이터로 교체할까요? (현재 입력은 사라져요)')) { A.reset(A.sample()); render(); } }
    else if (act === 'clear') { if (confirm('모든 데이터를 비울까요? 먼저 내보내기를 해 두면 안전해요.')) { const d = A.sample(); d.stocks = []; d.savings = []; d.accounts = []; d.balances = []; d.insurance = []; d.snaps = []; d.deposits = []; d.xfers = []; d.plans = []; d.spent = []; d.prices = {}; A.reset(d); render(); } }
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
  if (!TABS.some(([k]) => k === A.ui.tab)) A.ui.tab = 'dash';
  A.load(); render();
  A.sync.run(false).then((ch) => { if (ch) render(); });
  (async () => {
    const ok = await A.loadMarketJson();
    if (ok) { status = 'market.json 반영'; render(); }
    const stale = !A.state.updated || Date.now() - new Date(A.state.updated).getTime() > 3 * 3600e3;
    if (A.holdings().length && stale) doRefresh(true);
  })();
})();
/* 자산랜드 app: 화면 */
(function () {
  const A = window.A, { $, $$, esc } = A;
  const UIKEY = 'assetland.ui';
  A.ui = Object.assign({ tab: 'dash', period: 12, profitPeriod: 6, market: '전체', broker: '전체', sortBy: '평가 총액', sortDir: 'desc', year: String(new Date().getFullYear()), spark: 90, sview: 'trade' },
    (() => { try { return JSON.parse(localStorage.getItem(UIKEY)) || {}; } catch (e) { return {}; } })());
  const saveUi = () => { try { localStorage.setItem(UIKEY, JSON.stringify(A.ui)); } catch (e) {} };

  const TABS = [['dash', '대시보드'], ['book', '가계부'], ['snaps', '주식'], ['cash', '입출금'], ['check', '점검'], ['settings', '설정']];
  if (!TABS.some(([k]) => k === A.ui.tab)) A.ui.tab = 'dash';
  if (!TABS.some(([k]) => k === A.ui.tab)) A.ui.tab = 'dash';
  let status = '', busy = false;

  /* ---------- 작은 UI 헬퍼 ---------- */
  const optList = (list, cur) => { const l = list.slice(); if (cur && !l.includes(cur)) l.unshift(cur); return l; };
  const selectUi = (key, opts, cur) => `<select data-ui="${key}">${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const MONEYK = ['amt', 'amount', 'income', 'paidTotal', 'paidYear', 'limitYear', 'limitTotal', 'limitNow', 'taxFree', 'avg', 'price', 'prev', 'monthly', 'save', 'fixed'];
  const cell = (n, id, k, t, val, o = {}) => {
    const base = `data-n="${n}" data-id="${id}" data-k="${k}" data-t="${t}"`;
    if (t === 'select') return `<select ${base}>${optList(o.options, val).map((x) => `<option${x === val ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
    if (t === 'check') return `<input type="checkbox" ${base}${val ? ' checked' : ''}>`;
    if (t === 'date') return `<input type="date" ${base} value="${esc(val)}">`;
    if (t === 'number') {
      const money = o.money ?? (MONEYK.includes(k) || String(k).startsWith('v:') || n === 'realizedManual');
      const shown = val === '' || val == null ? '' : money && Number.isFinite(Number(val)) ? Number(val).toLocaleString('ko-KR', { maximumFractionDigits: 6 }) : val;
      return `<input type="text" inputmode="decimal" ${base}${money ? ' data-money="1"' : ''} value="${esc(shown)}" placeholder="${esc(o.ph || '')}" class="num">`;
    }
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
    const kp = (l, c, p) => `<div class="kpis one">${kpi(l, c, p, 'big')}</div>`;
    const kC = kp('현금·적립', now.cash, prev.cash), kS = kp('주식', now.stk, prev.stk), kT = kp('총 자산', now.total, prev.total);
    const unitNote = `<p class="note">증감은 한 달 전 대비 · 단위 ${selectUi('unit', Object.keys(A.UNITS).map((u) => [u, u]), A.state.settings.unit)}</p>`;
    let h = '';

    // 자산 추이
    const gCard = card('· 월별 자산 성장 추이', '<div id="ch-growth" class="chart"></div><div class="chips" id="lg"></div>',
      selectUi('period', [[6, '6개월'], [12, '1년'], [36, '3년'], [0, '전체']], A.ui.period));

    // 현금 / 예적금
    const cash = A.balanceAt(t).per.slice().sort((a, b) => b.balanceK - a.balanceK).slice(0, 10);
    const cashT = cash.length ? `<table class="t"><thead><tr><th>계좌</th><th class="r">금리</th><th class="r">잔액</th></tr></thead><tbody>${cash.map((c) => `<tr><td>${esc(c.name)}${c.memo ? `<small>${esc(c.memo)}</small>` : ''}</td><td class="r">${A.num(c.rate) ? A.num(c.rate).toFixed(1) + '%' : '<span class="mute">–</span>'}</td><td class="r">${c.currency === 'KRW' ? A.n0(c.balance) + '원' : A.curInfo(c.currency).symbol + A.n2(c.balance)}</td></tr>`).join('')}</tbody></table>${(() => { const all = A.balanceAt(t).per; const yr = all.reduce((x, c) => x + c.balanceK * A.num(c.rate) / 100, 0); const nr = all.filter((c) => c.balanceK > 0 && !A.num(c.rate)).length; return yr ? `<p class="note">세전 예상 이자 연 <b>${A.n0(yr)}원</b> (월 약 ${A.n0(yr / 12)}원) · 평균 ${((yr / (all.reduce((x, c) => x + c.balanceK, 0) || 1)) * 100).toFixed(2)}%${nr ? ` · 금리 미입력 ${nr}곳 제외` : ''}</p>` : ''; })()}` : '<div class="empty">입출금 탭에서 계좌를 추가하세요</div>';
    const sav = A.state.savings.filter((p) => p.start && p.start <= t && A.savingCalc(p).maturity > t)
      .map((p) => ({ p, c: A.savingCalc(p) })).sort((a, b) => (a.c.maturity < b.c.maturity ? -1 : 1)).slice(0, 10);
    const savT = sav.length ? `<table class="t"><thead><tr><th>구분</th><th>은행</th><th>만기일</th><th class="r">D-day</th><th class="r">이율</th><th class="r">만기해지금액</th></tr></thead><tbody>${sav.map(({ p, c }) => `<tr><td>${esc(p.type)}</td><td>${esc(p.bank)}</td><td>${c.maturity}</td><td class="r">D-${A.diffDays(c.maturity, t)}</td><td class="r">${A.num(p.rate).toFixed(2)}%</td><td class="r">${A.n0(c.afterK)}원</td></tr>`).join('')}</tbody></table>` : '<div class="empty">진행 중인 예적금이 없어요</div>';
    const cashCard = card('· 현금 보유 현황 (상위 10개)', cashT);

    // 주식
    const markets = ['전체', ...new Set(A.state.stocks.map((s) => s.market).filter(Boolean))];
    const flt = { market: A.ui.market, broker: A.ui.broker };
    const hs = A.holdings(flt);
    const nBrk = new Set(A.state.snaps.flatMap((x) => x.items.map((i) => i.broker)).concat(A.state.stocks.map((x) => x.broker)).filter(Boolean)).size;
    const filters = (markets.length <= 2 && nBrk <= 1) ? '' : `<div class="filters"><div class="chips">${markets.map((m) => `<button class="chip${A.ui.market === m ? ' on' : ''}" data-act="market" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
      ${selectUi('broker', [['전체', '증권사 전체'], ...optList(A.state.settings.brokers, '').map((b) => [b, b])], A.ui.broker)}</div>`;
    const stockHead = `<h2 class="sec">주식 시장</h2>${filters}`;

    const bySector = {};
    hs.forEach((x) => (bySector[x.sector] = (bySector[x.sector] || 0) + x.evalK));
    const secItems = Object.entries(bySector).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
    const totEval = hs.reduce((s, x) => s + x.evalK, 0), totCost = hs.reduce((s, x) => s + x.costK, 0), totProf = totEval - totCost;
    const real = A.realizedByYear();
    const divs = A.dividendsByYear();
    const RM = A.state.settings.realizedManual || {};
    Object.keys(RM).forEach((y) => { if (RM[y] !== '' && RM[y] != null) real[y] = A.num(RM[y]); });
    const years = [...new Set([...Object.keys(real), String(new Date().getFullYear())])].sort().reverse();
    const sumBox = `<div class="sumbox"><div><small>총 보유 현황 (KRW)</small><b>${A.n0(totEval)}원</b></div>
      <div><small>총 보유 수익</small><b class="${A.cls(totProf)}">${sign(totProf, '국내')} (${totCost ? A.pct(totProf / totCost) : '0%'})</b></div>
</div><p class="note">총 보유 수익 = 지금 평가금액 − 산 금액 (아직 안 판 이익이에요)</p>`;
    const donutCard = card('· 종목별 주식 포트폴리오', '<div id="ch-donut"></div>' + sumBox);

    // 종목 리스트
    const keyMap = { '평가 총액': 'evalK', '총 수익': 'profK', '총 수익률': 'profPct', '일간 수익': 'dayK', '일간 수익률': 'dayPct' };
    const k = keyMap[A.ui.sortBy] || 'evalK', dir = A.ui.sortDir === 'asc' ? 1 : -1;
    hs.sort((a, b) => (a[k] - b[k]) * dir);
    const sortSel = `${selectUi('sortBy', Object.keys(keyMap).map((x) => [x, x]), A.ui.sortBy)} ${selectUi('sortDir', [['desc', '내림차순 ▼'], ['asc', '오름차순 ▲']], A.ui.sortDir)}`;
    const rows = hs.map((x) => {
      const q = A.priceOf(x.code), hist = q && q.history ? q.history.filter((r) => r[0] >= A.addDays(A.today(), -A.ui.spark)) : [];
      const sp = hist.length > 1 ? A.spark(hist.map((r) => r[1]), { color: '#2a7f5f' }) + A.spark(hist.map((r) => r[2]), { color: '#b5b09f', type: 'bar' }) : '<span class="mute">시세 연결 시 표시</span>';
      return `<tr>
        <td><b>${esc(x.name)}</b><small>${A.n0(x.qty)}주 · ${esc(x.code)}${x.hasPrice ? '' : ' · <em class="warn">시세없음</em>'}</small></td>
        <td class="r"><b class="${A.cls(x.profL)}">${A.pct(x.profPct)}</b><small class="${A.cls(x.profL)}">${sign(x.profL, x.market)}</small></td>
        <td class="r"><b>${money(x.cur, x.market)}</b><small>평단가 ${money(x.avg, x.market)}</small></td>
        <td class="r"><b>${money(x.evalL, x.market)}</b><small>원금 ${money(x.costL, x.market)}</small></td>
        <td class="r"><b class="${A.cls(x.dayL)}">${A.pct(x.dayPct, 2)}</b><small class="${A.cls(x.dayL)}">${sign(x.dayL, x.market)}</small></td></tr>`;
    }).join('');
    const holdCard = card('· 보유 종목', hs.length ? `<div class="scroll"><table class="t stock"><thead><tr><th>종목명</th><th class="r">총 수익</th><th class="r">현재가</th><th class="r">총 금액</th><th class="r">일간 수익</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">보유잔고 탭에서 보유 종목을 입력하세요</div>', sortSel);
    return cashCard + kC + stockHead + donutCard + holdCard + kS + kT + gCard + unitNote;
  }

  function dashAfter() {
    const pts = A.assetSeries(+A.ui.period);
    const g = $('#ch-growth');
    if (g) {
      const S = [['현금·적립', 'cash', '#7aa6c2'], ['주식', 'stk', '#e0a43b']];
      A.lineChart(g, { xs: pts.map((p) => p.date), stacked: true, series: S.map(([name, k, color]) => ({ name, color, ys: pts.map((p) => p[k]) })) });
      $('#lg').innerHTML = S.map(([n, , c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
    }
    const hs = A.holdings({ market: A.ui.market, broker: A.ui.broker });
    const by = {}; hs.forEach((x) => (by[x.name] = (by[x.name] || 0) + x.evalK));
    A.donut($('#ch-donut'), Object.entries(by).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value));
  }

  /* ---------- 입력 표 ---------- */
  const lastOf = (arr) => arr[0] || {};
  /* ---------- 보유잔고 (월 1회 스냅샷) ---------- */
  const snapsSorted = () => A.state.snaps.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  const curSnap = () => { const ss = snapsSorted(); return ss.find((x) => x.id === A.ui.snapId) || ss[0] || null; };
  function snapsView() {
    const st = A.state, s = st.settings, sn = curSnap();
    const hint = `<p class="note">증권사 앱의 <b>잔고 화면</b>을 보고 종목별 <b>보유수량·매입단가</b>만 입력하세요. 거래마다 입력할 필요 없이 <b>월 1회(또는 매매한 날)</b> 새 기록을 추가하면 자산 추이가 만들어져요. 현재가·환율은 자동으로 읽어옵니다. 잔고 기록이 있으면 대시보드의 보유 종목은 <b>가장 최근 기록</b> 기준이에요.</p>`;
    if (!sn) return `${hint}<div class="bar-actions"><button class="btn" data-act="add" data-n="snaps">＋ 첫 잔고 기록 만들기</button></div>`;
    const top = `<div class="filters"><div class="bar-actions" style="margin:0">${selectUi('snapId', snapsSorted().map((x) => [x.id, `${x.date} (${x.items.length}종목)`]), sn.id)}
      <label>기록일 ${cell('snaps', sn.id, 'date', 'date', sn.date)}</label></div>
      <div class="bar-actions" style="margin:0"><button class="btn" data-act="add" data-n="snaps">＋ 새 잔고 기록(오늘)</button><button class="btn ghost" data-act="del" data-n="snaps" data-id="${sn.id}">이 기록 삭제</button></div></div>`;
    const rows = sn.items.map((r) => {
      const q = A.priceOf(r.code) || {};
      return `<tr data-n="snapitems" data-id="${r.id}">
      <td>${cell('snapitems', r.id, 'broker', 'text', r.broker, { list: 'dl-brokers', ph: '증권사' })}</td>
      <td>${cell('snapitems', r.id, 'name', 'text', r.name, { list: 'dl-names' })}</td>
      <td>${cell('snapitems', r.id, 'code', 'text', r.code, { ph: 'AAPL / 005930' })}</td>
      <td>${cell('snapitems', r.id, 'market', 'select', r.market, { options: s.markets.map((m) => m.market) })}</td>
      <td>${cell('snapitems', r.id, 'sector', 'text', r.sector, { list: 'dl-sectors' })}</td>
      <td>${cell('snapitems', r.id, 'qty', 'number', r.qty)}</td>
      <td>${cell('snapitems', r.id, 'avg', 'number', r.avg)}</td>
      <td>${cell('snapitems', r.id, 'fx', 'number', r.fx, { ph: '자동' })}</td>
      <td>${r.code ? cell('prices', r.code, 'price', 'number', q.price ?? '', { ph: '자동' }) : '<span class="mute">–</span>'}</td>
      <td class="comp r" data-ci="0"></td><td class="comp r" data-ci="1"></td><td class="comp r" data-ci="2"></td><td>${delBtn('snapitems', r.id)}</td></tr>`;
    }).join('');
    const names = [...new Set([...st.stocks, ...st.snaps.flatMap((x) => x.items)].filter((x) => x.name).map((x) => x.name))];
    return `${hint}${top}<datalist id="dl-brokers">${[...new Set([...s.brokers, ...st.snaps.flatMap((x) => x.items.map((i) => i.broker))].filter(Boolean))].map((n) => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="dl-names">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="dl-sectors">${s.sectors.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="bar-actions"><button class="btn" data-act="add" data-n="snapitems">＋ 종목 추가</button></div>
      <div class="scroll"><table class="t edit"><thead><tr><th>증권사</th><th>종목명</th><th>코드</th><th>시장</th><th>섹터</th><th>보유수량</th><th>매입단가(현지)</th><th>평균환율</th><th>현재가</th><th class="r">매입금액(원)</th><th class="r">평가금액(원)</th><th class="r">수익률</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${rows ? '' : '<div class="empty">종목을 추가해 보세요</div>'}`;
  }
  function snapsComp() {
    const sn = curSnap(), o = {}; if (!sn) return o;
    sn.items.forEach((r) => {
      const m = A.market(r.market), qty = A.num(r.qty), avg = A.num(r.avg), q = A.priceOf(r.code);
      const cur = q && q.price ? A.num(q.price) : avg;
      const fxc = A.num(r.fx) || (m.currency === 'KRW' ? 1 : A.fxAt(m.currency, sn.date));
      const costK = qty * avg * fxc, evalK = qty * cur * A.fxNow(m.currency), pr = costK ? evalK / costK - 1 : 0;
      o[r.id] = [A.n0(costK), A.n0(evalK), `<span class="${A.cls(pr)}">${A.pct(pr)}</span>`];
    });
    return o;
  }

  function stocksView() {
    if (A.ui.sview === 'div') A.ui.sview = 'trade';
    const s = A.state.settings, sv = A.ui.sview;
    const all = A.state.stocks;
    const isDiv = (r) => r.side === '배당';
    const need = (r) => !isDiv(r) && !(A.num(r.qty) > 0);
    const shown = all.filter((r) => (sv === 'all' ? true : sv === 'div' ? isDiv(r) : !isDiv(r)));
    const nNeed = all.filter(need).length;
    const nDiv = all.filter(isDiv).length;
    const divs = A.dividendsByYear();
    const hint = `<p class="note">${A.hasSnaps() ? '<b>보유 종목은 「주식」 탭 기준</b>이에요. 여기서는 <b>배당·분배금과 매도 실현손익</b> 기록용으로 쓰세요. ' : ''}매수·매도·배당 내역을 입력하세요. 수량은 항상 <b>양수</b>로 입력하고 <b>매매구분</b>으로 구분합니다. <b>거래금액</b>만 알면 수량을 넣을 때 단가가 자동 계산돼요. 환율은 비워두면 자동 적용(국내는 1).</p>`;
    const chips = `<div class="chips">${[['trade', `매수·매도 ${all.length - nDiv}`], ['all', '전체']].map(([k, l]) => `<button class="chip${sv === k ? ' on' : ''}" data-act="sview" data-v="${k}">${l}</button>`).join('')}</div>`;
    const banner = nNeed ? `<div class="banner">⚠️ 수량이 비어 있는 거래 <b>${nNeed}건</b> — 수량을 넣어야 보유 종목·손익에 반영돼요. (노란 줄 표시)</div>` : '';
    const divBox = sv === 'div' && nDiv ? `<div class="sumbox" style="margin:0 0 12px">${Object.keys(divs).sort().reverse().map((y) => `<div><small>${y}년 배당·분배금</small><b class="up">${A.n0(divs[y])}원</b></div>`).join('')}</div>` : '';
    const rows = shown.map((r) => {
      const amt = isDiv(r) ? r.price : (A.num(r.price) > 0 && A.num(r.qty) > 0 ? +(A.num(r.price) * A.num(r.qty)).toFixed(2) : (r.amtHint || ''));
      return `<tr data-n="stocks" data-id="${r.id}"${need(r) ? ' class="need"' : ''}>
      <td>${cell('stocks', r.id, 'date', 'date', r.date)}</td>
      <td>${cell('stocks', r.id, 'broker', 'select', r.broker, { options: s.brokers })}</td>
      <td>${cell('stocks', r.id, 'side', 'select', r.side, { options: ['매수', '매도', '배당'] })}</td>
      <td>${cell('stocks', r.id, 'name', 'text', r.name, { list: 'dl-names' })}</td>
      <td>${cell('stocks', r.id, 'code', 'text', r.code, { ph: 'AAPL / 005930' })}</td>
      <td>${cell('stocks', r.id, 'market', 'select', r.market, { options: s.markets.map((m) => m.market) })}</td>
      <td>${cell('stocks', r.id, 'sector', 'text', r.sector, { list: 'dl-sectors' })}</td>
      <td>${isDiv(r) ? '<span class="mute">–</span>' : cell('stocks', r.id, 'price', 'number', r.price, { ph: '자동' })}</td>
      <td>${isDiv(r) ? '<span class="mute">–</span>' : cell('stocks', r.id, 'qty', 'number', r.qty, { ph: '필요' })}</td>
      <td>${cell('stocks', r.id, 'amt', 'number', amt, { ph: isDiv(r) ? '배당금' : '거래금액' })}</td>
      <td>${cell('stocks', r.id, 'fx', 'number', r.fx, { ph: '자동' })}</td>
      <td class="comp r" data-ci="0"></td><td class="comp r" data-ci="1"></td><td class="comp r" data-ci="2"></td><td>${delBtn('stocks', r.id)}</td></tr>`;
    }).join('');
    const names = [...new Map(all.filter((x) => x.name).map((x) => [x.name, x])).keys()];
    return `${hint}<div class="filters">${chips}<div class="bar-actions" style="margin:0"><button class="btn" data-act="add" data-n="stocks">＋ 거래 추가</button><button class="btn ghost" data-act="sortStocks">날짜순 정렬</button></div></div>${banner}${divBox}
      <datalist id="dl-names">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="dl-sectors">${s.sectors.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="scroll"><table class="t edit"><thead><tr><th>날짜</th><th>증권사</th><th>구분</th><th>종목명</th><th>종목코드</th><th>시장</th><th>섹터</th><th>단가(현지통화)</th><th>수량</th><th>거래금액</th><th>환율</th><th class="r">총액(원)</th><th class="r">실평단가</th><th class="r">실현손익(원)</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${rows ? '' : '<div class="empty">표시할 내역이 없어요</div>'}`;
  }
  function stocksComp() {
    const { rows } = A.processTrades(A.state.stocks);
    const o = {}; rows.forEach((r) => {
      const m = r.market;
      o[r.id] = r.dividend ? [A.n0(r.amountKRW), '–', '<span class="mute">배당</span>']
        : [(A.num(r.price) > 0 && A.num(r.qty) > 0) || !A.num(r.amtHint) ? A.n0(r.amountKRW) : `<span class="mute" title="수량 입력 전 — 거래금액 기준">${A.n0(A.num(r.amtHint) * r.fx)}</span>`, r.avgAtTrade ? A.money(r.avgAtTrade, m) : '–', r.side === '매도' ? `<span class="${A.cls(r.realized)}">${A.n0(r.realized)}</span>` : '–'];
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
    const accRows = accs.map((a) => `<tr data-n="accounts" data-id="${a.id}"><td>${cell('accounts', a.id, 'name', 'text', a.name)}</td>${A.ui.showBank ? `<td>${cell('accounts', a.id, 'bank', 'select', a.bank, { options: s.banks })}</td>` : ''}<td>${cell('accounts', a.id, 'rate', 'number', a.rate ?? '', { ph: '연 %' })}</td><td>${cell('accounts', a.id, 'memo', 'text', a.memo ?? '', { ph: '우대조건·메모' })}</td><td>${delBtn('accounts', a.id)}</td></tr>`).join('');
    const bals = A.state.balances.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const balRows = bals.map((b) => `<tr data-n="balances" data-id="${b.id}"><td>${cell('balances', b.id, 'date', 'date', b.date)}</td>${accs.map((a) => `<td>${cell('balances', b.id, 'v:' + a.id, 'number', b.values[a.id] ?? '')}</td>`).join('')}<td class="comp r" data-ci="0"></td><td>${delBtn('balances', b.id)}</td></tr>`).join('');
    return `${card('· 계좌', `<div class="bar-actions"><button class="btn" data-act="add" data-n="accounts">＋ 계좌 추가</button><button class="btn ghost" data-act="togBank">🏦 은행 ${A.ui.showBank ? '숨기기' : '보기'}</button></div><table class="t edit"><thead><tr><th>계좌명</th>${A.ui.showBank ? '<th>은행</th>' : ''}<th>금리(연%)</th><th>메모</th><th></th></tr></thead><tbody>${accRows}</tbody></table>`)}
      ${card('· 잔액 기록 (날짜별 스냅샷)', `<p class="note">월말(또는 원하는 날짜)의 잔액을 기록하세요. 각 날짜 기준 가장 최근 기록이 자산 추이에 반영돼요. 외화 계좌는 현재 환율로 환산합니다.</p><div class="bar-actions"><button class="btn" data-act="add" data-n="balances">＋ 오늘 잔액 기록</button></div>
      <div class="scroll"><table class="t edit"><thead><tr><th>날짜</th>${accs.map((a) => `<th>${esc(a.name)}</th>`).join('')}<th class="r">합계(원)</th><th></th></tr></thead><tbody>${balRows}</tbody></table></div>${balRows ? '' : '<div class="empty">잔액을 기록해 보세요</div>'}`)}`;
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
    ${card('· 어디서든 이어쓰기 (자동 동기화)', `<p class="note">휴대폰·PC 어디서 입력해도 같은 데이터가 보이도록, <b>내 GitHub 계정의 비공개 Gist</b>에 자동 저장해요. 다른 사람에게는 보이지 않아요.</p>
      ${A.sync.cfg().token ? `<p class="note syncst">${esc(A.sync.status || '☁ 연결됨')}</p><div class="bar-actions"><button class="btn" data-act="syncnow">지금 동기화</button><button class="btn ghost" data-act="syncoff">이 기기 연결 해제</button></div>` : `<ol class="note" style="line-height:1.9;padding-left:18px"><li>github.com → 우측 상단 프로필 → Settings → Developer settings → Personal access tokens → <b>Tokens (classic)</b> → Generate new token (classic)</li><li>이름은 아무거나, 만료는 "No expiration", 권한은 <b>gist</b> 하나만 체크</li><li>만들어진 토큰(ghp_...)을 아래에 붙여넣고 연결</li><li>다른 기기에서도 <b>같은 토큰</b>을 한 번만 넣으면 데이터가 자동으로 따라와요</li></ol>
      <div class="bar-actions"><input type="password" id="synctoken" placeholder="ghp_..." style="min-width:260px"><button class="btn" data-act="syncon">연결</button></div><p class="note">토큰은 이 기기 브라우저에만 저장돼요. gist 권한만 있어서 저장소 코드에는 접근하지 못해요.</p>`}`)}
    ${card('· 데이터 관리', `<p class="note">입력한 데이터는 <b>이 브라우저(localStorage)</b>에만 저장돼요. 기기를 바꾸거나 브라우저 데이터를 지우기 전에 꼭 내보내기 하세요.</p>
      <div class="bar-actions"><button class="btn" data-act="export">⬇ 내보내기(JSON)</button><label class="btn ghost">⬆ 가져오기<input type="file" id="imp" accept=".json" hidden></label><button class="btn ghost" data-act="sample">예시 데이터 불러오기</button><button class="btn danger" data-act="clear">전체 비우기</button></div>
      <label class="row">앱 이름 <input type="text" data-set="title" value="${esc(s.title)}"></label>`)}`;
  }


  /* ---------- 가계부 (유동비 패턴 중심) ---------- */
  const CATC = ['#2a7f5f', '#e0a43b', '#7aa6c2', '#c76b4a', '#8fb996', '#b08ad0'];
  const catEmoji = (n) => (/외식|식|밥|카페/.test(n) ? '🍽' : /약속|술|모임/.test(n) ? '🥂' : /데이트/.test(n) ? '💕' : /쇼핑|옷|구매/.test(n) ? '🛍' : '🌸');
  const fold = (title, body, open) => { const st = (A.ui.fold || {})[title]; return `<details class="fold card" data-fold="${esc(title)}"${(st === undefined ? open : st) ? ' open' : ''}><summary>${title}</summary>${body}</details>`; };

  function bookView() {
    const B = A.state.settings.budget, X = A.state.xfers, P = A.state.plans, M = A.state.spent;
    const income = A.num(B.income), W = (n) => A.n0(n) + '원';
    const mo = (p) => A.num(p.amt) / (p.per === '년' ? 12 : 1);
    const sum = (l, f) => l.reduce((s, x) => s + f(x), 0);
    const saveX = sum(X.filter((x) => x.use === '저축·투자'), (x) => A.num(x.amt)), spendX = sum(X.filter((x) => x.use !== '저축·투자'), (x) => A.num(x.amt));
    const left = income - saveX - spendX;
    const fixedMo = sum(P.filter((p) => p.kind === '고정'), mo), flexMo = sum(P.filter((p) => p.kind === '유동'), mo);
    const NONE = '계좌 미정', nm0 = (s) => ((s || '').trim() || NONE);
    const flexAccts = new Set(P.filter((p) => p.kind === '유동').map((p) => nm0(p.acct)));
    const fb = sum(X.filter((x) => x.use !== '저축·투자' && flexAccts.has(nm0(x.to))), (x) => A.num(x.amt)); // 유동비 계좌로 보내는 생활비
    const pc = (v) => (income ? Math.round(v / income * 100) + '%' : '');
    const cats = [...new Set(P.filter((p) => p.kind === '유동' && p.name).map((p) => p.name))];
    const ms = M.slice().sort((a, b) => (a.ym < b.ym ? 1 : -1));
    const val = (r, c) => A.num((r.values || {})[c]), tot = (r) => sum(cats, (c) => val(r, c));
    const withData = ms.filter((r) => tot(r) > 0);
    const curYm = A.today().slice(0, 7);
    const inMonth = (d) => String(d || '').slice(0, 7) === curYm;

    // 0) 이번 달 할 일
    const chk = [
      [M.some((r) => r.ym === curYm && tot(r) > 0), '🧾 이번 달 유동비 적기', '카드앱에서 항목별 합계만! (아래 1번 카드)', null],
      [A.state.snaps.some((x) => inMonth(x.date)), '📈 주식 갱신', '증권앱 잔고 화면대로 수량·평단가', 'snaps'],
      [A.state.balances.some((x) => inMonth(x.date)), '💰 통장 잔액 갱신', '잔액만 새 숫자로', 'cash'],
      [A.state.deposits.some((x) => inMonth(x.date)), '🎯 이번 달 투자로 넣은 돈 적기', '월급에서 투자 계좌로 보낸 금액', 'check'],
    ];
    const done = chk.filter((c) => c[0]).length;
    const chipL = ['유동비', '주식', '잔액', '투자 입금'];
    const c0 = `<section class="card slim"><div class="slimrow"><b>이번 달 할 일</b><small>${done}/${chk.length}</small></div><div class="tchips">${chk.map(([ok, t, d, tab], i) => tab ? `<button class="tchip${ok ? ' ok' : ''}" data-act="tab" data-open="1" data-v="${tab}">${ok ? '✓' : i + 1} ${chipL[i]}</button>` : `<span class="tchip${ok ? ' ok' : ''}">${ok ? '✓' : i + 1} ${chipL[i]}</span>`).join('')}</div></section>`;

    // 1) 월별 가계부 (월을 골라 적기)
    const ym = A.ui.bookYm || curYm, row = M.find((r) => r.ym === ym);
    const monthOpts = [...new Set([...Array.from({ length: 25 }, (_, i) => A.addMonths(curYm + '-01', -i).slice(0, 7)), ...M.map((r) => r.ym)])].sort().reverse();
    const nav = `<div class="monthnav"><button class="btn sm ghost" data-act="bkm" data-d="-1">◀</button>${selectUi('bookYm', monthOpts.map((m) => [m, m.replace('-', '년 ') + '월']), ym)}<button class="btn sm ghost" data-act="bkm" data-d="1">▶</button></div>`;
    const ov = (r, k, d) => (r && r[k] !== undefined && r[k] !== '' ? A.num(r[k]) : d);
    let body;
    if (!cats.length) body = '<div class="empty">아래 "계좌별 계획"에서 구분이 <b>유동</b>인 항목(외식·쇼핑 등)을 먼저 만들어 주세요</div>';
    else if (!row) body = `<div class="empty">${ym.replace('-', '년 ')}월은 아직 기록이 없어요</div><div class="bar-actions"><button class="btn" data-act="add" data-n="spent" data-ym="${ym}">＋ ${ym.replace('-', '년 ')}월 적기 시작</button></div>`;
    else {
      const inc = ov(row, 'income', income), sv = ov(row, 'save', saveX), fx = ov(row, 'fixed', fixedMo), fl = tot(row), rest = inc - sv - fx - fl;
      body = `<p class="note">카드앱 월 내역에서 항목별 <b>합계만</b> 적어요. 월급·저축·고정비는 이번 달만 다를 때만 적어요 (비우면 기본 계획 숫자로 계산돼요).</p>
        <div class="bkrow"><label class="fld am2">💗 월급${cell('spent', row.id, 'income', 'number', row.income ?? '', { ph: A.n0(income) })}</label><label class="fld am2">🌱 저축·투자${cell('spent', row.id, 'save', 'number', row.save ?? '', { ph: A.n0(saveX) })}</label><label class="fld am2">🏠 고정비${cell('spent', row.id, 'fixed', 'number', row.fixed ?? '', { ph: A.n0(fixedMo) })}</label></div>
        <div class="bkrow">${cats.map((c) => `<label class="fld am2">${catEmoji(c)} ${esc(c)}${cell('spent', row.id, 'v:' + c, 'number', (row.values || {})[c] ?? '', { ph: '원' })}</label>`).join('')}</div>
        <p class="note">유동비 합계 <b>${W(fl)}</b> · 남은 돈 <b class="${rest < 0 ? 'down' : 'up'}">${W(rest)}</b> · 저축률 ${inc ? Math.round(sv / inc * 100) : 0}%</p>
        <div class="bar-actions">${delBtn('spent', row.id)}<small style="align-self:center">이 달 기록 지우기</small></div>`;
    }
    const c1 = card('1️⃣ 월별 가계부', nav + body);

    // 2) 내 유동비 패턴
    let pat = '<div class="empty">월별 기록이 쌓이면 나의 소비 패턴이 여기에 나타나요 🌱</div>', avg = 0, sug = '';
    if (withData.length) {
      const last = withData.slice(0, 3), n3 = last.length;
      avg = sum(last, tot) / n3;
      const catAvg = cats.map((c, i) => ({ c, i, v: sum(last, (r) => val(r, c)) / n3 })).sort((a, b) => b.v - a.v);
      const maxV = catAvg[0].v || 1;
      const bars = catAvg.map((x) => `<div class="pbar"><span class="l">${catEmoji(x.c)} ${esc(x.c)}</span><span class="b"><i style="width:${x.v / maxV * 100}%;background:${CATC[x.i % CATC.length]}"></i></span><span class="v">${W(x.v)} · ${avg ? Math.round(x.v / avg * 100) : 0}%</span></div>`).join('');
      const asc = withData.slice(0, 6).reverse(), maxT = Math.max(...asc.map(tot), 1);
      const cols = asc.map((r) => `<div class="mcol"><small><b>${W(tot(r))}</b></small><div class="mstack" style="height:${tot(r) / maxT * 100}px">${cats.map((c, i) => `<i style="height:${val(r, c) / (tot(r) || 1) * 100}%;background:${CATC[i % CATC.length]}"></i>`).join('')}</div><small>${esc(r.ym.slice(2))}</small></div>`).join('');
      const L = withData[0], Pm = withData[1], parts = [`가장 큰 항목은 <b>${catEmoji(catAvg[0].c)} ${esc(catAvg[0].c)}</b> (평균의 ${Math.round(catAvg[0].v / avg * 100)}%)예요.`];
      if (Pm) { const d = cats.map((c) => [c, val(L, c) - val(Pm, c)]).sort((a, b) => b[1] - a[1])[0]; parts.push(d && d[1] > 0 ? `지난달보다 <b>${esc(d[0])}</b> 항목이 ${W(d[1])} 늘었어요.` : '지난달보다 늘어난 항목은 없어요 👏'); const t1 = tot(L) - tot(Pm); parts.push(`전체는 ${t1 > 0 ? W(t1) + ' 늘었어요' : t1 < 0 ? W(-t1) + ' 줄었어요' : '비슷해요'}.`); }
      pat = `<div class="mbars">${cols}</div><div class="lgcat">${cats.map((c, i) => `<span><i style="background:${CATC[i % CATC.length]}"></i>${esc(c)}</span>`).join('')}</div>
        <h4 class="mini">최근 ${n3}개월 평균 · 한 달 <b>${W(avg)}</b></h4>${bars}<div class="fbbox">${parts.join(' ')}</div>`;
    }
    const c2 = card('2️⃣ 내 유동비 패턴', pat);

    // 3) 비율 조정
    let c3;
    if (income && fb) {
      const simWon = A.ui.simFlex !== undefined && A.ui.simFlex !== '' ? A.num(A.ui.simFlex) : (avg ? Math.ceil(avg * 1.05 / 1e4) * 1e4 : fb);
      const newFb = simWon, delta = fb - newFb, newSave = saveX + delta;
      const two = (label, s, f, x, r) => { const segs = [['저축·투자', s, '#2a7f5f'], ['고정비', f, '#7aa6c2'], ['유동비', x, '#e0a43b'], ['남음', Math.max(0, r), '#dfe9df']]; return `<div class="cmp"><b>${label}</b><div class="stackbar">${segs.map(([n, v, c]) => `<i style="width:${v / income * 100}%;background:${c}" title="${n}"></i>`).join('')}</div><small>저축·투자 ${Math.round(s / income * 100)}% · 고정비 ${Math.round(f / income * 100)}% · 유동비 ${Math.round(x / income * 100)}%</small></div>`; };
      let msg = '';
      if (avg) msg = avg < fb ? `평균 <b>${W(avg)}</b>만 쓰고 있어서 매달 <b class="up">${W(fb - avg)}</b> 여유가 있어요.` : `평균 <b>${W(avg)}</b>을 써서 매달 <b class="down">${W(avg - fb)}</b> 넘게 쓰고 있어요. 부족분은 다른 돈으로 메꾸고 있을 수 있어요.`;
      c3 = card('3️⃣ 비율 조정해 보기', `<p class="note">${msg || '유동비 기록이 쌓이면 추천 금액을 알려 드려요.'} 지금 생활비 이체는 <b>${W(fb)}</b>이에요.</p>
        <label class="fld">생활비를 얼마로 바꿔 볼까요? (원) <input type="text" inputmode="numeric" class="num" data-ui="simFlex" data-money="1" value="${A.n0(simWon)}"></label>
        ${two('지금', saveX, fixedMo, fb, income - saveX - fixedMo - fb)}${two('바꾸면', newSave, fixedMo, newFb, income - newSave - fixedMo - newFb)}
        <p class="note">${delta === 0 ? '지금과 같아요.' : delta > 0 ? `생활비를 <b>${W(delta)}</b> 줄이면 저축·투자가 월 <b class="up">${W(newSave)}</b>(${pc(newSave)})이 돼요 🌱` : `생활비를 <b>${W(-delta)}</b> 늘리면 저축·투자가 월 <b>${W(newSave)}</b>(${pc(newSave)})로 줄어요.`}</p>
        <p class="note">숫자는 계산용이에요. 실제 이체 금액은 아래 "월급날 자동이체"에서 바꿔요.</p>`);
    } else c3 = card('3️⃣ 비율 조정해 보기', '<div class="empty">월급과 생활비 이체를 아래에 입력하면 조정해 볼 수 있어요</div>');

    // 3.5) 월별 한눈에
    const mrow = ms.filter((r) => tot(r) > 0 || r.income || r.save || r.fixed).slice(0, 12).map((r) => { const inc = ov(r, 'income', income), sv = ov(r, 'save', saveX), fx = ov(r, 'fixed', fixedMo), rest = inc - sv - fx - tot(r); return `<tr><td>${esc(r.ym)}</td><td class="r">${A.n0(inc)}</td><td class="r">${inc ? Math.round(sv / inc * 100) : 0}%</td><td class="r">${A.n0(tot(r))}</td><td class="r"><b class="${rest < 0 ? 'down' : 'up'}">${A.n0(rest)}</b></td></tr>`; }).join('');
    const c35 = card('📅 월별 한눈에', mrow ? `<div class="scroll"><table class="t"><thead><tr><th>월</th><th class="r">월급</th><th class="r">저축률</th><th class="r">유동비</th><th class="r">남은 돈</th></tr></thead><tbody>${mrow}</tbody></table></div><p class="note">남은 돈 = 월급 − 저축·투자 − 고정비 − 유동비예요. 위 "월별 가계부"에서 달마다 적은 숫자가 모여요.</p>` : '<div class="empty">달마다 적으면 월별 흐름이 여기 모여요</div>');

    // 4) 월급 흐름 / 이체 / 계좌별 (접어 둠)
    const segs = [['저축·투자', saveX, '#2a7f5f'], ['고정비', fixedMo, '#7aa6c2'], ['유동비 계획', flexMo, '#e0a43b'], ['남은 돈', Math.max(0, income - saveX - fixedMo - flexMo), '#dfe9df']];
    const base = Math.max(income, saveX + fixedMo + flexMo) || 1, free = income - saveX - fixedMo - flexMo;
    const c4 = fold('💗 월급 흐름', `<div class="bkrow"><label class="fld nm">월급(원) ${cell('budget', 'b', 'income', 'number', B.income, { ph: '2500000' })}</label><label class="fld nm">월급 받는 계좌 ${cell('budget', 'b', 'acct', 'text', B.acct, { list: 'acctlist' })}</label></div>
      ${income ? `<div class="stackbar">${segs.map(([n, v, c]) => `<i style="width:${v / base * 100}%;background:${c}" title="${n}"></i>`).join('')}</div><div class="lg2">${segs.map(([n, v, c]) => `<span><i style="background:${c}"></i>${n} <b>${W(v)}</b> ${pc(v)}</span>`).join('')}</div><p class="note">저축·투자는 월급의 <b>${pc(saveX)}</b>예요. <b class="${free < 0 ? 'down' : 'up'}">${free < 0 ? '약 ' + W(-free) + ' 부족해요' : '약 ' + W(free) + ' 남아요'}</b>.</p>` : '<div class="empty">월급을 입력하면 흐름이 보여요</div>'}`);
    const xr = X.map((x) => `<div class="bkrow" data-n="xfers" data-id="${x.id}"><span class="nm">${cell('xfers', x.id, 'name', 'text', x.name, { ph: '이름' })}</span><span class="am">${cell('xfers', x.id, 'amt', 'number', x.amt, { ph: '금액' })}</span><span class="ac">${cell('xfers', x.id, 'to', 'text', x.to, { ph: '받는 계좌', list: 'acctlist' })}</span><span class="ac">${cell('xfers', x.id, 'use', 'select', x.use, { options: ['저축·투자', '쓸 돈'] })}</span>${delBtn('xfers', x.id)}</div>`).join('');
    const c5 = fold(`🏦 월급날 자동이체 (매월 ${esc(B.day)}일)`, `<p class="note">어느 계좌로 얼마를 보내는지 적어요. <b>저축·투자</b>는 모으는 돈, <b>쓸 돈</b>은 그 계좌에서 쓰는 돈이에요.</p>${xr || '<div class="empty">아직 비어 있어요. 설정 → 가져오기에서 assetland-budget.json을 불러오면 채워져요</div>'}<div class="bar-actions"><button class="btn" data-act="add" data-n="xfers">＋ 이체 추가</button></div><p class="note">이체 합계 <b>${W(saveX + spendX)}</b> · 월급 계좌에 남는 돈 <b class="${left < 0 ? 'down' : ''}">${W(left)}</b></p>`, true);
    const names = []; const addN = (n) => { n = nm0(n); if (!names.includes(n)) names.push(n); return n; };
    addN(B.acct); X.filter((x) => x.use !== '저축·투자').forEach((x) => addN(x.to)); P.forEach((p) => addN(p.acct));
    const blocks = names.map((nm) => {
      const inc = (nm === nm0(B.acct) ? left : 0) + sum(X.filter((x) => x.use !== '저축·투자' && nm0(x.to) === nm), (x) => A.num(x.amt));
      const ps = P.filter((p) => nm0(p.acct) === nm), out = sum(ps, mo), rest = inc - out;
      const rows = ps.map((p) => `<div class="bkrow" data-n="plans" data-id="${p.id}"><span class="nm">${cell('plans', p.id, 'name', 'text', p.name, { ph: '항목' })}</span><span class="am">${cell('plans', p.id, 'amt', 'number', p.amt, { ph: '금액' })}</span><span class="ac">${cell('plans', p.id, 'per', 'select', p.per, { options: ['월', '년'] })}</span><span class="ac">${cell('plans', p.id, 'kind', 'select', p.kind, { options: ['고정', '유동'] })}</span><span class="ac">${cell('plans', p.id, 'acct', 'text', p.acct, { ph: '계좌', list: 'acctlist' })}</span>${delBtn('plans', p.id)}${p.per === '년' && A.num(p.amt) ? `<small class="mute" style="flex-basis:100%">월 환산 ${A.n0(mo(p))}원</small>` : ''}</div>`).join('');
      return `<div class="acctbox"><div class="ah"><b>${esc(nm)}</b><span>들어오는 돈 ${W(inc)} − 쓸 계획 ${W(out)} = <b class="${rest < 0 ? 'down' : rest > 0 ? 'up' : ''}">${rest < 0 ? W(-rest) + ' 부족' : W(rest) + ' 여유'}</b></span></div>${rows}<div class="bar-actions"><button class="btn sm ghost" data-act="add" data-n="plans" data-acct="${nm === NONE ? '' : esc(nm)}">＋ 이 계좌에서 쓸 항목</button></div></div>`;
    }).join('');
    const c6 = fold('🗂 계좌별 계획 (어디서 무엇을 쓸까)', `<p class="note">계좌마다 들어오는 돈과 쓸 계획을 비교해요. 부족하면 빨간색이에요. <b>고정</b>=매달 정해진 지출, <b>유동</b>=외식·쇼핑처럼 달라지는 지출(여기 만든 유동 항목이 1번 카드 입력칸이 돼요). 연초에 미리 낸 연간 결제는 적지 않아도 돼요.</p>${blocks}
      <datalist id="acctlist">${[...new Set([...A.state.accounts.map((a) => a.name), ...names.filter((n) => n !== NONE)])].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>`);
    return c0 + c1 + c2 + c3 + c35 + c5 + c4 + c6;
  }

  /* ---------- 점검 (목표 비중 · 원금 대비 수익 · ISA 한도) ---------- */
  function checkView() {
    const t = A.today(), now = A.summaryAt(t), s = A.state.settings, tg = s.targets;

    const items = [['주식', now.stk], ['현금', now.cash]];
    const tot = now.total || 1, tsum = items.reduce((x, [k]) => x + A.num(tg[k]), 0);
    const rows = items.map(([k, v]) => {
      const cur = v / tot * 100, goal = A.num(tg[k]), diff = goal ? cur - goal : 0, move = goal ? (goal / 100 * tot - v) : 0;
      return `<tr><td><b>${k === '현금' ? '현금·적립' : k}</b></td><td class="r">${A.n0(v)}원</td><td class="r">${cur.toFixed(1)}%</td><td class="r">${cell('targets', 't', k, 'number', tg[k], { ph: '목표 %' })}</td>
        <td class="r">${goal ? `<b class="${Math.abs(diff) < 3 ? '' : diff > 0 ? 'up' : 'down'}">${diff > 0 ? '+' : ''}${diff.toFixed(1)}%p</b><small>${Math.abs(move) < 1 ? '딱 맞아요' : (move > 0 ? '약 ' + A.n0(move) + '원 더 담기' : '약 ' + A.n0(-move) + '원 줄이기')}</small>` : '<span class="mute">–</span>'}</td></tr>`;
    }).join('');
    const c1 = card('· 목표 비중', `<p class="note">"내 자산을 어떤 비율로 나눌지" 목표를 적으면, 지금 비율과 비교해서 얼마를 더 담고 줄일지 알려줘요. 차이가 ±3%p 이내면 괜찮은 편이에요.</p>
      <table class="t edit"><thead><tr><th>구분</th><th class="r">현재 금액</th><th class="r">현재 비중</th><th class="r">목표 비중(%)</th><th class="r">차이 / 조정</th></tr></thead><tbody>${rows}</tbody></table>
      ${tsum && Math.round(tsum) !== 100 ? `<p class="note"><em class="warn">목표 합계가 ${tsum}%예요. 100%로 맞춰 주세요.</em></p>` : ''}`);

    const dep = A.state.deposits.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    const principal = dep.filter((d) => d.date <= t).reduce((x, d) => x + A.num(d.amount), 0);
    const gain = now.total - principal;
    const dr = dep.map((d) => `<tr data-n="deposits" data-id="${d.id}"><td>${cell('deposits', d.id, 'date', 'date', d.date)}</td><td>${cell('deposits', d.id, 'amount', 'number', d.amount, { ph: '입금 +, 출금 -' })}</td><td>${cell('deposits', d.id, 'memo', 'text', d.memo, { ph: '메모' })}</td><td>${delBtn('deposits', d.id)}</td></tr>`).join('');
    const c2 = card('· 내가 넣은 돈 대비 수익', `<p class="note">월급처럼 <b>내 돈을 더 넣은 것</b>과 <b>시세가 올라서 늘어난 것</b>은 달라요. 넣은 돈(입금은 +, 뺀 돈은 -)을 기록해 두면 진짜 수익이 얼마인지 알 수 있어요. 처음에는 "지금까지 넣은 총액"을 한 줄로 적어도 돼요.</p>
      <div class="sumbox" style="margin:0 0 12px"><div><small>내가 넣은 돈</small><b>${A.n0(principal)}원</b></div><div><small>지금 총 자산</small><b>${A.n0(now.total)}원</b></div>
      <div><small>진짜 수익</small><b class="${A.cls(gain)}">${principal ? `${gain > 0 ? '+' : ''}${A.n0(gain)}원 (${A.pct(gain / principal)})` : '<span class="mute">입금 기록 필요</span>'}</b></div></div>
      <div class="bar-actions"><button class="btn" data-act="add" data-n="deposits">＋ 입출금 기록</button></div>
      ${dr ? `<table class="t edit"><thead><tr><th>날짜</th><th>금액(원)</th><th>메모</th><th></th></tr></thead><tbody>${dr}</tbody></table>` : ''}`);

    const I = s.isa, lim = A.num(I.limitNow) || A.num(I.limitYear), pt = A.num(I.paidTotal);
    const dot = (d) => String(d || '').replace(/-/g, '.');
    const c3 = card('· ISA', `<div class="isa-line"><b>${esc(I.type)}</b>${I.open ? `<span>${dot(I.open)}${I.end ? ' ~ ' + dot(I.end) : ''}</span>` : ''}<span>비과세 ${A.n0(I.taxFree)}원</span></div>
      <p class="isa-nums">넣은 돈 <b>${A.n0(pt)}원</b> / 한도 ${A.n0(lim)}원</p><div class="meter"><i style="width:${lim ? Math.min(100, pt / lim * 100) : 0}%"></i></div>
      <p class="isa-nums">더 넣을 수 있는 돈 <b>${A.n0(Math.max(0, lim - pt))}원</b></p>
      <details class="fold2" data-fold="isa수정"${(A.ui.fold || {})['isa수정'] ? ' open' : ''}><summary>수정하기</summary><div class="grid2"><label class="fld">유형 ${cell('isa', 'i', 'type', 'select', I.type, { options: ['일반형', '서민형', '농어민형'] })}</label><label class="fld">비과세 한도(원) ${cell('isa', 'i', 'taxFree', 'number', I.taxFree)}</label>
      <label class="fld">가입일 ${cell('isa', 'i', 'open', 'date', I.open)}</label><label class="fld">만기일 ${cell('isa', 'i', 'end', 'date', I.end || '')}</label>
      <label class="fld">넣은 돈(납입원금, 원) ${cell('isa', 'i', 'paidTotal', 'number', I.paidTotal)}</label><label class="fld">최대 한도(원) · 앱 "최대 한도" ${cell('isa', 'i', 'limitNow', 'number', I.limitNow)}</label></div></details>`);
    return c1 + c2 + c3;
  }

  /* ---------- 렌더 ---------- */
  const comps = { snaps: snapsComp, stocks: stocksComp, savings: savingsComp, cash: cashComp, ins: insComp };
  const compKey = { stocks: 'stocks', savings: 'savings', balances: 'cash', insurance: 'ins' };
  const VIEWS = { dash, book: bookView, check: checkView, snaps: snapsView, stocks: stocksView, savings: savingsView, cash: cashView, ins: insView, settings: settingsView };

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
      <nav class="topnav">${TABS.map(([k, l]) => `<button class="tab${A.ui.tab === k ? ' on' : ''}" data-act="tab" data-v="${k}">${l}</button>`).join('')}</nav>
      <header class="top"><div class="brand"><span class="logo">🌿</span><h1>${esc(s.title)}</h1></div>
        <div class="sync"><button class="btn sm" data-act="refresh"${busy ? ' disabled' : ''}>${busy ? '불러오는 중…' : '🔄 시세 갱신'}</button><small>${esc(status || (A.state.updated ? '시세 ' + A.state.updated.slice(5, 16).replace('T', ' ') : '시세: 수동 입력값'))}</small></div>
      </header>
      <main id="main">${VIEWS[A.ui.tab]()}</main>
      <footer>입력 데이터는 이 기기 브라우저에만 저장돼요 · 예시 값은 자유롭게 수정하세요 · 투자 판단의 책임은 본인에게 있어요 · 버전 20261204-0012</footer>`;
    applyComputed();
    if (A.ui.tab === 'dash') dashAfter();
    window.scrollTo(0, y);
  }
  A.render = render;

  /* ---------- 이벤트 ---------- */
  const listOf = (n) => (n === 'markets' ? A.state.settings.markets : n === 'snapitems' ? (curSnap() || { items: [] }).items : A.state[n]);
  const getObj = (n, id) => {
    if (n === 'prices') return (A.state.prices[id] = A.state.prices[id] || {});
    if (n === 'markets') return A.state.settings.markets[+id];
    if (n === 'targets') return A.state.settings.targets;
    if (n === 'isa') return A.state.settings.isa;
    if (n === 'budget') return A.state.settings.budget;
    if (n === 'realizedManual') return (A.state.settings.realizedManual = A.state.settings.realizedManual || {});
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

  function autofillSnap(row, k) {
    if (k !== 'name' && k !== 'code') return false;
    const pool = [...A.state.stocks, ...A.state.snaps.flatMap((x) => x.items)];
    const other = pool.find((x) => x !== row && x.name && x.code && (k === 'name' ? x.name === row.name : x.code === row.code));
    if (!other) return false;
    if (k === 'name') row.code = other.code; else row.name = other.name;
    row.market = other.market; row.sector = other.sector; return true;
  }

  document.addEventListener('toggle', (e) => { const d = e.target; if (d && d.dataset && d.dataset.fold !== undefined) { A.ui.fold = A.ui.fold || {}; if (A.ui.fold[d.dataset.fold] !== d.open) { A.ui.fold[d.dataset.fold] = d.open; saveUi(); } } }, true);

  document.addEventListener('input', (e) => {
    const el = e.target; if (!el.dataset || !el.dataset.money) return;
    const raw = el.value.replace(/[^0-9.\-]/g, ''), neg = raw.startsWith('-'), parts = raw.replace(/-/g, '').split('.');
    const ip = parts[0] ? Number(parts[0]).toLocaleString('ko-KR') : '';
    el.value = (neg ? '-' : '') + ip + (parts.length > 1 ? '.' + parts.slice(1).join('') : '');
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'imp') {
      const f = el.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { try { const j = JSON.parse(rd.result); if (!j.v) throw 0;
        if (j.merge) { // 기존 데이터에 추가
          const st = A.state, key = (x) => [x.date, x.side, x.code, Math.round(A.num(x.price) > 0 && A.num(x.qty) > 0 ? A.num(x.price) * A.num(x.qty) : A.num(x.amtHint))].join('|');
          const have = new Set(st.stocks.map(key)); let cnt = 0;
          (j.stocks || []).forEach((x) => { if (!have.has(key(x))) { st.stocks.push({ ...x, id: A.uid() }); cnt++; } });
          ['brokers', 'sectors', 'banks'].forEach((k) => ((j.settings || {})[k] || []).forEach((x) => { if (!st.settings[k].includes(x)) st.settings[k].push(x); }));
          let removed = 0;
          if (j.cleanPending) { const before = st.stocks.length; st.stocks = st.stocks.filter((x) => x.side === '배당' || A.num(x.qty) > 0 || !A.num(x.amtHint)); removed = before - st.stocks.length; } // 수량 없는 임시 거래 정리
          if (j.isa) Object.assign(st.settings.isa, j.isa);
          if (j.budget) Object.assign(st.settings.budget, j.budget);
          if (j.xfers) st.xfers = j.xfers.map((x) => ({ ...x, id: A.uid() }));
          if (j.plans) st.plans = j.plans.map((x) => ({ ...x, id: A.uid() }));
          (j.spent || []).forEach((r) => { if (!st.spent.find((x) => x.ym === r.ym)) st.spent.push({ ...r, id: A.uid() }); });
          if (j.realizedManual) Object.assign(st.settings.realizedManual = st.settings.realizedManual || {}, j.realizedManual);
          Object.entries(j.accountPatch || {}).forEach(([nm, p]) => { const ac = st.accounts.find((x) => x.name === nm); if (ac) Object.assign(ac, p); });
          (j.accounts || []).forEach((a) => { if (!st.accounts.find((x) => x.name === a.name)) st.accounts.push({ currency: 'KRW', ...a, id: A.uid() }); });
          (j.balances || []).forEach((b) => {
            let snap = st.balances.find((x) => x.date === b.date);
            if (!snap) { snap = { id: A.uid(), date: b.date, values: {} }; st.balances.push(snap); }
            Object.entries(b.byName || {}).forEach(([nm, amt]) => { const ac = st.accounts.find((x) => x.name === nm); if (ac) snap.values[ac.id] = amt; });
          });
          if (j.replaceTradesOfBroker) st.stocks = st.stocks.filter((x) => x.side === '배당' || x.broker !== j.replaceTradesOfBroker);
          (j.snaps || []).forEach((sn) => { st.snaps = st.snaps.filter((x) => x.date !== sn.date); st.snaps.push({ ...sn, id: A.uid(), items: sn.items.map((x) => ({ ...x, id: A.uid() })) }); });
          Object.entries(j.prices || {}).forEach(([c, q]) => { st.prices[c] = { ...(st.prices[c] || {}), ...q }; });
          st.stocks.sort((a, b) => (a.date < b.date ? 1 : -1)); A.save(true); render(); alert(`가져오기 완료 — 거래·배당 ${cnt}건` + ((j.accounts || []).length ? `, 계좌 ${(j.accounts || []).length}개·잔액` : '') + ((j.snaps || []).length ? ', 보유잔고' : '') + (removed ? ` (수량 없는 임시 거래 ${removed}건 정리)` : '') + ' 이미 있는 내역은 건너뜁니다.'); return;
        }
        if (confirm('현재 데이터를 가져온 파일로 교체할까요?')) { A.reset(j); A.load(); render(); } } catch (err) { alert('올바른 자산랜드 JSON 파일이 아니에요.'); } };
      rd.readAsText(f); return;
    }
    if (el.dataset.ui) {
      const k = el.dataset.ui, v = el.value;
      if (k === 'unit') { A.state.settings.unit = v; A.save(true); } else A.ui[k] = /^\d+$/.test(v) && k !== 'year' && k !== 'snapId' ? +v : v;
      saveUi(); render(); return;
    }
    if (el.dataset.lines) { A.state.settings[el.dataset.lines] = el.value.split('\n').map((x) => x.trim()).filter(Boolean); A.save(true); return; }
    if (el.dataset.set) { A.state.settings[el.dataset.set] = el.value; A.save(true); render(); return; }
    if (el.dataset.k) {
      const { n, id, k, t } = el.dataset, o = getObj(n, id); if (!o) return;
      let v = t === 'check' ? el.checked : t === 'number' ? (el.value.trim() === '' ? '' : A.num(el.value)) : el.value;
      let special = false;
      if (n === 'stocks' && k === 'amt') { // 거래금액 ↔ 단가·수량 연동
        const a = v === '' ? 0 : v; special = true;
        if (o.side === '배당') { o.price = a; o.qty = 1; } else { o.amtHint = a; if (A.num(o.qty) > 0 && a) o.price = +(a / A.num(o.qty)).toFixed(6); }
      }
      if (special) { /* 위에서 처리 */ }
      else if (n === 'prices') { if (k === 'price' || k === 'prev') { o[k] = v === '' ? undefined : v; o.manual = true; if (k === 'price' && !o.prev) o.prev = v; } else o[k] = v || undefined; }
      else if (k.startsWith('v:')) o.values[k.slice(2)] = v;
      else o[k] = v;
      if (n === 'isa' && k === 'type') o.taxFree = v === '일반형' ? 2000000 : 4000000;
      let full = special;
      if (n === 'stocks' && !special) {
        full = autofill(o, k) || full; if (k === 'market' && !o.fx) full = true;
        if (k === 'qty' && A.num(o.qty) > 0 && !A.num(o.price) && A.num(o.amtHint)) o.price = +(A.num(o.amtHint) / A.num(o.qty)).toFixed(6); // 거래금액만 있던 거래
        if (k === 'qty' || k === 'price') { if (A.num(o.price) > 0 && A.num(o.qty) > 0) o.amtHint = +(A.num(o.price) * A.num(o.qty)).toFixed(2); }
        if (k === 'side') { if (v === '배당') { if (!A.num(o.price)) o.price = A.num(o.amtHint) || ''; o.qty = 1; } full = true; }
        if (k === 'qty' || k === 'price') full = true;
      }
      if (n === 'snapitems') full = autofillSnap(o, k) || k === 'market' || k === 'code';
      if (n === 'snaps' && k === 'date') full = true;
      if (n === 'markets' || n === 'accounts' || n === 'prices' || n === 'targets' || n === 'isa' || n === 'deposits' || n === 'realizedManual' || n === 'budget' || n === 'xfers' || n === 'plans' || n === 'spent') full = true;
      A.save(true);
      if (full) render(); else applyComputed();
    }
  });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, n = b.dataset.n, st = A.state;
    if (act === 'tab') { A.ui.tab = b.dataset.v; saveUi(); render(); window.scrollTo(0, 0); }
    else if (act === 'bkm') { const cur = A.ui.bookYm || A.today().slice(0, 7); A.ui.bookYm = A.addMonths(cur + '-01', +b.dataset.d).slice(0, 7); saveUi(); render(); }
    else if (act === 'togBank') { A.ui.showBank = !A.ui.showBank; saveUi(); render(); }
    else if (act === 'sview') { A.ui.sview = b.dataset.v; saveUi(); render(); }
    else if (act === 'market') { A.ui.market = b.dataset.v; saveUi(); render(); }
    else if (act === 'add') {
      const t = A.today();
      if (n === 'stocks') { const l = lastOf(st.stocks); const mk = l.market || '국내'; st.stocks.unshift({ id: A.uid(), date: t, broker: l.broker || st.settings.brokers[0] || '', side: (A.ui.sview === 'div' ? '배당' : '매수'), name: '', code: '', market: mk, sector: '', price: '', qty: A.ui.sview === 'div' ? 1 : '', fx: mk === '국내' ? 1 : '' }); }
      if (n === 'savings') st.savings.unshift({ id: A.uid(), type: '예금', bank: st.settings.banks[0] || '', start: t, rate: 3, months: 12, amount: '', taxfree: false, currency: 'KRW' });
      if (n === 'accounts') st.accounts.push({ id: A.uid(), name: '새 통장', bank: st.settings.banks[0] || '', currency: 'KRW' });
      if (n === 'balances') { const last = st.balances.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0]; st.balances.push({ id: A.uid(), date: t, values: Object.assign({}, last ? last.values : {}) }); }
      if (n === 'snaps') {
        const ex = st.snaps.find((x) => x.date === t);
        if (ex) A.ui.snapId = ex.id;
        else { const last = snapsSorted()[0]; const ns = { id: A.uid(), date: t, items: last ? last.items.map((x) => ({ ...x, id: A.uid() })) : [] }; st.snaps.push(ns); A.ui.snapId = ns.id; }
        saveUi();
      }
      if (n === 'snapitems') { let sn = curSnap(); if (!sn) { sn = { id: A.uid(), date: t, items: [] }; st.snaps.push(sn); A.ui.snapId = sn.id; } const l = sn.items[sn.items.length - 1] || {}; sn.items.push({ id: A.uid(), broker: l.broker || st.settings.brokers[0] || '', name: '', code: '', market: l.market || '국내', sector: '', qty: '', avg: '', fx: '' }); }
      if (n === 'xfers') st.xfers.push({ id: A.uid(), name: '', amt: '', to: '', use: '저축·투자' });
      if (n === 'plans') st.plans.push({ id: A.uid(), name: '', amt: '', per: '월', kind: '고정', acct: b.dataset.acct || '' });
      if (n === 'spent') { const ym = b.dataset.ym || t.slice(0, 7); if (!st.spent.find((x) => x.ym === ym)) st.spent.push({ id: A.uid(), ym, values: {} }); }
      if (n === 'deposits') st.deposits.unshift({ id: A.uid(), date: t, amount: '', memo: '' });
      if (n === 'insurance') st.insurance.unshift({ id: A.uid(), company: '', desc: '', start: t, end: '', monthly: '' });
      A.save(true); render();
    }
    else if (act === 'del') {
      if (!confirm('이 행을 삭제할까요?')) return;
      const l = listOf(n); const i = l.findIndex((x) => x.id === b.dataset.id); if (i >= 0) l.splice(i, 1);
      if (n === 'accounts') st.balances.forEach((x) => delete x.values[b.dataset.id]);
      if (n === 'snaps') A.ui.snapId = null;
      A.save(true); render();
    }
    else if (act === 'sortStocks') { st.stocks.sort((a, b) => (a.date < b.date ? 1 : -1)); A.save(true); render(); }
    else if (act === 'syncon') { const v = ($('#synctoken') || {}).value || ''; if (v.trim()) A.sync.connect(v).then((ch) => ch && render()); }
    else if (act === 'syncoff') { if (confirm('이 기기의 연결만 해제할까요? (클라우드 데이터는 남아요)')) A.sync.disconnect(); }
    else if (act === 'syncnow') { A.sync.status = '동기화 중…'; A.sync.run(true).then(() => render()); }
    else if (act === 'refresh') doRefresh();
    else if (act === 'copyTickers') { const j = A.tickersJson(); (navigator.clipboard ? navigator.clipboard.writeText(j) : Promise.reject()).then(() => alert('복사했어요. 저장소의 data/tickers.json 에 붙여넣고 커밋하세요.')).catch(() => prompt('아래 내용을 data/tickers.json 에 붙여넣으세요', j)); }
    else if (act === 'export') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], { type: 'application/json' })); a.download = `assetland-${A.today()}.json`; a.click(); }
    else if (act === 'sample') { if (confirm('예시 데이터로 교체할까요? (현재 입력은 사라져요)')) { A.reset(A.sample()); render(); } }
    else if (act === 'clear') { if (confirm('모든 데이터를 비울까요? 먼저 내보내기를 해 두면 안전해요.')) { const d = A.sample(); d.stocks = []; d.savings = []; d.accounts = []; d.balances = []; d.insurance = []; d.snaps = []; d.deposits = []; d.xfers = []; d.plans = []; d.spent = []; d.prices = {}; A.reset(d); render(); } }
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
  if (!TABS.some(([k]) => k === A.ui.tab)) A.ui.tab = 'dash';
  A.load(); render();
  A.sync.run(false).then((ch) => { if (ch) render(); });
  (async () => {
    const ok = await A.loadMarketJson();
    if (ok) { status = 'market.json 반영'; render(); }
    const stale = !A.state.updated || Date.now() - new Date(A.state.updated).getTime() > 3 * 3600e3;
    if (A.holdings().length && stale) doRefresh(true);
  })();
})();
