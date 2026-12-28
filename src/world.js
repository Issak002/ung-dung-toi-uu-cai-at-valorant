// Cảnh 3D: phòng tập, bot có viền sáng, súng.
import * as T from 'three';
import { HFOV, vfov, zoomFov } from './stats.js';

export const ENEMY = {
  red: { name: 'Đỏ', game: 'Red (Default)', hex: '#F2303A' },
  purple: { name: 'Tím', game: 'Purple (Tritanopia)', hex: '#B23CFF' },
  yellowD: { name: 'Vàng (Deuteranopia)', game: 'Yellow (Deuteranopia)', hex: '#F4EE3A' },
  yellowP: { name: 'Vàng (Protanopia)', game: 'Yellow (Protanopia)', hex: '#EFCB2C' },
};
export const THEMES = {
  sand: { name: 'Cát, gạch ấm', sky: '#a9c4d6', wall: '#c2ab86', wall2: '#9d7c5c', floor: '#a59a86', crate: '#7c6a4c', light: '#fff1d8' },
  ice: { name: 'Băng, thép sáng', sky: '#cfdbe3', wall: '#c3ccd1', wall2: '#7f98a8', floor: '#b4bcc1', crate: '#56809a', light: '#ffffff' },
  dusk: { name: 'Rừng, đá tối', sky: '#5b7482', wall: '#5f6e62', wall2: '#74604f', floor: '#565a52', crate: '#3f5a50', light: '#dfe8ee' },
};
export const themeSwatches = Object.values(THEMES).flatMap((t) => [t.sky, t.wall, t.wall2, t.floor, t.crate]);

function plaster(base, brick) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.05)'; const q = 1 + r() * 9; g.fillRect(r() * 256, r() * 256, q, q); }
  g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 2;
  for (let y = 0; y < 256; y += brick) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); const o = (y / brick) % 2 ? brick : 0; for (let x = o; x < 256; x += brick * 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + brick); g.stroke(); } }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const hullMat = () => new T.ShaderMaterial({
  side: T.BackSide, uniforms: { col: { value: new T.Color() }, w: { value: 0.022 } },
  vertexShader: 'uniform float w;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);p.xyz+=n*w*max(1.,-p.z/11.);gl_Position=projectionMatrix*p;}',
  fragmentShader: 'uniform vec3 col;void main(){gl_FragColor=vec4(col,1.);\n#include <colorspace_fragment>\n}',
});

