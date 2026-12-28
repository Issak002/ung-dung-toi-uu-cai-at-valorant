// Các bài đo và bài tập, chạy bên trong Arena.
import { analyzeFlick, shuffle, mean, median, clamp, calFor, GUNS, kick } from './stats.js';
const rnd = (a, b) => a + Math.random() * (b - a), now = () => performance.now();
const HOME = '#ffffff', TARGET = '#ff5a36';

function clickOn(a, r) { // chờ bấm trúng quả cầu đang hiện
  return a.wrap((ok) => { a.onClick = () => { if (a.world.angleTo(a.world.ball.position) <= r) { a.onClick = null; ok(); } }; });
}
async function flick(a, { yaw, pitch, r }) {
  const w = a.world;
  w.placeBall(0, 0, r * 1.4, HOME); await clickOn(a, r * 1.4); w.ball.visible = false;
  await a.wait(rnd(220, 520));
  w.placeBall(yaw, pitch, r, TARGET); const t0 = await a.frame(), y0 = a.yaw, p0 = a.pitch, S = [{ t: 0, x: 0, y: 0 }]; let misses = 0;
  a.onMove = (_, __, t) => S.push({ t: Math.max(0, t - t0), x: a.yaw - y0, y: a.pitch - p0 });
  const time = await a.wrap((ok) => {
    const to = setTimeout(() => fin(3000), 3000);
    const fin = (t) => { clearTimeout(to); a.onClick = a.onMove = null; ok(t); };
    a.onClick = (t) => { if (w.angleTo(w.ball.position) <= r) fin(clamp(t - t0, 80, 3000)); else misses++; };
  });
  w.ball.visible = false; S.push({ t: Math.max(time, S.at(-1).t), x: a.yaw - y0, y: a.pitch - p0 });
  return { time: time / 1000, misses, cost: time / 1000 + 0.35 * misses, a: time >= 3000 ? null : analyzeFlick(S, { x: yaw - y0, y: pitch - p0 }) };
}
async function track(a, secs, r) {
  const w = a.world, z = a.zoomLv; w.placeBall(0, 0, r, HOME); await clickOn(a, r * 1.3);
  let x = 0, y = 0, v = 0, vt = 0, next = 0, T = 0, phase = rnd(0, 6), chunks = [], on = 0, n = 0, lag = [];
  await a.wrap((ok) => {
    a.onFrame = (dt) => {
      T += dt; if (T >= next) { const s = Math.abs(x) > 14 / z ? -Math.sign(x) : Math.random() < 0.5 ? -1 : 1; vt = s * rnd(9, 24) / z; next = T + rnd(0.5, 1.2); }
      v += (vt - v) * Math.min(1, dt * 9); x += v * dt; y = 2.5 / z * Math.sin(T * 1.1 + phase) - 2.5 / z * Math.sin(phase); w.placeBall(x, y, r, TARGET);
      if (T > 0.8) { w.look(a.yaw, a.pitch); const e = w.angleTo(w.ball.position), i = Math.floor(T - 0.8); (chunks[i] ??= []).push(e); n++; if (e <= r) on++; if (Math.abs(v) > 5 / z) lag.push((x - a.yaw) * Math.sign(v) / r); }
      if (T >= secs + 0.8) { a.onFrame = null; ok(); }
    };
  });
  w.ball.visible = false;
  return { chunks: chunks.filter((c) => c?.length > 10).map((c) => Math.max(0.05, mean(c))), on: on / n, lag: lag.length ? median(lag) : 0 };
}
const spot = (lo, hi, side, r) => { const d = rnd(lo, hi), p = rnd(-0.3, 0.3); return { yaw: side * d * Math.cos(p), pitch: d * Math.sin(p) * 0.8, r }; };

