import test from 'node:test'; import assert from 'node:assert/strict';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readPage } from '../src/extract.js'; import { analyze, merge } from '../src/engine.js'; import { samplePdf } from '../src/sample.js'; import { readStrip } from '../src/strips.js'; import { csv, pair } from '../src/labels.js';

const run = async (o) => { const doc = await pdfjs.getDocument({ data: samplePdf(o), verbosity: 0 }).promise; return merge([analyze(await readPage(await doc.getPage(1), pdfjs.OPS))]); };
const half = (c, xa, ctt, g, m) => `
CT1A:${c}S1 ${xa}:1|CT1B:${c}S1 ${xa}:2|CT1C:${c}S1 ${xa}:3|CT1A:${c}S2 CT1B:${c}S2|CT1B:${c}S2 CT1C:${c}S2|CT1C:${c}S2 ${xa}:4|${xa}:4 ${xa}:5|${xa}:5 ${xa}:6|${xa}:6 PE
${xa}:1 ${ctt}:1|${xa}:2 ${ctt}:3|${xa}:3 ${ctt}:5|${xa}:4 ${ctt}:7|${xa}:1 GDY:${g}|${xa}:2 GDY:${g + 1}|${xa}:3 GDY:${g + 2}|${xa}:5 GDY:${g + 3}
${ctt}:2 ${xa}:7|${ctt}:4 ${xa}:9|${ctt}:6 ${xa}:11|${ctt}:8 ${xa}:15|${xa}:7 ${xa}:8|${xa}:9 ${xa}:10|${xa}:11 ${xa}:12|${xa}:13 ${xa}:14|${xa}:14 ${xa}:15
${xa}:8 ${m[0]}|${xa}:13 ${m[1]}|${xa}:10 ${m[2]}|${xa}:14 ${m[3]}|${xa}:12 ${m[4]}|${xa}:15 ${m[5]}`;
const norm = (s) => s.trim().split(/[|\n]/).map((x) => x.trim().split(' ').sort().join(' ')).sort();
const WANT = norm(half(1, 'XA1', 'CTT1', 5, ['I1+', 'I1-', 'I2+', 'I2-', 'I3+', 'I3-'].map((x) => 'MM1:' + x)) + half(2, 'XA2', 'CTT2', 9, [11, 12, 13, 14, 15, 16].map((x) => 'PR1:X' + x)) + '\nXA3:1 XA3:2|XA3:3 XA3:4|XA3:2 PR1:X17|XA3:4 PR1:X18|PR1:X18 PE');

for (const [name, o] of Object.entries({ 'thường': {}, 'dây cắt tại nút': { split: 1 }, 'khung và nét đứt vẽ bằng đoạn rời': { lines: 1, split: 1 }, 'vòng tròn đa giác': { poly: 1 }, 'trang xoay 90': { rotate: 90 }, 'trang xoay 180': { rotate: 180, split: 1 }, 'trang xoay 270': { rotate: 270, lines: 1 } }))
  test('Dò đủ và đúng mọi dây: ' + name, async () => {
    const dev = await run(o), got = [...new Map(dev.flatMap((d) => d.links).map((l) => [l.key, l])).values()];
    assert.deepEqual(got.map((l) => [l.a, l.b].sort().join(' ')).sort(), WANT);
    assert.ok(got.every((l) => !l.check));
    assert.deepEqual(dev.flatMap((d) => d.open).map((x) => [x.a, x.hint]), [['XA3:1', 'z.k'], ['XA3:3', 'z.l']]);
  });
