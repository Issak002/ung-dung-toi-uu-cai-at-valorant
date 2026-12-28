// Mở file exe đã đóng gói trên Windows, xem mọi trang và thử áp dụng rồi hoàn tác tối ưu. Chỉ chạy trên máy CI.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
if (!process.env.CI) throw new Error('Bài này đổi cài đặt Windows, chỉ chạy trên CI.');
const PORT = 9333, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), exe = process.argv[2];
setTimeout(() => { console.error('Quá 4 phút, dừng.'); process.exit(1); }, 240000).unref();
spawn(exe, [`--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader', ...process.argv.slice(3)], { detached: true, stdio: 'ignore' }).on('error', (e) => { console.error(e); process.exit(1); }).unref();

let page;
for (let i = 0; i < 90 && !page; i++) { await sleep(1000); try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page' && t.url.includes('index.html')); } catch { /* app chưa mở xong */ } }
if (!page) { console.error('App không mở được.'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(), errs = []; let id = 0;
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { wait.get(m.id)(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const cdp = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => { const { result: r } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const shot = async (n) => fs.writeFileSync(`shots/${n}.png`, Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64'));
fs.mkdirSync('shots', { recursive: true });
let fail = 0; const check = (ok, name, more = '') => { console.log(ok ? 'OK  ' : 'LỖI ', name, more); if (!ok) fail = 1; };

await cdp('Runtime.enable'); await sleep(3000);
const pages = await ev(`[...document.querySelectorAll('nav .nv')].map((b) => b.dataset.go)`);
check(pages.length === 16, 'Số trang', pages.length);
for (const p of pages) {
  await ev(`document.querySelector('nav .nv[data-go=${p}]').click()`); await sleep(p === 'win' ? 8000 : 700);
  const t = await ev(`document.querySelector('main h2')?.textContent || ''`); check(t, 'Trang ' + p, t); await shot(p);
}
if (process.platform === 'win32') {
  const status = async () => { const r = await ev('api.optStatus()'); if (r.error) throw new Error(r.error); return r.ok; }, before = await status();
  for (const [k, o] of Object.entries(before)) {
    if (o.state !== 'todo') { check(o.state !== 'error', 'Tối ưu ' + k, o.state + ' ' + (o.msg || '')); continue; }
    const a = await ev(`api.optApply('${k}')`), mid = (await status())[k].state, r = await ev(`api.optRestore('${k}')`), end = (await status())[k].state;
    check(!a.error && mid === 'ok' && !r.error && end === 'todo', 'Tối ưu ' + k, `${mid} rồi hoàn tác ${end} ${a.error || ''} ${r.error || ''}`);
  }
}
check(!errs.length, 'Không có lỗi trong app', errs.join('\n'));
await Promise.race([cdp('Browser.close'), sleep(3000)]); process.exit(fail);
