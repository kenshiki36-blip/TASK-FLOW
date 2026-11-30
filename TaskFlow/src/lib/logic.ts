/**
 * Чистая бизнес-логика без зависимостей от React и базы данных:
 * даты, повторения, XP, уровни, серии, статистика, достижения.
 * Файл можно проверять отдельно: npm test
 */
import type { Completion, Occurrence, Priority, Repeat, Task } from './types';

// ---------- Даты (всё в местном времени телефона) ----------

const pad = (n: number) => (n < 10 ? '0' + n : String(n));

export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0); // полдень — защита от перехода на летнее время
}

export function todayKey(now: Date = new Date()): string {
  return toKey(now);
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function addMonths(key: string, n: number): string {
  const d = fromKey(key);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toKey(d);
}

/** День недели: 0 — понедельник … 6 — воскресенье. */
export function weekdayMon(key: string): number {
  return (fromKey(key).getDay() + 6) % 7;
}

export function startOfWeek(key: string): string {
  return addDays(key, -weekdayMon(key));
}

export function startOfMonth(key: string): string {
  return key.slice(0, 8) + '01';
}

export function daysInMonth(key: string): number {
  const d = fromKey(key);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function diffDays(a: string, b: string): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000);
}

/** Дата и время задачи как настоящий момент времени (для уведомлений). */
export function toDateTime(key: string, time: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

export const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
export const WEEKDAYS_FULL = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
export const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

export function formatLong(key: string): string {
  const d = fromKey(key);
  return `${WEEKDAYS_FULL[weekdayMon(key)]}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
}

export function formatShort(key: string): string {
  const d = fromKey(key);
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
}

export function monthTitle(key: string): string {
  const d = fromKey(key);
  const m = MONTHS[d.getMonth()];
  return `${m[0].toUpperCase()}${m.slice(1)} ${d.getFullYear()}`;
}

// ---------- Повторения ----------

export const REPEAT_LABELS: Record<Repeat, string> = {
  none: 'Не повторять',
  daily: 'Каждый день',
  weekdays: 'По будням',
  weekly: 'Каждую неделю',
  monthly: 'Каждый месяц',
};

/** Запланирована ли задача на этот день. */
export function occursOn(task: Pick<Task, 'dateKey' | 'repeat'>, key: string): boolean {
  if (key < task.dateKey) return false;
  switch (task.repeat) {
    case 'none':
      return key === task.dateKey;
    case 'daily':
      return true;
    case 'weekdays':
      return weekdayMon(key) < 5;
    case 'weekly':
      return weekdayMon(key) === weekdayMon(task.dateKey);
    case 'monthly': {
      const startDay = Number(task.dateKey.slice(8, 10));
      const day = Number(key.slice(8, 10));
      return day === Math.min(startDay, daysInMonth(key));
    }
  }
}

export function completionKey(taskId: number, dateKey: string) {
  return `${taskId}|${dateKey}`;
}

export type CompletionIndex = Set<string>;

export function buildCompletionIndex(completions: Completion[]): CompletionIndex {
  return new Set(completions.map((c) => completionKey(c.taskId, c.dateKey)));
}

export function occurrencesOn(tasks: Task[], done: CompletionIndex, key: string, today: string): Occurrence[] {
  const list: Occurrence[] = [];
  for (const task of tasks) {
    if (!occursOn(task, key)) continue;
    const isDone = done.has(completionKey(task.id, key));
    list.push({ task, dateKey: key, done: isDone, overdue: !isDone && key < today });
  }
  return list.sort(compareOccurrences);
}

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

export function compareOccurrences(a: Occurrence, b: Occurrence): number {
  if (a.done !== b.done) return a.done ? 1 : -1;
  const ta = a.task.time ?? '99:99';
  const tb = b.task.time ?? '99:99';
  if (ta !== tb) return ta < tb ? -1 : 1;
  const p = PRIORITY_ORDER[a.task.priority] - PRIORITY_ORDER[b.task.priority];
  if (p !== 0) return p;
  return a.task.id - b.task.id;
}

/** Прогресс подзадач (0..1) для конкретного дня; null — подзадач нет. */
export function subtaskProgress(task: Task, key: string): number | null {
  if (task.subtasks.length === 0) return null;
  const done = task.subtasks.filter((s) => isSubtaskDone(task, s.doneDate, key)).length;
  return done / task.subtasks.length;
}

export function isSubtaskDone(task: Pick<Task, 'repeat'>, doneDate: string | null, key: string): boolean {
  if (!doneDate) return false;
  return task.repeat === 'none' ? true : doneDate === key;
}

// ---------- XP и уровни ----------

export const XP_BY_PRIORITY: Record<Priority, number> = { low: 10, medium: 25, high: 50 };
export const DAILY_BONUS_XP = 50;

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
};

/** Чтобы перейти с уровня L на L+1, нужно 100·L XP. */
export function xpForLevel(level: number): number {
  return 100 * level;
}

export function levelInfo(totalXp: number) {
  let level = 1;
  let rest = Math.max(0, totalXp);
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level++;
  }
  const need = xpForLevel(level);
  return { level, current: rest, need, progress: rest / need };
}

// ---------- Серия продуктивных дней (streak) ----------

export interface StreakInfo {
  current: number;
  max: number;
}

/**
 * День продуктивный, если все запланированные задачи выполнены.
 * Дни без задач серию не прерывают и в неё не засчитываются.
 * Сегодняшний незавершённый день серию не обрывает (день ещё не кончился).
 */
export function computeStreak(tasks: Task[], done: CompletionIndex, today: string): StreakInfo {
  if (tasks.length === 0) return { current: 0, max: 0 };
  const first = tasks.reduce((m, t) => (t.dateKey < m ? t.dateKey : m), tasks[0].dateKey);
  let run = 0;
  let max = 0;
  for (let key = first; key <= today; key = addDays(key, 1)) {
    const occ = occurrencesOn(tasks, done, key, today);
    if (occ.length === 0) continue;
    const allDone = occ.every((o) => o.done);
    if (allDone) {
      run++;
      if (run > max) max = run;
    } else if (key !== today) {
      run = 0;
    }
  }
  return { current: run, max };
}

// ---------- Статистика ----------

export type Period = 'day' | 'week' | 'month' | 'year';

export function periodRange(period: Period, anchor: string): { from: string; to: string } {
  switch (period) {
    case 'day':
      return { from: anchor, to: anchor };
    case 'week': {
      const from = startOfWeek(anchor);
      return { from, to: addDays(from, 6) };
    }
    case 'month': {
      const from = startOfMonth(anchor);
      return { from, to: addDays(from, daysInMonth(anchor) - 1) };
    }
    case 'year': {
      const y = anchor.slice(0, 4);
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    }
  }
}

export function previousAnchor(period: Period, anchor: string): string {
  switch (period) {
    case 'day':
      return addDays(anchor, -1);
    case 'week':
      return addDays(anchor, -7);
    case 'month':
      return addMonths(startOfMonth(anchor), -1);
    case 'year':
      return `${Number(anchor.slice(0, 4)) - 1}-01-01`;
  }
}

export interface PeriodStats {
  planned: number;
  completed: number;
  overdue: number;
  rate: number; // 0..1
  xp: number;
}

export function statsForRange(
  tasks: Task[],
  completions: Completion[],
  done: CompletionIndex,
  from: string,
  to: string,
  today: string,
): PeriodStats {
  let planned = 0;
  let overdue = 0;
  let plannedDone = 0;
  const last = to < today ? to : today; // будущие дни в процент не входят
  for (let key = from; key <= last; key = addDays(key, 1)) {
    for (const o of occurrencesOn(tasks, done, key, today)) {
      planned++;
      if (o.done) plannedDone++;
      if (o.overdue) overdue++;
    }
  }
  const inRange = completions.filter((c) => c.dateKey >= from && c.dateKey <= to);
  const completed = inRange.length;
  const xp = inRange.reduce((s, c) => s + c.xp, 0);
  return { planned, completed, overdue, rate: planned ? plannedDone / planned : 0, xp };
}

export interface ChartBar {
  label: string;
  value: number;
}

export function chartForPeriod(period: Period, anchor: string, completions: Completion[]): ChartBar[] {
  const { from, to } = periodRange(period, anchor);
  if (period === 'year') {
    const counts = new Array(12).fill(0);
    for (const c of completions) {
      if (c.dateKey >= from && c.dateKey <= to) counts[Number(c.dateKey.slice(5, 7)) - 1]++;
    }
    return counts.map((value, i) => ({ label: MONTHS[i].slice(0, 3), value }));
  }
  if (period === 'day') {
    // по часам выполнения: 4 части суток
    const parts = [0, 0, 0, 0];
    for (const c of completions) {
      if (c.dateKey !== from) continue;
      const h = new Date(c.completedAt).getHours();
      parts[Math.min(3, Math.floor(h / 6))]++;
    }
    return [
      { label: 'Ночь', value: parts[0] },
      { label: 'Утро', value: parts[1] },
      { label: 'День', value: parts[2] },
      { label: 'Вечер', value: parts[3] },
    ];
  }
  const bars: ChartBar[] = [];
  const counts = new Map<string, number>();
  for (const c of completions) counts.set(c.dateKey, (counts.get(c.dateKey) ?? 0) + 1);
  for (let key = from; key <= to; key = addDays(key, 1)) {
    const label = period === 'week' ? WEEKDAYS_SHORT[weekdayMon(key)] : String(Number(key.slice(8, 10)));
    bars.push({ label, value: counts.get(key) ?? 0 });
  }
  return bars;
}

export function categoryBreakdown(completions: Completion[], from: string, to: string): Map<number | null, number> {
  const map = new Map<number | null, number>();
  for (const c of completions) {
    if (c.dateKey < from || c.dateKey > to) continue;
    map.set(c.categoryId, (map.get(c.categoryId) ?? 0) + 1);
  }
  return map;
}

/** Самый продуктивный день недели по всей истории (индекс 0..6) или null. */
export function bestWeekday(completions: Completion[]): { index: number; count: number } | null {
  if (completions.length === 0) return null;
  const counts = new Array(7).fill(0);
  for (const c of completions) counts[weekdayMon(c.dateKey)]++;
  let index = 0;
  for (let i = 1; i < 7; i++) if (counts[i] > counts[index]) index = i;
  return { index, count: counts[index] };
}

// ---------- Достижения ----------

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  check: (s: { totalCompleted: number; maxStreak: number; level: number }) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first', title: 'Первый шаг', description: 'Выполнить первую задачу', icon: 'flag', check: (s) => s.totalCompleted >= 1 },
  { id: 'ten', title: 'Разгон', description: 'Выполнить 10 задач', icon: 'rocket', check: (s) => s.totalCompleted >= 10 },
  { id: 'hundred', title: 'Сотня', description: 'Выполнить 100 задач', icon: 'trophy', check: (s) => s.totalCompleted >= 100 },
  { id: 'streak7', title: 'Неделя силы', description: '7 продуктивных дней подряд', icon: 'flame', check: (s) => s.maxStreak >= 7 },
  { id: 'streak30', title: 'Железная воля', description: '30 продуктивных дней подряд', icon: 'diamond', check: (s) => s.maxStreak >= 30 },
  { id: 'level2', title: 'Новый уровень', description: 'Достичь 2-го уровня', icon: 'star', check: (s) => s.level >= 2 },
];

export function percent(v: number): string {
  return `${Math.round(v * 100)}%`;
}
