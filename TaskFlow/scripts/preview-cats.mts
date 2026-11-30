/** Рисует всех котиков в HTML для проверки внешнего вида: node scripts/preview-cats.mts <файл.html> */
import { writeFileSync } from 'node:fs';
import { catShapes } from '../src/lib/catArt.ts';
import { BREEDS, RARITY } from '../src/lib/cats.ts';
const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
const svg = (look: any, w: number) =>
  `<svg width="${w}" height="${(w * 70) / 100}" viewBox="0 0 100 70">` +
  catShapes(look).map((s) => `<${s.t} ${Object.entries(s.a).map(([k, v]) => `${kebab(k)}="${v}"`).join(' ')}/>`).join('') +
  '</svg>';
let h = '<html><body style="margin:0;background:#07070B;padding:16px;font-family:sans-serif;color:#F4F3FF"><div style="display:flex;flex-wrap:wrap;gap:10px;width:900px">';
for (const b of BREEDS) for (const l of b.looks)
  h += `<div style="background:#131319;border:1px solid #272733;border-radius:16px;padding:6px;width:160px;text-align:center">${svg(l, 150)}<div style="font-weight:700;font-size:13px">${b.name}</div><div style="color:${RARITY[b.rarity].color};font-size:11px">${RARITY[b.rarity].label}</div></div>`;
h += `<div style="background:#131319;border-radius:16px;padding:6px;width:160px;text-align:center">${svg({ coat: '#000000', mark: '#000000', eye: '#000000', ears: 'normal', fur: 'short', pattern: 'none' }, 150)}<div>силуэт</div></div>`;
writeFileSync(process.argv[2], h + '</div></body></html>');
