/**
 * The picture postcard at the end of a week in town: the canal in the evening, with whatever you left behind in it.
 * Which things are on it is in the story's text (`card:` under an ending); here is only how each is drawn.
 */
export function postcard(on: ReadonlySet<string>): string {
  const r = (x: number, y: number, w: number, h: number, fill: string, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
  const c = (x: number, y: number, rad: number, fill: string, more = '') => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${fill}" ${more}/>`;
  const p = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
  const line = (d: string, stroke: string, w = 1.5) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
  const house = (x: number, w: number, top: number, wall: string, roof: string, lit: readonly number[]) => `${r(x, top, w, 150 - top, wall)}${p(`M${x - 4} ${top} L${x + w / 2} ${top - 20} L${x + w + 4} ${top} Z`, roof)}${[0, 1].map((k) => r(x + w * (0.2 + k * 0.38), top + 12, w * 0.2, 15, lit.includes(k) ? '#ffdf8a' : '#4a4a68', 'rx="1.5"')).join('')}`;
  const person = (x: number, y: number, coat: string, hair: string, s = 1) => `${p(`M${x - 6 * s} ${y} Q${x - 6 * s} ${y - 17 * s} ${x} ${y - 17 * s} Q${x + 6 * s} ${y - 17 * s} ${x + 6 * s} ${y} Z`, coat)}${c(x, y - 21 * s, 5.4 * s, '#f2cdb0')}${p(`M${x - 5.6 * s} ${y - 21 * s} a5.6 5.6 0 0 1 ${11.2 * s} 0 q${-5.6 * s} ${-3 * s} ${-11.2 * s} 0`, hair)}`;
  const has = (id: string) => on.has(id);
  const out = [
    r(0, 0, 400, 240, 'url(#pc-sky)'), c(322, 38, 15, '#fff3cf'), ...[[40, 26], [96, 44], [158, 20], [214, 40], [262, 18], [370, 66]].map(([x, y]) => c(x!, y!, 1.3, '#fff3cf')),
    // The clock, the houses, the wall and the café.
    r(190, 44, 20, 80, '#6a5f86'), p('M186 44 L200 24 L214 44 Z', '#4d456c'), c(200, 58, 7, '#ffe9b0'), line('M200 58 L200 53 M200 58 L203 60', '#4d456c', 1.2),
    house(8, 62, 82, '#8a7a9c', '#5a4a70', has('lamp') ? [] : [1]), house(78, 60, 92, '#a08aa0', '#6a4f74', [0]), r(138, 100, 74, 50, '#cdbfb4'), r(136, 96, 78, 6, '#8f5a54'), house(214, 88, 84, '#c9a08a', '#7a4a52', [0, 1]), house(312, 74, 90, '#8f86a8', '#544a70', [1]),
    p('M216 112 h84 l5 11 h-94 Z', '#d9786a'), r(248, 124, 17, 26, '#5a3f48'),
    has('lamp') ? `${r(20, 94, 13, 15, '#a8f0bc', 'rx="1.5"')}${c(26, 101, 17, '#a8f0bc', 'opacity="0.22"')}` : '',
    // The quay and the water, with the lights lying in it.
    r(0, 150, 400, 26, '#7d7389'), r(0, 174, 400, 5, '#5f5870'), r(0, 179, 400, 61, '#3f4f7c'),
    ...[[96, 1], [236, 1], [270, 1], [352, 1], [322, 0.6]].map(([x, o]) => [186, 196, 207, 219].map((y, i) => r(x! - 9 + i * 2, y, 18 - i * 3, 2.2, '#ffdf8a', `opacity="${0.55 * o!}" rx="1"`)).join('')),
    has('door') ? `${r(161, 106, 28, 44, '#fff6e4')}${r(164, 109, 22, 41, '#4f8fc4')}${r(170, 126, 10, 3, '#e2b44a')}${c(182, 131, 1.3, '#e2b44a')}${c(175, 103, 2.4, '#ffdf8a')}${c(175, 104, 15, '#ffdf8a', 'opacity="0.2"')}` : r(170, 124, 10, 3, '#8f8378'),
    has('letter') ? `${r(154, 146, 13, 8, '#fffdf6', 'rx="1"')}${line('M154 146 l6.5 4.5 l6.5 -4.5', '#b8a890', 0.9)}` : '',
    has('jetty') ? `${r(300, 176, 13, 40, '#b98f5e')}${[182, 190, 198, 206].map((y) => r(300, y, 13, 1.2, '#7a5a38')).join('')}` : '',
    has('bunting') ? `${line('M60 118 Q200 146 340 112', '#6a5a4a', 1)}${Array.from({ length: 17 }, (_, i) => { const t = (i + 0.5) / 17, x = 60 + 280 * t, y = (1 - t) ** 2 * 118 + 2 * t * (1 - t) * 146 + t * t * 112; return p(`M${x - 4.5} ${y} h9 l-4.5 9 Z`, ['#d9506a', '#ffd166', '#5f9fd0', '#fff6e4', '#6fae6a'][i % 5]!); }).join('')}` : '',
    has('kite') ? `${line('M118 70 Q104 120 92 158', '#f4efe2', 0.8)}${p('M118 44 l13 14 l-13 20 l-13 -20 Z', '#e0605a')}${r(120, 58, 7, 6, '#ffd166')}${line('M118 78 q6 7 0 13 q-6 7 0 12', '#ffd166', 2)}` : '',
    has('awning') ? `${[0, 1, 2, 3, 4, 5].map((i) => r(14 + i * 9, 140, 9, 9, i % 2 ? '#fff6e4' : '#2a8a7a')).join('')}${line('M16 148 V170 M66 148 V170', '#b98f5e', 2.4)}${r(26, 160, 22, 10, '#b88a54')}` : '',
    has('marit') ? person(56, 171, '#2a6a5a', '#b04a2a', 0.95) : '',
    has('bench') ? `${r(330, 160, 42, 4, '#c9a06a')}${r(334, 164, 3, 8, '#8a6239')}${r(365, 164, 3, 8, '#8a6239')}` : '',
    has('albin') ? person(342, 163, '#6a7a4a', '#9a9a9a', 0.95) : '',
    has('rose') ? `${r(107, 160, 9, 9, '#c2703f')}${line('M111.5 160 V152', '#5f9a52')}${c(111.5, 150, 3.6, '#d8405a')}${p('M103 168 V153 a8.5 9 0 0 1 17 0 V168 Z', '#c8f4ec', 'opacity="0.35"')}` : '',
    has('two') ? `${person(198, 171, '#c88a5a', '#2f2f3f', 1.05)}${person(236, 171, '#e8c860', '#f4f0ea', 0.95)}` : '',
    has('table') ? `${r(208, 158, 18, 3, '#fff6e4')}${r(216, 161, 2.4, 11, '#5a5f6c')}${r(210, 153, 5, 5, '#5f9fd0', 'rx="1"')}${r(219, 153, 5, 5, '#5f9fd0', 'rx="1"')}` : '',
    has('steam') ? line('M212 150 q-3 -4 0 -7 q3 -3 0 -6 M222 150 q-3 -4 0 -7 q3 -3 0 -6', '#fffdf6', 1.2) : '',
    has('sunflower') ? `${r(72, 160, 9, 8, '#c2703f')}${line('M76.5 160 V136', '#5f9a52', 1.8)}${c(76.5, 133, 6.5, '#ffc93c')}${c(76.5, 133, 3, '#6b4226')}` : '',
    has('flies') ? [[122, 132], [140, 141], [254, 134], [290, 142], [306, 128]].map(([x, y]) => c(x!, y!, 4.5, '#ffee8a', 'opacity="0.25"') + c(x!, y!, 1.5, '#ffee8a')).join('') : '',
    has('bottle') ? `<g transform="translate(150 214) rotate(68)">${r(-3.5, -7, 7, 14, '#4fae74', 'rx="3"')}${r(-1.5, -12, 3, 6, '#4fae74')}${r(-1.6, -14, 3.2, 3, '#c9975a')}</g>` : '',
    has('cat') ? `${p('M146 172 q-1 -10 6 -10 q8 0 8 10 Z', '#e8923c')}${c(149, 160, 4.2, '#e8923c')}${p('M145.6 158 l0.6 -4.4 l3 2.4 Z M152.6 158 l-0.6 -4.4 l-3 2.4 Z', '#e8923c')}${line('M160 171 q6 0 5 -7', '#e8923c', 2.4)}` : '',
  ];
  return `<div class="st-picture" role="img" aria-label="A postcard of the canal in the evening"><svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="pc-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3f74"/><stop offset="0.45" stop-color="#8f6a96"/><stop offset="0.68" stop-color="#f0a878"/></linearGradient></defs>${out.join('')}</svg></div>`;
}
