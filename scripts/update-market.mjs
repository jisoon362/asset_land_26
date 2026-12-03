// data/tickers.json 의 종목·통화를 Yahoo Finance 에서 읽어 data/market.json 으로 저장
import { readFileSync, writeFileSync } from 'node:fs';

const cfg = JSON.parse(readFileSync('data/tickers.json', 'utf8'));
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; asset-land-bot)' };
const ymd = (t) => new Date(t * 1000 + 9 * 3600e3).toISOString().slice(0, 10); // KST 기준 날짜

function rangeFor(since) {
  const days = (Date.now() - new Date(since || Date.now() - 365 * 864e5)) / 864e5;
  return days <= 360 ? ['1y', '1d'] : days <= 720 ? ['2y', '1d'] : days <= 1800 ? ['5y', '1wk'] : ['max', '1wk'];
}

async function chart(sym, range, interval) {
  for (const host of ['query1', 'query2']) {
    try {
      const r = await fetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=${interval}`, { headers: UA });
      if (!r.ok) continue;
      const j = await r.json();
      const res = j?.chart?.result?.[0];
      if (!res) continue;
      const ts = res.timestamp || [], q = res.indicators?.quote?.[0] || {};
      const history = [];
      ts.forEach((t, i) => { if (q.close?.[i] != null) history.push([ymd(t), +q.close[i].toFixed(4), q.volume?.[i] || 0]); });
      const price = res.meta.regularMarketPrice ?? history.at(-1)?.[1];
      const prev = history.length > 1 ? history.at(-2)[1] : res.meta.chartPreviousClose;
      return { price, prev, history };
    } catch (e) { /* 다음 호스트 */ }
  }
  return null;
}

const [range, interval] = rangeFor(cfg.since);
const out = { updated: new Date().toISOString(), fx: {}, fxHist: {}, quotes: {} };

for (const cur of cfg.currencies || []) {
  const sym = cur === 'USD' ? 'KRW=X' : `${cur}KRW=X`;
  const q = await chart(sym, range, '1d');
  if (q) { out.fx[cur] = +q.price.toFixed(4); out.fxHist[cur] = q.history.map((h) => [h[0], h[1]]); }
  else console.warn('환율 실패', cur);
}
for (const { code, sym } of cfg.symbols || []) {
  let q = await chart(sym, range, interval);
  if (!q && /\.KS$/.test(sym)) q = await chart(sym.replace('.KS', '.KQ'), range, interval);
  if (q) out.quotes[code] = q; else console.warn('시세 실패', code, sym);
}
writeFileSync('data/market.json', JSON.stringify(out));
console.log(`환율 ${Object.keys(out.fx).length}개, 시세 ${Object.keys(out.quotes).length}/${(cfg.symbols || []).length}개 저장`);
