import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import { readPage, readTexts } from './extract.js';
import { readStrip, pageInfo, frameInfo } from './strips.js';
import { analyze, merge, natural } from './engine.js';
import { clean, pair, csv } from './labels.js';
import { samplePdf } from './sample.js';
globalThis.pdfjsWorker = worker; // chạy ngay trong trang để mở được bằng file:// và không cần mạng

const $ = (id) => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const KEY = 'nhan-dau-day';
let doc = null, img = null, pages = [], devs = [], info = [], panel = '', cur = null, page = 0, scale = 1, size = [1, 1], job = 0, drawing = null, labels = [], past = [];
try { labels = JSON.parse(localStorage.getItem(KEY) || '[]').filter((l) => l && typeof l === 'object').map((l) => ({ a: String(l.a ?? ''), b: String(l.b ?? ''), key: l.key ? String(l.key) : null, panel: String(l.panel || '') })); } catch { /* chưa có gì được lưu */ }

let tt; const toast = (s) => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2600); };
const say = (s) => { $('msg').hidden = !s; $('msg').textContent = s || ''; };

// ----- nhãn
const keep = () => { past.push(JSON.stringify(labels)); if (past.length > 100) past.shift(); };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(labels)); } catch { /* trình duyệt chặn lưu */ } };
function count() { const n = labels.flatMap(pair).length; $('n').textContent = n; $('save').disabled = $('copy').disabled = !n; $('clear').disabled = !labels.length; $('undo').disabled = !past.length; }
function drawLabels() {
  store(); count();
  $('list').replaceChildren(...(labels.length ? labels.map((l, i) => {
    const show = el('p', { textContent: pair(l).join('   ') }), tu = l.panel ? el('p', { textContent: `Tủ ${l.panel}` }) : '';
    const edit = (k, name) => { const e = el('input', { value: l[k], ariaLabel: `${name}, dòng ${i + 1}`, spellcheck: false }); let first = true; e.oninput = () => { if (first) { keep(); first = false; } l[k] = e.value; show.textContent = pair(l).join('   '); store(); count(); }; e.onchange = () => { first = true; }; return e; };
    const del = el('button', { textContent: 'Xóa', ariaLabel: `Xóa dòng ${i + 1}` }); del.onclick = () => { keep(); labels.splice(labels.indexOf(l), 1); refresh(); };
    return el('div', { className: 'item' }, el('div', {}, edit('a', 'Đầu 1'), edit('b', 'Đầu 2'), del), show, tu);
  }) : [el('p', { className: 'note', textContent: 'Chọn dây ở trên hoặc nhập tay. Mỗi dây cho hai nhãn, ví dụ CTT1:1/XA1:1 và XA1:1/CTT1:1.' })]));
}
const has = (l) => labels.some((x) => x.key === l.key);
function pick(list, on) {
  keep(); for (const l of list) if (on && !has(l)) labels.push({ a: l.me, b: l.to, key: l.key, panel: l.panel }); else if (!on) labels = labels.filter((x) => x.key !== l.key);
  refresh(); if (on) $('list').scrollTop = 1e6;
}
const refresh = () => { drawLabels(); drawDev(); overlay(); };

