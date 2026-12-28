// Nhạc: YouTube phát trong cửa sổ riêng của app; Spotify mở bằng app Spotify, điều khiển qua phím media.
const { BrowserWindow, shell, session } = require('electron');
const { execFile } = require('child_process');

function parseLink(raw) {
  const s = String(raw).trim(), m = s.match(/^spotify:(track|album|playlist|artist|episode|show):([A-Za-z0-9]+)$/);
  if (m) return { kind: 'spotify', uri: m[0], url: `https://open.spotify.com/${m[1]}/${m[2]}` };
  let u; try { u = new URL(s); } catch { throw new Error('Đây không phải là một liên kết.'); }
  const h = u.hostname.replace(/^www\./, '');
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('Liên kết không hợp lệ.');
  if (h === 'open.spotify.com') { const m = u.pathname.match(/\/(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/); if (!m) throw new Error('Hãy dán liên kết tới một bài, album hoặc playlist Spotify.'); return { kind: 'spotify', uri: `spotify:${m[1]}:${m[2]}`, url: `https://open.spotify.com/${m[1]}/${m[2]}` }; }
  if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(h)) { u.protocol = 'https:'; return { kind: 'youtube', url: u.href }; }
  throw new Error('Chỉ hỗ trợ liên kết YouTube, YouTube Music và Spotify.');
}
const allowed = (url) => { try { const u = new URL(url); return u.protocol === 'https:' && /(^|\.)(youtube\.com|youtu\.be|google\.com|google\.com\.vn)$/.test(u.hostname); } catch { return false; } };
const KEYS = { toggle: '0xB3', next: '0xB0', prev: '0xB1' };

class Music {
  constructor() { this.win = null; this.vol = 0.4; this.kind = null; }
  async open(raw) {
    const l = parseLink(raw); 
    if (l.kind === 'spotify') { this.close(); this.kind = 'spotify'; try { await shell.openExternal(l.uri); } catch { await shell.openExternal(l.url); } return l.kind; }
    if (!this.win) {
      const ses = session.fromPartition('persist:music'); ses.setPermissionRequestHandler((_, __, cb) => cb(false)); ses.setSpellCheckerEnabled(false);
      this.win = new BrowserWindow({ width: 900, height: 620, title: 'Nhạc', backgroundColor: '#111', webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' } });
      const wc = this.win.webContents; wc.setWindowOpenHandler(({ url }) => { if (allowed(url)) wc.loadURL(url).catch(() => {}); return { action: 'deny' }; });
      wc.on('will-navigate', (e, url) => { if (!allowed(url)) e.preventDefault(); }); wc.on('will-redirect', (e, url) => { if (!allowed(url)) e.preventDefault(); });
      wc.on('did-finish-load', () => this.volume(this.vol)); wc.on('media-started-playing', () => this.volume(this.vol));
      this.win.on('closed', () => { this.win = null; if (this.kind === 'youtube') this.kind = null; });
    }
    this.kind = 'youtube';
    try { await this.win.loadURL(l.url); } catch (e) { if (e.code !== 'ERR_ABORTED') { this.close(); throw new Error('Không mở được YouTube. Kiểm tra lại mạng.'); } }
    return l.kind;
  }
  js(code) { return this.win ? this.win.webContents.executeJavaScript(code, true).catch(() => null) : null; }
  volume(v) { this.vol = Math.min(1, Math.max(0, +v || 0)); return this.js(`document.querySelectorAll('video').forEach(v=>{v.volume=${this.vol};v.muted=false});1`); }
  play() { return this.kind === 'youtube' ? this.js(`(()=>{const v=document.querySelector('video');if(v&&v.paused)v.play().catch(()=>{});return !!v})()`) : null; }
  pause() { return this.kind === 'youtube' ? this.js(`(()=>{const v=document.querySelector('video');if(!v||v.paused)return false;v.pause();return true})()`) : false; }
  async key(k) {
    if (this.kind === 'youtube') {
      if (k === 'toggle') return this.js(`(()=>{const v=document.querySelector('video');if(v)v.paused?v.play().catch(()=>{}):v.pause()})()`);
      if (k === 'next') return this.js(`document.querySelector('.ytp-next-button, ytmusic-player-bar .next-button')?.click()`);
      return this.js(`history.back()`);
    }
    if (process.platform !== 'win32' || !KEYS[k]) return null; // phím media của Windows, app nhạc nào đang chạy cũng nhận
    await new Promise((ok, no) => execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', `$t=Add-Type -MemberDefinition '[DllImport("user32.dll")]public static extern void keybd_event(byte a,byte b,uint c,UIntPtr d);' -Name Kb -Namespace VT -PassThru;$t::keybd_event(${KEYS[k]},0,1,[UIntPtr]::Zero);$t::keybd_event(${KEYS[k]},0,3,[UIntPtr]::Zero)`], { windowsHide: true, timeout: 15000 }, (e) => (e ? no(new Error('Không gửi được phím điều khiển nhạc.')) : ok())));
  }
  close() { this.win?.close(); this.win = null; this.kind = null; }
}
module.exports = { Music, parseLink, allowed };
