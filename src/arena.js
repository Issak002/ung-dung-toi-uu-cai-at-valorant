// Khung chạy bài đo: khoá chuột, đọc số đếm thô, góc nhìn theo đúng công thức sens của Valorant.
import { World } from './world.js';
import { YAW, calFor, clamp } from './stats.js';
import { sfx } from './audio.js';
import { draw as drawCross } from './crosshair.js';

export class Cancelled extends Error {}
const el = (id) => document.getElementById(id);

export class Arena {
  constructor() {
    this.box = el('arena'); this.gl = el('gl'); this.hud = el('hud'); this.msg = el('amsg'); this.info = el('ainfo'); this.g = this.hud.getContext('2d');
    this.active = false; this.waiters = new Set(); this.onMove = this.onClick = this.onFrame = null;
    addEventListener('resize', () => this.active && this.fit());
    document.addEventListener('pointerlockchange', () => { if (this.active && this.locked && document.pointerLockElement !== this.hud) this.cancel(); });
    this.hud.addEventListener('pointermove', (e) => {
      if (!this.active || !this.locked) return;
      const ev = e.getCoalescedEvents?.() ?? []; this.events += Math.max(1, ev.length);
      this.move(e.movementX, e.movementY, e.timeStamp);
    });
    this.hud.addEventListener('mousedown', (e) => { if (this.active && this.locked) { this.onButton?.(e.button, true); if (e.button === 0) this.onClick?.(e.timeStamp); } });
    this.hud.addEventListener('mouseup', (e) => { if (this.active && this.locked) this.onButton?.(e.button, false); });
    this.hud.addEventListener('contextmenu', (e) => e.preventDefault());
    this.keys = new Set(); this.sfx = sfx; addEventListener('blur', () => this.keys.clear());
    addEventListener('keydown', (e) => {
      if (!this.active) return; if (e.key === 'Escape') return this.cancel(); if (!this.locked) return;
      e.preventDefault(); if (e.repeat) return; if (e.code === 'KeyM') window.api.musicKey('toggle'); if (e.code === 'KeyN') window.api.musicKey('next');
      this.keys.add(e.code); this.onKeys?.(e.code, true); this.onKey?.(e);
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (this.active && this.locked) this.onKeys?.(e.code, false); });
  }
  move(dx, dy, t) {
    this.cx += dx; this.cy += dy;
    if (this.free) { const k = this.degPerCount(); this.yaw += dx * k; this.pitch = clamp(this.pitch - dy * k, -89, 89); }
    this.onMove?.(dx, dy, t);
  }
  /** Độ quay cho mỗi count, đã nhân hệ số bù đo được từ game. */
  degPerCount() { return YAW * this.sens * this.mult / this.zoomLv * calFor(this.cals, this.zoomLv); }
  fit() { const w = innerWidth, h = innerHeight; this.hud.width = w; this.hud.height = h; this.world?.size(w, h); }
  setZoom(z, mult = 1) { this.zoomLv = z; this.mult = mult; this.world?.zoom(z); }
  /** opts: {title, text, sens, cross, need3d, theme, enemy, gun}; body(arena) trả về kết quả. */
  async run(opts, body) {
    Object.assign(this, { active: true, locked: false, dead: false, free: opts.need3d !== false, sens: opts.sens || 0.4, yaw: 0, pitch: 0, cx: 0, cy: 0, events: 0, cross: opts.cross || null, paint: null, onMove: null, onClick: null, onButton: null, onKey: null, onKeys: null, onFrame: null, accel: false, cals: opts.cals || {} });
    this.world?.reset(); this.keys.clear();
    this.need3d = opts.need3d !== false;
    this.box.hidden = false; this.info.textContent = ''; this.gl.style.filter = ''; this.gl.style.visibility = this.need3d ? '' : 'hidden';
    if (this.need3d) { this.world ??= new World(this.gl); this.world.ball.visible = this.world.bot.visible = false; this.world.setTheme(opts.theme || 'sand'); this.world.setEnemy(opts.enemy || '#F2303A'); this.world.setGun(opts.gun || null); }
    this.setZoom(1); await window.api.full(true); this.fit();
    this.msg.innerHTML = `<h2>${opts.title}</h2><p>${opts.text}</p><button class="pri" id="ago">Bắt đầu</button><small>Esc để dừng, M để bật tắt nhạc, N để chuyển bài</small>`; this.msg.hidden = false;
    this.raf = requestAnimationFrame((t) => this.loop(t));
    try {
      await this.wrap((ok) => { const b = el('ago'); b.focus(); b.onclick = ok; });
      await this.lock(); this.msg.hidden = true; this.cx = this.cy = this.events = 0;
      return await body(this);
    } catch (e) { if (e instanceof Cancelled) return null; throw e; } finally {
      this.active = false; this.locked = false; cancelAnimationFrame(this.raf); this.box.hidden = true; if (document.pointerLockElement) document.exitPointerLock(); await window.api.full(false);
    }
  }
  async lock() {
    try { await this.hud.requestPointerLock({ unadjustedMovement: true }); }
    catch { this.accel = true; try { await this.hud.requestPointerLock(); } catch { throw new Error('Không khoá được chuột. Hãy bấm vào cửa sổ ứng dụng rồi thử lại.'); } }
    if (this.dead) throw new Cancelled(); this.locked = true;
  }
  cancel() { if (this.dead) return; this.dead = true; for (const w of [...this.waiters]) w(); this.waiters.clear(); }
  /** Promise tự huỷ khi người dùng nhấn Esc. */
  wrap(f) { return new Promise((ok, no) => { if (this.dead) return no(new Cancelled()); const k = () => no(new Cancelled()); this.waiters.add(k); f((v) => { this.waiters.delete(k); ok(v); }); }); }
  wait(ms) { return this.wrap((ok) => setTimeout(ok, ms)); }
  frame() { return this.wrap((ok) => { (this.fq ??= []).push(ok); }); }
  loop(t) {
    if (!this.active) return;
    this.raf = requestAnimationFrame((x) => this.loop(x));
    const dt = Math.min(0.05, (t - (this.lt || t)) / 1000); this.lt = t; this.onFrame?.(dt, t);
    const g = this.g, w = this.hud.width, h = this.hud.height; g.clearRect(0, 0, w, h);
    if (this.need3d) { this.world.look(this.yaw, this.pitch); this.world.render(); }
    this.paint?.(g, w, h);
    if (this.need3d && this.locked && this.cross) {
      if (this.scope) { const r = h * 0.44; g.fillStyle = '#000'; g.beginPath(); g.rect(0, 0, w, h); g.moveTo(w / 2 + r, h / 2); g.arc(w / 2, h / 2, r, 0, 2 * Math.PI); g.fill('evenodd'); g.fillStyle = '#ff2020'; g.beginPath(); g.arc(w / 2, h / 2, 2, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.8)'; g.beginPath(); g.moveTo(w / 2 - r, h / 2 + 0.5); g.lineTo(w / 2 - 14, h / 2 + 0.5); g.moveTo(w / 2 + 14, h / 2 + 0.5); g.lineTo(w / 2 + r, h / 2 + 0.5); g.stroke(); }
      else drawCross(g, this.cross, w / 2, h / 2);
    }
    const q = this.fq; this.fq = []; q?.forEach((f) => f(t));
  }
  say(s) { this.info.textContent = s; }
}