test('CTT1 đúng như bảng đã chốt', async () => {
  const d = (await run()).find((x) => x.name === 'CTT1');
  assert.deepEqual(d.links.map((l) => pair({ a: l.me, b: l.to })[0]), ['CTT1:1/XA1:1', 'CTT1:2/XA1:7', 'CTT1:3/XA1:2', 'CTT1:4/XA1:9', 'CTT1:5/XA1:3', 'CTT1:6/XA1:11', 'CTT1:7/XA1:4', 'CTT1:8/XA1:15']);
});
test('Nhiều trang: biết thiết bị có ở trang nào, dây trùng chỉ tính một lần', async () => {
  const doc = await pdfjs.getDocument({ data: samplePdf({ pages: 1 }), verbosity: 0 }).promise, out = []; for (let i = 1; i <= doc.numPages; i++) out.push(analyze(await readPage(await doc.getPage(i), pdfjs.OPS)));
  const dev = merge(out), get = (n) => dev.find((d) => d.name === n); assert.deepEqual([...get('CTT1').pages], [0, 2, 3]); assert.deepEqual([...get('XA1').pages], [0, 2]); assert.equal(get('CTT1').links.length, 8);
});
test('Nhiều tủ, dây qua trang và bảng Terminal diagram', () => {
  const pin = (id, dev, pin) => ({ id, dev, pin, name: `${dev}:${pin}`, x: 0, y: 0, r: 1 }), pts = [[0, 0], [1, 1]];
  const link = (a, b, more) => ({ a, b, da: a.split(':')[0], db: b.split(':')[0], ta: 1, tb: 2, pts, check: false, ...more }), end = (a) => ({ a, da: a.split(':')[0], pts });
  const page = (o) => ({ pins: [], tags: [], links: [], open: [], hops: [], u: 2, ...o });
  const pages = [
    page({ pins: [pin(1, 'FB1', '2')], hops: [{ id: 5, name: 'P', to: '12', ends: [end('FB1:2')] }] }),
    page({ pins: [pin(1, 'X1', '1'), pin(2, 'X1', '2')], links: [link('X1:2', 'LS:1'), link('X1:1', 'H1:9')], hops: [{ id: 7, name: 'P', to: '7', ends: [end('X1:1')] }, { id: 8, name: 'N', to: '99', ends: [end('X1:2')] }] }),
    null, page({ pins: [pin(1, 'X1', '1')], links: [link('X1:1', 'H1:9')] })];
  const info = [{ panel: '+A', name: '7' }, { panel: '+A', name: '12' }, { panel: '+A', name: '20' }, { panel: '+B', name: '7' }];
  const strips = [null, null, { strip: '+A-X1', rows: [{ pin: '1', dev: '-FB1', to: '2', ref: '/12.0:A' }, { pin: '2', dev: '-LS-S02', to: '1', ref: '/12.1:A' }, { pin: '3', dev: '-K1', to: 'A1', ref: '/12.2:A' }] }];
  const dev = merge(pages, info, strips), x = (p) => dev.find((d) => d.panel === p && d.name === 'X1');
  assert.deepEqual(x('+A').links.map((l) => [l.me, l.to, !!l.ok, !!l.off, !!l.table, l.parts.map((q) => q.page).join()]), [['X1:1', 'FB1:2', true, false, false, '0,1'], ['X1:1', 'H1:9', false, true, false, '1'], ['X1:2', 'LS-S02:1', true, false, false, '1'], ['X1:3', 'K1:A1', false, false, true, '1']]);
  assert.deepEqual(x('+A').open.map((o) => [o.a, o.hint]), [['X1:2', 'N / 99']]);
  assert.deepEqual(x('+B').links.map((l) => [l.to, !!l.off]), [['H1:9', false]]); // tủ khác có cùng tên thì không lẫn
});
test('Đọc bảng Terminal diagram', () => {
  const T = (s, x, y, w = s.length * 4, h = 8) => ({ s, h, x0: x, x1: x + w, y0: y - 6, y1: y });
  const head = [T('=P+A-X1', 200, 50, 60, 16), T('Target designation', 100, 100), T('Connection point', 190, 100, 8), T('Terminal', 240, 100, 8), T('Target designation', 300, 100), T('Connection point', 395, 100, 8), T('Page / column', 500, 100)];
  const r = readStrip([...head, T('-CT1A', 100, 120), T('1S1', 190, 120), T('1', 242, 120), T('-CTT1', 300, 120), T('1', 397, 120), T('/9.0:C', 490, 120), T('-GDY', 300, 135), T('5', 397, 135), T('2', 242, 150), T('=', 20, 150)]);
  assert.equal(r.strip, '=P+A-X1'); assert.deepEqual(r.rows.map((q) => [q.pin, q.dev, q.to]), [['1', '-CT1A', '1S1'], ['1', '-CTT1', '1'], ['1', '-GDY', '5']]); assert.equal(readStrip(head.slice(1, 3)), null);
});
test('CSV một cột, hai chiều, thêm tay được', () => {
  assert.equal(csv([{ a: 'CTT1:1', b: 'XA1:1' }, { a: '-X1:3', b: '' }, { a: 'a"b', b: 'c;d' }, { a: '', b: '' }]), '\ufeffCTT1:1/XA1:1\r\nXA1:1/CTT1:1\r\nX1:3\r\n"a""b/c;d"\r\n"c;d/a""b"\r\n');
});
test('Mạch rơ-le: chân không có vòng tròn, chỗ rẽ không vát phải được đánh dấu', () => {
  const segs = [], texts = [], S = (...p) => { for (let i = 2; i < p.length; i += 2) segs.push({ a: [p[i - 2], p[i - 1]], b: [p[i], p[i + 1]], dash: false }); };
  const T = (s, x, y) => texts.push({ s, h: 8, x0: x, x1: x + s.length * 4.4, y0: y - 6, y1: y });
  const ring = (x, y) => ({ x, y, r: 2.5, dot: false });
  S(100, 52.5, 100, 100); S(100, 100, 100, 110); S(94, 111, 100, 130); S(100, 130, 100, 140); // tiếp điểm thường mở K1 13-14
  S(100, 140, 100, 200); S(100, 200, 100, 206); S(90, 206, 110, 206, 110, 218, 90, 218, 90, 206); S(100, 218, 100, 224); S(100, 224, 100, 277.5); // cuộn hút K2
  S(100, 170, 200, 170, 200, 200); S(200, 200, 200, 205, 206, 205); S(200, 219, 205, 203); S(200, 219, 200, 224); // rẽ vuông góc sang nút S3 (tiếp điểm thường đóng 21-22)
  T('-X1', 75, 53); T('1', 106, 54); T('-K1', 70, 122); T('13', 103, 104); T('14', 103, 142); T('-K2', 70, 214); T('A1', 103, 202); T('A2', 103, 229); T('-X1', 75, 283); T('2', 106, 284); T('-S3', 170, 214); T('21', 203, 202); T('22', 203, 227); T('24VDC', 103, 75);
  const [...dev] = merge([analyze({ w: 842, h: 595, segs, texts, arcs: [], rects: [], circles: [ring(100, 50), ring(100, 280)] })]);
  const got = [...new Map(dev.flatMap((d) => d.links).map((l) => [l.key, l])).values()].map((l) => [l.a, l.b].sort().join(' ') + (l.check ? ' ?' : '')).sort();
  assert.deepEqual(got, ['K1:13 X1:1', 'K1:14 K2:A1 ?', 'K1:14 S3:21 ?', 'K2:A1 S3:21 ?', 'K2:A2 X1:2']);
});
