/**
 * Рисунок кошки в стиле силуэта (по эскизу Ермырзы).
 * Позы: идёт (с фазой шага для анимации), сидит, лежит.
 * Функция возвращает список фигур — их рисует и приложение (react-native-svg),
 * и скрипт предпросмотра. Холст 100×70, кошка смотрит вправо, «пол» на y≈62.
 */

export type Ears = 'normal' | 'fold' | 'big' | 'tufted';
export type Fur = 'short' | 'fluffy' | 'hairless';
export type Pattern = 'none' | 'stripes' | 'spots' | 'points' | 'tuxedo';

export interface CatLook {
  coat: string;
  /** Цвет рисунка шерсти (полоски, пятна, тёмные «маски»). */
  mark: string;
  eye: string;
  ears: Ears;
  fur: Fur;
  pattern: Pattern;
}

export type Pose =
  | { kind: 'walk'; phase?: number; mouthOpen?: boolean }
  | { kind: 'sit'; mouthOpen?: boolean; groom?: number; swat?: boolean }
  | { kind: 'lie'; breath?: number };

export interface Shape {
  t: 'path' | 'ellipse' | 'circle';
  a: Record<string, string | number>;
}

const WHITE = '#F4F1EC';
const path = (d: string, fill: string, extra: Record<string, string | number> = {}): Shape => ({ t: 'path', a: { d, fill, ...extra } });
const stroke = (d: string, color: string, w: number, extra: Record<string, string | number> = {}): Shape => ({
  t: 'path',
  a: { d, stroke: color, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none', ...extra },
});
const ell = (cx: number, cy: number, rx: number, ry: number, fill: string, extra: Record<string, string | number> = {}): Shape => ({
  t: 'ellipse',
  a: { cx: r1(cx), cy: r1(cy), rx, ry, fill, ...extra },
});
const r1 = (v: number) => Math.round(v * 10) / 10;

interface Ctx {
  look: CatLook;
  legW: number;
  legColor: string;
  tailColor: string;
  pawColor: string;
  headColor: string;
}

function ctxOf(look: CatLook): Ctx {
  const pointed = look.pattern === 'points';
  const legColor = pointed ? look.mark : look.coat;
  return {
    look,
    legW: look.fur === 'fluffy' ? 6.2 : look.fur === 'hairless' ? 4.6 : 5.4,
    legColor,
    tailColor: pointed ? look.mark : look.coat,
    pawColor: look.pattern === 'tuxedo' ? WHITE : legColor,
    headColor: pointed ? look.mark : look.coat,
  };
}

export function catShapes(look: CatLook, pose: Pose = { kind: 'walk' }): Shape[] {
  const ctx = ctxOf(look);
  if (pose.kind === 'sit') return sitShapes(ctx, pose);
  if (pose.kind === 'lie') return lieShapes(ctx, pose);
  return walkShapes(ctx, pose);
}

// ---------- Идёт ----------

function leg(hip: [number, number], paw: [number, number], rear: boolean): string {
  const [hx, hy] = hip;
  const [px, py] = paw;
  const k = rear ? -2 : 1;
  return `M${r1(hx)} ${r1(hy)} C${r1(hx + k)} ${r1(hy + 7)} ${r1(px - k)} ${r1(py - 6)} ${r1(px)} ${r1(py)}`;
}

function walkShapes(ctx: Ctx, pose: { phase?: number; mouthOpen?: boolean }): Shape[] {
  const { look, legW, legColor, tailColor, pawColor } = ctx;
  const { coat, mark, fur, pattern } = look;
  const s: Shape[] = [];
  // Фаза 0.25 — широкий шаг, как на эскизе (статичная картинка).
  const th = 2 * Math.PI * (pose.phase ?? 0.25);
  const sin = Math.sin(th);
  const cos = Math.cos(th);
  const lift = (v: number) => 61 - 3 * Math.max(0, v);
  const nearRear: [number, number] = [24 - 10 * sin, lift(-cos)];
  const farRear: [number, number] = [32 + 7 * sin, lift(cos)];
  const farFront: [number, number] = [64 - 7.5 * sin, lift(-cos)];
  const nearFront: [number, number] = [77 + 10 * sin, lift(cos)];
  const bob = pose.phase === undefined ? 0 : Math.abs(cos) * 0.8;

  const far = shade(legColor, -0.18);
  s.push(stroke(leg([33, 43], farRear, true), far, legW));
  s.push(stroke(leg([63, 44], farFront, false), far, legW));
  s.push(ell(farRear[0] + 1, farRear[1] + 0.6, 3.4, 1.9, shade(pawColor, -0.18)));
  s.push(ell(farFront[0], farFront[1] + 0.8, 3.4, 1.9, shade(pawColor, -0.18)));

  const wag = pose.phase === undefined ? 0 : Math.sin(th * 0.5) * 2.5;
  const tail = `M23.5 31 C17 25 ${r1(15.5 + wag * 0.4)} 14 ${r1(19 + wag)} 8.5 C${r1(21.5 + wag)} 4.5 ${r1(27 + wag)} 4 ${r1(29.5 + wag)} 7.5`;
  pushTail(s, ctx, tail);
  if (pattern === 'stripes') s.push(stroke(`M16.8 18 l4.6 -0.8 M17.3 12.5 l4.2 0.6 M${r1(21.5 + wag)} 7.2 l2.2 3.2`, mark, 1.6));

  s.push(
    path(
      `M22 ${31 + bob} C30 ${27.5 + bob} 45 ${28 + bob} 58 ${29.5 + bob} C64 ${29.8 + bob} 68 ${27.5 + bob} 72 ${24.5 + bob} L79.5 29 C80 36 77.5 42 74 46 C67 48.5 60 47.5 52 47.5 C42 48.5 31 48.5 24 45 C19 42 18.5 34.5 22 ${31 + bob} Z`,
      coat,
    ),
  );
  s.push(ell(26.5, 38 + bob, 7.5, 8.5, coat));
  s.push(ell(69, 37 + bob, 6.5, 8, coat));
  s.push(stroke(leg([25, 40], nearRear, true), legColor, legW + 0.6));
  s.push(stroke(leg([70, 43], nearFront, false), legColor, legW + 0.2));
  s.push(ell(nearRear[0], nearRear[1] + 0.3, 3.6, 2, pawColor));
  s.push(ell(nearFront[0] + 1, nearFront[1] + 0.8, 3.6, 2, pawColor));

  if (fur === 'fluffy') {
    s.push(path('M72 30 C77 33 78 40 74.5 46.5 C72 44 71 38 72 30 Z', shade(coat, 0.14)));
    s.push(path('M30 47 l2 3 l1.5 -2.6 l2 3 l1.6 -3 l2 2.6 l1.5 -3.4 Z', coat));
    s.push(path('M50 47.3 l1.8 2.8 l1.6 -2.4 l1.8 2.8 l1.5 -2.6 l1.8 2.2 l1 -3 Z', coat));
    s.push(path('M19.5 40 l-2.6 2 l2.6 0.8 l-2 2.4 l3 -0.2 Z', coat));
  }
  if (pattern === 'tuxedo') s.push(path('M73 33 C77 36 77.5 42 74 46.5 C70.5 45 70 39 73 33 Z', WHITE));
  if (pattern === 'stripes') {
    s.push(stroke('M34 29 q-1.5 5 0.5 9 M41 28.8 q-1.5 5.5 0.5 10 M48 29.2 q-1.5 5 0.5 9.5 M55 29.6 q-1.5 4.5 0.3 8.5 M29 30.5 q-1.5 4 0 7.5', mark, 1.8));
  }
  if (pattern === 'spots') {
    const spots: [number, number, number][] = [
      [30, 34, 1.7], [37, 32, 1.5], [43, 35, 1.8], [50, 32, 1.5], [56, 35, 1.7], [62, 32.5, 1.4],
      [34, 40, 1.4], [46, 41, 1.6], [58, 41, 1.4], [26, 37, 1.3], [66, 38, 1.3], [40, 44.5, 1.1], [52, 44.5, 1.2],
    ];
    for (const [x, y, r] of spots) s.push(ell(x, y, r * 1.25, r, mark));
  }
  if (fur === 'hairless') s.push(stroke('M70 30 q2 2 1 5 M66.5 30.5 q2 2.2 1 5.4 M30 33 q3 1 5 0', shade(coat, -0.2), 0.8, { opacity: 0.7 }));

  head(s, ctx, 79.5, 26.5 + bob, { mouthOpen: pose.mouthOpen });
  return s;
}

// ---------- Сидит (мяукает, вылизывается, бьёт лапкой) ----------

function sitShapes(ctx: Ctx, pose: { mouthOpen?: boolean; groom?: number; swat?: boolean }): Shape[] {
  const { look, legW, legColor, pawColor } = ctx;
  const { coat, mark, fur, pattern } = look;
  const s: Shape[] = [];
  const grooming = pose.groom !== undefined;
  const lick = grooming ? Math.sin(2 * Math.PI * (pose.groom ?? 0)) : 0;

  pushTail(s, ctx, 'M36 61 C24 63.5 15 61 16.5 53.5');
  // Дальняя передняя лапа.
  s.push(stroke('M57 42 C57.5 50 57 56 56.5 61', shade(legColor, -0.18), legW));
  s.push(ell(57.5, 61.8, 3.4, 1.9, shade(pawColor, -0.18)));
  // Туловище и бедро.
  s.push(path('M32 58 C29 44 40 30 55 26.5 C62 25.5 67 31 65 42 C63.5 50 61 57 55 61.5 L37 62.5 C34 62 32.5 60.5 32 58 Z', coat));
  s.push(ell(41, 50.5, 12.5, 11.5, coat));
  s.push(ell(58, 31, 6, 6.5, coat)); // шея
  s.push(ell(47, 61.8, 5.2, 2.1, pawColor));
  // Ближняя передняя лапа: стоит, поднята к мордочке (умывание) или бьёт вперёд.
  if (grooming) {
    // лапа рисуется после головы (см. ниже)
  } else if (pose.swat) {
    s.push(stroke('M62 41 C68 42 74 46 80 52', legColor, legW));
    s.push(ell(81, 53, 3.4, 2.2, pawColor));
  } else {
    s.push(stroke('M62 41 C62.5 49 63 55 63.5 61', legColor, legW + 0.2));
    s.push(ell(64.5, 61.8, 3.6, 2, pawColor));
  }

  if (fur === 'fluffy') {
    s.push(path('M60 28 C67 31 67 40 63 47 C59 43 58 35 60 28 Z', shade(coat, 0.14)));
    s.push(path('M29.5 50 l-2.6 2 l2.6 0.8 l-2 2.4 l3 -0.2 Z', coat));
  }
  if (pattern === 'tuxedo') s.push(path('M60.5 30 C65.5 33 65.5 41 62 47 C58.5 43 58 36 60.5 30 Z', WHITE));
  if (pattern === 'stripes') s.push(stroke('M34 44 q4 1.5 3.5 7 M40 40 q4.5 1.5 4 8.5 M47 37 q4 1.5 3.5 7.5 M50 31 q3 1 3 6', mark, 1.8));
  if (pattern === 'spots') {
    const spots: [number, number, number][] = [[36, 46, 1.6], [42, 42, 1.5], [47, 47, 1.7], [38, 53, 1.4], [44, 55, 1.3], [50, 36, 1.4], [54, 42, 1.3], [33, 51, 1.2]];
    for (const [x, y, r] of spots) s.push(ell(x, y, r * 1.25, r, mark));
  }

  const hx = grooming ? 63.5 : 60.5;
  const hy = grooming ? 28 + Math.max(0, lick) * 0.8 : pose.mouthOpen ? 22.5 : 23.5;
  head(s, ctx, hx, hy, { mouthOpen: pose.mouthOpen, eyesClosed: grooming, tongue: grooming && lick > 0.2 });
  if (grooming) {
    // Лапка поднята к мордочке и двигается — котик умывается.
    s.push(stroke(`M62 42 C66 41 ${r1(70 + lick)} 38 ${r1(71 + lick)} ${r1(34 + lick * 0.8)}`, legColor, legW));
    s.push(ell(71.5 + lick, 33.5 + lick * 0.8, 3, 2.3, pawColor));
  }
  return s;
}

// ---------- Лежит и спит ----------

function lieShapes(ctx: Ctx, pose: { breath?: number }): Shape[] {
  const { look, legW, legColor, pawColor } = ctx;
  const { coat, mark, fur, pattern } = look;
  const s: Shape[] = [];
  const b = Math.sin(2 * Math.PI * (pose.breath ?? 0)) * 0.7; // дыхание

  pushTail(s, ctx, 'M27 60.5 C15 63 10.5 58 15 53.5');
  s.push(ell(47, 54.5 - b * 0.5, 24, 8.2 + b * 0.5, coat));
  s.push(ell(31, 54, 10, 8, coat));
  s.push(ell(38, 61.6, 5.5, 1.9, pawColor));
  s.push(stroke('M62 59.5 C68 61 74 61.5 79 61.5', legColor, legW));
  s.push(ell(80.5, 61.5, 3.6, 2, pawColor));
  if (fur === 'fluffy') s.push(path('M22 50 l-2.4 2 l2.6 0.6 l-1.8 2.4 l3 -0.4 Z', coat));
  if (pattern === 'stripes') s.push(stroke('M37 47.5 q-1 3.5 0 6.5 M44 46.6 q-1 3.5 0 6.8 M51 46.5 q-1 3.5 0 6.8 M58 47.2 q-1 3 0 6', mark, 1.8));
  if (pattern === 'spots') {
    const spots: [number, number, number][] = [[33, 51, 1.5], [40, 49.5, 1.4], [47, 51, 1.6], [54, 49.5, 1.4], [60, 52, 1.3], [37, 56.5, 1.2], [51, 56.5, 1.3]];
    for (const [x, y, r] of spots) s.push(ell(x, y, r * 1.25, r, mark));
  }
  head(s, ctx, 71.5, 52.5, { eyesClosed: true });
  return s;
}

// ---------- Общие части ----------

function pushTail(s: Shape[], ctx: Ctx, d: string) {
  const { fur } = ctx.look;
  const w = fur === 'fluffy' ? 7.5 : fur === 'hairless' ? 3.2 : 5;
  s.push(stroke(d, ctx.tailColor, w));
}

function head(s: Shape[], ctx: Ctx, hx: number, hy: number, o: { eyesClosed?: boolean; mouthOpen?: boolean; tongue?: boolean }) {
  const { look, headColor } = ctx;
  const { coat, eye, ears, fur, pattern, mark } = look;
  if (ears === 'fold') {
    s.push(path(`M${r1(hx - 4.5)} ${r1(hy - 4)} C${r1(hx - 3.5)} ${r1(hy - 8.5)} ${r1(hx + 1)} ${r1(hy - 8)} ${r1(hx + 1.5)} ${r1(hy - 5)} Z`, headColor));
  } else {
    const h = ears === 'big' ? 13 : 9.5;
    const back: [number, number][] = [[hx - 5.5, hy - 3], [hx - 3.4, hy - h], [hx + 0.2, hy - 5]];
    const front: [number, number][] = [[hx - 1.2, hy - 5.2], [hx + 1.8, hy - h + 0.5], [hx + 3.6, hy - 3.6]];
    s.push(path(tri(back), shade(headColor, -0.12)));
    s.push(path(tri(front), headColor));
    s.push(path(tri(shrink(front, 0.45)), fur === 'hairless' ? shade(coat, -0.12) : '#E9A3B5', { opacity: 0.75 }));
    if (ears === 'tufted') s.push(stroke(`M${r1(front[1][0])} ${r1(front[1][1])} l0.6 -3.4 M${r1(back[1][0])} ${r1(back[1][1])} l0.2 -3`, headColor, 1));
  }
  s.push(ell(hx, hy, 6.6, 6.2, headColor));
  s.push(ell(hx + 4.8, hy + 2.6, 3.4, 2.7, headColor));
  s.push(ell(hx - 1, hy + 4.6, 4.2, 2.6, headColor));
  if (fur === 'fluffy') s.push(path(`M${r1(hx - 5)} ${r1(hy + 3)} l-2.8 2.2 l2.8 0.6 l-1.6 2.6 l3 -0.8 Z`, headColor));
  if (pattern === 'points') s.push(ell(hx - 3, hy + 7.5, 3.8, 3, coat));
  if (pattern === 'stripes') s.push(stroke(`M${r1(hx - 1)} ${r1(hy - 5.6)} l0.4 2.6 M${r1(hx + 1.4)} ${r1(hy - 5.4)} l-0.2 2.4 M${r1(hx - 5.2)} ${r1(hy - 0.5)} l2.4 0.6`, mark, 1.1));
  if (pattern === 'tuxedo') s.push(ell(hx + 4.6, hy + 3.8, 2.6, 1.6, WHITE));
  const dark = isDark(headColor);
  if (o.eyesClosed) {
    s.push(stroke(`M${r1(hx + 1.2)} ${r1(hy - 0.6)} q1.4 1.3 2.8 0`, dark ? '#BDB8CC' : '#2A2433', 0.7));
  } else {
    s.push(ell(hx + 2.6, hy - 0.6, 1.5, 1.25, eye));
    s.push(ell(hx + 3, hy - 0.6, 0.45, 1.05, '#121016'));
  }
  s.push(ell(hx + 8, hy + 1.6, 0.8, 0.6, fur === 'hairless' ? shade(coat, -0.3) : '#D9849A'));
  if (o.mouthOpen) {
    s.push(ell(hx + 6.4, hy + 4.2, 1.5, 1.4, '#3B1F2B'));
    s.push(ell(hx + 6.4, hy + 4.9, 0.9, 0.6, '#F472B6'));
  }
  if (o.tongue) s.push(ell(hx + 8, hy + 3.6, 1.1, 0.7, '#F472B6'));
  const whisker = dark ? 'rgba(255,255,255,0.55)' : 'rgba(30,25,35,0.45)';
  if (fur !== 'hairless') s.push(stroke(`M${r1(hx + 6)} ${r1(hy + 3.2)} l6 -0.8 M${r1(hx + 6)} ${r1(hy + 3.8)} l5.6 1`, whisker, 0.35));
}

function tri(p: [number, number][]): string {
  return `M${r1(p[0][0])} ${r1(p[0][1])} L${r1(p[1][0])} ${r1(p[1][1])} L${r1(p[2][0])} ${r1(p[2][1])} Z`;
}

function shrink(p: [number, number][], k: number): [number, number][] {
  const cx = (p[0][0] + p[1][0] + p[2][0]) / 3;
  const cy = (p[0][1] + p[1][1] + p[2][1]) / 3;
  return p.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k + 0.6]);
}

