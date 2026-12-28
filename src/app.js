import { Arena } from './arena.js';
import { ENEMY, THEMES, themeSwatches, snapshot } from './world.js';
import * as S from './stats.js';
import * as X from './crosshair.js';
import * as T from './tests.js';
import { footsteps, oneSide } from './audio.js';
import { PEEKS, runPeek } from './drills.js';
import { aimArt, peekArt } from './art.js';

const $ = (s) => document.querySelector(s), main = $('#main'), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BASE = { dpi: 800, sens: 0.4, ads: 1, scope: 1, enemy: 'red', cross: X.serialize({ v: X.START }), eye: null, hand: 'right', sat: 1, bri: 1, con: 1, weapon: 'vandal', theme: 'sand', set: {}, res: {}, hist: {}, cal: {}, calSens: {}, log: {}, when: {}, agents: {}, agent: null, music: '', vol: 0.4, musicAuto: true, phones: '' };
let P; try { P = { ...BASE, ...JSON.parse(localStorage.vt || '{}') }; } catch { P = { ...BASE }; }
const save = () => { localStorage.vt = JSON.stringify(P); nav(); };
const arena = new Arena(); let page = 'home', sys = { hz: 0, w: 0, h: 0 }, opt = null;
const f2 = (x, n = 2) => (+x).toFixed(n), sensS = (x) => String(+(+x).toFixed(3));
let tt; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), 4500); };
const crossV = () => X.parse(P.cross).v, enemyHex = () => ENEMY[P.enemy].hex, dot = (h) => `<i style="background:${h}"></i>`, sw = (h) => `<span class="sw" style="background:${h}"></span>`;
const satName = (s) => (s < 0.9 ? 'Nhạt' : s <= 1.1 ? 'Chuẩn' : s < 1.55 ? 'Đậm' : 'Rất đậm');
const HANDS = { right: 'Tay phải', left: 'Tay trái' };

const PAGES = [['home', 'Tổng quan', () => ''], ['dpi', 'DPI chuột', () => P.dpi], ['calib', 'Khớp sens với game', () => (P.set.calib ? 'Đã khớp' : 'Chưa đo')], ['sens', 'Sens', () => sensS(P.sens)], ['scope', 'ADS và ống ngắm', () => `${sensS(P.ads)} / ${sensS(P.scope)}`], ['enemy', 'Màu địch', () => dot(enemyHex()) + ENEMY[P.enemy].name.split(' ')[0]], ['eye', 'Mắt và tay súng', () => HANDS[P.hand]], ['cross', 'Tâm ngắm', () => dot(X.hexOf(crossV())) + (X.COLORS[crossV().c]?.name || 'Riêng')], ['screen', 'Màu màn hình', () => satName(P.sat)], ['audio', 'Âm thanh', () => (P.res.audio?.pick ? (P.res.audio.pick === 'hrtf' ? 'HRTF bật' : 'HRTF tắt') : '')], ['range', 'Bắn', () => ''], ['move', 'Di chuyển và peek', () => ''], ['music', 'Nhạc', () => ''], ['progress', 'Tiến bộ', () => ''], ['agents', 'Hồ sơ agent', () => esc(P.agent || '')], ['win', 'Tối ưu Windows', () => (opt ? `${Object.values(opt).filter((o) => o.state === 'ok').length}/${Object.keys(opt).length}` : '')]];
const GROUPS = [['', ['home']], ['Cấu hình', ['dpi', 'calib', 'sens', 'scope', 'enemy', 'eye', 'cross', 'screen', 'audio']], ['Luyện tập', ['range', 'move', 'music', 'progress']], ['Máy và hồ sơ', ['agents', 'win']]];
const NOTE = { prev: '<path d="M5 4v12M16 4 7 10l9 6z"/>', toggle: '<path d="M4 4v12l7-6zM13.5 4v12M17 4v12"/>', next: '<path d="M15 4v12M4 4l9 6-9 6z"/>' };
const mbtn = (k, l) => `<button data-mk="${k}" aria-label="${l}" title="${l}"><svg viewBox="0 0 20 20" aria-hidden="true">${NOTE[k]}</svg></button>`;
function nav() {
  const y = $('#nav').scrollTop, by = Object.fromEntries(PAGES.map((p) => [p[0], p]));
  $('#nav').innerHTML = '<h1><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h6m8 0h6M12 2v6m0 8v6"/><circle cx="12" cy="12" r="1.8"/></svg>ValoTune</h1>' + GROUPS.map(([g, ks]) => (g ? `<h2>${g}</h2>` : '') + ks.map((k) => `<button class="nv" data-go="${k}" ${k === page ? 'aria-current="page"' : ''}><span>${by[k][1]}</span><span>${by[k][2]()}</span></button>`).join('')).join('') + `<div class="mini"><span>${P.music ? 'Nhạc' : 'Chưa chọn nhạc'}</span>${P.music ? mbtn('prev', 'Bài trước') + mbtn('toggle', 'Phát hoặc dừng nhạc') + mbtn('next', 'Bài sau') : '<button class="btn" data-go="music">Thêm</button>'}</div>`;
  $('#nav').scrollTop = y;
}
function go(k) { page = k; nav(); main.innerHTML = VIEW[k](); main.scrollTop = 0; AFTER[k]?.(); }
const redraw = () => { const y = main.scrollTop; main.innerHTML = VIEW[page](); AFTER[page]?.(); main.scrollTop = y; };
const A = (title, text, o = {}) => ({ title, text, sens: P.sens, cross: crossV(), theme: P.theme, enemy: enemyHex(), cals: P.cal, ...o });
/** play = bài tập (bật nhạc); còn lại là bài đo (tạm dừng nhạc để không ảnh hưởng kết quả). */
async function test(opts, body, done, play = false) {
  let resume = false; $('#toast').hidden = true;
  try {
    if (P.musicAuto) { if (play) window.api.musicPlay(); else resume = (await window.api.musicPause()).ok; }
    const r = await arena.run(opts, body); if (r === null) { toast('Đã dừng, kết quả chưa được lưu.'); return false; }
    done(r); save(); redraw(); if (arena.accel && opts.need3d !== false) toast('Windows không cho đọc chuột thô nên số đo có thể bị ảnh hưởng bởi gia tốc. Hãy tắt gia tốc chuột ở mục Tối ưu Windows.'); $('.res')?.scrollIntoView({ block: 'start' }); return true;
  } catch (e) { toast(e.message); return false; } finally { if (resume) window.api.musicPlay(); }
}
const log = (k, v) => { if (Number.isFinite(v)) P.log[k] = [...(P.log[k] || []), { t: Date.now(), v }].slice(-400); }, stamp = (k) => { P.when[k] = Date.now(); };
const pct = (x) => Math.round(x * 100) + '%';
const METRICS = {
  heads: ['Flick đầu', 1, (v) => `${Math.round(v)} hạ`], micro: ['Tinh chỉnh nhỏ', 1, (v) => `${Math.round(v)} hạ`], track: ['Bám mục tiêu', 1, pct], peek: ['Phản xạ peek', 1, (v) => `${Math.round(v)} hạ`], spray: ['Ghìm tâm', 1, pct], corner: ['Lệch tâm khi ra góc', 0, (v) => f2(v, 1) + '°'],
  ...Object.fromEntries(Object.entries(PEEKS).map(([k, p]) => ['m_' + k, [p.name + ', thành công', 1, pct]])),
  flick: ['Thời gian mỗi cú vẩy', 0, (v) => f2(v) + ' s'], react: ['Phản xạ', 0, (v) => Math.round(v) + ' ms'], audio: ['Nghe đúng hướng', 1, pct] };
const DRILLS = { heads: (x) => x.kills, micro: (x) => x.kills, track: (x) => x.on, peek: (x) => x.kills, spray: (x) => x.acc, corner: (x) => x.av };
const WARM = ['micro', 'heads', 'corner', 'spray', 'peek'];
function reminders() {
  const o = []; for (const [k, [n, hi]] of Object.entries(METRICS)) { const t = S.trend(P.log[k] || [], !!hi); if (t?.dir === 'down') o.push(`${n} kém hơn ${Math.round(-t.change * 100)}% so với các lần trước. Nghỉ ngơi trước, nếu vẫn vậy sau vài ngày thì đo lại sens.`); }
  if (P.when.sens && S.daysSince(P.when.sens) >= 45) o.push(`Bạn tìm sens lần cuối ${S.daysSince(P.when.sens)} ngày trước. Nên đo lại để xem có còn hợp không.`);
  return o;
}
const num = (id, l, v, min, max, step) => `<label class="f">${l}<input type="number" data-num="${id}" value="${v}" min="${min}" max="${max}" step="${step}"></label>`;
const levelRows = (L, costs, fmt) => { const m = Math.min(...costs); return L.map((l, i) => ({ v: l.value, c: costs[i] })).sort((a, b) => a.v - b.v).map((r) => `<tr><td>${fmt(r.v)}</td><td class="n">${r.c === m ? '<span class="ok">nhanh nhất khi đo</span>' : `chậm hơn ${Math.max(1, Math.round((Math.exp(r.c - m) - 1) * 100))}%`}</td></tr>`).join(''); };
const reactRows = (rk, name) => rk.rank.map((r) => `<tr><td>${name(r.key)}</td><td class="n">${Math.round(r.ms)} ms</td><td class="n">${Math.round(r.p * 100)}%</td></tr>`).join('');
const reactHead = (h) => `<tr><th>${h}</th><th class="n">Phản xạ</th><th class="n">Khả năng là nhanh nhất</th></tr>`;

