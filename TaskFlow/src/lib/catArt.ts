/**
 * Рисунок кошки в стиле силуэта: идёт вправо, хвост трубой.
 * Функция возвращает список фигур — их рисует и приложение (react-native-svg),
 * и скрипт предпросмотра. Холст 100×70.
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

export interface Shape {
  t: 'path' | 'ellipse' | 'circle';
  a: Record<string, string | number>;
}

const path = (d: string, fill: string, extra: Record<string, string | number> = {}): Shape => ({ t: 'path', a: { d, fill, ...extra } });
const stroke = (d: string, color: string, w: number, extra: Record<string, string | number> = {}): Shape => ({
  t: 'path',
  a: { d, stroke: color, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none', ...extra },
});
const ell = (cx: number, cy: number, rx: number, ry: number, fill: string, extra: Record<string, string | number> = {}): Shape => ({
  t: 'ellipse',
  a: { cx, cy, rx, ry, fill, ...extra },
});

// Ноги: [бедро/плечо → колено → лапа].
const LEGS = {
  rearBack: 'M25 40 C22 47 18 53 14.5 60.5',
  rearFront: 'M33 43 C35 49 37 55 38.5 61',
  frontBack: 'M63 44 C61 50 58.5 56 56.5 61',
  frontFront: 'M70 43 C75 49 81 56 87.5 61',
};
const PAWS: [number, number][] = [
  [14.5, 61.3],
  [39.5, 61.8],
  [56.5, 61.8],
  [88.5, 61.8],
];
const TAIL = 'M23.5 31 C17 25 15.5 14 19 8.5 C21.5 4.5 27 4 29.5 7.5';
const BODY =
  'M22 31 C30 27.5 45 28 58 29.5 C64 29.8 68 27.5 72 24.5 L79.5 29 C80 36 77.5 42 74 46 C67 48.5 60 47.5 52 47.5 C42 48.5 31 48.5 24 45 C19 42 18.5 34.5 22 31 Z';
const HEAD_C: [number, number] = [79.5, 26.5];

export function catShapes(look: CatLook): Shape[] {
  const { coat, mark, eye, ears, fur, pattern } = look;
  const s: Shape[] = [];
  const legW = fur === 'fluffy' ? 6.2 : fur === 'hairless' ? 4.6 : 5.4;
  const pointed = pattern === 'points';
  const legColor = pointed ? mark : coat;
  const tailColor = pointed ? mark : coat;
  const pawColor = pattern === 'tuxedo' ? '#F4F1EC' : legColor;

  // Задние ноги (дальние чуть темнее для объёма).
  s.push(stroke(LEGS.rearFront, shade(legColor, -0.18), legW));
  s.push(stroke(LEGS.frontBack, shade(legColor, -0.18), legW));
  s.push(ell(PAWS[1][0], PAWS[1][1], 3.4, 1.9, shade(pawColor, -0.18)));
  s.push(ell(PAWS[2][0], PAWS[2][1], 3.4, 1.9, shade(pawColor, -0.18)));

  // Хвост.
  const tailW = fur === 'fluffy' ? 7.5 : fur === 'hairless' ? 3.2 : 5;
  s.push(stroke(TAIL, tailColor, tailW));
  if (fur === 'fluffy') s.push(stroke('M20 20 C18.5 15 19.5 10.5 22 8', shade(tailColor, 0.12), 3, { opacity: 0.6 }));
  if (pattern === 'stripes') {
    s.push(stroke('M16.8 18 l4.6 -0.8 M17.3 12.5 l4.2 0.6 M21.5 7.2 l2.2 3.2', mark, 1.6));
  }

  // Тело и ближние ноги.
  s.push(path(BODY, coat));
  s.push(ell(26.5, 38, 7.5, 8.5, coat)); // бедро
  s.push(ell(69, 37, 6.5, 8, coat)); // плечо
  s.push(stroke(LEGS.rearBack, legColor, legW + 0.6));
  s.push(stroke(LEGS.frontFront, legColor, legW + 0.2));
  s.push(ell(PAWS[0][0], PAWS[0][1], 3.6, 2, pawColor));
  s.push(ell(PAWS[3][0], PAWS[3][1], 3.6, 2, pawColor));

  if (fur === 'fluffy') {
    // Пушистая грудка, «штанишки» и шерсть на животе.
    s.push(path('M72 30 C77 33 78 40 74.5 46.5 C72 44 71 38 72 30 Z', shade(coat, 0.14)));
    s.push(path('M30 47 l2 3 l1.5 -2.6 l2 3 l1.6 -3 l2 2.6 l1.5 -3.4 Z', coat));
    s.push(path('M50 47.3 l1.8 2.8 l1.6 -2.4 l1.8 2.8 l1.5 -2.6 l1.8 2.2 l1 -3 Z', coat));
    s.push(path('M19.5 40 l-2.6 2 l2.6 0.8 l-2 2.4 l3 -0.2 Z', coat));
  }
  if (pattern === 'tuxedo') {
    s.push(path('M73 33 C77 36 77.5 42 74 46.5 C70.5 45 70 39 73 33 Z', '#F4F1EC'));
  }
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
  if (fur === 'hairless') {
    s.push(stroke('M70 30 q2 2 1 5 M66.5 30.5 q2 2.2 1 5.4 M30 33 q3 1 5 0', shade(coat, -0.2), 0.8, { opacity: 0.7 }));
  }

  // Голова.
  const [hx, hy] = HEAD_C;
  const headColor = pointed ? mark : coat;
  // Уши за головой.
  if (ears === 'fold') {
    s.push(path(`M${hx - 4.5} ${hy - 4} C${hx - 3.5} ${hy - 8.5} ${hx + 1} ${hy - 8} ${hx + 1.5} ${hy - 5} Z`, headColor));
  } else {
    const big = ears === 'big';
    const h = big ? 13 : 9.5;
    const back: [number, number][] = [
      [hx - 5.5, hy - 3],
      [hx - 3.4, hy - h],
      [hx + 0.2, hy - 5],
    ];
    const front: [number, number][] = [
      [hx - 1.2, hy - 5.2],
      [hx + 1.8, hy - h + 0.5],
      [hx + 3.6, hy - 3.6],
    ];
    s.push(path(tri(back), shade(headColor, -0.12)));
    s.push(path(tri(front), headColor));
    const inner = fur === 'hairless' ? shade(coat, -0.12) : '#E9A3B5';
    s.push(path(tri(shrink(front, 0.45)), inner, { opacity: 0.75 }));
    if (ears === 'tufted') {
      s.push(stroke(`M${front[1][0]} ${front[1][1]} l0.6 -3.4 M${back[1][0]} ${back[1][1]} l0.2 -3`, headColor, 1));
    }
  }
  s.push(ell(hx, hy, 6.6, 6.2, headColor));
  s.push(ell(hx + 4.8, hy + 2.6, 3.4, 2.7, headColor)); // морда
  s.push(ell(hx - 1, hy + 4.6, 4.2, 2.6, headColor)); // щёки/шея
  if (fur === 'fluffy') {
    s.push(path(`M${hx - 5} ${hy + 3} l-2.8 2.2 l2.8 0.6 l-1.6 2.6 l3 -0.8 Z`, headColor)); // «баки»
  }
  if (pattern === 'points') {
    // Светлая шея у колор-пойнтов.
    s.push(ell(hx - 3, hy + 7.5, 3.8, 3, coat));
  }
  if (pattern === 'stripes') {
    s.push(stroke(`M${hx - 1} ${hy - 5.6} l0.4 2.6 M${hx + 1.4} ${hy - 5.4} l-0.2 2.4 M${hx - 5.2} ${hy - 0.5} l2.4 0.6`, mark, 1.1));
  }
  if (pattern === 'tuxedo') {
    s.push(ell(hx + 4.6, hy + 3.8, 2.6, 1.6, '#F4F1EC'));
  }
  // Глаз, нос, усы.
  s.push(ell(hx + 2.6, hy - 0.6, 1.5, 1.25, eye));
  s.push(ell(hx + 3, hy - 0.6, 0.45, 1.05, '#121016'));
  s.push(ell(hx + 8, hy + 1.6, 0.8, 0.6, fur === 'hairless' ? shade(coat, -0.3) : '#D9849A'));
  const whisker = isDark(headColor) ? 'rgba(255,255,255,0.55)' : 'rgba(30,25,35,0.45)';
  if (fur !== 'hairless') s.push(stroke(`M${hx + 6} ${hy + 3.2} l6 -0.8 M${hx + 6} ${hy + 3.8} l5.6 1`, whisker, 0.35));
  return s;
}

function tri(p: [number, number][]): string {
  return `M${p[0][0]} ${p[0][1]} L${p[1][0]} ${p[1][1]} L${p[2][0]} ${p[2][1]} Z`;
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
