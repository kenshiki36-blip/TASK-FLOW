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
  | { kind: 'sit'; mouthOpen?: boolean; groom?: number; swat?: boolean; eyeOpen?: number }
  | { kind: 'lie'; breath?: number; eyeOpen?: number }
  /** Свернулся клубочком (сон). eyeOpen 0…1 — просыпается и открывает глаза. */
  | { kind: 'curl'; breath?: number; eyeOpen?: number }
  /** Потягивается: передние лапы вперёд, попа вверх. t 0…1 — насколько вытянулся. */
  | { kind: 'stretch'; t?: number; mouthOpen?: boolean };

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
  outfit: OutfitLook | null;
  legW: number;
  legColor: string;
  tailColor: string;
  pawColor: string;
  headColor: string;
}

function ctxOf(look: CatLook, outfitId?: string | null): Ctx {
  const pointed = look.pattern === 'points';
  const legColor = pointed ? look.mark : look.coat;
  const outfit = outfitId ? OUTFIT_LOOKS[outfitId] ?? null : null;
  return {
    look,
    outfit,
    legW: look.fur === 'fluffy' ? 6.2 : look.fur === 'hairless' ? 4.6 : 5.4,
    legColor,
    tailColor: pointed ? look.mark : look.coat,
    pawColor: outfit?.boots ?? (look.pattern === 'tuxedo' ? WHITE : legColor),
    headColor: pointed ? look.mark : look.coat,
  };
}

export function catShapes(look: CatLook, pose: Pose = { kind: 'walk' }, outfit?: string | null): Shape[] {
  const ctx = ctxOf(look, outfit);
  if (pose.kind === 'sit') return sitShapes(ctx, pose);
  if (pose.kind === 'lie') return lieShapes(ctx, pose);
  if (pose.kind === 'curl') return curlShapes(ctx, pose);
  if (pose.kind === 'stretch') return stretchShapes(ctx, pose);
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

  wear(s, ctx, 'walk', bob);
  head(s, ctx, 79.5, 26.5 + bob, { mouthOpen: pose.mouthOpen });
  headwear(s, ctx, 79.5, 26.5 + bob);
  return s;
}

// ---------- Сидит (мяукает, вылизывается, бьёт лапкой) ----------

function sitShapes(ctx: Ctx, pose: { mouthOpen?: boolean; groom?: number; swat?: boolean; eyeOpen?: number }): Shape[] {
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

  wear(s, ctx, 'sit', 0);
  const hx = grooming ? 63.5 : 60.5;
  const hy = grooming ? 28 + Math.max(0, lick) * 0.8 : pose.mouthOpen ? 22.5 : 23.5;
  head(s, ctx, hx, hy, { mouthOpen: pose.mouthOpen, eyesClosed: grooming, eyeOpen: pose.eyeOpen, tongue: grooming && lick > 0.2 });
  headwear(s, ctx, hx, hy);
  if (grooming) {
    // Лапка поднята к мордочке и двигается — котик умывается.
    s.push(stroke(`M62 42 C66 41 ${r1(70 + lick)} 38 ${r1(71 + lick)} ${r1(34 + lick * 0.8)}`, legColor, legW));
    s.push(ell(71.5 + lick, 33.5 + lick * 0.8, 3, 2.3, pawColor));
  }
  return s;
}

// ---------- Лежит и спит ----------

function lieShapes(ctx: Ctx, pose: { breath?: number; eyeOpen?: number }): Shape[] {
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
  wear(s, ctx, 'lie', 0);
  const lift = (pose.eyeOpen ?? 0) * 2.5;
  head(s, ctx, 71.5, 52.5 - lift, { eyeOpen: pose.eyeOpen ?? 0 });
  headwear(s, ctx, 71.5, 52.5 - lift);
  return s;
}

// ---------- Клубочек (спит свернувшись) ----------

