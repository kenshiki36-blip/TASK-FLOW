/** Рисует котиков (все породы и позы) и мышек в HTML для проверки: node scripts/preview-cats.mts <файл.html> */
import { writeFileSync } from 'node:fs';
import { catShapes, mousePixels } from '../src/lib/catArt.ts';
import type { CatLook, Pose } from '../src/lib/catArt.ts';
import { BREEDS, RARITY } from '../src/lib/cats.ts';
const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
const svg = (look: CatLook, w: number, pose?: Pose) =>
  `<svg width="${w}" height="${(w * 70) / 100}" viewBox="0 0 100 70">` +
  catShapes(look, pose).map((s) => `<${s.t} ${Object.entries(s.a).map(([k, v]) => `${kebab(k)}="${v}"`).join(' ')}/>`).join('') +
  '</svg>';
const mouse = (f: number, ci: number) =>
  `<svg width="88" height="36" viewBox="0 0 22 9" shape-rendering="crispEdges">${mousePixels(f, ci).map((p) => `<rect x="${p.x}" y="${p.y}" width="1.02" height="1.02" fill="${p.c}"/>`).join('')}</svg>`;
const box = (inner: string, label: string, sub = '', color = '#A3A1B8') =>
  `<div style="background:#131319;border:1px solid #272733;border-radius:16px;padding:6px;width:160px;text-align:center">${inner}<div style="font-weight:700;font-size:13px">${label}</div><div style="color:${color};font-size:11px">${sub}</div></div>`;
let h = '<html><body style="margin:0;background:#07070B;padding:16px;font-family:sans-serif;color:#F4F3FF"><div style="display:flex;flex-wrap:wrap;gap:10px;width:900px">';
const poses: [string, Pose][] = [
  ['идёт', { kind: 'walk', phase: 0 }], ['идёт 2', { kind: 'walk', phase: 0.5 }], ['мяукает', { kind: 'sit', mouthOpen: true }],
  ['вылизывается', { kind: 'sit', groom: 0.25 }], ['бьёт лапкой', { kind: 'sit', swat: true }], ['спит', { kind: 'lie' }],
];
for (const b of [BREEDS[0], BREEDS[3], BREEDS[4], BREEDS[6], BREEDS[9]]) for (const [n, p] of poses) h += box(svg(b.looks[0], 150, p), b.name, n);
for (let i = 0; i < 3; i++) h += box(mouse(0, i) + mouse(1, i), 'мышка ' + (i + 1));
if (process.argv[3]) for (const b of BREEDS) for (const l of b.looks) h += box(svg(l, 150), b.name, RARITY[b.rarity].label, RARITY[b.rarity].color);
writeFileSync(process.argv[2], h + '</div></body></html>');