$('add').onsubmit = (e) => {
  e.preventDefault(); const a = clean($('ea').value), b = clean($('eb').value); if (!a && !b) { $('ea').focus(); return; }
  if (labels.some((l) => { if (l.panel !== panel) return false; const p = pair(l), q = pair({ a, b }); return p.length === q.length && q.every((s) => p.includes(s)); })) { toast('Nhãn này đã có trong danh sách'); return; }
  keep(); labels.push({ a, b, key: null, panel }); $('ea').value = $('eb').value = ''; refresh(); $('list').scrollTop = 1e6; $('ea').focus();
};
$('undo').onclick = () => { if (past.length) { labels = JSON.parse(past.pop()); refresh(); } };
$('clear').onclick = () => { keep(); labels = []; refresh(); toast('Đã xóa. Bấm Hoàn tác để lấy lại.'); };
const cloud = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null;
$('save').onclick = async () => {
  const d = new Date(), two = (n) => String(n).padStart(2, '0'), tu = new Set(labels.map((l) => l.panel)), one = tu.size === 1 ? [...tu][0].replace(/[^\w.+-]+/g, '') : '', filename = `nhan-dau-day${one ? '-' + one.replace(/^\+/, '') : ''}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.csv`, data = csv(labels);
  try {
    if (cloud) { const s = await cloud; if (!s) throw new Error('Trang này không tải file được, hãy dùng Sao chép'); await s.save({ filename, data }); } else { const a = el('a', { href: URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' })), download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  } catch (e) { toast('Chưa lưu được file: ' + (e?.message || 'bị từ chối')); }
};
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(labels.flatMap(pair).join('\r\n')); toast('Đã sao chép, dán được vào Excel'); } catch { toast('Máy không cho sao chép, hãy dùng Xuất CSV'); } };

// ----- thiết bị
const mine = () => devs.filter((d) => d.panel === panel), dev = () => devs.find((d) => d.panel === panel && d.name === cur);
const panels = () => [...new Set(devs.map((d) => d.panel))];
function drawPanels() {
  const all = panels(); $('pick').hidden = all.length < 2;
  $('panel').replaceChildren(...all.map((p) => { const place = info.find((m) => m?.panel === p && m.place)?.place; return el('option', { value: p, textContent: (p || 'Chưa rõ tủ') + (place ? ` · ${place}` : '') }); })); $('panel').value = panel;
}
const firstPage = (p) => { const s = mine().flatMap((d) => [...d.pages]); return s.length ? Math.min(...s) : info.findIndex((m) => m?.panel === p); };
function toPanel(p) { // giữ nguyên thiết bị đang xem nếu tủ kia cũng có
  panel = p; $('panel').value = p; unfilter(); if (dev()) jump(sorted(dev())[0]); else { cur = null; $('q').value = ''; const i = firstPage(p); if (i >= 0) show(i); drawDev(); }
}
$('panel').onchange = () => toPanel($('panel').value);
function choose(name, move = true) {
  cur = name; $('q').value = name || ''; drawDev(); $('res').scrollTop = 0; const d = dev();
  if (d && !d.pages.has(page)) jump(nextPage(d, 1)); else { overlay(); if (d && move) center(); }
}
// Trang kế tiếp (hoặc trước đó) có thiết bị; hết thì vòng lại từ đầu.
const sorted = (d) => { const s = [...d.pages].sort((a, b) => a - b), f = only ? s.filter((i) => only.has(i)) : []; return f.length ? f : s; }; // đang lọc thì chỉ đi trong các trang đã lọc
const nextPage = (d, way) => { const s = sorted(d); return way > 0 ? s.find((i) => i > page) ?? s[0] : s.findLast((i) => i < page) ?? s.at(-1); };
const jump = (i) => show(i).then(() => { if (page === i) center(); });
function step(way) {
  const d = dev(); if (!d) return; const i = nextPage(d, way); if (i === page) { center(); toast(`${d.name} chỉ có ở trang ${page + 1}`); return; }
  if (way > 0 ? i < page : i > page) toast(`Đã hết, quay lại trang ${i + 1}`); jump(i);
}
// ----- lọc theo trang và sắp xếp
let only = null; const SORT = 'nhan-dau-day-sort'; // only: các trang đang lọc (tính từ 0), null là không lọc
const pagesIn = (v) => { const s = new Set(); for (const m of v.matchAll(/(\d+)(?:\s*[-–]\s*(\d+))?/g)) for (let i = +m[1], z = Math.min(+(m[2] || i), pages.length); i <= z; i++) if (i > 0) s.add(i - 1); return /\d/.test(v) ? s : null; };
const byPage = () => $('sort').value === 'page', at1 = (l) => Math.min(...l.filter((i) => !only || only.has(i))), shown = (l) => !only || l.some((i) => only.has(i));
const linkPages = (l) => l.parts.map((q) => q.page), pinPages = (n) => pages.flatMap((p, i) => p && (info[i]?.panel || '') === panel && p.pins.some((t) => t.name === n) ? [i] : []);
const order = (list, on) => byPage() ? list.map((x, i) => [x, at1(on(x)), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]) : list;
const unfilter = () => { only = null; $('only').value = ''; };
const freeBtn = () => { const b = el('button', { textContent: 'Bỏ lọc' }); b.onclick = () => { unfilter(); drawDev(); }; return b; };
let wait = 0; $('only').oninput = () => { only = pagesIn($('only').value); drawDev(); clearTimeout(wait); if (only?.size) wait = setTimeout(() => { if (only?.size && !only.has(page)) { const d = dev(), i = [...only].find((x) => d?.pages.has(x)) ?? [...only][0]; if (i < pages.length) d?.pages.has(i) ? jump(i) : show(i); } }, 500); };
try { if (localStorage.getItem(SORT) === 'page') $('sort').value = 'page'; } catch { /* không lưu được thì dùng mặc định */ }
$('sort').onchange = () => { try { localStorage.setItem(SORT, $('sort').value); } catch { /* như trên */ } drawDev(); };
const elsewhere = (q) => { const m = q ? devs.filter((x) => x.panel !== panel && x.name.toUpperCase().includes(q)).sort((a, b) => (b.name.toUpperCase() === q) - (a.name.toUpperCase() === q) || natural(a.panel, b.panel) || natural(a.name, b.name)) : []; if (!m.length) return []; return [el('p', { className: 'note', textContent: 'Có ở tủ khác:' }), el('div', { className: 'devs' }, ...m.slice(0, 40).map((x) => { const b = el('button', {}, x.name, el('small', { textContent: `Tủ ${x.panel}` })); b.onclick = () => { panel = x.panel; $('panel').value = panel; unfilter(); choose(x.name); }; return b; }))]; };
function drawDev() {
  const q = $('q').value.trim().toUpperCase().replace(/^-/, ''), box = $('res'), d = dev();
  if (!mine().length && !(devs.length && q)) { box.replaceChildren(el('p', { className: 'note', textContent: doc || img ? 'Trang này không có dữ liệu để dò. Hãy nhập nhãn bằng tay ở phần bên dưới.' : 'Mở bản vẽ để xem danh sách thiết bị.' })); return; }
  if (!d) {
    const m = order(mine().filter((x) => x.name.toUpperCase().includes(q) && shown([...x.pages])).sort((a, b) => b.name.toUpperCase().startsWith(q) - a.name.toUpperCase().startsWith(q) || natural(a.name, b.name)), (x) => [...x.pages]);
    box.replaceChildren(...(m.length ? [el('div', { className: 'devs' }, ...m.slice(0, 300).map((x) => { const b = el('button', {}, x.name, el('small', { textContent: x.pins.size ? `${x.pins.size} chân` : 'chỉ có tên' })); b.onclick = () => choose(x.name); return b; }))] : [el('p', { className: 'note', textContent: only ? `Trang ${$('only').value.trim()} không có thiết bị nào${q ? ` tên chứa "${q}"` : ''}.` : `Không thấy thiết bị nào có tên chứa "${q}"${panels().length > 1 ? ' trong tủ này' : ''}.` }), ...(only ? [freeBtn()] : []), ...elsewhere(q)])); return;
  }
  let nav = []; const links = order(d.links.filter((l) => shown(linkPages(l))), linkPages), all = links.length > 0 && links.every(has), multi = pages.length > 1;
  const head = el('div', { className: 'bar' }, el('h3', { textContent: d.name })), back = el('button', { textContent: 'Tất cả thiết bị' }); back.onclick = () => { choose(null); $('q').focus({ preventScroll: true }); };
  if (links.length) { const b = el('button', { textContent: all ? 'Bỏ chọn hết' : 'Chọn hết' }); b.onclick = () => pick(links, !all); head.append(b); } head.append(back);
  const at = el('div', { className: 'at' });
  if (multi) {
    const s = sorted(d), go = (t, way) => { const b = el('button', { textContent: t }); b.onclick = () => step(way); return b; };
    if (s.length < 2) { if (!only) at.append(el('span', { className: 'note', textContent: `Chỉ có ở trang ${s[0] + 1}` })); } else at.append(go('‹ Trang trước', -1), go('Trang tiếp theo ›', 1)); if (s.length > 1) nav = [el('div', { className: 'chips', ariaLabel: `Có ở ${s.length} trang` }, ...s.map((i) => { const b = el('button', { className: 'go', textContent: i + 1, ariaLabel: `Đến trang ${i + 1}` }); if (i === page) b.setAttribute('aria-current', 'page'); b.onclick = () => jump(i); return b; }))];
  }
  if (only) at.prepend(el('span', { className: 'note', textContent: `Đang lọc trang ${$('only').value.trim()}: ${links.length}/${d.links.length} dây` }), freeBtn());
  const same = devs.filter((x) => x.name === d.name && x.panel !== d.panel);
  if (same.length) { const b = el('button', { textContent: 'Tủ tiếp theo ›', title: `Tủ tiếp theo có ${d.name}` }); b.onclick = () => toPanel((same.find((x) => natural(x.panel, d.panel) > 0) || same[0]).panel); at.append(b); }
  at.append(...nav);
  const rows = links.map((l) => {
    const c = el('input', { type: 'checkbox', checked: has(l) }), t = el('span', {}, el('b', { textContent: l.me }), el('i', { textContent: '↔' }), el('b', { textContent: l.to }));
    const note = l.key.includes('?') ? 'Thiếu tên hoặc số chân, hãy sửa trong danh sách nhãn' : l.off ? 'Bảng Terminal diagram không ghi dây này, cần xem lại' : l.check ? 'Chỗ rẽ không rõ hướng, cần xem lại bản vẽ' : '';
    if (note) t.append(el('em', { textContent: note })); else if (l.table) t.append(el('em', { className: 'fine', textContent: 'Lấy từ bảng Terminal diagram' })); else if (l.ok) t.append(el('em', { className: 'fine', textContent: 'Khớp bảng Terminal diagram' }));
    c.onchange = () => pick([l], c.checked);
    return wireRow(l, el('label', { className: 'wire' }, c, t, where(l, multi)));
  });
  const linked = new Set(d.links.flatMap((l) => [l.da === d.name ? l.a : '', l.db === d.name ? l.b : '']));
  const miss = [...d.pins].map((p) => `${d.name}:${p}`).filter((n) => !linked.has(n) && (!only || shown(pinPages(n)))).sort(natural); const lost = (byPage() ? order(miss, pinPages) : miss).map((n) => {
    const o = d.open.find((x) => x.a === n), b = el('button', { textContent: 'Nhập tay' }); b.onclick = () => { $('ea').value = n; $('eb').value = ''; $('eb').focus(); };
    return wireRow(o, el('div', { className: 'wire' }, el('span'), el('span', {}, el('b', { textContent: n }), el('em', { textContent: o?.hint ? `Dây đi tới "${o.hint}", app không biết đầu kia` : 'Không tìm thấy đầu kia' })), b));
  });
  const none = only && !rows.length && !lost.length ? [el('p', { className: 'note', textContent: `${d.name} không có dây nào ở trang đang lọc.` })] : !rows.length && !lost.length ? [el('p', { className: 'note', textContent: 'Bản vẽ chỉ có tên thiết bị này, không thấy chân nào.' })] : [];
  box.replaceChildren(head, ...(at.childNodes.length ? [at] : []), ...none, ...rows, ...lost);
}
function where(l, multi) { if (!multi) return el('span'); const b = el('button', { type: 'button', className: 'note', textContent: `tr. ${[...new Set(l.parts.map((q) => q.page + 1))].slice(0, 3).join(', ')}`, ariaLabel: `Xem ở trang ${l.page + 1}` }); b.onclick = (e) => { e.preventDefault(); const s = [...new Set(l.parts.map((q) => q.page))]; jump(s[(s.indexOf(page) + 1) % s.length]); }; return b; }
function wireRow(l, e) { if (l) { e.onmouseenter = () => overlay(l); e.onmouseleave = () => overlay(); } return e; }
$('q').oninput = () => { const v = $('q').value.trim().toUpperCase().replace(/^-/, ''); const all = mine(), d = all.find((x) => x.name.toUpperCase() === v); if (d && !all.some((x) => x !== d && x.name.toUpperCase().startsWith(v))) { if (cur !== d.name) { const s = $('q').value; choose(d.name); $('q').value = s; } } else { cur = null; drawDev(); overlay(); } };
$('q').onkeydown = (e) => { if (e.key !== 'Enter') return; const v = $('q').value.trim().toUpperCase().replace(/^-/, ''), d = mine().find((x) => x.name.toUpperCase() === v); if (d && d.name === cur) step(e.shiftKey ? -1 : 1); else if (d) choose(d.name); else $('res').querySelector('.devs button')?.click(); };

// ----- bản vẽ
const here = () => (dev()?.links || []).flatMap((l) => l.parts.filter((q) => q.page === page && q.pts.length).map((q) => ({ key: l.key, pts: q.pts })));
function overlay(hot) {
  const ov = $('ov'), p = pages[page]; ov.setAttribute('viewBox', `0 0 ${size[0]} ${size[1]}`); ov.replaceChildren(); if (!p) return;
  const S = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); ov.append(e); return e; }, d = dev();
  const line = (l, c) => S('polyline', { points: l.pts.map((q) => q.join()).join(' '), 'stroke-width': p.u * 1.7, class: c });
  if (d) for (const l of here()) line(l, has(l) ? 'on' : '');
  if (hot) for (const q of hot.parts || [hot]) if (q.page === page && q.pts.length) line(q, 'hot');
  for (const t of p.tags) { const e = S('rect', { x: t.x0 - p.u, y: t.y0 - p.u, width: t.x1 - t.x0 + 2 * p.u, height: t.y1 - t.y0 + 2 * p.u, class: t.dev === cur ? 'me' : '' }); if (devs.some((x) => x.panel === panel && x.name === t.dev)) e.onclick = () => choose(t.dev, false); }
  for (const t of p.pins) if (!t.earth) S('circle', { cx: t.x, cy: t.y, r: Math.max(t.r, p.u * 1.4), class: t.dev === cur ? 'me' : '' }).onclick = () => choose(t.dev, false);
}
const box = $('scroll');
// Đang gõ thì thôi ghim bản vẽ (điện thoại). Trả lại chậm một nhịp để cú bấm đầu tiên không rơi vào bản vẽ.
let typing = 0; const main = document.querySelector('main'), field = (e) => e.target.matches('input:not([type=checkbox])');
addEventListener('focusin', (e) => { if (field(e)) { clearTimeout(typing); main.classList.add('typing'); } }); addEventListener('focusout', (e) => { if (field(e)) { clearTimeout(typing); typing = setTimeout(() => main.classList.remove('typing'), 400); } });
const lay = () => { const s = $('sheet').style; s.width = size[0] * scale + 'px'; s.height = size[1] * scale + 'px'; };
async function paint() {
  if (img || !doc) return; const id = ++job; drawing?.cancel(); const pg = await doc.getPage(page + 1); if (id !== job) return;
  const [w, h] = size, k = Math.min(scale * (devicePixelRatio || 1), Math.sqrt(16e6 / (w * h))), c = el('canvas'); const vp = pg.getViewport({ scale: k }); c.width = vp.width; c.height = vp.height;
  try { drawing = pg.render({ canvasContext: c.getContext('2d'), viewport: vp }); await drawing.promise; } catch { return; }
  if (id === job) { $('cv').width = c.width; $('cv').height = c.height; $('cv').getContext('2d').drawImage(c, 0, 0); }
}
let pt; function zoom(f, x = box.clientWidth / 2, y = box.clientHeight / 2) {
  const old = scale, r = $('sheet').getBoundingClientRect(), b = box.getBoundingClientRect(), px = (b.left + x - r.left) / old, py = (b.top + y - r.top) / old;
  scale = Math.min(8, Math.max(0.1, scale * f)); lay(); const n = $('sheet').getBoundingClientRect(); box.scrollLeft += n.left + px * scale - b.left - x; box.scrollTop += n.top + py * scale - b.top - y;
  clearTimeout(pt); pt = setTimeout(paint, 180);
}
const fit = () => { scale = Math.min(box.clientWidth / size[0], box.clientHeight / size[1]) * 0.98 || 1; lay(); paint(); };
function center() { // đưa cả thiết bị và các đầu nối của nó vào khung nhìn
  const d = dev(), p = pages[page]; if (!d || !p) return; const P = [...p.pins.filter((t) => t.dev === cur).map((t) => [t.x, t.y]), ...here().flatMap((l) => l.pts), ...p.tags.filter((t) => t.dev === cur).flatMap((t) => [[t.x0, t.y0], [t.x1, t.y1]])]; if (!P.length) return;
  const X = P.map((q) => q[0]), Y = P.map((q) => q[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), m = p.u * 14;
  scale = Math.min(4, Math.max(0.2, Math.min(box.clientWidth / (x1 - x0 + 2 * m), box.clientHeight / (y1 - y0 + 2 * m)))); lay();
  const r = $('sheet').getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollLeft += r.left + (x0 + x1) / 2 * scale - b.left - box.clientWidth / 2; box.scrollTop += r.top + (y0 + y1) / 2 * scale - b.top - box.clientHeight / 2; paint();
}
async function show(i) {
  page = i; $('go').value = i + 1; $('total').textContent = `/ ${img ? 1 : doc.numPages}`; $('go').disabled = !!img; $('prev').disabled = i === 0; $('next').disabled = img ? true : i >= doc.numPages - 1;
  const m = info[i]; $('fname').textContent = m ? `${m.panel}/${m.name} ${m.title || ''}` : title; $('fname').title = title;
  if (m && m.panel !== panel && devs.some((d) => d.panel === m.panel)) { panel = m.panel; $('panel').value = panel; if (only && !only.has(i)) unfilter(); if (cur && !dev()) { cur = null; $('q').value = ''; } drawDev(); }
  if (!img) { const v = (await doc.getPage(i + 1)).getViewport({ scale: 1 }); if (page !== i) return; size = [v.width, v.height]; } fit(); overlay(); if (cur) drawDev();
}
$('go').onfocus = () => $('go').select();
$('go').onkeydown = (e) => { if (e.key === 'Enter') $('go').blur(); };
$('go').onchange = () => { const n = parseInt($('go').value, 10), max = doc?.numPages || 1; if (n >= 1 && n <= max) { if (n - 1 !== page) show(n - 1); else $('go').value = n; } else { toast(`Bản vẽ có ${max} trang`); $('go').value = page + 1; } };
$('prev').onclick = () => show(page - 1); $('next').onclick = () => show(page + 1); $('in').onclick = () => zoom(1.35); $('out').onclick = () => zoom(1 / 1.35); $('fit').onclick = fit;
box.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const b = box.getBoundingClientRect(); zoom(Math.exp(-e.deltaY / 300), e.clientX - b.left, e.clientY - b.top); }, { passive: false });
let pan = null; box.onpointerdown = (e) => { if (e.pointerType === 'mouse' && e.button === 0) pan = [e.clientX, e.clientY, box.scrollLeft, box.scrollTop]; };
addEventListener('pointermove', (e) => { if (!pan) return; const dx = e.clientX - pan[0], dy = e.clientY - pan[1]; if (Math.hypot(dx, dy) > 4) box.classList.add('drag'); box.scrollLeft = pan[2] - dx; box.scrollTop = pan[3] - dy; });
addEventListener('pointerup', () => { pan = null; box.classList.remove('drag'); });
let pinch = 0; box.addEventListener('touchmove', (e) => { if (e.touches.length !== 2) return; e.preventDefault(); const [p, q] = e.touches, L = Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY), b = box.getBoundingClientRect(); if (pinch) zoom(L / pinch, (p.clientX + q.clientX) / 2 - b.left, (p.clientY + q.clientY) / 2 - b.top); pinch = L; }, { passive: false });
box.addEventListener('touchend', () => { pinch = 0; });

