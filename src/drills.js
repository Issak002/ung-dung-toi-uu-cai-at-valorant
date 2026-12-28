// Luyện di chuyển và các kiểu peek. Người chơi tự điều khiển; địch đứng sau góc tường và biết bắn trả.
import { Mover, MOVE, blocked, exposed } from './mover.js';
import { median } from './stats.js';
const rnd = (a, b) => a + Math.random() * (b - a), ms = (s) => Math.round(s * 1000), DEG = 57.29578;

export const PEEKS = {
  counter: { name: 'Counter strafe', unit: 'ms', metric: 'từ lúc phanh tới lúc bắn', how: 'Chạy ngang ra khỏi góc, nhấn phím ngược lại để phanh, bắn ngay khi thanh tốc độ chuyển xanh.', tip: 'Trong Valorant chỉ thả phím cũng dừng khá nhanh. Phanh bằng phím ngược giúp bắn chuẩn sớm hơn một chút, nhưng nhịp bấm chuột mới là phần quan trọng.' },
  jiggle: { name: 'Jiggle peek', unit: 'ms', metric: 'thời gian lộ người', how: 'Nhấp ra khỏi góc rồi về ngay để lấy thông tin. Không cần bắn. Địch bắn sau 0,4 giây.', tip: 'Đứng sát mép tường trước khi nhấp. Đổi phím ngay khi vừa thấy địch, đừng chờ nhìn kỹ.' },
  jump: { name: 'Jump peek', unit: 'ms', metric: 'thời gian lộ người', how: 'Chạy ra và nhảy ngay trước mép tường, bẻ phím ngược lại giữa không trung để đáp xuống sau tường. Chạm đất khi còn lộ là bị bắn.', tip: 'Nhảy khi còn cách mép tường chừng nửa bước, rồi đổi phím ngay khi qua mép.' },
  ferrari: { name: 'Ferrari peek', unit: 'm', metric: 'vung ra khỏi mép', how: 'Chạy hết tốc độ ra thật rộng trong một lần, dừng cách mép ít nhất 1,6 m rồi hạ địch. Dừng sát góc là bị bắn.', tip: 'Địch đặt tâm sát mép tường. Chạy qua điểm đó thật nhanh, đừng giảm tốc giữa đường.' },
  poppin: { name: 'Poppin’ swing', unit: 'm', metric: 'vung ra khỏi mép', how: 'Jiggle một lần để nhử địch dán tâm vào mép, quay về, rồi trong 2 giây vung thật rộng và hạ địch.', tip: 'Cú nhử phải ngắn. Đợi quá lâu thì địch đã chỉnh lại tâm.' },
  crouch: { name: 'Crouch peek', unit: 'ms', metric: 'từ lúc ló ra tới lúc hạ', how: 'Bước ra, dừng và ngồi xuống trước khi địch bắn vào tầm đầu, rồi hạ địch khi đang ngồi.', tip: 'Hạ tâm theo lúc ngồi, vì tầm mắt của bạn cũng thấp xuống. Đừng ngồi ở mọi pha vì địch sẽ đoán được.' },
  preaim: { name: 'Pre aim', unit: '°', metric: 'lệch tâm khi vừa thấy địch', how: 'Vòng tròn báo trước chỗ địch đứng, ngang tầm đầu. Đặt tâm sẵn vào đó, bước ra và bắn đầu.', tip: 'Dời tâm theo mép tường trong lúc bước, để đầu địch tự đi vào tâm.' },
  route: { name: 'Đi góc', unit: '°', metric: 'lệch dọc khỏi tầm đầu', how: 'Đi hết hành lang 6 góc. Dọn từng góc, giữ tâm ngang tầm đầu suốt đường đi.', tip: 'Nhìn vào mép tường sắp tới, không nhìn xuống sàn. Đi bộ (Shift) khi sắp ra góc.' },
};
const KEYMAP = (k) => ({ f: +k.has('KeyW') - +k.has('KeyS'), r: +k.has('KeyD') - +k.has('KeyA'), jump: k.has('Space'), crouch: k.has('ControlLeft') || k.has('KeyC'), walk: k.has('ShiftLeft') });
function hud(a, m, note) {
  a.paint = (g, w, h) => {
    const W = h * 0.22, x = w / 2 - W / 2, y = h * 0.9, q = Math.min(1, m.speed / MOVE.run), t = MOVE.accurate / MOVE.run; g.textAlign = 'center';
    g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(x - 8, y - 8, W + 16, h * 0.012 + 16); g.fillStyle = m.accurate ? '#8fd19e' : '#ff7a5c'; g.fillRect(x, y, W * q, h * 0.012); g.fillStyle = '#fff'; g.fillRect(x + W * t - 1, y - 4, 2, h * 0.012 + 8);
    g.font = `500 ${h * 0.021}px "Saira Condensed"`; g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 6; g.fillText(m.accurate ? 'Bắn chuẩn' : m.ground ? 'Đang chạy' : 'Đang nhảy', w / 2, y - h * 0.018); g.shadowBlur = 0;
    const n = note(); if (n) { g.font = `600 ${h * 0.036}px "Saira Condensed"`; const tw = g.measureText(n.text).width + h * 0.05; g.fillStyle = 'rgba(0,0,0,.82)'; g.fillRect(w / 2 - tw / 2, h * 0.62, tw, h * 0.065); g.fillStyle = n.ok ? '#8fd19e' : '#ffb27a'; g.fillText(n.text, w / 2, h * 0.62 + h * 0.045); }
  };
}
const camTo = (a, m) => { a.world.cam.position.set(m.x, m.eye, m.z); a.world.look(a.yaw, a.pitch); };
const errTo = (a, m, bx, bz) => { const dx = bx - m.x, dz = bz - m.z; return { h: Math.abs(((a.yaw - Math.atan2(dx, -dz) * DEG) % 360 + 540) % 360 - 180), v: a.pitch - Math.atan2(1.62 - m.eye, Math.hypot(dx, dz)) * DEG }; };