const ZM = { hip: { n: 'Ngắm thường', z: 1, m: null }, ads: { n: 'ADS Vandal/Phantom', z: 1.25, m: 'ads' }, scope: { n: 'Operator, zoom đầu', z: 2.5, m: 'scope' } };
let cz = 'hip', prog = null, au = null;
const calForm = () => { const c = P.calSens[cz] || {}; return { sens: c.sens ?? P.sens, mult: cz === 'hip' ? 1 : c.mult ?? P[cz] }; };
const VIEW = {
  calib() {
    const f = calForm(), Z = ZM[cz], cm = S.cm360(P.dpi, f.sens * f.mult / Z.z), t = Math.min(10, S.sensForCm(P.dpi, 20) * Z.z / f.mult), r = P.res['cal_' + cz];
    return `<h2>Khớp sens với game</h2><p>Bài này trả lời câu hỏi: cùng một quãng rê chuột, trong game và trong app có quay cùng một góc không? Nếu lệch, app tự bù để mọi bài đo cảm giác giống hệt trong game. Bạn không cần thước và không cần biết DPI.</p>
    <div class="cols" role="group" aria-label="Chế độ ngắm">${Object.entries(ZM).map(([k, z]) => `<button data-cz="${k}" aria-pressed="${k === cz}">${z.n}${P.res['cal_' + k] ? ', đã đo' : ''}</button>`).join('')}</div>
    <h3>Bước 1: làm trong Valorant</h3><ol class="steps"><li>Vào The Range, đặt sens trong game đúng bằng số ở ô dưới đây.${cz !== 'hip' ? ` Đặt cả hệ số ${cz === 'ads' ? 'ADS' : 'Scoped'}, rồi ${cz === 'ads' ? 'giữ ngắm bằng Vandal' : 'mở ống ngắm mức đầu của Operator'} trong lúc rê.` : ''}</li><li>Đặt một vật cứng, ví dụ quyển sách, áp sát cạnh <b>trái</b> của chuột. Ngắm vào một điểm nhỏ dễ nhớ.</li><li>Rê thẳng sang phải, không nhấc chuột, tới khi quay <b>đúng một vòng</b> và tâm về lại đúng điểm đó.</li><li>Đặt vật thứ hai áp sát cạnh <b>phải</b> của chuột. Rê thử lại một lần cho chắc, rồi để yên cả hai vật.</li></ol>
    <div class="row"><label class="f">Sens trong game lúc đo<input type="number" data-cs="sens" value="${sensS(f.sens)}" min="0.01" max="10" step="0.001"></label>${Z.m ? `<label class="f">Hệ số ${cz === 'ads' ? 'ADS' : 'Scoped'} lúc đo<input type="number" data-cs="mult" value="${sensS(f.mult)}" min="0.1" max="5" step="0.001"></label>` : ''}</div>
    <p class="dim">Với số này, một vòng cần khoảng ${f2(cm, 0)} cm. ${cm > 28 ? `Nếu bàn di không đủ rộng, hãy tạm đặt sens trong game thành ${f2(t, 2)} (khoảng 20 cm) và nhập số đó vào ô trên. Hệ số bù vẫn đúng khi bạn trả sens về như cũ.` : 'Quãng rê càng dài thì đo càng chính xác.'}</p>
    <h3>Bước 2: làm trong app</h3><p>Rê từ vật bên trái tới vật bên phải ba lần. Giữ nguyên DPI, và để phần mềm của chuột mở y như lúc chơi.</p><div class="row"><button class="pri" data-act="calib">Đo trong app</button></div>
    ${r ? `<div class="res"><div class="big"><div><b>${f2(r.shown, 0)}°</b><span>app quay khi game quay 360°, trước khi bù</span></div><div><b>${f2(r.k, 3)}</b><span>hệ số bù đang dùng</span></div></div><p>${r.ok ? '<b class="ok">Khớp.</b> Chênh lệch dưới 3%, nằm trong sai số của tay, nên không cần bù.' : `<b class="fix">Lệch ${Math.round(Math.abs(r.raw - 1) * 100)}%, app đã tự bù.</b> Từ giờ sens trong app cho góc quay giống trong game.`}${r.spread > 0.025 ? ' Ba lần rê hơi lệch nhau, nên đo lại một lần nữa.' : ''}</p>
      ${r.ok ? '' : `<p class="dim">${r.near ? `Tỉ lệ gần đúng ${r.near === 0.5 ? '1/2' : r.near === 0.25 ? '1/4' : r.near} lần thường là do DPI thay đổi giữa game và app. Hãy xem phần mềm của chuột có hồ sơ riêng cho Valorant không.` : cz === 'hip' ? 'Nguyên nhân thường gặp: nhập nhầm sens, gia tốc chuột đang bật, hoặc chuột đổi DPI theo ứng dụng.' : 'Có thể mức zoom của game khác công thức app dùng. Hệ số bù đã xử lý việc này.'}</p>`}${r.accel ? '<p class="warn">App không đọc được chuột thô nên kết quả có thể sai. Hãy tắt gia tốc chuột ở mục Tối ưu Windows rồi đo lại.</p>' : ''}
      <div class="row"><button class="btn" data-act="calibCheck">Kiểm tra lại sau khi bù</button><button class="btn" data-act="calibClear">Bỏ hệ số bù</button></div><p class="dim">Khi kiểm tra lại, rê từ vật này sang vật kia phải ra khoảng 360°. Đo lại nếu bạn đổi chuột hoặc phần mềm của chuột.</p></div>` : ''}`;
  },
  audio() {
    const r = P.res.audio, D = ['Trước', 'Trước phải', 'Phải', 'Sau phải', 'Sau', 'Sau trái', 'Trái', 'Trước trái'], H = P.hist.audio || [];
    return `<h2>Âm thanh và tai nghe</h2><p>Nghe tiếng bước chân rồi chọn hướng. Bài đo so sánh có và không có HRTF để biết tai bạn hợp với kiểu nào. Đeo tai nghe, tắt mọi hiệu ứng 7.1 ảo trong phần mềm tai nghe.</p>
    ${au ? `<p role="status"><b>${au.i + 1}/${au.plan.length}.</b> ${au.busy ? 'Đang phát…' : 'Tiếng bước chân ở hướng nào?'}</p><div class="dial">${D.map((n, i) => `<button class="btn" data-dir="${i}" ${au.busy ? 'disabled' : ''} style="left:${50 + 40 * Math.sin(i * Math.PI / 4)}%;top:${50 - 40 * Math.cos(i * Math.PI / 4)}%">${n}</button>`).join('')}<span>Bạn</span></div><div class="row"><button class="btn" data-act="auReplay" ${au.busy ? 'disabled' : ''}>Nghe lại</button><button class="btn" data-act="auStop">Dừng</button></div>`
      : `<div class="row"><label class="f">Tên tai nghe đang dùng<input type="text" id="phones" value="${esc(P.phones)}" maxlength="40"></label></div><div class="row"><button class="btn" data-act="earL">Thử tai trái</button><button class="btn" data-act="earR">Thử tai phải</button><button class="pri" data-act="audio">Bắt đầu, khoảng 2 phút</button></div>`}
    ${r && !au ? `<div class="res"><table><tr><th>Kiểu âm</th><th class="n">Đúng hướng</th><th class="n">Đúng hoặc lệch một nấc</th><th class="n">Nhầm trước với sau</th></tr>${[['HRTF', r.hrtf], ['Stereo thường', r.stereo]].map(([n, x]) => `<tr><td>${n}</td><td class="n">${pct(x.exact)}</td><td class="n">${pct(x.acc)}</td><td class="n">${pct(x.fb)}</td></tr>`).join('')}</table><p>${r.swapped ? '<b class="fix">Bạn thường chọn ngược trái phải.</b> Kiểm tra xem tai nghe có bị đeo ngược không.' : r.pick === 'hrtf' ? '<b>Nên bật HRTF</b> trong Settings > Audio > Speaker Configuration.' : r.pick === 'stereo' ? '<b>Nên tắt HRTF.</b> Tai bạn định hướng bằng stereo tốt hơn trong bài này.' : 'Hai kiểu gần như nhau. Hãy thử cả hai trong The Range và giữ kiểu nghe dễ chịu hơn.'}</p><p class="dim">HRTF trong app là loại phổ thông, không phải bộ HRTF của Valorant, nên hãy nghe lại trong game trước khi chốt.</p></div>` : ''}
    ${H.length && !au ? `<h3>So các tai nghe</h3><table><tr><th>Tai nghe</th><th class="n">HRTF</th><th class="n">Stereo</th><th class="n">Ngày</th></tr>${H.slice(-8).reverse().map((x) => `<tr><td>${esc(x.name || 'Chưa đặt tên')}</td><td class="n">${pct(x.h)}</td><td class="n">${pct(x.s)}</td><td class="n">${new Date(x.t).toLocaleDateString('vi-VN')}</td></tr>`).join('')}</table>` : ''}`;
  },
  progress() {
    const ks = Object.keys(METRICS).filter((k) => P.log[k]?.length); if (!ks.length) return '<h2>Tiến bộ</h2><p>Chưa có dữ liệu. Mỗi lượt tập và mỗi bài đo sẽ tự được ghi lại ở đây.</p><div class="row"><button class="pri" data-go="range">Tới phòng tập</button></div>';
    if (!ks.includes(prog)) prog = ks[0]; const [n, hi, fm] = METRICS[prog], L = P.log[prog], W = S.weekly(L), wk = W.length > 1, t = S.trend(L, !!hi), rm = reminders();
    return `<h2>Tiến bộ</h2>${rm.map((x) => `<p class="warn">${x}</p>`).join('')}<div class="row"><label class="f">Chỉ số<select data-prog>${ks.map((k) => `<option value="${k}" ${k === prog ? 'selected' : ''}>${METRICS[k][0]}</option>`).join('')}</select></label></div>
    <h3>${n}, ${wk ? 'trung vị theo tuần' : 'từng lượt'}</h3><p class="dim">${hi ? 'Cao hơn là tốt hơn.' : 'Thấp hơn là tốt hơn.'} ${t ? (t.dir === 'flat' ? 'Ba lượt gần nhất ngang với trước đó.' : `Ba lượt gần nhất ${t.dir === 'up' ? 'tốt hơn' : 'kém hơn'} ${Math.round(Math.abs(t.change) * 100)}% so với trước đó.`) : 'Cần ít nhất 6 lượt để so sánh xu hướng.'}</p>
    <div id="chart" class="chart" tabindex="0" role="img" aria-label="Biểu đồ ${n}"></div><table><tr><th>${wk ? 'Tuần bắt đầu' : 'Lượt'}</th><th class="n">Kết quả</th>${wk ? '<th class="n">Số lượt</th>' : ''}</tr>${(wk ? W : L).slice(-12).reverse().map((x) => `<tr><td>${new Date(x.t).toLocaleString('vi-VN', wk ? { dateStyle: 'short' } : { dateStyle: 'short', timeStyle: 'short' })}</td><td class="n">${fm(x.v)}</td>${wk ? `<td class="n">${x.n}</td>` : ''}</tr>`).join('')}</table>`;
  },
  agents() {
    const L = Object.entries(P.agents), smoke = ['Clove', 'Omen', 'Brimstone', 'Astra', 'Harbor', 'Viper'];
    return `<h2>Hồ sơ theo agent</h2><p>Lưu tâm ngắm, súng, tay súng, màu địch, hệ số ADS và ống ngắm hiện tại cho từng agent. Sens và DPI dùng chung cho mọi agent, vì đổi sens liên tục làm hỏng trí nhớ cơ bắp.</p>
    <div class="row"><label class="f">Agent<input type="text" id="agent" list="ags" value="${esc(P.agent || '')}" maxlength="24"></label><datalist id="ags">${['Astra', 'Breach', 'Brimstone', 'Chamber', 'Clove', 'Cypher', 'Deadlock', 'Fade', 'Gekko', 'Harbor', 'Iso', 'Jett', 'KAY/O', 'Killjoy', 'Neon', 'Omen', 'Phoenix', 'Raze', 'Reyna', 'Sage', 'Skye', 'Sova', 'Tejo', 'Veto', 'Viper', 'Vyse', 'Waylay', 'Yoru'].map((a) => `<option value="${a}">`).join('')}</datalist><button class="pri" data-act="agSave" style="align-self:end">Lưu cấu hình hiện tại</button></div>
    ${L.length ? `<table><tr><th>Agent</th><th>Tâm</th><th>Súng</th><th>ADS / Scoped</th><th></th></tr>${L.map(([n, a]) => { let v = null; try { v = X.parse(a.cross).v; } catch {} return `<tr><td><b>${esc(n)}</b>${smoke.includes(n) ? '<br><small>Đặt khói bằng con trỏ, nên làm bài thử DPI</small>' : ''}</td><td>${v ? sw(X.hexOf(v)) + (X.COLORS[v.c]?.name || 'Riêng') : ''}</td><td>${{ vandal: 'Vandal', phantom: 'Phantom', op: 'Operator' }[a.weapon]}, ${HANDS[a.hand].toLowerCase()}</td><td>${sensS(a.ads)} / ${sensS(a.scope)}</td><td class="n"><button class="btn" data-ag="${esc(n)}">Dùng</button> <button class="btn" data-agcopy="${esc(n)}">Chép mã tâm</button> <button class="btn" data-agdel="${esc(n)}">Xoá</button></td></tr>`; }).join('')}</table>` : '<p class="dim">Chưa có hồ sơ nào. Chỉnh tâm và các mục khác theo ý bạn, rồi chọn tên agent và lưu.</p>'}`;
  },
  home() {
    const steps = [['dpi', 'Đo DPI và thử con trỏ đặt khói'], ['calib', 'Khớp sens trong app với trong game'], ['habit', 'Kiểm tra thói quen di chuột', 'sens'], ['sens', 'Tìm sens hợp nhất'], ['scope', 'Chỉnh ADS và ống ngắm'], ['enemy', 'Tìm màu địch phản xạ nhanh nhất'], ['eye', 'Tìm mắt thuận và tay cầm súng'], ['screen', 'Chọn độ đậm màu màn hình'], ['win', 'Kiểm tra Windows']], next = steps.find(([k]) => !P.set[k]), c = S.cm360(P.dpi, P.sens);
    const done = steps.filter(([k]) => P.set[k]).length;
    return `<section class="hero"><canvas id="hero"></canvas><div class="over"><h2>${next ? 'Tìm cấu hình hợp với bạn' : 'Cấu hình của bạn đã sẵn sàng'}</h2>
    <div class="big"><div><b>${sensS(P.sens)}</b><span>sens ở ${P.dpi} DPI</span></div><div><b>${Math.round(P.dpi * P.sens)}</b><span>eDPI</span></div><div><b>${f2(c, 1)}</b><span>cm quay 360°</span></div><div><b>${sys.hz || '?'}</b><span>Hz màn hình</span></div></div>
    <div class="row">${next ? `<button class="pri" data-go="${next[2] || next[0]}">${next[1]}</button>` : ''}<button class="${next ? 'btn' : 'pri'}" data-act="warm">Khởi động 5 phút</button></div></div></section>
    ${reminders().map((x) => `<p class="note">${x}</p>`).join('')}
    <h3>Tiến độ ${done}/${steps.length}</h3><ol class="todo-list">${steps.map(([k, n, g]) => `<li><button data-go="${g || k}" class="${P.set[k] ? 'done' : ''}"><i aria-hidden="true"></i><span>${n}</span><small>${P.set[k] ? 'Đã làm' : 'Chưa làm'}</small></button></li>`).join('')}</ol>
    <h3>Nhập vào Valorant</h3><table>${[['General > Sensitivity: Aim', sensS(P.sens)], ['General > ADS Sensitivity', sensS(P.ads)], ['General > Scoped Sensitivity', sensS(P.scope)], ['General > Enemy Highlight Color', ENEMY[P.enemy].game], ['General > First Person Handedness', P.hand === 'left' ? 'Left' : 'Right'], ['Crosshair > Import Profile Code', `<code>${esc(P.cross)}</code>`]].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <div class="row"><button class="btn" data-act="copyAll">Sao chép tất cả</button><button class="btn" data-act="reset">Xoá kết quả, làm lại từ đầu</button></div>`;
  },
  dpi() {
    const r = P.res.ruler, c = P.res.cursor;
    return `<h2>DPI của chuột</h2><p>Khi bạn đặt khói của Clove, Omen hay Brimstone trên bản đồ, con trỏ chạy theo DPI và tốc độ con trỏ Windows chứ không theo sens trong game. Vì vậy nên chọn DPI trước rồi mới chỉnh sens.</p>
    <div class="row">${num('dpi', 'DPI đang dùng', P.dpi, 100, 12800, 50)}${num('sens', 'Sens đang dùng', sensS(P.sens), 0.01, 10, 0.001)}</div>
    <h3>Đo DPI thật bằng thước</h3><p class="dim">Dùng khi bạn không chắc chuột đang ở mức nào. Đặt thước cạnh chuột và rê đúng 10 cm, làm ba lần.</p><div class="row"><button class="btn" data-act="ruler">Đo bằng thước</button></div>
    ${r ? `<div class="res"><div class="big"><div><b>${Math.round(r.dpi)}</b><span>DPI đo được</span></div><div><b>${Math.round(r.hz)}</b><span>tín hiệu mỗi giây cao nhất (ước tính)</span></div></div><p>${r.accel ? '<span class="warn">Không đọc được tín hiệu thô, số này có thể bị gia tốc chuột làm sai.</span> ' : ''}${r.spread > 0.08 ? 'Ba lần đo lệch nhau nhiều, nên đo lại cho chắc.' : Math.abs(r.dpi / P.dpi - 1) < 0.07 ? 'Khớp với DPI bạn nhập.' : 'Khác với DPI bạn nhập. Kiểm tra lại phần mềm của chuột.'}</p></div>` : ''}
    <h3>Thử con trỏ đặt khói</h3><p class="dim">Đặt khói khớp vào các vòng tròn ở nhiều mức DPI giả lập, xáo trộn để bạn không biết đang ở mức nào. Khoảng 1 phút.</p><div class="row"><button class="pri" data-act="cursor">Bắt đầu thử</button></div>
    ${c ? `<div class="res"><div class="big"><div><b>${c.best}</b><span>DPI hợp với bạn nhất</span></div><div><b>${sensS(c.sens)}</b><span>sens mới để giữ nguyên cảm giác ngắm</span></div></div>
      <table><tr><th>DPI</th><th class="n">Thời gian đặt</th><th class="n">Lệch tâm khói</th></tr>${c.rows.map((x) => `<tr><td>${x.v}</td><td class="n">${f2(x.s)} s</td><td class="n">${Math.round(x.e * 100)}% bán kính</td></tr>`).join('')}</table>
      <p class="dim">${c.clear ? '' : 'Các mức khá sát nhau nên cứ giữ DPI đang dùng. '}Mức cao hơn DPI thật được giả lập nên con trỏ hơi giật bước hơn thực tế.</p>
      <div class="row"><button class="pri" data-act="useDpi" ${c.best === P.dpi ? 'disabled' : ''}>${c.best === P.dpi ? 'Bạn đang dùng mức này' : `Dùng ${c.best} DPI và sens ${sensS(c.sens)}`}</button></div><p class="dim">Nhớ đổi DPI trong phần mềm của chuột trước khi làm bài đo tiếp theo.</p></div>` : ''}`;
  },
  sens() {
    const h = P.res.habit, s = P.res.sens, c = S.cm360(P.dpi, P.sens);
    return `<h2>Sens và thói quen di chuột</h2><p>Bài đo dùng cùng góc quay và FOV 103° như Valorant.</p>${P.set.calib ? '' : '<p class="warn">Bạn chưa khớp sens với game, nên kết quả có thể lệch nếu chuột chạy khác nhau giữa hai bên.</p><div class="row"><button class="btn" data-go="calib">Khớp sens trước</button></div>'}
    <div class="row">${num('dpi', 'DPI', P.dpi, 100, 12800, 50)}${num('sens', 'Sens đang dùng', sensS(P.sens), 0.01, 10, 0.001)}</div><p class="dim">Hiện tại: eDPI ${Math.round(P.dpi * P.sens)}, cần ${f2(c, 1)} cm để quay 360°.</p>
    <h3>Kiểm tra thói quen</h3><p class="dim">24 cú vẩy ở ba khoảng cách và 10 giây bám mục tiêu, với sens hiện tại. Khoảng 1 phút.</p><div class="row"><button class="${h ? 'btn' : 'pri'}" data-act="habit">Kiểm tra thói quen</button></div>
    ${h ? `<div class="res"><div class="big"><div><b>${f2(h.time)}</b><span>giây mỗi cú vẩy</span></div><div><b>${Math.round(h.first * 100)}%</b><span>trúng ngay phát đầu</span></div><div><b>${Math.round(h.on * 100)}%</b><span>thời gian bám trúng</span></div></div><ul class="find">${h.notes.map((n) => `<li><b class="${n.level}">${esc(n.t)}</b><p>${esc(n.d)}</p></li>`).join('')}</ul></div>` : ''}
    <h3>Tìm sens hợp nhất</h3><p class="dim">Thử 5 mức quanh sens hiện tại, mỗi mức hai lượt theo thứ tự xáo trộn. Khoảng 4 phút, nên làm khi tay đã nóng.</p><div class="row"><button class="${h ? 'pri' : 'btn'}" data-act="sens">Tìm sens</button></div>
    ${s ? `<div class="res"><div class="big"><div><b>${sensS(s.best)}</b><span>sens gợi ý</span></div><div><b>${sensS(s.low)} – ${sensS(s.high)}</b><span>khoảng đều dùng tốt</span></div><div><b>${f2(S.cm360(s.dpi, s.best), 1)}</b><span>cm quay 360°</span></div></div>
      <p>Độ tin cậy ${s.confidence}. ${s.edge ? `Kết quả nằm sát mức ${s.edge === 'low' ? 'thấp' : 'cao'} nhất đã thử, hãy áp dụng rồi chạy lại để dò tiếp.` : s.confidence === 'thấp' ? 'Kết quả chưa ổn định, nên chạy lại lần nữa trước khi đổi.' : 'Sau khi đổi, hãy giữ nguyên một đến hai tuần rồi mới đánh giá.'}</p><table><tr><th>Mức đã thử</th><th class="n">So với mức nhanh nhất</th></tr>${s.rows}</table><p class="dim">Con số gợi ý tính từ xu hướng của tất cả các mức, nên có thể khác mức nhanh nhất trong bảng.</p><div class="row"><button class="pri" data-act="useSens">Dùng sens ${sensS(s.best)}</button></div></div>` : ''}`;
  },
  scope() {
    const one = (k, name, z, note) => { const r = P.res[k]; return `<h3>${name}</h3><p class="dim">${note} Hệ số khớp cảm giác quanh tâm với lúc không zoom là <b>${f2(S.focalMultCal(z, P.cal), 3)}</b>.</p><div class="row">${num(k, 'Hệ số đang dùng', sensS(P[k]), 0.1, 5, 0.001)}<button class="btn" data-focal="${k}">Dùng ${f2(S.focalMultCal(z, P.cal), 3)}</button><button class="pri" data-act="t_${k}">Đo ${k === 'ads' ? 'ADS' : 'ống ngắm'}</button></div>
      ${r ? `<div class="res"><div class="big"><div><b>${sensS(r.best)}</b><span>hệ số gợi ý</span></div><div><b>${sensS(r.low)} – ${sensS(r.high)}</b><span>khoảng đều dùng tốt</span></div></div><p>Độ tin cậy ${r.confidence}. ${r.edge ? 'Kết quả sát biên khoảng đã thử nên chỉ là gần đúng.' : ''}</p><table><tr><th>Mức đã thử</th><th class="n">So với mức nhanh nhất</th></tr>${r.rows}</table><p class="dim">Con số gợi ý tính từ xu hướng của tất cả các mức, nên có thể khác mức nhanh nhất trong bảng.</p><div class="row"><button class="pri" data-use="${k}">Dùng ${sensS(r.best)}</button></div></div>` : ''}`; };
    return `<h2>ADS và ống ngắm sniper</h2><p>Hai số này nhân với sens thường (${sensS(P.sens)}) khi bạn ngắm. Hãy chốt sens thường trước. Mỗi bài khoảng một phút rưỡi.</p>${one('ads', 'ADS (Vandal, Phantom)', 1.25, 'Đo ở mức zoom 1.25x.')}${one('scope', 'Ống ngắm sniper', 2.5, 'Đo ở mức zoom đầu của Operator, 2.5x.')}`;
  },
  enemy() {
    const r = P.res.enemy;
    return `<h2>Màu viền của địch</h2><p>Địch sẽ hiện ra bất ngờ trên ba kiểu map, với bốn màu mà Valorant cho chọn. Thấy là bấm ngay, không cần ngắm. Khoảng 2 phút.</p><div class="row"><button class="pri" data-act="enemy">Bắt đầu đo phản xạ</button></div>
    ${r ? `<div class="res"><table>${reactHead('Màu')}${reactRows(r, (k) => sw(ENEMY[k].hex) + ENEMY[k].name)}</table><p>${r.clear ? `<b>${ENEMY[r.rank[0].key].name}</b> nhanh hơn rõ với mắt bạn.` : `Chưa màu nào hơn rõ rệt. ${ENEMY[r.rank[0].key].name} dẫn đầu nhưng chênh lệch có thể là ngẫu nhiên, nên chọn màu bạn thấy dễ chịu hoặc đo lại.`} ${r.early > 4 ? `Bạn bấm sớm ${r.early} lần, kết quả có thể kém tin cậy.` : ''}</p></div>` : ''}
    <h3>Chọn màu</h3><div class="cols">${Object.entries(ENEMY).map(([k, e]) => `<button data-enemy="${k}" aria-pressed="${k === P.enemy}">${sw(e.hex)}${e.name}</button>`).join('')}</div><p class="dim" style="margin-top:.8rem">Màu mô phỏng gần đúng, Riot không công bố mã màu chính xác.</p><canvas class="view" id="ev" width="1200" height="420"></canvas>
    <h3>Màu tâm hợp với màu địch này</h3><p class="dim">Tính theo độ khác biệt mà mắt cảm nhận được, so với viền địch và với các nền map.</p>${crossTable()}`;
  },
  eye() {
    const e = P.res.eye || [], done = e.length >= 3, h = P.res.hand, RND = ['Duỗi thẳng hai tay, chụm hai bàn tay thành một lỗ nhỏ và nhìn chấm trắng qua lỗ đó bằng cả hai mắt.', 'Mở cả hai mắt, duỗi thẳng một tay và đưa đầu ngón trỏ che chấm trắng.', 'Cuộn một tờ giấy thành ống, duỗi thẳng tay và nhìn chấm trắng qua ống bằng cả hai mắt.'];
    return `<h2>Mắt thuận và tay cầm súng</h2>${done ? `<div class="big"><div><b>${P.eye === 'mixed' ? 'Không rõ' : P.eye === 'right' ? 'Mắt phải' : 'Mắt trái'}</b><span>mắt thuận</span></div></div><div class="row"><button class="btn" data-act="eyeReset">Làm lại phần mắt</button></div>`
      : `<p><b>Lần ${e.length + 1}/3.</b> ${RND[e.length]} Giữ nguyên tay, nhắm từng mắt một. Mắt nào còn mở mà chấm vẫn ở đúng chỗ?</p><div class="eye"><i></i></div><div class="row"><button class="btn" data-eye="left">Mắt trái</button><button class="btn" data-eye="right">Mắt phải</button><button class="btn" data-eye="mixed">Cả hai như nhau</button></div>`}
    <h3>Súng bên nào giúp bạn thấy địch nhanh hơn</h3><p>Mắt thuận chỉ là gợi ý. Chưa có bằng chứng chắc chắn rằng nó quyết định tay cầm súng, nên bài này đo thẳng phản xạ của bạn khi súng nằm ở từng bên. Khoảng 1 phút rưỡi.</p><div class="row"><button class="pri" data-act="hand">Đo hai bên</button></div>
    ${h ? `<div class="res"><table>${reactHead('Vị trí súng')}${reactRows(h, (k) => HANDS[k])}</table></div>` : ''}${done || h ? `<h3>Gợi ý: ${HANDS[handTip().side].toLowerCase()}</h3><p>${handTip().why}</p>` : ''}
    <div class="cols">${Object.entries(HANDS).map(([k, n]) => `<button data-hand="${k}" aria-pressed="${k === P.hand}">Dùng ${n.toLowerCase()}</button>`).join('')}</div>`;
  },
  cross() {
    const v = crossV(), rg = (k, l, a, b, s = 1) => `<label for="x${k}">${l}</label><input id="x${k}" type="range" data-x="${k}" min="${a}" max="${b}" step="${s}" value="${v[k]}"><output>${v[k]}</output>`, ck = (k, l) => `<label for="x${k}">${l}</label><input id="x${k}" type="checkbox" data-x="${k}" ${v[k] ? 'checked' : ''}><span></span>`;
    return `<h2>Tâm ngắm</h2><div class="two"><figure><canvas class="view" id="cv" width="900" height="520"></canvas><figcaption>Đúng cỡ điểm ảnh thật trên cảnh ${THEMES[P.theme].name.toLowerCase()}</figcaption></figure><figure><canvas class="view" id="cz" width="900" height="520"></canvas><figcaption>Phóng to 8 lần</figcaption></figure></div>
    <div class="row"><div class="cols">${Object.entries(THEMES).map(([k, t]) => `<button data-theme="${k}" aria-pressed="${k === P.theme}">${t.name}</button>`).join('')}</div></div>
    <h3>Màu</h3><div class="cols">${X.COLORS.map((c) => `<button data-xc="${c.i}" aria-pressed="${v.c === c.i}">${sw(c.hex)}${c.name}</button>`).join('')}<label class="row" style="margin:0"><input type="color" id="xu" value="${X.hexOf(v)}"> Màu riêng</label></div>
    <div class="two"><section><h3>Vạch trong</h3><div class="ctl">${ck('0b', 'Hiện')}${rg('0t', 'Độ dày', 0, 10)}${rg('0l', 'Độ dài', 0, 20)}${rg('0o', 'Khoảng hở', 0, 20)}${rg('0a', 'Độ đậm', 0, 1, 0.05)}${ck('0f', 'Nở khi bắn')}${ck('0m', 'Nở khi di chuyển')}</div></section><section><h3>Vạch ngoài</h3><div class="ctl">${ck('1b', 'Hiện')}${rg('1t', 'Độ dày', 0, 10)}${rg('1l', 'Độ dài', 0, 10)}${rg('1o', 'Khoảng hở', 0, 40)}${rg('1a', 'Độ đậm', 0, 1, 0.05)}${ck('1f', 'Nở khi bắn')}${ck('1m', 'Nở khi di chuyển')}</div></section>
    <section><h3>Chấm giữa</h3><div class="ctl">${ck('d', 'Hiện')}${rg('z', 'Cỡ', 1, 6)}${rg('a', 'Độ đậm', 0, 1, 0.05)}</div></section><section><h3>Viền đen</h3><div class="ctl">${ck('h', 'Hiện')}${rg('t', 'Độ dày', 1, 6)}${rg('o', 'Độ đậm', 0, 1, 0.05)}</div></section></div>
    <h3>Mã tâm</h3><p class="dim">Trong game: Settings > Crosshair > Import Profile Code. Dán mã của bạn vào đây để sửa tiếp.</p><div class="row" style="flex-wrap:nowrap"><input type="text" id="code" aria-label="Mã tâm ngắm" value="${esc(P.cross)}" spellcheck="false"><button class="btn" data-act="codeIn">Nhập mã</button><button class="pri" data-act="codeOut">Sao chép</button></div>
    <h3>Màu gợi ý khi địch viền ${ENEMY[P.enemy].name.toLowerCase()}</h3>${crossTable()}`;
  },
  screen() {
    const r = P.res.screen, nv = Math.round(S.clamp(50 + (P.sat - 1) * 50, 0, 100)), sl = (k, l, a, b) => `<label for="s${k}">${l}</label><input id="s${k}" type="range" data-s="${k}" min="${a}" max="${b}" step="0.05" value="${P[k]}"><output>${Math.round(P[k] * 100)}%</output>`;
    return `<h2>Màu màn hình</h2><p>Màu đậm làm viền địch nổi hơn nhưng dễ mỏi mắt và mất chi tiết ở vùng tối. Hãy để bài đo cho biết mắt bạn có thật sự nhanh hơn không.</p><div class="row"><button class="pri" data-act="screen">Đo nhạt hay đậm</button><span class="dim">Khoảng 2 phút</span></div>
    ${r ? `<div class="res"><table>${reactHead('Độ đậm')}${reactRows(r, (k) => `${satName(+k)} (${Math.round(k * 100)}%)`)}</table><p>${r.clear ? `Nên dùng mức <b>${satName(+r.rank[0].key).toLowerCase()}</b>.` : 'Các mức gần như nhau. Nên giữ mức chuẩn hoặc đậm vừa cho đỡ mỏi mắt.'}</p></div>` : ''}
    <h3>Thử bằng mắt</h3><div class="two"><figure><canvas class="view" id="s0" width="900" height="480"></canvas><figcaption>Màu gốc</figcaption></figure><figure><canvas class="view" id="s1" width="900" height="480"></canvas><figcaption>Sau khi chỉnh</figcaption></figure></div>
    <div class="ctl" style="margin-top:1rem">${sl('sat', 'Độ đậm màu', 0.5, 2)}${sl('bri', 'Độ sáng', 0.7, 1.4)}${sl('con', 'Tương phản', 0.7, 1.4)}</div>
    <h3>Áp dụng lên màn hình</h3><p class="dim">Ứng dụng chỉ mô phỏng, không tự đổi màu màn hình của bạn. Các số dưới đây là quy đổi gần đúng.</p><table><tr><td>NVIDIA Control Panel > Adjust desktop color settings</td><td>Digital vibrance ${nv}%</td></tr><tr><td>AMD Software > Gaming > Display</td><td>Saturation ${Math.round(P.sat * 100)}</td></tr><tr><td>Nút trên màn hình</td><td>Độ sáng và tương phản tăng giảm theo tỉ lệ ở trên, tắt lọc ánh sáng xanh khi đo</td></tr></table><div class="row"><button class="btn" data-open="display">Mở cài đặt màn hình</button></div>`;
  },
  range() {
    const M = [['heads', 'Flick đầu', 'Bot đứng yên ở nhiều góc. Chỉ tính hạ khi trúng đầu (Operator trúng đâu cũng hạ).'], ['micro', 'Tinh chỉnh nhỏ', 'Mục tiêu nhỏ xuất hiện sát tâm, tập nhịp chỉnh cuối cùng.'], ['track', 'Bám mục tiêu', 'Bot chạy qua lại đổi hướng. Giữ tâm trên người, không cần bấm.'], ['peek', 'Phản xạ peek', 'Bot lao ra bất ngờ và chỉ ở lại 1,5 giây.'], ['spray', 'Ghìm tâm', 'Giữ chuột trái và kéo xuống để giữ đạn trên người bot. Độ giật Vandal hoặc Phantom chỉ gần đúng.'], ['corner', 'Đặt tâm trước góc', '14 lần tự động ló ra khỏi góc tường. Giữ tâm sẵn ở nơi đầu địch sẽ xuất hiện, rồi bắn đầu.']], one = (k, x) => (k === 'track' ? `${Math.round(x.on * 100)}% trúng` : k === 'spray' ? `${Math.round(x.acc * 100)}% trúng` : k === 'corner' ? `lệch ${f2(x.av, 1)}°` : `${x.kills} hạ`), better = (k, x, y) => (k === 'corner' ? x.av < y.av : k === 'track' || k === 'spray' ? DRILLS[k](x) > DRILLS[k](y) : x.kills > y.kills), sub = (k, l) => (k === 'track' ? '' : k === 'spray' ? `<br><small>đạn cách giữa ngực ${f2(l.avg, 1)}°</small>` : k === 'corner' ? `<br><small>tâm ${Math.abs(l.v) < 0.4 ? 'đúng tầm đầu' : l.v < 0 ? `thấp hơn đầu ${f2(-l.v, 1)}°` : `cao hơn đầu ${f2(l.v, 1)}°`}, lệch ngang ${f2(l.h, 1)}°</small>` : `<br><small>${Math.round(l.acc * 100)}% chính xác, ${f2(l.avg)} s</small>`);
    return `<h2>Tập bắn</h2><p>Mỗi lượt 45 giây, dùng đúng sens, tâm ngắm, màu địch và tay súng của bạn. Chuột phải để bật tắt ngắm.</p><div class="row"><label class="f">Súng<select data-sel="weapon"><option value="vandal" ${P.weapon === 'vandal' ? 'selected' : ''}>Vandal</option><option value="phantom" ${P.weapon === 'phantom' ? 'selected' : ''}>Phantom</option><option value="op" ${P.weapon === 'op' ? 'selected' : ''}>Operator</option></select></label><label class="f">Cảnh<select data-sel="theme">${Object.entries(THEMES).map(([k, t]) => `<option value="${k}" ${k === P.theme ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label></div>
    <div class="cards">${M.map(([k, n, d]) => { const h = P.hist[k] || [], sc = (x) => one(k, x), b = h.length ? h.reduce((a, x) => (better(k, x, a) ? x : a)) : null, l = h.at(-1); return `<article class="card">${aimArt(k, enemyHex(), n)}<h4>${n}</h4><p>${d}</p><dl><div><dt>Gần nhất</dt><dd>${l ? sc(l) + sub(k, l) : 'Chưa tập'}</dd></div>${b ? `<div><dt>Tốt nhất</dt><dd>${sc(b)}</dd></div>` : ''}</dl><button class="btn" data-play="${k}">Tập</button></article>`; }).join('')}</div>
    <h3>Khởi động trước trận</h3><p>Chạy liền 5 bài: tinh chỉnh nhỏ, flick đầu, đặt tâm trước góc, ghìm tâm, phản xạ peek. Khoảng 5 phút. Nhấn Esc để dừng cả chuỗi.</p><div class="row"><button class="pri" data-act="warm">Bắt đầu khởi động</button></div>`;
  },
  music() {
    return `<h2>Nhạc khi khởi động</h2><p>Dán liên kết bài hát hoặc playlist. YouTube phát trong một cửa sổ riêng của app. Spotify mở bằng app Spotify trên máy bạn.</p>
    <div class="row" style="flex-wrap:nowrap"><input type="text" id="mlink" aria-label="Liên kết nhạc" value="${esc(P.music)}" placeholder="https://www.youtube.com/playlist?list=…" spellcheck="false"><button class="pri" data-act="mOpen">Mở nhạc</button></div>
    <div class="row"><button class="btn" data-mk="prev">Bài trước</button><button class="btn" data-mk="toggle">Phát / dừng</button><button class="btn" data-mk="next">Bài sau</button></div>
    <div class="ctl"><label for="vol">Âm lượng YouTube</label><input id="vol" type="range" min="0" max="1" step="0.05" value="${P.vol}"><output>${Math.round(P.vol * 100)}%</output><label for="mauto">Tự điều khiển</label><input id="mauto" type="checkbox" ${P.musicAuto ? 'checked' : ''}><span></span></div><p class="dim">Khi bật, nhạc YouTube tự phát lúc bạn tập và tự dừng trong các bài đo, để nhạc không làm sai kết quả phản xạ và âm thanh. Với Spotify, bạn tự bấm phát hoặc dừng.</p><h3>Phím tắt trong lúc tập</h3><table><tr><td>M</td><td>Phát hoặc dừng nhạc</td></tr><tr><td>N</td><td>Bài sau</td></tr></table>`;
  },
  move() {
    const row = (k) => { const p = PEEKS[k], h = P.hist['m_' + k] || [], l = h.at(-1), best = h.length ? Math.max(...h.map((x) => x.rate)) : null, val = (v) => (v === null ? '' : p.unit === 'ms' ? `${Math.round(v)} ms` : p.unit === 'm' ? `${f2(v, 1)} m` : `${f2(v, 1)}°`); return `<article class="card">${peekArt(k, enemyHex(), 'Sơ đồ ' + p.name)}<h4>${p.name}</h4><p>${p.how}</p><dl><div><dt>Gần nhất</dt><dd>${l ? `${l.ok}/${l.n} lần${l.v === null ? '' : `<br><small>${val(l.v)} ${p.metric}</small>`}` : 'Chưa tập'}</dd></div>${best !== null ? `<div><dt>Tốt nhất</dt><dd>${pct(best)}</dd></div>` : ''}</dl>${l?.top ? `<p class="why">Lỗi hay gặp: ${esc(l.top.toLowerCase())} (${l.topN} lần)</p>` : ''}<details><summary>Mẹo</summary><p>${p.tip}</p></details><button class="btn" data-move="${k}">Tập</button></article>`; };
    return `<h2>Di chuyển và peek</h2><p>Bạn tự điều khiển, địch đứng sau góc tường và sẽ bắn trả. Sau mỗi lần, app nói ngay bạn sai ở đâu. Thanh dưới màn hình chuyển xanh khi tốc độ đủ thấp để bắn chuẩn.</p>
    <div class="keys"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> di chuyển</span><span><kbd>Shift</kbd> đi bộ</span><span><kbd>Ctrl</kbd> hoặc <kbd>C</kbd> ngồi</span><span><kbd>Space</kbd> nhảy</span></div>
    <h3>Cơ bản</h3><div class="cards">${['counter', 'preaim', 'route'].map(row).join('')}</div><h3>Lấy thông tin</h3><div class="cards">${['jiggle', 'jump'].map(row).join('')}</div><h3>Vào giao tranh</h3><div class="cards">${['ferrari', 'poppin', 'crouch'].map(row).join('')}</div>
    <p class="dim" style="margin-top:1.4rem">Trong sơ đồ, chấm trắng là bạn, chấm viền màu là địch. Tốc độ chạy và nhịp dừng chỉ gần với Valorant vì Riot không công bố đủ thông số. Dùng để tập thói quen, rồi vào The Range hoặc Deathmatch để quen nhịp thật.</p>`;
  },
  win() {
    const I = [['accel', 'Tắt gia tốc chuột', 'Con trỏ đặt khói sẽ đi đều tay hơn.'], ['pointer', 'Tốc độ con trỏ về mức 6/11', 'Mức duy nhất giữ tỉ lệ 1:1 với DPI, ảnh hưởng con trỏ trên bản đồ.'], ['power', 'Chế độ nguồn hiệu năng cao', 'CPU không hạ xung giữa trận. Laptop sẽ tốn pin hơn.'], ['gamemode', 'Bật Game Mode', 'Ưu tiên game hơn cập nhật và tác vụ nền.'], ['dvr', 'Tắt ghi hình nền Xbox', 'Giảm tải khi chơi. Bạn sẽ không ghi clip bằng Game Bar được nữa.'], ['gpu', 'Cho VALORANT dùng GPU mạnh', 'Quan trọng với laptop có hai GPU.'], ['transparency', 'Tắt hiệu ứng trong suốt', 'Giảm chút tải cho GPU yếu.'], ['sticky', 'Tắt phím tắt Sticky Keys', 'Không bị bật hộp thoại khi nhấn Shift nhiều lần. Có hiệu lực sau khi đăng nhập lại.']];
    const st = { ok: '<span class="ok">Tốt</span>', todo: '<span class="todo">Nên chỉnh</span>', missing: 'Chưa thấy game', error: '<span class="warn">Không đọc được</span>' };
    return `<h2>Tối ưu Windows</h2><p>Ứng dụng lưu giá trị cũ trước khi đổi, nên mục nào cũng hoàn tác được. Không mục nào đụng vào file game hay Vanguard.</p>
    ${sys.hz && sys.hz < 100 ? `<p class="warn">Màn hình đang chạy ${sys.hz} Hz. Nếu màn hình của bạn hỗ trợ cao hơn, đây là thứ đáng sửa đầu tiên.</p><div class="row"><button class="btn" data-open="refresh">Mở cài đặt tần số quét</button></div>` : ''}
    ${opt ? `<table>${I.map(([k, n, d]) => { const o = opt[k]; return `<tr><td><b>${n}</b><br><small>${o.msg ? esc(o.msg) : d}</small></td><td>${st[o.state]}</td><td class="n">${o.state === 'missing' ? '<button class="btn" data-act="exe">Chọn file game</button>' : o.saved ? `<button class="btn" data-restore="${k}">Hoàn tác</button>` : o.state === 'todo' ? `<button class="btn" data-apply="${k}">Áp dụng</button>` : ''}</td></tr>`; }).join('')}</table><div class="row"><button class="pri" data-act="applyAll" ${Object.values(opt).some((o) => o.state === 'todo') ? '' : 'disabled'}>Áp dụng mọi mục nên chỉnh</button><button class="btn" data-act="restoreAll" ${Object.values(opt).some((o) => o.saved) ? '' : 'disabled'}>Hoàn tác tất cả</button></div>` : `<p class="dim">${sys.platform && sys.platform !== 'win32' ? 'Mục này chỉ chạy trên Windows.' : 'Đang kiểm tra máy…'}</p>`}
    <h3>Tự chỉnh trong Valorant</h3><table>${[['Display Mode', 'Fullscreen'], ['NVIDIA Reflex Low Latency', 'On + Boost, nếu có'], ['Multithreaded Rendering', 'On'], ['Raw Input Buffer', 'On, nhất là với chuột trên 1000 Hz'], ['VSync', 'Off'], ['Material, Detail, UI Quality', 'Low'], ['Bloom, Distortion, Cast Shadows', 'Off'], ['Limit FPS in Menus', 'On, cho máy mát']].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <h3>Nên xem thêm</h3><div class="row"><button class="btn" data-open="startup">Ứng dụng khởi động cùng Windows</button><button class="btn" data-open="graphics">Tăng tốc GPU bằng phần cứng</button><button class="btn" data-open="mouse">Cài đặt chuột</button></div><p class="dim">Đừng làm theo các hướng dẫn tắt Secure Boot, TPM hay dịch vụ bảo mật để tăng FPS. Vanguard cần Secure Boot và TPM trên Windows 11, tắt đi có thể không vào được game.</p>`;
  },
};
const crossRank = () => S.rankCrosshair(X.COLORS, enemyHex(), themeSwatches);
const crossTable = () => { const lv = (x) => (x > 0.4 ? 'rất rõ' : x > 0.25 ? 'rõ' : x > 0.14 ? 'vừa' : 'dễ lẫn'); return `<table><tr><th>Màu tâm</th><th>So với viền địch</th><th>So với nền dễ lẫn nhất</th><th></th></tr>${crossRank().slice(0, 4).map((c) => `<tr><td>${sw(c.hex)}${c.name}</td><td>${lv(c.enemy)}</td><td>${lv(c.bg)}</td><td class="n"><button class="btn" data-xc="${c.i}" ${crossV().c === c.i ? 'disabled' : ''}>${crossV().c === c.i ? 'Đang dùng' : 'Dùng'}</button></td></tr>`).join('')}</table>`; };
function handTip() {
  const h = P.res.hand;
  if (h?.clear) return { side: h.rank[0].key, why: `Bạn phản xạ nhanh hơn ${Math.round(h.rank[1].ms - h.rank[0].ms)} ms khi súng ở bên này, và mức chênh đủ rõ để tin.` };
  if (P.eye && P.eye !== 'mixed') { const s = P.eye === 'right' ? 'left' : 'right'; return { side: s, why: `${h ? 'Hai bên không chênh rõ, nên dùng mắt thuận để phân định. ' : ''}Mẹo quen thuộc là để súng ở phía đối diện mắt thuận, cho phía mắt thuận thoáng hơn. Cơ sở của mẹo này yếu, nếu thấy vướng thì cứ giữ bên bạn đã quen.` }; }
  return { side: P.hand, why: 'Không có bên nào hơn rõ, nên giữ bên bạn đang quen.' };
}
const gctx = (id) => $(id).getContext('2d');
function crossPreview() {
  const v = crossV(), c = $('#cv'), z = $('#cz'); if (!c) return; c.width = c.clientWidth; c.height = Math.round(c.width * 0.58); z.width = c.width; z.height = c.height;
  snapshot(c, { theme: P.theme, enemy: enemyHex(), bots: [[-2.6, 11], [22, 15]] }); const g = gctx('#cz'); g.imageSmoothingEnabled = false; g.drawImage(c, c.width / 2 - c.width / 16, c.height / 2 - c.height / 16, c.width / 8, c.height / 8, 0, 0, c.width, c.height);
  X.draw(gctx('#cv'), v, c.width / 2, c.height / 2); X.draw(g, v, c.width / 2, c.height / 2, 8);
}
const AFTER = {
  enemy() { const c = $('#ev'), g = c.getContext('2d'), t = document.createElement('canvas'); t.width = 400; t.height = 420; Object.keys(THEMES).forEach((k, i) => { snapshot(t, { theme: k, enemy: enemyHex(), bots: [[-14, 9], [13, 14]] }); g.drawImage(t, i * 400, 0); X.draw(g, crossV(), i * 400 + 200, 210, 2); }); },
  cross: crossPreview,
  screen() { const c = $('#s0'); snapshot(c, { theme: P.theme, enemy: enemyHex() }); gctx('#s1').drawImage(c, 0, 0); filt(); },
  win() { if (!opt) loadOpt(); },
  progress: chart,
  home() { const c = $('#hero'); c.width = c.clientWidth; c.height = c.clientHeight; snapshot(c, { theme: P.theme, enemy: enemyHex(), yaw: -14, bots: [[2.2, 7], [17, 12]], gun: P.hand }); X.draw(c.getContext('2d'), crossV(), c.width / 2, c.height / 2, 2); },
};
function chart() {
  const box = $('#chart'); if (!box) return; const [, , fm] = METRICS[prog], W = S.weekly(P.log[prog]), wk = W.length > 1, D = (wk ? W : P.log[prog]).slice(-26), w = Math.max(400, box.clientWidth), h = 280, L = 74, R = 74, T0 = 18, B = 34;
  let lo = Math.min(...D.map((d) => d.v)), hi = Math.max(...D.map((d) => d.v)); const pad = (hi - lo) * 0.2 || Math.abs(hi) * 0.1 || 1; lo = Math.max(0, lo - pad); hi += pad;
  const x = (i) => (D.length === 1 ? (L + w - R) / 2 : L + i * (w - L - R) / (D.length - 1)), y = (v) => T0 + (hi - v) / (hi - lo) * (h - T0 - B), dt = (t) => new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
  const step = Math.max(1, Math.ceil(D.length / 7)), ticks = [0, 1, 2, 3].map((i) => lo + (hi - lo) * i / 3), last = D.at(-1);
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${ticks.map((v) => `<line x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}" class="gr"/><text x="${L - 10}" y="${y(v) + 4}" text-anchor="end">${fm(v)}</text>`).join('')}${D.map((d, i) => ((D.length - 1 - i) % step ? '' : `<text x="${x(i)}" y="${h - 8}" text-anchor="middle">${dt(d.t)}</text>`)).join('')}<polyline points="${D.map((d, i) => `${x(i)},${y(d.v)}`).join(' ')}"/>${D.map((d, i) => `<circle cx="${x(i)}" cy="${y(d.v)}" r="4.5"/>`).join('')}<text class="end" x="${x(D.length - 1) + 12}" y="${y(last.v) + 5}">${fm(last.v)}</text><line id="chx" class="hx" y1="${T0}" y2="${h - B}" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const tip = box.querySelector('.tip'), hx = $('#chx'); let cur = D.length - 1;
  const show = (i) => { cur = i; hx.setAttribute('x1', x(i)); hx.setAttribute('x2', x(i)); hx.setAttribute('visibility', 'visible'); tip.hidden = false; tip.innerHTML = `<b>${fm(D[i].v)}</b><br>${wk ? 'Tuần ' : ''}${dt(D[i].t)}${wk ? `, ${D[i].n} lượt` : ''}`; tip.style.left = Math.min(w - 130, Math.max(0, x(i) - 60)) + 'px'; tip.style.top = Math.max(0, y(D[i].v) - 74) + 'px'; }, hide = () => { hx.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  box.onpointermove = (e) => { const px = e.clientX - box.getBoundingClientRect().left; show(D.reduce((b, _, i) => (Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b), 0)); }; box.onpointerleave = box.onblur = hide; box.onfocus = () => show(cur);
  box.onkeydown = (e) => { if (e.key === 'ArrowLeft') show(Math.max(0, cur - 1)); if (e.key === 'ArrowRight') show(Math.min(D.length - 1, cur + 1)); };
}
const filt = () => { $('#s1').style.filter = `saturate(${P.sat}) brightness(${P.bri}) contrast(${P.con})`; };
async function loadOpt() { const r = await window.api.optStatus(); if (r.ok) { opt = r.ok; nav(); if (page === 'win') redraw(); } }
const setCross = (fn) => { const o = X.parse(P.cross); fn(o.v); P.cross = X.serialize(o); save(); };
const levelsDone = (k, L, fmt) => { const b = S.pickBest(L); P.res[k] = { best: +b.best.toFixed(3), low: +b.low.toFixed(3), high: +b.high.toFixed(3), confidence: b.confidence, edge: b.edge, dpi: P.dpi, rows: levelRows(L, b.costs, fmt) }; P.set[k] = 1; };

const ACT = {
  copyAll() { window.api.copy([`DPI ${P.dpi}`, `Sens ${sensS(P.sens)} (eDPI ${Math.round(P.dpi * P.sens)})`, `ADS ${sensS(P.ads)}, Scoped ${sensS(P.scope)}`, `Enemy Highlight: ${ENEMY[P.enemy].game}`, `Handedness: ${P.hand === 'left' ? 'Left' : 'Right'}`, `Crosshair: ${P.cross}`].join('\n')); toast('Đã sao chép cấu hình.'); },
  reset() { if (confirm('Xoá mọi kết quả đo và cấu hình trong ứng dụng? Các chỉnh sửa Windows không bị ảnh hưởng.')) { P = structuredClone(BASE); save(); go('home'); } },
  ruler: () => test(A('Đo DPI bằng thước', 'Đặt thước dọc theo hướng ngang của bàn di. Giữ nút trái, rê chuột thật thẳng đúng 10 cm rồi thả. Làm ba lần.', { need3d: false }), (a) => T.rulerTest(a, 10), (r) => { P.res.ruler = r; }),
  cursor() { const c = [...new Set([400, 800, 1600, ...(P.dpi <= 3200 ? [P.dpi] : [])])].sort((a, b) => a - b); return test(A('Thử con trỏ đặt khói', 'Đưa vòng khói khớp vào vòng tròn trắng rồi bấm. Cố gắng vừa nhanh vừa chính xác như lúc đang trong trận.', { need3d: false }), (a) => T.cursorTest(a, P.dpi, c), (L) => { const b = S.pickBest(L), i = b.costs.indexOf(Math.min(...b.costs)), so = [...b.costs].sort((x, y) => x - y), clear = so[1] - so[0] > 0.06, best = clear || !c.includes(P.dpi) ? L[i].value : P.dpi; P.res.cursor = { best, sens: +(P.dpi * P.sens / best).toFixed(3), clear, rows: L.map((l) => ({ v: l.value, s: S.median(l.sec), e: S.median(l.err) })) }; P.set.dpi = 1; }); },
  useDpi() { const c = P.res.cursor; P.sens = c.sens; P.dpi = c.best; delete P.res.sens; delete P.res.habit; save(); redraw(); toast('Đã đổi. Nhớ chỉnh DPI trong phần mềm của chuột.'); },
  habit: () => test(A('Kiểm tra thói quen', 'Bấm vào quả cầu trắng, sau đó vẩy tới quả cầu cam và bấm nhanh nhất có thể. Cuối bài, giữ tâm trên quả cầu đang chạy.'), T.habitTest, ({ flicks, track }) => { P.res.habit = { time: S.median(flicks.map((f) => f.time)), first: flicks.filter((f) => !f.misses && f.a).length / flicks.length, on: track.on, notes: S.habits(flicks, track) }; P.set.habit = 1; log('flick', P.res.habit.time); }),
  sens: () => test(A('Tìm sens hợp nhất', 'Sens sẽ đổi giữa các mức và ứng dụng không cho bạn biết đang ở mức nào. Bấm quả cầu trắng, vẩy tới quả cầu cam và bấm. Giữa các lượt có đoạn bám theo quả cầu.'), (a) => T.levelTest(a, { values: [0.7, 0.84, 1, 1.19, 1.42].map((m) => +(P.sens * m).toFixed(4)), set: (x, v) => { x.sens = v; }, range: [7, 32], r: 1.1, trackSecs: 4 }), (L) => { levelsDone('sens', L, sensS); stamp('sens'); }),
  useSens() { P.sens = P.res.sens.best; save(); redraw(); toast(`Đã dùng sens ${sensS(P.sens)}.`); },
  calib: () => calRun(false), calibCheck: () => calRun(true),
  calibClear() { delete P.cal[cz]; delete P.res['cal_' + cz]; if (cz === 'hip') delete P.set.calib; save(); redraw(); toast('Đã bỏ hệ số bù.'); },
  async warm() { for (const k of WARM) if (!(await playDrill(k))) return; toast('Khởi động xong. Chúc bạn chơi tốt.'); },
mOpen: () => openMusic($('#mlink').value.trim()),
  earL() { oneSide(-1); }, earR() { oneSide(1); },
  async audio() { P.phones = $('#phones').value.trim(); save(); const mk = (m) => [0, 1, 2, 3, 4, 5, 6, 7, 1, 3, 5, 7].map((dir) => ({ mode: m, dir })); const resume = P.musicAuto && (await window.api.musicPause()).ok; au = { i: 0, plan: S.shuffle([...mk('hrtf'), ...mk('stereo')]), busy: false, resume }; auPlay(); },
  auReplay: () => auPlay(), auStop() { auEnd(); redraw(); toast('Đã dừng, kết quả chưa được lưu.'); },
  agSave() { const n = $('#agent').value.trim(); if (!n) return toast('Hãy nhập tên agent.'); const old = Object.hasOwn(P.agents, n); P.agents = { ...P.agents, [n]: { cross: P.cross, weapon: P.weapon, hand: P.hand, enemy: P.enemy, ads: P.ads, scope: P.scope } }; P.agent = n; save(); redraw(); toast(`${old ? 'Đã cập nhật' : 'Đã lưu'} hồ sơ ${n}.`); },
  t_ads: () => scopeRun('ads', 1.25, [0.7, 0.87, 1.03, 1.25], 'ADS'), t_scope: () => scopeRun('scope', 2.5, [0.6, 0.75, 0.95, 1.2], 'ống ngắm'),
  enemy: () => test(A('Đo phản xạ theo màu địch', 'Nhìn vào giữa màn hình. Khi địch xuất hiện ở bất kỳ đâu, bấm chuột trái ngay. Không cần ngắm.'), (a) => T.reactionTest(a, { conds: Object.keys(ENEMY), per: 12, setup: (x, c) => x.world.setEnemy(ENEMY[c].hex) }), (r) => { P.res.enemy = { ...S.rankReaction(r.groups), early: r.early }; if (P.res.enemy.rank.length) P.enemy = P.res.enemy.rank[0].key; P.set.enemy = 1; log('react', P.res.enemy.rank[0]?.ms); }),
  hand: () => test(A('Súng trái hay phải', 'Súng sẽ đổi bên ngẫu nhiên. Khi địch xuất hiện, bấm chuột trái ngay. Không cần ngắm.'), (a) => T.reactionTest(a, { conds: ['right', 'left'], per: 18, setup: (x, c) => x.world.setGun(c) }), (r) => { P.res.hand = S.rankReaction(r.groups); }),
  screen: () => test(A('Màu nhạt hay đậm', 'Độ đậm màu sẽ đổi giữa các lượt. Khi địch xuất hiện, bấm chuột trái ngay.'), (a) => T.reactionTest(a, { conds: ['0.75', '1', '1.35', '1.7'], per: 12, setup: (x, c) => { x.gl.style.filter = `saturate(${c})`; } }), (r) => { P.res.screen = S.rankReaction(r.groups); if (P.res.screen.clear) P.sat = +P.res.screen.rank[0].key; P.set.screen = 1; }),
  eyeReset() { P.res.eye = []; P.eye = null; save(); redraw(); },
  codeIn() { try { const o = X.parse($('#code').value); P.cross = X.serialize(o); save(); redraw(); toast('Đã nhập mã tâm.'); } catch (e) { toast(e.message); } },
  codeOut() { window.api.copy(P.cross); toast('Đã sao chép mã tâm.'); },
  async exe() { const r = await window.api.optExe(); if (r.error) toast(r.error); else if (r.ok) await loadOpt(); },
  async applyAll() { const errs = []; for (const [k, o] of Object.entries(opt)) if (o.state === 'todo') { const r = await window.api.optApply(k); if (r.error) errs.push(r.error); } await loadOpt(); P.set.win = 1; save(); toast(errs.length ? errs.join(' ') : 'Đã áp dụng xong.'); },
  async restoreAll() { const errs = []; for (const [k, o] of Object.entries(opt)) if (o.saved) { const r = await window.api.optRestore(k); if (r.error) errs.push(r.error); } await loadOpt(); toast(errs.length ? errs.join(' ') : 'Đã trả về giá trị cũ.'); },
};
let musicOn = false;
async function openMusic(v) { const r = await window.api.musicOpen(v); if (r.error) return toast(r.error); musicOn = true; P.music = v; save(); window.api.musicVolume(P.vol); toast(r.ok === 'spotify' ? 'Đã mở Spotify. Các nút nhạc trong app điều khiển được Spotify.' : 'Đã mở YouTube. Bạn có thể thu nhỏ cửa sổ nhạc.'); }
const scopeRun = (k, z, values, name) => test(A(`Đo ${name}`, 'Bấm quả cầu trắng, rê tới quả cầu cam và bấm. Tốc độ sẽ đổi giữa các mức.'), async (a) => { a.scope = k === 'scope'; try { return await T.levelTest(a, { values, set: (x, v) => x.setZoom(z, v), per: 6, warm: 1, range: k === 'ads' ? [4, 20] : [3, 9.5], r: k === 'ads' ? 0.9 : 0.5 }); } finally { a.scope = false; } }, (L) => { levelsDone(k, L, sensS); P.set.scope = 1; });

const calRun = (check) => { const f = calForm(), Z = ZM[cz]; return test(A(check ? 'Kiểm tra lại' : 'Đo trong app', 'Áp chuột vào vật bên trái rồi bấm. Rê thẳng sang phải tới khi chạm vật thứ hai rồi bấm lần nữa. Làm ba lần, giữa các lần cứ đưa chuột về chỗ cũ.', { sens: f.sens }), (a) => T.calibTest(a, { mult: f.mult, zoom: Z.z }), ({ counts, accel }) => {
  const c = S.calibrate(counts, { sens: f.sens, mult: f.mult, zoom: Z.z });
  if (check) { const d = S.median(counts) * S.YAW * f.sens * f.mult / Z.z * S.calFor(P.cal, Z.z); setTimeout(() => toast(`Sau khi bù, app quay ${Math.round(d)}°. ${Math.abs(d / 360 - 1) < 0.04 ? 'Đã khớp với game.' : 'Vẫn còn lệch, hãy làm lại từ bước 1.'}`)); return; }
  if (c.bad) throw new Error(c.spread > 0.05 ? 'Ba lần rê lệch nhau quá nhiều. Kiểm tra hai vật chặn có bị xê dịch không rồi đo lại.' : 'Số đo quá khác thường. Kiểm tra lại sens đã nhập và chắc chắn bạn quay đúng một vòng.');
  P.cal = { ...P.cal, [cz]: +c.k.toFixed(4) }; P.res['cal_' + cz] = { ...c, accel, shown: 360 / c.raw }; if (cz === 'hip') P.set.calib = 1;
}); };
const playDrill = (k) => { const M = { heads: ['Flick đầu', 'Bắn vào đầu từng bot, càng nhiều càng tốt.'], micro: ['Tinh chỉnh nhỏ', 'Bấm vào các mục tiêu nhỏ xuất hiện sát tâm.'], track: ['Bám mục tiêu', 'Giữ tâm trên người bot, không cần bấm.'], peek: ['Phản xạ peek', 'Bot lao ra bất ngờ, bắn vào đầu trước khi nó biến mất.'], spray: ['Ghìm tâm', 'Giữ chuột trái và kéo xuống để đạn không bay khỏi người bot.'], corner: ['Đặt tâm trước góc', 'Bạn sẽ tự động ló ra khỏi góc. Đặt sẵn tâm ngang tầm đầu, sát mép tường, rồi bắn đầu khi địch hiện ra.'] }[k], prof = { ...P, enemy: enemyHex() };
  return test(A(M[0], M[1], { gun: P.hand }), (a) => (k === 'spray' ? T.sprayDrill(a, prof) : k === 'corner' ? T.cornerDrill(a) : T.practice(a, k, prof)), (x) => { P.hist[k] = [...(P.hist[k] || []), x].slice(-50); log(k, DRILLS[k](x)); }, true); };
const playMove = (k) => test(A(PEEKS[k].name, `${PEEKS[k].how}<br><br>WASD để di chuyển, Shift đi bộ, Ctrl hoặc C ngồi, Space nhảy.`, { gun: P.hand }), (a) => runPeek(a, k), (x) => { P.hist['m_' + k] = [...(P.hist['m_' + k] || []), x].slice(-50); log('m_' + k, x.rate); toast(`${PEEKS[k].name}: ${x.ok}/${x.n} lần thành công.`); }, true);
async function auPlay() { const me = au; me.busy = true; redraw(); await footsteps(me.plan[me.i].mode, me.plan[me.i].dir); if (au !== me) return; me.busy = false; if (page === 'audio') redraw(); }
function auEnd() { if (au?.resume) window.api.musicPlay(); au = null; }
function auAnswer(d) {
  au.plan[au.i].ans = d; if (++au.i < au.plan.length) return auPlay(); const r = S.scoreAudio(au.plan); auEnd(); P.res.audio = r; P.set.audio = 1; P.hist.audio = [...(P.hist.audio || []), { t: Date.now(), name: P.phones, h: r.hrtf.exact, s: r.stereo.exact }].slice(-30); log('audio', Math.max(r.hrtf.exact, r.stereo.exact)); save(); redraw();
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled || arena.active) return; const d = b.dataset;
  if (d.go) { if (au && d.go !== 'audio') auEnd(); go(d.go); } else if (d.cz) { cz = d.cz; redraw(); } else if (d.dir) auAnswer(+d.dir); else if (d.mk) { if (!musicOn && P.music) return openMusic(P.music); const x = await window.api.musicKey(d.mk); if (x.error) toast(x.error); }
  else if (d.ag) { const { cross, weapon, hand, enemy, ads, scope } = P.agents[d.ag]; Object.assign(P, { cross, weapon, hand, enemy, ads, scope, agent: d.ag }); save(); redraw(); toast(`Đang dùng hồ sơ ${d.ag}. Nhớ nhập mã tâm vào game.`); } else if (d.agcopy) { window.api.copy(P.agents[d.agcopy].cross); toast('Đã sao chép mã tâm.'); } else if (d.agdel) { if (confirm(`Xoá hồ sơ ${d.agdel}?`)) { delete P.agents[d.agdel]; if (P.agent === d.agdel) P.agent = null; save(); redraw(); } }
  else if (d.act) await ACT[d.act](); else if (d.open) window.api.open(d.open);
  else if (d.enemy) { P.enemy = d.enemy; save(); redraw(); } else if (d.hand) { P.hand = d.hand; P.set.eye = 1; save(); redraw(); } else if (d.theme) { P.theme = d.theme; save(); redraw(); }
  else if (d.xc) { setCross((v) => { v.c = +d.xc; v.b = 0; }); redraw(); }
  else if (d.eye) { const a = (P.res.eye = [...(P.res.eye || []), d.eye]); if (a.length >= 3) { const n = (k) => a.filter((x) => x === k).length; P.eye = n('left') >= 2 ? 'left' : n('right') >= 2 ? 'right' : 'mixed'; P.set.eye = 1; } save(); redraw(); }
  else if (d.focal) { P[d.focal] = +S.focalMultCal(d.focal === 'ads' ? 1.25 : 2.5, P.cal).toFixed(3); save(); redraw(); } else if (d.use) { P[d.use] = P.res[d.use].best; save(); redraw(); toast('Đã dùng hệ số mới.'); }
  else if (d.play) await playDrill(d.play); else if (d.move) await playMove(d.move);
  else if (d.apply || d.restore) { b.disabled = true; const r = await (d.apply ? window.api.optApply(d.apply) : window.api.optRestore(d.restore)); if (r.error) toast(r.error); P.set.win = 1; save(); await loadOpt(); }
});
document.addEventListener('change', (e) => {
  const d = e.target.dataset;
  if (d.num) { const i = e.target, v = parseFloat(i.value); if (!(v >= +i.min && v <= +i.max)) { toast(`Nhập số từ ${i.min} đến ${i.max}.`); i.value = P[d.num]; return; } P[d.num] = v; save(); redraw(); }
  if (d.cs) { const i = e.target, v = parseFloat(i.value); if (!(v >= +i.min && v <= +i.max)) { toast(`Nhập số từ ${i.min} đến ${i.max}.`); redraw(); return; } P.calSens = { ...P.calSens, [cz]: { ...P.calSens[cz], [d.cs]: v } }; save(); redraw(); }
  if ('prog' in d) { prog = e.target.value; redraw(); }
  if (e.target.id === 'mauto') { P.musicAuto = e.target.checked; save(); }
  if (d.sel) { P[d.sel] = e.target.value; save(); }
});
document.addEventListener('input', (e) => {
  const t = e.target, d = t.dataset;
  if (d.x) { const v = t.type === 'checkbox' ? +t.checked : +t.value; setCross((o) => { o[d.x] = v; if (d.x === '0l') { o['0g'] = 0; o['0v'] = v; } if (d.x === '1l') { o['1g'] = 0; o['1v'] = v; } }); if (t.type === 'range') t.nextElementSibling.textContent = v; $('#code').value = P.cross; crossPreview(); }
  if (t.id === 'xu') { setCross((o) => { o.c = 8; o.b = 1; o.u = t.value.slice(1).toUpperCase() + 'FF'; }); $('#code').value = P.cross; crossPreview(); }
  if (t.id === 'vol') { P.vol = +t.value; t.nextElementSibling.textContent = Math.round(P.vol * 100) + '%'; save(); window.api.musicVolume(P.vol); }
  if (d.s) { P[d.s] = +t.value; t.nextElementSibling.textContent = Math.round(t.value * 100) + '%'; save(); filt(); }
});
window.__vt = { arena, get P() { return P; } };
window.api.sys().then((s) => { sys = s; go(page); if (s.platform === 'win32') loadOpt(); });
document.fonts.load('600 20px "Saira Condensed"');
nav();
