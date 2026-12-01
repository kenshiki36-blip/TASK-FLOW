/**
 * Котики. Котики живут на задачах; за выполнение задачи котик получает
 * корм и воду. Сытость со временем падает. Из коробки-сюрприза за 100 XP
 * выпадает котик, одежда или домик (уровень при этом не падает: тратится
 * отдельный кошелёк XP). Повтор превращается в мешок корма или в украшение.
 */
import type { CatLook } from './catArt';
import type { Completion, Priority } from './types';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export const RARITY: Record<Rarity, { label: string; color: string; chance: number }> = {
  common: { label: 'Обычный', color: '#A3A1B8', chance: 55 },
  rare: { label: 'Редкий', color: '#38BDF8', chance: 28 },
  epic: { label: 'Эпический', color: '#C084FC', chance: 13 },
  legendary: { label: 'Легендарный', color: '#F59E0B', chance: 4 },
};

export interface Breed {
  id: string;
  name: string;
  rarity: Rarity;
  /** Варианты окраса; при выпадении выбирается случайный. */
  looks: CatLook[];
  /** Размер относительно обычного котика (мейн-кун крупнее). */
  size?: number;
}

const L = (coat: string, mark: string, eye: string, ears: CatLook['ears'], fur: CatLook['fur'], pattern: CatLook['pattern']): CatLook => ({
  coat,
  mark,
  eye,
  ears,
  fur,
  pattern,
});

export const BREEDS: Breed[] = [
  {
    id: 'domestic',
    name: 'Дворовый',
    rarity: 'common',
    looks: [
      L('#9A9AAA', '#5C5C6E', '#A3E635', 'normal', 'short', 'stripes'),
      L('#E8913A', '#A8561A', '#FACC15', 'normal', 'short', 'stripes'),
      L('#2E2E3A', '#2E2E3A', '#FACC15', 'normal', 'short', 'tuxedo'),
      L('#3A3A46', '#3A3A46', '#A3E635', 'normal', 'short', 'none'),
    ],
  },
  { id: 'british', name: 'Британский', rarity: 'common', looks: [L('#7D8AA3', '#7D8AA3', '#F59E0B', 'normal', 'short', 'none'), L('#C9B89A', '#C9B89A', '#F59E0B', 'normal', 'short', 'none')] },
  { id: 'russian', name: 'Русский голубой', rarity: 'common', looks: [L('#6F7F99', '#6F7F99', '#34D399', 'normal', 'short', 'none')] },
  {
    id: 'scottish',
    name: 'Шотландский вислоухий',
    rarity: 'rare',
    looks: [L('#8A93A8', '#8A93A8', '#F59E0B', 'fold', 'short', 'none'), L('#D8C3A0', '#B08D5E', '#F59E0B', 'fold', 'short', 'stripes')],
  },
  { id: 'siamese', name: 'Сиамский', rarity: 'rare', looks: [L('#EDE3D1', '#4A3A30', '#60A5FA', 'normal', 'short', 'points')] },
  { id: 'bengal', name: 'Бенгальский', rarity: 'rare', looks: [L('#D9A55B', '#5A3A1E', '#84CC16', 'normal', 'short', 'spots'), L('#D8D4CC', '#4A4A52', '#60A5FA', 'normal', 'short', 'spots')] },
  { id: 'mainecoon', name: 'Мейн-кун', rarity: 'epic', size: 1.3, looks: [L('#8B6B4A', '#4A3423', '#FACC15', 'tufted', 'fluffy', 'stripes'), L('#C8C4BE', '#6E6A66', '#FACC15', 'tufted', 'fluffy', 'stripes')] },
  { id: 'persian', name: 'Персидский', rarity: 'epic', looks: [L('#F3F1EE', '#F3F1EE', '#F59E0B', 'normal', 'fluffy', 'none'), L('#E8C9A0', '#E8C9A0', '#F59E0B', 'normal', 'fluffy', 'none')] },
  { id: 'ragdoll', name: 'Рэгдолл', rarity: 'epic', looks: [L('#F1ECE4', '#7A6F6A', '#60A5FA', 'normal', 'fluffy', 'points')] },
  { id: 'sphynx', name: 'Сфинкс', rarity: 'legendary', looks: [L('#E9B9A8', '#E9B9A8', '#34D399', 'big', 'hairless', 'none'), L('#B9A6A8', '#B9A6A8', '#60A5FA', 'big', 'hairless', 'none')] },
  { id: 'savannah', name: 'Саванна', rarity: 'legendary', looks: [L('#D6B27A', '#3B2A1A', '#FACC15', 'big', 'short', 'spots')] },
];