export function summary(reps) {
  const good = reps.filter((r) => r.ok), why = {}; for (const r of reps) if (!r.ok) why[r.why] = (why[r.why] || 0) + 1;
  const vals = (good.length ? good : reps).map((r) => r.v).filter(Number.isFinite), top = Object.entries(why).sort((a, b) => b[1] - a[1])[0];
  return { ok: good.length, n: reps.length, rate: good.length / reps.length, v: vals.length ? median(vals) : null, top: top ? top[0] : null, topN: top ? top[1] : 0 };
}

async function peekDrill(a, kind, reps = 10) {
  const w = a.world, m = new Mover(), out = []; let R, box, bot, side = Math.random() < 0.5 ? 1 : -1, note = null, brake = null;
  const start = () => {
    side = -side; const s = side; box = { x0: s > 0 ? -7 : 0, x1: s > 0 ? 0 : 7, z0: -3.4, z1: -2.6 };
    const spots = [[0.4, 9], [2.4, 13], [1.3, 16]], [sx, d] = kind === 'preaim' ? spots[Math.floor(Math.random() * 3)] : [rnd(0.4, 2.4), rnd(10, 15)];
    bot = { x: -s * sx, z: -d }; m.reset(-s * 0.9, 0); a.yaw = a.pitch = 0; note = null; brake = null;
    R = { t: 0, exp: 0, air: 0, xIn: null, far: 0, jig: -9, aimErr: null, ducked: false };
    w.setCover([box]); w.bot.visible = true; w.bot.position.set(bot.x, 0, bot.z); w.setMarker(kind === 'preaim' ? bot : null);
    a.say(`${PEEKS[kind].name} ${out.length + 1}/${reps}, ló ra bên ${s > 0 ? 'phải' : 'trái'}`);
  };
  return a.wrap((done) => {
    let hold = 0;
    const end = (ok, why, text, v = null) => { if (note) return; out.push({ ok, why, v }); note = { ok, text }; hold = ok ? 0.9 : 1.6; if (ok || why === 'shot') a.sfx(ok ? 'ok' : 'hurt'); };
    const dead = (text) => end(false, text, text);
    a.onKeys = (code, dn) => { if (!R || note) return; const mv = side > 0 ? 'KeyD' : 'KeyA', back = side > 0 ? 'KeyA' : 'KeyD'; if (m.speed > 4 && ((code === mv && !dn) || (code === back && dn))) brake ??= R.t; else if (code === mv && dn) brake = null; };
    a.onClick = () => {
      if (note) return; a.sfx('shot'); w.recoilKick(); camTo(a, m);
      if (kind === 'jiggle' || kind === 'jump') return;
      if (!m.ground) return dead('Bắn khi đang nhảy'); if (!m.accurate) return end(false, 'Bắn khi còn chạy', `Bắn khi còn chạy, ${m.speed.toFixed(1)} m/s`);
      const h = w.hitBot(); if (!h) return; a.sfx('hit'); const far = R.far;
      if (kind === 'counter') { if (brake === null) return dead('Chưa chạy đà trước khi dừng'); const q = R.t - brake; return end(q < 0.35, 'Bắn quá muộn sau khi phanh', q < 0.35 ? `Tốt, bắn sau ${ms(q)} ms` : `Hơi chậm, ${ms(q)} ms sau khi phanh`, ms(q)); }
      if (kind === 'ferrari' || kind === 'poppin') {
        if (kind === 'poppin' && R.t - R.jig > 3.5) return dead('Chưa jiggle nhử trước');
        return end(far >= 1.6, 'Dừng quá sát góc', far >= 1.6 ? `Tốt, vung ra ${far.toFixed(1)} m` : `Mới ra ${far.toFixed(1)} m, cần 1,6 m`, far);
      }
      if (kind === 'crouch') return m.c > 0.6 ? end(true, '', `Tốt, hạ sau ${ms(R.exp)} ms`, ms(R.exp)) : dead('Hạ được nhưng chưa ngồi');
      if (kind === 'preaim') { if (R.aimErr === null) { const q = errTo(a, m, bot.x, bot.z); R.aimErr = Math.hypot(q.h, q.v); } const e = R.aimErr, good = e <= 2.5; return end(good && h === 'head', good ? 'Trúng thân, chưa trúng đầu' : 'Tâm đặt xa đầu địch', good && h === 'head' ? `Tốt, tâm chỉ lệch ${e.toFixed(1)}°` : good ? 'Tâm đúng chỗ nhưng trúng thân' : `Tâm lệch ${e.toFixed(1)}° khi vừa thấy địch`, e); }
    };
    a.onFrame = (dt) => {
      m.step(dt, a.yaw, KEYMAP(a.keys), [box]); camTo(a, m); w.bot.lookAt(m.x, 0, m.z);
      if (note) { hold -= dt; if (hold <= 0) { if (out.length >= reps) { a.onFrame = a.onClick = a.onKeys = null; return done(out); } start(); } return; }
      R.t += dt; const seen = exposed(m.x, m.z, bot.x, bot.z, [box]);
      if (R.aimErr === null && !blocked(m.x, m.z, bot.x, bot.z, [box])) { const e = errTo(a, m, bot.x, bot.z); R.aimErr = Math.hypot(e.h, e.v); w.setMarker(null); }
      if (seen) {
        if (R.exp === 0) { R.xIn = m.x; R.air = 0; } R.exp += dt; if (!m.ground) R.air += dt; R.far = Math.max(0, side * (m.x - R.xIn)); const t = R.exp;
        const shot = (why) => { a.sfx('enemy'); end(false, why, `${why}, lộ ${ms(t)} ms`); };
        if (kind === 'counter' && t > 1.3) shot('Bị bắn vì dừng quá lâu');
        else if (kind === 'jiggle' && t > 0.4) shot('Lộ người quá lâu');
        else if (kind === 'jump' && m.ground && t > 0.12) shot('Lộ người khi đứng dưới đất'); else if (kind === 'jump' && t > 0.7) shot('Lộ người quá lâu');
        else if ((kind === 'ferrari' || (kind === 'poppin' && R.jig > -9)) && t > 0.42 && R.far < 1.2) shot('Dừng quá sát góc');
        else if (kind === 'poppin' && R.jig <= -9 && t > 0.4) shot('Cú nhử lộ quá lâu');
        else if ((kind === 'ferrari' || kind === 'poppin') && t > 1.5) shot('Hạ địch quá chậm');
        else if (kind === 'crouch') { if (t > 0.6 && !R.ducked) { if (m.c > 0.6) { R.ducked = true; a.sfx('enemy'); } else shot('Chưa ngồi, bị bắn vào đầu'); } else if (t > 1.7) shot('Hạ địch quá chậm'); }
        else if (kind === 'preaim' && t > 1.2) shot('Hạ địch quá chậm');
      } else if (R.exp > 0) {
        const t = R.exp, air = R.air / t; R.exp = 0;
        if (kind === 'jiggle') { if (t < 0.07) dead('Ló quá ít, chưa kịp thấy địch'); else end(true, '', `Tốt, chỉ lộ ${ms(t)} ms`, ms(t)); }
        else if (kind === 'jump') { if (air < 0.6) dead('Nhảy quá muộn'); else end(true, '', `Tốt, lộ ${ms(t)} ms trên không`, ms(t)); }
        else if (kind === 'poppin') { R.jig = R.t; a.say(`Địch đã dán tâm vào mép, vung rộng sang ${side > 0 ? 'phải' : 'trái'} ngay`); }
        else if (kind === 'ferrari') dead('Quay về giữa chừng');
      }
      if (!note && kind === 'poppin' && R.jig > -9 && !seen && R.t - R.jig > 2) dead('Chờ quá lâu sau cú nhử');
      if (!note && R.t > 9) dead('Hết giờ');
    };
    hud(a, m, () => note); start();
  });
}

