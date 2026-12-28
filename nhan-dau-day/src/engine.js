// Từ nét vẽ và chữ của một trang, suy ra chân thiết bị và dây nối giữa chúng.
// Quy tắc rẽ nhánh theo EPLAN: nét vát ở chỗ rẽ chỉ hướng về chân mà cả hai dây cùng đấu vào.
const TAG = /^(?:=[^\s+\-:]+)?(?:\+[^\s\-:]+)?-(?=[A-Z0-9_.]*[A-Z])[A-Z0-9][A-Z0-9_.]*(?:-[A-Z0-9][A-Z0-9_.]*)*$/i;
const PIN = /^[A-Z0-9+\-.:]{1,8}$/i;
const LOOSE = /^(?:COM|NC|NO|[A-Z]{0,3}\d{1,3}[A-Z]?\d{0,2}[+-]?|[A-Z]|[+-])$/i;
const EARTH = /^(?:PE|PEN|GND)\d?$/i;
const hyp = Math.hypot;
export const natural = (a, b) => a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });

const boxDist = (t, x0, y0, x1 = x0, y1 = y0) => hyp(Math.max(t.x0 - x1, x0 - t.x1, 0), Math.max(t.y0 - y1, y0 - t.y1, 0));
const median = (a) => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;

class Grid { // tra nhanh các vật gần một điểm
  constructor(size) { this.s = size; this.m = new Map(); }
  put(x0, y0, x1, y1, v) { const s = this.s; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(y0 / s); j <= Math.floor(y1 / s); j++) { const k = i * 1e5 + j; (this.m.get(k) || this.m.set(k, []).get(k)).push(v); } }
  at(x, y, r) { const s = this.s, out = new Set(); for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++) for (let j = Math.floor((y - r) / s); j <= Math.floor((y + r) / s); j++) for (const v of this.m.get(i * 1e5 + j) || []) out.add(v); return out; }
}

// Ghép từng cặp gần nhau nhất trước, mỗi bên chỉ dùng một lần.
function pairUp(cands) {
  const A = new Set(), B = new Set(), out = [];
  for (const c of cands.sort((p, q) => p.d - q.d)) if (!A.has(c.a) && !B.has(c.b)) { A.add(c.a); B.add(c.b); out.push(c); }
  return out;
}

function joinDashes(segs, max) { // nét đứt vẽ bằng nhiều đoạn ngắn rời: gộp thành một nét đứt
  const lines = new Map(), drop = new Set(), add = [];
  segs.forEach((s, i) => {
    const v = Math.abs(s.a[0] - s.b[0]) < 0.1, h = Math.abs(s.a[1] - s.b[1]) < 0.1; if (v === h || s.dash || hyp(s.a[0] - s.b[0], s.a[1] - s.b[1]) > max) return;
    const c = v ? s.a[0] : s.a[1], p = v ? [s.a[1], s.b[1]] : [s.a[0], s.b[0]], k = (v ? 'v' : 'h') + Math.round(c * 5);
    (lines.get(k) || lines.set(k, []).get(k)).push({ i, lo: Math.min(...p), hi: Math.max(...p), c, v });
  });
  for (const L of lines.values()) {
    L.sort((a, b) => a.lo - b.lo);
    let run = [];
    const flush = () => {
      if (run.length >= 5) {
        run.forEach((r) => drop.add(r.i)); const { c, v } = run[0], lo = run[0].lo, hi = run.at(-1).hi;
        add.push(v ? { a: [c, lo], b: [c, hi], dash: true } : { a: [lo, c], b: [hi, c], dash: true });
      }
      run = [];
    };
    for (const r of L) {
      const p = run.at(-1), len = r.hi - r.lo;
      if (p) { const gap = r.lo - p.hi, m = median(run.map((q) => q.hi - q.lo)); if (!(gap > 0.3 && gap < 1.2 * m && len < 1.3 * m && len > 0.5 * m)) flush(); }
      run.push(r);
    }
    flush();
  }
  return drop.size ? [...segs.filter((_, i) => !drop.has(i)), ...add] : segs;
}

function findRects(segs, given, min) {
  const out = given.map((r) => ({ ...r })), k = (x, y) => Math.round(x) + ',' + Math.round(y), H = [], V = new Map();
  segs.forEach((s) => {
    const [a, b] = s.a[0] + s.a[1] <= s.b[0] + s.b[1] ? [s.a, s.b] : [s.b, s.a];
    if (Math.abs(a[1] - b[1]) < 0.3 && b[0] - a[0] > min) H.push({ s, a, b });
    else if (Math.abs(a[0] - b[0]) < 0.3 && b[1] - a[1] > min) (V.get(k(...a)) || V.set(k(...a), []).get(k(...a))).push({ s, a, b });
  });
  const near = (x, y) => { const r = []; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) r.push(...(V.get(Math.round(x) + i + ',' + (Math.round(y) + j)) || [])); return r.filter((v) => hyp(v.a[0] - x, v.a[1] - y) < 0.8); };
  const same = (p, q) => hyp(p[0] - q[0], p[1] - q[1]) < 0.8;
  for (const t of H) for (const l of near(...t.a)) for (const r of near(...t.b)) {
    if (Math.abs(l.b[1] - r.b[1]) > 0.8) continue;
    const bot = H.find((o) => same(o.a, l.b) && same(o.b, r.b)); if (!bot) continue;
    out.push({ x0: t.a[0], y0: t.a[1], x1: bot.b[0], y1: bot.b[1], edges: [t.s, l.s, r.s, bot.s] });
  }
  return out.filter((r) => r.x1 - r.x0 > min && r.y1 - r.y0 > min);
}

