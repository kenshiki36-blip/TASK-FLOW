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
import { BOX_ODDS, BREEDS, ITEMS, RARITY, catForTask, catMood, catStates, rollBox, rollCat, sizeOf, spendableXp } from '../src/lib/cats.ts';
import type { PetCat } from '../src/lib/cats.ts';

const pet = (id: number, createdAt = '', cost = 0): PetCat => ({ id, breed: 'domestic', variant: 0, name: 'Кот' + id, cost, createdAt, outfit: null, house: null });
const comp = (taskId: number, priority: 'low' | 'medium' | 'high', at: Date) => ({
  taskId, dateKey: '2026-11-30', title: 't', priority, categoryId: null, xp: 10, completedAt: at.toISOString(),
});

test('котики: корм и вода за задачу, голод со временем', () => {
  const now = new Date(2026, 10, 30, 12, 0, 0);
  const cats = [pet(1), pet(2)];
  assert.deepEqual(catStates([], cats, now).map((s) => [s.food, s.water]), [[50, 50], [50, 50]]);
  // задача 3 → котик с индексом 3 % 2 = 1 (второй)
  const fed = catStates([comp(3, 'high', now)], cats, now)[1];
  assert.deepEqual([fed.food, fed.water, fed.meals], [100, 75, 1]);
  const later = catStates([comp(3, 'high', now)], cats, new Date(now.getTime() + 86400000))[1];
  assert.deepEqual([later.food, later.water], [70, 35]);
  assert.equal(catMood(later).level, 'hungry');
  // Через 5 дней — не ниже 20%: котики скучают, но не страдают
  const starving = catStates([comp(3, 'low', now)], cats, new Date(now.getTime() + 5 * 86400000))[1];
  assert.deepEqual([starving.food, starving.water], [20, 20]);
  assert.equal(catMood(starving).level, 'starving');
  assert.equal(catStates([], cats, new Date(now.getTime() + 30 * 86400000))[0].food, 50);
});

test('котики: новый котик не забирает старую историю', () => {
  const t1 = new Date(2026, 10, 29, 12, 0, 0);
  const cats = [pet(1), pet(2, new Date(2026, 10, 30, 9, 0, 0).toISOString(), 20)];
  // задача 1 выполнена до появления второго котика → её получил первый
  assert.equal(catForTask(1, cats, t1.toISOString())!.id, 1);
  assert.equal(catForTask(1, cats)!.id, 2);
  const st = catStates([comp(1, 'high', t1)], cats, t1);
  assert.equal(st[0].meals, 1);
  assert.equal(st[1].meals, 0);
});

test('котики: коробка — кошелёк, шансы и случайная порода', () => {
  assert.equal(spendableXp(100, [pet(1), pet(2, 'x', 20), pet(3, 'y', 20)]), 60);
  assert.equal(Object.values(RARITY).reduce((s, r) => s + r.chance, 0), 100);
  assert.equal(BREEDS.find((b) => b.id === rollCat(() => 0.0).breed)!.rarity, 'common');
  assert.equal(BREEDS.find((b) => b.id === rollCat(() => 0.999).breed)!.rarity, 'legendary');
  for (let i = 0; i < 200; i++) {
    const r = rollCat();
    const b = BREEDS.find((x) => x.id === r.breed)!;
    assert.ok(b && r.variant < b.looks.length && r.name.length > 0);
  }
  assert.ok(BREEDS.some((b) => b.id === 'sphynx') && BREEDS.some((b) => b.id === 'scottish'));
});

import { OUTFIT_LOOKS, catShapes, houseShapes, mousePixels, sceneShapes } from '../src/lib/catArt.ts';
test('рисунок котика: все позы всех пород без ошибок в координатах', () => {
  const poses = [
    { kind: 'walk' as const }, ...Array.from({ length: 8 }, (_, i) => ({ kind: 'walk' as const, phase: i / 8 })),
    { kind: 'sit' as const }, { kind: 'sit' as const, mouthOpen: true }, { kind: 'sit' as const, swat: true },
    ...Array.from({ length: 6 }, (_, i) => ({ kind: 'sit' as const, groom: i / 6 })),
    { kind: 'lie' as const }, { kind: 'lie' as const, breath: 0.3, eyeOpen: 0.5 },
    { kind: 'curl' as const }, { kind: 'curl' as const, breath: 0.6, eyeOpen: 0.4 }, { kind: 'stretch' as const, t: 0.5, mouthOpen: true }, { kind: 'stretch' as const },
  ];
  for (const b of BREEDS) for (const look of b.looks) for (const p of poses) {
    const shapes = catShapes(look, p);
    assert.ok(shapes.length > 10);
    assert.ok(!JSON.stringify(shapes).includes('NaN'), `${b.id} ${JSON.stringify(p)}`);
  }
  assert.ok(mousePixels(0).length > 50 && mousePixels(1, 2).length > 50);
  for (const o of Object.keys(OUTFIT_LOOKS)) for (const p of poses) assert.ok(!JSON.stringify(catShapes(BREEDS[0].looks[0], p, o)).includes('NaN'));
  for (const i of ITEMS) {
    if (i.kind === 'outfit') assert.ok(OUTFIT_LOOKS[i.id], i.id);
    else assert.ok(houseShapes(i.id) && sceneShapes(BREEDS[0].looks[0], { kind: 'lie' }, null, i.id).length > catShapes(BREEDS[0].looks[0], { kind: 'lie' }).length, i.id);
  }
});

