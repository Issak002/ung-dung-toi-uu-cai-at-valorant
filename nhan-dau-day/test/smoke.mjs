// Mở file exe đã đóng gói (hoặc electron), dùng bản vẽ mẫu và kiểm tra CTT1. Chạy: node test/smoke.mjs <exe> [tham số]
import { spawn } from 'node:child_process'; import fs from 'node:fs';
const PORT = 9334, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
setTimeout(() => { console.error('Quá 3 phút, dừng.'); process.exit(1); }, 180000).unref();
spawn(process.argv[2], [`--remote-debugging-port=${PORT}`, ...process.argv.slice(3)], { detached: true, stdio: 'ignore' }).on('error', (e) => { console.error(e); process.exit(1); }).unref();
let page; for (let i = 0; i < 90 && !page; i++) { await sleep(1000); try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page' && t.url.includes('index.html')); } catch { /* app chưa mở xong */ } }
if (!page) { console.error('App không mở được.'); process.exit(1); }
const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(); let id = 0; await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { wait.get(m.id)(m); wait.delete(m.id); } };
const cdp = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => { const { result: r } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
await sleep(1500); await ev(`document.getElementById('sample').click()`);
for (let i = 0; i < 30 && !(await ev(`document.querySelectorAll('label.wire').length`)); i++) await sleep(500);
await ev(`[...document.querySelectorAll('#res button')].find((b) => b.textContent === 'Chọn hết')?.click()`); await sleep(800);
const got = await ev(`[document.querySelector('#res h3')?.textContent, document.querySelectorAll('label.wire').length, document.querySelector('#list .item p')?.textContent.split(/\\s+/).join()]`);
fs.mkdirSync('shots', { recursive: true }); fs.writeFileSync('shots/exe.png', Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64'));
const ok = JSON.stringify(got) === JSON.stringify(['CTT1', 8, 'CTT1:1/XA1:1,XA1:1/CTT1:1']); console.log(ok ? 'OK' : 'LỖI', got);
await ev(`document.getElementById('clear').click()`); await Promise.race([cdp('Browser.close'), sleep(3000)]); process.exit(ok ? 0 : 1);
