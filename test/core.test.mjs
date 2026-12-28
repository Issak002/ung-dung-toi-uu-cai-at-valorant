import test from 'node:test'; import assert from 'node:assert/strict';
import * as S from '../src/stats.js'; import * as X from '../src/crosshair.js';
import opt from '../optimizer.js';
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} ~ ${b}`);
test('cm/360 và hệ số scope khớp số đã công bố', () => {
  near(S.cm360(800, 0.4), 40.8, 0.05); near(S.focalMult(1.25), 0.870, 0.001); near(S.focalMult(2.5), 0.747, 0.001); near(S.focalMult(3.5), 0.731, 0.001);
});
const flick = (g, d = 20, side = 1) => { // nhịp đầu tới g*d rồi chỉnh về d
  const s = [], mj = (x) => { x = S.clamp(x, 0, 1); return 10 * x ** 3 - 15 * x ** 4 + 6 * x ** 5; };
  for (let t = 0; t <= 800; t += 4) s.push({ t, x: side * (g * d * mj((t - 200) / 200) + (1 - g) * d * mj((t - 480) / 180)), y: 0 });
  return s;
};
test('nhận ra vẩy quá đà và vẩy hụt', () => {
  for (const g of [0.8, 1.2]) for (const sd of [1, -1]) { const a = S.analyzeFlick(flick(g, 20, sd), { x: 20 * sd, y: 0 }); near(a.gain, g, 0.03); assert.equal(a.side, sd > 0 ? 'R' : 'L'); assert.equal(a.corrections, 1); near(a.onset, 215, 30); }
});
test('nhận xét thói quen đúng chiều', () => {
  const mk = (g) => Array.from({ length: 12 }, (_, i) => { const s = i % 2 ? 1 : -1; return { misses: 0, a: S.analyzeFlick(flick(g, 20, s), { x: 20 * s, y: 0 }) }; });
  assert.match(S.habits(mk(1.2))[0].t, /quá đà/); assert.match(S.habits(mk(0.75))[0].t, /hụt/); assert.match(S.habits(mk(0.97))[0].t, /hợp lý/);
});
test('tìm lại được sens tối ưu giả lập', () => {
  const r = rng(7), errs = [];
  for (let k = 0; k < 40; k++) {
    const lv = [0.7, 0.84, 1, 1.19, 1.42].map((m) => { const v = 0.4 * m, c = 0.9 * Math.exp(1.2 * Math.log(v / 0.34) ** 2); return { value: v, flicks: Array.from({ length: 12 }, () => c * Math.exp(0.22 * (r() + r() + r() - 1.5))), track: Array.from({ length: 8 }, () => 2 * c * (0.8 + 0.4 * r())) }; });
    errs.push(Math.abs(Math.log(S.pickBest(lv, r, 100).best / 0.34)));
  }
  assert.ok(S.median(errs) < 0.12, 'sai số trung vị ' + S.median(errs));
});
test('phản xạ: chênh rõ thì kết luận, như nhau thì không', () => {
  const r = rng(3), g = (m) => Array.from({ length: 12 }, () => m + 50 * (r() - 0.5));
  const a = S.rankReaction({ do: g(280), tim: g(235), vang: g(285) }, r); assert.equal(a.rank[0].key, 'tim'); assert.ok(a.clear);
  let c = 0; for (let i = 0; i < 40; i++) if (S.rankReaction({ a: g(250), b: g(250), c: g(250), d: g(250) }, r, 300).clear) c++; assert.ok(c <= 14, c + '/40');
});
test('màu tâm không trùng màu địch', () => {
  assert.notEqual(S.rankCrosshair(X.COLORS, '#F2303A', ['#b9a88c']).at(0).name, 'Đỏ'); assert.ok(['Vàng', 'Vàng lục', 'Lục vàng'].includes(S.rankCrosshair(X.COLORS, '#F4EE3A', ['#444444']).at(-1).name));
});
test('mã tâm: đọc rồi ghi giữ nguyên nội dung', () => {
  for (const c of ['0;P;c;5;h;0;f;0;0l;4;0o;2;0a;1;0f;0;1b;0', '0;s;1;P;c;8;u;FF70CDFF;h;0;b;1;0l;4;0v;7;0g;1;xx;3;S;c;4;o;1']) {
    const p = X.parse(c), q = X.parse(X.serialize(p)); assert.deepEqual(q, p);
  }
  assert.equal(X.parse('0;P;0l;4').v['0v'], 4); assert.throws(() => X.parse('hello')); assert.throws(() => X.parse('0;P;c')); assert.throws(() => X.parse('0;P;c;abc'));
});
test('đọc kết quả reg query', () => {
  const o = '\r\nHKEY_CURRENT_USER\\X\r\n    C:\\Riot Games\\V A.exe    REG_SZ    SwapEffectUpgradeEnable=1;GpuPreference=1;\r\n    N    REG_DWORD    0x1f\r\n\r\n';
  assert.equal(opt.parseReg(o, 'c:\\riot games\\v a.exe').data, 'SwapEffectUpgradeEnable=1;GpuPreference=1;'); assert.equal(opt.parseReg(o, 'N').data, '31'); assert.equal(opt.parseReg(o, 'Z'), null);
  assert.equal(opt.mergeGpu('SwapEffectUpgradeEnable=1;GpuPreference=1;'), 'SwapEffectUpgradeEnable=1;GpuPreference=2;'); assert.equal(opt.mergeGpu(), 'GpuPreference=2;');
});

import mus from '../music.js';
test('khớp sens: tìm đúng hệ số bù cho mọi mức zoom', () => {
  for (const [sens, mult, zoom, k] of [[0.4, 1, 1, 1], [0.4, 1, 1, 0.5], [1, 1, 1, 1.25], [1.6, 0.87, 1.25, 1.1], [3, 1, 2.5, 0.8]]) {
    const n = 360 / (0.07 * sens * mult / zoom * k), c = S.calibrate([n * 0.99, n, n * 1.01], { sens, mult, zoom }); near(c.k, k, 1e-9); assert.equal(c.bad, false);
    const cals = { [zoom === 1 ? 'hip' : zoom < 2 ? 'ads' : 'scope']: c.k }; near(n * S.YAW * sens * mult / zoom * S.calFor(cals, zoom), 360, 1e-6);
  }
  assert.equal(S.calibrate([100, 100, 130], { sens: 1 }).bad, true); assert.equal(S.calibrate([360 / 0.07 / 2, 360 / 0.07 / 2, 360 / 0.07 / 2], { sens: 1 }).near, 2);
  assert.equal(S.calFor({ hip: 1.3 }, 2.5), 1.3); assert.equal(S.calFor(undefined, 1), 1); near(S.cm360(800, S.sensForCm(800, 20)), 20, 1e-9);
});
test('tiến bộ: gom theo tuần và xu hướng', () => {
  const D = 864e5, t = new Date(2026, 11, 14, 12).getTime(); const w = S.weekly([{ t, v: 1 }, { t: t + D, v: 3 }, { t: t + 8 * D, v: 5 }]); assert.deepEqual(w.map((x) => [x.v, x.n]), [[2, 2], [5, 1]]);
  const L = (a) => a.map((v, i) => ({ t: i, v })); assert.equal(S.trend(L([10, 10, 10, 13, 13, 13])).dir, 'up'); assert.equal(S.trend(L([10, 10, 10, 13, 13, 13]), false).dir, 'down'); assert.equal(S.trend(L([1, 2])), null);
});
test('âm thanh: nhận ra HRTF tốt hơn và đeo ngược', () => {
  const m = (mode, f) => [0, 1, 2, 3, 4, 5, 6, 7].map((dir) => ({ mode, dir, ans: f(dir) }));
  assert.equal(S.scoreAudio([...m('hrtf', (d) => d), ...m('stereo', (d) => [0, 1, 2, 1, 0, 7, 6, 7][d])]).pick, 'hrtf');
  const r = S.scoreAudio([...m('hrtf', (d) => (8 - d) % 8), ...m('stereo', (d) => (8 - d) % 8)]); assert.ok(r.swapped); assert.equal(r.hrtf.fb, 0);
});
test('độ giật: đầu băng đi lên, về sau lắc ngang', () => { const st = {}, r = rng(5); let x = 0, y = 0; for (let i = 0; i < 8; i++) y += S.kick(i, st, S.GUNS.vandal, r).y; assert.ok(y > 3 && y < 7, y); const y8 = y; for (let i = 8; i < 25; i++) { const k = S.kick(i, st, S.GUNS.vandal, r); y += k.y; x = Math.max(x, Math.abs(k.x)); } assert.ok(y - y8 < 1 && x > 0.2); });
test('liên kết nhạc', () => {
  const p = mus.parseLink; assert.equal(p('https://youtu.be/abc').kind, 'youtube'); assert.equal(p('https://music.youtube.com/playlist?list=x').kind, 'youtube'); assert.equal(p('https://open.spotify.com/intl-vi/playlist/37i9dQZF1DX?si=1').uri, 'spotify:playlist:37i9dQZF1DX'); assert.equal(p('spotify:track:abc').kind, 'spotify');
  for (const b of ['abc', 'https://evil.com/youtube.com', 'file:///c:/x.exe', 'https://youtube.com.evil.com/', 'javascript:alert(1)', 'spotify:evil:&calc']) assert.throws(() => p(b), b);
  assert.ok(mus.allowed('https://consent.youtube.com/x')); assert.ok(!mus.allowed('https://notyoutube.com/')); assert.ok(!mus.allowed('http://youtube.com/'));
});
import * as M from '../src/mover.js';
const K = (o = {}) => ({ f: 0, r: 0, ...o });
const wall = [{ x0: -7, x1: 0, z0: -3.4, z1: -2.6 }];
test('di chuyển: tới tốc độ chạy, phím ngược dừng nhanh hơn thả phím, kết quả không phụ thuộc FPS', () => {
  const stop = (key, fps) => { const m = new M.Mover(); for (let t = 0; t < 1; t += 1 / fps) m.step(1 / fps, 0, K({ r: 1 })); near(m.speed, 5.4, 0.01); let t = 0; while (!m.accurate) { m.step(1 / 240, 0, K({ r: key })); t += 1 / 240; } return t; };
  assert.ok(stop(-1, 60) < stop(0, 60) * 0.7); near(stop(0, 60), stop(0, 240), 0.01);
  const a = new M.Mover(), b = new M.Mover(); for (let i = 0; i < 60; i++) a.step(1 / 60, 30, K({ f: 1 })); for (let i = 0; i < 240; i++) b.step(1 / 240, 30, K({ f: 1 })); near(a.x, b.x, 0.03); assert.ok(a.x > 0 && a.z < 0);
});
test('không đi xuyên tường, nhảy rồi chạm đất', () => {
  const m = new M.Mover(); m.reset(-1, 0); for (let i = 0; i < 300; i++) m.step(1 / 60, 0, K({ f: 1 }), wall); assert.ok(m.z > -2.6);
  m.reset(-1, 0); let top = 0, air = 0; m.step(1 / 60, 0, K({ jump: true })); while (!m.ground) { m.step(1 / 60, 0, K({ jump: true })); top = Math.max(top, m.y); air += 1 / 60; } assert.ok(top > 0.6 && top < 1 && air > 0.5 && air < 0.8); m.step(1 / 60, 0, K({ jump: true })); assert.ok(m.ground, 'giữ phím không nhảy liên tục');
});
test('tầm nhìn quanh góc tường', () => {
  assert.ok(M.blocked(-0.9, 0, -2, -12, wall)); assert.ok(!M.blocked(1.5, 0, -2, -12, wall));
  assert.ok(!M.exposed(-0.9, 0, -2, -12, wall)); assert.ok(M.exposed(1.5, 0, -2, -12, wall));
  let v, b; for (let x = -1; x < 2; x += 0.01) { if (b === undefined && M.exposed(x, 0, -2, -12, wall)) b = x; if (v === undefined && !M.blocked(x, 0, -2, -12, wall)) v = x; } assert.ok(b < v, 'vai lộ trước mắt');
});
