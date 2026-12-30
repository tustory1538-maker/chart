// ═════════ 작도 도구 정의 (KLineChart overlay) ═════════
(() => {
'use strict';
const { registerOverlay } = klinecharts;

// ── 공통 도우미 ──
const stOf = o => (o.extendData && o.extendData.st) || {};
const colOf = o => stOf(o).color || '#2962ff';
const hexA = (hex, a) => { const h = String(hex).replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
const ln = (a, b, styles) => ({ type: 'line', attrs: { coordinates: [a, b] }, ...(styles ? { styles } : {}) });
const dash = (a, b, col) => ln(a, b, { style: 'dashed', dashedValue: [4, 4], size: 1, ...(col ? { color: col } : {}) });
const fillPoly = (pts, o, alpha) => ({ type: 'polygon', ignoreEvent: false, attrs: { coordinates: pts }, styles: { style: 'fill', color: hexA(colOf(o), alpha != null ? alpha : (stOf(o).fill != null ? stOf(o).fill : 0.15)) } });
const lbl = (x, y, text, bg, base = 'bottom', align = 'center', color = '#fff') => ({
  type: 'text', ignoreEvent: true,
  attrs: { x, y, text, align, baseline: base },
  styles: { color, size: 11, weight: 'normal', backgroundColor: bg, borderColor: bg, borderSize: 0, borderRadius: 3, paddingLeft: 5, paddingRight: 5, paddingTop: 2, paddingBottom: 2 }
});
const arrowHead = (from, to, col, size = 9) => {
  const ang = Math.atan2(to.y - from.y, to.x - from.x);
  const p = (a, r) => ({ x: to.x - r * Math.cos(a), y: to.y - r * Math.sin(a) });
  return { type: 'polygon', ignoreEvent: true, attrs: { coordinates: [to, p(ang - 0.45, size), p(ang + 0.45, size)] }, styles: { style: 'fill', color: col } };
};
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
function precisionOf(chart) { const s = chart.getSymbol && chart.getSymbol(); return s && s.pricePrecision != null ? s.pricePrecision : 2; }
const fmtP = (chart, v) => Number(v).toLocaleString('en-US', { minimumFractionDigits: precisionOf(chart), maximumFractionDigits: precisionOf(chart) });
const pct = (a, b) => ((b - a) / a * 100);
const sgn = (v, d = 2) => (v >= 0 ? '+' : '') + v.toFixed(d);
function span(ms) {
  ms = Math.abs(ms);
  const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.round(ms % 36e5 / 6e4);
  const out = [];
  if (d) out.push(d + '일'); if (h) out.push(h + '시간'); if (m && !d) out.push(m + '분');
  return out.join(' ') || '0분';
}
const idxAt = (xAxis, c) => xAxis ? xAxis.convertFromPixel(c.x) : 0;
const barsBetween = (xAxis, c0, c1) => Math.round(idxAt(xAxis, c1) - idxAt(xAxis, c0));
// 점이 주변보다 높은 곳(고점)인지 → 라벨을 위에 붙일지
const isHigh = (c, i) => {
  const prev = c[i - 1], next = c[i + 1];
  if (prev && next) return c[i].y <= Math.min(prev.y, next.y) || (c[i].y < prev.y && c[i].y < next.y) || c[i].y < (prev.y + next.y) / 2;
  if (next) return c[i].y < next.y;
  if (prev) return c[i].y < prev.y;
  return true;
};
const ptLabel = (c, i, text, col) => { const hi = isHigh(c, i); return lbl(c[i].x, c[i].y + (hi ? -6 : 6), text, col, hi ? 'bottom' : 'top'); };


// ── 선 클릭 판정 넓히기 (그려지는 두께는 그대로, 잡히는 범위만): 마우스 6px · 터치 12px ──
const HIT = () => (matchMedia('(pointer: coarse)').matches ? 12 : 6);
(() => {
  const OrigLine = klinecharts.getFigureClass('line'), OrigCircle = klinecharts.getFigureClass('circle');
  const segDist = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
    let t = L2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  };
  if (OrigLine) klinecharts.registerFigure({
    name: 'line',
    checkEventOn: (p, attrs, styles) => {
      const tol = HIT() + ((styles && styles.size) || 1) / 2;
      return [].concat(attrs).some(a => { const c = a.coordinates || []; for (let i = 1; i < c.length; i++) if (segDist(p, c[i - 1], c[i]) <= tol) return true; return false; });
    },
    draw: (ctx, attrs, styles) => new OrigLine({ attrs, styles }).draw(ctx)
  });
  if (OrigCircle) klinecharts.registerFigure({
    name: 'circle',
    checkEventOn: (p, attrs) => [].concat(attrs).some(a => Math.hypot(p.x - a.x, p.y - a.y) <= a.r + HIT() / 2),
    draw: (ctx, attrs, styles) => new OrigCircle({ attrs, styles }).draw(ctx)
  });
})();

// 채워진 면(사각형·피보나치 띠·채널 배경 등)은 클릭을 통과시킴 → 그 위에서도 화면 끌기·Shift 측정 가능. 테두리·선만 잡힘
const AREA_KEEP = /^(arrowMark|flagMark|textTool|callout|priceLabel|priceNote|longPosition|shortPosition|tvMeasure|datePriceRange|priceRange|dateRange|barCount)/;
function passFill(figs) {
  if (!Array.isArray(figs)) return figs;
  const out = [];
  for (const f of figs) {
    if (!f || f.ignoreEvent) { out.push(f); continue; }
    const st = f.styles && f.styles.style;
    if (f.type === 'polygon' && f.attrs && Array.isArray(f.attrs.coordinates)) {
      out.push({ ...f, ignoreEvent: true });
      if (st === 'stroke' || st === 'stroke_fill') { const P = f.attrs.coordinates; for (let i = 0; i < P.length; i++) out.push({ type: 'line', attrs: { coordinates: [P[i], P[(i + 1) % P.length]] }, styles: { color: 'rgba(0,0,0,0)', size: 1 } }); }
    } else if (f.type === 'rect' && st && st !== 'stroke') out.push({ ...f, ignoreEvent: true });
    else out.push(f);
  }
  return out;
}
const reg = t => {
  if (t.createPointFigures && !AREA_KEEP.test(t.name)) { const f = t.createPointFigures; t = { ...t, createPointFigures: a => passFill(f(a)) }; }
  return registerOverlay(Object.assign({ needDefaultPointFigure: true, needDefaultXAxisFigure: true, needDefaultYAxisFigure: true }, t));
};

// ═════ 공통: 도구 옵션 · 회전 글자 · 정보 상자 ═════
const OPT = (o, k, d) => { const v = (stOf(o).o || {})[k]; return v === undefined ? d : v; };
const FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// 여러 줄 · 회전 · 굵게/기울임 · 배경 상자까지 되는 글자
klinecharts.registerFigure({
  name: 'rtext', checkEventOn: () => false,
  draw: (ctx, a, s) => {
    const lines = String(a.text || '').split('\n'), size = +s.size || 14, lh = Math.round(size * 1.3), pad = s.bg ? 5 : 0;
    ctx.save(); ctx.translate(a.x, a.y); if (a.angle) ctx.rotate(a.angle);
    ctx.font = `${s.italic ? 'italic ' : ''}${s.bold ? 'bold ' : ''}${size}px ${FONT}`;
    const w = Math.max(...lines.map(t => ctx.measureText(t).width)), h = lh * lines.length;
    const left = a.align === 'right' ? -w : a.align === 'center' ? -w / 2 : 0;
    const top = a.baseline === 'bottom' ? -h : a.baseline === 'middle' ? -h / 2 : 0;
    if (s.bg) { ctx.fillStyle = s.bg; rr(ctx, left - pad, top - pad, w + pad * 2, h + pad * 2, 4); ctx.fill(); if (s.border) { ctx.strokeStyle = s.border; ctx.lineWidth = 1; ctx.stroke(); } }
    ctx.fillStyle = s.color || '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    lines.forEach((t, i) => { const lw = ctx.measureText(t).width, lx = a.align === 'right' ? -lw : a.align === 'center' ? -lw / 2 : 0; ctx.fillText(t, lx, top + lh * i + lh / 2); });
    ctx.restore();
  }
});
// 정보 상자: 글자 길이에 맞춰 크기가 정해지는 색 상자 (측정·통계용)
klinecharts.registerFigure({
  name: 'infoBox', checkEventOn: () => false,
  draw: (ctx, a, s) => {
    const lines = a.lines || [], size = +s.size || 12, lh = Math.round(size * 1.42);
    ctx.save(); ctx.font = `${size}px ${FONT}`;
    const w = Math.max(...lines.map(t => ctx.measureText(t).width)) + 16, h = lines.length * lh + 8;
    let x = a.x - w / 2; if (a.maxX) x = Math.min(Math.max(4, x), a.maxX - w - 4);
    let y = a.anchor === 'bottom' ? a.y - h : a.y;
    if (a.maxY) { if (y < 2) y = a.alt != null ? a.alt : 2; if (y + h > a.maxY - 2) y = a.maxY - h - 2; }
    ctx.fillStyle = s.bg; rr(ctx, x, y, w, h, 4); ctx.fill();
    ctx.fillStyle = s.color || '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach((t, i) => ctx.fillText(t, x + w / 2, y + 4 + lh * i + lh / 2));
    ctx.restore();
  }
});
klinecharts.registerFigure({
  name: 'ellipse2', checkEventOn: (p, a) => { const dx = (p.x - a.x) / (a.rx || 1), dy = (p.y - a.y) / (a.ry || 1); return Math.abs(Math.sqrt(dx * dx + dy * dy) - 1) * ((a.rx + a.ry) / 2 || 1) < 6; }, // 테두리만
  draw: (ctx, a, s) => {
    ctx.save(); ctx.beginPath(); ctx.ellipse(a.x, a.y, Math.max(1, a.rx), Math.max(1, a.ry), 0, 0, Math.PI * 2);
    if (s.fill) { ctx.fillStyle = s.fill; ctx.fill(); }
    if (s.color) { ctx.strokeStyle = s.color; ctx.lineWidth = s.size || 1; ctx.setLineDash(s.dash || []); ctx.stroke(); }
    ctx.restore();
  }
});
const txtStyle = (o, def = {}) => ({ color: OPT(o, 'textColor', '') || def.color || colOf(o), size: +OPT(o, 'fontSize', def.size || 14), bold: OPT(o, 'bold', false), italic: OPT(o, 'italic', false), bg: def.bg, border: def.border });
const rtext = (x, y, text, style, align = 'center', baseline = 'bottom', angle = 0) => ({ type: 'rtext', ignoreEvent: true, attrs: { x, y, text, align, baseline, angle }, styles: style });
const infoBox = (x, y, lines, bg, anchor, bounding, alt) => ({ type: 'infoBox', ignoreEvent: true, attrs: { x, y, lines, anchor, maxX: bounding && bounding.width, maxY: bounding && bounding.height, alt }, styles: { bg, color: '#fff', size: 12 } });
const lineStyleOf = o => { const st = stOf(o), s = st.line || (st.dashed ? 'dashed' : 'solid'); return s === 'solid' ? { style: 'solid' } : { style: 'dashed', dashedValue: s === 'dotted' ? [2, 3] : [6, 4] }; };
// 두 점을 지나는 직선을 화면 끝까지 늘린 점
const extendPt = (a, b, M = 6000) => { const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1; return { x: b.x + dx / len * M, y: b.y + dy / len * M }; };
// 선 따라 놓는 글자 (트뷰처럼 선 각도대로 기울고, 위/아래·왼쪽/가운데/오른쪽 배치)
function lineText(o, a, b, defH = 'center', defV = 'top') {
  const t = OPT(o, 'text', ''); if (!t) return [];
  if (a.x > b.x) [a, b] = [b, a];
  const ang = Math.atan2(b.y - a.y, b.x - a.x), H = OPT(o, 'textH', defH), V = OPT(o, 'textV', defV);
  const p = H === 'left' ? a : H === 'right' ? b : mid(a, b), off = V === 'top' ? -4 : V === 'bottom' ? 4 : 0;
  return [rtext(p.x - Math.sin(ang) * off, p.y + Math.cos(ang) * off, t, txtStyle(o), H === 'left' ? 'left' : H === 'right' ? 'right' : 'center', V === 'top' ? 'bottom' : V === 'bottom' ? 'top' : 'middle', ang)];
}

// ═════ 선 ═════
reg({ // 정보선
  name: 'infoLine', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o, chart, xAxis }) => {
    if (c.length < 2) return [];
    const [p0, p1] = o.points, col = colOf(o);
    const ang = Math.atan2(-(c[1].y - c[0].y), c[1].x - c[0].x) * 180 / Math.PI;
    const t1 = `${sgn(p1.value - p0.value, precisionOf(chart))} (${sgn(pct(p0.value, p1.value))}%)`;
    const t2 = `${barsBetween(xAxis, c[0], c[1])}봉, ${span((p1.timestamp || 0) - (p0.timestamp || 0))}, ${ang.toFixed(1)}°`;
    const up = c[1].y < c[0].y;
    return [ln(c[0], c[1]),
      lbl(c[1].x + 8, c[1].y + (up ? -20 : 4), t1, col, 'top', 'left'),
      lbl(c[1].x + 8, c[1].y + (up ? -2 : 22), t2, col, 'top', 'left')];
  }
});
reg({ // 추세 각도
  name: 'trendAngle', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const col = colOf(o);
    const ang = Math.atan2(-(c[1].y - c[0].y), c[1].x - c[0].x);
    const r = 40, dir = c[1].x >= c[0].x ? 1 : -1;
    return [ln(c[0], c[1]), dash(c[0], { x: c[0].x + dir * (r + 30), y: c[0].y }),
      { type: 'arc', ignoreEvent: true, attrs: { x: c[0].x, y: c[0].y, r, startAngle: Math.min(0, -ang), endAngle: Math.max(0, -ang) }, styles: { color: col, size: 1, style: 'solid' } },
      lbl(c[0].x + dir * (r + 34), c[0].y, `${(ang * 180 / Math.PI).toFixed(2)}°`, col, 'middle', dir > 0 ? 'left' : 'right')];
  }
});
reg({ // 화살표 선
  name: 'arrowLine', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o }) => c.length < 2 ? [] : [ln(c[0], c[1]), arrowHead(c[0], c[1], colOf(o), 8 + 2 * (stOf(o).size || 1))]
});
reg({ // 크로스 라인
  name: 'crossLine', totalStep: 2,
  createPointFigures: ({ coordinates: c, bounding }) => c.length < 1 ? [] : [
    ln({ x: 0, y: c[0].y }, { x: bounding.width, y: c[0].y }),
    ln({ x: c[0].x, y: 0 }, { x: c[0].x, y: bounding.height })]
});