export async function habitTest(a) {
  const plan = shuffle([[6, 12], [17, 24], [27, 38]].flatMap(([l, h]) => Array.from({ length: 8 }, (_, i) => spot(l, h, i % 2 ? 1 : -1, 1.1)))), out = [];
  for (let i = 0; i < 2; i++) { a.say('Làm quen'); await flick(a, spot(10, 20, i ? 1 : -1, 1.1)); }
  for (const [i, t] of plan.entries()) { a.say(`Vẩy chuột ${i + 1}/${plan.length}`); out.push(await flick(a, t)); }
  a.say('Giữ tâm trên quả cầu, không cần bấm'); const tr = await track(a, 10, 1.4);
  return { flicks: out, track: tr };
}
export async function levelTest(a, { values, set, reps = 2, per = 5, warm = 2, range, r, trackSecs = 0 }) {
  const L = values.map((value) => ({ value, flicks: [], track: [] })), o = shuffle(L), order = []; for (let k = 0; k < reps; k++) order.push(...(k % 2 ? [...o].reverse() : o));
  for (const [i, l] of order.entries()) {
    set(a, l.value); a.yaw = a.pitch = 0; a.say(`Mức ${i + 1}/${order.length}`);
    for (let k = 0; k < warm + per; k++) { const f = await flick(a, spot(range[0], range[1], k % 2 ? 1 : -1, r)); if (k >= warm) l.flicks.push(f.cost); }
    if (trackSecs) { a.say(`Mức ${i + 1}/${order.length}: bám theo quả cầu`); l.track.push(...(await track(a, trackSecs, 1.4)).chunks); }
  }
  return L;
}

// ---- DPI ----
export async function rulerTest(a, cm) {
  const res = []; let peak = 0, st = 'idle', base = 0, wt = 0, we = 0;
  a.paint = (g, w, h) => {
    g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, w, h); const u = h / 100; g.textAlign = 'center'; g.fillStyle = '#f2f2f2'; g.font = `600 ${5 * u}px "Saira Condensed"`;
    g.fillText(st === 'hold' ? 'Đang đo, rê thẳng theo thước' : `Lần ${Math.min(res.length + 1, 3)}/3`, w / 2, h * 0.36);
    g.fillStyle = '#b8b8b8'; g.font = `400 ${2.6 * u}px "Be Vietnam Pro"`; g.fillText(st === 'hold' ? `Thả nút trái khi đã đi đúng ${cm} cm` : `Giữ nút trái, rê ngang đúng ${cm} cm rồi thả`, w / 2, h * 0.43);
    const n = st === 'hold' ? Math.round(Math.hypot(a.cx - base.x, a.cy - base.y)) : 0; g.fillStyle = '#f2f2f2'; g.font = `600 ${11 * u}px "Saira Condensed"`; g.fillText(st === 'hold' ? n : res.length ? Math.round(res.at(-1)) + ' DPI' : '', w / 2, h * 0.62);
  };
  a.onFrame = (dt, t) => { if (t - wt >= 200) { if (wt) peak = Math.max(peak, (a.events - we) / (t - wt) * 1000); wt = t; we = a.events; } };
  await a.wrap((ok) => { a.onButton = (b, dn) => { if (b !== 0) return; if (dn) { base = { x: a.cx, y: a.cy }; st = 'hold'; } else if (st === 'hold') { st = 'idle'; const c = Math.hypot(a.cx - base.x, a.cy - base.y); if (c > 200) res.push(c / (cm / 2.54)); if (res.length >= 3) ok(); } }; });
  const m = median(res); return { dpi: m, spread: (Math.max(...res) - Math.min(...res)) / m, hz: peak, accel: a.accel };
}
export async function cursorTest(a, dpi, cands) {
  const L = cands.map((value) => ({ value, flicks: [], track: [], err: [] })), o = shuffle(L), order = [...o, ...[...o].reverse()], N = 7;
  const pts = Array.from({ length: N }, (_, i) => { const t = i * 2.4 + rnd(0, 0.5), q = i % 2 ? rnd(0.24, 0.38) : rnd(0.08, 0.2); return [0.5 + q * Math.cos(t), 0.5 + q * Math.sin(t)]; });
  let cur = [0.5, 0.5], tgt = null, puffs = [], sc = 1; const M = () => Math.min(innerHeight * 0.72, innerWidth * 0.6), R = 0.045;
  const rooms = [[0.08, 0.1, 0.24, 0.26], [0.66, 0.08, 0.26, 0.24], [0.36, 0.3, 0.28, 0.36], [0.1, 0.62, 0.22, 0.28], [0.68, 0.6, 0.24, 0.3], [0.3, 0.17, 0.38, 0.08], [0.17, 0.34, 0.08, 0.3], [0.75, 0.3, 0.09, 0.32], [0.3, 0.76, 0.4, 0.09], [0.24, 0.44, 0.5, 0.08]];
  a.paint = (g, w, h) => {
    const m = M(), X = (w - m) / 2, Y = (h - m) / 2; g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2b2b'; g.fillRect(X, Y, m, m); g.fillStyle = '#6d7274'; for (const [x, y, q, k] of rooms) g.fillRect(X + x * m, Y + y * m, q * m, k * m);
    const c = ([x, y], r, f, s) => { g.beginPath(); g.arc(X + x * m, Y + y * m, r * m, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = 3; g.stroke(); } };
    puffs.forEach((p) => c(p, R, 'rgba(214,196,232,.55)')); if (tgt) { c(tgt, R, null, '#fff'); c(tgt, 0.005, '#fff'); }
    c(cur, R, 'rgba(214,196,232,.3)'); const x = Math.round(X + cur[0] * m), y = Math.round(Y + cur[1] * m); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 20); g.lineTo(x + 5, y + 15.5); g.lineTo(x + 14, y + 14.5); g.closePath(); g.fill(); g.stroke();
  };
  a.onMove = (dx, dy) => { const m = M(); cur = [clamp(cur[0] + dx * sc / m, 0, 1), clamp(cur[1] + dy * sc / m, 0, 1)]; };
  for (const [i, l] of order.entries()) {
    sc = l.value / dpi * calFor(a.cals, 1); puffs = []; a.say(`Mức ${i + 1}/${order.length}: đặt khói khớp vào vòng tròn trắng`);
    for (let k = 0; k < N; k++) {
      tgt = pts[k]; const t0 = await a.frame(); const t = await a.wrap((ok) => { a.onClick = (t) => { a.onClick = null; ok(t); }; });
      const e = Math.hypot(cur[0] - tgt[0], cur[1] - tgt[1]) / R; puffs = [...puffs.slice(-1), cur]; if (k) { const s = Math.max(0.1, (t - t0) / 1000); l.flicks.push(s + 0.8 * Math.min(e, 3)); l.err.push(e); (l.sec ??= []).push(s); }
    }
  }
  return L;
}