/** Осветлить (k>0) или затемнить (k<0) цвет #RRGGBB. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)));
  return '#' + ch.map((v) => v.toString(16).padStart(2, '0')).join('');
}

function isDark(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 90;
}

// ---------- Пиксельная мышка (свой рисунок) ----------

/** Цвета мышки: тело, светлое брюшко, контур. */
export const MOUSE_COLORS: { body: string; belly: string; line: string }[] = [
  { body: '#9A9AA6', belly: '#CFCFD8', line: '#3A3A44' },
  { body: '#EDEDF2', belly: '#FFFFFF', line: '#6B6B78' },
  { body: '#8A6A50', belly: '#B89878', line: '#3A2A1E' },
];

// o — контур, b — тело, l — брюшко, e — ухо, k — глаз, n — нос, t — хвост, f — лапки.
const MOUSE_FRAMES = [
  [
    '...............oo.....',
    '..............oeeo....',
    '.........oooooooeeo...',
    '.......oobbbbbbbbboo..',
    '......obbbbbbbbbbbkbo.',
    '..tttttobbbbbbbbbbbbbn',
    '.t....obllllllllbbboo.',
    't......oofoooofooo....',
    '.......f.....f........',
  ],
  [
    '...............oo.....',
    '..............oeeo....',
    '.........oooooooeeo...',
    '.......oobbbbbbbbboo..',
    '......obbbbbbbbbbbkbo.',
    '.ttttttobbbbbbbbbbbbbn',
    't.....obllllllllbbboo.',
    '.......ooofooooofoo...',
    '.........f.....f......',
  ],
];

export interface Pixel {
  x: number;
  y: number;
  c: string;
}

/** Пиксели мышки для кадра 0/1. Размер сетки 22×9. */
export function mousePixels(frame: number, colorIndex = 0): Pixel[] {
  const col = MOUSE_COLORS[colorIndex % MOUSE_COLORS.length];
  const map: Record<string, string> = { o: col.line, b: col.body, l: col.belly, e: '#F3A7B5', k: '#111111', n: '#F3A7B5', t: '#E8A0A8', f: '#E8A0A8' };
  const out: Pixel[] = [];
  MOUSE_FRAMES[frame % 2].forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (map[ch]) out.push({ x, y, c: map[ch] });
    });
  });
  return out;
}
