/* 자산랜드 api: 외부 시세·환율 읽어오기
   1) data/market.json  (GitHub Actions 가 매일 갱신 — 가장 안정적)
   2) 환율: open.er-api.com (CORS 허용)
   3) 시세: Yahoo Finance chart API (CORS 우회 프록시 경유 — 실패하면 수동 입력값 유지) */
(function () {
  const A = window.A;
  const PROXIES = [
    (u) => u,
    (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
    (u) => 'https://corsproxy.io/?url=' + encodeURIComponent(u),
    (u) => 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(u),
  ];

  let preferred = 0; // 마지막으로 성공한 경로를 먼저 시도
  async function getJson(url, timeout = 6000) {
    const order = PROXIES.map((_, i) => i).sort((a, b) => (a === preferred ? -1 : b === preferred ? 1 : a - b));
    for (const idx of order) {
      const px = PROXIES[idx];
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), timeout);
      try {
        const r = await fetch(px(url), { signal: ctl.signal });
        if (!r.ok) continue;
        const j = await r.json();
        preferred = idx;
        return j;
      } catch (e) { /* 다음 프록시 */ } finally { clearTimeout(t); }
    }
    return null;
  }

  A.yahooSymbol = (code, marketName) => {
    const q = A.priceOf(code);
    if (q && q.sym) return q.sym;
    const m = A.market(marketName);
    if (marketName === '중국') return code + (/^6/.test(code) ? '.SS' : '.SZ');
    if (marketName === '홍콩') return String(code).padStart(4, '0') + '.HK';
    if (m.suffix) return code + m.suffix;
    return code.replace(/\./g, '-');
  };

  function parseChart(j) {
    const r = j && j.chart && j.chart.result && j.chart.result[0];
    if (!r || !r.meta) return null;
    const ts = r.timestamp || [], q = (r.indicators && r.indicators.quote && r.indicators.quote[0]) || {};
    const hist = [];
    ts.forEach((t, i) => {
      const c = q.close && q.close[i];
      if (c == null) return;
      hist.push([A.ymd(new Date(t * 1000)), +(+c).toFixed(4), (q.volume && q.volume[i]) || 0]);
    });
    const price = r.meta.regularMarketPrice ?? (hist.length ? hist[hist.length - 1][1] : null);
    let prev = r.meta.chartPreviousClose ?? r.meta.previousClose;
    if (hist.length >= 2) prev = hist[hist.length - 2][1];
    return { price, prev, history: hist };
  }

  function rangeFor(firstDate) {
    const days = A.diffDays(A.today(), firstDate);
    if (days <= 360) return ['1y', '1d'];
    if (days <= 720) return ['2y', '1d'];
    if (days <= 1800) return ['5y', '1wk'];
    return ['max', '1wk'];
  }

  // Actions 가 만든 data/market.json 읽기
  A.loadMarketJson = async () => {
    try {
      const r = await fetch('data/market.json?_=' + Date.now());
      if (!r.ok) return false;
      const j = await r.json();
      if (!j || !j.updated) return false;
      let n = 0;
      for (const code in j.quotes || {}) {
        const q = j.quotes[code]; if (!q || !q.price) continue;
        const cur = A.state.prices[code] || {};
        A.state.prices[code] = { ...cur, price: q.price, prev: q.prev, history: q.history || cur.history, manual: false, at: j.updated };
        n++;
      }
      if (j.fx) {
        for (const c in j.fx) { const m = A.state.settings.markets.find((x) => x.currency === c); if (m && c !== 'KRW') m.rate = j.fx[c]; }
      }
      if (j.fxHist) A.state.fxHist = j.fxHist;
      A.state.updated = j.updated;
      A.saveQuiet();
      return n > 0 || !!j.fx;
    } catch (e) { return false; }
  };

  // 환율 (현재)
  A.refreshFx = async () => {
    const j = (await getJson('https://open.er-api.com/v6/latest/USD')) || null;
    let rates = j && j.rates;
    if (!rates || !rates.KRW) {
      const k = await getJson('https://api.frankfurter.app/latest?from=USD&to=KRW,JPY,CNY,HKD');
      if (k && k.rates) rates = { USD: 1, ...k.rates };
    }
    if (!rates || !rates.KRW) return false;
    A.state.settings.markets.forEach((m) => {
      if (m.currency === 'KRW') return;
      const r = rates[m.currency];
      if (r) m.rate = +(rates.KRW / r).toFixed(4);
    });
    A.state.fxUpdated = new Date().toISOString();
    A.saveQuiet();
    return true;
  };

  // 시세 (보유 종목 전체)
  A.refreshQuotes = async (onProgress) => {
    const hs = A.holdings();
    let ok = 0;
    const firstOf = (code) => A.state.stocks.filter((s) => s.code === code).map((s) => s.date).sort()[0] || A.today();
    let i = 0, fails = 0;
    for (const h of hs) {
      if (fails >= 2 && ok === 0) break; // 연속 실패면 중단 (수동 입력 안내)
      onProgress && onProgress(++i, hs.length, h.name);
      const [range, interval] = rangeFor(firstOf(h.code));
      const sym = A.yahooSymbol(h.code, h.market);
      const tryOne = async (s) => parseChart(await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=${range}&interval=${interval}`));
      let q = await tryOne(sym), used = sym;
      if (!q && h.market === '국내' && !(A.priceOf(h.code) || {}).sym) { used = h.code + '.KQ'; q = await tryOne(used); }
      if (q && q.price) {
        const cur = A.state.prices[h.code] || {};
        A.state.prices[h.code] = { ...cur, price: q.price, prev: q.prev || q.price, history: q.history, manual: false, at: new Date().toISOString(), sym: cur.sym || (used !== sym ? used : undefined) };
        ok++; fails = 0;
      } else fails++;
    }
    if (ok) A.state.updated = new Date().toISOString();
    A.saveQuiet();
    return { ok, total: hs.length };
  };

  A.refreshAll = async (onProgress) => {
    const fromFile = await A.loadMarketJson();
    const fx = await A.refreshFx();
    const q = await A.refreshQuotes(onProgress);
    return { fromFile, fx, ...q };
  };

  // Actions 용 tickers.json 내용
  A.tickersJson = () => {
    const hs = A.holdings();
    return JSON.stringify({
      currencies: [...new Set(A.state.settings.markets.map((m) => m.currency).filter((c) => c !== 'KRW'))],
      symbols: hs.map((h) => ({ code: h.code, sym: A.yahooSymbol(h.code, h.market) })),
      since: A.firstDate(),
    }, null, 2);
  };
})();
