// Bản vẽ mẫu (mạch dòng, ký hiệu kiểu EPLAN), tạo thẳng thành PDF. Dùng cho nút "Bản vẽ mẫu" và cho kiểm thử.
export function samplePdf(o = {}) {
  const W = 1190, H = 842, K = 0.58, out = [], X = (x) => (x * K).toFixed(2), Y = (y) => (H - y * K).toFixed(2);
  const line = (...p) => { let s = `${X(p[0])} ${Y(p[1])} m`; for (let i = 2; i < p.length; i += 2) s += ` ${X(p[i])} ${Y(p[i + 1])} l`; out.push(s + ' S'); };
  const text = (x, y, s, h = 14) => out.push(`BT /F1 ${(h * K).toFixed(2)} Tf ${X(x)} ${Y(y)} Td (${s}) Tj ET`);
  const ring = (x, y, r = 5.5, fill) => {
    if (o.poly) { let s = ''; for (let i = 0; i < 24; i++) s += `${X(x + r * Math.cos(i * Math.PI / 12))} ${Y(y + r * Math.sin(i * Math.PI / 12))} ${i ? 'l' : 'm'} `; out.push(s + (fill ? 'h f' : 's')); return; }
    const k = r * 0.5523, c = (...a) => { let s = ''; for (let i = 0; i < 6; i += 2) s += `${X(a[i])} ${Y(a[i + 1])} `; return s + 'c '; };
    out.push(`${X(x + r)} ${Y(y)} m ${c(x + r, y + k, x + k, y + r, x, y + r)}${c(x - k, y + r, x - r, y + k, x - r, y)}${c(x - r, y - k, x - k, y - r, x, y - r)}${c(x + k, y - r, x + r, y - k, x + r, y)}${fill ? 'f' : 'S'}`);
  };
  const box = (x0, y0, x1, y1) => { if (o.lines) { line(x0, y0, x1, y0); line(x0, y1, x1, y1); line(x0, y0, x0, y1); line(x1, y0, x1, y1); } else out.push(`${X(x0)} ${Y(y1)} ${((x1 - x0) * K).toFixed(2)} ${((y1 - y0) * K).toFixed(2)} re S`); };
  const dashBox = (x0, y0, x1, y1) => {
    if (!o.lines) { out.push('[6 4] 0 d'); box(x0, y0, x1, y1); out.push('[] 0 d'); return; }
    const run = (a, b, f) => { const n = Math.round((b - a) / 18), st = (b - a + 7) / n; for (let i = 0; i < n; i++) f(a + i * st, a + i * st + st - 7); };
    run(x0, x1, (a, b) => { line(a, y0, b, y0); line(a, y1, b, y1); }); run(y0, y1, (a, b) => { line(x0, a, x0, b); line(x1, a, x1, b); });
  };
  const wire = (x0, y0, x1, y1, ...cuts) => { if (!o.split) return line(x0, y0, x1, y1); let p = y0; for (const c of [...cuts, y1]) { line(x0, p, x1, c); p = c; } };
  const vt = (x, y, n, tag) => { ring(x, y); ring(x, y + 28); line(x - 5.5, y, x - 5.5, y + 28); line(x + 5.5, y, x + 5.5, y + 28); text(x + 7, y + 34, n); if (tag) text(x - 50, y + 18, tag); };
  const ht = (x, y, n, tag) => { ring(x, y); ring(x + 24, y); line(x, y - 5.5, x + 24, y - 5.5); line(x, y + 5.5, x + 24, y + 5.5); text(x + 22, y + 20, n); if (tag) text(x - 8, y - 12, tag); };
  const earth = (x, y) => { line(x - 11, y, x + 11, y); line(x - 7, y + 5, x + 7, y + 5); line(x - 3, y + 10, x + 3, y + 10); text(x - 8, y + 27, 'PE'); };

  out.push('0.6 w'); box(20, 20, 2030, 1430); line(20, 60, 2030, 60); line(20, 1390, 2030, 1390);
  for (let i = 1; i < 10; i++) { line(i * 200, 20, i * 200, 60); text(i * 200 - 100, 47, String(i)); text(i * 200 - 100, 1417, String(i)); }
  [...'ABCDEFGH'].forEach((c, i) => text(30, 150 + i * 165, c));
  text(600, 85, 'CORE 1: MEASUREMENT'); text(1500, 85, 'CORE 2: PROTECTION'); text(900, 45, 'BAN VE MAU - KHONG PHAI HO SO THAT');
  out.push('[6 4] 0 d'); line(60, 312, 1980, 312); out.push('[] 0 d'); text(70, 300, 'MV AREA'); text(70, 335, 'LV AREA');

  const circuit = (dx, core, xa, ctt, gdy0, pins, dev) => {
    const P = [340, 552, 760], N = 865, x = (v) => v + dx;
    line(x(P[0]), 120, x(P[1]), 120); line(x(P[1]) + 10, 120, x(P[2]), 120); line(x(P[2]) + 10, 120, x(N), 120);
    P.forEach((p, i) => {
      wire(x(p), 120, x(p), 235, 130); if (i) line(x(p), 130, x(p) + 10, 120);
      line(x(p), 235, x(p) - 14, 235); line(x(p) - 14, 255, x(p), 255);
      out.push(`${X(x(p) - 14)} ${Y(235)} m ${X(x(p) - 28)} ${Y(235)} ${X(x(p) - 28)} ${Y(245)} ${X(x(p) - 18)} ${Y(245)} c S`, `${X(x(p) - 18)} ${Y(245)} m ${X(x(p) - 28)} ${Y(245)} ${X(x(p) - 28)} ${Y(255)} ${X(x(p) - 14)} ${Y(255)} c S`);
      text(x(p) - 72, 250, '-CT1' + 'ABC'[i]); text(x(p) + 5, 230, core + 'S2'); text(x(p) + 5, 273, core + 'S1');
      wire(x(p), 255, x(p), 344.5); vt(x(p), 350, String(i + 1), i ? '' : '-' + xa);
      const gy = 598 - i * 26; wire(x(p), 383.5, x(p), 654.5, gy - 10); line(x(p), gy - 10, x(p) + 10, gy, x(925) - 5.5, gy);
      ring(x(925), gy); text(x(938), gy + 5, String(gdy0 + i));
    });
    wire(x(N), 120, x(N), 344.5, 332); vt(x(N), 350, '4'); wire(x(N), 383.5, x(N), 654.5);
    line(x(N), 332, x(N) + 10, 322, x(895), 322, x(905), 332); wire(x(905), 322, x(905), 344.5, 332); vt(x(905), 350, '5'); line(x(905), 322, x(947), 322, x(947), 344.5); vt(x(947), 350, '6'); line(x(947), 383.5, x(947), 424); earth(x(947), 424);
    line(x(905), 383.5, x(905), 520, x(925) - 5.5, 520); ring(x(925), 520); text(x(938), 525, String(gdy0 + 3)); box(x(912), 480, x(1010), 640); text(x(968), 498, '-GDY'); text(x(950), 513, '/17.7:D');
    text(x(278), 618, '-' + ctt); text(x(208), 634, 'Current test block'); box(x(275), 645, x(912), 800);
    [...P, N].forEach((p, i) => {
      ring(x(p), 660); text(x(p) + 8, 678, String(2 * i + 1)); line(x(p), 665.5, x(p), 706); ring(x(p), 706, 6, 1); ring(x(p), 726, 6, 1); line(x(p), 706, x(p) + 22, 706, x(p) + 22, 726, x(p), 726); line(x(p), 726, x(p), 762.5); ring(x(p), 768); text(x(p) + 12, 766, String(2 * i + 2));
    });
    P.forEach((p, i) => {
      const q = p + 85 + (i === 2 ? 20 : 0), a = 1000 + 0, b = 1075;
      line(x(p), 773.5, x(p), a, x(p) + 24.5, a); ht(x(p) + 30, a, String(7 + 2 * i), '-' + xa); line(x(p) + 59.5, a, x(p) + 76, a, x(p) + 76, b, x(p) + 59.5, b); ht(x(p) + 30, b, String(8 + 2 * i), '-' + xa); line(x(p) + 24.5, b, x(p), b, x(p), 1164.5);
      ring(x(p), 1170); ring(x(q), 1170); vt(x(q), 885, String(13 + i), '-' + xa); line(x(q), 918.5, x(q), 1164.5);
      if (dev === 'MM1') { text(x(p) - 9, 1193, pins[2 * i]); text(x(q) - 9, 1193, pins[2 * i + 1]); }
      else {
        for (const [v, n] of [[p, pins[2 * i]], [q, pins[2 * i + 1]]]) { text(x(v) - 34, 1166, n); text(x(v) - 46, 1181, '/22.3:B', 12); line(x(v), 1175.5, x(v), 1215); }
        const s = (q - p) / 4; for (let k = 0; k < 4; k++) out.push(`${X(x(p) + k * s)} ${Y(1215)} m ${X(x(p) + k * s)} ${Y(1230)} ${X(x(p) + k * s + s)} ${Y(1230)} ${X(x(p) + k * s + s)} ${Y(1215)} c S`);
        text(x(p) + 36, 1250, 'I' + 'ABC'[i]);
      }
    });
    const q = [425, 637, N]; line(x(q[0]), 879.5, x(q[0]), 857, x(q[1]), 857); wire(x(q[1]), 857, x(q[1]), 879.5, 867); line(x(q[1]), 867, x(q[1]) + 10, 857, x(q[2]) - 10, 857, x(q[2]), 867); wire(x(q[2]), 773.5, x(q[2]), 879.5, 867);
  };
  circuit(0, '1', 'XA1', 'CTT1', 5, ['I1+', 'I1-', 'I2+', 'I2-', 'I3+', 'I3-'], 'MM1');
  box(280, 1150, 1000, 1330); text(236, 1163, '-MM1'); text(232, 1178, '/20.2:C'); text(530, 1295, 'METSEPM5320', 28);
  circuit(810, '2', 'XA2', 'CTT2', 9, ['X11', 'X12', 'X13', 'X14', 'X15', 'X16'], 'PR1');
  dashBox(1105, 1150, 1960, 1350); text(1062, 1163, '-PR1'); text(1480, 1330, 'P3U30', 28);
  text(1800, 885, 'SPARE', 26);
  [[1800, 'z.k', 1, 'X17'], [1880, 'z.l', 3, 'X18']].forEach(([x, z, n, p], i) => {
    text(x - 8, 915, z); out.push(`0 g ${X(x - 6)} ${Y(935)} m ${X(x + 6)} ${Y(935)} l ${X(x)} ${Y(955)} l h f`); line(x, 955, x, 984.5); vt(x, 990, String(n), i ? '' : '-XA3'); line(x, 1023.5, x, 1079.5); vt(x, 1085, String(n + 1), i ? '' : '-XA3');
    wire(x, 1118.5, x, 1164.5, 1150); ring(x, 1170); text(x - 34, 1166, p); text(x - 46, 1181, '/22.3:C', 12); line(x, 1175.5, x, 1215);
    if (i) { line(x, 1150, x + 10, 1140, x + 60, 1140, x + 60, 1155); earth(x + 60, 1155); }
  });
  for (let k = 0; k < 4; k++) out.push(`${X(1800 + k * 20)} ${Y(1215)} m ${X(1800 + k * 20)} ${Y(1230)} ${X(1820 + k * 20)} ${Y(1230)} ${X(1820 + k * 20)} ${Y(1215)} c S`);
  text(1835, 1250, 'IN');

  const body = out.join('\n'), small = 'BT /F1 9 Tf 100 700 Td (-CTT1) Tj ET', objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]${o.rotate ? `/Rotate ${o.rotate}` : ''}/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>`, `<</Length ${body.length}>>\nstream\n${body}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'];
  if (o.pages) { // thử nhiều trang: 1 và 3 là bản vẽ, 2 trống, 4 chỉ có tên -CTT1
    objs[1] = '<</Type/Pages/Kids[3 0 R 6 0 R 7 0 R 8 0 R]/Count 4>>';
    objs.push(objs[2].replace('/Contents 4 0 R', ''), objs[2], objs[2].replace('4 0 R', '9 0 R'), `<</Length ${small.length}>>\nstream\n${small}\nendstream`);
    if (o.panels) for (const [k, n, t] of [[2, 10, 'TU A'], [6, 11, 'TU B']]) { // trang 1 thuộc tủ A, trang 3 thuộc tủ B, ghi ở khung tên
      const f = `BT /F1 6 Tf 1050 30 Td (LOCATION:) Tj ET BT /F1 6 Tf 1100 30 Td (${t}) Tj ET BT /F1 6 Tf 1050 20 Td (PAGE NAME:) Tj ET BT /F1 6 Tf 1100 20 Td (9) Tj ET`;
      objs[k] = objs[k].replace('/Contents 4 0 R', `/Contents[4 0 R ${n} 0 R]`); objs.push(`<</Length ${f.length}>>\nstream\n${f}\nendstream`);
    }
  }
  let pdf = '%PDF-1.4\n'; const off = objs.map((s, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj\n${s}\nendobj\n`; return p; }), x = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}
