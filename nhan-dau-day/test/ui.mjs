// Mở app như người dùng thật: tìm CTT1, chọn dây, thêm nhãn tay, hoàn tác, xuất CSV. Chạy: node test/ui.mjs [thư mục ảnh]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { samplePdf } from '../src/sample.js';
const { chromium } = createRequire(import.meta.url)('playwright'); const dir = process.argv[2] || 'shots'; fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch(), errs = [];
for (const [name, opt] of Object.entries({ pc: { viewport: { width: 1366, height: 768 } }, dark: { viewport: { width: 1366, height: 768 }, colorScheme: 'dark' }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } })) {
  const c = await b.newContext({ ...opt, acceptDownloads: true, offline: true }), p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + path.resolve('dist/index.html')); await p.screenshot({ path: `${dir}/${name}-0.png` });
  await p.setInputFiles('#file', { name: 'mau.pdf', mimeType: 'application/pdf', buffer: Buffer.from(samplePdf()) }); await p.waitForSelector('.devs button');
  assert.equal(await p.locator('.devs button').count(), 11); await p.waitForTimeout(400); await p.screenshot({ path: `${dir}/${name}-1.png` });
  await p.fill('#q', 'ctt1'); assert.equal(await p.locator('#res h3').textContent(), 'CTT1'); assert.equal(await p.locator('label.wire').count(), 8);
  await p.locator('label.wire input').first().check(); assert.equal(await p.textContent('#n'), '2');
  await p.getByText('Chọn hết', { exact: true }).click(); assert.equal(await p.textContent('#n'), '16');
  await p.fill('#ea', 'X9:1'); await p.fill('#eb', 'X9:2'); await p.click('#add button'); assert.equal(await p.textContent('#n'), '18');
  await p.fill('#ea', 'X9:2'); await p.fill('#eb', 'X9:1'); await p.click('#add button'); assert.equal(await p.textContent('#n'), '18');
  await p.fill('#ea', ''); await p.fill('#eb', '');
  await p.locator('.item button').nth(7).click(); assert.equal(await p.textContent('#n'), '16'); await p.click('#undo'); assert.equal(await p.textContent('#n'), '18');
  await p.fill('#q', 'XA1'); assert.equal(await p.locator('label.wire input:checked').count(), 8); // cùng dây, nhìn từ XA1 vẫn đang được chọn
  await p.fill('#q', 'CTT1'); await p.waitForTimeout(600);
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#save')]), out = fs.readFileSync(await d.path(), 'utf8'); assert.ok(out.startsWith('\ufeffCTT1:1/XA1:1\r\nXA1:1/CTT1:1\r\nCTT1:2/XA1:7\r\n')); assert.equal(out.trim().split('\r\n').length, 18); assert.match(d.suggestedFilename(), /^nhan-dau-day-\d{8}-\d{4}\.csv$/);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.screenshot({ path: `${dir}/${name}-2.png`, fullPage: name === 'phone' });
  // nhiều trang: nhảy tới trang tiếp theo có thiết bị, và đến trang theo số
  await p.setInputFiles('#file', { name: 'nhieu.pdf', mimeType: 'application/pdf', buffer: Buffer.from(samplePdf({ pages: 1 })) }); await p.waitForSelector('.devs button'); const pg = () => p.inputValue('#go'), at = (n) => p.waitForFunction((v) => document.getElementById('go').value === v && document.querySelector('.go[aria-current]')?.textContent === v, n);
  await p.fill('#q', 'CTT1'); await at('1'); await p.getByText('Trang tiếp theo ›').click(); await at('3'); assert.equal(await p.locator('#ov polyline').count(), 8);
  await p.waitForTimeout(300); await p.screenshot({ path: `${dir}/${name}-3.png` });
  await p.focus('#q'); await p.keyboard.press('Enter'); await at('4'); assert.equal(await p.locator('#ov rect.me').count(), 1); await p.keyboard.press('Enter'); await at('1'); await p.keyboard.press('Shift+Enter'); await at('4');
  await p.fill('#go', '2'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); assert.equal(await pg(), '2'); await p.fill('#go', '99'); await p.keyboard.press('Enter'); assert.equal(await pg(), '2');
  await p.getByText('Trang tiếp theo ›').click(); await at('3'); await p.locator('.wire button').first().click(); await at('1'); assert.equal(await p.textContent('#n'), '18');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // nhiều tủ dùng chung tên thiết bị: đổi tủ, sang tủ kế tiếp có thiết bị, nhãn không lẫn giữa hai tủ
  await p.setInputFiles('#file', { name: 'tu.pdf', mimeType: 'application/pdf', buffer: Buffer.from(samplePdf({ pages: 1, panels: 1 })) }); await p.waitForSelector('#panel option:nth-child(2)', { state: 'attached' });
  const tu = (v, n) => p.waitForFunction(([a, b]) => document.getElementById('panel').value === a && document.getElementById('go').value === b, [v, n]);
  await p.fill('#q', 'CTT1'); await tu('TU A', '1'); assert.equal(await p.locator('label.wire').count(), 8); await p.getByText('Tủ tiếp theo ›').click(); await tu('TU B', '3'); assert.equal(await p.locator('label.wire input:checked').count(), 0);
  await p.locator('label.wire input').first().check(); assert.equal(await p.textContent('#n'), '20'); await p.click('#undo'); assert.equal(await p.textContent('#n'), '18');
  await p.selectOption('#panel', 'TU A'); await tu('TU A', '1'); await p.fill('#go', '3'); await p.keyboard.press('Enter'); await tu('TU B', '3'); assert.equal(await p.inputValue('#q'), 'CTT1');
  // lọc theo trang: gõ số trang thì chỉ còn thiết bị, dây ở trang đó
  await p.fill('#q', ''); await p.fill('#only', '1'); await tu('TU A', '1'); assert.equal(await p.locator('.devs button').count(), 11); await p.fill('#only', '2'); assert.match(await p.textContent('#res'), /Trang 2 không có thiết bị nào/); const bo = p.getByText('Bỏ lọc', { exact: true }); await (opt.hasTouch ? bo.tap() : bo.click()); assert.equal(await p.inputValue('#only'), '');
  await p.fill('#q', 'CTT1'); await p.fill('#only', '3'); await tu('TU B', '3'); assert.equal(await p.locator('label.wire').count(), 8); assert.match(await p.textContent('.at'), /Đang lọc trang 3: 8\/8 dây/); await p.fill('#only', ''); assert.equal(await p.locator('.at button').first().textContent(), 'Tủ tiếp theo ›');
  await p.selectOption('#sort', 'page'); assert.equal(await p.locator('label.wire b').first().textContent(), 'CTT1:1'); if (opt.viewport.height < 800) assert.ok(await p.evaluate(() => { const r = document.getElementById('res').getBoundingClientRect(); return [...document.querySelectorAll('.wire')].filter((w) => w.getBoundingClientRect().bottom <= r.bottom).length >= 3; }), 'PC màn hình thấp phải thấy ít nhất 3 dây');
  assert.ok(await p.locator('#go').evaluate((e) => parseFloat(getComputedStyle(e).fontSize) >= 14)); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.waitForTimeout(300); await p.screenshot({ path: `${dir}/${name}-4.png` });
  await p.reload(); assert.equal(await p.textContent('#n'), '18'); // mở lại vẫn còn danh sách
  await p.setInputFiles('#file', { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('hong') }); await p.waitForFunction(() => /Không mở được/.test(document.getElementById('msg').textContent)); await c.close();
}
await b.close(); assert.deepEqual(errs, []); console.log('OK');
