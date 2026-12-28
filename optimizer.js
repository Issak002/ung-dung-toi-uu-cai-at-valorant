// Kiểm tra / áp dụng / hoàn tác các tối ưu Windows. Giá trị cũ luôn được lưu trước khi đổi.
const { execFile } = require('child_process');
const fs = require('fs'), path = require('path');

const run = (cmd, args) => new Promise((ok, no) => execFile(cmd, args, { windowsHide: true, timeout: 20000 }, (e, out, err) =>
  e ? no(Object.assign(new Error((err || e.message).trim()), { code: e.code })) : ok(out)));

/** Đọc một dòng của `reg query`. Tên giá trị có thể chứa dấu cách (đường dẫn). */
function parseReg(out, name) {
  for (const line of out.split(/\r?\n/)) {
    const m = line.match(/^ {4}(.*?) {4}(REG_[A-Z_]+)(?: {4}(.*))?$/);
    if (m && m[1].toLowerCase() === name.toLowerCase()) return { type: m[2], data: m[2] === 'REG_DWORD' ? String(parseInt(m[3], 16)) : (m[3] ?? '') };
  }
  return null;
}
async function regGet(key, name) {
  try { return parseReg(await run('reg', ['query', key, '/v', name]), name); }
  catch (e) { if (e.code === 1) return null; throw e; }
}
const regSet = (key, name, type, data) => run('reg', ['add', key, '/v', name, '/t', type, '/d', data, '/f']);
const regDel = (key, name) => run('reg', ['delete', key, '/v', name, '/f']);

const MOUSE = 'HKCU\\Control Panel\\Mouse';
const HIGH = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c', ULT = 'e9a42b02-d5df-448d-aa00-03f14749eb61';
const EXES = ['C', 'D', 'E', 'F', 'G'].map((d) => `${d}:\\Riot Games\\VALORANT\\live\\ShooterGame\\Binaries\\Win64\\VALORANT-Win64-Shipping.exe`);

/** Giữ các tuỳ chọn khác trong chuỗi GPU, chỉ đổi GpuPreference. */
const mergeGpu = (old) => (old || '').split(';').filter((s) => s && !/^GpuPreference=/i.test(s)).concat('GpuPreference=2').join(';') + ';';

const ITEMS = {
  accel: { regs: [[MOUSE, 'MouseSpeed', 'REG_SZ', '0'], [MOUSE, 'MouseThreshold1', 'REG_SZ', '0'], [MOUSE, 'MouseThreshold2', 'REG_SZ', '0']], after: mouseNow },
  pointer: { regs: [[MOUSE, 'MouseSensitivity', 'REG_SZ', '10']], after: mouseNow },
  gamemode: { regs: [['HKCU\\Software\\Microsoft\\GameBar', 'AutoGameModeEnabled', 'REG_DWORD', '1']], defaultOk: true },
  dvr: { regs: [['HKCU\\System\\GameConfigStore', 'GameDVR_Enabled', 'REG_DWORD', '0'], ['HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR', 'AppCaptureEnabled', 'REG_DWORD', '0']] },
  transparency: { regs: [['HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', 'EnableTransparency', 'REG_DWORD', '0']] },
  sticky: { regs: [['HKCU\\Control Panel\\Accessibility\\StickyKeys', 'Flags', 'REG_SZ', '506']] },
  gpu: { gpu: true },
  power: { power: true },
};

