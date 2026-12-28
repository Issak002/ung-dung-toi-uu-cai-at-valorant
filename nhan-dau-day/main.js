import { app, BrowserWindow, Menu, session, shell } from 'electron';
import path from 'node:path';
const dir = import.meta.dirname;
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('no-proxy-server'); // không đi vòng qua proxy của máy
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'); // không cần mạng
app.setName('NhanDauDay');
if (!app.requestSingleInstanceLock()) app.quit();
let win;
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setSpellCheckerEnabled(false);
  // Bản vẽ chỉ được đọc trên máy: chặn mọi kết nối ra ngoài.
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_, cb) => cb({ cancel: true }));
  session.defaultSession.setPermissionRequestHandler((_, p, cb) => cb(p === 'clipboard-sanitized-write'));
  session.defaultSession.on('will-download', (_, item) => { // hỏi chỗ lưu, xong thì mở thư mục chứa file
    item.setSaveDialogOptions({ title: 'Lưu file CSV', defaultPath: item.getFilename(), filters: [{ name: 'CSV (Excel)', extensions: ['csv'] }] });
    item.once('done', (e, s) => { if (s === 'completed') shell.showItemInFolder(item.getSavePath()); });
  });
  win = new BrowserWindow({ width: 1440, height: 900, minWidth: 900, minHeight: 600, show: false, backgroundColor: '#ffffff', title: 'Nhãn đầu dây', icon: path.join(dir, 'assets/icon.png'), webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(dir, 'dist/index.html'));
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