function curlShapes(ctx: Ctx, pose: { breath?: number; eyeOpen?: number }): Shape[] {
  const { look, pawColor } = ctx;
  const { coat, mark, fur, pattern } = look;
  const s: Shape[] = [];
  const b = Math.sin(2 * Math.PI * (pose.breath ?? 0)) * 0.6;
  const open = pose.eyeOpen ?? 0;
  s.push(ell(37, 49.5 - b * 0.4, 13, 12.5 + b * 0.4, coat)); // бедро-«спинка»
  s.push(ell(49, 50.5 - b * 0.5, 19, 12.5 + b * 0.5, coat)); // клубочек
  if (fur === 'fluffy') s.push(path('M24 46 l-2.6 2 l2.6 0.6 l-2 2.4 l3 -0.4 Z', coat));
  if (pattern === 'stripes') s.push(stroke('M34 39 q-2 4.5 -1 9.5 M42 38 q-2 5 -1 10.5 M50 38.5 q-2 5 -1 10 M58 41 q-1.5 4 -1 8', mark, 1.8));
  if (pattern === 'spots') {
    const spots: [number, number, number][] = [[32, 46, 1.5], [39, 43.5, 1.4], [46, 46, 1.6], [53, 44, 1.4], [59, 47.5, 1.3], [36, 53, 1.2], [50, 52, 1.3]];
    for (const [x, y, r] of spots) s.push(ell(x, y, r * 1.25, r, mark));
  }
  wear(s, ctx, 'curl', 0);
  // Хвост обнимает клубочек спереди, лапка под мордочкой.
  pushTail(s, ctx, 'M27 57 C21 64 38 64.5 52 63.2 C59 62.6 63 62 66 60.5');
  if (pattern === 'stripes') s.push(stroke('M38 63.6 l0.4 -2.6 M48 63.3 l0.3 -2.6', mark, 1.4));
  const hy = 53 - open * 3;
  s.push(ell(73.5, 60.6, 3.6, 2, pawColor));
  head(s, ctx, 66.5, hy, { eyeOpen: open });
  headwear(s, ctx, 66.5, hy);
  return s;
}

// ---------- Потягивается ----------

function stretchShapes(ctx: Ctx, pose: { t?: number; mouthOpen?: boolean }): Shape[] {
  const { look, legW, legColor, pawColor } = ctx;
  const { coat, mark, fur, pattern } = look;
  const s: Shape[] = [];
  const t = pose.t ?? 1;
  const reach = 4 + 6 * t; // насколько вытянуты передние лапы
  const low = 2 + 4 * t; // насколько опущена грудь
  const far = shade(legColor, -0.18);
  // Задние лапы прямые, попа вверху.
  s.push(stroke('M34 40 C34.5 47 35 54 35.5 61', far, legW));
  s.push(ell(36.5, 61.8, 3.4, 1.9, shade(pawColor, -0.18)));
  // Дальняя передняя лапа вытянута по полу.
  s.push(stroke(`M62 ${r1(46 + low)} C68 ${r1(55 + low * 0.3)} ${r1(74 + reach)} 60.5 ${r1(80 + reach)} 61`, far, legW));
  s.push(ell(81 + reach, 61.6, 3.4, 1.9, shade(pawColor, -0.18)));
  pushTail(s, ctx, `M23 33 C17 26 ${r1(17 + t)} 15 ${r1(23 + t * 2)} 10`);
  s.push(
    path(
      `M20 37 C23 29 33 28.5 43 32.5 C53 37 ${r1(60)} ${r1(41 + low)} ${r1(69)} ${r1(43 + low)} L${r1(72)} ${r1(52 + low * 0.4)} C${r1(64)} ${r1(54 + low * 0.3)} 56 51 48 48.5 C38 46 30 46.5 24.5 45 C20 43 18.5 40 20 37 Z`,
      coat,
    ),
  );
  s.push(ell(27.5, 38.5, 7.5, 8.5, coat));
  s.push(stroke('M26 41 C25.5 48 25 54 24.5 61', legColor, legW + 0.6));
  s.push(ell(25, 61.6, 3.6, 2, pawColor));
  s.push(stroke(`M66 ${r1(48 + low)} C72 ${r1(56 + low * 0.3)} ${r1(78 + reach)} 61 ${r1(85 + reach)} 61.3`, legColor, legW + 0.2));
  s.push(ell(86 + reach, 61.8, 3.6, 2, pawColor));
  if (pattern === 'stripes') s.push(stroke('M32 30.5 q-1 4.5 0.5 8.5 M39 31 q-1 5 0.5 9.5 M46 34 q-1 5 0.5 9 M53 38 q-1 4 0.3 8', mark, 1.8));
  if (pattern === 'spots') {
    const spots: [number, number, number][] = [[30, 34, 1.6], [37, 33, 1.5], [44, 37, 1.7], [51, 40, 1.4], [58, 44, 1.4], [40, 43, 1.3], [33, 41, 1.2]];
    for (const [x, y, r] of spots) s.push(ell(x, y, r * 1.25, r, mark));
  }
  if (fur === 'fluffy') s.push(path('M68 44 C73 47 74 52 71 56 C68 53 67 48 68 44 Z', shade(coat, 0.14)));
  if (pattern === 'tuxedo') s.push(path('M68 45 C72 48 73 52 71 56 C68 53 67 49 68 45 Z', WHITE));
  wear(s, ctx, 'stretch', 0);
  const hx = 76;
  const hy = 44 + low * 0.6;
  head(s, ctx, hx, hy, { mouthOpen: pose.mouthOpen, eyesClosed: !!pose.mouthOpen });
  headwear(s, ctx, hx, hy);
  return s;
}