async function mouseNow() { // báo cho Windows áp dụng ngay, khỏi đăng nhập lại
  const g = async (n, d) => parseInt((await regGet(MOUSE, n))?.data ?? d, 10) || 0;
  const t1 = await g('MouseThreshold1', 6), t2 = await g('MouseThreshold2', 10), sp = await g('MouseSpeed', 1), se = await g('MouseSensitivity', 10) || 10;
  const ps = `$s='[DllImport("user32.dll",SetLastError=true)]public static extern bool SystemParametersInfo(uint a,uint b,int[] c,uint d);[DllImport("user32.dll",SetLastError=true,EntryPoint="SystemParametersInfo")]public static extern bool Spi2(uint a,uint b,IntPtr c,uint d);';$t=Add-Type -MemberDefinition $s -Name Spi -Namespace VT -PassThru;if(-not $t::SystemParametersInfo(4,0,[int[]](${t1},${t2},${sp}),3)){exit 2};if(-not $t::Spi2(0x71,0,[IntPtr]${se},3)){exit 3}`;
  await run('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps]);
}

class Optimizer {
  constructor(dir) { this.file = path.join(dir, 'windows-backup.json'); this.exe = null; }
  load() { try { return JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw new Error('File sao lưu bị hỏng: ' + this.file); } }
  save(b) { fs.writeFileSync(this.file + '.tmp', JSON.stringify(b, null, 2)); fs.renameSync(this.file + '.tmp', this.file); }
  findExe() { return (this.exe ??= EXES.find((p) => fs.existsSync(p)) || null); }
  regsOf(id, exe) {
    if (id === 'gpu') return exe ? [['HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences', exe, 'REG_SZ', null]] : [];
    return ITEMS[id].regs;
  }
  async scheme() { return (await run('powercfg', ['/getactivescheme'])).match(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/i)?.[0].toLowerCase(); }
  async one(id) {
    const it = ITEMS[id];
    if (it.power) { const s = await this.scheme(); return s === HIGH || s === ULT; }
    if (it.gpu) { const e = this.findExe(); if (!e) return null; return /GpuPreference=2/.test((await regGet(...this.regsOf(id, e)[0].slice(0, 2)))?.data || ''); }
    for (const [k, n, , want] of it.regs) { const c = await regGet(k, n); if (c === null ? !it.defaultOk : c.data !== want) return false; }
    return true;
  }
  async status() {
    const b = this.load(), out = {};
    for (const id of Object.keys(ITEMS)) {
      try { const ok = await this.one(id); out[id] = { state: ok === null ? 'missing' : ok ? 'ok' : 'todo', saved: id in b }; }
      catch (e) { out[id] = { state: 'error', msg: e.message, saved: id in b }; }
    }
    return out;
  }
  async apply(id) {
    const it = ITEMS[id]; if (!it) throw new Error('Mục không tồn tại');
    const b = this.load();
    if (it.power) {
      const old = await this.scheme();
      if (!(id in b)) { b[id] = { scheme: old }; this.save(b); }
      try { await run('powercfg', ['/setactive', HIGH]); }
      catch { delete b[id]; this.save(b); throw new Error('Máy này không có chế độ Hiệu năng cao (thường gặp ở laptop đời mới). Hãy chọn "Best performance" trong Cài đặt > Nguồn.'); }
      return;
    }
    const regs = this.regsOf(id, this.findExe());
    if (!regs.length) throw new Error('Chưa tìm thấy VALORANT. Hãy chọn file game trước.');
    const old = []; for (const [k, n] of regs) old.push({ k, n, v: await regGet(k, n) });
    if (!(id in b)) { b[id] = { regs: old }; this.save(b); }
    for (let i = 0; i < regs.length; i++) { const [k, n, t, d] = regs[i]; await regSet(k, n, t, it.gpu ? mergeGpu(old[i].v?.data) : d); }
    if (it.after) await it.after();
  }
  async restore(id) {
    const b = this.load(), s = b[id]; if (!s) throw new Error('Không có bản sao lưu cho mục này');
    if (s.scheme) await run('powercfg', ['/setactive', s.scheme]);
    else for (const { k, n, v } of s.regs) { if (v) await regSet(k, n, v.type, v.data); else if (await regGet(k, n)) await regDel(k, n); }
    if (ITEMS[id].after) await ITEMS[id].after();
    delete b[id]; this.save(b);
  }
}
module.exports = { Optimizer, parseReg, mergeGpu, ITEMS };