test('коробка 100 XP: котик, одежда, домик и превращение повторов', () => {
  assert.equal(BOX_ODDS.cat + BOX_ODDS.outfit + BOX_ODDS.house, 100);
  assert.equal(spendableXp(300, [pet(1), pet(2, 'x', 20)], 200), 80);
  const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };
  // Новая порода
  const r1 = rollBox(new Set(['domestic']), new Set(), seq(0.1, 0.99, 0.5, 0.5, 0.5));
  assert.equal(r1.kind, 'cat');
  // Повтор котика → корм или украшение, но не новый котик
  const all = new Set(BREEDS.map((b) => b.id));
  for (let i = 0; i < 100; i++) {
    const r = rollBox(all, new Set());
    assert.notEqual(r.kind, 'cat');
  }
  // Всё собрано → повтор всегда превращается в корм
  const allItems = new Set(ITEMS.map((i) => i.id));
  for (let i = 0; i < 100; i++) assert.equal(rollBox(all, allItems).kind, 'treat');
  // Одежда/домик выпадают
  const r2 = rollBox(new Set(), new Set(), seq(0.6, 0.1, 0.1));
  assert.ok(r2.kind === 'item' && ITEMS.find((i) => i.id === r2.item)!.kind === 'outfit');
  const r3 = rollBox(new Set(), new Set(), seq(0.9, 0.1, 0.1));
  assert.ok(r3.kind === 'item' && ITEMS.find((i) => i.id === r3.item)!.kind === 'house');
  // Мейн-кун крупнее
  assert.ok(sizeOf({ breed: 'mainecoon' }) > 1.2 && sizeOf({ breed: 'domestic' }) === 1);
});

test('мешок корма кормит всех котиков', () => {
  const now = new Date(2026, 10, 30, 12, 0, 0);
  const st = catStates([], [pet(1), pet(2)], now, [{ at: now.toISOString(), food: 40, water: 40 }]);
  assert.deepEqual(st.map((s) => [s.food, s.water]), [[90, 90], [90, 90]]);
});

import { parseQuick } from '../src/lib/quick.ts';
test('быстрое добавление: дата, время, приоритет, категория', () => {
  const today = '2026-11-30'; // понедельник
  const cats = [{ id: 2, name: 'Спорт', color: '', icon: '', isCustom: false }];
  let r = parseQuick('купить хлеб завтра в 18:00', today);
  assert.deepEqual([r.title, r.dateKey, r.time, r.priority], ['Купить хлеб', '2026-12-01', '18:00', 'medium']);
  r = parseQuick('тренировка в пятницу вечером #спорт !', today, cats);
  assert.deepEqual([r.title, r.dateKey, r.time, r.priority, r.categoryId], ['Тренировка', '2026-12-04', '19:00', 'high', 2]);
  r = parseQuick('отчёт 5 декабря важно', today);
  assert.deepEqual([r.title, r.dateKey, r.priority], ['Отчёт', '2026-12-05', 'high']);
  r = parseQuick('позвонить маме через 3 дня', today);
  assert.deepEqual([r.title, r.dateKey], ['Позвонить маме', '2026-12-03']);
  r = parseQuick('Зарядка каждый день в 7', today);
  assert.deepEqual([r.title, r.repeat, r.time], ['Зарядка', 'daily', '07:00']);
  r = parseQuick('день рождения 10.01', today);
  assert.deepEqual([r.title, r.dateKey], ['День рождения', '2027-01-10']);
  r = parseQuick('просто задача', today);
  assert.deepEqual([r.title, r.dateKey, r.time], ['Просто задача', today, null]);
  r = parseQuick('встреча в понедельник', today);
  assert.equal(r.dateKey, today);
});

test('быстрое добавление: «в 5 декабря» — это дата, а не время', () => {
  const r = parseQuick('сдать отчёт в 5 декабря', '2026-11-30');
  assert.deepEqual([r.title, r.dateKey, r.time], ['Сдать отчёт', '2026-12-05', null]);
});

import { sceneSvg } from '../src/lib/catArt.ts';
test('виджет: в SVG нет rgba (только #RRGGBB и прозрачность)', () => {
  const svg = sceneSvg(BREEDS[0].looks[0], { kind: 'sit' }, 'astronaut', null, 92);
  assert.ok(!svg.includes('rgba'));
  assert.ok(svg.includes('fill-opacity') || svg.includes('stroke-opacity'));
});

import { catLife, fedKey, spreadCats } from '../src/lib/cats.ts';
test('котики: ест самый голодный, все котики живут на задачах', () => {
  const t = (h: number) => new Date(2026, 11, 1, h, 0, 0);
  const cats = [pet(1), pet(2), pet(3)];
  const comps = [comp(10, 'high', t(9)), comp(11, 'high', t(10)), comp(12, 'high', t(11))];
  const life = catLife(comps, cats, t(12));
  // Три задачи — каждый котик поел по разу (никто не остался голодным).
  assert.deepEqual(life.states.map((s) => s.meals), [1, 1, 1]);
  assert.equal(new Set([10, 11, 12].map((id) => life.fedBy.get(fedKey(id, '2026-11-30')))).size, 3);
  // Раздача по задачам: 5 котиков на 2 задачи → 3 и 2; без задач — ничего.
  assert.deepEqual(spreadCats([1, 2, 3, 4, 5], 2), [[1, 3, 5], [2, 4]]);
  assert.deepEqual(spreadCats([1, 2], 0), []);
  // Не больше 4 на задачу.
  assert.equal(spreadCats(Array.from({ length: 12 }, (_, i) => i), 1)[0].length, 4);
});