export const BOX_PRICE = 100;

/** Одежда и домики — «украшения». */
export interface ItemDef {
  id: string;
  kind: 'outfit' | 'house';
  name: string;
  rarity: Rarity;
  /** Сезонная вещь: выпадает только в эти даты (ММ-ДД, включительно). */
  season?: { from: string; to: string; label: string };
}

export const ITEMS: ItemDef[] = [
  { id: 'sweater', kind: 'outfit', name: 'Свитер со снежинкой', rarity: 'common' },
  { id: 'fluffy', kind: 'outfit', name: 'Пушистая кофта', rarity: 'common' },
  { id: 'chef', kind: 'outfit', name: 'Повар', rarity: 'rare' },
  { id: 'winter', kind: 'outfit', name: 'Зимний комбинезон', rarity: 'rare' },
  { id: 'astronaut', kind: 'outfit', name: 'Космонавт', rarity: 'epic' },
  { id: 'pharaoh', kind: 'outfit', name: 'Фараон', rarity: 'legendary' },
  { id: 'cushion', kind: 'house', name: 'Лежанка', rarity: 'common' },
  { id: 'box', kind: 'house', name: 'Коробка', rarity: 'common' },
  { id: 'house', kind: 'house', name: 'Домик', rarity: 'rare' },
  { id: 'igloo', kind: 'house', name: 'Иглу', rarity: 'rare' },
  { id: 'rocket', kind: 'house', name: 'Ракета', rarity: 'epic' },
  { id: 'castle', kind: 'house', name: 'Замок', rarity: 'legendary' },
  // Сезонные — можно получить только в своё время года.
  { id: 'santa', kind: 'outfit', name: 'Новогодний костюм', rarity: 'epic', season: { from: '12-01', to: '01-15', label: '1 дек – 15 янв' } },
  { id: 'valentine', kind: 'outfit', name: 'Свитер с сердечками', rarity: 'rare', season: { from: '02-07', to: '02-21', label: '7 – 21 фев' } },
  { id: 'flowers', kind: 'outfit', name: 'Весенний венок', rarity: 'rare', season: { from: '03-01', to: '03-31', label: 'весь март' } },
  { id: 'witch', kind: 'outfit', name: 'Костюм ведьмы', rarity: 'epic', season: { from: '10-15', to: '11-05', label: '15 окт – 5 ноя' } },
];

/** Идёт ли сезон вещи в день dateKey (YYYY-MM-DD). Обычные вещи — всегда. */
export function inSeason(item: ItemDef, dateKey: string): boolean {
  if (!item.season) return true;
  const md = dateKey.slice(5);
  const { from, to } = item.season;
  return from <= to ? md >= from && md <= to : md >= from || md <= to;
}

/** Шанс (в %), что коробка в сезон даст сезонную вещь, которой ещё нет. */
export const SEASONAL_CHANCE = 15;

export function itemDef(id: string | null | undefined): ItemDef | undefined {
  return ITEMS.find((i) => i.id === id);
}

/** Что лежит в коробке: шансы в процентах. */
export const BOX_ODDS = { cat: 55, outfit: 25, house: 20 };