// ---------- Общие части ----------

function pushTail(s: Shape[], ctx: Ctx, d: string) {
  const { fur } = ctx.look;
  const w = fur === 'fluffy' ? 7.5 : fur === 'hairless' ? 3.2 : 5;
  s.push(stroke(d, ctx.tailColor, w));
}

function head(s: Shape[], ctx: Ctx, hx: number, hy: number, o: { eyesClosed?: boolean; eyeOpen?: number; mouthOpen?: boolean; tongue?: boolean }) {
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
  if (pattern === 'points' && !ctx.outfit) s.push(ell(hx - 3, hy + 7.5, 3.8, 3, coat));
  if (pattern === 'stripes') s.push(stroke(`M${r1(hx - 1)} ${r1(hy - 5.6)} l0.4 2.6 M${r1(hx + 1.4)} ${r1(hy - 5.4)} l-0.2 2.4 M${r1(hx - 5.2)} ${r1(hy - 0.5)} l2.4 0.6`, mark, 1.1));
  if (pattern === 'tuxedo') s.push(ell(hx + 4.6, hy + 3.8, 2.6, 1.6, WHITE));
  const dark = isDark(headColor);
  const open = o.eyesClosed ? 0 : o.eyeOpen ?? 1;
  if (open < 0.15) {
    s.push(stroke(`M${r1(hx + 1.2)} ${r1(hy - 0.6)} q1.4 1.3 2.8 0`, dark ? '#BDB8CC' : '#2A2433', 0.7));
  } else {
    // Глаз приоткрыт: ниже и уже, сверху «веко» цвета головы.
    const ry = 1.25 * open;
    const cy = hy - 0.6 + (1 - open) * 0.5;
    s.push(ell(hx + 2.6, cy, 1.5, ry, eye));
    s.push(ell(hx + 3, cy, 0.45, Math.max(0.2, 1.05 * open), '#121016'));
    if (open < 1) s.push(stroke(`M${r1(hx + 1.1)} ${r1(cy - ry + 0.1)} h3`, dark ? '#BDB8CC' : '#2A2433', 0.5));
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

// ---------- Одежда ----------

export interface OutfitLook {
  /** Цвет ткани (null — без одежды на теле, только головной убор). */
  cloth: string | null;
  /** Отделка: снежинки, пуговицы, нашивка, мех, сердечки, звёзды. */
  decor: 'snow' | 'buttons' | 'patch' | 'fluff' | 'hearts' | 'stars' | 'none';
  decorColor: string;
  /** Головной убор. */
  head: 'helmet' | 'toque' | 'hood' | 'pharaoh' | 'santa' | 'witch' | 'wreath' | null;
  hoodColor?: string;
  /** Комбинезон закрывает и заднюю часть тела. */
  full?: boolean;
  /** Цвет ботинок. */
  boots?: string;
  /** Воротник: высокий (свитер), шарфик (повар), ожерелье (фараон). */
  collar?: 'turtle' | 'scarf' | 'usekh';
  collarColor?: string;
}

export const OUTFIT_LOOKS: Record<string, OutfitLook> = {
  astronaut: { cloth: '#E8ECF4', decor: 'patch', decorColor: '#8B5CF6', head: 'helmet', full: true, boots: '#9CA3AF' },
  chef: { cloth: '#FFFFFF', decor: 'buttons', decorColor: '#9CA3AF', head: 'toque', collar: 'scarf', collarColor: '#EF4444' },
  sweater: { cloth: '#1E2A5A', decor: 'snow', decorColor: '#FFFFFF', head: null, collar: 'turtle', collarColor: '#1A244E' },
  winter: { cloth: '#1F3A5F', decor: 'none', decorColor: '#1F3A5F', head: 'hood', hoodColor: '#1F3A5F', full: true, boots: '#2563EB' },
  fluffy: { cloth: '#F4F4F6', decor: 'fluff', decorColor: '#FFFFFF', head: 'hood', hoodColor: '#F4F4F6' },
  pharaoh: { cloth: '#F3E3B5', decor: 'none', decorColor: '#D4A017', head: 'pharaoh', collar: 'usekh', collarColor: '#D4A017' },
  // Сезонные
  santa: { cloth: '#DC2626', decor: 'fluff', decorColor: '#FFFFFF', head: 'santa' },
  witch: { cloth: '#4C1D95', decor: 'stars', decorColor: '#FACC15', head: 'witch' },
  valentine: { cloth: '#F9A8D4', decor: 'hearts', decorColor: '#E11D48', head: null, collar: 'turtle', collarColor: '#F472B6' },
  flowers: { cloth: null, decor: 'none', decorColor: '#FFFFFF', head: 'wreath' },
};

type PoseKind = Pose['kind'];

const GARMENT: Record<PoseKind, { torso: (b: number) => string; full: (b: number) => Shape[]; sleeve: Shape; collar: [number, number]; decor: [number, number][] }> = {
  walk: {
    torso: (b) =>
      `M42 ${29 + b} C50 ${29.3 + b} 58 ${29.8 + b} 64 ${29 + b} C68 ${28 + b} 71 ${26.5 + b} 73.5 ${25 + b} L79.5 29.5 C80 36 77.5 42 74 46 C67 48.5 59 47.8 51 47.8 C46 47.8 43.5 46 42.5 42.5 C41.5 38 41 33 42 ${29 + b} Z`,
    full: (b) => [
      path(`M22 ${31 + b} C30 ${27.5 + b} 40 ${28 + b} 46 ${28.6 + b} L46 47.6 C40 48.4 31 48.5 24 45 C19 42 18.5 34.5 22 ${31 + b} Z`, ''),
      ell(26.5, 38 + b, 7.5, 8.5, ''),
    ],
    sleeve: ell(69, 37, 6.8, 8.3, ''),
    collar: [75.5, 30],
    decor: [[52, 37], [62, 41], [69, 34], [47, 43]],
  },
  sit: {
    torso: () => 'M46 33 C49 29 53 27 57 26.5 C62 25.5 66.5 31 65 42 C64 48 62 53 59.5 56 C54 55.5 49 52 47 47 C45.5 42 45 37 46 33 Z',
    full: () => [ell(41, 50.5, 12.5, 11.5, ''), path('M32 58 C30 50 36 42 46 36 L48 56 L37 62.5 C34 62 32.5 60.5 32 58 Z', '')],
    sleeve: ell(62.5, 44, 4.4, 6.2, ''),
    collar: [58.5, 30.5],
    decor: [[52, 40], [57, 33], [59, 48], [50, 47]],
  },
  lie: {
    torso: () => 'M43 47.2 C50 46.4 58 46.6 64 48.5 C69 50.5 70.5 56 67 61 C60 62.6 50 62.6 43 62 C40 58 40 51 43 47.2 Z',
    full: () => [ell(36, 54.5, 14, 8.2, ''), ell(31, 54, 10, 8, '')],
    sleeve: ell(64, 59.5, 5, 3.4, ''),
    collar: [66, 55],
    decor: [[48, 54], [56, 51], [61, 56], [52, 58]],
  },
  curl: {
    torso: () => 'M46 39 C54 38.5 62 41 66 46 C69 51 68 57 64 60 C58 62.6 51 62.6 46 62 C42 56 42 45 46 39 Z',
    full: () => [ell(35, 50.5, 13, 11, ''), ell(40, 52, 14, 10.5, '')],
    sleeve: ell(73, 60.4, 3.2, 1.8, ''),
    collar: [63, 55],
    decor: [[50, 49], [57, 47], [60, 55], [52, 56]],
  },
  stretch: {
    torso: () => 'M44 33 C54 38 62 44 70 46 L72 55 C64 57 56 52 48 49 C45 48 43 46 42 43 C41 39 42 35 44 33 Z',
    full: () => [ell(27.5, 38.5, 7.5, 8.5, ''), path('M20 37 C23 29 33 28.5 44 33 L42 47 C35 46 29 46 24.5 45 C20 43 18.5 40 20 37 Z', '')],
    sleeve: ell(66.5, 52, 4.5, 3.2, ''),
    collar: [71, 48],
    decor: [[52, 41], [59, 46], [66, 50], [48, 45]],
  },
};

function wear(s: Shape[], ctx: Ctx, kind: PoseKind, bob: number) {
  const o = ctx.outfit;
  if (!o) return;
  if (!o.cloth) return;
  const cloth = o.cloth;
  const g = GARMENT[kind];
  const fill = (sh: Shape): Shape => ({ t: sh.t, a: { ...sh.a, fill: cloth } });
  if (o.full) for (const sh of g.full(bob)) s.push(fill(sh));
  s.push(path(g.torso(bob), cloth));
  s.push(fill(g.sleeve));
  if (o.decor === 'snow') for (const [x, y] of g.decor.slice(0, 3)) s.push(...snowflake(x, y + bob, 2.2, o.decorColor));
  if (o.decor === 'buttons') for (const [x, y] of g.decor) s.push(ell(x, y + bob, 0.9, 0.9, o.decorColor));
  if (o.decor === 'patch') {
    const [x, y] = g.decor[0];
    s.push(ell(x, y + bob, 2.6, 2.6, o.decorColor));
    s.push(ell(x, y + bob, 1, 1, '#FDE68A'));
    const [x2, y2] = g.decor[3];
    s.push(path(`M${x2 - 2} ${r1(y2 + bob - 1)} h4 v2 h-4 Z`, '#F97316'));
  }
  if (o.decor === 'fluff') for (const [x, y] of g.decor) s.push(ell(x, y + bob, 2, 1.6, o.decorColor === '#FFFFFF' && o.cloth !== '#F4F4F6' ? '#FFFFFF' : '#E4E4EA'));
  if (o.decor === 'hearts') for (const [x, y] of g.decor) s.push(heart(x, y + bob, 1.4, o.decorColor));
  if (o.decor === 'stars') for (const [x, y] of g.decor) s.push(...snowflake(x, y + bob, 1.3, o.decorColor));
  const [cx, cy] = g.collar;
  if (o.collar === 'turtle') s.push(ell(cx, cy + bob, 3.6, 4.6, o.collarColor ?? cloth));
  if (o.collar === 'scarf') {
    s.push(ell(cx, cy + bob + 1, 3.4, 3, o.collarColor ?? '#EF4444'));
    s.push(path(`M${cx} ${r1(cy + bob + 2)} l-1.5 5 l3 0 Z`, o.collarColor ?? '#EF4444'));
  }
  if (o.collar === 'usekh') {
    s.push(ell(cx, cy + bob + 1, 6, 6.5, '#D4A017'));
    s.push(ell(cx, cy + bob + 0.6, 4.7, 5.2, '#1E3A8A'));
    s.push(ell(cx, cy + bob + 0.3, 3.5, 4, '#D4A017'));
  }
}

function heart(x: number, y: number, r: number, color: string): Shape {
  return path(
    `M${r1(x)} ${r1(y + r)} C${r1(x - 2 * r)} ${r1(y - 0.2 * r)} ${r1(x - r)} ${r1(y - 1.6 * r)} ${r1(x)} ${r1(y - 0.5 * r)} C${r1(x + r)} ${r1(y - 1.6 * r)} ${r1(x + 2 * r)} ${r1(y - 0.2 * r)} ${r1(x)} ${r1(y + r)} Z`,
    color,
  );
}

function snowflake(x: number, y: number, r: number, color: string): Shape[] {
  let d = '';
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3;
    d += `M${r1(x - r * Math.cos(a))} ${r1(y - r * Math.sin(a))} L${r1(x + r * Math.cos(a))} ${r1(y + r * Math.sin(a))} `;
  }
  return [stroke(d, color, 0.6)];
}

function headwear(s: Shape[], ctx: Ctx, hx: number, hy: number) {
  const o = ctx.outfit;
  if (!o || !o.head) return;
  if (o.head === 'helmet') {
    s.push(stroke(`M${r1(hx - 3)} ${r1(hy - 10)} l-1 -4`, '#C9CED8', 0.8));
    s.push(ell(hx - 4, hy - 14.5, 1.2, 1.2, '#EF4444'));
    s.push(ell(hx + 1.6, hy + 0.8, 11, 11, 'rgba(170,210,255,0.25)', { stroke: '#E8ECF4', strokeWidth: 1.8 }));
    s.push(stroke(`M${r1(hx + 5)} ${r1(hy - 7)} q4 2.5 5 7`, 'rgba(255,255,255,0.75)', 1));
    return;
  }
  if (o.head === 'toque') {
    s.push(ell(hx - 3.2, hy - 11, 4, 3.6, '#FFFFFF'));
    s.push(ell(hx + 1.2, hy - 12.6, 4.6, 4, '#FFFFFF'));
    s.push(ell(hx + 4.4, hy - 10.2, 3.6, 3.2, '#FFFFFF'));
    s.push(path(`M${r1(hx - 6)} ${r1(hy - 4)} L${r1(hx - 6.5)} ${r1(hy - 9.5)} L${r1(hx + 6.5)} ${r1(hy - 11)} L${r1(hx + 5.5)} ${r1(hy - 5.5)} Z`, '#F4F4F6'));
    s.push(stroke(`M${r1(hx - 6.2)} ${r1(hy - 6)} L${r1(hx + 6)} ${r1(hy - 7.6)}`, '#E2E2EA', 0.8));
    return;
  }
  if (o.head === 'hood') {
    const c = o.hoodColor ?? o.cloth ?? '#FFFFFF';
    s.push(path(tri([[hx - 6, hy - 3.5], [hx - 4.5, hy - 12.5], [hx - 0.5, hy - 6]]), c));
    s.push(path(tri([[hx - 1.5, hy - 6.5], [hx + 2, hy - 12.5], [hx + 4, hy - 4.2]]), c));
    s.push(path(tri([[hx - 0.2, hy - 6.5], [hx + 1.8, hy - 10.6], [hx + 3, hy - 5.2]]), '#F9A8D4', { opacity: 0.7 }));
    s.push(
      path(
        `M${r1(hx - 7.4)} ${r1(hy + 5)} C${r1(hx - 9)} ${r1(hy - 6)} ${r1(hx - 1)} ${r1(hy - 10)} ${r1(hx + 5)} ${r1(hy - 5.8)} L${r1(hx + 3.4)} ${r1(hy - 3.2)} C${r1(hx - 1)} ${r1(hy - 6)} ${r1(hx - 4.6)} ${r1(hy - 3)} ${r1(hx - 4.4)} ${r1(hy + 5)} Z`,
        c,
      ),
    );
    return;
  }
  if (o.head === 'santa') {
    s.push(path(`M${r1(hx - 6.5)} ${r1(hy - 4)} C${r1(hx - 6)} ${r1(hy - 12)} ${r1(hx - 10)} ${r1(hy - 15)} ${r1(hx - 13)} ${r1(hy - 11)} C${r1(hx - 6)} ${r1(hy - 17)} ${r1(hx + 3)} ${r1(hy - 14)} ${r1(hx + 5.5)} ${r1(hy - 6)} Z`, '#DC2626'));
    s.push(stroke(`M${r1(hx - 7)} ${r1(hy - 4.2)} Q${r1(hx - 1)} ${r1(hy - 8)} ${r1(hx + 6)} ${r1(hy - 5.6)}`, '#FFFFFF', 2.6));
    s.push(ell(hx - 13, hy - 11, 1.9, 1.9, '#FFFFFF'));
    return;
  }
  if (o.head === 'witch') {
    s.push(ell(hx, hy - 6, 10, 1.8, '#1F1A2E'));
    s.push(path(`M${r1(hx - 5.5)} ${r1(hy - 6.5)} L${r1(hx - 3)} ${r1(hy - 21)} L${r1(hx + 1)} ${r1(hy - 17)} L${r1(hx + 5)} ${r1(hy - 7)} Z`, '#1F1A2E'));
    s.push(stroke(`M${r1(hx - 5.2)} ${r1(hy - 8.4)} L${r1(hx + 4.8)} ${r1(hy - 9)}`, '#F97316', 1.6));
    return;
  }
  if (o.head === 'wreath') {
    const flowers: [number, number, string][] = [[-6, -3.5, '#F9A8D4'], [-4.5, -6.5, '#FDE68A'], [-1.5, -8, '#FFFFFF'], [1.8, -7.6, '#F472B6'], [4.5, -5.6, '#FDE68A'], [6, -2.8, '#C4B5FD']];
    s.push(stroke(`M${r1(hx - 6.6)} ${r1(hy - 2.5)} Q${r1(hx)} ${r1(hy - 11.5)} ${r1(hx + 6.6)} ${r1(hy - 2.5)}`, '#4ADE80', 1.4));
    for (const [dx, dy, col] of flowers) {
      s.push(ell(hx + dx, hy + dy, 1.5, 1.5, col));
      s.push(ell(hx + dx, hy + dy, 0.55, 0.55, '#F59E0B'));
    }
    return;
  }
  if (o.head === 'pharaoh') {
    s.push(
      path(
        `M${r1(hx - 7)} ${r1(hy + 7)} C${r1(hx - 9)} ${r1(hy - 6)} ${r1(hx - 1)} ${r1(hy - 10)} ${r1(hx + 5)} ${r1(hy - 5.5)} L${r1(hx + 3.5)} ${r1(hy - 3)} C${r1(hx - 1)} ${r1(hy - 5.5)} ${r1(hx - 4.4)} ${r1(hy - 2.5)} ${r1(hx - 4)} ${r1(hy + 7)} Z`,
        '#111014',
      ),
    );
    s.push(stroke(`M${r1(hx - 6.8)} ${r1(hy - 3.6)} Q${r1(hx - 1)} ${r1(hy - 8.4)} ${r1(hx + 5)} ${r1(hy - 5.4)}`, '#D4A017', 1.8));
    s.push(ell(hx + 1.5, hy - 6.8, 1, 1, '#7C3AED'));
  }
}

// ---------- Домики (рисуются за спящим котиком) ----------

export interface HouseArt {
  back: Shape[];
  front: Shape[];
  /** На сколько поднять котика (лежит внутри/сверху). */
  lift: number;
}

export function houseShapes(id: string): HouseArt | null {
  switch (id) {
    case 'cushion':
      return {
        back: [ell(48, 60, 43, 8.5, '#6D28D9'), ell(48, 59, 38, 6, '#A78BFA')],
        front: [path('M5 60 C9 68.5 87 68.5 91 60 C86 65 10 65 5 60 Z', '#5B21B6')],
        lift: 2,
      };
    case 'box':
      return {
        back: [
          path('M8 42 L88 42 L90 62 L6 62 Z', '#9A6635'),
          path('M8 42 L1 33 L29 35.5 L32 42 Z', '#C8925A'),
          path('M88 42 L97 33 L70 35.5 L66 42 Z', '#B9824B'),
        ],
        front: [path('M4 55 L92 55 L90 66 L6 66 Z', '#C8925A'), stroke('M40 55 v11', '#E9C79A', 3)],
        lift: 4,
      };
    case 'house':
      return {
        back: [
          path('M13 30 L87 30 L87 63 L13 63 Z', '#F59E0B'),
          path('M7 33 L50 5 L93 33 Z', '#B91C1C'),
          path('M38 63 L38 46 C38 37 62 37 62 46 L62 63 Z', '#3B1F2B'),
          path('M19 37 h10 v9 h-10 Z', '#BAE6FD'),
          path('M71 37 h10 v9 h-10 Z', '#BAE6FD'),
        ],
        front: [],
        lift: 0,
      };
    case 'igloo':
      return {
        back: [
          path('M8 63 C8 26 92 26 92 63 Z', '#E0F2FE'),
          stroke('M13 52 C30 47 70 47 87 52 M22 40 C36 35 64 35 78 40 M30 49 V40 M50 46 V36 M70 49 V40 M24 62 V53 M76 62 V53', '#BAE6FD', 1),
          path('M36 63 C36 47 64 47 64 63 Z', '#1E3A5F'),
        ],
        front: [],
        lift: 0,
      };
    case 'rocket':
      return {
        back: [
          path('M24 63 L34 44 L38 63 Z', '#EF4444'),
          path('M76 63 L66 44 L62 63 Z', '#EF4444'),
          path('M50 2 C64 14 66 34 63 63 L37 63 C34 34 36 14 50 2 Z', '#E8ECF4'),
          path('M50 2 C57 8 60 14 61.5 20 L38.5 20 C40 14 43 8 50 2 Z', '#EF4444'),
          ell(50, 31, 6, 6, '#94A3B8'),
          ell(50, 31, 4.4, 4.4, '#7DD3FC'),
        ],
        front: [],
        lift: 0,
      };
    case 'castle':
      return {
        back: [
          path('M14 26 h14 v37 h-14 Z', '#7C3AED'),
          path('M72 26 h14 v37 h-14 Z', '#7C3AED'),
          path('M12 26 h4 v-4 h4 v4 h4 v-4 h4 v4 h2 v3 h-18 Z', '#6D28D9'),
          path('M70 26 h4 v-4 h4 v4 h4 v-4 h4 v4 h2 v3 h-18 Z', '#6D28D9'),
          path('M28 36 h44 v27 h-44 Z', '#8B5CF6'),
          path('M28 36 h5 v-4 h5 v4 h6 v-4 h6 v4 h6 v-4 h6 v4 h5 v-4 h5 v4 Z', '#8B5CF6'),
          path('M41 63 L41 50 C41 43 59 43 59 50 L59 63 Z', '#2E1065'),
          stroke('M21 22 V10', '#C4B5FD', 1),
          path('M21 10 l8 2.5 l-8 2.5 Z', '#F59E0B'),
          stroke('M79 22 V10', '#C4B5FD', 1),
          path('M79 10 l8 2.5 l-8 2.5 Z', '#F59E0B'),
        ],
        front: [],
        lift: 0,
      };
    default:
      return null;
  }
}

/** Котик целиком: с одеждой и (если спит) в своём домике. */
export function sceneShapes(look: CatLook, pose: Pose = { kind: 'walk' }, outfit?: string | null, house?: string | null): Shape[] {
  const cat = catShapes(look, pose, outfit);
  const h = pose.kind === 'lie' && house ? houseShapes(house) : null;
  if (!h) return cat;
  const lifted = h.lift ? cat.map((sh) => ({ t: sh.t, a: { ...sh.a, transform: `translate(0,${-h.lift})` } })) : cat;
  return [...h.back, ...lifted, ...h.front];
}

/** Котик как строка SVG (для виджета на главном экране и предпросмотра). */
export function sceneSvg(look: CatLook, pose?: Pose, outfit?: string | null, house?: string | null, width = 100): string {
  const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
  const attr = (k: string, v: string | number): string => {
    const m = typeof v === 'string' ? /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(v) : null;
    if (!m) return `${kebab(k)}="${v}"`;
    const hex = '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
    return `${kebab(k)}="${hex}" ${kebab(k)}-opacity="${m[4]}"`;
  };
  const body = sceneShapes(look, pose, outfit, house)
    .map((sh) => `<${sh.t} ${Object.entries(sh.a).map(([k, v]) => attr(k, v)).join(' ')}/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${Math.round(width * 0.7)}" viewBox="0 0 100 70">${body}</svg>`;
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