// ═════ 채널 ═════
reg({ // 평행 채널
  name: 'parallelChannel', totalStep: 4,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const figs = [ln(c[0], c[1])];
    if (c.length < 3) return figs;
    const slope = (c[1].y - c[0].y) / ((c[1].x - c[0].x) || 1e-9);
    const dy = c[2].y - (c[0].y + slope * (c[2].x - c[0].x));
    const a = { x: c[0].x, y: c[0].y + dy }, b = { x: c[1].x, y: c[1].y + dy };
    figs.unshift(fillPoly([c[0], c[1], b, a], o));
    figs.push(ln(a, b), dash(mid(c[0], a), mid(c[1], b), colOf(o)));
    return figs;
  },
  performEventMoveForDrawing: () => {}
});
reg({ // 회귀 추세 (선형회귀 ± 2 표준편차)
  name: 'regressionTrend', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o, chart, xAxis, yAxis }) => {
    if (c.length < 2 || !xAxis || !yAxis) return [];
    const list = chart.getDataList();
    const a0 = Math.round(xAxis.convertFromPixel(c[0].x)), a1 = Math.round(xAxis.convertFromPixel(c[1].x));
    let i0 = Math.min(a0, a1), i1 = Math.max(a0, a1);
    i0 = Math.max(0, i0); i1 = Math.min(list.length - 1, i1);
    if (i1 - i0 < 2) return [dash(c[0], c[1], colOf(o))];
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = i0; i <= i1; i++) { const y = list[i].close; n++; sx += i; sy += y; sxx += i * i; sxy += i * y; }
    const b = (n * sxy - sx * sy) / ((n * sxx - sx * sx) || 1e-9), a = (sy - b * sx) / n;
    let ss = 0; for (let i = i0; i <= i1; i++) { const r = list[i].close - (a + b * i); ss += r * r; }
    const sd = Math.sqrt(ss / n), k = 2;
    const P = (i, off) => ({ x: xAxis.convertToPixel(i), y: yAxis.convertToPixel(a + b * i + off) });
    const u0 = P(i0, k * sd), u1 = P(i1, k * sd), d0 = P(i0, -k * sd), d1 = P(i1, -k * sd);
    return [fillPoly([u0, u1, d1, d0], o), ln(u0, u1), ln(d0, d1), dash(P(i0, 0), P(i1, 0), colOf(o))];
  }
});
reg({ // 평탄 상단/하단
  name: 'flatTopBottom', totalStep: 4,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const figs = [ln(c[0], c[1])];
    if (c.length < 3) return figs;
    const a = { x: c[0].x, y: c[2].y }, b = { x: c[1].x, y: c[2].y };
    figs.unshift(fillPoly([c[0], c[1], b, a], o));
    figs.push(ln(a, b));
    return figs;
  }
});
reg({ // 분리 채널
  name: 'disjointChannel', totalStep: 4,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const figs = [ln(c[0], c[1])];
    if (c.length < 3) return figs;
    const a = { x: c[0].x, y: c[2].y }, b = { x: c[1].x, y: c[2].y - (c[1].y - c[0].y) };
    figs.unshift(fillPoly([c[0], c[1], b, a], o));
    figs.push(ln(a, b));
    return figs;
  }
});

// ═════ 패턴 (여러 점을 잇는 도형) ═════
// ratios: [점i, 점j(점선), [분자 a,b], [분모 c,d]] → |v[a]-v[b]| / |v[c]-v[d]|
function wave(name, n, labels, opt = {}) {
  reg({
    name, totalStep: n + 1, needDefaultXAxisFigure: false,
    createPointFigures: ({ coordinates: c, overlay: o }) => {
      const col = colOf(o), v = o.points.map(p => p.value), figs = [];
      (opt.fills || []).forEach(f => { if (f.every(i => c[i])) figs.push(fillPoly(f.map(i => c[i]), o)); });
      if (opt.closedFill && c.length >= 3) figs.push(fillPoly(c, o));
      for (let i = 0; i < c.length - 1; i++) figs.push(ln(c[i], c[i + 1]));
      (opt.ratios || []).forEach(([i, j, [a, b], [cc, d]]) => {
        if (!c[i] || !c[j] || [a, b, cc, d].some(k => v[k] == null || !c[k])) return;
        figs.push(dash(c[i], c[j], col));
        const den = Math.abs(v[cc] - v[d]);
        if (den > 0) { const m = mid(c[i], c[j]); figs.push(lbl(m.x, m.y, (Math.abs(v[a] - v[b]) / den).toFixed(3), hexA(col, 0.85), 'middle')); }
      });
      if (opt.extra) figs.push(...opt.extra(c, o, col));
      c.forEach((_, i) => { if (labels[i]) figs.push(ptLabel(c, i, labels[i], col)); });
      return figs;
    }
  });
}
wave('xabcd', 5, ['X', 'A', 'B', 'C', 'D'], { fills: [[0, 1, 2], [2, 3, 4]], ratios: [[0, 2, [1, 2], [0, 1]], [1, 3, [2, 3], [1, 2]], [2, 4, [3, 4], [2, 3]], [0, 4, [1, 4], [0, 1]]] });
wave('cypher', 5, ['X', 'A', 'B', 'C', 'D'], { fills: [[0, 1, 2], [2, 3, 4]], ratios: [[0, 2, [1, 2], [0, 1]], [1, 3, [2, 3], [0, 1]], [0, 4, [3, 4], [0, 3]]] });
wave('abcd', 4, ['A', 'B', 'C', 'D'], { ratios: [[0, 2, [1, 2], [0, 1]], [1, 3, [2, 3], [1, 2]]] });
wave('trianglePattern', 4, ['A', 'B', 'C', 'D'], { fills: [[0, 1, 2], [1, 2, 3]] });
wave('threeDrives', 7, ['', '드라이브1', 'A', '드라이브2', 'B', '드라이브3', ''], {
  ratios: [[1, 3, [2, 3], [1, 2]], [3, 5, [4, 5], [3, 4]], [2, 4, [3, 4], [2, 3]]]
});
wave('headShoulders', 7, ['', '왼쪽 어깨', '', '머리', '', '오른쪽 어깨', ''], {
  closedFill: true,
  extra: (c, o, col) => {
    if (!c[2] || !c[4]) return [];
    const s = (c[4].y - c[2].y) / ((c[4].x - c[2].x) || 1e-9);
    const x0 = c[0].x, x1 = (c[6] || c[4]).x;
    return [ln({ x: x0, y: c[2].y + s * (x0 - c[2].x) }, { x: x1, y: c[2].y + s * (x1 - c[2].x) }, { style: 'dashed', dashedValue: [6, 4], color: col, size: 1 }),
      lbl((x0 + x1) / 2, c[2].y + s * ((x0 + x1) / 2 - c[2].x) + 4, '넥라인', hexA(col, 0.85), 'top')];
  }
});
wave('elliottImpulse', 6, ['(0)', '(1)', '(2)', '(3)', '(4)', '(5)']);
wave('elliottCorrection', 4, ['(0)', '(A)', '(B)', '(C)']);
wave('elliottTriangle', 6, ['(0)', '(A)', '(B)', '(C)', '(D)', '(E)']);
wave('elliottDoubleCombo', 4, ['(0)', '(W)', '(X)', '(Y)']);
wave('elliottTripleCombo', 6, ['(0)', '(W)', '(X)', '(Y)', '(X)', '(Z)']);

// ═════ 예측·측정 ═════
reg({ // 예측
  name: 'forecast', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o, chart, xAxis }) => {
    if (c.length < 2) return [];
    const [p0, p1] = o.points, col = colOf(o), up = p1.value >= p0.value;
    const bg = up ? '#089981' : '#f23645';
    return [ln(c[0], c[1], { style: 'dashed', dashedValue: [6, 4] }), arrowHead(c[0], c[1], col),
      { type: 'circle', attrs: { x: c[0].x, y: c[0].y, r: 4 }, styles: { style: 'fill', color: col } },
      lbl(c[1].x, c[1].y + (up ? -10 : 10), `${sgn(pct(p0.value, p1.value))}%  ${fmtP(chart, p1.value)}`, bg, up ? 'bottom' : 'top'),
      lbl(c[1].x, c[1].y + (up ? -30 : 30), `${barsBetween(xAxis, c[0], c[1])}봉 · ${span((p1.timestamp || 0) - (p0.timestamp || 0))}`, hexA(col, 0.9), up ? 'bottom' : 'top')];
  }
});
function rangeTool(name, kind) {
  reg({
    name, totalStep: 3,
    createPointFigures: ({ coordinates: c, overlay: o, chart, xAxis }) => {
      if (c.length < 2) return [];
      const [p0, p1] = o.points, col = colOf(o);
      const x0 = Math.min(c[0].x, c[1].x), x1 = Math.max(c[0].x, c[1].x), y0 = Math.min(c[0].y, c[1].y), y1 = Math.max(c[0].y, c[1].y);
      const figs = [fillPoly([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], o)];
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      const texts = [];
      if (kind !== 'date') {
        figs.push(ln(c[0].y === y0 ? { x: x0, y: y0 } : { x: x0, y: y1 }, c[0].y === y0 ? { x: x1, y: y0 } : { x: x1, y: y1 }, { size: 1 }));
        figs.push(ln({ x: mx, y: c[0].y }, { x: mx, y: c[1].y }), arrowHead({ x: mx, y: c[0].y }, { x: mx, y: c[1].y }, col, 8));
        texts.push(`${sgn(p1.value - p0.value, precisionOf(chart))} (${sgn(pct(p0.value, p1.value))}%)`);
      }
      if (kind !== 'price') {
        figs.push(ln({ x: c[0].x, y: my }, { x: c[1].x, y: my }), arrowHead({ x: c[0].x, y: my }, { x: c[1].x, y: my }, col, 8));
        texts.push(`${barsBetween(xAxis, c[0], c[1])}봉, ${span((p1.timestamp || 0) - (p0.timestamp || 0))}`);
      }
      const down = c[1].y > c[0].y;
      const ty = kind === 'date' ? y1 + 6 : (down ? y1 + 6 : y0 - 6);
      const base = kind === 'date' || down ? 'top' : 'bottom';
      if (texts.length === 2) { figs.push(lbl(mx, ty, texts[0], col, base)); figs.push(lbl(mx, ty + (base === 'top' ? 20 : -20), texts[1], col, base)); }
      else figs.push(lbl(mx, ty, texts[0], col, base));
      return figs;
    }
  });
}
rangeTool('priceRange', 'price');
rangeTool('dateRange', 'date');

// ═════ 측정 (트뷰의 Shift+클릭 / 날짜·가격 범위와 같은 모양) ═════
// 오르면 파랑, 내리면 빨강 상자 + 가운데 화살표 + 정보 상자 (가격 변화·%·틱 / 봉 수·시간 / 거래량)
const textW = t => [...t].reduce((w, ch) => w + (ch.charCodeAt(0) > 255 ? 11.5 : 6.7), 0);
const fmtVol = v => v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(2) + 'K' : v.toFixed(2);
function measureFigs({ coordinates: c, overlay: o, chart, xAxis, bounding }) {
  if (c.length < 2) return [];
  const [p0, p1] = o.points, up = (p1.value ?? 0) >= (p0.value ?? 0), col = up ? '#2962FF' : '#F23645';
  const x0 = Math.min(c[0].x, c[1].x), x1 = Math.max(c[0].x, c[1].x), y0 = Math.min(c[0].y, c[1].y), y1 = Math.max(c[0].y, c[1].y);
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const figs = [
    { type: 'polygon', attrs: { coordinates: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] }, styles: { style: 'fill', color: hexA(col, 0.2) } },
    ln({ x: mx, y: c[0].y }, { x: mx, y: c[1].y }, { color: col, size: 1 }), arrowHead({ x: mx, y: c[0].y }, { x: mx, y: c[1].y }, col, 7),
    ln({ x: c[0].x, y: my }, { x: c[1].x, y: my }, { color: col, size: 1 }), arrowHead({ x: c[0].x, y: my }, { x: c[1].x, y: my }, col, 7)
  ];
  const pp = precisionOf(chart), diff = p1.value - p0.value, ticks = Math.round(diff * Math.pow(10, pp));
  const i0 = Math.round(idxAt(xAxis, c[0])), i1 = Math.round(idxAt(xAxis, c[1]));
  const list = chart.getDataList(); let vol = 0;
  for (let i = Math.max(0, Math.min(i0, i1)); i <= Math.min(list.length - 1, Math.max(i0, i1)); i++) vol += list[i].volume || 0;
  const lines = [
    `${sgn(diff, pp)} (${sgn(pct(p0.value, p1.value))}%) ${ticks > 0 ? '+' : ''}${ticks.toLocaleString('en-US')}`,
    `${i1 - i0}봉, ${span((p1.timestamp || 0) - (p0.timestamp || 0))}`,
    `거래량 ${fmtVol(vol)}`
  ];
  const w = Math.max(...lines.map(textW)) + 16, h = lines.length * 17 + 8;
  let bx = Math.min(Math.max(4, mx - w / 2), bounding.width - w - 4), by = up ? y0 - h - 8 : y1 + 8;
  if (by < 2) by = y1 + 8; if (by + h > bounding.height - 2) by = Math.max(2, y0 - h - 8);
  figs.push({ type: 'rect', ignoreEvent: true, attrs: { x: bx, y: by, width: w, height: h }, styles: { style: 'fill', color: col, borderRadius: 4 } });
  lines.forEach((t, i) => figs.push({ type: 'text', ignoreEvent: true, attrs: { x: bx + w / 2, y: by + 4 + i * 17, text: t, align: 'center', baseline: 'top' },
    styles: { color: '#ffffff', size: 12, backgroundColor: 'transparent', borderSize: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 } }));
  return figs;
}
reg({ name: 'datePriceRange', totalStep: 3, createPointFigures: measureFigs });
registerOverlay({ name: 'tvMeasure', totalStep: 3, needDefaultPointFigure: false, needDefaultXAxisFigure: true, needDefaultYAxisFigure: true, createPointFigures: measureFigs });

