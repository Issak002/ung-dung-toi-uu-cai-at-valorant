// Sơ đồ nhỏ cho từng bài tập, vẽ bằng SVG.
const wrap = (b, l) => `<svg class="art" viewBox="0 0 240 132" role="img" aria-label="${l}"><defs><marker id="ar" viewBox="0 0 8 8" refX="5.5" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 8 4 0 8z" fill="#ff6a48"/></marker></defs>${b}</svg>`;
const wall = '<rect x="14" y="58" width="100" height="14" rx="2" fill="#6f6f6f"/>', me = (x = 98, y = 106) => `<circle cx="${x}" cy="${y}" r="7" fill="#f2f2f2"/>`;
const foe = (c, x = 72, y = 20) => `<circle cx="${x}" cy="${y}" r="7" fill="#2a2a2a" stroke="${c}" stroke-width="3"/>`, sight = (x, y) => `<path d="M${x} ${y} L114 58 L${114 + (114 - x) * 1.35} ${58 + (58 - y) * 1.35}" stroke="#5a5a5a" stroke-dasharray="3 5" fill="none"/>`;
const path = (d, extra = '') => `<path d="${d}" fill="none" stroke="#ff6a48" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`, arrow = 'marker-end="url(#ar)"';
export function peekArt(k, c, name) {
  const b = {
    counter: path('M108 106H176', arrow) + path('M176 92H160', arrow) + '<path d="M182 98v16" stroke="#f2f2f2" stroke-width="2"/>',
    jiggle: path('M108 101H138q8 5 0 10H112', arrow),
    jump: path('M106 100Q130 74 146 92', '') + path('M146 92Q150 112 114 108', arrow),
    ferrari: path('M108 106H218', arrow) + '<path d="M146 118H214" stroke="#9a9a9a"/><path d="M146 114v8M214 114v8" stroke="#9a9a9a"/>',
    poppin: path('M108 98H136q6 4 0 8H112', '') + path('M108 116H218', arrow),
    crouch: path('M108 106H160', arrow) + '<circle cx="172" cy="106" r="7" fill="none" stroke="#f2f2f2" stroke-width="2"/><path d="M172 88v7m-4-4 4 4 4-4" stroke="#f2f2f2" stroke-width="2" fill="none"/>',
    preaim: path('M108 106H150', arrow) + `<circle cx="72" cy="20" r="14" fill="none" stroke="#f2f2f2" stroke-width="2"/><path d="M146 98 82 28" stroke="#f2f2f2" stroke-width="1.5" stroke-dasharray="4 4"/>`,
  }[k];
  if (k === 'route') return wrap(`<g fill="#6f6f6f"><rect x="10" y="12" width="220" height="6"/><rect x="10" y="114" width="220" height="6"/><rect x="62" y="18" width="8" height="58"/><rect x="112" y="56" width="8" height="58"/><rect x="162" y="18" width="8" height="58"/></g>${foe(c, 84, 34)}${foe(c, 134, 98)}${foe(c, 184, 34)}${path('M36 66C50 98 78 100 91 78S104 36 117 38S132 84 146 94S190 92 214 66', arrow)}${me(28, 60)}`, name);
  return wrap(sight(72, 20) + wall + b + me() + foe(c), name);
}
const plus = (x, y, c = '#f2f2f2') => `<path d="M${x - 11} ${y}h7m8 0h7M${x} ${y - 11}v7m0 8v7" stroke="${c}" stroke-width="2.5"/>`;
const body = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#2a2a2a" stroke="${c}" stroke-width="${2.6 / s}"><circle cx="0" cy="-22" r="7"/><path d="M-10-12h20l3 24h-6l-2 24h-10l-2-24h-6z" stroke-linejoin="round"/></g>`;
export function aimArt(k, c, name) {
  return wrap({
    heads: body(44, 78, 1, c) + body(196, 82, 0.8, c) + plus(120, 66) + path('M136 64 182 64', arrow),
    micro: plus(120, 66) + `<g fill="${c}"><circle cx="146" cy="56" r="5"/><circle cx="98" cy="76" r="5"/><circle cx="128" cy="92" r="5"/></g>`,
    track: body(120, 76, 1.1, c) + plus(120, 72) + path('M146 72H206', arrow) + path('M94 72H34', arrow),
    peek: '<rect x="20" y="22" width="84" height="98" fill="#6f6f6f"/>' + body(140, 82, 1.1, c) + path('M164 82H206', arrow),
    spray: `<g fill="${c}">${[[120, 104], [120, 95], [121, 84], [119, 72], [120, 60], [121, 48], [120, 38], [132, 34], [144, 36], [155, 33], [108, 35], [96, 33], [85, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2"/>`).join('')}</g>` + path('M176 40V100', arrow),
    corner: '<rect x="20" y="14" width="92" height="106" fill="#6f6f6f"/><path d="M20 58H226" stroke="#5a5a5a" stroke-dasharray="3 5"/>' + body(186, 82, 1.1, c) + plus(126, 58),
  }[k], name);
}
