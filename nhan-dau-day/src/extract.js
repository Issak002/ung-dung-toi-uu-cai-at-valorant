// Đọc một trang PDF (pdf.js) thành nét thẳng, cung, vòng tròn và chữ, theo toạ độ trang (gốc trên trái, đơn vị pt).
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Các điểm có nằm đều trên một vòng tròn kín không?
function asCircle(pts) {
  if (pts.length < 8 || dist(pts[0], pts.at(-1)) > 0.3 * dist(pts[0], pts[pts.length >> 1])) return null;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0;
  if (!w || Math.abs(w - h) > 0.1 * w) return null;
  const c = [(x0 + x1) / 2, (y0 + y1) / 2], r = (w + h) / 4;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (Math.abs(dist(p, c) - r) > 0.08 * r || Math.abs(dist(m, c) - r) > 0.12 * r) return null;
  }
  return { x: c[0], y: c[1], r };
}

const lum = (a) => { // màu tô: 0 đen, 1 trắng
  if (typeof a[0] === 'string') { const n = parseInt(a[0].slice(1), 16); a = [n >> 16, (n >> 8) & 255, n & 255]; }
  return (0.3 * a[0] + 0.59 * a[1] + 0.11 * a[2]) / 255;
};

export function shapes(list, OPS, base) {
  const segs = [], arcs = [], circles = [], rects = [], fills = [];
  let st = { m: base, dash: false, fill: 0 }, path = [];
  const stack = [];
  const PAINT = new Map([[OPS.stroke, 1], [OPS.closeStroke, 5], [OPS.fill, 2], [OPS.eoFill, 2], [OPS.fillStroke, 3], [OPS.eoFillStroke, 3], [OPS.closeFillStroke, 7], [OPS.closeEOFillStroke, 7], [OPS.endPath, 0]]);
  const paint = (mode) => {
    const stroke = mode & 1, dark = mode & 2 && st.fill < 0.6;
    for (const s of path) {
      if (mode & 4) s.closed = true;
      const pts = s.pts; if (pts.length < 2) continue;
      if (s.closed && dist(pts[0], pts.at(-1)) > 0.01) { pts.push(pts[0]); s.curve.push(false); }
      const c = asCircle(pts);
      if (c) { if (stroke || dark) circles.push({ ...c, dot: !!dark }); continue; }
      if (s.rect) {
        const [a, , b] = pts, w = Math.abs(a[0] - b[0]), h = Math.abs(a[1] - b[1]);
        if (!stroke && dark && Math.min(w, h) < 1.2 && Math.max(w, h) > 3) { // nét vẽ bằng hình chữ nhật tô đặc
          const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          segs.push(w > h ? { a: [Math.min(a[0], b[0]), my], b: [Math.max(a[0], b[0]), my], dash: false } : { a: [mx, Math.min(a[1], b[1])], b: [mx, Math.max(a[1], b[1])], dash: false });
          continue;
        }
        if (stroke) { rects.push({ x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) }); continue; }
      }
      if (dark && st.fill < 0.35) { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); fills.push({ n: pts.length - 1, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }); }
      if (!stroke) continue;
      let cur = null;
      for (let i = 1; i < pts.length; i++) {
        if (s.curve[i]) { if (!cur) arcs.push(cur = { pts: [pts[i - 1]] }); cur.pts.push(pts[i]); } else { cur = null; segs.push({ a: pts[i - 1], b: pts[i], dash: st.dash }); }
      }
    }
    path = [];
  };
  list.fnArray.forEach((fn, k) => {
    const a = list.argsArray[k];
    if (PAINT.has(fn)) return paint(PAINT.get(fn));
    switch (fn) {
      case OPS.save: stack.push({ ...st }); break;
      case OPS.restore: if (stack.length) st = stack.pop(); break;
      case OPS.transform: st.m = mul(st.m, a); break;
      case OPS.paintFormXObjectBegin: stack.push({ ...st }); if (a[0]) st.m = mul(st.m, a[0]); break;
      case OPS.paintFormXObjectEnd: if (stack.length) st = stack.pop(); break;
      case OPS.setDash: st.dash = a[0].length > 0 && a[0].some((v) => v > 0); break;
      case OPS.setGState: for (const [key, v] of a[0]) if (key === 'D') st.dash = v[0].length > 0; break;
      case OPS.setFillRGBColor: st.fill = lum(a); break;
      case OPS.setFillColorN: st.fill = 0.5; break;
      case OPS.constructPath: {
        const [ops, c] = a; let i = 0, s = path.at(-1), raw = s?.raw || [0, 0];
        const open = (x, y) => { path.push(s = { pts: [at(st.m, x, y)], curve: [false], raw: [x, y], start: [x, y] }); raw = s.raw; };
        const bez = (x1, y1, x2, y2, x3, y3) => {
          const [x0, y0] = raw;
          for (let t = 1; t <= 8; t++) { const u = t / 8, v = 1 - u; s.pts.push(at(st.m, v ** 3 * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u ** 3 * x3, v ** 3 * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u ** 3 * y3)); s.curve.push(true); }
          raw = s.raw = [x3, y3];
        };
        for (const op of ops) {
          if (op !== OPS.moveTo && op !== OPS.rectangle && !s) open(0, 0);
          if (op === OPS.moveTo) { open(c[i], c[i + 1]); i += 2; }
          else if (op === OPS.lineTo) { if (s.closed) open(...s.start); s.pts.push(at(st.m, c[i], c[i + 1])); s.curve.push(false); raw = s.raw = [c[i], c[i + 1]]; i += 2; }
          else if (op === OPS.curveTo) { bez(...c.slice(i, i + 6)); i += 6; }
          else if (op === OPS.curveTo2) { bez(raw[0], raw[1], ...c.slice(i, i + 4)); i += 4; }
          else if (op === OPS.curveTo3) { bez(c[i], c[i + 1], c[i + 2], c[i + 3], c[i + 2], c[i + 3]); i += 4; }
          else if (op === OPS.closePath) { s.closed = true; raw = s.raw = s.start; }
          else if (op === OPS.rectangle) { const [x, y, w, h] = c.slice(i, i + 4); i += 4; open(x, y); for (const p of [[x + w, y], [x + w, y + h], [x, y + h]]) { s.pts.push(at(st.m, ...p)); s.curve.push(false); } s.closed = s.rect = true; s.raw = s.start; }
        }
      }
    }
  });
  // Vòng tròn vẽ bằng nhiều cung rời: gom các cung cùng tâm, cùng bán kính.
  const groups = [], keep = [];
  for (const arc of arcs) {
    const p = arc.pts, A = p[0], B = p[p.length >> 1], C = p.at(-1);
    const d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]));
    if (Math.abs(d) < 1e-6) { keep.push(arc); continue; }
    const q = (P) => P[0] ** 2 + P[1] ** 2;
    const x = (q(A) * (B[1] - C[1]) + q(B) * (C[1] - A[1]) + q(C) * (A[1] - B[1])) / d, y = (q(A) * (C[0] - B[0]) + q(B) * (A[0] - C[0]) + q(C) * (B[0] - A[0])) / d, r = dist(A, [x, y]);
    let len = 0; for (let i = 1; i < p.length; i++) len += dist(p[i - 1], p[i]);
    let g = groups.find((o) => Math.hypot(o.x - x, o.y - y) < 0.1 * r && Math.abs(o.r - r) < 0.1 * r);
    if (!g) groups.push(g = { x, y, r, ang: 0, arcs: [] });
    g.ang += len / r; g.arcs.push(arc);
  }
  for (const g of groups) if (g.ang > 5.9) circles.push({ x: g.x, y: g.y, r: g.r, dot: false }); else keep.push(...g.arcs);
  return { segs, arcs: keep, circles, rects, fills };
}

