/**
 * Котики. На каждой задаче спит котик; за выполнение задачи он получает
 * корм и воду. Сытость со временем падает, так что котиков нужно «кормить»
 * задачами каждый день. Всё считается из истории выполнений — отдельно
 * ничего хранить не нужно, а отмена выполнения отменяет и кормление.
 */
import type { Completion, Priority } from './types';

export interface CatDef {
  id: string;
  name: string;
  /** Цвет шерсти. */
  fur: string;
  /** Цвет полосок и кончиков ушей/хвоста. */
  stripe: string;
  /** С какого уровня котик появляется. */
  unlockLevel: number;
}

export const CATS: CatDef[] = [
  { id: 'murka', name: 'Мурка', fur: '#A8A8B8', stripe: '#6B6B7E', unlockLevel: 1 },
  { id: 'barsik', name: 'Барсик', fur: '#F5A04A', stripe: '#C26A1E', unlockLevel: 1 },
  { id: 'snezhok', name: 'Снежок', fur: '#F1F0F7', stripe: '#C9C6D9', unlockLevel: 3 },
  { id: 'ugolek', name: 'Уголёк', fur: '#34343F', stripe: '#1E1E26', unlockLevel: 5 },
  { id: 'persik', name: 'Персик', fur: '#F7C59A', stripe: '#D9956A', unlockLevel: 7 },
  { id: 'luna', name: 'Луна', fur: '#C4B5FD', stripe: '#8B5CF6', unlockLevel: 10 },
];

export const FOOD_BY_PRIORITY: Record<Priority, number> = { low: 15, medium: 30, high: 50 };
export const WATER_PER_TASK = 25;
/** Сколько сытости и воды котик теряет за сутки. */
export const FOOD_DECAY_PER_DAY = 30;
export const WATER_DECAY_PER_DAY = 40;
/** С чего котик начинает, пока его ещё не кормили. */
export const START_LEVEL = 50;

/** Имя котика: своё, если его задали, иначе стандартное. */
export function catName(cat: CatDef, names: Record<string, string> | undefined): string {
  const own = names?.[cat.id]?.trim();
  return own ? own : cat.name;
}

export function unlockedCats(level: number): CatDef[] {
  return CATS.filter((c) => c.unlockLevel <= level);
}

/** Какой котик спит на задаче. */
export function catForTask(taskId: number, level: number): CatDef {
  const list = unlockedCats(level);
  return list[Math.abs(taskId) % list.length];
}

export interface CatState {
  cat: CatDef;
  food: number;
  water: number;
  /** Сколько раз котика кормили за всё время. */
  meals: number;
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));

export function catStates(completions: Completion[], level: number, now: Date = new Date()): CatState[] {
  const list = unlockedCats(level);
  const states = new Map<string, CatState & { t: number }>();
  for (const cat of list) states.set(cat.id, { cat, food: START_LEVEL, water: START_LEVEL, meals: 0, t: NaN });

  const decay = (s: CatState & { t: number }, t: number) => {
    if (!Number.isNaN(s.t)) {
      const days = Math.max(0, (t - s.t) / 86400000);
      s.food = clamp(s.food - FOOD_DECAY_PER_DAY * days);
      s.water = clamp(s.water - WATER_DECAY_PER_DAY * days);
    }
    s.t = t;
  };

  const sorted = [...completions].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  for (const c of sorted) {
    const s = states.get(catForTask(c.taskId, level).id)!;
    const t = Date.parse(c.completedAt);
    decay(s, Number.isNaN(t) ? now.getTime() : t);
    s.food = clamp(s.food + FOOD_BY_PRIORITY[c.priority]);
    s.water = clamp(s.water + WATER_PER_TASK);
    s.meals++;
  }

  return list.map((cat) => {
    const s = states.get(cat.id)!;
    decay(s, now.getTime());
    return { cat, food: Math.round(s.food), water: Math.round(s.water), meals: s.meals };
  });
}

export function catMood(s: Pick<CatState, 'food' | 'water'>): { text: string; level: 'happy' | 'ok' | 'hungry' | 'starving' } {
  const v = Math.min(s.food, s.water);
  if (v >= 70) return { text: 'Мурчит от счастья', level: 'happy' };
  if (v >= 40) return { text: 'Всё хорошо', level: 'ok' };
  if (v >= 15) return { text: 'Хочет кушать', level: 'hungry' };
  return { text: 'Очень голодный — выполни задачу!', level: 'starving' };
}