// ---- phản xạ ----
export async function reactionTest(a, { conds, per, setup, warm = 3 }) {
  const w = a.world, out = Object.fromEntries(conds.map((c) => [c, []])); let early = 0, missed = 0; a.free = false;
  const pos = Array.from({ length: per }, (_, i) => ({ base: (i % 4) * 90, off: (i % 2 ? 1 : -1) * (4 + 21 * ((i * 0.618) % 1)), dist: 9 + 8 * ((i * 0.382) % 1), theme: ['sand', 'ice', 'dusk'][i % 3] }));
  const T = [...Array.from({ length: warm }, (_, i) => ({ c: conds[i % conds.length], p: pos[i % per], w: 1 })), ...shuffle(conds.flatMap((c) => pos.map((p) => ({ c, p }))))];
  for (let i = 0; i < T.length; i++) {
    const { c, p, w: wu } = T[i]; w.bot.visible = false; w.setTheme(p.theme); setup(a, c); a.yaw = p.base; a.pitch = 0; a.say(wu ? 'Làm quen' : `${i - warm + 1}/${T.length - warm}`);
    let ok = false, tries = 0;
    while (!ok) {
      let e = false; a.onClick = () => { e = true; }; await a.wait(rnd(900, 2300));
      if (e) { early++; a.say('Bấm sớm quá, chờ địch hiện ra'); await a.wait(700); continue; }
      w.placeBot(p.base + p.off, p.dist); w.bot.visible = true; const t0 = await a.frame();
      const rt = await a.wrap((res) => { const to = setTimeout(() => { a.onClick = null; res(null); }, 1500); a.onClick = (t) => { clearTimeout(to); a.onClick = null; res(t - t0); }; }); w.bot.visible = false;
      if (rt !== null && rt < 110) { early++; continue; }
      if (rt === null) { missed++; if (++tries < 2) continue; }
      if (!wu && rt !== null) out[c].push(rt); ok = true;
    }
  }
  return { groups: out, early, missed };
}