// ═════ 피보나치 되돌림 (트뷰 기본값·설정 그대로) ═════
// 첫 점 = 1, 둘째 점 = 0. 레벨마다 켜기/값/색, 배경, 가격·레벨 표시, 라벨 위치, 좌우 연장, 뒤집기
const FIB_LEVELS = [
  [0, '#787B86', 1], [0.236, '#F23645', 1], [0.382, '#FF9800', 1], [0.5, '#4CAF50', 1], [0.618, '#089981', 1], [0.786, '#00BCD4', 1],
  [1, '#787B86', 1], [1.618, '#2962FF', 1], [2.618, '#F23645', 1], [3.618, '#9C27B0', 1], [4.236, '#E91E63', 1],
  [0.65, '#089981', 0], [1.272, '#FF9800', 0], [1.414, '#F23645', 0], [2, '#089981', 0], [2.272, '#FF9800', 0], [2.414, '#4CAF50', 0],
  [3, '#00BCD4', 0], [3.272, '#787B86', 0], [3.414, '#2962FF', 0], [4, '#F23645', 0], [4.272, '#9C27B0', 0], [4.618, '#FF9800', 0], [4.764, '#089981', 0]
].map(([v, c, on]) => ({ v, c, on: !!on }));
const FIB_DEF = {
  levels: FIB_LEVELS, trend: true, trendColor: '#787B86', lineSize: 1, lineStyle: 'solid',
  extL: false, extR: false, reverse: false, prices: true, showLevels: true, pct: false,
  labelH: 'left', labelV: 'middle', bg: true, bgA: 0.15, font: 12, oneColor: ''
};
const fibOf = o => { const f = stOf(o).fib; return f ? { ...FIB_DEF, ...f, levels: f.levels || FIB_DEF.levels } : FIB_DEF; };
const trimL = v => String(+(+v).toFixed(4));
reg({
  name: 'fibonacciLine', totalStep: 3, needDefaultPointFigure: true, needDefaultXAxisFigure: true, needDefaultYAxisFigure: true,
  createPointFigures: ({ coordinates: c, overlay: o, chart, yAxis, bounding }) => {
    if (c.length < 2 || !yAxis) return [];
    const F = fibOf(o), [p0, p1] = o.points, figs = [];
    const a = F.reverse ? p0.value : p1.value, b = F.reverse ? p1.value : p0.value; // 레벨 0 → a, 레벨 1 → b
    const x0 = F.extL ? 0 : Math.min(c[0].x, c[1].x), x1 = F.extR ? bounding.width : Math.max(c[0].x, c[1].x);
    const lv = F.levels.filter(l => l.on && l.v !== '' && !isNaN(+l.v)).map(l => ({ ...l, v: +l.v, col: F.oneColor || l.c, price: a + (b - a) * +l.v }))
      .map(l => ({ ...l, y: yAxis.convertToPixel(l.price) })).sort((m, n) => m.v - n.v);
    const ds = F.lineStyle === 'solid' ? {} : { style: 'dashed', dashedValue: F.lineStyle === 'dotted' ? [2, 3] : [6, 4] };
    if (F.bg) for (let i = 0; i + 1 < lv.length; i++) {
      const u = lv[i], d = lv[i + 1];
      figs.push({ type: 'polygon', attrs: { coordinates: [{ x: x0, y: u.y }, { x: x1, y: u.y }, { x: x1, y: d.y }, { x: x0, y: d.y }] }, styles: { style: 'fill', color: hexA(d.col, F.bgA) } });
    }
    const pp = precisionOf(chart), fs = +F.font || 12;
    for (const l of lv) {
      figs.push(ln({ x: x0, y: l.y }, { x: x1, y: l.y }, { color: l.col, size: +F.lineSize || 1, ...ds }));
      const parts = [];
      if (F.showLevels) parts.push(F.pct ? trimL(l.v * 100) + '%' : trimL(l.v));
      if (F.prices) parts.push(`(${Number(l.price).toLocaleString('en-US', { minimumFractionDigits: pp, maximumFractionDigits: pp })})`);
      if (!parts.length) continue;
      const tx = F.labelH === 'right' ? x1 + (F.extR ? -4 : 4) : F.labelH === 'center' ? (x0 + x1) / 2 : x0 + (F.extL ? 4 : -4);
      const align = F.labelH === 'right' ? (F.extR ? 'right' : 'left') : F.labelH === 'center' ? 'center' : (F.extL ? 'left' : 'right');
      figs.push({ type: 'text', ignoreEvent: true, attrs: { x: tx, y: l.y + (F.labelV === 'top' ? -2 : F.labelV === 'bottom' ? 2 : 0), text: parts.join(''), align, baseline: F.labelV === 'top' ? 'bottom' : F.labelV === 'bottom' ? 'top' : 'middle' },
        styles: { color: l.col, size: fs, backgroundColor: 'transparent', borderSize: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 } });
    }
    if (F.trend) figs.push(ln(c[0], c[1], { color: F.trendColor, size: 1, style: 'dashed', dashedValue: [4, 4] }));
    return figs;
  }
});

// 롱/숏 포지션: 진입 → 목표 → 손절
const position = (name, isLong) => ({
  name, totalStep: 4, needDefaultPointFigure: true, needDefaultXAxisFigure: false, needDefaultYAxisFigure: true,
  createPointFigures: ({ coordinates: c, overlay }) => {
    if (c.length < 2) return [];
    const p = overlay.points;
    const entry = p[0].value, target = p[1].value;
    let stop, yStop;
    if (c.length >= 3 && p[2] && p[2].value != null) { stop = p[2].value; yStop = c[2].y; }
    else { stop = entry - (target - entry) / 2; yStop = c[0].y + (c[0].y - c[1].y) / 2; }
    const x = Math.min(c[0].x, c[1].x), w = Math.max(Math.abs(c[1].x - c[0].x), 2);
    const box = (y1, y2, col) => ({ type: 'polygon', attrs: { coordinates: [{ x, y: y1 }, { x: x + w, y: y1 }, { x: x + w, y: y2 }, { x, y: y2 }] }, styles: { style: 'fill', color: col } });
    const rr = Math.abs(target - entry) / Math.max(Math.abs(entry - stop), 1e-12);
    const goodUp = c[1].y < c[0].y;
    return [
      box(c[0].y, c[1].y, 'rgba(38,166,154,0.22)'),
      box(c[0].y, yStop, 'rgba(239,83,80,0.22)'),
      { type: 'line', attrs: { coordinates: [{ x, y: c[0].y }, { x: x + w, y: c[0].y }] }, styles: { color: '#9598a1', size: 1, style: 'solid' } },
      lbl(x + w / 2, c[1].y + (goodUp ? -4 : 4), `목표 ${sgn(pct(entry, target))}%`, '#26a69a', goodUp ? 'bottom' : 'top'),
      lbl(x + w / 2, yStop + (goodUp ? 4 : -4), `손절 ${sgn(pct(entry, stop))}%`, '#ef5350', goodUp ? 'top' : 'bottom'),
      lbl(x + w / 2, c[0].y, `${isLong ? '롱' : '숏'}  손익비 1:${rr.toFixed(2)}`, '#5d606b', 'middle')
    ];
  },
  performEventMoveForDrawing: ({ currentStep, points, performPoint }) => {
    if (currentStep === 3) { performPoint.timestamp = points[0].timestamp; performPoint.dataIndex = points[0].dataIndex; }
  },
  performEventPressedMove: ({ points, performPointIndex, performPoint }) => {
    if (performPointIndex === 2) { performPoint.timestamp = points[0].timestamp; performPoint.dataIndex = points[0].dataIndex; }
    if (performPointIndex === 0 && points[2]) { points[2].timestamp = points[0].timestamp; points[2].dataIndex = points[0].dataIndex; }
  }
});
registerOverlay(position('longPosition', true));
registerOverlay(position('shortPosition', false));

// ═════ 도형 ═════
reg({
  name: 'rectBox', totalStep: 3,
  createPointFigures: ({ coordinates: c }) => c.length < 2 ? [] : [{
    type: 'polygon', attrs: { coordinates: [c[0], { x: c[1].x, y: c[0].y }, c[1], { x: c[0].x, y: c[1].y }] }, styles: { style: 'stroke_fill' }
  }]
});


// ════════════ 트뷰식 도구 (위 기본 정의를 덮어씀) ════════════
// ── Shift 고정: 선은 0·45·90도, 사각형·타원은 정사각형·원 (그리는 중이든 점을 끄는 중이든) ──
function snapHook(kind, maxIdx = 1) {
  return ({ points, performPointIndex: i, performPoint: pt }) => {
    const ctx = window.TOOL_CTX; if (!ctx || !ctx.shift || i == null || i < 0 || i > maxIdx || !pt) return;
    const anchor = points[i === 0 ? 1 : 0]; if (!anchor || anchor === pt || anchor.value == null) return;
    const ch = ctx.chart && ctx.chart(); if (!ch) return;
    const toPx = p => ch.convertToPixel(p.timestamp != null ? { timestamp: p.timestamp, value: p.value } : { dataIndex: p.dataIndex, value: p.value }, { paneId: 'candle_pane' });
    const a = toPx(anchor), b = toPx(pt); if (!a || !b || a.x == null || b.x == null) return;
    let dx = b.x - a.x, dy = b.y - a.y;
    if (kind === 'square') { const d = Math.max(Math.abs(dx), Math.abs(dy)); dx = (dx < 0 ? -1 : 1) * d; dy = (dy < 0 ? -1 : 1) * d; }
    else {
      const k = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
      if (k % 2 === 0) { if (k % 4 === 0) dy = 0; else dx = 0; }
      else { const d = (Math.abs(dx) + Math.abs(dy)) / 2; dx = (dx < 0 ? -1 : 1) * d; dy = (dy < 0 ? -1 : 1) * d; }
    }
    const r = ch.convertFromPixel([{ x: a.x + dx, y: a.y + dy }], { paneId: 'candle_pane' })[0]; if (!r) return;
    if (r.timestamp != null) pt.timestamp = r.timestamp;
    if (r.dataIndex != null) pt.dataIndex = r.dataIndex;
    pt.value = dy === 0 ? anchor.value : r.value;
  };
}
const SNAP = (kind, maxIdx) => ({ performEventMoveForDrawing: snapHook(kind, maxIdx), performEventPressedMove: snapHook(kind, maxIdx) });
// ── 선: 추세선 · 레이 · 확장선 · 정보선 · 추세 각도 · 화살표 선 ──
const TREND_DEF = {
  segment: {}, rayLine: { extR: true }, straightLine: { extL: true, extR: true },
  infoLine: { stats: true }, trendAngle: { stats: true, sPrice: false, sBars: false, sAngle: true, arc: true }, arrowLine: { endR: 'arrow' }
};
const TREND_COMMON = { extL: false, extR: false, middle: false, priceLabels: false, stats: false, sPrice: true, sBars: true, sAngle: true, statsPos: 'right', endL: 'normal', endR: 'normal', arc: false };
function trendFigs(name) {
  return ({ coordinates: c, overlay: o, chart, xAxis, bounding }) => {
    if (c.length < 2) return [];
    const D = { ...TREND_COMMON, ...TREND_DEF[name] }, g = k => OPT(o, k, D[k]);
    const col = colOf(o), size = +(stOf(o).size || 1), a = c[0], b = c[1], figs = [];
    const A = g('extL') ? extendPt(b, a) : a, B = g('extR') ? extendPt(a, b) : b;
    figs.push(ln(A, B));
    if (g('endL') === 'arrow' && !g('extL')) figs.push(arrowHead(b, a, col, 7 + 2 * size));
    if (g('endR') === 'arrow' && !g('extR')) figs.push(arrowHead(a, b, col, 7 + 2 * size));
    if (g('middle')) figs.push({ type: 'circle', ignoreEvent: true, attrs: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: 3.5 }, styles: { style: 'fill', color: col } });
    const [p0, p1] = o.points, pp = precisionOf(chart);
    if (g('priceLabels')) {
      figs.push(lbl(a.x, a.y + (a.y <= b.y ? -8 : 8), fmtP(chart, p0.value), col, a.y <= b.y ? 'bottom' : 'top'));
      figs.push(lbl(b.x, b.y + (b.y < a.y ? -8 : 8), fmtP(chart, p1.value), col, b.y < a.y ? 'bottom' : 'top'));
    }
    const angDeg = Math.atan2(-(b.y - a.y), b.x - a.x) * 180 / Math.PI;
    if (g('arc')) {
      const r = 40, dir = b.x >= a.x ? 1 : -1, ang = angDeg * Math.PI / 180;
      figs.push(dash(a, { x: a.x + dir * (r + 30), y: a.y }),
        { type: 'arc', ignoreEvent: true, attrs: { x: a.x, y: a.y, r, startAngle: Math.min(0, -ang), endAngle: Math.max(0, -ang) }, styles: { color: col, size: 1, style: 'solid' } });
    }
    if (g('stats')) {
      const lines = [];
      if (g('sPrice')) lines.push(`${sgn(p1.value - p0.value, pp)} (${sgn(pct(p0.value, p1.value))}%)`);
      if (g('sBars')) lines.push(`${barsBetween(xAxis, a, b)}봉, ${span((p1.timestamp || 0) - (p0.timestamp || 0))}`);
      if (g('sAngle')) lines.push(`${angDeg.toFixed(2)}°`);
      if (lines.length) {
        const pos = g('statsPos'), at = pos === 'left' ? (a.x <= b.x ? a : b) : pos === 'center' ? mid(a, b) : (a.x <= b.x ? b : a);
        const below = at.y >= Math.min(a.y, b.y) + Math.abs(b.y - a.y) / 2;
        const gap = 10 + (g('priceLabels') ? 24 : 0);
        figs.push(infoBox(at.x, at.y + (below ? gap : -gap), lines, hexA(col, 0.9), below ? 'top' : 'bottom', bounding));
      }
    }
    figs.push(...lineText(o, a, b));
    return figs;
  };
}
Object.keys(TREND_DEF).forEach(n => reg({ name: n, totalStep: 3, createPointFigures: trendFigs(n), ...SNAP('angle') }));

// ── 수평선 · 수평 레이 · 수직선 · 크로스 라인 (가격/시간 표시, 글자) ──
const axisTag = (y, text, col) => [{ type: 'rect', ignoreEvent: true, attrs: { x: 0, y: y - 9, width: 200, height: 18 }, styles: { style: 'fill', color: col } },
  { type: 'text', ignoreEvent: true, attrs: { x: 4, y, text, align: 'left', baseline: 'middle' }, styles: { color: '#fff', size: 11, backgroundColor: 'transparent', borderSize: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 } }];
