const { app, BrowserWindow, ipcMain, screen, shell, dialog, clipboard, Menu, session } = require('electron');
const path = require('path');
const { Optimizer } = require('./optimizer');
const { Music } = require('./music');

// 1 px CSS = 1 px vật lý, để số đếm của chuột không bị nhân theo tỉ lệ hiển thị của Windows.
app.commandLine.appendSwitch('high-dpi-support', '1');
app.commandLine.appendSwitch('force-device-scale-factor', '1');
// Phần đo và tập chạy ngoại tuyến; chỉ cửa sổ nhạc cần mạng.
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('host-resolver-rules', 'MAP redirector.gvt1.com ~NOTFOUND'); // chặn tải từ điển chính tả
app.setName('ValoTune');
if (!app.requestSingleInstanceLock()) app.quit();

let win;
const PAGES = { mouse: 'ms-settings:mousetouchpad', display: 'ms-settings:display', graphics: 'ms-settings:display-advancedgraphics', refresh: 'ms-settings:display-advanced', power: 'ms-settings:powersleep', startup: 'ms-settings:startupapps' };

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((_, p, cb) => cb(p === 'pointerLock' || p === 'fullscreen'));
  session.defaultSession.setSpellCheckerEnabled(false);
  const wa = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: Math.min(Math.round(wa.width * 0.86), 2200), height: Math.min(Math.round(wa.height * 0.9), 1400), minWidth: 960, minHeight: 600,
    backgroundColor: '#1c1c1c', title: 'ValoTune', show: false, icon: path.join(__dirname, 'assets/icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false },
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile('index.html');

  const opt = new Optimizer(app.getPath('userData')), isWin = process.platform === 'win32';
  const guard = (f) => async (_, ...a) => { // lỗi trả về dạng dữ liệu để giao diện hiện đúng câu
    if (!isWin) return { error: 'Mục này chỉ chạy trên Windows.' };
    try { return { ok: await f(...a) }; } catch (e) { return { error: e.message }; }
  };
  ipcMain.handle('opt:status', guard(() => opt.status()));
  ipcMain.handle('opt:apply', guard((id) => opt.apply(id)));
  ipcMain.handle('opt:restore', guard((id) => opt.restore(id)));
  ipcMain.handle('opt:exe', guard(async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Chọn VALORANT-Win64-Shipping.exe', filters: [{ name: 'VALORANT', extensions: ['exe'] }], properties: ['openFile'] });
    if (r.canceled) return null;
    if (!/^VALORANT.*\.exe$/i.test(path.basename(r.filePaths[0]))) throw new Error('Hãy chọn đúng file VALORANT-Win64-Shipping.exe.');
    return (opt.exe = r.filePaths[0]);
  }));
  const music = new Music();
  const wrap = (f) => async (_, ...a) => { try { return { ok: await f(...a) }; } catch (e) { return { error: e.message }; } };
  ipcMain.handle('music:open', wrap((u) => music.open(u)));
  ipcMain.handle('music:key', wrap((k) => music.key(k)));
  ipcMain.handle('music:volume', wrap(async (v) => { await music.volume(v); }));
  ipcMain.handle('music:play', wrap(() => music.play()));
  ipcMain.handle('music:pause', wrap(() => music.pause()));
  win.on('closed', () => music.close());
  ipcMain.handle('sys', () => { const d = screen.getDisplayMatching(win.getBounds()); return { hz: Math.round(d.displayFrequency), w: d.size.width, h: d.size.height, platform: process.platform }; });
  ipcMain.handle('open', (_, k) => { if (PAGES[k] && isWin) return shell.openExternal(PAGES[k]); });
  ipcMain.handle('copy', (_, t) => clipboard.writeText(String(t)));
  ipcMain.handle('full', (_, on) => win.setFullScreen(!!on));
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