/** Мешок корма за повтор: столько корма и воды получает каждый котик. */
export const TREAT_FOOD = 40;
export const TREAT_WATER = 40;

export type BoxResult =
  | { kind: 'cat'; breed: string; variant: number; name: string }
  | { kind: 'item'; item: string; dupOf?: { kind: 'cat' | 'item'; id: string } }
  | { kind: 'treat'; dupOf: { kind: 'cat' | 'item'; id: string } };

function rollRarity(rnd: () => number): Rarity {
  let r = rnd() * 100;
  for (const k of Object.keys(RARITY) as Rarity[]) {
    if (r < RARITY[k].chance) return k;
    r -= RARITY[k].chance;
  }
  return 'common';
}

const pickFrom = <T,>(list: T[], rnd: () => number): T => list[Math.floor(rnd() * list.length) % list.length];

/**
 * Открыть коробку. ownedBreeds/ownedItems — что уже есть у игрока.
 * Повторный котик превращается в мешок корма или в украшение, которого ещё нет;
 * повторное украшение — в мешок корма.
 */
export function rollBox(ownedBreeds: Set<string>, ownedItems: Set<string>, rnd: () => number = Math.random, dateKey = ''): BoxResult {
  const seasonal = ITEMS.filter((i) => i.season && dateKey && inSeason(i, dateKey) && !ownedItems.has(i.id));
  if (seasonal.length && rnd() * 100 < SEASONAL_CHANCE) return { kind: 'item', item: pickFrom(seasonal, rnd).id };
  const regular = ITEMS.filter((i) => !i.season);
  const r = rnd() * 100;
  if (r < BOX_ODDS.cat) {
    const c = rollCat(rnd);
    if (!ownedBreeds.has(c.breed)) return { kind: 'cat', ...c };
    const missing = regular.filter((i) => !ownedItems.has(i.id));
    if (missing.length && rnd() < 0.5) return { kind: 'item', item: pickFrom(missing, rnd).id, dupOf: { kind: 'cat', id: c.breed } };
    return { kind: 'treat', dupOf: { kind: 'cat', id: c.breed } };
  }
  const kind = r < BOX_ODDS.cat + BOX_ODDS.outfit ? 'outfit' : 'house';
  const rarity = rollRarity(rnd);
  const pool = regular.filter((i) => i.kind === kind && i.rarity === rarity);
  const item = pickFrom(pool.length ? pool : regular.filter((i) => i.kind === kind), rnd);
  if (ownedItems.has(item.id)) return { kind: 'treat', dupOf: { kind: 'item', id: item.id } };
  return { kind: 'item', item: item.id };
}

export const CAT_NAMES = [
  'Пушок', 'Симба', 'Луна', 'Тиша', 'Боня', 'Ася', 'Кекс', 'Маркиз', 'Зефир', 'Соня', 'Тимоша', 'Плюша',
  'Персик', 'Снежок', 'Уголёк', 'Феня', 'Муся', 'Граф', 'Мия', 'Оскар', 'Сёма', 'Ириска', 'Лео', 'Нюша',
];

/** Котик из коллекции игрока. */
export interface PetCat {
  id: number;
  breed: string;
  variant: number;
  name: string;
  cost: number;
  /** Когда получен (ISO). Пустая строка — стартовый котик. */
  createdAt: string;
  /** Надетая одежда и домик (id украшения) или null. */
  outfit: string | null;
  house: string | null;
}

/** Мешок корма: в момент at всем котикам +food и +water. */
export interface Treat {
  at: string;
  food: number;
  water: number;
}

export function sizeOf(cat: Pick<PetCat, 'breed'>): number {
  return breedOf(cat).size ?? 1;
}

export function breedOf(cat: Pick<PetCat, 'breed'>): Breed {
  return BREEDS.find((b) => b.id === cat.breed) ?? BREEDS[0];
}

export function lookOf(cat: Pick<PetCat, 'breed' | 'variant'>): CatLook {
  const b = breedOf(cat);
  return b.looks[cat.variant % b.looks.length];
}