function hLineFigs(ray) {
  return ({ coordinates: c, overlay: o, bounding }) => {
    if (!c.length) return [];
    const y = c[0].y, x0 = ray ? c[0].x : 0, W = bounding.width, figs = [ln({ x: x0, y }, { x: W, y })];
    const t = OPT(o, 'text', '');
    if (t) {
      const H = OPT(o, 'textH', ray ? 'left' : 'right'), V = OPT(o, 'textV', 'top');
      const x = H === 'left' ? x0 + 6 : H === 'center' ? (x0 + W) / 2 : W - 6;
      figs.push(rtext(x, y + (V === 'top' ? -4 : V === 'bottom' ? 4 : 0), t, txtStyle(o), H === 'left' ? 'left' : H === 'center' ? 'center' : 'right', V === 'top' ? 'bottom' : V === 'bottom' ? 'top' : 'middle'));
    }
    return figs;
  };
}
const hLineAxis = ({ coordinates: c, overlay: o, chart }) => !c.length || !OPT(o, 'showPrice', true) ? [] : axisTag(c[0].y, fmtP(chart, o.points[0].value), colOf(o));
reg({ name: 'horizontalStraightLine', totalStep: 2, needDefaultYAxisFigure: false, needDefaultXAxisFigure: false, createPointFigures: hLineFigs(false), createYAxisFigures: hLineAxis });
reg({ name: 'horizontalRayLine', totalStep: 2, needDefaultYAxisFigure: false, needDefaultXAxisFigure: false, createPointFigures: hLineFigs(true), createYAxisFigures: hLineAxis });
reg({
  name: 'verticalStraightLine', totalStep: 2, needDefaultYAxisFigure: false,
  createPointFigures: ({ coordinates: c, overlay: o, bounding }) => {
    if (!c.length) return [];
    const x = c[0].x, figs = [ln({ x, y: 0 }, { x, y: bounding.height })], t = OPT(o, 'text', '');
    if (t) { const V = OPT(o, 'textV', 'top'); figs.push(rtext(x - 4, V === 'top' ? 8 : V === 'middle' ? bounding.height / 2 : bounding.height - 8, t, txtStyle(o), V === 'top' ? 'right' : V === 'middle' ? 'center' : 'left', 'bottom', -Math.PI / 2)); }
    return figs;
  }
});
reg({
  name: 'crossLine', totalStep: 2,
  createPointFigures: ({ coordinates: c, overlay: o, bounding }) => {
    if (!c.length) return [];
    const figs = [ln({ x: 0, y: c[0].y }, { x: bounding.width, y: c[0].y }), ln({ x: c[0].x, y: 0 }, { x: c[0].x, y: bounding.height })];
    const t = OPT(o, 'text', ''); if (t) figs.push(rtext(c[0].x + 6, c[0].y - 4, t, txtStyle(o), 'left', 'bottom'));
    return figs;
  }
});


// ── 채널 ──
const bgOf = (o, def = 0.15) => OPT(o, 'bg', true) ? hexA(OPT(o, 'bgColor', '') || colOf(o), stOf(o).fill != null ? stOf(o).fill : def) : null;
const polyFill = (pts, color) => ({ type: 'polygon', attrs: { coordinates: pts }, styles: { style: 'fill', color } });
const midStyle = o => ({ color: OPT(o, 'midColor', '') || colOf(o), size: 1, style: 'dashed', dashedValue: [6, 4] });
// 두 평행선(a0-a1, b0-b1)을 옵션대로 좌우 연장 + 배경 + 가운데 선
function channelFigs(o, a0, a1, b0, b1, defMid = true) {
  const eL = OPT(o, 'extL', false), eR = OPT(o, 'extR', false), figs = [];
  const L = (p, q) => [eL ? extendPt(q, p) : p, eR ? extendPt(p, q) : q];
  const [A0, A1] = L(a0, a1), [B0, B1] = L(b0, b1), bg = bgOf(o, 0.1);
  if (bg) figs.push(polyFill([A0, A1, B1, B0], bg));
  figs.push(ln(A0, A1), ln(B0, B1));
  if (OPT(o, 'middle', defMid)) { const [M0, M1] = L(mid(a0, b0), mid(a1, b1)); figs.push(ln(M0, M1, midStyle(o))); }
  figs.push(...lineText(o, a0, a1));
  return figs;
}
reg({
  name: 'parallelChannel', totalStep: 4,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    if (c.length < 3) return [ln(c[0], c[1])];
    const slope = (c[1].y - c[0].y) / ((c[1].x - c[0].x) || 1e-9), dy = c[2].y - (c[0].y + slope * (c[2].x - c[0].x));
    return channelFigs(o, c[0], c[1], { x: c[0].x, y: c[0].y + dy }, { x: c[1].x, y: c[1].y + dy });
  },
  ...SNAP('angle', 1)
});
reg({
  name: 'flatTopBottom', totalStep: 4, ...SNAP('angle', 1),
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    if (c.length < 3) return [ln(c[0], c[1])];
    return channelFigs(o, c[0], c[1], { x: c[0].x, y: c[2].y }, { x: c[1].x, y: c[2].y }, false);
  }
});
reg({
  name: 'disjointChannel', totalStep: 4, ...SNAP('angle', 1),
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    if (c.length < 3) return [ln(c[0], c[1])];
    return channelFigs(o, c[0], c[1], { x: c[0].x, y: c[2].y }, { x: c[1].x, y: c[2].y - (c[1].y - c[0].y) }, false);
  }
});
reg({ // 회귀 추세: 선형회귀 ± 표준편차 (위/아래 편차, 연장, 피어슨 R)
  name: 'regressionTrend', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o, chart, xAxis, yAxis }) => {
    if (c.length < 2 || !xAxis || !yAxis) return [];
    const list = chart.getDataList();
    const a0 = Math.round(xAxis.convertFromPixel(c[0].x)), a1 = Math.round(xAxis.convertFromPixel(c[1].x));
    let i0 = Math.max(0, Math.min(a0, a1)), i1 = Math.min(list.length - 1, Math.max(a0, a1));
    if (i1 - i0 < 2) return [dash(c[0], c[1], colOf(o))];
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
    for (let i = i0; i <= i1; i++) { const y = list[i].close; n++; sx += i; sy += y; sxx += i * i; sxy += i * y; syy += y * y; }
    const b = (n * sxy - sx * sy) / ((n * sxx - sx * sx) || 1e-9), a = (sy - b * sx) / n;
    let ss = 0; for (let i = i0; i <= i1; i++) { const r = list[i].close - (a + b * i); ss += r * r; }
    const sd = Math.sqrt(ss / n), up = +OPT(o, 'devUp', 2), dn = +OPT(o, 'devDn', 2);
    const R = (n * sxy - sx * sy) / Math.sqrt(((n * sxx - sx * sx) * (n * syy - sy * sy)) || 1e-9);
    const iEnd = OPT(o, 'extR', false) ? i1 + Math.max(50, Math.round((i1 - i0))) : i1;
    const P = (i, off) => ({ x: xAxis.convertToPixel(i), y: yAxis.convertToPixel(a + b * i + off) });
    const u0 = P(i0, up * sd), u1 = P(iEnd, up * sd), d0 = P(i0, -dn * sd), d1 = P(iEnd, -dn * sd), m0 = P(i0, 0), m1 = P(iEnd, 0);
    const figs = [], bg = bgOf(o, 0.08), col = colOf(o);
    if (bg) figs.push(polyFill([u0, u1, m1, m0], bg), polyFill([m0, m1, d1, d0], hexA('#F23645', stOf(o).fill != null ? stOf(o).fill : 0.08)));
    if (OPT(o, 'useUp', true)) figs.push(ln(u0, u1));
    if (OPT(o, 'useDn', true)) figs.push(ln(d0, d1));
    figs.push(ln(m0, m1, { color: col, size: 1, style: 'dashed', dashedValue: [6, 4] }));
    if (OPT(o, 'showR', true)) figs.push(lbl(d0.x, d0.y + 6, `R ${R.toFixed(3)}`, hexA(col, 0.85), 'top', 'left'));
    return figs;
  }
});

// ── 도형: 사각형 · 원 · 타원 · 삼각형 ──
function shapeText(o, x0, y0, x1, y1) {
  const t = OPT(o, 'text', ''); if (!t) return [];
  const H = OPT(o, 'textH', 'center'), V = OPT(o, 'textV', 'middle');
  const x = H === 'left' ? Math.min(x0, x1) + 6 : H === 'right' ? Math.max(x0, x1) - 6 : (x0 + x1) / 2;
  const y = V === 'top' ? Math.min(y0, y1) + 4 : V === 'bottom' ? Math.max(y0, y1) - 4 : (y0 + y1) / 2;
  return [rtext(x, y, t, txtStyle(o), H, V === 'top' ? 'top' : V === 'bottom' ? 'bottom' : 'middle')];
}
reg({
  name: 'rectBox', totalStep: 3, ...SNAP('square'),
  createPointFigures: ({ coordinates: c, overlay: o, bounding }) => {
    if (c.length < 2) return [];
    let x0 = Math.min(c[0].x, c[1].x), x1 = Math.max(c[0].x, c[1].x);
    const y0 = Math.min(c[0].y, c[1].y), y1 = Math.max(c[0].y, c[1].y);
    if (OPT(o, 'extL', false)) x0 = 0; if (OPT(o, 'extR', false)) x1 = bounding.width;
    const pts = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], bg = bgOf(o);
    const figs = [];
    if (bg) figs.push(polyFill(pts, bg));
    figs.push({ type: 'polygon', attrs: { coordinates: pts }, styles: { style: 'stroke', borderColor: colOf(o), borderSize: +(stOf(o).size || 1), ...(lineStyleOf(o).style === 'dashed' ? { borderStyle: 'dashed', borderDashedValue: lineStyleOf(o).dashedValue } : {}) } });
    if (OPT(o, 'middle', false)) figs.push(ln({ x: x0, y: (y0 + y1) / 2 }, { x: x1, y: (y0 + y1) / 2 }, midStyle(o)));
    figs.push(...shapeText(o, x0, y0, x1, y1));
    return figs;
  }
});
const ellFig = (o, x, y, rx, ry) => ({ type: 'ellipse2', attrs: { x, y, rx, ry, fill: !!bgOf(o) }, styles: { color: colOf(o), size: +(stOf(o).size || 1), fill: bgOf(o), dash: lineStyleOf(o).dashedValue } });
reg({
  name: 'circleShape', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const r = Math.hypot(c[1].x - c[0].x, c[1].y - c[0].y);
    return [ellFig(o, c[0].x, c[0].y, r, r), ...shapeText(o, c[0].x - r, c[0].y - r, c[0].x + r, c[0].y + r)];
  }
});
reg({
  name: 'ellipseShape', totalStep: 3, ...SNAP('square'),
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const x = (c[0].x + c[1].x) / 2, y = (c[0].y + c[1].y) / 2;
    return [ellFig(o, x, y, Math.abs(c[1].x - c[0].x) / 2, Math.abs(c[1].y - c[0].y) / 2), ...shapeText(o, c[0].x, c[0].y, c[1].x, c[1].y)];
  }
});
reg({
  name: 'triangleShape', totalStep: 4,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    if (c.length < 3) return [ln(c[0], c[1])];
    const bg = bgOf(o), figs = [];
    if (bg) figs.push(polyFill(c, bg));
    figs.push(ln(c[0], c[1]), ln(c[1], c[2]), ln(c[2], c[0]));
    const xs = c.map(p => p.x), ys = c.map(p => p.y);
    figs.push(...shapeText(o, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)));
    return figs;
  }
});


