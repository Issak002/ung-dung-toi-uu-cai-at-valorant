// Phần tính toán thuần tuý, không đụng tới giao diện — kiểm thử trong test/.
export const YAW = 0.07;          // độ / count / đơn vị sens của Valorant
export const HFOV = 103;          // FOV ngang cố định ở 16:9
const rad = Math.PI / 180;

export const cm360 = (dpi, sens) => (360 / (YAW * sens * dpi)) * 2.54;
export const edpi = (dpi, sens) => dpi * sens;
export const zoomFov = (z) => HFOV / z;
export const vfov = (h) => (2 * Math.atan(Math.tan((h * rad) / 2) * 9 / 16)) / rad;
/** Hệ số để ngắm quanh tâm cho cảm giác giống lúc không zoom (khớp tiêu cự). */
export const focalMult = (z) => (Math.tan((zoomFov(z) * rad) / 2) / Math.tan((HFOV * rad) / 2)) * z;

export const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
export const median = (a) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const quantile = (a, q) => {
  const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, l = Math.floor(i);
  return s[l] + (s[Math.min(l + 1, s.length - 1)] - s[l]) * (i - l);
};
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const shuffle = (a, r = Math.random) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};
const resample = (a, r) => a.map(() => a[Math.floor(r() * a.length)]);

/** Phân tích một cú flick. samples: [{t, x, y}] (ms, độ) tính từ điểm xuất phát; target {x, y}. */
export function analyzeFlick(samples, target) {
  const dist = Math.hypot(target.x, target.y), ux = target.x / dist, uy = target.y / dist;
  if (samples.length < 4) return null;
  const STEP = 8, end = samples.at(-1).t, P = [], L = [];
  let j = 0;
  for (let t = 0; t <= end; t += STEP) {
    while (j < samples.length - 1 && samples[j + 1].t <= t) j++;
    const a = samples[j], b = samples[Math.min(j + 1, samples.length - 1)];
    const k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
    const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k;
    P.push(x * ux + y * uy); L.push(-x * uy + y * ux);
  }
  const V = P.map((_, i) => {
    const a = Math.max(0, i - 2), b = Math.min(P.length - 1, i + 2);
    return b > a ? (P[b] - P[a]) / ((b - a) * STEP / 1000) : 0;
  });
  // đỉnh tốc độ đầu tiên đáng kể
  const vmax = Math.max(...V);
  if (!(vmax > 0)) return null;
  let pk = V.findIndex((v) => v > vmax * 0.5);
  while (pk < V.length - 1 && V[pk + 1] >= V[pk]) pk++;
  let on = pk; while (on > 0 && V[on] > V[pk] * 0.1) on--;
  let e = pk; while (e < V.length - 1 && V[e] > V[pk] * 0.12) e++;
  let corr = 0, up = false;
  for (let i = e; i < V.length; i++) {
    const s = Math.abs(V[i]);
    if (!up && s > V[pk] * 0.12) { corr++; up = true; } else if (up && s < V[pk] * 0.05) up = false;
  }
  return {
    dist, onset: on * STEP, gain: P[e] / dist, corrections: corr,
    curve: Math.max(...L.map(Math.abs)) / dist, clickSpeed: Math.abs(V.at(-1)), side: target.x >= 0 ? 'R' : 'L',
  };
}

/** Cực tiểu của parabol khớp bình phương tối thiểu; null nếu không lõm lên. */
export function quadVertex(xs, ys) {
  const mx = mean(xs), X = xs.map((x) => x - mx);
  const S = [0, 0, 0, 0, 0], T = [0, 0, 0];
  X.forEach((x, i) => { for (let k = 0; k < 5; k++) S[k] += x ** k; for (let k = 0; k < 3; k++) T[k] += ys[i] * x ** k; });
  const M = [[S[0], S[1], S[2], T[0]], [S[1], S[2], S[3], T[1]], [S[2], S[3], S[4], T[2]]];
  for (let i = 0; i < 3; i++) {
    let p = i; for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) return null;
    for (let r = 0; r < 3; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c < 4; c++) M[r][c] -= f * M[i][c]; }
  }
  const b = M[1][3] / M[1][1], c = M[2][3] / M[2][2];
  return c > 1e-9 ? mx - b / (2 * c) : null;
}