export class World {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(vfov(HFOV), 16 / 9, 0.05, 200); this.cam.rotation.order = 'YXZ'; this.cam.position.set(0, 1.65, 0);
    this.scene.add(this.cam);
    this.hemi = new T.HemisphereLight('#ffffff', '#777777', 1.7); this.sun = new T.DirectionalLight('#fff', 1.7); this.sun.position.set(6, 12, 4); this.scene.add(this.hemi, this.sun);
    this.map = new T.Group(); this.scene.add(this.map);
    this.ball = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.MeshBasicMaterial({ color: '#fff' })); this.ball.visible = false; this.scene.add(this.ball);
    this.bot = this.makeBot(); this.bot.visible = false; this.scene.add(this.bot);
    this.cover = new T.Group(); this.scene.add(this.cover); this.kickV = 0;
    const rc = document.createElement('canvas'); rc.width = rc.height = 64; const rg = rc.getContext('2d'); rg.strokeStyle = '#fff'; rg.lineWidth = 6; rg.beginPath(); rg.arc(32, 32, 26, 0, 7); rg.stroke();
    this.marker = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(rc), depthTest: false, transparent: true })); this.marker.scale.setScalar(0.7); this.marker.visible = false; this.scene.add(this.marker);
    this.peek = new T.Mesh(new T.BoxGeometry(12, 3.8, 0.5), new T.MeshLambertMaterial({ color: '#8a8378' })); this.peek.visible = false; this.scene.add(this.peek);
    const mg = new T.SphereGeometry(0.035, 8, 6), mm = new T.MeshBasicMaterial({ color: '#111' }); this.marks = Array.from({ length: 30 }, () => { const m = new T.Mesh(mg, mm); m.visible = false; this.scene.add(m); return m; });
    this.gun = this.makeGun(); this.gun.visible = false; this.cam.add(this.gun);
    this.setTheme('sand'); this.setEnemy('#F2303A');
  }
  size(w, h) { this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  /** Tường chắn cho bài di chuyển; boxes theo toạ độ x0,x1,z0,z1. */
  setCover(boxes) {
    this.cover.traverse((o) => { o.geometry?.dispose(); }); this.cover.clear(); const t = THEMES[this.theme];
    if (boxes.length && this.coverTheme !== this.theme) { this.coverMat?.map.dispose(); this.coverMat?.dispose(); const tx = plaster(t.wall2, 32); tx.repeat.set(3, 1.6); this.coverMat = new T.MeshLambertMaterial({ map: tx }); this.coverTheme = this.theme; }
    for (const b of boxes) { const o = new T.Mesh(new T.BoxGeometry(b.x1 - b.x0, 3.2, b.z1 - b.z0), this.coverMat); o.position.set((b.x0 + b.x1) / 2, 1.6, (b.z0 + b.z1) / 2); this.cover.add(o); }
    this.cover.updateMatrixWorld(true);
  }
  setMarker(p) { this.marker.visible = !!p; if (p) this.marker.position.set(p.x, 1.62, p.z); }
  recoilKick() { this.kickV = 1; }
  reset() { this.setCover([]); this.marker.visible = false; this.kickV = 0; this.cam.position.set(0, 1.65, 0); this.peek.visible = false; this.marks.forEach((m) => (m.visible = false)); }
  /** Góc tường để tập đặt tâm; side = 1 thì ló ra bên phải. */
  setPeek(side) { this.peek.visible = true; this.peek.position.set(-6 * side, 1.9, -6); }
  zoom(z) { this.cam.fov = vfov(zoomFov(z)); this.cam.updateProjectionMatrix(); }
  setTheme(k) {
    if (this.theme === k) return; this.theme = k; const t = THEMES[k];
    this.map.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); this.map.clear();
    this.scene.background = new T.Color(t.sky); this.sun.color.set(t.light);
    const mat = (c, b, u, v) => { const m = plaster(c, b); m.repeat.set(u, v); return new T.MeshLambertMaterial({ map: m }); };
    const box = (w, h, d, x, y, z, m, ry = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; this.map.add(o); };
    const fl = new T.Mesh(new T.PlaneGeometry(60, 60), mat(t.floor, 64, 16, 16)); fl.rotation.x = -Math.PI / 2; this.map.add(fl);
    const a = mat(t.wall, 32, 9, 1.4), b = mat(t.wall2, 32, 2, 1.4), c = mat(t.crate, 128, 1, 1);
    for (let i = 0; i < 4; i++) {
      const g = i * Math.PI / 2, p = (x, z) => [x * Math.cos(g) + z * Math.sin(g), -x * Math.sin(g) + z * Math.cos(g)], put = (w, h, d, x, y, z, m) => { const [X, Z] = p(x, z); box(w, h, d, X, y, Z, m, g); };
      put(52, 6.5, 1, 0, 3.25, -25, a); put(5, 8, 2, -9, 4, -24, b); put(3, 5, 2, 13, 2.5, -24, b); put(9, 0.5, 1.6, 4, 4.6, -23.8, b);
      put(2, 2, 2, -15, 1, -21.5, c); put(1.5, 1.5, 1.5, -12.8, 0.75, -21.6, c); put(2.4, 1.2, 2, 8, 0.6, -21.8, c);
    }
  }
  makeBot() {
    const g = new T.Group(), dark = new T.MeshLambertMaterial({ color: '#4b4f55' }), vest = new T.MeshLambertMaterial({ color: '#30343a' }), skin = new T.MeshLambertMaterial({ color: '#8b7566' }); this.hull = hullMat();
    const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const a = new T.Mesh(geo, m), h = new T.Mesh(geo, this.hull); for (const o of [a, h]) { o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); } };
    const cap = (r, l) => new T.CapsuleGeometry(r, l, 6, 14);
    add(cap(0.085, 0.66), dark, -0.12, 0.46, 0, 0, -0.05); add(cap(0.085, 0.66), dark, 0.12, 0.46, 0, 0, 0.05);
    add(cap(0.19, 0.36), vest, 0, 1.14, 0); add(cap(0.06, 0.42), dark, -0.25, 1.16, 0.1, -0.7, -0.2); add(cap(0.06, 0.42), dark, 0.25, 1.16, 0.1, -0.7, 0.2);
    add(new T.BoxGeometry(0.07, 0.1, 0.62), vest, 0.06, 1.17, 0.36); add(new T.SphereGeometry(0.125, 24, 16), skin, 0, 1.62, 0);
    return g;
  }
  makeGun() {
    const g = new T.Group(), m = new T.MeshLambertMaterial({ color: '#2c2f33' }), n = new T.MeshLambertMaterial({ color: '#6a5a4a' });
    const b = (w, h, d, x, y, z, mt = m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mt); o.position.set(x, y, z); g.add(o); };
    b(0.055, 0.085, 0.5, 0, 0, 0); b(0.025, 0.025, 0.34, 0, 0.012, -0.4); b(0.045, 0.16, 0.07, 0, -0.11, -0.04); b(0.05, 0.05, 0.24, 0, -0.015, -0.27, n); b(0.03, 0.035, 0.1, 0, 0.06, 0.04);
    b(0.09, 0.09, 0.36, 0.02, -0.09, 0.26, n); return g;
  }
  setGun(side) { this.gun.visible = !!side; const s = side === 'left' ? -1 : 1; this.gun.scale.setScalar(0.8); this.gun.position.set(0.25 * s, -0.25, -0.6); this.gun.rotation.set(0.03, 0.07 * s, 0); }
  setEnemy(hex) { this.hull.uniforms.col.value.set(hex); }
  placeBot(yaw, dist) { const a = yaw * Math.PI / 180; this.bot.position.set(-Math.sin(a) * -dist, 0, -Math.cos(a) * dist); this.bot.lookAt(0, 0, 0); }
  placeBotAt(x, z) { this.bot.position.set(x, 0, z); this.bot.lookAt(this.cam.position.x, 0, 0); }
  /** Giao của tâm ngắm với mặt phẳng z = const, dùng để vẽ vết đạn. */
  aimAtZ(z) { this.cam.updateMatrixWorld(); const f = new T.Vector3(); this.cam.getWorldDirection(f); const c = this.cam.position, k = (z - c.z) / f.z; return k > 0 ? c.clone().addScaledVector(f, k) : null; }
  headPos() { return this.bot.position.clone().setY(1.62); }
  /** Quả cầu mục tiêu theo góc: yaw dương = bên phải, pitch dương = lên. */
  placeBall(yaw, pitch, r, color) {
    const D = 12, y = yaw * Math.PI / 180, p = pitch * Math.PI / 180;
    this.ball.position.set(Math.sin(y) * Math.cos(p) * D, 1.65 + Math.sin(p) * D, -Math.cos(y) * Math.cos(p) * D); this.ball.scale.setScalar(D * Math.sin(r * Math.PI / 180)); this.ball.material.color.set(color); this.ball.visible = true;
  }
  look(yaw, pitch) { this.cam.rotation.set(pitch * Math.PI / 180, -yaw * Math.PI / 180, 0); }
  /** Góc lệch (độ) giữa tâm ngắm và một điểm. */
  angleTo(p) { this.cam.updateMatrixWorld(); const d = p.clone().sub(this.cam.position), f = new T.Vector3(); this.cam.getWorldDirection(f); return f.angleTo(d) * 180 / Math.PI; }
  hitBot() { // 'head' | 'body' | null
    const d = this.bot.position.distanceTo(new T.Vector3(this.cam.position.x, 0, this.cam.position.z)), h = this.angleTo(this.headPos());
    if (this.cover.children.length) { this.cover.updateMatrixWorld(true); const c = new T.Raycaster(); c.setFromCamera(new T.Vector2(0, 0), this.cam); const k = c.intersectObject(this.cover, true)[0]; if (k && k.distance < d - 0.3) return null; }
    if (h < Math.asin(0.135 / d) * 180 / Math.PI) return 'head';
    const ray = new T.Raycaster(); this.cam.updateMatrixWorld(); this.bot.updateMatrixWorld(true); ray.setFromCamera(new T.Vector2(0, 0), this.cam); return ray.intersectObject(this.bot, true).length ? 'body' : null;
  }
  render() { if (this.kickV > 0.01) { this.kickV *= 0.82; this.gun.position.z = -0.6 + 0.07 * this.kickV; } this.r.render(this.scene, this.cam); }
}

/** Vẽ một ảnh tĩnh của cảnh lên canvas 2D (dùng cho xem trước). */
let shot;
export function snapshot(target, { theme, enemy, yaw = 0, bots = [[-9, 11], [12, 16]], gun = null }) {
  shot ??= new World(document.createElement('canvas'));
  const w = target.width, h = target.height; shot.size(w, h); shot.setTheme(theme); shot.setEnemy(enemy); shot.setGun(gun); shot.look(yaw, 0); shot.zoom(1);
  const g = target.getContext('2d');
  shot.bot.visible = false; const extra = bots.map(([a, d]) => { const b = shot.bot.clone(true); b.visible = true; const r = (a + yaw) * Math.PI / 180; b.position.set(Math.sin(r) * d, 0, -Math.cos(r) * d); b.lookAt(0, 0, 0); shot.scene.add(b); return b; });
  shot.render(); g.drawImage(shot.r.domElement, 0, 0); extra.forEach((b) => shot.scene.remove(b));
}