// ---- phòng tập ----
export async function practice(a, mode, prof, secs = 45) {
  const w = a.world, op = prof.weapon === 'op'; let kills = 0, shots = 0, hits = 0, heads = 0, times = [], t0 = 0, left = secs, ads = false, onT = 0, tot = 0;
  const cross = a.cross, scope = (v) => { ads = v; a.scope = v && op; a.setZoom(v ? (op ? 2.5 : 1.25) : 1, v ? (op ? prof.scope : prof.ads) : 1); w.gun.visible = !a.scope; };
  a.onButton = (b, d) => { if (b === 2 && d) scope(!ads); };
  try {
    return await a.wrap((ok) => {
      let st = {}; const T = () => now() / 1000;
      const spawn = () => {
        t0 = T();
        if (mode === 'micro') { const s = spot(2, 6, Math.random() < 0.5 ? 1 : -1, 0.55), y = clamp(a.yaw + s.yaw, -40, 40); w.placeBall(y, clamp(a.pitch + s.pitch, -8, 8), 0.55, prof.enemy); return; }
        w.bot.visible = true; const d = rnd(9, 18);
        if (mode === 'peek') { const c = rnd(-28, 28), s = Math.random() < 0.5 ? -1 : 1; st = { c: c - s * 3, s, d, at: T() + rnd(0.6, 1.8), run: 0 }; w.bot.visible = false; } else { st = { x: clamp(a.yaw + (Math.random() < 0.5 ? -1 : 1) * rnd(7, 32), -45, 45), d, v: 0, vt: 0, n: 0 }; w.placeBot(st.x, d); }
      };
      const hit = (h) => { hits++; if (h === 'head') heads++; };
      const kill = () => { kills++; times.push(T() - t0); spawn(); };
      a.onClick = () => {
        if (mode === 'track') return; shots++;
        if (mode === 'micro') { if (w.angleTo(w.ball.position) <= 0.55) { hit(); kill(); } return; }
        if (!w.bot.visible) return; w.look(a.yaw, a.pitch); const h = w.hitBot(); if (!h) return; hit(h); if (h === 'head' || op) kill();
      };
      a.onFrame = (dt) => {
        left -= dt; a.say(`${Math.ceil(left)} giây${mode === 'track' ? `, trúng ${tot ? Math.round(onT / tot * 100) : 0}%` : `, hạ ${kills}`}`);
        if (left <= 0) { a.onFrame = a.onClick = null; return ok({ kills, shots, acc: shots ? hits / shots : 0, hs: hits ? heads / hits : 0, avg: times.length ? median(times) : 0, on: tot ? onT / tot : 0 }); }
        const deg = 5.4 / (st.d || 12) * 57.3;
        if (mode === 'track') { st.n -= dt; if (st.n <= 0) { st.vt = (Math.abs(st.x) > 25 ? -Math.sign(st.x) : Math.random() < 0.5 ? -1 : 1) * deg; st.n = rnd(0.4, 1.3); } st.v += (st.vt - st.v) * Math.min(1, dt * 12); st.x += st.v * dt; w.placeBot(st.x, st.d); w.look(a.yaw, a.pitch); w.bot.updateMatrixWorld(true); tot += dt; if (w.hitBot()) onT += dt; }
        if (mode === 'peek' && T() > st.at) { if (!st.run) { st.run = 1; t0 = T(); w.bot.visible = true; } const q = (T() - t0) * deg, m = 6; w.placeBot(st.c + st.s * Math.min(q, m), st.d); if (T() - t0 > 1.5) spawn(); }
      };
      spawn();
    });
  } finally { a.scope = false; a.cross = cross; }
}

// ---- khớp sens với game ----
export async function calibTest(a, { mult, zoom }) {
  const res = []; let on = false, x0 = 0; a.setZoom(zoom, mult); a.world.placeBall(0, 0, 0.8 / zoom, TARGET);
  a.onMove = () => { a.pitch = 0; };
  const deg = () => (on ? (a.cx - x0) * a.degPerCount() : 0);
  a.paint = (g, w, h) => { g.textAlign = 'center'; g.font = `600 ${h * 0.07}px "Saira Condensed"`; g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(w / 2 - h * 0.2, h * 0.74, h * 0.4, h * 0.13); g.fillStyle = '#f2f2f2'; g.fillText(on ? `${Math.abs(deg()).toFixed(0)}°` : res.length ? `${(res.at(-1) * a.degPerCount()).toFixed(0)}°` : '0°', w / 2, h * 0.83); };
  while (res.length < 3) {
    on = false; a.say(`Lần ${res.length + 1}/3: áp chuột vào vật bên trái rồi bấm chuột trái`); await a.wrap((ok) => { a.onClick = ok; });
    a.yaw = 0; x0 = a.cx; on = true; a.say('Rê sang phải tới khi chạm vật thứ hai, rồi bấm chuột trái'); await a.wrap((ok) => { a.onClick = ok; });
    const n = Math.abs(a.cx - x0); if (n > 300) res.push(n); else { a.say('Quãng rê quá ngắn, làm lại lần này'); on = false; await a.wait(1200); }
  }
  return { counts: res, accel: a.accel };
}