// Trang nằm nghiêng: xoay về chiều đọc của đa số chữ, dò xong thì trả toạ độ về như cũ.
export function analyze(page) {
  const n = [0, 0, 0, 0]; for (const t of page.texts) n[t.turn || 0] += t.s.length;
  const k = n.indexOf(Math.max(...n)); if (!k) return scan(page);
  const { w, h } = page, W = k % 2 ? h : w, H = k % 2 ? w : h;
  const to = ([x, y]) => k === 1 ? [y, w - x] : k === 2 ? [w - x, h - y] : [h - y, x], un = ([x, y]) => k === 1 ? [w - y, x] : k === 2 ? [w - x, h - y] : [y, h - x];
  const rect = (f) => (r) => { const [a, b] = [f([r.x0, r.y0]), f([r.x1, r.y1])]; return { ...r, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) }; };
  const spot = (f) => (c) => { const [x, y] = f([c.x, c.y]); return { ...c, x, y }; };
  const r = scan({ w: W, h: H, segs: page.segs.map((s) => ({ ...s, a: to(s.a), b: to(s.b) })), circles: page.circles.map(spot(to)), rects: page.rects.map(rect(to)), fills: (page.fills || []).map(rect(to)), arcs: page.arcs.map((o) => ({ pts: o.pts.map(to) })), texts: page.texts.map(rect(to)) });
  const wire = (l) => ({ ...l, pts: l.pts.map(un) });
  return { ...r, pins: r.pins.map(spot(un)), tags: r.tags.map(rect(un)), links: r.links.map(wire), open: r.open.map(wire), hops: r.hops.map((j) => ({ ...j, ends: j.ends.map(wire) })) };
}

