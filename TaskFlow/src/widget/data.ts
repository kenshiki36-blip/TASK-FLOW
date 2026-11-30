/** Данные для виджета из снимка базы. */
import { sceneSvg } from '../lib/catArt';
import { catForTask, catMood, catStates, lookOf } from '../lib/cats';
import type { Snapshot } from '../lib/db';
import { buildCompletionIndex, levelInfo, occurrencesOn, todayKey } from '../lib/logic';
import type { TodayWidgetProps } from './TodayWidget';

export function widgetProps(snap: Snapshot): TodayWidgetProps {
  const today = todayKey();
  const done = buildCompletionIndex(snap.completions);
  const occ = occurrencesOn(snap.tasks, done, today, today);
  const comp = snap.settings.companion;
  const isStar = (id: number) => !!comp && comp.date === today && comp.taskId === id;
  // Сначала невыполненные (задача-спутник первой), потом выполненные.
  const sorted = [...occ].sort((a, b) => Number(a.done) - Number(b.done) || Number(isStar(b.task.id)) - Number(isStar(a.task.id)));
  const starTask = occ.find((o) => isStar(o.task.id) && !o.done);
  const pet = (starTask ? catForTask(starTask.task.id, snap.pets) : null) ?? snap.pets[0] ?? null;
  let catLine = 'Котики ждут';
  if (pet) {
    const st = catStates(snap.completions, snap.pets, new Date(), snap.treats).find((s) => s.cat.id === pet.id);
    const mood = st ? catMood(st).level : 'ok';
    catLine = starTask ? `${pet.name} ждёт ★ задачу` : mood === 'happy' || mood === 'ok' ? `${pet.name} доволен` : `${pet.name} хочет кушать`;
  }
  return {
    tasks: sorted.map((o) => ({ title: o.task.title, time: o.task.time, done: o.done, star: isStar(o.task.id) })),
    done: occ.filter((o) => o.done).length,
    total: occ.length,
    level: levelInfo(snap.totalXp).level,
    catSvg: pet ? sceneSvg(lookOf(pet), { kind: 'sit' }, pet.outfit, null, 92) : null,
    catLine,
  };
}