/** Случайная порода по шансам редкости; rnd — генератор чисел 0…1 (для тестов). */
export function rollCat(rnd: () => number = Math.random): { breed: string; variant: number; name: string } {
  const rarity = rollRarity(rnd);
  const pool = BREEDS.filter((b) => b.rarity === rarity);
  const breed = pool[Math.floor(rnd() * pool.length) % pool.length];
  const variant = Math.floor(rnd() * breed.looks.length) % breed.looks.length;
  const name = CAT_NAMES[Math.floor(rnd() * CAT_NAMES.length) % CAT_NAMES.length];
  return { breed: breed.id, variant, name };
}

/** XP, который можно потратить на коробки: весь заработанный минус потраченный. */
export function spendableXp(totalXp: number, cats: PetCat[], boxSpent = 0): number {
  return totalXp - cats.reduce((sum, c) => sum + c.cost, 0) - boxSpent;
}

/**
 * Котик-спутник дня выбирает одну невыполненную задачу на сегодня —
 * самую важную (если таких несколько, то случайную). За неё — двойной XP.
 */
export function pickCompanion(
  occ: { task: { id: number; priority: Priority }; done: boolean }[],
  rnd: () => number = Math.random,
): number | null {
  const open = occ.filter((o) => !o.done);
  if (!open.length) return null;
  const rank: Record<Priority, number> = { high: 3, medium: 2, low: 1 };
  const best = Math.max(...open.map((o) => rank[o.task.priority]));
  const top = open.filter((o) => rank[o.task.priority] === best);
  return top[Math.floor(rnd() * top.length) % top.length].task.id;
}

/** XP за завершённую фокус-сессию. */
export function focusXp(minutes: number): number {
  return minutes >= 45 ? 20 : minutes >= 25 ? 15 : 10;
}

export const FOOD_BY_PRIORITY: Record<Priority, number> = { low: 15, medium: 30, high: 50 };
export const WATER_PER_TASK = 25;
/** Сколько сытости и воды котик теряет за сутки. */
export const FOOD_DECAY_PER_DAY = 30;
export const WATER_DECAY_PER_DAY = 40;
/** С чего котик начинает, пока его ещё не кормили. */
export const START_LEVEL = 50;
/** Ниже этого сытость не опускается — котики скучают, но не страдают. */
export const MIN_LEVEL = 20;

/**
 * Какой котик на задаче. at — момент выполнения: тогда выбираются только
 * котики, которые уже были у игрока, чтобы новый котик не «съел» старую историю.
 */
export function catForTask(taskId: number, cats: PetCat[], at?: string): PetCat | null {
  const list = at ? cats.filter((c) => c.createdAt <= at) : cats;
  const pool = list.length ? list : cats;
  if (!pool.length) return null;
  return pool[Math.abs(taskId) % pool.length];
}

export interface CatState {
  cat: PetCat;
  food: number;
  water: number;
  /** Сколько раз котика кормили за всё время. */
  meals: number;
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));

export function catStates(completions: Completion[], cats: PetCat[], now: Date = new Date(), treats: Treat[] = []): CatState[] {
  return catLife(completions, cats, now, treats).states;
}

/** Ключ выполнения для журнала кормления. */
export const fedKey = (taskId: number, dateKey: string) => `${taskId}:${dateKey}`;

/**
 * Жизнь котиков: сытость каждого и журнал «кого покормили за какую задачу».
 * За задачу ест самый голодный котик (из тех, кто уже был) — так сыты все котики, а не только некоторые.
 */
