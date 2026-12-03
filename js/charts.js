/* 자산랜드 charts: 의존성 없는 SVG 차트 */
(function () {
  const A = window.A;
  const C = A.COLORS = ['#6aa8ff', '#ff6fa5', '#b388ff', '#ffb36b', '#7ed6a8', '#ee4259', '#ffd166', '#5ec8d8', '#c9a9b8'];

  const niceMax = (v) => {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  };
  const short = (n) => {
    const a = Math.abs(n);
    if (a >= 1e8) return (n / 1e8).toFixed(a >= 1e9 ? 0 : 1) + '억';
    if (a >= 1e4) return Math.round(n / 1e4).toLocaleString() + '만';
    return Math.round(n).toLocaleString();
  };
  A.short = short;

  /* 선/영역 차트 — xs: 날짜 문자열 배열, series: [{name,color,ys,type:'line'|'area'}] */
  A.lineChart = (host, { xs, series, stacked = false, height = 230, fmt = (v) => A.krw(v), extra }) => {
    host.innerHTML = '';
    if (!xs.length) { host.innerHTML = '<div class="empty">표시할 데이터가 없어요</div>'; return; }
    const W = Math.max(300, host.clientWidth || 600), H = height;
    const pad = { l: 46, r: 12, t: 12, b: 24 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const n = xs.length;
    const X = (i) => pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);

    // 누적
    let stack = series.map((s) => s.ys.slice());
    if (stacked) for (let k = 1; k < stack.length; k++) stack[k] = stack[k].map((v, i) => v + stack[k - 1][i]);
    const all = stacked ? stack[stack.length - 1] : [].concat(...series.map((s) => s.ys));
    let mx = niceMax(Math.max(...all, 0)), mn = Math.min(...(stacked ? [0] : all), 0);
    if (mn < 0) mn = -niceMax(-mn);
    const Y = (v) => pad.t + ih - ((v - mn) / (mx - mn || 1)) * ih;

    let g = '';
    for (let t = 0; t <= 4; t++) {
      const v = mn + ((mx - mn) * t) / 4, y = Y(v);
      g += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}"/><text class="ax" x="${pad.l - 6}" y="${y + 3}" text-anchor="end">${short(v)}</text>`;
    }
    const ticks = Math.min(6, n);
    for (let t = 0; t < ticks; t++) {
      const i = ticks === 1 ? 0 : Math.round((t / (ticks - 1)) * (n - 1));
      g += `<text class="ax" x="${X(i)}" y="${H - 6}" text-anchor="${t === 0 ? 'start' : t === ticks - 1 ? 'end' : 'middle'}">${xs[i].slice(2, 7).replace('-', '.')}</text>`;
    }
    let body = '';
    for (let k = series.length - 1; k >= 0; k--) {
      const s = series[k], ys = stack[k];
      const pts = ys.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`);
      const area = s.type === 'area' || stacked;
      if (area) {
        const base = stacked && k > 0 ? stack[k - 1].map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).reverse() : [`${X(n - 1)},${Y(Math.max(mn, 0))}`, `${X(0)},${Y(Math.max(mn, 0))}`];
        body += `<polygon points="${pts.join(' ')} ${base.join(' ')}" fill="${s.color}" fill-opacity="${stacked ? 0.85 : 0.18}"/>`;
      }
      if (!stacked || k === series.length - 1) body += `<polyline points="${pts.join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`;
      if (n === 1) body += `<circle cx="${X(0)}" cy="${Y(ys[0])}" r="4" fill="${s.color}"/>`;
    }
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${g}${body}<line class="cross" y1="${pad.t}" y2="${pad.t + ih}" x1="0" x2="0" style="display:none"/></svg><div class="tip" style="display:none"></div>`;
    const svg = host.firstChild, cross = svg.querySelector('.cross'), tip = host.querySelector('.tip');
    const move = (e) => {
      const r = svg.getBoundingClientRect(); const px = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) * (W / r.width);
      let i = Math.round(((px - pad.l) / iw) * (n - 1)); i = Math.max(0, Math.min(n - 1, i));
      cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.style.display = '';
      let html = `<b>${xs[i]}</b>`;
      if (stacked) html += `<div>합계 <b>${fmt(stack[stack.length - 1][i])}</b></div>`;
      series.forEach((s) => (html += `<div><i style="background:${s.color}"></i>${A.esc(s.name)} ${fmt(s.ys[i])}</div>`));
      if (extra) html += extra(i);
      tip.innerHTML = html; tip.style.display = '';
      const left = X(i) * (r.width / W);
      tip.style.left = Math.min(Math.max(left + 10, 0), r.width - tip.offsetWidth - 4) + 'px';
    };
    svg.addEventListener('mousemove', move); svg.addEventListener('touchmove', move, { passive: true });
    svg.addEventListener('mouseleave', () => { cross.style.display = 'none'; tip.style.display = 'none'; });
  };

  /* 도넛 */
  A.donut = (host, items, { fmt = (v) => A.krw(v) } = {}) => {
    const tot = items.reduce((s, i) => s + i.value, 0);
    if (!tot) { host.innerHTML = '<div class="empty">보유 종목이 없어요</div>'; return; }
    const R = 70, r = 44, cx = 80, cy = 80;
    let a0 = -Math.PI / 2, paths = '';
    items.forEach((it, k) => {
      const frac = it.value / tot, a1 = a0 + frac * Math.PI * 2 - (items.length > 1 ? 0.012 : 0);
      const big = a1 - a0 > Math.PI ? 1 : 0;
      const P = (rad, a) => `${cx + rad * Math.cos(a)},${cy + rad * Math.sin(a)}`;
      if (frac > 0.9999) paths += `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${C[k % C.length]}" stroke-width="${R - r}"/>`;
      else paths += `<path d="M${P(R, a0)} A${R},${R} 0 ${big} 1 ${P(R, a1)} L${P(r, a1)} A${r},${r} 0 ${big} 0 ${P(r, a0)}Z" fill="${C[k % C.length]}"><title>${A.esc(it.label)} ${(frac * 100).toFixed(1)}%</title></path>`;
      a0 += frac * Math.PI * 2;
    });
    host.innerHTML = `<div class="donut"><svg viewBox="0 0 160 160" width="170" height="170">${paths}<text x="80" y="76" text-anchor="middle" class="dn-l">평가총액</text><text x="80" y="94" text-anchor="middle" class="dn-v">${short(tot)}</text></svg>
      <ul class="legend">${items.map((it, k) => `<li><i style="background:${C[k % C.length]}"></i><span>${A.esc(it.label)}</span><b>${((it.value / tot) * 100).toFixed(1)}%</b><em>${fmt(it.value)}</em></li>`).join('')}</ul></div>`;
  };

  /* 스파크라인 (가격 선 / 거래량 막대) */
  A.spark = (vals, { color = '#ff6fa5', type = 'line', w = 120, h = 30 } = {}) => {
    vals = vals.filter((v) => v != null);
    if (vals.length < 2) return '<span class="mute">–</span>';
    const mx = Math.max(...vals), mn = type === 'bar' ? 0 : Math.min(...vals), rg = mx - mn || 1;
    if (type === 'bar') {
      const bw = w / vals.length;
      return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${vals.map((v, i) => `<rect x="${(i * bw).toFixed(1)}" y="${(h - ((v - mn) / rg) * (h - 2) - 1).toFixed(1)}" width="${Math.max(1, bw - 0.6).toFixed(1)}" height="${(((v - mn) / rg) * (h - 2) + 1).toFixed(1)}" fill="${color}"/>`).join('')}</svg>`;
    }
    const pts = vals.map((v, i) => `${((i / (vals.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - mn) / rg) * (h - 4)).toFixed(1)}`).join(' ');
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  };

  /* 가로 막대 (연도별 손익 등) */
  A.bars = (host, items, { fmt = (v) => A.krw(v) } = {}) => {
    if (!items.length) { host.innerHTML = '<div class="empty">데이터가 없어요</div>'; return; }
    const mx = Math.max(...items.map((i) => Math.abs(i.value)), 1);
    host.innerHTML = items.map((i) => `<div class="bar"><span>${A.esc(i.label)}</span><div><i class="${i.value >= 0 ? 'bg-up' : 'bg-down'}" style="width:${(Math.abs(i.value) / mx) * 100}%"></i></div><b class="${A.cls(i.value)}">${fmt(i.value)}</b></div>`).join('');
  };
})();