// ── 피보나치 계열 (레벨 표·배경·라벨 설정 공유) ──
const fmtPx = (chart, v) => Number(v).toLocaleString('en-US', { minimumFractionDigits: precisionOf(chart), maximumFractionDigits: precisionOf(chart) });
// 수평 레벨 (되돌림·확장): a = 레벨 0 가격, b = 레벨 1 가격
function fibHLevels(o, F, a, b, x0, x1, chart, yAxis, bounding) {
  if (F.extL) x0 = 0; if (F.extR) x1 = bounding.width;
  const lv = F.levels.filter(l => l.on && l.v !== '' && !isNaN(+l.v)).map(l => ({ v: +l.v, col: F.oneColor || l.c, price: a + (b - a) * +l.v }))
    .map(l => ({ ...l, y: yAxis.convertToPixel(l.price) })).sort((m, n) => m.v - n.v);
  const figs = [], ds = F.lineStyle === 'solid' ? {} : { style: 'dashed', dashedValue: F.lineStyle === 'dotted' ? [2, 3] : [6, 4] };
  if (F.bg) for (let i = 0; i + 1 < lv.length; i++) figs.push(polyFill([{ x: x0, y: lv[i].y }, { x: x1, y: lv[i].y }, { x: x1, y: lv[i + 1].y }, { x: x0, y: lv[i + 1].y }], hexA(lv[i + 1].col, F.bgA)));
  for (const l of lv) {
    figs.push(ln({ x: x0, y: l.y }, { x: x1, y: l.y }, { color: l.col, size: +F.lineSize || 1, ...ds }));
    const t = fibLabel(F, l.v, fmtPx(chart, l.price)); if (!t) continue;
    const H = F.labelH, outside = H === 'left' ? !F.extL : H === 'right' ? !F.extR : false;
    const tx = H === 'right' ? x1 + (outside ? 4 : -4) : H === 'center' ? (x0 + x1) / 2 : x0 + (outside ? -4 : 4);
    const align = H === 'center' ? 'center' : (H === 'right') === outside ? 'left' : 'right';
    figs.push(rtext(tx, l.y + (F.labelV === 'top' ? -2 : F.labelV === 'bottom' ? 2 : 0), t, { color: l.col, size: +F.font || 12 }, align, F.labelV === 'top' ? 'bottom' : F.labelV === 'bottom' ? 'top' : 'middle'));
  }
  return figs;
}
function fibLabel(F, v, priceText) {
  const parts = [];
  if (F.showLevels) parts.push(F.pct ? trimL(v * 100) + '%' : trimL(v));
  if (F.prices && priceText != null) parts.push(`(${priceText})`);
  return parts.join('');
}
const trendDash = (F, pts) => F.trend ? pts.slice(1).map((p, i) => ln(pts[i], p, { color: F.trendColor, size: 1, style: 'dashed', dashedValue: [4, 4] })) : [];
reg({ // 피보나치 되돌림: 첫 점 = 1, 둘째 점 = 0
  name: 'fibonacciLine', totalStep: 3, ...SNAP('angle'),
  createPointFigures: ({ coordinates: c, overlay: o, chart, yAxis, bounding }) => {
    if (c.length < 2 || !yAxis) return [];
    const F = fibOf(o), [p0, p1] = o.points, a = F.reverse ? p0.value : p1.value, b = F.reverse ? p1.value : p0.value;
    return [...fibHLevels(o, F, a, b, Math.min(c[0].x, c[1].x), Math.max(c[0].x, c[1].x), chart, yAxis, bounding), ...trendDash(F, [c[0], c[1]])];
  }
});
reg({ // 추세 기반 피보나치 확장: 1→2 움직임을 3번 점에서부터 투영
  name: 'fibTrendExt', totalStep: 4, ...SNAP('angle', 1),
  createPointFigures: ({ coordinates: c, overlay: o, chart, yAxis, bounding }) => {
    if (c.length < 2 || !yAxis) return [];
    const F = fibOf(o), figs = trendDash({ ...F, trend: true }, c);
    if (c.length < 3) return figs;
    const [p0, p1, p2] = o.points, mv = p1.value - p0.value;
    const a = p2.value, b = F.reverse ? p2.value - mv : p2.value + mv;
    const x0 = Math.min(c[1].x, c[2].x), x1 = Math.max(c[2].x, c[2].x + Math.abs(c[1].x - c[0].x));
    return [...fibHLevels(o, F, a, b, x0, x1, chart, yAxis, bounding), ...trendDash(F, c)];
  }
});
reg({ // 피보나치 채널: 1-2 기준선에 3번 점까지의 폭을 레벨별로 평행 복사
  name: 'fibChannel', totalStep: 4, ...SNAP('angle', 1),
  createPointFigures: ({ coordinates: c, overlay: o, chart, yAxis, bounding }) => {
    if (c.length < 2) return [];
    if (c.length < 3) return [ln(c[0], c[1])];
    const F = fibOf(o), slope = (c[1].y - c[0].y) / ((c[1].x - c[0].x) || 1e-9), dy = c[2].y - (c[0].y + slope * (c[2].x - c[0].x));
    const eL = F.extL, eR = F.extR, figs = [];
    const lv = F.levels.filter(l => l.on && !isNaN(+l.v) && l.v !== '').map(l => ({ v: +l.v, col: F.oneColor || l.c })).sort((m, n) => m.v - n.v);
    const seg = v => { const p = { x: c[0].x, y: c[0].y + dy * v }, q = { x: c[1].x, y: c[1].y + dy * v }; return [eL ? extendPt(q, p) : p, eR ? extendPt(p, q) : q]; };
    if (F.bg) for (let i = 0; i + 1 < lv.length; i++) { const [a0, a1] = seg(lv[i].v), [b0, b1] = seg(lv[i + 1].v); figs.push(polyFill([a0, a1, b1, b0], hexA(lv[i + 1].col, F.bgA))); }
    for (const l of lv) {
      const [p, q] = seg(l.v); figs.push(ln(p, q, { color: l.col, size: +F.lineSize || 1 }));
      const t = fibLabel(F, l.v, yAxis ? fmtPx(chart, yAxis.convertFromPixel(c[0].y + dy * l.v)) : null);
      if (t) figs.push(rtext(c[0].x - 4, c[0].y + dy * l.v, t, { color: l.col, size: +F.font || 12 }, 'right', 'middle'));
    }
    return figs;
  }
});
const FIB_PAL = ['#787B86', '#F23645', '#FF9800', '#4CAF50', '#089981', '#00BCD4', '#2962FF', '#9C27B0', '#E91E63'];
reg({ // 피보나치 시간대: 0,1,2,3,5,8,13… 간격 세로선
  name: 'fibTimeZone', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o, bounding }) => {
    if (c.length < 2) return [];
    const u = c[1].x - c[0].x, figs = [], one = OPT(o, 'oneColor', false);
    [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377].forEach((n, i) => {
      const x = c[0].x + u * n; if ((u > 0 && x > bounding.width + 1) || (u < 0 && x < -1)) return;
      const col = one ? colOf(o) : FIB_PAL[i % FIB_PAL.length];
      figs.push(ln({ x, y: 0 }, { x, y: bounding.height }, { color: col, size: +(stOf(o).size || 1) }));
      figs.push(rtext(x + 3, bounding.height - 6, String(n), { color: col, size: 11 }, 'left', 'bottom'));
    });
    return figs;
  }
});
const FAN_LV = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1];
reg({ // 피보나치 속도 저항 팬
  name: 'fibSpeedFan', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const [a, b] = c, figs = [], bg = OPT(o, 'bg', true);
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
    figs.push({ type: 'polygon', attrs: { coordinates: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] }, styles: { style: 'stroke', borderColor: hexA(colOf(o), 0.4), borderSize: 1 } });
    FAN_LV.forEach((r, i) => {
      const col = FIB_PAL[i % FIB_PAL.length], pP = { x: b.x, y: a.y + (b.y - a.y) * r }, pT = { x: a.x + (b.x - a.x) * r, y: b.y };
      figs.push(ln({ x: x0, y: pP.y }, { x: x1, y: pP.y }, { color: hexA(col, 0.5), size: 1 }), ln({ x: pT.x, y: y0 }, { x: pT.x, y: y1 }, { color: hexA(col, 0.5), size: 1 }));
      if (r > 0) { figs.push(ln(a, extendPt(a, pP), { color: col, size: 1 })); figs.push(ln(a, extendPt(a, pT), { color: col, size: 1, style: 'dashed', dashedValue: [4, 3] })); }
      figs.push(rtext(x1 + 4, pP.y, trimL(r), { color: col, size: 11 }, 'left', 'middle'));
      if (bg && i > 0) { const prev = { x: b.x, y: a.y + (b.y - a.y) * FAN_LV[i - 1] }; figs.push(polyFill([a, extendPt(a, prev, 3000), extendPt(a, pP, 3000)], hexA(col, 0.06))); }
    });
    return figs;
  }
});
reg({ // 피보나치 원
  name: 'fibCircles', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const r0 = Math.hypot(c[1].x - c[0].x, c[1].y - c[0].y), figs = [dash(c[0], c[1], colOf(o))];
    [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618, 3.618, 4.236].forEach((v, i) => {
      const col = FIB_PAL[(i + 1) % FIB_PAL.length];
      figs.push({ type: 'ellipse2', attrs: { x: c[0].x, y: c[0].y, rx: r0 * v, ry: r0 * v }, styles: { color: col, size: 1 } });
      figs.push(rtext(c[0].x + r0 * v + 3, c[0].y, trimL(v), { color: col, size: 11 }, 'left', 'middle'));
    });
    return figs;
  }
});
// ── 갠 ──
const GANN_LV = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1];
reg({
  name: 'gannBox', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const [a, b] = c, figs = [], bg = OPT(o, 'bg', true);
    GANN_LV.forEach((r, i) => {
      const col = FIB_PAL[i % FIB_PAL.length], y = a.y + (b.y - a.y) * r, x = a.x + (b.x - a.x) * r;
      if (bg && i > 0) { const py = a.y + (b.y - a.y) * GANN_LV[i - 1]; figs.push(polyFill([{ x: a.x, y: py }, { x: b.x, y: py }, { x: b.x, y }, { x: a.x, y }], hexA(col, 0.07))); }
      figs.push(ln({ x: a.x, y }, { x: b.x, y }, { color: col, size: 1 }), ln({ x, y: a.y }, { x, y: b.y }, { color: col, size: 1 }));
      figs.push(rtext(Math.min(a.x, b.x) - 4, y, trimL(r), { color: col, size: 11 }, 'right', 'middle'), rtext(x, Math.max(a.y, b.y) + 4, trimL(r), { color: col, size: 11 }, 'center', 'top'));
    });
    figs.push(ln(a, b, { color: colOf(o), size: 1 }), ln({ x: a.x, y: b.y }, { x: b.x, y: a.y }, { color: colOf(o), size: 1 }));
    return figs;
  }
});
const GANN_FAN = [[1, 8], [1, 4], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [8, 1]];
reg({
  name: 'gannFan', totalStep: 3,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const [a, b] = c, dx = b.x - a.x, dy = b.y - a.y, figs = [], bg = OPT(o, 'bg', true);
    let prev = null;
    GANN_FAN.forEach(([p, t], i) => {
      const col = FIB_PAL[i % FIB_PAL.length], q = { x: a.x + dx * (p >= t ? 1 : p / t), y: a.y + dy * (t >= p ? 1 : t / p) };
      const far = extendPt(a, q, 4000);
      if (bg && prev) figs.push(polyFill([a, prev, far], hexA(col, 0.06)));
      figs.push(ln(a, far, { color: col, size: 1 }), rtext(q.x + 4, q.y, `${t}/${p}`, { color: col, size: 11 }, 'left', 'middle'));
      prev = far;
    });
    return figs;
  }
});
// ── 피치포크 (앤드류스) ──
reg({
  name: 'pitchfork', totalStep: 4,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    if (c.length < 3) return [ln(c[0], c[1])];
    const m = mid(c[1], c[2]), dx = m.x - c[0].x, dy = m.y - c[0].y;
    const t1 = { x: c[1].x + dx, y: c[1].y + dy }, t2 = { x: c[2].x + dx, y: c[2].y + dy };
    const E = (p, q) => extendPt(p, q, 4000), figs = [], bg = bgOf(o, 0.1);
    if (bg) figs.push(polyFill([c[1], E(c[1], t1), E(c[2], t2), c[2]], bg));
    figs.push(ln(c[0], E(c[0], m)), ln(c[1], E(c[1], t1)), ln(c[2], E(c[2], t2)), ln(c[1], c[2]));
    if (OPT(o, 'inner', true)) {
      const i1 = mid(c[1], m), i2 = mid(c[2], m);
      figs.push(ln(i1, E(i1, { x: i1.x + dx, y: i1.y + dy }), midStyle(o)), ln(i2, E(i2, { x: i2.x + dx, y: i2.y + dy }), midStyle(o)));
    }
    return figs;
  }
});


// ── 텍스트 · 메모 · 마커 ──
// 글자 그림은 클릭이 안 잡혀서, 같은 자리에 투명 상자를 깔아 선택되게 함
const hitBox = (x, y, w, h) => ({ type: 'rect', attrs: { x, y, width: Math.max(8, w), height: Math.max(8, h) }, styles: { style: 'fill', color: 'rgba(0,0,0,0)' } });
const estW = (t, size) => Math.max(...String(t).split('\n').map(l => textW(l))) * size / 12;
const estH = (t, size) => String(t).split('\n').length * size * 1.3;
reg({
  name: 'textTool', totalStep: 2, needDefaultXAxisFigure: false, needDefaultYAxisFigure: false,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (!c.length) return [];
    const t = OPT(o, 'text', '텍스트'), st = txtStyle(o, { color: colOf(o) });
    if (OPT(o, 'bgOn', false)) { st.bg = hexA(OPT(o, 'bgColor', '#2962ff'), 0.85); st.border = OPT(o, 'borderOn', false) ? colOf(o) : null; }
    return [hitBox(c[0].x - 2, c[0].y - estH(t, st.size) - 2, estW(t, st.size) + 4, estH(t, st.size) + 4), rtext(c[0].x, c[0].y, t, st, 'left', 'bottom')];
  }
});
reg({
  name: 'callout', totalStep: 3, needDefaultXAxisFigure: false, needDefaultYAxisFigure: false,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (c.length < 2) return [];
    const t = OPT(o, 'text', '메모'), st = txtStyle(o, { color: '#ffffff', bg: colOf(o) });
    const w = estW(t, st.size), h = estH(t, st.size);
    return [ln(c[0], c[1], { color: colOf(o), size: 1 }), { type: 'circle', ignoreEvent: true, attrs: { x: c[0].x, y: c[0].y, r: 3 }, styles: { style: 'fill', color: colOf(o) } },
      hitBox(c[1].x - w / 2 - 6, c[1].y - h / 2 - 6, w + 12, h + 12), rtext(c[1].x, c[1].y, t, st, 'center', 'middle')];
  }
});
reg({
  name: 'priceLabel', totalStep: 2, needDefaultXAxisFigure: false,
  createPointFigures: ({ coordinates: c, overlay: o, chart }) => {
    if (!c.length) return [];
    const t = fmtP(chart, o.points[0].value) + (OPT(o, 'text', '') ? '  ' + OPT(o, 'text', '') : ''), col = colOf(o);
    const st = { color: '#fff', size: +OPT(o, 'fontSize', 12), bold: OPT(o, 'bold', false), bg: col };
    return [ln(c[0], { x: c[0].x, y: c[0].y - 12 }, { color: col, size: 1 }), hitBox(c[0].x - estW(t, st.size) / 2 - 6, c[0].y - 34, estW(t, st.size) + 12, 24),
      rtext(c[0].x, c[0].y - 16, t, st, 'center', 'bottom')];
  }
});
reg({
  name: 'priceNote', totalStep: 3, ...SNAP('angle'),
  createPointFigures: ({ coordinates: c, overlay: o, chart }) => {
    if (c.length < 2) return [];
    const col = colOf(o), t = fmtP(chart, o.points[0].value) + (OPT(o, 'text', '') ? '  ' + OPT(o, 'text', '') : '');
    return [ln(c[0], c[1]), { type: 'circle', ignoreEvent: true, attrs: { x: c[0].x, y: c[0].y, r: 3 }, styles: { style: 'fill', color: col } },
      rtext(c[1].x + (c[1].x >= c[0].x ? 4 : -4), c[1].y, t, { color: '#fff', size: +OPT(o, 'fontSize', 12), bg: col }, c[1].x >= c[0].x ? 'left' : 'right', 'middle')];
  }
});
function markArrow(up) {
  return ({ coordinates: c, overlay: o }) => {
    if (!c.length) return [];
    const { x, y } = c[0], s = 1 + (+OPT(o, 'markSize', 1) - 1) * 0.5, col = colOf(o), d = up ? 1 : -1;
    const pts = [[0, 0], [9, 10], [4, 10], [4, 22], [-4, 22], [-4, 10], [-9, 10]].map(([px, py]) => ({ x: x + px * s, y: y + d * py * s }));
    const figs = [{ type: 'polygon', attrs: { coordinates: pts }, styles: { style: 'fill', color: col } }];
    const t = OPT(o, 'text', ''); if (t) figs.push(rtext(x, y + d * (24 * s + 4), t, txtStyle(o), 'center', up ? 'top' : 'bottom'));
    return figs;
  };
}
reg({ name: 'arrowMarkUp', totalStep: 2, needDefaultXAxisFigure: false, needDefaultYAxisFigure: false, createPointFigures: markArrow(true) });
reg({ name: 'arrowMarkDown', totalStep: 2, needDefaultXAxisFigure: false, needDefaultYAxisFigure: false, createPointFigures: markArrow(false) });
reg({
  name: 'flagMark', totalStep: 2, needDefaultXAxisFigure: false, needDefaultYAxisFigure: false,
  createPointFigures: ({ coordinates: c, overlay: o }) => {
    if (!c.length) return [];
    const { x, y } = c[0], col = colOf(o);
    const figs = [ln({ x, y }, { x, y: y - 26 }, { color: col, size: 2 }), { type: 'polygon', attrs: { coordinates: [{ x, y: y - 26 }, { x: x + 16, y: y - 21 }, { x, y: y - 15 }] }, styles: { style: 'fill', color: col } }];
    const t = OPT(o, 'text', ''); if (t) figs.push(rtext(x + 4, y - 28, t, txtStyle(o), 'left', 'bottom'));
    return figs;
  }
});