/**
 * Chọn giá trị tốt nhất từ các mức đã thử.
 * levels: [{value, flicks:[giây đã cộng phạt], track:[sai số từng giây]}]
 */
export function pickBest(levels, r = Math.random, B = 400) {
  const cost = (l, f, k) => mean(f.map(Math.log)) + (k.length ? 0.35 * Math.log(mean(k)) : 0);
  const xs = levels.map((l) => Math.log(l.value)), lo = Math.min(...xs), hi = Math.max(...xs);
  const solve = (ys) => {
    const v = levels.length >= 4 ? quadVertex(xs, ys) : null;
    return v === null ? xs[ys.indexOf(Math.min(...ys))] : clamp(v, lo, hi);
  };
  const ys = levels.map((l) => cost(l, l.flicks, l.track));
  const boot = [];
  for (let i = 0; i < B; i++) boot.push(solve(levels.map((l) => cost(l, resample(l.flicks, r), resample(l.track, r)))));
  const low = Math.exp(quantile(boot, 0.1)), high = Math.exp(quantile(boot, 0.9)), best = Math.exp(median(boot));
  const w = Math.log(high / low) / (hi - lo);
  return { best, low, high, costs: ys, confidence: w < 0.3 ? 'cao' : w < 0.6 ? 'vừa' : 'thấp', edge: best <= Math.exp(lo) * 1.03 ? 'low' : best >= Math.exp(hi) * 0.97 ? 'high' : null };
}

/** So các điều kiện phản xạ (ms). Trả về xếp hạng và xác suất mỗi điều kiện nhanh nhất. */
export function rankReaction(groups, r = Math.random, B = 2000) {
  const keys = Object.keys(groups).filter((k) => groups[k].length >= 4);
  const wins = Object.fromEntries(keys.map((k) => [k, 0]));
  for (let i = 0; i < B; i++) {
    let bk = null, bv = Infinity;
    for (const k of keys) { const v = trimmed(resample(groups[k], r)); if (v < bv) { bv = v; bk = k; } }
    wins[bk]++;
  }
  const rank = keys.map((k) => ({ key: k, ms: trimmed(groups[k]), p: wins[k] / B, n: groups[k].length })).sort((a, b) => a.ms - b.ms);
  return { rank, clear: rank.length > 0 && rank[0].p >= 0.8 };
}
/** Trung bình sau khi bỏ 15% mỗi đầu — ít bị kéo lệch bởi lần mất tập trung. */
export function trimmed(a) {
  const s = [...a].sort((x, y) => x - y), c = Math.floor(s.length * 0.15);
  return mean(s.slice(c, s.length - c));
}