/** Hành lang 6 góc so le; đo tâm lệch bao nhiêu ở khoảnh khắc đầu tiên thấy từng địch. */
async function routeDrill(a) {
  const w = a.world, m = new Mover(), out = [], Z = [13, 7, 1, -5, -11, -17], boxes = [{ x0: -4.6, x1: -4, z0: -22, z1: 21.5 }, { x0: 4, x1: 4.6, z0: -22, z1: 21.5 }, ...Z.map((z, i) => (i % 2 ? { x0: -1.2, x1: 4, z0: z - 0.4, z1: z + 0.4 } : { x0: -4, x1: 1.2, z0: z - 0.4, z1: z + 0.4 }))];
  let i = 0, bot, e = null, exp = 0, note = null, hold = 0, T = 0; w.setCover(boxes); m.reset(0, 19.5);
  const spawn = () => { bot = { x: (i % 2 ? 1 : -1) * rnd(1.4, 2.8), z: Z[i] - rnd(2.2, 3.4) }; w.bot.position.set(bot.x, 0, bot.z); w.bot.visible = true; e = null; exp = 0; a.say(`Góc ${i + 1}/6, đi tiếp về phía trước`); };
  return a.wrap((done) => {
    const fin = () => { a.onFrame = a.onClick = null; done(out); };
    const next = (ok, why, text, v) => { out.push({ ok, why, v }); note = { ok, text }; hold = 1.2; w.bot.visible = false; a.sfx(ok ? 'ok' : 'hurt'); i++; };
    a.onClick = () => { if (note || !w.bot.visible) return; a.sfx('shot'); w.recoilKick(); if (!m.accurate) { note = { ok: false, text: 'Dừng lại rồi hãy bắn' }; hold = 0.5; return; } camTo(a, m); if (w.hitBot() !== 'head') return; e ??= errTo(a, m, bot.x, bot.z); const v = Math.abs(e?.v ?? 9), ok = v <= 1.5; next(ok, 'Tâm sai tầm đầu', ok ? `Tốt, chỉ lệch dọc ${v.toFixed(1)}°` : `Tâm ${e && e.v < 0 ? 'thấp' : 'cao'} hơn đầu ${v.toFixed(1)}°`, v); };
    a.onFrame = (dt) => {
      T += dt; m.step(dt, a.yaw, KEYMAP(a.keys), boxes); camTo(a, m); w.bot.lookAt(m.x, 0, m.z);
      if (note) { hold -= dt; if (hold <= 0) { note = null; if (i >= 6) return fin(); if (out.length > i - 1 && !w.bot.visible) spawn(); } return; }
      if (T > 90) { while (out.length < 6) out.push({ ok: false, why: 'Hết giờ', v: null }); return fin(); }
      if (!blocked(m.x, m.z, bot.x, bot.z, boxes)) { e ??= errTo(a, m, bot.x, bot.z); exp += dt; if (exp > 1.8) { a.sfx('enemy'); next(false, 'Hạ địch quá chậm', 'Địch bắn trước', Math.abs(e.v)); } }
    };
    hud(a, m, () => note); spawn();
  });
}
export const runPeek = async (a, kind) => summary(await (kind === 'route' ? routeDrill(a) : peekDrill(a, kind)));