// ── 가격 범위 · 날짜 범위 (트뷰 모양: 파란 상자 + 흰 라벨, 선택하면 가격축·시간축에 범위 표시) ──
const RANGE_COL = '#2962FF';
const isSel = o => (window.TOOL_CTX || {}).selId === o.id || o.currentStep !== -1;
klinecharts.registerFigure({
  name: 'lightBox', checkEventOn: () => false,
  draw: (ctx, a) => {
    const size = 13, lh = 18; ctx.save(); ctx.font = `${size}px ${FONT}`;
    const w = Math.max(...a.lines.map(t => ctx.measureText(t).width)) + 24, h = a.lines.length * lh + 12;
    let x = Math.min(Math.max(4, a.x - w / 2), (a.maxX || 1e9) - w - 4), y = a.anchor === 'bottom' ? a.y - h : a.y;
    if (a.maxY) y = Math.min(Math.max(2, y), a.maxY - h - 2);
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 6; ctx.fillStyle = '#ffffff'; rr(ctx, x, y, w, h, 5); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#131722'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    a.lines.forEach((t, i) => ctx.fillText(t, x + w / 2, y + 6 + lh * i + lh / 2));
    ctx.restore();
  }
});
const lightBox = (x, y, lines, anchor, bounding) => ({ type: 'lightBox', ignoreEvent: true, attrs: { x, y, lines, anchor, maxX: bounding.width, maxY: bounding.height } });
const KDAY = ['일', '월', '화', '수', '목', '금', '토'];
const fmtTag = (chart, ts) => {
  const d = new Date(ts + 9 * 36e5), p = n => String(n).padStart(2, '0'), ymd = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  const list = chart.getDataList(), intraday = list.length > 1 && list[1].timestamp - list[0].timestamp < 864e5;
  return `${KDAY[d.getUTCDay()]} ${ymd}${intraday ? ` ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : ''}`;
};
const tagW = t => textW(t) * 13 / 12 + 16;
function rangeFigs(kind) {
  return ({ coordinates: c, overlay: o, chart, xAxis, bounding }) => {
    if (c.length < 2) return [];
    const [p0, p1] = o.points, col = RANGE_COL;
    const x0 = Math.min(c[0].x, c[1].x), x1 = Math.max(c[0].x, c[1].x), y0 = Math.min(c[0].y, c[1].y), y1 = Math.max(c[0].y, c[1].y), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const figs = [polyFill([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], hexA(col, 0.2))];
    if (kind === 'price') {
      const up = p1.value >= p0.value;
      figs.push(ln({ x: x0, y: c[0].y }, { x: x1, y: c[0].y }, { color: col, size: 2 }), ln({ x: x0, y: c[1].y }, { x: x1, y: c[1].y }, { color: col, size: 2 }),
        ln({ x: mx, y: c[0].y }, { x: mx, y: c[1].y }, { color: col, size: 2 }), arrowHead({ x: mx, y: c[0].y }, { x: mx, y: c[1].y }, col, 9));
      const pp = precisionOf(chart), d = p1.value - p0.value, ticks = Math.round(d * Math.pow(10, pp));
      if (isSel(o) || (window.TOOL_CTX || {}).hoverId === o.id) figs.push(lightBox(mx, up ? y0 - 8 : y1 + 8, [`${sgn(d, pp)} (${sgn(pct(p0.value, p1.value))}%) ${ticks > 0 ? '+' : ''}${ticks.toLocaleString('en-US')}`], up ? 'bottom' : 'top', bounding));
    } else {
      figs.push(ln({ x: c[0].x, y: y0 }, { x: c[0].x, y: y1 }, { color: col, size: 2 }), ln({ x: c[1].x, y: y0 }, { x: c[1].x, y: y1 }, { color: col, size: 2 }),
        ln({ x: c[0].x, y: my }, { x: c[1].x, y: my }, { color: col, size: 2 }), arrowHead({ x: c[0].x, y: my }, { x: c[1].x, y: my }, col, 9));
      const i0 = Math.round(idxAt(xAxis, c[0])), i1 = Math.round(idxAt(xAxis, c[1])), list = chart.getDataList(); let vol = 0;
      for (let i = Math.max(0, Math.min(i0, i1)); i <= Math.min(list.length - 1, Math.max(i0, i1)); i++) vol += list[i].volume || 0;
      figs.push(lightBox(mx, y1 + 8, [`${i1 - i0}봉, ${span((p1.timestamp || 0) - (p0.timestamp || 0))}`, `거래량 ${fmtVol(vol)}`], 'top', bounding));
    }
    return figs;
  };
}
// 선택했을 때 가격축: 두 가격 태그 + 사이 파란 띠
const rangeYAxis = ({ coordinates: c, overlay: o, chart, bounding }) => {
  if (c.length < 2 || !isSel(o)) return [];
  const y0 = Math.min(c[0].y, c[1].y), y1 = Math.max(c[0].y, c[1].y), W = bounding.width;
  const tag = (y, v) => [{ type: 'rect', ignoreEvent: true, attrs: { x: 0, y: y - 11, width: W, height: 22 }, styles: { style: 'fill', color: RANGE_COL } },
    { type: 'text', ignoreEvent: true, attrs: { x: 6, y, text: fmtP(chart, v), align: 'left', baseline: 'middle' }, styles: { color: '#fff', size: 12, backgroundColor: 'transparent', borderSize: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 } }];
  return [{ type: 'rect', ignoreEvent: true, attrs: { x: 0, y: y0, width: W, height: y1 - y0 }, styles: { style: 'fill', color: hexA(RANGE_COL, 0.25) } },
    ...tag(c[0].y, o.points[0].value), ...tag(c[1].y, o.points[1].value)];
};
// 선택했을 때 시간축: 두 날짜 태그 + 사이 띠
const rangeXAxis = ({ coordinates: c, overlay: o, chart }) => {
  if (c.length < 2 || !isSel(o)) return [];
  const x0 = Math.min(c[0].x, c[1].x), x1 = Math.max(c[0].x, c[1].x);
  const tag = (x, ts) => { const t = fmtTag(chart, ts), w = tagW(t); return [{ type: 'rect', ignoreEvent: true, attrs: { x: x - w / 2, y: 0, width: w, height: 22 }, styles: { style: 'fill', color: RANGE_COL } },
    { type: 'text', ignoreEvent: true, attrs: { x, y: 11, text: t, align: 'center', baseline: 'middle' }, styles: { color: '#fff', size: 12, backgroundColor: 'transparent', borderSize: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 } }]; };
  return [{ type: 'rect', ignoreEvent: true, attrs: { x: x0, y: 0, width: x1 - x0, height: 22 }, styles: { style: 'fill', color: hexA(RANGE_COL, 0.25) } },
    ...tag(c[0].x, o.points[0].timestamp), ...tag(c[1].x, o.points[1].timestamp)];
};
const RANGE_EV = { needDefaultXAxisFigure: false, needDefaultYAxisFigure: false, createYAxisFigures: rangeYAxis, createXAxisFigures: rangeXAxis };
reg({ name: 'priceRange', totalStep: 3, ...RANGE_EV, createPointFigures: rangeFigs('price') });
reg({ name: 'dateRange', totalStep: 3, ...RANGE_EV, createPointFigures: rangeFigs('date') });

// ── 봉 개수 세기 (일목 공부용): 영웅문 일목 수치처럼 고가·저가 기준. 막대는 구간 캔들 위(고가 기준) 또는 아래(저가 기준)에만 뜸 ──
// 위/아래는 막대를 어디에 놓았는지로 정함. 다리는 양 끝 봉의 고가(위) 또는 저가(아래) 바로 앞까지
const BC_GAP = 5, BC_BAR = 14;
function bcRange(list, i0, i1) {
  let H = -Infinity, Lo = Infinity;
  for (let i = Math.max(0, Math.min(i0, i1)); i <= Math.min(list.length - 1, Math.max(i0, i1)); i++) { if (list[i].high > H) H = list[i].high; if (list[i].low < Lo) Lo = list[i].low; }
  return H === -Infinity ? null : { H, Lo };
}
const bcChart = () => { const cf = (window.TOOL_CTX || {}).chart; return typeof cf === 'function' ? cf() : cf; };
function bcIx(list, q) {
  if (q.dataIndex != null) return q.dataIndex; if (q.timestamp == null || !list.length) return null;
  let lo = 0, hi = list.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m].timestamp <= q.timestamp) lo = m; else hi = m - 1; }
  const per = list.length > 1 ? list[1].timestamp - list[0].timestamp : 1;
  return q.timestamp > list[list.length - 1].timestamp ? list.length - 1 + Math.round((q.timestamp - list[list.length - 1].timestamp) / per) : lo;
}
const bcMid = k => (k.high + k.low) / 2;
// 막대 높이 맞추기. top: 고가 기준(위)/저가 기준(아래) — null이면 놓은 높이로 판단(구간 가운데 기준). exact: 캔들 바로 위/아래에 딱 붙이기
function bcSnap(P, A, B, top = null, exact = false) {
  const ch = bcChart(); if (!ch || P.length < 2) return;
  const list = ch.getDataList(), i0 = bcIx(list, A), i1 = bcIx(list, B); if (i0 == null || i1 == null) return;
  const r = bcRange(list, i0, i1); if (!r) return;
  const v = P[0].value; if (top == null) top = v >= (r.H + r.Lo) / 2;
  const py = ch.convertToPixel({ dataIndex: Math.max(0, Math.min(i0, list.length - 1)), value: top ? r.H : r.Lo }, { paneId: 'candle_pane' });
  const lim = py && py.y != null ? ch.convertFromPixel([{ x: py.x, y: py.y + (top ? -BC_BAR : BC_BAR) }], { paneId: 'candle_pane' })[0] : null;
  const lv = lim && lim.value != null ? lim.value : (top ? r.H : r.Lo);
  const nv = exact ? lv : top ? Math.max(v, lv) : Math.min(v, lv);
  P.forEach(q => { q.value = nv; }); if (A !== P[0]) A.value = nv; if (B !== P[1]) B.value = nv;
  if (P[2]) { const m = Math.round((i0 + i1) / 2); P[2].dataIndex = m; if (list[m]) P[2].timestamp = list[m].timestamp; else if (A.timestamp != null && B.timestamp != null) P[2].timestamp = Math.round((A.timestamp + B.timestamp) / 2); }
}
const bcTopAt = (q, v) => { const ch = bcChart(); if (!ch) return true; const list = ch.getDataList(), i = bcIx(list, q), k = list[Math.max(0, Math.min(list.length - 1, i))]; return k ? v >= bcMid(k) : true; };
reg({
  name: 'barCount', totalStep: 3, needDefaultYAxisFigure: false,
  // 그릴 때: 첫 점을 캔들 위쪽에 찍으면 고가 기준, 아래쪽이면 저가 기준. 막대는 구간 캔들 바로 위(아래)에 붙어서 따라옴
  performEventMoveForDrawing: ({ points: P, performPointIndex: i, performPoint: pt }) => {
    if (i === 0) { const top = bcTopAt(pt, pt.value); bcSnap([pt, pt], pt, pt, top, true); }
    else if (i === 1 && P[0]) { const top = bcTopAt(P[0], P[0].value); P[0].value = pt.value; bcSnap(P, P[0], pt, top, true); }
  },
  // 가운데 손잡이: 위아래로 거리 조절, 캔들 반대편으로 넘기면 고가↔저가 전환 · 양 끝: 옆으로만 (기준은 그대로)
  performEventPressedMove: ({ points: P, performPointIndex: i, performPoint: pt }) => {
    if (P.length < 3 || i === 2) { P.forEach(q => { q.value = pt.value; }); bcSnap(P, P[0], P[1]); return; }
    const other = i === 0 ? P[1] : P[0], v = P[2].value, top = bcTopAt(other, v);
    pt.value = v; bcSnap(P, i === 0 ? pt : P[0], i === 1 ? pt : P[1], top);
  },

  createPointFigures: ({ coordinates: c, overlay: o, chart, xAxis, yAxis }) => {
    if (c.length < 2) return [];
    const st = stOf(o), col = colOf(o), size = +(st.size || 1), lsx = lineStyleOf(o), list = chart.getDataList();
    const i0 = Math.round(idxAt(xAxis, c[0])), i1 = Math.round(idxAt(xAxis, c[1])), x0 = c[0].x, x1 = c[1].x, mx = (x0 + x1) / 2;
    const r = bcRange(list, i0, i1), v = o.points[0].value;
    const top = r ? v >= (r.H + r.Lo) / 2 : true;
    let yb = c[0].y;
    if (r && yAxis) yb = top ? Math.min(yb, yAxis.convertToPixel(r.H) - BC_BAR) : Math.max(yb, yAxis.convertToPixel(r.Lo) + BC_BAR);
    const L = (a, b) => ln(a, b, { color: col, size, ...lsx });
    const figs = [L({ x: x0, y: yb }, { x: x1, y: yb })];
    if (OPT(o, 'staple', true) && yAxis) for (const [i, x] of [[i0, x0], [i1, x1]]) {
      const k = list[i]; if (!k) continue;
      const ye = top ? yAxis.convertToPixel(k.high) - BC_GAP : yAxis.convertToPixel(k.low) + BC_GAP;
      if (top ? ye > yb : ye < yb) figs.push(L({ x, y: yb }, { x, y: ye }));
    }
    figs.push(rtext(mx, yb + (top ? -6 : 6), String(Math.abs(i1 - i0)), { color: OPT(o, 'textColor', '') || col, size: +OPT(o, 'fontSize', 14), bold: OPT(o, 'bold', true) }, 'center', top ? 'bottom' : 'top'));
    return figs;
  }
});

// ── 롱/숏 포지션 (트뷰처럼 계좌·리스크로 수량·손익 계산) ──
const positionTV = (name, isLong) => {
  // 점 4개: [0] 진입 왼쪽(옆으로만) · [1] 목표(오른쪽) · [2] 손절(오른쪽) · [3] 진입 오른쪽(상하좌우)
  // 롱: 진입가 위 = 이익(초록)·아래 = 손실(빨강) / 숏: 반대. 목표·손절이 진입가를 넘어가지 않게 막음
  const profitSide = (v, entry) => isLong ? v > entry : v < entry;
  const clamp = (pt, entry, wantProfit) => {
    if (pt.value == null || entry == null) return;
    const eps = Math.abs(entry) * 0.0005 || 1e-8, above = (isLong === wantProfit);
    if (above && pt.value <= entry) pt.value = entry + eps;
    if (!above && pt.value >= entry) pt.value = entry - eps;
  };
  const sameX = (pt, ref) => { if (!ref) return; pt.timestamp = ref.timestamp; pt.dataIndex = ref.dataIndex; };
  return {
    name, totalStep: 5, needDefaultPointFigure: true, needDefaultXAxisFigure: false, needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates: c, overlay: o, chart, bounding }) => {
      if (c.length < 3) return [];
      const p = o.points, entry = p[0].value, pp = precisionOf(chart);
      const xL = c[0].x, xR = (c[3] || c[1]).x, x = Math.min(xL, xR), w = Math.max(Math.abs(xR - xL), 2), yE = c[3] ? c[3].y : c[0].y;
      const lv1 = { v: p[1].value, y: c[1].y }, lv2 = { v: p[2].value, y: c[2].y };
      const tp = profitSide(lv1.v, entry) || !profitSide(lv2.v, entry) ? lv1 : lv2, sl = tp === lv1 ? lv2 : lv1;
      const sel = (window.TOOL_CTX || {}).selId === o.id, ev = !sel; // 선택 안 됐을 땐 터치를 안 가져감 → 끌면 차트 이동
      const box = (y1, y2, col) => ({ ...polyFill([{ x, y: y1 }, { x: x + w, y: y1 }, { x: x + w, y: y2 }, { x, y: y2 }], col), ignoreEvent: ev });
      const acc = +OPT(o, 'account', 1000), risk = +OPT(o, 'risk', 1), mode = OPT(o, 'riskMode', '%'), qdp = +OPT(o, 'qtyDp', 3);
      const riskAmt = mode === '%' ? acc * risk / 100 : risk, perUnit = Math.abs(entry - sl.v) || 1e-12;
      const qty = Math.floor(riskAmt / perUnit * Math.pow(10, qdp)) / Math.pow(10, qdp);
      const rrv = Math.abs(tp.v - entry) / perUnit, tAmt = qty * Math.abs(tp.v - entry), sAmt = qty * Math.abs(entry - sl.v);
      const ticks = v => Math.round(Math.abs(v) * Math.pow(10, pp)).toLocaleString('en-US');
      const compact = OPT(o, 'compact', false), cx = x + w / 2, G = '#089981', Rd = '#F23645';
      const tOk = profitSide(tp.v, entry), sOk = !profitSide(sl.v, entry);
      const tUp = tp.y < yE, sUp = sl.y < yE;
      const boxes = [box(yE, tp.y, hexA(tOk ? G : Rd, 0.2)), box(yE, sl.y, hexA(sOk ? Rd : G, 0.2)),
        { ...ln({ x, y: yE }, { x: x + w, y: yE }, { color: '#9598a1', size: 1 }), ignoreEvent: ev }];
      // 끄는 중인 가격대를 차트 끝까지 연한 점선으로
      const dg = (window.TOOL_CTX || {}).posDrag;
      if (dg && dg.pts === o.points && c[dg.i] && dg.i > 0)
        boxes.push({ type: 'line', ignoreEvent: true, attrs: { coordinates: [{ x: 0, y: c[dg.i].y }, { x: bounding.width, y: c[dg.i].y }] }, styles: { style: 'dashed', dashedValue: [4, 4], color: 'rgba(209,212,220,0.45)', size: 1 } });
      const showLbl = OPT(o, 'alwaysLbl', false) || sel || o.currentStep !== -1;
      if (!showLbl) return boxes;
      const tLines = compact ? [`${sgn(pct(entry, tp.v))}%`] : [`목표: ${fmtPx(chart, tp.v)} (${sgn(pct(entry, tp.v))}%) ${ticks(tp.v - entry)}, 금액: ${tAmt.toFixed(2)}`];
      const sLines = compact ? [`${sgn(pct(entry, sl.v))}%`] : [`손절: ${fmtPx(chart, sl.v)} (${sgn(pct(entry, sl.v))}%) ${ticks(entry - sl.v)}, 금액: ${sAmt.toFixed(2)}`];
      const mLines = compact ? [`${rrv.toFixed(2)}`] : [`${isLong ? '롱' : '숏'} · 수량: ${qty}`, `손익비: ${rrv.toFixed(2)}`];
      return [...boxes,
        infoBox(cx, tp.y + (tUp ? -4 : 4), tLines, tOk ? G : Rd, tUp ? 'bottom' : 'top', bounding),
        infoBox(cx, sl.y + (sUp ? -4 : 4), sLines, sOk ? Rd : G, sUp ? 'bottom' : 'top', bounding),
        infoBox(cx, yE + (tUp ? 4 : -4), mLines, isLong ? G : Rd, tUp ? 'top' : 'bottom', bounding)];
    },
    performEventPressedMove: ({ points, performPointIndex: i, performPoint: pt }) => {
      const R = points[3];
      if (window.TOOL_CTX) window.TOOL_CTX.posDrag = { pts: points, i };
      if (i === 0) { if (R) pt.value = R.value; return; }                       // 왼쪽 네모: 옆으로만
      if (i === 1) { sameX(pt, R); clamp(pt, points[0].value, true); return; }   // 목표: 오른쪽 모서리에서 위아래
      if (i === 2) { sameX(pt, R); clamp(pt, points[0].value, false); return; }  // 손절: 오른쪽 모서리에서 위아래
      if (i === 3) {                                                             // 오른쪽 동그라미: 진입가 + 오른쪽 끝
        points[0].value = pt.value;
        [1, 2].forEach(k => sameX(points[k], pt));
        clamp(points[1], pt.value, true); clamp(points[2], pt.value, false);
      }
    }
  };
};
registerOverlay(positionTV('longPosition', true));
registerOverlay(positionTV('shortPosition', false));

// ═════ 툴바 구성 ═════
const I = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="1.8"/>`;
const ICONS = {
  segment: I(`<path d="M5 19L19 5"/>${dot(5, 19)}${dot(19, 5)}`),
  rayLine: I(`<path d="M5 19L22 2"/>${dot(5, 19)}${dot(12, 12)}`),
  straightLine: I(`<path d="M2 22L22 2"/>${dot(8, 16)}${dot(16, 8)}`),
  infoLine: I(`<path d="M4 20L14 8"/>${dot(4, 20)}${dot(14, 8)}<rect x="15" y="3" width="7" height="6" rx="1"/>`),
  trendAngle: I(`<path d="M4 18L19 6M4 18h16"/><path d="M11 18a7 7 0 00-1.5-4.5"/>`),
  arrowLine: I(`<path d="M5 19L18 6M18 6h-6M18 6v6"/>`),
  horizontalStraightLine: I(`<path d="M2 12h20"/>${dot(12, 12)}`),
  horizontalRayLine: I(`<path d="M8 12h14"/>${dot(7, 12)}`),
  verticalStraightLine: I(`<path d="M12 2v20"/>${dot(12, 12)}`),
  crossLine: I(`<path d="M2 12h20M12 2v20"/>${dot(12, 12)}`),
  parallelChannel: I(`<path d="M3 15L15 5M9 20L21 10"/><path d="M6 17.5L18 7.5" stroke-dasharray="2 2"/>`),
  regressionTrend: I(`<path d="M3 13L21 7M3 19L21 13M3 7L21 1" /><circle cx="7" cy="11" r="1"/><circle cx="12" cy="10" r="1"/><circle cx="16" cy="8" r="1"/>`),
  flatTopBottom: I(`<path d="M3 18L21 8M3 6h18"/>`),
  disjointChannel: I(`<path d="M3 16L21 6M3 8L21 18"/>`),
  fibonacciLine: I(`<path d="M3 5h18M3 10h18M3 14h18M3 19h18" stroke-dasharray="2 2"/><path d="M5 19L19 5"/>`),
  xabcd: I(`<path d="M2 18L7 6L11 14L16 4L22 16"/><path d="M2 18L11 14" stroke-dasharray="2 2"/>`),
  cypher: I(`<path d="M2 16L7 7L11 12L16 3L22 14"/><text x="2" y="23" font-size="7" stroke="none" fill="currentColor">C</text>`),
  abcd: I(`<path d="M3 18L9 6L15 13L21 4"/><path d="M3 18L15 13" stroke-dasharray="2 2"/>`),
  trianglePattern: I(`<path d="M3 6L9 18L15 8L21 15"/><path d="M3 6L15 8M9 18L21 15" stroke-dasharray="2 2"/>`),
  threeDrives: I(`<path d="M2 20L5 14L8 16L12 9L15 11L19 3L22 6"/>`),
  headShoulders: I(`<path d="M2 18L6 10L9 14L12 4L15 14L18 10L22 18"/><path d="M5 14h15" stroke-dasharray="2 2"/>`),
  elliottImpulse: I(`<path d="M2 20L6 12L9 15L15 5L18 9L22 3"/>`),
  elliottCorrection: I(`<path d="M3 5L9 17L14 10L21 20"/>`),
  elliottTriangle: I(`<path d="M2 4L6 18L10 7L14 15L18 9L22 13"/>`),
  elliottDoubleCombo: I(`<path d="M3 5L10 15L14 9L21 19"/><text x="15" y="7" font-size="7" stroke="none" fill="currentColor">W</text>`),
  elliottTripleCombo: I(`<path d="M2 4L6 12L9 8L13 16L16 11L22 20"/>`),
  longPosition: I(`<rect x="5" y="4" width="14" height="8" fill="rgba(38,166,154,.45)" stroke="none"/><rect x="5" y="12" width="14" height="6" fill="rgba(239,83,80,.45)" stroke="none"/><path d="M5 12h14"/>`),
  shortPosition: I(`<rect x="5" y="6" width="14" height="6" fill="rgba(239,83,80,.45)" stroke="none"/><rect x="5" y="12" width="14" height="8" fill="rgba(38,166,154,.45)" stroke="none"/><path d="M5 12h14"/>`),
  forecast: I(`<path d="M4 18L18 6" stroke-dasharray="3 2"/><circle cx="4" cy="18" r="2"/><path d="M18 6h-5M18 6v5"/>`),
  priceRange: I(`<rect x="5" y="4" width="14" height="16" stroke-dasharray="2 2"/><path d="M12 18V6M9 9l3-3 3 3"/>`),
  dateRange: I(`<rect x="4" y="5" width="16" height="14" stroke-dasharray="2 2"/><path d="M6 12h12M15 9l3 3-3 3"/>`),
  datePriceRange: I(`<rect x="4" y="4" width="16" height="16" stroke-dasharray="2 2"/><path d="M12 18V7M6 12h11"/>`),
  barCount: I(`<path d="M4 18V10h16v8"/><text x="12" y="8" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">26</text>`),
  rectBox: I(`<rect x="4" y="6" width="16" height="12" rx="1"/>`),
  brush: I(`<path d="M4 18c3-1 4-6 7-6s3 5 6 4 3-6 3-6"/>`)
};
const NAMES = {
  segment: '추세선', rayLine: '레이', straightLine: '확장선', infoLine: '정보선', trendAngle: '추세 각도', arrowLine: '화살표 선',
  horizontalStraightLine: '수평선', horizontalRayLine: '수평 레이', verticalStraightLine: '수직선', crossLine: '크로스 라인',
  parallelChannel: '평행 채널', regressionTrend: '회귀 추세', flatTopBottom: '평탄 상단/하단', disjointChannel: '분리 채널',
  fibonacciLine: '피보나치 되돌림', tvMeasure: '측정',
  xabcd: 'XABCD 패턴', cypher: '사이퍼 패턴', abcd: 'ABCD 패턴', trianglePattern: '삼각형 패턴', threeDrives: '쓰리 드라이브 패턴', headShoulders: '헤드 앤 숄더',
  elliottImpulse: '엘리엇 충격파 (12345)', elliottCorrection: '엘리엇 조정파 (ABC)', elliottTriangle: '엘리엇 삼각형 (ABCDE)', elliottDoubleCombo: '엘리엇 이중 조합 (WXY)', elliottTripleCombo: '엘리엇 삼중 조합 (WXYXZ)',
  longPosition: '롱 포지션', shortPosition: '숏 포지션', forecast: '예측',
  priceRange: '가격 범위', dateRange: '날짜 범위', datePriceRange: '날짜·가격 범위', barCount: '봉 개수 세기',
  rectBox: '사각형', brush: '펜'
};
const HINTS = {
  longPosition: '진입할 가격을 클릭 (목표·손절은 끌어서 조절)', shortPosition: '진입할 가격을 클릭 (목표·손절은 끌어서 조절)',
  parallelChannel: '두 점으로 선을 긋고, 세 번째 점으로 폭 지정', flatTopBottom: '두 점으로 선, 세 번째 점으로 평탄선 높이',
  disjointChannel: '두 점으로 선, 세 번째 점으로 반대쪽 시작', regressionTrend: '시작 봉과 끝 봉을 클릭',
  xabcd: 'X → A → B → C → D 순서로 5번 클릭', cypher: 'X → A → B → C → D 순서로 5번 클릭', abcd: 'A → B → C → D 4번 클릭',
  trianglePattern: 'A → B → C → D 4번 클릭', threeDrives: '7번 클릭', headShoulders: '7번 클릭 (시작-어깨-골-머리-골-어깨-끝)',
  elliottImpulse: '0 → 1 → 2 → 3 → 4 → 5 순서로 6번 클릭', elliottCorrection: '0 → A → B → C 4번 클릭', elliottTriangle: '6번 클릭',
  elliottDoubleCombo: '4번 클릭', elliottTripleCombo: '6번 클릭', brush: '누른 채로 드래그해서 그리기'
};
const SHORTCUTS = { segment: 'Alt+T', horizontalStraightLine: 'Alt+H', horizontalRayLine: 'Alt+J', verticalStraightLine: 'Alt+V', crossLine: 'Alt+C', fibonacciLine: 'Alt+F', rectBox: 'Alt+Shift+R', barCount: 'Alt+Z' };
Object.assign(ICONS, {
  fibTrendExt: I(`<path d="M3 20L9 8L13 14" stroke-dasharray="2 2"/><path d="M13 4h9M13 9h9M13 14h9M13 19h9"/>`),
  fibChannel: I(`<path d="M2 14L14 4M5 19L17 9M8 23L20 13" /><path d="M2 14L8 23" stroke-dasharray="2 2"/>`),
  fibTimeZone: I(`<path d="M3 3v18M6 3v18M9 3v18M13 3v18M19 3v18"/>`),
  fibSpeedFan: I(`<path d="M3 21L21 3M3 21L21 9M3 21L21 15M3 21L15 3"/>`),
  fibCircles: I(`<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="10"/>`),
  gannBox: I(`<rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18M3 21L21 3"/>`),
  gannFan: I(`<path d="M3 21L21 3M3 21L21 10M3 21L10 3M3 21L21 16M3 21L16 3"/>`),
  pitchfork: I(`<path d="M3 20L13 12M8 6L22 6M10 18L22 18M8 6L10 18"/>`),
  circleShape: I(`<circle cx="12" cy="12" r="8"/>`),
  ellipseShape: I(`<ellipse cx="12" cy="12" rx="10" ry="6"/>`),
  triangleShape: I(`<path d="M12 4L21 20H3z"/>`),
  textTool: I(`<path d="M5 6V4h14v2M12 4v16M9 20h6"/>`),
  callout: I(`<path d="M4 4h16v11H11l-5 4v-4H4z"/>`),
  priceLabel: I(`<path d="M4 9h14l3 3-3 3H4z"/><path d="M8 15v5"/>`),
  priceNote: I(`<path d="M4 18L12 10"/><circle cx="4" cy="18" r="1.6"/><rect x="12" y="6" width="9" height="7" rx="1"/>`),
  arrowMarkUp: I(`<path d="M12 4l7 8h-4v8H9v-8H5z"/>`),
  arrowMarkDown: I(`<path d="M12 20l7-8h-4V4H9v8H5z"/>`),
  flagMark: I(`<path d="M6 21V4M6 4l12 4-12 5"/>`)
});
Object.assign(NAMES, {
  segment: '추세선', rayLine: '레이', straightLine: '확장선',
  fibTrendExt: '추세 기반 피보나치 확장', fibChannel: '피보나치 채널', fibTimeZone: '피보나치 시간대', fibSpeedFan: '피보나치 속도 저항 팬', fibCircles: '피보나치 원',
  gannBox: '갠 박스', gannFan: '갠 팬', pitchfork: '피치포크',
  circleShape: '원', ellipseShape: '타원', triangleShape: '삼각형',
  textTool: '텍스트', callout: '말풍선', priceLabel: '가격 라벨', priceNote: '가격 메모', arrowMarkUp: '위 화살표', arrowMarkDown: '아래 화살표', flagMark: '깃발'
});
Object.assign(HINTS, {
  fibTrendExt: '시작 → 끝 → 되돌림 지점 3번 클릭', fibChannel: '두 점으로 기준선, 세 번째 점으로 폭', pitchfork: '손잡이 → 고점 → 저점 3번 클릭',
  textTool: '글자를 놓을 곳을 클릭', callout: '가리킬 곳 → 말풍선 위치', triangleShape: '세 꼭짓점을 클릭'
});
const GROUPS = [
  { id: 'lines', title: '선', tools: ['segment', 'rayLine', 'infoLine', 'straightLine', 'trendAngle', 'arrowLine', 'horizontalStraightLine', 'horizontalRayLine', 'verticalStraightLine', 'crossLine'] },
  { id: 'channels', title: '채널', tools: ['parallelChannel', 'regressionTrend', 'flatTopBottom', 'disjointChannel'] },
  { id: 'fib', title: '피보나치', tools: ['fibonacciLine', 'fibTrendExt', 'fibChannel', 'fibTimeZone', 'fibSpeedFan', 'fibCircles'] },
  { id: 'gann', title: '갠·피치포크', tools: ['pitchfork', 'gannBox', 'gannFan'] },
  { id: 'patterns', title: '패턴', tools: ['xabcd', 'cypher', 'abcd', 'trianglePattern', 'threeDrives', 'headShoulders'] },
  { id: 'elliott', title: '엘리엇 파동', tools: ['elliottImpulse', 'elliottCorrection', 'elliottTriangle', 'elliottDoubleCombo', 'elliottTripleCombo'] },
  { id: 'predict', title: '예측', tools: ['longPosition', 'shortPosition', 'forecast'] },
  { id: 'measure', title: '측정', tools: ['priceRange', 'dateRange', 'datePriceRange', 'barCount'] },
  { id: 'shapes', title: '도형·펜', tools: ['brush', 'rectBox', 'circleShape', 'ellipseShape', 'triangleShape'] },
  { id: 'text', title: '텍스트·메모', tools: ['textTool', 'callout', 'priceLabel', 'priceNote', 'arrowMarkUp', 'arrowMarkDown', 'flagMark'] }
];
// 채우기(배경) 투명도를 바꿀 수 있는 도구
const FILLABLE = ['rectBox', 'parallelChannel', 'regressionTrend', 'flatTopBottom', 'disjointChannel', 'xabcd', 'cypher', 'trianglePattern', 'headShoulders', 'circleShape', 'ellipseShape', 'triangleShape', 'pitchfork'];
const NO_STYLE = ['longPosition', 'shortPosition', 'priceRange', 'dateRange', 'datePriceRange'];
// 피보나치 레벨 표가 있는 도구
const DETAIL = ['fibonacciLine', 'fibTrendExt', 'fibChannel'];
// 그린 뒤 바로 글자 입력 창을 여는 도구
const TEXT_FIRST = ['textTool', 'callout'];
// 도구별 기본 스타일
const DEFAULT_STYLE = { color: '#2962ff', size: 1, line: 'solid', fill: 0.15 };
const TOOL_DEFAULTS = {
  horizontalStraightLine: { color: '#ff9800' }, horizontalRayLine: { color: '#ff9800' }, verticalStraightLine: { color: '#9c27b0' },
  crossLine: { color: '#787b86' }, xabcd: { color: '#2962ff', fill: 0.12 }, cypher: { color: '#00bcd4', fill: 0.12 }, abcd: { color: '#089981' },
  trianglePattern: { color: '#9c27b0', fill: 0.12 }, headShoulders: { color: '#089981', fill: 0.1 }, threeDrives: { color: '#f7c948' },
  elliottImpulse: { color: '#2962ff' }, elliottCorrection: { color: '#f23645' }, elliottTriangle: { color: '#ff9800' },
  elliottDoubleCombo: { color: '#089981' }, elliottTripleCombo: { color: '#9c27b0' },
  forecast: { color: '#2962ff' }, regressionTrend: { color: '#2962ff', fill: 0.08 }, parallelChannel: { color: '#2962ff', fill: 0.1 },
  pitchfork: { color: '#F23645', fill: 0.08 }, gannBox: { color: '#787b86' }, gannFan: { color: '#787b86' }, fibTimeZone: { color: '#2962ff' },
  circleShape: { color: '#9c27b0', fill: 0.15 }, ellipseShape: { color: '#ff9800', fill: 0.15 }, triangleShape: { color: '#089981', fill: 0.15 },
  textTool: { color: '#2962ff' }, callout: { color: '#2962ff' }, priceLabel: { color: '#2962ff' }, priceNote: { color: '#2962ff' },
  arrowMarkUp: { color: '#089981' }, arrowMarkDown: { color: '#F23645' }, flagMark: { color: '#F23645' }
};
// ── 설정 창 항목 (도구마다): style = 스타일 탭 추가 항목, text = 글자 탭 ──
const chk = (k, l, def) => ({ k, t: 'check', l, def: !!def });
const sel = (k, l, def, opts) => ({ k, t: 'select', l, def, opts });
const col = (k, l, def = '') => ({ k, t: 'color', l, def });
const num = (k, l, def, step = 'any') => ({ k, t: 'num', l, def, step });
const POS3 = [['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']], VPOS3 = [['top', '위'], ['middle', '가운데'], ['bottom', '아래']];
const F_TEXT = (defText = '') => [{ k: 'text', t: 'textarea', l: '글자', def: defText }, col('textColor', '글자 색'), sel('fontSize', '글자 크기', 14, [10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 40].map(v => [v, v + 'px'])), chk('bold', '굵게'), chk('italic', '기울임')];
const F_POS = (h, v) => [sel('textH', '가로 위치', h, POS3), sel('textV', '세로 위치', v, VPOS3)];
const ENDS = [['normal', '보통'], ['arrow', '화살표']];
const TOOL_OPTS = {};
Object.keys(TREND_DEF).forEach(n => {
  const D = { ...TREND_COMMON, ...TREND_DEF[n] };
  TOOL_OPTS[n] = {
    style: [chk('extL', '왼쪽으로 연장', D.extL), chk('extR', '오른쪽으로 연장', D.extR), chk('middle', '가운데 점', D.middle), chk('priceLabels', '가격 라벨', D.priceLabels),
      sel('endL', '왼쪽 끝', D.endL, ENDS), sel('endR', '오른쪽 끝', D.endR, ENDS),
      chk('stats', '통계 표시', D.stats), chk('sPrice', '└ 가격 변화·%', D.sPrice), chk('sBars', '└ 봉 수·기간', D.sBars), chk('sAngle', '└ 각도', D.sAngle), sel('statsPos', '통계 위치', D.statsPos, POS3)],
    text: [...F_TEXT(), ...F_POS('center', 'top')]
  };
});
TOOL_OPTS.horizontalStraightLine = { style: [chk('showPrice', '가격축에 가격 표시', true)], text: [...F_TEXT(), ...F_POS('right', 'top')] };
TOOL_OPTS.horizontalRayLine = { style: [chk('showPrice', '가격축에 가격 표시', true)], text: [...F_TEXT(), ...F_POS('left', 'top')] };
TOOL_OPTS.verticalStraightLine = { text: [...F_TEXT(), sel('textV', '세로 위치', 'top', VPOS3)] };
TOOL_OPTS.crossLine = { text: F_TEXT() };
const CH_OPTS = mid => [chk('extL', '왼쪽으로 연장', false), chk('extR', '오른쪽으로 연장', false), chk('middle', '가운데 선', mid), col('midColor', '가운데 선 색'), chk('bg', '배경', true), col('bgColor', '배경 색')];
TOOL_OPTS.parallelChannel = { style: CH_OPTS(true), text: [...F_TEXT(), ...F_POS('center', 'top')] };
TOOL_OPTS.flatTopBottom = { style: CH_OPTS(false), text: [...F_TEXT(), ...F_POS('center', 'top')] };
TOOL_OPTS.disjointChannel = { style: CH_OPTS(false), text: [...F_TEXT(), ...F_POS('center', 'top')] };
TOOL_OPTS.regressionTrend = { style: [num('devUp', '위 편차 (σ)', 2), num('devDn', '아래 편차 (σ)', 2), chk('useUp', '위 선', true), chk('useDn', '아래 선', true), chk('extR', '오른쪽으로 연장', false), chk('showR', '피어슨 R 표시', true), chk('bg', '배경', true)] };
const SHAPE = [chk('bg', '배경', true), col('bgColor', '배경 색')];
TOOL_OPTS.rectBox = { style: [...SHAPE, chk('extL', '왼쪽으로 연장', false), chk('extR', '오른쪽으로 연장', false), chk('middle', '가운데 선', false)], text: [...F_TEXT(), ...F_POS('center', 'middle')] };
['circleShape', 'ellipseShape', 'triangleShape'].forEach(n => { TOOL_OPTS[n] = { style: SHAPE, text: [...F_TEXT(), ...F_POS('center', 'middle')] }; });
TOOL_OPTS.pitchfork = { style: [chk('inner', '안쪽 선 (0.5)', true), col('midColor', '안쪽 선 색'), ...SHAPE] };
TOOL_OPTS.fibTimeZone = { style: [chk('oneColor', '선을 모두 한 색으로', false)] };
['fibSpeedFan', 'gannBox', 'gannFan'].forEach(n => { TOOL_OPTS[n] = { style: [chk('bg', '배경', true)] }; });
TOOL_OPTS.textTool = { text: [...F_TEXT('텍스트'), chk('bgOn', '배경 상자', false), col('bgColor', '배경 색', '#2962ff'), chk('borderOn', '테두리', false)] };
TOOL_OPTS.callout = { text: F_TEXT('메모') };
TOOL_OPTS.priceLabel = { text: [{ k: 'text', t: 'textarea', l: '추가 글자', def: '' }, sel('fontSize', '글자 크기', 12, [10, 11, 12, 14, 16, 20].map(v => [v, v + 'px'])), chk('bold', '굵게')] };
TOOL_OPTS.priceNote = TOOL_OPTS.priceLabel;
TOOL_OPTS.arrowMarkUp = TOOL_OPTS.arrowMarkDown = { style: [sel('markSize', '크기', 1, [[1, '작게'], [2, '보통'], [3, '크게'], [4, '아주 크게']])], text: F_TEXT() };
TOOL_OPTS.flagMark = { text: F_TEXT() };
const POS_OPTS = { style: [chk('alwaysLbl', '라벨 항상 표시 (끄면 선택했을 때만)', false), num('account', '계좌 크기', 1000), sel('riskMode', '리스크 단위', '%', [['%', '% (계좌 대비)'], ['amt', '금액']]), num('risk', '리스크', 1), sel('qtyDp', '수량 소수점', 3, [0, 1, 2, 3, 4, 5, 6, 8].map(v => [v, v + '자리'])), chk('compact', '간단히 표시', false)] };
TOOL_OPTS.longPosition = TOOL_OPTS.shortPosition = POS_OPTS;
TOOL_OPTS.barCount = { style: [chk('staple', '꺾쇠 (양 끝 다리)', true), sel('fontSize', '숫자 크기', 14, [10, 12, 14, 16, 20, 24].map(v => [v, v + 'px'])), chk('bold', '숫자 굵게', true)] };

window.TOOLKIT = { DETAIL, FIB_DEF, TOOL_OPTS, TEXT_FIRST, ICONS, NAMES, HINTS, SHORTCUTS, GROUPS, FILLABLE, NO_STYLE, DEFAULT_STYLE, TOOL_DEFAULTS, hexA };
})();