function scan(page) {
  const { w, h } = page, big = Math.max(w, h) * 0.009, segs = joinDashes(page.segs, 1.5 * big), fills = page.fills || [];
  const texts = page.texts.map((t) => ({ ...t, tag: null }));
  for (const t of texts) { const f = t.s.split(/\s+/)[0]; if (TAG.test(f)) t.tag = f.replace(/^[^-]*-/, ''); }
  const tags = texts.filter((t) => t.tag), circles = [];
  for (const c of page.circles) if (c.r > 0.4 && c.r < big && !circles.some((o) => o.dot === c.dot && hyp(o.x - c.x, o.y - c.y) < 0.3 * c.r)) circles.push(c);
  const dots = circles.filter((c) => c.dot), solid = segs.filter((s) => !s.dash), nearEnd = new Grid(20);
  solid.forEach((s) => { nearEnd.put(...s.a, ...s.a, s.a); nearEnd.put(...s.b, ...s.b, s.b); });
  // Vòng tròn là chân đấu dây khi có nét liền chạm vào; vòng của cữ gạt, ký hiệu ® thì không.
  let rings = circles.filter((c) => !c.dot && !circles.some((o) => o.dot && hyp(o.x - c.x, o.y - c.y) < 0.3 * c.r) && [...nearEnd.at(c.x, c.y, 2 * c.r)].some((p) => hyp(p[0] - c.x, p[1] - c.y) < 1.35 * c.r));
  const mid = median(rings.map((c) => c.r)); rings = rings.filter((c) => c.r < 2 * mid); // vòng to hơn hẳn là đèn, động cơ
  const u = mid || median(texts.map((t) => t.h)) * 0.35 || 2, row = Math.max(0.6, 0.4 * u);
  const inside = (r, x, y, m = 0) => x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m;

  // ----- cầu đấu: hai vòng tròn nối bằng hai nét song song
  const skip = new Set(), mate = new Map(), nearRing = new Grid(8 * u);
  rings.forEach((c) => nearRing.put(c.x, c.y, c.x, c.y, c));
  for (const s of solid) {
    if (hyp(s.a[0] - s.b[0], s.a[1] - s.b[1]) > 14 * u) continue;
    const touch = (p) => [...nearRing.at(p[0], p[1], 2 * u)].filter((c) => { const d = hyp(c.x - p[0], c.y - p[1]); return d > 0.6 * c.r && d < 1.35 * c.r; });
    for (const c of touch(s.a)) for (const d of touch(s.b)) {
      if (c === d) continue;
      const L = hyp(d.x - c.x, d.y - c.y), nx = -(d.y - c.y) / L, ny = (d.x - c.x) / L, o1 = (s.a[0] - c.x) * nx + (s.a[1] - c.y) * ny, o2 = (s.b[0] - d.x) * nx + (s.b[1] - d.y) * ny;
      if (Math.abs(o1) > 0.6 * c.r && Math.abs(o1 - o2) < 0.3 * c.r) { skip.add(s); mate.set(c, d); mate.set(d, c); }
    }
  }
  const terms = [], used = new Set();
  const term = (rs, kind, more) => { const t = { id: terms.length, rings: rs, kind, dev: null, pin: null, nodes: [], x0: Math.min(...rs.map((c) => c.x - c.r)), x1: Math.max(...rs.map((c) => c.x + c.r)), y0: Math.min(...rs.map((c) => c.y - c.r)), y1: Math.max(...rs.map((c) => c.y + c.r)), ...more }; t.x = (t.x0 + t.x1) / 2; t.y = (t.y0 + t.y1) / 2; terms.push(t); return t; };
  const pinText = new Set(), taken = new Set();
  for (const t of texts) { // cầu đấu cách ly ba vòng tròn, ghi chung "1;2"
    const m = /^(\w{1,4});(\w{1,4})$/.exec(t.s); if (!m) continue;
    const near = rings.filter((c) => !used.has(c) && boxDist(t, c.x, c.y) < 7 * u); let best = null;
    for (const a of near) for (const b of near) if (Math.abs(a.y - b.y) < row && a.x < b.x && (!best || a.y > best[0].y + row)) best = [a, b];
    if (!best) for (const a of near) for (const b of near) if (Math.abs(a.x - b.x) < row && a.y < b.y) best = [a, b];
    if (!best) continue;
    const tag = tags.filter((g) => g.y0 < best[1].y).map((g) => ({ g, d: boxDist(g, (best[0].x + best[1].x) / 2, best[0].y) })).sort((a, b) => a.d - b.d)[0]; if (!tag || tag.d > 12 * u) continue;
    near.forEach((c) => { if (hyp(c.x - best[0].x, c.y - best[0].y) < 8 * u) used.add(c); }); taken.add(tag.g); pinText.add(t);
    best.forEach((c, k) => term([c], 'strip', { dev: tag.g.tag, label: tag.g, pin: m[k + 1] }));
  }
  for (const c of rings) { if (used.has(c)) continue; const m = mate.get(c); used.add(c); if (m && !used.has(m)) { used.add(m); term([c, m], 'strip'); } else term([c], 'ring'); }

  // ----- giắc cắm: khối đen nhỏ kèm nửa vòng tròn
  const arcEnds = page.arcs.map((a) => { const xs = a.pts.map((p) => p[0]), ys = a.pts.map((p) => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; });
  for (const f of fills) {
    const fw = f.x1 - f.x0, fh = f.y1 - f.y0, thin = Math.min(fw, fh), long = Math.max(fw, fh); if (thin < 0.8 * u || thin > 4 * u || long < 1.3 * thin || long > 8 * u || f.n > 5) continue;
    const arc = arcEnds.find((a) => boxDist(a, f.x0, f.y0, f.x1, f.y1) < 0.8 * u && Math.max(a.x1 - a.x0, a.y1 - a.y0) < 8 * u && Math.max(a.x1 - a.x0, a.y1 - a.y0) > 1.2 * thin); if (!arc) continue;
    const x0 = Math.min(f.x0, arc.x0), x1 = Math.max(f.x1, arc.x1), y0 = Math.min(f.y0, arc.y0), y1 = Math.max(f.y1, arc.y1);
    if (terms.some((t) => t.kind === 'plug' && Math.abs(t.x - (x0 + x1) / 2) < u && Math.abs(t.y - (y0 + y1) / 2) < u)) continue;
    const t = term([], 'plug', { x0, y0, x1, y1, body: f }); t.x = (x0 + x1) / 2; t.y = (y0 + y1) / 2;
  }

  // ----- số chân: chữ ngắn gần nhất
  const cands = [];
  for (const t of texts) if (!t.tag && !pinText.has(t) && PIN.test(t.s)) for (const p of terms) if (!p.pin) for (const c of p.body ? [p.body] : p.rings) { const d = p.body ? boxDist(t, c.x0, c.y0, c.x1, c.y1) + 0.5 * u : boxDist(t, c.x, c.y); if (d < 5 * u) cands.push({ a: t, b: p, d: d + (EARTH.test(t.s) ? 2 * u : 0) }); }
  for (const { a, b } of pairUp(cands)) { b.pin = a.s; pinText.add(a); }

  // ----- khung thiết bị: tên ở trong (khung nét liền) hoặc sát góc trên trái
  const rects = findRects(segs, page.rects, 4 * u).filter((r) => (r.x1 - r.x0) * (r.y1 - r.y0) < 0.75 * w * h);
  const own = (list, lim) => {
    const c = [];
    for (const p of list) if (!p.dev) for (const t of tags) if (!taken.has(t) && (t.x0 < p.x || p.kind === 'plug') && t.y0 < p.y1 + (p.kind === 'plug' ? 6 : 3) * u) { const d = boxDist(t, p.x0, p.y0, p.x1, p.y1); if (d < lim) c.push({ a: t, b: p, d }); }
    for (const { a, b } of pairUp(c)) { b.dev = a.tag; b.label = a; taken.add(a); }
  };
  own(terms.filter((t) => t.kind === 'strip'), 7 * u); own(terms.filter((t) => t.kind === 'ring' && t.pin), 5.5 * u); own(terms.filter((t) => t.kind === 'plug'), 7 * u);
  const boxes = [];
  for (const r of rects) {
    r.dash = !!r.edges?.some((e) => e.dash); let best = null;
    const holds = terms.some((p) => (!p.dev || p.kind === 'plug') && inside(r, p.x, p.y, u)) || r.dash; if (!holds) continue;
    for (const t of tags) {
      if (taken.has(t)) continue; const cx = (t.x0 + t.x1) / 2, cy = (t.y0 + t.y1) / 2, into = inside(r, cx, cy);
      let d = boxDist(t, r.x0, r.y0, r.x1, r.y1); if (cy > r.y1 || cx > r.x1 || d > 15 * u || into && r.dash && (t.x0 - r.x0 > 8 * u || t.y0 - r.y0 > 8 * u)) continue;
      if (into) d += 0.01 * (cy - r.y0); else d += 0.15 * hyp(Math.max(0, t.x0 - r.x0), Math.max(0, cy - r.y0)) + 0.5 * u;
      if (r.dash && hyp(Math.max(0, t.x0 - r.x0), Math.max(0, cy - r.y0)) > 14 * u) continue;
      if (!best || d < best.d) best = { t, d };
    }
    if (best) boxes.push({ r, t: best.t, d: best.d, area: (r.x1 - r.x0) * (r.y1 - r.y0) });
  }
  for (const b of [...boxes].sort((a, b) => a.d - b.d)) if (boxes.some((o) => o !== b && o.t === b.t && o.d < b.d - 0.01)) boxes.splice(boxes.indexOf(b), 1); // một tên chỉ cho một khung
  boxes.sort((a, b) => a.area - b.area); boxes.forEach((b) => taken.add(b.t));
  const boxAt = (x, y, m = 0) => boxes.find((o) => inside(o.r, x, y, m)), under = (dev, x, y, self) => { const b = boxes.find((o) => o.t !== self && inside(o.r, x, y, u)); return b ? `${b.t.tag}-${dev}` : dev; };

  // Không có tên riêng: lấy theo chân cùng loại bên trái cùng hàng, rồi phía trên, rồi chéo trên trái (như EPLAN).
  const inherit = (list) => {
    for (const p of [...list].sort((a, b) => a.x - b.x || a.y - b.y)) {
      if (p.dev) continue; const same = list.filter((q) => q.dev && q !== p);
      const l = same.filter((q) => Math.abs(q.y - p.y) < row && q.x < p.x).sort((a, b) => b.x - a.x)[0], t = same.filter((q) => Math.abs(q.x - p.x) < row && q.y < p.y).sort((a, b) => b.y - a.y)[0];
      const d = p.kind === 'ring' && same.filter((q) => q.x < p.x && q.y < p.y && p.y - q.y < 60 * u && p.x - q.x < 60 * u).sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y))[0];
      const far = (q) => hyp(q.x - p.x, q.y - p.y), q = d && (!l || far(d) * 4 < far(l)) && (!t || far(d) * 4 < far(t)) ? d : l || t; p.dev = q?.dev || null; p.label = q?.label || null;
    }
  };
  inherit(terms.filter((t) => t.kind === 'strip')); inherit(terms.filter((t) => t.kind === 'plug'));
  for (const p of terms) {
    const b = boxAt(p.x, p.y, u); if (!b || p.kind === 'strip') continue;
    if (p.kind === 'plug') { p.box = b.r; if (!p.dev) { p.dev = b.t.tag; p.label = b.t; } else p.dev = `${b.t.tag}-${p.dev}`; } else if (!p.dev) { p.dev = b.t.tag; p.label = b.t; p.box = b.r; }
  }
  const lone = terms.filter((t) => t.kind === 'ring' && t.pin && !t.box); own(lone.filter((t) => !t.dev), 9 * u); inherit(lone);

  // ----- mạng nét dây
  const edge = new Set(rects.filter((r) => r.edges && (r.edges.some((e) => e.dash) || boxes.some((b) => b.r === r))).flatMap((r) => r.edges));
  let wires = solid.filter((s) => !skip.has(s) && !edge.has(s) && hyp(s.a[0] - s.b[0], s.a[1] - s.b[1]) > 0.15).map((s) => ({ a: s.a, b: s.b }));
  const tol = Math.max(0.35, 0.18 * u), owner = new Map(); terms.forEach((t) => t.rings.forEach((c) => owner.set(c, t)));
  const cut = []; // dây vẽ xuyên qua vòng tròn thì tách làm hai tại vòng tròn
  for (const s of wires) {
    const L = hyp(s.b[0] - s.a[0], s.b[1] - s.a[1]), ux = (s.b[0] - s.a[0]) / L, uy = (s.b[1] - s.a[1]) / L, hits = [];
    for (const c of rings) { const t = (c.x - s.a[0]) * ux + (c.y - s.a[1]) * uy; if (t > 1.5 * c.r && t < L - 1.5 * c.r && Math.abs((c.x - s.a[0]) * uy - (c.y - s.a[1]) * ux) < 0.5 * c.r) hits.push(t); }
    let p = s.a; for (const t of hits.sort((a, b) => a - b)) { const q = [s.a[0] + ux * t, s.a[1] + uy * t]; cut.push({ a: p, b: q }); p = q; } cut.push({ a: p, b: s.b });
  }
  wires = cut;
  const plugs = terms.filter((t) => t.kind === 'plug'), nodes = [], ng = new Grid(4 * tol + 1), ringG = new Grid(6 * u);
  rings.forEach((c) => ringG.put(c.x - c.r, c.y - c.r, c.x + c.r, c.y + c.r, c)); dots.forEach((c) => ringG.put(c.x - c.r, c.y - c.r, c.x + c.r, c.y + c.r, c));
  const byRing = new Map(), sides = new Map();
  const node = (p) => {
    for (const c of ringG.at(p[0], p[1], u)) if (hyp(c.x - p[0], c.y - p[1]) < c.r * 1.25 + 0.2) {
      if (!byRing.has(c)) { const n = { x: c.x, y: c.y, out: [], ring: c.dot ? null : c, term: owner.get(c) || null, dot: c.dot }; nodes.push(n); byRing.set(c, n); if (n.term) n.term.nodes.push(n); }
      return byRing.get(c);
    }
    for (const t of plugs) if (inside(t, p[0], p[1], 0.35 * u)) { // hai đầu giắc là hai nút riêng của cùng một chân
      const tall = t.y1 - t.y0 >= t.x1 - t.x0, k = t.id + (tall ? (p[1] < t.y ? 'a' : 'b') : p[0] < t.x ? 'a' : 'b');
      if (!sides.has(k)) { const n = { x: p[0], y: p[1], out: [], term: t, ring: t }; nodes.push(n); sides.set(k, n); t.nodes.push(n); }
      return sides.get(k);
    }
    for (const n of ng.at(p[0], p[1], tol)) if (hyp(n.x - p[0], n.y - p[1]) < tol) return n;
    const n = { x: p[0], y: p[1], out: [], term: null }; nodes.push(n); ng.put(p[0], p[1], p[0], p[1], n); return n;
  };
  dots.forEach((c) => node([c.x, c.y]));
  wires = wires.map((s) => ({ a: node(s.a), b: node(s.b) })).filter((s) => s.a !== s.b);
  const all = new Grid(10 * u); nodes.forEach((n, i) => { n.i = i; if (!n.ring) all.put(n.x, n.y, n.x, n.y, n); });
  const seen = new Set(), links = [];
  for (const s of wires) { // chạm giữa thân dây thì thành nút; chỉ cắt ngang nhau thì không
    const L = hyp(s.b.x - s.a.x, s.b.y - s.a.y), ux = (s.b.x - s.a.x) / L, uy = (s.b.y - s.a.y) / L, mid = [];
    const cx = (s.a.x + s.b.x) / 2, cy = (s.a.y + s.b.y) / 2, pick = new Set(); for (let t = 0; t <= L + 5 * u; t += 5 * u) for (const n of all.at(s.a.x + ux * t, s.a.y + uy * t, 5 * u)) pick.add(n);
    for (const n of pick) { if (n === s.a || n === s.b || n.ring) continue; const t = (n.x - cx) * ux + (n.y - cy) * uy, off = Math.abs((n.x - cx) * uy - (n.y - cy) * ux); if (Math.abs(t) < L / 2 && off < (n.dot ? u * 0.4 : tol)) mid.push({ n, t }); }
    let p = s.a; for (const { n } of [...mid.sort((a, b) => a.t - b.t), { n: s.b }]) { const k = Math.min(p.i, n.i) + ',' + Math.max(p.i, n.i); if (p !== n && !seen.has(k)) { seen.add(k); const e = { a: p, b: n, i: links.length }; links.push(e); p.out.push(e); n.out.push(e); } p = n; }
  }
  const cn = nodes.filter((n) => !n.ring && !n.dot && n.out.length), end = (e, n) => e.a === n ? e.b : e.a;

  // ----- điểm chuyển trang: "7.4:D / PVCB", "PVCB / 13.0:A" hoặc tên và số trang xếp hai dòng
  const REF = '((?:[=+][^\\s/]+/)?[\\w.]+)\\.(\\d+):([A-Z])';
  for (const t of texts) {
    let m, name, to, r = t; if (t.tag || pinText.has(t)) continue;
    if ((m = new RegExp(`^/?${REF}\\s*/\\s*(\\S.*)$`).exec(t.s))) { name = m[4]; to = m[1]; } else if ((m = new RegExp(`^(\\S.*?)\\s*/\\s*${REF}$`).exec(t.s)) && !/^[=+-]/.test(m[1])) { name = m[1]; to = m[2]; } else if ((m = new RegExp(`^${REF}$`).exec(t.s))) {
      const line = (o) => o !== t && Math.abs(o.y1 - t.y1) < 0.3 * t.h, gap = (a, b) => Math.max(a.x0 - b.x1, b.x0 - a.x1), bar = texts.find((o) => o.s === '/' && line(o) && gap(o, t) < t.h), side = bar && texts.find((o) => line(o) && o !== bar && !o.tag && gap(o, bar) < t.h && o.x0 > bar.x0 !== t.x0 > bar.x0);
      if (side) r = { x0: Math.min(t.x0, side.x0), x1: Math.max(t.x1, side.x1), y0: t.y0, y1: t.y1 };
      const up = side || texts.find((o) => o !== t && !o.tag && /^[\w.+-]{1,16}$/.test(o.s) && Math.abs((o.x0 + o.x1 - t.x0 - t.x1) / 2) < 1.5 * t.h && Math.max(t.y0 - o.y1, o.y0 - t.y1) > -0.5 * t.h && Math.max(t.y0 - o.y1, o.y0 - t.y1) < 1.5 * t.h); if (!up) continue; name = up.s; to = m[1]; pinText.add(up);
    } else continue;
    const arrow = fills.filter((f) => f.x1 - f.x0 < 9 * u && f.y1 - f.y0 < 9 * u).map((f) => ({ f, d: boxDist(r, f.x0, f.y0, f.x1, f.y1) })).sort((a, b) => a.d - b.d)[0], f = arrow && arrow.d < 10 * u ? arrow.f : r;
    const ns = cn.filter((n) => !n.term && boxDist(f, n.x, n.y) < (f === r ? 6 : 1.5) * u); if (!ns.length) continue;
    const p = { id: terms.length, kind: 'jump', rings: [], dev: null, pin: null, name, to, x: ns[0].x, y: ns[0].y, nodes: ns }; ns.forEach((n) => { n.term = p; }); terms.push(p); pinText.add(t);
  }

  // ----- nối đất và chân không có vòng tròn (cuộn dòng, tiếp điểm...)
  const free = [], size = median(texts.filter((t) => pinText.has(t) || LOOSE.test(t.s)).map((t) => t.h)), axis = (n) => n.out.some((e) => { const o = end(e, n); return Math.abs(o.x - n.x) < 0.2 || Math.abs(o.y - n.y) < 0.2; });
  for (const t of texts) {
    if (pinText.has(t) || t.tag) continue;
    if (EARTH.test(t.s)) { const ns = cn.filter((n) => !n.term && boxDist(t, n.x, n.y) < 5.5 * u); if (ns.length) { const p = { id: terms.length, kind: 'earth', rings: [], dev: t.s, pin: null, x: ns[0].x, y: Math.min(...ns.map((n) => n.y)), nodes: ns }; ns.forEach((n) => { n.term = p; }); terms.push(p); } continue; }
    if (LOOSE.test(t.s) && t.h > 0.85 * size) for (const n of cn) if (!n.term && axis(n)) { const d = boxDist(t, n.x, n.y); if (d < 3.5 * u) free.push({ a: t, b: n, d: d + (n.out.every((e) => hyp(end(e, n).x - n.x, end(e, n).y - n.y) < 1.2 * u) ? u : 0) }); }
  }
  const loose = pairUp(free).map(({ a, b }) => ({ t: a, n: b, x: b.x, y: b.y }));
  // Gom các chân thành ký hiệu: hai chân thẳng hàng, gần nhau và không có dây nối thẳng ở giữa.
  const straight = (p, q) => { const dx = q.x - p.x, dy = q.y - p.y, L = hyp(dx, dy); let n = p.n, go = true; while (go) { go = false; for (const e of n.out) { const o = end(e, n), t = ((o.x - n.x) * dx + (o.y - n.y) * dy) / L; if (t > 0.1 && Math.abs((o.x - p.x) * dy - (o.y - p.y) * dx) / L < tol) { if (o === q.n || hyp(o.x - q.x, o.y - q.y) < tol) return true; if (hyp(o.x - p.x, o.y - p.y) < L) { n = o; go = true; break; } } } } return false; };
  const away = (p, q) => { const L = hyp(q.x - p.x, q.y - p.y); return p.n.out.some((e) => { const o = end(e, p.n); return ((o.x - p.x) * (q.x - p.x) + (o.y - p.y) * (q.y - p.y)) / (L * hyp(o.x - p.x, o.y - p.y)) < -0.95; }); }; // dây đi ra phía ngoài ký hiệu
  const syms = [], done1 = new Set();
  for (const vert of [true, false]) {
    const k = vert ? ['x', 'y'] : ['y', 'x'], L = loose.filter((p) => !done1.has(p)).sort((a, b) => a[k[0]] - b[k[0]] || a[k[1]] - b[k[1]]);
    const cand = []; for (const p of L) for (const q of L) { const d = q[k[1]] - p[k[1]]; if (d > u && d < 26 * u && Math.abs(p[k[0]] - q[k[0]]) < row) cand.push({ a: p, b: q, d }); }
    const A = new Set(); for (const { a, b } of cand.sort((p, q) => p.d - q.d)) if (!A.has(a) && !A.has(b) && (away(a, b) || away(b, a)) && !straight(a, b)) { A.add(a); A.add(b); done1.add(a); done1.add(b); syms.push({ pins: [a, b], vert }); }
  }
  for (const p of loose) if (!done1.has(p)) syms.push({ pins: [p], vert: true });
  for (const s of syms) { const P = s.pins; s.x0 = Math.min(...P.map((p) => p.x)); s.x1 = Math.max(...P.map((p) => p.x)); s.y0 = Math.min(...P.map((p) => p.y)); s.y1 = Math.max(...P.map((p) => p.y)); }
  const cs = [];
  for (const s of syms) for (const t of tags) if (!taken.has(t)) { const d = boxDist(t, s.x0, s.y0, s.x1, s.y1), right = t.x0 > s.x1; if (d < (right ? 5 : t.y1 < s.y0 ? 13 : 14) * u && t.y0 < s.y1) cs.push({ a: t, b: s, d: d + (right ? 4 * u : 0) }); }
  for (const { a, b } of pairUp(cs)) { b.dev = a.tag; b.label = a; }
  for (const s of syms) if (!s.dev) { const b = boxAt((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, u); if (b && !tags.some((t) => t !== b.t && !taken.has(t) && inside(b.r, (t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2))) { s.dev = b.t.tag; s.label = b.t; } }
  for (const s of [...syms].sort((a, b) => a.x0 - b.x0 || a.y0 - b.y0)) if (!s.dev) {
    const o = syms.filter((q) => q.dev && q !== s && q.pins.length === s.pins.length), l = o.filter((q) => Math.abs(q.y0 - s.y0) < row && q.x0 < s.x0 && s.x0 - q.x0 < 90 * u).sort((a, b) => b.x0 - a.x0)[0], t = o.filter((q) => Math.abs(q.x0 - s.x0) < row && q.y0 < s.y0 && s.y0 - q.y0 < 30 * u).sort((a, b) => b.y0 - a.y0)[0], q = s.vert ? l || t : t || l;
    if (q) { s.dev = q.dev; s.label = q.label; }
  }
  for (const s of syms) if (s.dev) for (const p of s.pins) { const q = { id: terms.length, kind: 'free', rings: [], dev: under(s.dev, p.x, p.y, s.label), label: s.label, sym: s, pin: p.t.s, x: p.x, y: p.y, nodes: [p.n], box: boxAt(p.x, p.y)?.r }; p.n.term = q; terms.push(q); }

  // ----- lần theo dây từ từng chân
  const dir = (e, from) => { const to = end(e, from), L = hyp(to.x - from.x, to.y - from.y); return [(to.x - from.x) / L, (to.y - from.y) / L]; };
  const back = (n, e, f) => { const i = dir(e, n), o = dir(f, n); return i[0] * o[0] + i[1] * o[1] > 0.2; };
  const plainT = (n) => n.out.length > 2 && !n.out.some((e, i) => n.out.some((f, j) => j > i && back(n, e, f)));
  const found = new Map(), open = [], hops = new Map(), name = (t) => t.kind === 'earth' ? t.dev : `${t.dev || '?'}:${t.pin || '?'}`;
  const hop = (j) => hops.get(j.id) || hops.set(j.id, { id: j.id, name: j.name, to: j.to, x: j.x, y: j.y, ends: [] }).get(j.id);
  for (const t of terms) for (const start of t.nodes) {
    if (!t.dev && !t.pin && t.kind !== 'jump') continue;
    let got = false; const ends = [], done = new Set(), todo = start.out.map((e) => ({ e, from: start, prev: null, amb: false }));
    while (todo.length) {
      const s = todo.pop(), to = end(s.e, s.from), k = s.e.i * 2 + (s.e.a === s.from ? 0 : 1);
      if (done.has(k)) continue; done.add(k);
      if (to.term) {
        if (to.term === t) continue;
        const o = to.term, pts = [[to.x, to.y]]; for (let q = s; q; q = q.prev) pts.push([q.from.x, q.from.y]);
        got = true;
        if (o.kind === 'jump') { if (t.kind === 'jump') { if (t.id < o.id) hop(t).ends.push({ jump: o.id, pts }); hop(o); } else if (t.dev) hop(o).ends.push({ a: name(t), da: t.dev, earth: t.kind === 'earth', pts, check: s.amb || !t.pin && t.kind !== 'earth' }); continue; }
        if (t.kind === 'jump') continue;
        if (t.box && t.box === o.box && (o.dev === t.dev || t.kind !== 'free' && o.kind !== 'free') && pts.every(([x, y]) => inside(t.box, x, y, u))) continue; // mạch bên trong thiết bị
        if (t.sym && t.sym === o.sym) continue; // hai chân của cùng một ký hiệu
        if (t.kind === 'earth' && o.kind === 'earth' || !o.dev && !o.pin) continue;
        const key = t.id < o.id ? t.id + '-' + o.id : o.id + '-' + t.id, amb = s.amb || name(t).includes('?') || name(o).includes('?');
        if (!found.has(key)) found.set(key, { a: name(t), b: name(o), da: t.dev || '?', db: o.dev || '?', ta: t.id, tb: o.id, pts, check: amb });
        continue;
      }
      const next = to.out.filter((f) => f !== s.e && (to.out.length === 2 || !back(to, s.e, f)));
      if (!next.length) ends.push({ n: to, s });
      const amb = s.amb || plainT(to); for (const e of next) todo.push({ e, from: to, prev: s, amb });
    }
    if (!got && t.kind !== 'earth' && t.kind !== 'jump' && t.dev) for (const { n, s } of ends) { // app không đọc được đầu kia
      if (t.box && inside(t.box, n.x, n.y, u) || n.out.length === 1 && hyp(n.x - start.x, n.y - start.y) < 5 * u) continue;
      const pts = [[n.x, n.y]]; for (let q = s; q; q = q.prev) pts.push([q.from.x, q.from.y]);
      const hint = texts.filter((x) => !x.tag && !pinText.has(x)).map((x) => ({ x, d: boxDist(x, n.x, n.y) })).filter((x) => x.d < 10 * u).sort((a, b) => a.d - b.d)[0];
      if (t.kind === 'free' && !hint) continue;
      open.push({ a: name(t), da: t.dev, ta: t.id, hint: hint?.x.s || '', pts }); break;
    }
  }
  return {
    pins: terms.filter((t) => t.dev && (t.kind === 'earth' || t.pin)).map((t) => ({ id: t.id, dev: t.dev, pin: t.pin, name: name(t), earth: t.kind === 'earth', x: t.x, y: t.y, r: t.rings.length > 1 || t.kind === 'plug' ? hyp(t.x1 - t.x0, t.y1 - t.y0) / 2 : u * 1.6 })),
    tags: tags.map((t) => { const b = boxes.find((o) => o.t === t), q = b ? null : boxAt((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2); return { dev: terms.find((p) => p.label === t && p.dev !== 'PE')?.dev || (q ? `${q.t.tag}-${t.tag}` : t.tag), x0: t.x0, y0: t.y0, x1: t.x1, y1: t.y1 }; }),
    links: [...found.values()], open, hops: [...hops.values()], u,
  };
}

// Gộp mọi trang thành danh sách thiết bị, tách theo từng tủ. info[i] = { panel, name } của trang i (từ mục lục PDF).
// strips[i] = bảng Terminal diagram nếu trang i là loại đó: dùng để đối chiếu và bổ sung dây.
export function merge(pages, info = [], strips = []) {
  const dev = new Map(), id = (p, d) => p + '|' + d, panel = (i) => info[i]?.panel || '';
  const get = (p, d) => dev.get(id(p, d)) || dev.set(id(p, d), { panel: p, name: d, pins: new Set(), links: [], open: [], pages: new Set() }).get(id(p, d));
  const byName = new Map(); info.forEach((m, i) => { if (m?.name) byName.set(id(m.panel || '', m.name), i); });
  const wires = new Map(), raw = [];
  pages.forEach((p, i) => { if (!p || strips[i]) return; for (const l of p.links) raw.push({ ...l, panel: panel(i), parts: [{ page: i, pts: l.pts }] }); });

  // Nối qua điểm chuyển trang: cùng tủ, cùng tên và trỏ đúng trang của nhau.
  const jumps = []; pages.forEach((p, i) => { if (p && !strips[i]) p.hops.forEach((h) => jumps.push({ ...h, page: i, panel: panel(i), near: [] })); });
  const at = new Map(jumps.map((j) => [j.page + ':' + j.id, j])), target = (j) => { const m = /^(.*)\/(.+)$/.exec(j.to); return byName.get(m ? id(m[1], m[2]) : id(j.panel, j.to)); };
  for (const j of jumps) j.goal = target(j);
  for (const j of jumps) for (const k of jumps) if (j !== k && j.name === k.name && j.goal === k.page && k.goal === j.page && (j.page !== k.page || j.id !== k.id)) j.near.push({ k, parts: [] });
  for (const j of jumps) for (const e of j.ends) if (e.jump !== undefined) { const k = at.get(j.page + ':' + e.jump); if (k) { j.near.push({ k, parts: [{ page: j.page, pts: e.pts }] }); k.near.push({ k: j, parts: [{ page: j.page, pts: e.pts }] }); } }
  const pinsOf = (j) => j.ends.filter((e) => e.a);
  for (const j of jumps) {
    j.joined = false; const seen = new Set([j]), todo = j.near.map((n) => ({ ...n }));
    while (todo.length) {
      const { k, parts } = todo.pop(); if (seen.has(k)) continue; seen.add(k); if (k.page !== j.page) j.joined = true;
      for (const e of pinsOf(j)) for (const f of pinsOf(k)) if (e.a !== f.a && !(e.earth && f.earth) && (j.page < k.page || j.page === k.page && j.id < k.id)) raw.push({ a: e.a, b: f.a, da: e.da, db: f.da, panel: j.panel, check: e.check || f.check, parts: [{ page: j.page, pts: e.pts }, ...parts, { page: k.page, pts: f.pts }] });
      for (const n of k.near) todo.push({ k: n.k, parts: [...parts, ...n.parts] });
    }
  }

  // Đối chiếu với bảng Terminal diagram.
  const table = new Map(), known = new Set();
  strips.forEach((s, i) => {
    if (!s) return; const m = /^(.*?)-(.+)$/.exec(s.strip), p = m[1] || panel(i), S = m[2]; known.add(id(p, S));
    for (const r of s.rows) {
      const o = /^((?:=[^+-]+)?(?:\+[^-]+)?)-(.+)$/.exec(r.dev); if (!o || o[2] === S && !r.to) continue; const far = o[1] && o[1] !== p, d = far ? r.dev : o[2], b = d === 'PE' ? 'PE' : `${d}:${r.to || '?'}`, a = `${S}:${r.pin}`, k = p + '|' + [a, b].sort().join('|');
      if (!table.has(k)) table.set(k, { panel: p, a, b, da: S, db: d, page: byName.get(id(p, /^\/(.+)\.\d+:\w$/.exec(r.ref)?.[1] || '')) ?? i, hit: false });
    }
  });
  const rows = new Map(); for (const r of table.values()) for (const k of [r.a, r.b]) { const q = r.panel + '|' + k; (rows.get(q) || rows.set(q, []).get(q)).push(r); }
  const tail = (d) => d.split('-').at(-1), pinOf = (n) => n.slice(n.lastIndexOf(':') + 1), kin = (x, y) => x === y || x.startsWith(y + '-') || y.startsWith(x + '-') || tail(x) === tail(y);
  for (const l of raw) {
    if (!known.has(id(l.panel, l.da)) && !known.has(id(l.panel, l.db)) || l.da === l.db) continue;
    const key = l.panel + '|' + [l.a, l.b].sort().join('|'), r = table.get(key);
    if (r) { r.hit = l.ok = true; l.check = false; continue; }
    for (const [s, o] of [['a', 'b'], ['b', 'a']]) { // cùng dây nhưng bảng ghi tên đầy đủ hơn, ví dụ LS-S02:1 thay vì LS:1
      const f = !l.ok && known.has(id(l.panel, l['d' + s])) && (rows.get(l.panel + '|' + l[s]) || []).find((x) => { const [n, d] = x.a === l[s] ? [x.b, x.db] : [x.a, x.da]; return pinOf(n) === pinOf(l[o]) && kin(d, l['d' + o]); });
      if (f) { f.hit = l.ok = true; l.check = false; [l[o], l['d' + o]] = f.a === l[s] ? [f.b, f.db] : [f.a, f.da]; }
    }
    if (!l.ok) l.off = true;
  }
  for (const r of table.values()) if (!r.hit) raw.push({ a: r.a, b: r.b, da: r.da, db: r.db, panel: r.panel, check: r.b.includes('?'), table: true, parts: [{ page: r.page, pts: [] }] });

  pages.forEach((p, i) => {
    if (!p || strips[i]) return;
    for (const t of p.tags) get(panel(i), t.dev).pages.add(i); // trang chỉ có tên (bố trí tủ, danh mục) cũng tính
    for (const q of p.pins) if (!q.earth) { const d = get(panel(i), q.dev); d.pins.add(q.pin); d.pages.add(i); }
  });
  for (const l of raw) {
    const name = [l.a, l.b].sort().join('|'); if (l.a === l.b) continue;
    l.key = (l.panel ? l.panel + '|' : '') + (name.includes('?') ? `${name}|${l.parts[0].page}|${l.ta ?? ''}|${l.tb ?? ''}` : name); l.page = l.parts[0].page;
    const o = wires.get(l.key); if (o) { if (l.ok) { o.ok = true; o.check = o.off = false; } else if (!l.check) o.check = false; for (const q of l.parts) if (!o.parts.some((x) => x.page === q.page && String(x.pts) === String(q.pts))) o.parts.push(q); continue; }
    wires.set(l.key, l);
    for (const d of new Set([l.da, l.db])) if (d !== '?' && !/^(PE|PEN|GND)\d?$/i.test(d)) { const x = get(l.panel, d); x.links.push(l); for (const q of l.parts) x.pages.add(q.page); for (const [n, e] of [[l.a, l.da], [l.b, l.db]]) if (e === d && pinOf(n) !== '?') x.pins.add(pinOf(n)); }
  }
  pages.forEach((p, i) => {
    if (!p || strips[i]) return; for (const o of p.open) { const d = dev.get(id(panel(i), o.da)); if (d) d.open.push({ ...o, page: i }); }
  });
  for (const j of jumps) if (!j.joined) for (const e of pinsOf(j)) { const d = dev.get(id(j.panel, e.da)); if (d && !e.earth) d.open.push({ a: e.a, da: e.da, hint: `${j.name} / ${j.to}`, pts: e.pts, page: j.page }); }
  for (const d of dev.values()) {
    d.links = d.links.map((l) => l.da === d.name ? { ...l, me: l.a, to: l.b } : { ...l, me: l.b, to: l.a }).sort((a, b) => natural(a.me, b.me) || natural(a.to, b.to));
    d.open.sort((a, b) => natural(a.a, b.a));
  }
  return [...dev.values()].sort((a, b) => natural(a.panel, b.panel) || natural(a.name, b.name));
}
