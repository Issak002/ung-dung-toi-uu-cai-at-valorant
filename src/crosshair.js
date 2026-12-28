// Đọc / ghi / vẽ mã tâm ngắm Valorant. Khoá lạ được giữ nguyên khi xuất lại.
export const COLORS = [
  { i: 0, name: 'Trắng', hex: '#FFFFFF' }, { i: 1, name: 'Xanh lá', hex: '#00FF00' }, { i: 2, name: 'Lục vàng', hex: '#7FFF00' },
  { i: 3, name: 'Vàng lục', hex: '#DFFF00' }, { i: 4, name: 'Vàng', hex: '#FFFF00' }, { i: 5, name: 'Xanh lơ', hex: '#00FFFF' },
  { i: 6, name: 'Hồng', hex: '#FF00FF' }, { i: 7, name: 'Đỏ', hex: '#FF0000' },
];
// giá trị mặc định của game: khoá nào vắng trong mã thì dùng số này
export const DEFAULTS = {
  c: 0, u: 'FFFFFFFF', b: 0, h: 1, t: 1, o: 0.5, d: 0, z: 2, a: 1, f: 1, s: 1, m: 0,
  '0b': 1, '0t': 2, '0l': 6, '0v': 6, '0g': 0, '0o': 3, '0a': 0.8, '0m': 0, '0f': 1,
  '1b': 1, '1t': 2, '1l': 2, '1v': 2, '1g': 0, '1o': 10, '1a': 0.35, '1m': 1, '1f': 1,
};
export const START = { ...DEFAULTS, c: 5, h: 1, o: 0.5, f: 0, '0l': 4, '0v': 4, '0o': 2, '0a': 1, '0f': 0, '1b': 0 };

export function parse(raw) {
  const t = String(raw).trim().split(';').map((s) => s.trim());
  if (!/^\d+$/.test(t[0]) || t.length < 2) throw new Error('Mã không hợp lệ. Mã đúng có dạng 0;P;c;5;h;0;…');
  const sec = { G: [], P: [], A: [], S: [] }; let cur = 'G';
  for (let i = 1; i < t.length;) {
    if ('PAS'.includes(t[i]) && t[i].length === 1) { cur = t[i++]; continue; }
    if (t[i] === '') { i++; continue; }
    if (t[i + 1] === undefined || t[i + 1] === '') throw new Error(`Mã bị thiếu giá trị sau "${t[i]}".`);
    sec[cur].push([t[i], t[i + 1]]); i += 2;
  }
  const v = { ...DEFAULTS }, extra = [];
  for (const [k, x] of sec.P) {
    if (!(k in DEFAULTS)) { extra.push([k, x]); continue; }
    if (k === 'u') { if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(x)) throw new Error('Màu tuỳ chỉnh trong mã không hợp lệ.'); v.u = x.toUpperCase().padEnd(8, 'F'); continue; }
    if (!Number.isFinite(+x)) throw new Error(`Giá trị "${x}" của "${k}" không phải là số.`);
    v[k] = +x;
  }
  if (!+v['0g']) v['0v'] = v['0l'];
  if (!+v['1g']) v['1v'] = v['1l'];
  return { ver: t[0], v, extra, other: { G: sec.G, A: sec.A, S: sec.S } };
}
export function serialize({ ver = '0', v, extra = [], other = { G: [], A: [], S: [] } }) {
  const out = [ver], flat = (l) => l.flatMap(([a, b]) => [a, b]);
  out.push(...flat(other.G), 'P');
  for (const k of Object.keys(DEFAULTS)) {
    if (k === 'u') { if (v.c === 8) out.push('u', v.u); continue; }
    if (k === '0v' && !v['0g']) continue;
    if (k === '1v' && !v['1g']) continue;
    if (v[k] !== DEFAULTS[k]) out.push(k, String(+(+v[k]).toFixed(3)));
  }
  out.push(...flat(extra));
  for (const s of ['A', 'S']) if (other[s].length) out.push(s, ...flat(other[s]));
  return out.join(';');
}
export const hexOf = (v) => (v.c === 8 ? '#' + v.u.slice(0, 6) : (COLORS[v.c] || COLORS[0]).hex);

export function rects(v) {
  const g = [];
  const lines = (p) => {
    const t = v[p + 't'], lh = v[p + 'l'], lv = v[p + 'g'] ? v[p + 'v'] : lh, o = v[p + 'o'], a = v[p + 'a'];
    if (!v[p + 'b'] || !t) return;
    const h = Math.floor(t / 2), r = [];
    if (lh) r.push([-o - lh - h, -h, lh, t], [o + t - h, -h, lh, t]);
    if (lv) r.push([-h, -o - lv - h, t, lv], [-h, o + t - h, t, lv]);
    g.push({ a, r });
  };
  lines('1'); lines('0');
  if (v.d) { const h = Math.floor(v.z / 2); g.push({ a: v.a, r: [[-h, -h, v.z, v.z]] }); }
  return g;
}
export function draw(ctx, v, cx, cy, k = 1) {
  const col = hexOf(v), R = (x, y, w, h) => ctx.fillRect(Math.round(cx) + x * k, Math.round(cy) + y * k, w * k, h * k);
  for (const { a, r } of rects(v)) for (const [x, y, w, h] of r) {
    if (v.h) {
      const t = v.t; ctx.globalAlpha = v.o; ctx.fillStyle = '#000';
      R(x - t, y - t, w + 2 * t, t); R(x - t, y + h, w + 2 * t, t); R(x - t, y, t, h); R(x + w, y, t, h);
    }
    ctx.globalAlpha = a; ctx.fillStyle = col; R(x, y, w, h);
  }
  ctx.globalAlpha = 1;
}