let load = 0, title = '';
async function open(name, data, isImage) {
  const id = ++load; job++; drawing?.cancel(); if (doc) doc.loadingTask.destroy(); doc = img = null; pages = []; devs = []; info = []; panel = ''; cur = null; title = name; $('q').value = ''; $('fname').textContent = name; unfilter(); $('view2').hidden = true; drawPanels(); say('Đang mở bản vẽ...');
  try {
    if (isImage) {
      const b = await createImageBitmap(data); if (id !== load) return; img = b; const c = $('cv'), k = Math.min(1, Math.sqrt(16e6 / (b.width * b.height))); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); size = [b.width, b.height];
    } else { const d = await pdfjs.getDocument({ data, verbosity: 0, isEvalSupported: false }).promise; if (id !== load) { d.loadingTask.destroy(); return; } doc = d; }
  } catch (e) { if (id !== load) return; $('empty').hidden = false; $('scroll').hidden = $('tools').hidden = true; drawDev(); say(e?.name === 'PasswordException' ? 'File PDF này có mật khẩu. Hãy lưu lại bản không khóa rồi mở.' : 'Không mở được file này. Hãy kiểm tra lại đó là file PDF hoặc ảnh.'); return; }
  $('empty').hidden = true; $('scroll').hidden = $('tools').hidden = false; await show(0); if (id !== load) return;
  if (img) { drawDev(); say('Ảnh chụp chỉ dùng để xem. App chưa tự dò dây trên ảnh, hãy nhập nhãn bằng tay hoặc mở file PDF gốc.'); return; }
  let bad = 0, seen = performance.now(); const out = [], strips = [], meta = await pageInfo(doc); if (id !== load) return;
  for (let i = 0; i < doc.numPages; i++) {
    say(`Đang dò dây, trang ${i + 1}/${doc.numPages}`); if (performance.now() - seen > 60) { await new Promise((r) => setTimeout(r)); seen = performance.now(); } if (id !== load) return;
    try {
      const pg = await doc.getPage(i + 1), texts = await readTexts(pg), f = frameInfo(texts); strips[i] = readStrip(texts);
      if (meta[i]) meta[i].place = f.place; else if (f.name && f.place) meta[i] = { panel: f.place, name: f.name };
      if (!strips[i]) out[i] = analyze(await readPage(pg, pdfjs.OPS, texts)); if (i !== page) pg.cleanup();
    } catch (e) { console.error(e); out[i] = null; bad++; } if (id !== load) return;
  }
  out.length = doc.numPages; info = meta; pages = out; devs = merge(pages, info, strips); const wires = (p) => devs.reduce((n, d) => n + (d.panel === p ? d.links.length : 0), 0), all = panels(), most = Math.max(0, ...all.map(wires)); // bỏ qua phần GENERAL chỉ có sơ đồ một sợi
  panel = [info[page]?.panel, ...all].find((p) => all.includes(p) && wires(p) >= most / 5) ?? '';
  $('view2').hidden = pages.length < 2 || !devs.length; drawPanels(); drawDev(); if (info[page]?.panel !== panel && firstPage(panel) >= 0) show(firstPage(panel)); else overlay();
  say(!devs.length ? 'Không đọc được tên thiết bị trong PDF này. Có thể đây là bản scan. Hãy nhập nhãn bằng tay.' : bad ? `Có ${bad} trang không đọc được.` : '');
}
const take = async (f) => { if (!f) return; const im = f.type.startsWith('image/'); open(f.name, im ? f : new Uint8Array(await f.arrayBuffer()), im); };
$('file').onchange = (e) => { take(e.target.files[0]); e.target.value = ''; };
$('sample').onclick = async () => { await open('Bản vẽ mẫu', samplePdf()); choose('CTT1'); };
const V = $('view'); addEventListener('dragover', (e) => { e.preventDefault(); V.classList.add('drop'); }); addEventListener('dragleave', (e) => { if (!e.relatedTarget) V.classList.remove('drop'); }); addEventListener('drop', (e) => { e.preventDefault(); V.classList.remove('drop'); take(e.dataTransfer.files[0]); });
addEventListener('resize', () => { if (doc || img) lay(); });
drawLabels(); drawDev();
