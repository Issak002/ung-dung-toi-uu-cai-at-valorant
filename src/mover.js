// Vật lý di chuyển và tầm nhìn (thuần tính toán). Riot không công bố đủ thông số nên gia tốc là gần đúng.
export const MOVE = { run: 5.4, walk: 2.9, crouch: 2.7, acc: 48, stop: 34, counter: 70, air: 22, jump: 4.7, g: 14, accurate: 5.4 * 0.3 };
const R = 0.3;
export class Mover {
  constructor() { this.reset(0, 0); }
  reset(x, z) { Object.assign(this, { x, z, y: 0, vx: 0, vz: 0, vy: 0, c: 0, ground: true, top: 0 }); }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get eye() { return 1.65 - 0.5 * this.c + this.y; }
  get accurate() { return this.ground && this.speed <= MOVE.accurate; }
  /** keys: {f, r} trong -1..1, jump, crouch, walk; yaw độ, dương = phải; boxes [{x0,x1,z0,z1}] */
  step(dt, yaw, k, boxes = []) {
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, a = yaw * Math.PI / 180, s = Math.sin(a), c = Math.cos(a);
    let wx = s * k.f + c * k.r, wz = -c * k.f + s * k.r; const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
    for (let i = 0; i < n; i++) {
      this.c = Math.min(1, Math.max(0, this.c + (k.crouch ? 1 : -1) * 8 * h));
      if (k.jump && this.ground && !this.held) { this.vy = MOVE.jump; this.ground = false; } this.held = k.jump;
      const max = this.c > 0.5 ? MOVE.crouch : k.walk ? MOVE.walk : MOVE.run;
      if (this.ground || wl > 0) {
        const dx = (wl ? wx * max : 0) - this.vx, dz = (wl ? wz * max : 0) - this.vz, d = Math.hypot(dx, dz);
        const rate = !this.ground ? MOVE.air : !wl ? MOVE.stop : this.vx * wx + this.vz * wz < -0.01 ? MOVE.counter : MOVE.acc, q = Math.min(1, rate * h / (d || 1));
        this.vx += dx * q; this.vz += dz * q;
      }
      if (!this.ground) { this.vy -= MOVE.g * h; this.y += this.vy * h; if (this.y <= 0) { this.y = 0; this.vy = 0; this.ground = true; } }
      this.slide('x', this.vx * h, boxes); this.slide('z', this.vz * h, boxes);
      this.top = Math.max(this.top, this.speed);
    }
  }
  slide(ax, d, boxes) {
    const o = ax === 'x' ? 'z' : 'x', p = this[ax]; let q = Math.min(22, Math.max(-22, p + d));
    for (const b of boxes) if (this[o] > b[o + '0'] - R && this[o] < b[o + '1'] + R) {
      const lo = b[ax + '0'] - R, hi = b[ax + '1'] + R;
      if (q > lo && q < hi) { q = p <= (lo + hi) / 2 ? Math.min(p, lo) : Math.max(p, hi); this['v' + ax] = 0; }
    }
    this[ax] = q;
  }
}
/** Đoạn thẳng a-b (nhìn từ trên) có bị hộp nào chắn không. */
export function blocked(ax, az, bx, bz, boxes) {
  return boxes.some((b) => {
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[ax, bx - ax, b.x0, b.x1], [az, bz - az, b.z0, b.z1]]) {
      if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; continue; }
      const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    }
    return t0 < t1;
  });
}
/** Địch ở (bx,bz) có thấy bất kỳ phần nào của người chơi (rộng ±half) không. */
export function exposed(px, pz, bx, bz, boxes, half = 0.22) {
  const d = Math.hypot(px - bx, pz - bz) || 1, nx = -(pz - bz) / d * half, nz = (px - bx) / d * half;
  return [-1, 0, 1].some((k) => !blocked(bx, bz, px + nx * k, pz + nz * k, boxes));
}
