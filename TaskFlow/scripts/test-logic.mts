/**
 * Автотесты бизнес-логики. Запуск: npm test
 * Проверяют даты, повторения, XP, уровни, серию дней, статистику и достижения.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ACHIEVEMENTS,
  addDays,
  addMonths,
  bestWeekday,
  buildCompletionIndex,
  chartForPeriod,
  computeStreak,
  levelInfo,
  occurrencesOn,
  occursOn,
  periodRange,
  previousAnchor,
  startOfWeek,
  statsForRange,
  subtaskProgress,
  weekdayMon,
} from '../src/lib/logic.ts';
import type { Completion, Task } from '../src/lib/types';

let nextId = 1;
function task(p: Partial<Task>): Task {
  return {
    id: nextId++,
    title: 'Задача',
    description: '',
    dateKey: '2026-11-30',
    time: null,
    priority: 'medium',
    categoryId: null,
    repeat: 'none',
    createdAt: '',
    subtasks: [],
    ...p,
  };
}
function done(t: Task, dateKey: string, xp = 25): Completion {
  return { taskId: t.id, dateKey, title: t.title, priority: t.priority, categoryId: t.categoryId, xp, completedAt: `${dateKey}T10:00:00` };
}

test('даты: сложение дней, месяцев, неделя с понедельника', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(weekdayMon('2026-11-30'), 0); // понедельник
  assert.equal(startOfWeek('2026-12-06'), '2026-11-30');
});

test('повторения задач', () => {
  const daily = task({ repeat: 'daily', dateKey: '2026-11-30' });
  assert.equal(occursOn(daily, '2026-11-29'), false);
  assert.equal(occursOn(daily, '2026-12-15'), true);
  const weekdays = task({ repeat: 'weekdays', dateKey: '2026-11-30' });
  assert.equal(occursOn(weekdays, '2026-12-05'), false); // суббота
  assert.equal(occursOn(weekdays, '2026-12-04'), true); // пятница
  const weekly = task({ repeat: 'weekly', dateKey: '2026-11-30' });
  assert.equal(occursOn(weekly, '2026-12-07'), true);
  assert.equal(occursOn(weekly, '2026-12-08'), false);
  const monthly = task({ repeat: 'monthly', dateKey: '2026-01-31' });
  assert.equal(occursOn(monthly, '2026-02-28'), true); // в коротком месяце — последний день
  assert.equal(occursOn(monthly, '2026-03-31'), true);
  assert.equal(occursOn(monthly, '2026-03-30'), false);
});

test('уровни: 100 XP до 2-го, ещё 200 до 3-го', () => {
  assert.deepEqual(levelInfo(0), { level: 1, current: 0, need: 100, progress: 0 });
  assert.equal(levelInfo(99).level, 1);
  assert.equal(levelInfo(100).level, 2);
  assert.equal(levelInfo(299).level, 2);
  assert.equal(levelInfo(300).level, 3);
  assert.equal(levelInfo(350).current, 50);
});

test('просрочка и выполнение', () => {
  const a = task({ dateKey: '2026-11-28' });
  const b = task({ dateKey: '2026-11-28' });
  const idx = buildCompletionIndex([done(a, '2026-11-28')]);
  const occ = occurrencesOn([a, b], idx, '2026-11-28', '2026-11-30');
  assert.equal(occ.length, 2);
  assert.equal(occ.find((o) => o.task.id === a.id)!.done, true);
  assert.equal(occ.find((o) => o.task.id === b.id)!.overdue, true);
});

test('серия: дни без задач не прерывают, невыполненный день прерывает', () => {
  const t1 = task({ dateKey: '2026-11-25' });
  const t2 = task({ dateKey: '2026-11-27' }); // 26-го задач нет
  const t3 = task({ dateKey: '2026-11-28' });
  const comps = [done(t1, '2026-11-25'), done(t2, '2026-11-27'), done(t3, '2026-11-28')];
  let s = computeStreak([t1, t2, t3], buildCompletionIndex(comps), '2026-11-30');
  assert.deepEqual(s, { current: 3, max: 3 });

  const t4 = task({ dateKey: '2026-11-29' }); // не выполнена
  s = computeStreak([t1, t2, t3, t4], buildCompletionIndex(comps), '2026-11-30');
  assert.deepEqual(s, { current: 0, max: 3 });
});

test('серия: незавершённый сегодняшний день серию не обрывает', () => {
  const y = task({ dateKey: '2026-11-29' });
  const t = task({ dateKey: '2026-11-30' });
  const s = computeStreak([y, t], buildCompletionIndex([done(y, '2026-11-29')]), '2026-11-30');
  assert.equal(s.current, 1);
});

test('подзадачи: процент и сброс у повторяющихся', () => {
  const big = task({
    subtasks: [
      { id: 1, taskId: 0, title: 'a', doneDate: '2026-11-30', position: 0 },
      { id: 2, taskId: 0, title: 'b', doneDate: null, position: 1 },
    ],
  });
  assert.equal(subtaskProgress(big, '2026-11-30'), 0.5);
  const rep = { ...big, repeat: 'daily' as const };
  assert.equal(subtaskProgress(rep, '2026-12-01'), 0); // на следующий день отметки обнуляются
});

test('статистика за неделю и сравнение с прошлой', () => {
  const daily = task({ repeat: 'daily', dateKey: '2026-11-23' });
  const comps = [done(daily, '2026-11-23'), done(daily, '2026-11-24'), done(daily, '2026-11-30')];
  const idx = buildCompletionIndex(comps);
  const prevRange = periodRange('week', previousAnchor('week', '2026-11-30'));
  const prev = statsForRange([daily], comps, idx, prevRange.from, prevRange.to, '2026-11-30');
  assert.equal(prev.planned, 7);
  assert.equal(prev.completed, 2);
  assert.equal(prev.overdue, 5);
  const cur = statsForRange([daily], comps, idx, '2026-11-30', '2026-12-06', '2026-11-30');
  assert.equal(cur.planned, 1); // будущие дни не считаются
  assert.equal(cur.rate, 1);
  assert.equal(chartForPeriod('week', '2026-11-30', comps).length, 7);
  assert.equal(chartForPeriod('year', '2026-11-30', comps)[10].value, 3);
  assert.equal(bestWeekday(comps)!.index, 0);
});

test('достижения', () => {
  const unlocked = ACHIEVEMENTS.filter((a) => a.check({ totalCompleted: 10, maxStreak: 7, level: 2 })).map((a) => a.id);
  assert.deepEqual(unlocked.sort(), ['first', 'level2', 'streak7', 'ten']);
});

// ---------- Котики ----------
import { catForTask, catMood, catStates, unlockedCats } from '../src/lib/cats.ts';

test('котики: открываются по уровням и распределяются по задачам', () => {
  assert.equal(unlockedCats(1).length, 2);
  assert.equal(unlockedCats(10).length, 6);
  assert.equal(catForTask(1, 1).id, 'barsik');
  assert.equal(catForTask(2, 1).id, 'murka');
});

test('котики: корм и вода за задачу, голод со временем', () => {
  const now = new Date(2026, 10, 30, 12, 0, 0);
  const comp = (taskId: number, priority: 'low' | 'medium' | 'high', at: Date) => ({
    taskId, dateKey: '2026-11-30', title: 't', priority, categoryId: null, xp: 10, completedAt: at.toISOString(),
  });
  // Никого не кормили — стартовые 50/50
  const empty = catStates([], 1, now);
  assert.deepEqual(empty.map((s) => [s.food, s.water]), [[50, 50], [50, 50]]);
  // Мурка (задача 2) получила высокий приоритет только что
  const fed = catStates([comp(2, 'high', now)], 1, now);
  const murka = fed.find((s) => s.cat.id === 'murka')!;
  assert.equal(murka.food, 100);
  assert.equal(murka.water, 75);
  assert.equal(murka.meals, 1);
  // Через сутки: корм -30, вода -40
  const later = catStates([comp(2, 'high', now)], 1, new Date(now.getTime() + 86400000));
  const m2 = later.find((s) => s.cat.id === 'murka')!;
  assert.equal(m2.food, 70);
  assert.equal(m2.water, 35);
  assert.equal(catMood(m2).level, 'hungry');
  // Через 5 дней — ноль, не уходит в минус
  const starving = catStates([comp(2, 'low', now)], 1, new Date(now.getTime() + 5 * 86400000));
  assert.equal(starving.find((s) => s.cat.id === 'murka')!.food, 0);
});

import { CATS, catName } from '../src/lib/cats.ts';
test('котики: своё имя', () => {
  assert.equal(catName(CATS[0], {}), 'Мурка');
  assert.equal(catName(CATS[0], { murka: ' Пушок ' }), 'Пушок');
  assert.equal(catName(CATS[0], { murka: '  ' }), 'Мурка');
});
