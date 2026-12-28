// Tiếng bước chân tổng hợp, phát theo hướng bằng HRTF hoặc stereo thường.
let ctx;
export function footsteps(mode, dir) { // dir 0..7, 0 = trước mặt, theo chiều kim đồng hồ
  ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume();
  const p = new PannerNode(ctx, { panningModel: mode === 'hrtf' ? 'HRTF' : 'equalpower', distanceModel: 'inverse', refDistance: 3, positionX: 3 * Math.sin(dir * Math.PI / 4), positionY: 0, positionZ: -3 * Math.cos(dir * Math.PI / 4) });
  const out = new GainNode(ctx, { gain: 0.9 }); p.connect(out).connect(ctx.destination);
  const t = ctx.currentTime + 0.08;
  for (let i = 0; i < 4; i++) {
    const s = t + i * 0.34, n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 0.13, ctx.sampleRate), d = b.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.exp(-k / (ctx.sampleRate * 0.022));
    n.buffer = b; const hp = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2300 + 500 * (i % 2), Q: 0.5 }); n.connect(hp).connect(p); n.start(s);
    const o = new OscillatorNode(ctx, { frequency: 95 }), g = new GainNode(ctx, { gain: 0 }); g.gain.setValueAtTime(0.7, s); g.gain.exponentialRampToValueAtTime(0.001, s + 0.09); o.connect(g).connect(p); o.start(s); o.stop(s + 0.1);
  }
  return new Promise((r) => setTimeout(r, 1550));
}
/** Phát tiếng ở đúng một bên tai để kiểm tra đeo ngược. */
export function oneSide(side) {
  ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); const o = new OscillatorNode(ctx, { frequency: 520 }), g = new GainNode(ctx, { gain: 0.2 }), p = new StereoPannerNode(ctx, { pan: side }); o.connect(g).connect(p).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.5);
}
/** Hiệu ứng ngắn khi tập: shot, hit, ok, hurt, enemy. */
export function sfx(kind) {
  ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime, out = new GainNode(ctx, { gain: 0.22 }); out.connect(ctx.destination);
  const tone = (f, at, len, type = 'sine') => { const o = new OscillatorNode(ctx, { frequency: f, type }), g = new GainNode(ctx, { gain: 0 }); g.gain.setValueAtTime(0.6, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + len); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + len); };
  if (kind === 'ok') { tone(660, 0, 0.1); tone(990, 0.08, 0.16); } else if (kind === 'hurt') tone(150, 0, 0.25, 'triangle'); else if (kind === 'hit') tone(1500, 0, 0.05, 'square');
  else { const len = kind === 'enemy' ? 0.22 : 0.12, b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * len * 0.22)); const s = ctx.createBufferSource(), f = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: kind === 'enemy' ? 900 : 2600 }); s.buffer = b; s.connect(f).connect(out); s.start(t); }
}
