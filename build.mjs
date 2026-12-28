import { build } from 'esbuild'; import fs from 'node:fs';
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist');
await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: 'chrome140', outfile: 'dist/app.js' });
const F = [['be-vietnam-pro', 'Be Vietnam Pro', [400, 600]], ['saira-condensed', 'Saira Condensed', [500, 600]]]; let css = '';
for (const [p, n, ws] of F) for (const w of ws) for (const s of ['latin', 'latin-ext', 'vietnamese']) {
  const f = `${p}-${s}-${w}-normal.woff2`; fs.copyFileSync(`node_modules/@fontsource/${p}/files/${f}`, `dist/${f}`);
  const src = fs.readFileSync(`node_modules/@fontsource/${p}/${s}-${w}.css`, 'utf8').match(/unicode-range:[^;}]+/)?.[0];
  const ur = src || fs.readFileSync(`node_modules/@fontsource/${p}/${w}.css`, 'utf8').split('@font-face').find((x) => x.includes(`-${s}-${w}`))?.match(/unicode-range:[^;}]+/)?.[0] || '';
  css += `@font-face{font-family:"${n}";font-weight:${w};src:url(${f}) format("woff2");${ur}}\n`;
}
fs.writeFileSync('dist/fonts.css', css);