/** Biến số liệu flick/tracking thành nhận xét. */
export function habits(fl, track) {
  const out = [], F = fl.filter((f) => f.a);
  const g = (l) => median(l.map((f) => f.a.gain)), pct = (x) => Math.round(Math.abs(x) * 100) + '%';
  if (F.length < 8) return [{ level: 'warn', t: 'Chưa đủ dữ liệu', d: 'Quá ít cú flick hợp lệ để kết luận. Hãy làm lại bài đo.' }];
  const all = g(F), missRate = fl.reduce((s, f) => s + f.misses, 0) / fl.length;
  if (all > 1.05) out.push({ level: 'fix', t: `Vẩy quá đà khoảng ${pct(all - 1)}`, d: 'Nhịp vẩy đầu tiên thường vượt qua mục tiêu rồi phải kéo lại. Thử giảm sens nhẹ, hoặc tập dừng tay sớm hơn ở bài "Flick đầu".' });
  else if (all < 0.88) out.push({ level: 'fix', t: `Vẩy hụt khoảng ${pct(1 - all)}`, d: 'Nhịp đầu tiên dừng trước mục tiêu khá xa. Hụt nhẹ là bình thường, nhưng mức này khiến bạn tốn thêm nhịp bù. Thử tăng sens nhẹ.' });
  else out.push({ level: 'ok', t: 'Lực vẩy hợp lý', d: `Nhịp đầu đi được ${Math.round(all * 100)}% quãng đường, phần còn lại là tinh chỉnh. Đây là mức tốt.` });
  const R = F.filter((f) => f.a.side === 'R'), L = F.filter((f) => f.a.side === 'L');
  if (R.length > 3 && L.length > 3) {
    const d = g(R) - g(L);
    if (Math.abs(d) > 0.08) out.push({ level: 'fix', t: `Lệch hai bên: vẩy sang ${d > 0 ? 'phải' : 'trái'} mạnh hơn ${pct(d)}`, d: 'Thường do cổ tay tì cố định hoặc bàn phím ép chỗ rê chuột. Đặt chuột giữa vùng rê, thả lỏng cổ tay và tập thêm hướng yếu hơn.' });
  }
  const sm = F.filter((f) => f.a.dist < 15), lg = F.filter((f) => f.a.dist >= 25);
  if (sm.length > 3 && lg.length > 3 && g(sm) - g(lg) > 0.12) out.push({ level: 'fix', t: 'Góc nhỏ quá tay, góc lớn lại hụt', d: 'Bạn dùng một lực gần giống nhau cho mọi khoảng cách. Dùng cổ tay cho góc nhỏ và cả cánh tay cho góc lớn.' });
  const cv = median(F.map((f) => f.a.curve));
  if (cv > 0.13) out.push({ level: 'fix', t: 'Đường rê bị cong', d: `Chuột lệch khỏi đường thẳng khoảng ${pct(cv)} quãng đường. Kiểm tra xem chuột có bị cầm xoay nghiêng không, và rê bằng cẳng tay thay vì chỉ xoay cổ tay.` });
  if (missRate > 0.35) {
    const fast = median(F.map((f) => f.a.clickSpeed)) > 18;
    out.push({ level: 'fix', t: fast ? 'Bấm khi tâm chưa dừng' : 'Bấm trượt nhiều', d: `Trung bình ${missRate.toFixed(1)} phát trượt mỗi mục tiêu. ${fast ? 'Lúc bấm chuột tâm vẫn còn đang di chuyển. ' : ''}Chậm lại một nhịp, ưu tiên phát đầu tiên trúng.` });
  }
  const cr = mean(F.map((f) => f.a.corrections));
  if (cr > 2.2) out.push({ level: 'fix', t: `Chỉnh tâm nhiều lần (${cr.toFixed(1)} lần mỗi cú)`, d: 'Nhiều nhịp giật nhỏ quanh mục tiêu thường là do sens cao hoặc cầm chuột quá chặt.' });
  if (track) {
    if (track.lag > 0.25) out.push({ level: 'fix', t: 'Bám mục tiêu bị trễ', d: 'Tâm thường ở phía sau hướng di chuyển. Nhìn vào mục tiêu thay vì nhìn tâm ngắm, và tập bài "Bám mục tiêu".' });
    else if (track.lag < -0.25) out.push({ level: 'fix', t: 'Bám mục tiêu bị vượt trước', d: 'Tâm hay chạy trước mục tiêu. Rê đều tay hơn, đừng đoán trước.' });
    if (track.on > 0.6) out.push({ level: 'ok', t: 'Bám mục tiêu tốt', d: `Tâm nằm trên mục tiêu ${Math.round(track.on * 100)}% thời gian.` });
  }
  return out;
}