// ---- ghìm tâm ----
export async function sprayDrill(a, prof, secs = 45) {
  const w = a.world, g = GUNS[prof.weapon] || GUNS.vandal, D = 10; let left = secs, down = false, i = 0, next = 0, st = {}, shots = 0, hits = 0, heads = 0, dev = [], rest = 0, sway = { x: 0, y: 0 }, mags = 0;
  w.placeBot(0, D); w.bot.visible = true;
  a.onButton = (b, d) => { if (b === 0) { down = d; if (d) next = 0; } };
  return a.wrap((ok) => {
    a.onFrame = (dt, t) => {
      left -= dt; a.say(rest > 0 ? 'Thay đạn' : `${Math.ceil(left)} giây, còn ${g.mag - i} viên, trúng ${shots ? Math.round(hits / shots * 100) : 0}%`);
      if (left <= 0) { a.onFrame = null; return ok({ kills: mags, shots, acc: shots ? hits / shots : 0, hs: hits ? heads / hits : 0, avg: dev.length ? median(dev) : 0, on: 0 }); }
      if (rest > 0) { rest -= dt; if (rest <= 0) { i = 0; st = {}; w.marks.forEach((m) => (m.visible = false)); } }
      if (down && rest <= 0) {
        next -= dt; while (next <= 0 && i < g.mag) {
          next += 1 / g.rps; w.look(a.yaw, a.pitch); const h = w.hitBot(); shots++; if (h) hits++; if (h === 'head') heads++;
          const p = w.aimAtZ(-D + 0.35); if (p) { const m = w.marks[i % 30]; m.position.copy(p); m.visible = true; dev.push(Math.hypot(Math.atan2(p.x, D), Math.atan2(p.y - 1.35, D)) * 57.3); }
          const k = kick(i++, st, g); a.yaw += k.x; a.pitch += k.y; sway.x += k.x; sway.y += k.y;
        }
        if (i >= g.mag) { mags++; rest = 1; sway = { x: 0, y: 0 }; }
      } else if (rest <= 0) { // nhả cò: súng tự hồi về dần
        const q = Math.min(1, dt * 7); a.yaw -= sway.x * q * 0.5; a.pitch -= sway.y * q * 0.5; sway.x *= 1 - q; sway.y *= 1 - q; if (i && Math.abs(sway.y) < 0.05) { i = 0; st = {}; w.marks.forEach((m) => (m.visible = false)); }
      }
    };
  });
}

// ---- đặt tâm trước góc ----
export async function cornerDrill(a, n = 14) {
  const w = a.world, EZ = 6, V = [], H = [], K = []; let shots = 0, hits = 0;
  for (let i = 0; i < n; i++) {
    const side = Math.random() < 0.5 ? 1 : -1, d = rnd(10, 19), seen = rnd(0.3, 2.2); w.setPeek(side); a.yaw = 0; a.say(`Góc ${i + 1}/${n}: ló ra bên ${side > 0 ? 'phải' : 'trái'}, giữ tâm ngang đầu`);
    let x = -2.4, vis = false, t0 = 0; w.cam.position.x = x * side; w.bot.visible = true; w.placeBotAt(-seen * (d - EZ) / EZ * side, -d);
    await a.wait(500);
    const ttk = await a.wrap((ok) => {
      const end = (v) => { a.onFrame = a.onClick = null; ok(v); };
      a.onClick = (t) => { if (!vis) return; shots++; w.look(a.yaw, a.pitch); const h = w.hitBot(); if (h) hits++; if (h === 'head') end(t - t0); };
      a.onFrame = (dt, t) => {
        x = Math.min(2.6, x + dt * 2.7); w.cam.position.x = x * side;
        if (!vis && x >= seen) { vis = true; t0 = t; const p = w.headPos(), dx = p.x - w.cam.position.x, dz = -p.z, yaw = Math.atan2(dx, dz) * 57.29578, pit = Math.atan2(p.y - 1.65, Math.hypot(dx, dz)) * 57.29578; V.push(a.pitch - pit); H.push(Math.abs(a.yaw - yaw)); }
        if (vis && t - t0 > 2000) end(null);
      };
    });
    if (ttk !== null) K.push(ttk / 1000); w.bot.visible = false; await a.wait(250);
  }
  w.reset();
  return { kills: K.length, shots, acc: shots ? hits / shots : 0, hs: 1, avg: K.length ? median(K) : 0, on: 0, v: median(V), av: median(V.map(Math.abs)), h: median(H) };
}