export function catLife(
  completions: Completion[],
  cats: PetCat[],
  now: Date = new Date(),
  treats: Treat[] = [],
): { states: CatState[]; fedBy: Map<string, number> } {
  type S = CatState & { t: number };
  const fedBy = new Map<string, number>();
  const states = new Map<number, S>();
  for (const cat of cats) {
    const born = cat.createdAt ? Date.parse(cat.createdAt) : NaN;
    states.set(cat.id, { cat, food: START_LEVEL, water: START_LEVEL, meals: 0, t: born });
  }

  const decay = (s: S, t: number) => {
    if (!Number.isNaN(s.t) && t > s.t) {
      const days = (t - s.t) / 86400000;
      s.food = Math.max(Math.min(s.food, MIN_LEVEL), clamp(s.food - FOOD_DECAY_PER_DAY * days));
      s.water = Math.max(Math.min(s.water, MIN_LEVEL), clamp(s.water - WATER_DECAY_PER_DAY * days));
    }
    if (Number.isNaN(s.t) || t > s.t) s.t = t;
  };

  type Ev = { at: string; c?: Completion; tr?: Treat };
  const events: Ev[] = [...completions.map((c) => ({ at: c.completedAt, c })), ...treats.map((tr) => ({ at: tr.at, tr }))];
  events.sort((a, b) => a.at.localeCompare(b.at));
  for (const ev of events) {
    if (ev.tr) {
      // Мешок корма достаётся всем котикам, которые уже были.
      const t = Date.parse(ev.tr.at);
      for (const s of states.values()) {
        if (s.cat.createdAt > ev.tr.at) continue;
        decay(s, Number.isNaN(t) ? now.getTime() : t);
        s.food = clamp(s.food + ev.tr.food);
        s.water = clamp(s.water + ev.tr.water);
      }
      continue;
    }
    const c = ev.c!;
    const t0 = Date.parse(c.completedAt);
    const t = Number.isNaN(t0) ? now.getTime() : t0;
    let pool = [...states.values()].filter((x) => x.cat.createdAt <= c.completedAt);
    if (!pool.length) pool = [...states.values()];
    if (!pool.length) continue;
    for (const x of pool) decay(x, t);
    // Самый голодный; если голодны одинаково — по номеру задачи, чтобы котики чередовались.
    const hunger = (x: S) => Math.round(x.food + x.water);
    const min = Math.min(...pool.map(hunger));
    const tied = pool.filter((x) => hunger(x) === min).sort((a, b) => a.cat.id - b.cat.id);
    const s = tied[Math.abs(c.taskId) % tied.length];
    fedBy.set(fedKey(c.taskId, c.dateKey), s.cat.id);
    s.food = clamp(s.food + FOOD_BY_PRIORITY[c.priority]);
    s.water = clamp(s.water + WATER_PER_TASK);
    s.meals++;
  }

  const out = cats.map((cat) => {
    const s = states.get(cat.id)!;
    decay(s, now.getTime());
    return { cat, food: Math.round(s.food), water: Math.round(s.water), meals: s.meals };
  });
  return { states: out, fedBy };
}

/** Самое большое число котиков на одной задаче. */
export const MAX_CATS_PER_TASK = 4;

/** Раздать всех котиков по задачам на экране (по кругу), чтобы на задачах жили все. */
export function spreadCats<T>(cats: T[], taskCount: number): T[][] {
  const out: T[][] = Array.from({ length: taskCount }, () => []);
  if (!taskCount) return out;
  cats.forEach((c, k) => {
    const i = k % taskCount;
    if (out[i].length < MAX_CATS_PER_TASK) out[i].push(c);
  });
  return out;
}

export function catMood(s: Pick<CatState, 'food' | 'water'>): { text: string; level: 'happy' | 'ok' | 'hungry' | 'starving' } {
  const v = Math.min(s.food, s.water);
  if (v >= 70) return { text: 'Мурчит от счастья', level: 'happy' };
  if (v >= 45) return { text: 'Всё хорошо', level: 'ok' };
  if (v > MIN_LEVEL) return { text: 'Хочет кушать', level: 'hungry' };
  return { text: 'Соскучился — выполни задачу, и он поест', level: 'starving' };
}