// ---- màu ----
export const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function oklab(hex) {
  const [r, g, b] = hexRgb(hex).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459945 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export const colorDist = (a, b) => { const p = oklab(a), q = oklab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
/** Xếp hạng màu tâm: phải khác viền địch và khác cả nền map. */
export function rankCrosshair(colors, enemy, bgs) {
  return colors.map((c) => {
    const e = colorDist(c.hex, enemy), b = Math.min(...bgs.map((x) => colorDist(c.hex, x)));
    return { ...c, enemy: e, bg: b, score: Math.min(e, b * 1.3) + 0.25 * (e + b) };
  }).sort((a, b) => b.score - a.score);
}

// ---- khớp sens với game ----
/** Hệ số bù cho một mức zoom; chưa đo riêng thì dùng hệ số của ngắm thường. */
export const calFor = (cals, z) => { const h = cals?.hip ?? 1; return z === 1 ? h : z < 2 ? cals?.ads ?? h : cals?.scope ?? h; };
/**
 * counts: số count app đếm được trên quãng rê mà trong game quay đúng 360 độ (nhiều lần đo).
 * Trả về k = góc quay thật trong game / góc quay app tính theo công thức.
 */
export function calibrate(counts, { sens, mult = 1, zoom = 1 }) {
  const n = median(counts), spread = (Math.max(...counts) - Math.min(...counts)) / n, raw = 360 / (n * YAW * sens * mult / zoom);
  const near = [2, 0.5, 4, 0.25].find((r) => Math.abs(raw / r - 1) < 0.06) || null;
  return { raw, spread, near, ok: Math.abs(raw - 1) <= 0.03, k: Math.abs(raw - 1) <= 0.03 ? 1 : raw, bad: spread > 0.05 || raw < 0.1 || raw > 10 };
}
/** Hệ số khớp quanh tâm, có tính đến độ lệch zoom đo được so với công thức. */
export const focalMultCal = (z, cals) => focalMult(z) * calFor(cals, 1) / calFor(cals, z);
/** Sens tạm để quay một vòng trong khoảng cm cho trước. */
export const sensForCm = (dpi, cm) => 360 * 2.54 / (YAW * dpi * cm);

// ---- tiến bộ ----
const DAY = 864e5;
export const weekStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
export function weekly(log) {
  const g = new Map(); for (const { t, v } of log) { const w = weekStart(t); if (!g.has(w)) g.set(w, []); g.get(w).push(v); }
  return [...g].sort((a, b) => a[0] - b[0]).map(([t, v]) => ({ t, v: median(v), n: v.length }));
}
/** So 3 lần gần nhất với tối đa 10 lần trước đó. */
export function trend(log, higherBetter = true) {
  if (log.length < 6) return null; const now = median(log.slice(-3).map((x) => x.v)), old = median(log.slice(-13, -3).map((x) => x.v));
  const ch = old ? (now / old - 1) * (higherBetter ? 1 : -1) : 0; return { change: ch, dir: ch > 0.1 ? 'up' : ch < -0.1 ? 'down' : 'flat' };
}
export const daysSince = (t, now = Date.now()) => Math.floor((now - t) / DAY);

// ---- âm thanh ----
/** trials: [{mode, dir, ans}] với hướng 0..7, 0 = trước mặt, theo chiều kim đồng hồ. */
export function scoreAudio(trials) {
  const by = (m) => trials.filter((t) => t.mode === m), off = (t) => { const d = Math.abs(t.dir - t.ans) % 8; return Math.min(d, 8 - d); };
  const one = (l) => { const lr = l.filter((t) => t.dir % 4), fb = l.filter((t) => t.dir % 4 !== 2); return { n: l.length, acc: mean(l.map((t) => +(off(t) <= 1))), exact: mean(l.map((t) => +(off(t) === 0))), swap: lr.length ? mean(lr.map((t) => +(t.ans % 4 > 0 && t.dir < 4 !== t.ans < 4))) : 0, fb: fb.length ? mean(fb.map((t) => { const f = (d) => d === 7 || d < 2, b = (d) => d > 2 && d < 6; return +((f(t.dir) && b(t.ans)) || (b(t.dir) && f(t.ans))); })) : 0 }; };
  const hrtf = one(by('hrtf')), stereo = one(by('stereo')), d = hrtf.exact - stereo.exact;
  return { hrtf, stereo, pick: d > 0.15 ? 'hrtf' : d < -0.15 ? 'stereo' : null, swapped: (hrtf.swap + stereo.swap) / 2 > 0.6 };
}

// ---- độ giật (gần đúng, không phải số liệu của Riot) ----
export const GUNS = { vandal: { name: 'Vandal', rps: 9.75, mag: 25, up: 1 }, phantom: { name: 'Phantom', rps: 11, mag: 30, up: 0.85 } };
/** Độ giật thêm ở viên thứ i: đầu băng đẩy thẳng lên, sau đó lắc ngang ngẫu nhiên. */
export function kick(i, st, g, r = Math.random) {
  if (i === 0) return { x: 0, y: 0.12 * g.up };
  if (i < 8) return { x: 0.06 * (r() - 0.5), y: (0.3 + 0.09 * i) * g.up };
  if (st.side === undefined || (st.run = (st.run || 0) + 1) > 4 + r() * 4) { st.side = st.side ? -st.side : r() < 0.5 ? -1 : 1; st.run = 0; }
  return { x: st.side * (0.22 + 0.16 * r()) * g.up, y: 0.05 * (r() - 0.35) };
}
