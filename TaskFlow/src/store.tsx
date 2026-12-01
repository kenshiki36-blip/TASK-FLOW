/**
 * Общее состояние приложения. Все экраны получают данные отсюда,
 * а любые изменения сразу записываются в базу (автосохранение).
 */
import * as Haptics from 'expo-haptics';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as db from './lib/db';
import {
  ACHIEVEMENTS,
  AchievementDef,
  DAILY_BONUS_XP,
  XP_BY_PRIORITY,
  buildCompletionIndex,
  completionKey,
  computeStreak,
  isSubtaskDone,
  levelInfo,
  occurrencesOn,
  todayKey,
} from './lib/logic';
import { BOX_PRICE, BREEDS, BoxResult, CAT_NAMES, CatState, ITEMS, catLife, TREAT_FOOD, TREAT_WATER, focusXp, pickCompanion, rollBox, spendableXp } from './lib/cats';
import { playSound, setSoundsEnabled } from './lib/sound';
import { updateWidget } from './widget/update';
import { ensurePermissions, rescheduleAll } from './lib/notifications';
import type { Settings, Subtask, Task } from './lib/types';
import { Palette, dark, light } from './theme';

export type Celebration = { kind: 'level'; level: number } | { kind: 'achievement'; def: AchievementDef };

interface AppContextValue {
  ready: boolean;
  error: string | null;
  data: db.Snapshot;
  today: string;
  colors: Palette;
  doneIndex: Set<string>;
  level: ReturnType<typeof levelInfo>;
  streak: { current: number; max: number };
  celebrations: Celebration[];
  dismissCelebration: () => void;
  saveTask: (id: number | null, input: db.TaskInput) => Promise<number>;
  deleteTask: (task: Task) => Promise<void>;
  moveTask: (task: Task, dateKey: string) => Promise<void>;
  toggleTask: (task: Task, dateKey: string) => Promise<void>;
  toggleSubtask: (task: Task, sub: Subtask, dateKey: string) => Promise<void>;
  addCategory: (name: string, color: string, icon: string) => Promise<number>;
  deleteCategory: (id: number) => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  /** XP, который можно потратить на коробки с котиками. */
  wallet: number;
  /** Сытость котиков и журнал «кого покормили за какую задачу». */
  life: { states: CatState[]; fedBy: Map<string, number> };
  /** Открыть коробку; petId — id нового котика, если выпал котик. */
  openBox: () => Promise<{ result: BoxResult; petId: number | null } | null>;
  setPetGear: (id: number, field: 'outfit' | 'house', value: string | null) => Promise<void>;
  /** Завершена фокус-сессия: начислить XP. Возвращает, сколько начислено. */
  finishFocus: (minutes: number) => Promise<number>;
  /** Задача — котик-спутник дня (двойной XP)? */
  isCompanion: (taskId: number, dateKey: string) => boolean;
  /** Заменить все данные данными из резервной копии. */
  restoreBackup: (data: unknown) => Promise<void>;
  /** Ввести промокод. Возвращает, сколько выдано, или null, если код неверный. */
  applyPromo: (code: string) => Promise<{ cats: number; items: number } | null>;
  revokePromo: () => Promise<void>;
  renamePet: (id: number, name: string) => Promise<void>;
}

const EMPTY: db.Snapshot = {
  tasks: [],
  categories: [],
  completions: [],
  totalXp: 0,
  settings: db.DEFAULT_SETTINGS,
  achievements: {},
  pets: [],
  items: [],
  boxSpent: 0,
  treats: [],
  promo: null,
};

/** Секретный код: выдаёт все породы и вещи (можно откатить в Профиле). */
const PROMO_CODE = 'ermyrza';

const AppContext = createContext<AppContextValue | null>(null);

