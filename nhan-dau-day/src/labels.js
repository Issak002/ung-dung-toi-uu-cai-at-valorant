// Danh sách nhãn và file CSV: mỗi dây cho hai nhãn, tất cả ở chung một cột.
export const clean = (s) => String(s ?? '').replace(/[\r\n\t]+/g, ' ').trim().replace(/^[-=+@]+(?=[^\s\d])/, '');
export const pair = ({ a, b }) => { a = clean(a); b = clean(b); return a && b ? [`${a}/${b}`, `${b}/${a}`] : a || b ? [a || b] : []; };
export const csv = (list) => '\ufeff' + list.flatMap(pair).map((s) => (/[",;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s) + '\r\n').join('');
