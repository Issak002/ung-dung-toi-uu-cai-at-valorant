// Gom tất cả vào một file dist/index.html, mở được khi không có mạng.
import { build } from 'esbuild'; import fs from 'node:fs';
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist');
const r = await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: 'chrome110', write: false, charset: 'utf8', legalComments: 'eof', define: { 'import.meta.url': '"file:///"' }, external: ['canvas', 'path2d', 'fs', 'module', 'url'], logOverride: { 'empty-import-meta': 'silent' } });
const dir = 'node_modules/@fontsource-variable/hanken-grotesk/', full = fs.readFileSync(dir + 'index.css', 'utf8'); let font = '';
for (const s of ['latin', 'latin-ext', 'vietnamese']) { const f = `hanken-grotesk-${s}-wght-normal.woff2`, ur = full.split('@font-face').find((x) => x.includes(f)).match(/unicode-range:[^;}]+/)[0]; font += `@font-face{font-family:"Hanken Grotesk";font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(dir + 'files/' + f, 'base64')}) format("woff2");${ur}}\n`; }
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const html = fs.readFileSync('src/index.html', 'utf8').replace('/*FONT*/', () => font).replace('/*CSS*/', () => fs.readFileSync('src/style.css', 'utf8')).replace('/*JS*/', () => js);
fs.writeFileSync('dist/index.html', html); console.log('dist/index.html', (html.length / 1e6).toFixed(2), 'MB');