function haptic(kind: 'success' | 'light') {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<db.Snapshot>(EMPTY);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(todayKey());
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const dataRef = useRef(data);
  dataRef.current = data;

  // Следим за сменой дня: при возврате в приложение и раз в минуту.
  useEffect(() => {
    const tick = () => setToday((prev) => (prev === todayKey() ? prev : todayKey()));
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick());
    const timer = setInterval(tick, 60000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  /** Перечитывает данные из базы и выполняет всё, что зависит от изменений. */
  const reload = useCallback(async (opts: { celebrate?: boolean } = {}) => {
    const before = dataRef.current;
    const snap = await db.loadAll();
    const now = todayKey();
    setData(snap);
    dataRef.current = snap;

    if (opts.celebrate) {
      const newCelebrations: Celebration[] = [];
      const oldLevel = levelInfo(before.totalXp).level;
      const lvl = levelInfo(snap.totalXp);
      if (lvl.level > oldLevel) newCelebrations.push({ kind: 'level', level: lvl.level });

      const done = buildCompletionIndex(snap.completions);
      const streak = computeStreak(snap.tasks, done, now);
      const stats = { totalCompleted: snap.completions.length, maxStreak: streak.max, level: lvl.level };
      let unlocked = false;
      for (const def of ACHIEVEMENTS) {
        if (!snap.achievements[def.id] && def.check(stats)) {
          await db.unlockAchievement(def.id);
          newCelebrations.push({ kind: 'achievement', def });
          unlocked = true;
        }
      }
      if (unlocked) {
        const again = await db.loadAll();
        setData(again);
        dataRef.current = again;
      }
      if (newCelebrations.length) setCelebrations((c) => [...c, ...newCelebrations]);
    }

    const cur = dataRef.current;
    rescheduleAll(cur.tasks, cur.completions, cur.settings.notifications);
    updateWidget(cur);
  }, []);

  /** Бонус +50 XP, если в этот день выполнены все запланированные задачи. */
  const syncBonus = useCallback(async (dateKeys: string[]) => {
    const snap = await db.loadAll();
    const done = buildCompletionIndex(snap.completions);
    const now = todayKey();
    for (const key of new Set(dateKeys)) {
      const occ = occurrencesOn(snap.tasks, done, key, now);
      const all = occ.length > 0 && occ.every((o) => o.done);
      await db.setDailyBonus(key, all ? DAILY_BONUS_XP : null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await db.getDb();
        await reload();
      } catch (e) {
        setError(String(e));
        setReady(true);
        return;
      }
      setReady(true);
      // Уведомления — отдельно: их сбой не должен мешать работе приложения.
      const granted = await ensurePermissions();
      if (granted) {
        const cur = dataRef.current;
        rescheduleAll(cur.tasks, cur.completions, cur.settings.notifications);
      }
    })();
  }, [reload]);

  useEffect(() => setSoundsEnabled(data.settings.sounds), [data.settings.sounds]);

  // Каждый день котик-спутник выбирает одну задачу на сегодня (двойной XP).
  const pickingCompanion = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || data.settings.companion?.date === today || pickingCompanion.current === today) return;
    const occ = occurrencesOn(data.tasks, buildCompletionIndex(data.completions), today, today);
    const id = pickCompanion(occ);
    if (id == null) return;
    pickingCompanion.current = today;
    db.saveSetting('companion', { date: today, taskId: id })
      .then(() => reload())
      .finally(() => (pickingCompanion.current = null));
  }, [ready, today, data.tasks, data.completions, data.settings.companion, reload]);

  // При смене дня обновляем уведомления (утреннее, о невыполненных и т. д.).
  useEffect(() => {
    if (!ready) return;
    const cur = dataRef.current;
    rescheduleAll(cur.tasks, cur.completions, cur.settings.notifications);
  }, [today, ready]);

  const complete = useCallback(async (task: Task, dateKey: string) => {
    const comp = dataRef.current.settings.companion;
    const double = !!comp && comp.date === dateKey && comp.taskId === task.id;
    await db.addCompletion({
      taskId: task.id,
      dateKey,
      title: task.title,
      priority: task.priority,
      categoryId: task.categoryId,
      xp: XP_BY_PRIORITY[task.priority] * (double ? 2 : 1),
      completedAt: new Date().toISOString(),
    });
  }, []);

  const toggleTask = useCallback(
    async (task: Task, dateKey: string) => {
      const done = buildCompletionIndex(dataRef.current.completions).has(completionKey(task.id, dateKey));
      if (done) {
        await db.removeCompletion(task.id, dateKey);
        haptic('light');
      } else {
        await complete(task, dateKey);
        haptic('success');
        playSound('meow');
      }
      await syncBonus([dateKey]);
      await reload({ celebrate: !done });
    },
    [complete, reload, syncBonus],
  );

  const toggleSubtask = useCallback(
    async (task: Task, sub: Subtask, dateKey: string) => {
      const wasDone = isSubtaskDone(task, sub.doneDate, dateKey);
      await db.setSubtaskDone(sub.id, wasDone ? null : dateKey);
      const updatedSubs = task.subtasks.map((s) => (s.id === sub.id ? { ...s, doneDate: wasDone ? null : dateKey } : s));
      const allDone = updatedSubs.every((s) => isSubtaskDone(task, s.doneDate, dateKey));
      const taskDone = buildCompletionIndex(dataRef.current.completions).has(completionKey(task.id, dateKey));
      let celebrate = false;
      if (allDone && !taskDone) {
        // Все подзадачи выполнены — большая задача выполняется автоматически.
        await complete(task, dateKey);
        haptic('success');
        playSound('meow');
        celebrate = true;
      } else if (!allDone && taskDone) {
        await db.removeCompletion(task.id, dateKey);
        haptic('light');
      } else {
        haptic('light');
      }
      await syncBonus([dateKey]);
      await reload({ celebrate });
    },
    [complete, reload, syncBonus],
  );

  const saveTask = useCallback(
    async (id: number | null, input: db.TaskInput) => {
      const old = id != null ? dataRef.current.tasks.find((t) => t.id === id) : undefined;
      const newId = await db.saveTask(id, input);
      await syncBonus([input.dateKey, ...(old ? [old.dateKey] : []), todayKey()]);
      await reload();
      return newId;
    },
    [reload, syncBonus],
  );

  const deleteTask = useCallback(
    async (task: Task) => {
      await db.deleteTask(task.id);
      await syncBonus([task.dateKey, todayKey()]);
      await reload();
    },
    [reload, syncBonus],
  );

  const moveTask = useCallback(
    async (task: Task, dateKey: string) => {
      await db.moveTask(task.id, dateKey);
      await syncBonus([task.dateKey, dateKey, todayKey()]);
      haptic('light');
      await reload();
    },
    [reload, syncBonus],
  );

  const addCategory = useCallback(
    async (name: string, color: string, icon: string) => {
      const id = await db.addCategory(name, color, icon);
      await reload();
      return id;
    },
    [reload],
  );

  const deleteCategory = useCallback(
    async (id: number) => {
      await db.deleteCategory(id);
      await reload();
    },
    [reload],
  );

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      for (const [k, v] of Object.entries(patch)) {
        await db.saveSetting(k as keyof Settings, v);
      }
      if (patch.notifications?.enabled) await ensurePermissions();
      await reload();
    },
    [reload],
  );

  const openBox = useCallback(async () => {
    const cur = dataRef.current;
    if (spendableXp(cur.totalXp, cur.pets, cur.boxSpent) < BOX_PRICE) return null;
    const result = rollBox(new Set(cur.pets.map((p) => p.breed)), new Set(cur.items), Math.random, todayKey());
    const petId = await db.recordBox(
      BOX_PRICE,
      result.kind === 'treat' ? { kind: 'treat', food: TREAT_FOOD, water: TREAT_WATER } : result.kind === 'item' ? { kind: 'item', item: result.item } : result,
    );
    haptic('success');
    await reload();
    return { result, petId };
  }, [reload]);

  const setPetGear = useCallback(
    async (id: number, field: 'outfit' | 'house', value: string | null) => {
      await db.setPetGear(id, field, value);
      haptic('light');
      await reload();
    },
    [reload],
  );

  const renamePet = useCallback(
    async (id: number, name: string) => {
      const pet = dataRef.current.pets.find((p) => p.id === id);
      const clean = name.trim();
      if (!pet || !clean || clean === pet.name) return;
      await db.renamePet(id, clean);
      await reload();
    },
    [reload],
  );

  const finishFocus = useCallback(
    async (minutes: number) => {
      const xp = focusXp(minutes);
      await db.addXpEvent(`focus:${new Date().toISOString()}`, xp);
      playSound('chime');
      haptic('success');
      await reload({ celebrate: true });
      return xp;
    },
    [reload],
  );

  const isCompanion = useCallback(
    (taskId: number, dateKey: string) => {
      const comp = data.settings.companion;
      return !!comp && comp.date === dateKey && comp.taskId === taskId;
    },
    [data.settings.companion],
  );

  const restoreBackup = useCallback(
    async (backup: unknown) => {
      await db.importAll(backup);
      await reload();
    },
    [reload],
  );

  const applyPromo = useCallback(
    async (code: string) => {
      if (code.trim().toLowerCase() !== PROMO_CODE) return null;
      const cur = dataRef.current;
      const owned = new Set(cur.pets.map((p) => p.breed));
      const ownedItems = new Set(cur.items);
      const cats = BREEDS.filter((b) => !owned.has(b.id)).map((b, i) => ({ breed: b.id, name: CAT_NAMES[(i * 5) % CAT_NAMES.length] }));
      const items = ITEMS.filter((i) => !ownedItems.has(i.id)).map((i) => i.id);
      await db.grantAll(cats, items);
      haptic('success');
      playSound('meow');
      await reload();
      return { cats: cats.length, items: items.length };
    },
    [reload],
  );

  const revokePromo = useCallback(async () => {
    await db.revokePromo();
    haptic('light');
    await reload();
  }, [reload]);

  const dismissCelebration = useCallback(() => setCelebrations((c) => c.slice(1)), []);

  const value = useMemo<AppContextValue>(() => {
    const doneIndex = buildCompletionIndex(data.completions);
    return {
      ready,
      error,
      data,
      today,
      colors: data.settings.theme === 'light' ? light : dark,
      doneIndex,
      level: levelInfo(data.totalXp),
      streak: computeStreak(data.tasks, doneIndex, today),
      celebrations,
      dismissCelebration,
      saveTask,
      deleteTask,
      moveTask,
      toggleTask,
      toggleSubtask,
      addCategory,
      deleteCategory,
      updateSettings,
      wallet: spendableXp(data.totalXp, data.pets, data.boxSpent),
      life: catLife(data.completions, data.pets, new Date(), data.treats),
      openBox,
      setPetGear,
      finishFocus,
      isCompanion,
      restoreBackup,
      applyPromo,
      revokePromo,
      renamePet,
    };
  }, [data, ready, error, today, celebrations, dismissCelebration, saveTask, deleteTask, moveTask, toggleTask, toggleSubtask, addCategory, deleteCategory, updateSettings, openBox, setPetGear, renamePet, finishFocus, isCompanion, restoreBackup, applyPromo, revokePromo]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp должен использоваться внутри AppProvider');
  return ctx;
}

export function useColors(): Palette {
  return useApp().colors;
}