export function words(items, base) {
  const out = [];
  for (const it of items) {
    const s = (it.str || '').normalize('NFC').replace(/[\u2010-\u2015\u2212]/g, '-').trim(); if (!s) continue;
    const m = mul(base, it.transform), ux = Math.hypot(m[0], m[1]) || 1, h = Math.hypot(m[2], m[3]) || ux;
    const dx = [m[0] / ux, m[1] / ux], dy = [m[2] / h, m[3] / h], w = it.width, o = [m[4], m[5]];
    const P = [[0, 0], [w, 0], [0, 0.72 * h], [w, 0.72 * h]].map(([a, b]) => [o[0] + dx[0] * a + dy[0] * b, o[1] + dx[1] * a + dy[1] * b]);
    out.push({ s, h, o, dx, w, P });
  }
  // Ghép các mảnh của cùng một chữ bị PDF cắt rời.
  const res = [];
  for (const t of out) {
    const p = res.at(-1);
    if (p && Math.abs(p.h - t.h) < 0.1 * t.h && Math.abs(p.dx[0] - t.dx[0]) < 0.01 && Math.abs(p.dx[1] - t.dx[1]) < 0.01) {
      const vx = t.o[0] - p.o[0], vy = t.o[1] - p.o[1], along = vx * p.dx[0] + vy * p.dx[1] - p.w, off = Math.abs(vx * p.dx[1] - vy * p.dx[0]);
      if (off < 0.05 * t.h && along > -0.2 * t.h && along < 0.12 * t.h) { p.s += t.s; p.w += along + t.w; p.P.push(...t.P); continue; }
    }
    res.push(t);
  }
  return res.map(({ s, h, P, dx }) => ({ s, h, turn: (Math.round(Math.atan2(dx[1], dx[0]) / (Math.PI / 2)) + 4) % 4, x0: Math.min(...P.map((p) => p[0])), x1: Math.max(...P.map((p) => p[0])), y0: Math.min(...P.map((p) => p[1])), y1: Math.max(...P.map((p) => p[1])) }));
}

export const readTexts = async (page) => words((await page.getTextContent()).items, page.getViewport({ scale: 1 }).transform);
export async function readPage(page, OPS, texts) {
  const vp = page.getViewport({ scale: 1 });
  return { w: vp.width, h: vp.height, ...shapes(await page.getOperatorList(), OPS, vp.transform), texts: texts || await readTexts(page) };
}
