// Đọc trang "Terminal diagram" của EPLAN: bảng ghi sẵn từng cọc của một cầu đấu nối tới đâu.
export function readStrip(texts) {
  const find = (re) => texts.filter((t) => re.test(t.s)), mid = (t) => (t.x0 + t.x1) / 2;
  const heads = find(/^Target designation$/i).sort((a, b) => a.x0 - b.x0), cps = find(/^Connection point$/i).sort((a, b) => a.x0 - b.x0), term = find(/^Terminal$/i)[0];
  const title = find(/^(?:=[^\s+-]+)?(?:\+[^\s-]+)?-[A-Z0-9][\w.\-]*$/i).filter((t) => heads.length && t.y1 < heads[0].y0).sort((a, b) => b.h - a.h)[0];
  if (heads.length < 2 || cps.length < 2 || !term || !title) return null;
  const top = Math.max(...heads.map((t) => t.y1), ...cps.map((t) => t.y1), term.y1), cols = [heads[0], cps[0], term, heads[1], cps[1]].map(mid), page = find(/^Page \/ column$/i)[0];
  const rows = [];
  for (const t of texts.filter((x) => x.y0 > top && x.x0 > heads[0].x0 - 15 && x.x0 < cps[1].x1 + 20 || page && x.y0 > top && x.x0 > page.x0 - 45 && x.x0 < page.x1 && /^\/\S+:\w$/.test(x.s))) {
    let r = rows.find((o) => Math.abs(o.y - t.y1) < 0.5 * t.h); if (!r) rows.push(r = { y: t.y1, c: ['', '', '', '', ''], ref: '' });
    if (/^\/\S+:\w$/.test(t.s)) { r.ref = t.s; continue; }
    const isTag = /^[=+-]/.test(t.s) && t.s.length > 1, m = mid(t);
    const i = isTag && t.x0 < cols[1] ? 0 : isTag && t.x0 < cols[4] - 10 ? 3 : [1, 2, 4].reduce((b, k) => Math.abs(cols[k] - m) < Math.abs(cols[b] - m) ? k : b, 1);
    r.c[i] += (r.c[i] ? ' ' : '') + t.s;
  }
  rows.sort((a, b) => a.y - b.y);
  const out = []; let pin = null;
  for (const r of rows) { if (r.c[2]) pin = r.c[2]; if (!pin) continue; for (const [d, p] of [[r.c[0], r.c[1]], [r.c[3], r.c[4]]]) if (d) out.push({ pin, dev: d, to: p, ref: r.ref }); }
  return { strip: title.s, rows: out, pins: [...new Set(rows.map((r) => r.c[2]).filter(Boolean))] };
}

// Trang nào thuộc tủ nào, số trang bản vẽ là gì: lấy từ mục lục PDF ("=A+B/9 TÊN"), không có thì lấy ở khung tên.
export async function pageInfo(doc) {
  const out = [], walk = async (list) => {
    for (const x of list || []) {
      const m = /^((?:=[^\s+/]+)?(?:\+[^\s/]+)?)\/(\S+)\s*(.*)$/.exec(x.title.trim());
      if (m && m[1] && x.dest) try { const d = typeof x.dest === 'string' ? await doc.getDestination(x.dest) : x.dest, i = await doc.getPageIndex(d[0]); out[i] ??= { panel: m[1], name: m[2], title: m[3] }; } catch { /* mục lục trỏ tới trang không có trong file */ }
      if (x.items?.length) await walk(x.items);
    }
  };
  try { await walk(await doc.getOutline()); } catch { /* không có mục lục */ }
  return out;
}
export function frameInfo(texts) { // giá trị nằm cùng hàng bên phải nhãn trong khung tên
  const val = (re) => { const k = texts.find((t) => re.test(t.s)); if (!k) return ''; return texts.filter((t) => t !== k && Math.abs((t.y0 + t.y1 - k.y0 - k.y1) / 2) < 0.8 * k.h && t.x0 > k.x1 && t.x0 - k.x1 < 20 * k.h).sort((a, b) => a.x0 - b.x0)[0]?.s || ''; };
  return { place: val(/^LOCATION:?$/i), name: val(/^PAGE NAME:?$/i) };
}
