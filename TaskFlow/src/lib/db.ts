/**
 * Работа с базой SQLite на телефоне. Все данные хранятся локально
 * и сохраняются сразу после каждого изменения.
 * Слой специально отделён: позже сюда можно добавить облачную синхронизацию.
 */
import * as SQLite from 'expo-sqlite';
import type { PetCat, Treat } from './cats';
import type { Category, Completion, Priority, Repeat, Settings, Subtask, Task } from './types';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

const SCHEMA_VERSION = 3;

export const DEFAULT_CATEGORIES: Omit<Category, 'id'>[] = [
  { name: 'Учёба', color: '#5B8CFF', icon: 'school', isCustom: false },
  { name: 'Спорт', color: '#22C55E', icon: 'barbell', isCustom: false },
  { name: 'Работа', color: '#F59E0B', icon: 'briefcase', isCustom: false },
  { name: 'Саморазвитие', color: '#A855F7', icon: 'bulb', isCustom: false },
  { name: 'Личное', color: '#EC4899', icon: 'heart', isCustom: false },
];

export const DEFAULT_SETTINGS: Settings = {
  userName: '',
  theme: 'dark',
  notifications: {
    enabled: true,
    taskReminders: true,
    beforeMinutes: 15,
    morningEnabled: true,
    morningTime: '08:00',
    eveningEnabled: true,
    eveningTime: '21:00',
    unfinishedEnabled: true,
    unfinishedTime: '19:00',
  },
  liveCats: true,
  sounds: true,
  companion: null,
};

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('taskflow.db');
      await migrate(db);
      return db;
    })();
  }
  return dbPromise;
}

async function migrate(db: SQLite.SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version >= SCHEMA_VERSION) return;
  if (version < 1) await migrateV1(db);
  if (version < 2) await migrateV2(db);
  if (version < 3) await migrateV3(db);
  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

/** Версия 3: одежда и домики, журнал коробок, мешки корма. */
async function migrateV3(db: SQLite.SQLiteDatabase) {
  const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(cats)');
  if (!cols.some((c) => c.name === 'outfit')) await db.execAsync('ALTER TABLE cats ADD COLUMN outfit TEXT');
  if (!cols.some((c) => c.name === 'house')) await db.execAsync('ALTER TABLE cats ADD COLUMN house TEXT');
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS box_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      cost INTEGER NOT NULL,
      kind TEXT NOT NULL,
      result TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS treats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      food INTEGER NOT NULL,
      water INTEGER NOT NULL
    );
  `);
}

/** Версия 2: коллекция котиков; двое стартовых котиков бесплатно. */
async function migrateV2(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS cats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      breed TEXT NOT NULL,
      variant INTEGER NOT NULL DEFAULT 0,
      name TEXT NOT NULL,
      cost INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ''
    );
  `);
  const n = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM cats');
  if (!n || n.n === 0) {
    await db.runAsync("INSERT INTO cats (breed, variant, name, cost, created_at) VALUES ('domestic', 0, 'Мурка', 0, '')");
    await db.runAsync("INSERT INTO cats (breed, variant, name, cost, created_at) VALUES ('domestic', 1, 'Барсик', 0, '')");
  }
}

async function migrateV1(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      icon TEXT NOT NULL,
      is_custom INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      date_key TEXT NOT NULL,
      time TEXT,
      priority TEXT NOT NULL DEFAULT 'medium',
      category_id INTEGER,
      repeat TEXT NOT NULL DEFAULT 'none',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS subtasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      done_date TEXT,
      position INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS completions (
      task_id INTEGER NOT NULL,
      date_key TEXT NOT NULL,
      title TEXT NOT NULL,
      priority TEXT NOT NULL,
      category_id INTEGER,
      xp INTEGER NOT NULL,
      completed_at TEXT NOT NULL,
      PRIMARY KEY (task_id, date_key)
    );
    CREATE TABLE IF NOT EXISTS xp_events (
      key TEXT PRIMARY KEY,
      amount INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      unlocked_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_date ON tasks(date_key);
    CREATE INDEX IF NOT EXISTS idx_completions_date ON completions(date_key);
  `);

  const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM categories');
  if (!count || count.n === 0) {
    for (const c of DEFAULT_CATEGORIES) {
      await db.runAsync('INSERT INTO categories (name, color, icon, is_custom) VALUES (?, ?, ?, 0)', c.name, c.color, c.icon);
    }
  }
}

// ---------- Чтение ----------

interface TaskRow {
  id: number;
  title: string;
  description: string;
  date_key: string;
  time: string | null;
  priority: Priority;
  category_id: number | null;
  repeat: Repeat;
  created_at: string;
}

export interface Snapshot {
  tasks: Task[];
  categories: Category[];
  completions: Completion[];
  totalXp: number;
  settings: Settings;
  achievements: Record<string, string>;
  pets: PetCat[];
  /** Полученные украшения (одежда и домики). */
  items: string[];
  /** Сколько XP потрачено на коробки (новым способом, через журнал). */
  boxSpent: number;
  treats: Treat[];
  /** Что выдал промокод (чтобы можно было всё откатить), или null. */
  promo: PromoGrant | null;
}

export interface PromoGrant {
  petIds: number[];
  items: string[];
}

export async function loadAll(): Promise<Snapshot> {
  const db = await getDb();
  const [taskRows, subRows, catRows, compRows, xpRow, settingRows, achRows, petRows, itemRows, boxRow, treatRows] = await Promise.all([
    db.getAllAsync<TaskRow>('SELECT * FROM tasks ORDER BY id'),
    db.getAllAsync<{ id: number; task_id: number; title: string; done_date: string | null; position: number }>(
      'SELECT * FROM subtasks ORDER BY position, id',
    ),
    db.getAllAsync<{ id: number; name: string; color: string; icon: string; is_custom: number }>('SELECT * FROM categories ORDER BY id'),
    db.getAllAsync<{
      task_id: number;
      date_key: string;
      title: string;
      priority: Priority;
      category_id: number | null;
      xp: number;
      completed_at: string;
    }>('SELECT * FROM completions ORDER BY completed_at DESC'),
    db.getFirstAsync<{ total: number | null }>('SELECT SUM(amount) AS total FROM xp_events'),
    db.getAllAsync<{ key: string; value: string }>('SELECT * FROM settings'),
    db.getAllAsync<{ id: string; unlocked_at: string }>('SELECT * FROM achievements'),
    db.getAllAsync<{ id: number; breed: string; variant: number; name: string; cost: number; created_at: string; outfit: string | null; house: string | null }>(
      'SELECT * FROM cats ORDER BY id',
    ),
    db.getAllAsync<{ id: string }>('SELECT id FROM items ORDER BY created_at'),
    db.getFirstAsync<{ total: number | null }>('SELECT SUM(cost) AS total FROM box_log'),
    db.getAllAsync<{ created_at: string; food: number; water: number }>('SELECT * FROM treats ORDER BY created_at'),
  ]);

  const subsByTask = new Map<number, Subtask[]>();
  for (const s of subRows) {
    const list = subsByTask.get(s.task_id) ?? [];
    list.push({ id: s.id, taskId: s.task_id, title: s.title, doneDate: s.done_date, position: s.position });
    subsByTask.set(s.task_id, list);
  }

  const settings: Settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  let promo: PromoGrant | null = null;
  for (const r of settingRows) {
    try {
      const v = JSON.parse(r.value);
      if (r.key === 'notifications') settings.notifications = { ...settings.notifications, ...v };
      else if (r.key === 'userName') settings.userName = v;
      else if (r.key === 'theme') settings.theme = v;
      else if (r.key === 'liveCats') settings.liveCats = !!v;
      else if (r.key === 'sounds') settings.sounds = !!v;
      else if (r.key === 'companion') settings.companion = v && typeof v.taskId === 'number' ? v : null;
      else if (r.key === 'promo' && v && Array.isArray(v.petIds) && Array.isArray(v.items)) promo = v;
    } catch {
      // повреждённое значение — оставляем значение по умолчанию
    }
  }

  const achievements: Record<string, string> = {};
  for (const a of achRows) achievements[a.id] = a.unlocked_at;

  return {
    tasks: taskRows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      dateKey: r.date_key,
      time: r.time,
      priority: r.priority,
      categoryId: r.category_id,
      repeat: r.repeat,
      createdAt: r.created_at,
      subtasks: subsByTask.get(r.id) ?? [],
    })),
    categories: catRows.map((c) => ({ id: c.id, name: c.name, color: c.color, icon: c.icon, isCustom: !!c.is_custom })),
    completions: compRows.map((c) => ({
      taskId: c.task_id,
      dateKey: c.date_key,
      title: c.title,
      priority: c.priority,
      categoryId: c.category_id,
      xp: c.xp,
      completedAt: c.completed_at,
    })),
    totalXp: xpRow?.total ?? 0,
    settings,
    achievements,
    pets: petRows.map((p) => ({
      id: p.id,
      breed: p.breed,
      variant: p.variant,
      name: p.name,
      cost: p.cost,
      createdAt: p.created_at,
      outfit: p.outfit ?? null,
      house: p.house ?? null,
    })),
    items: itemRows.map((i) => i.id),
    boxSpent: boxRow?.total ?? 0,
    treats: treatRows.map((t) => ({ at: t.created_at, food: t.food, water: t.water })),
    promo,
  };
}

// ---------- Задачи ----------

export interface TaskInput {
  title: string;
  description: string;
  dateKey: string;
  time: string | null;
  priority: Priority;
  categoryId: number | null;
  repeat: Repeat;
  subtasks: { id?: number; title: string; doneDate: string | null }[];
}

export async function saveTask(id: number | null, input: TaskInput): Promise<number> {
  const db = await getDb();
  let taskId = id ?? 0;
  await db.withTransactionAsync(async () => {
    if (id == null) {
      const res = await db.runAsync(
        'INSERT INTO tasks (title, description, date_key, time, priority, category_id, repeat, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        input.title,
        input.description,
        input.dateKey,
        input.time,
        input.priority,
        input.categoryId,
        input.repeat,
        new Date().toISOString(),
      );
      taskId = Number(res.lastInsertRowId);
    } else {
      await db.runAsync(
        'UPDATE tasks SET title = ?, description = ?, date_key = ?, time = ?, priority = ?, category_id = ?, repeat = ? WHERE id = ?',
        input.title,
        input.description,
        input.dateKey,
        input.time,
        input.priority,
        input.categoryId,
        input.repeat,
        id,
      );
    }
    const keepIds = input.subtasks.filter((s) => s.id != null).map((s) => s.id as number);
    if (keepIds.length) {
      await db.runAsync(
        `DELETE FROM subtasks WHERE task_id = ? AND id NOT IN (${keepIds.map(() => '?').join(',')})`,
        taskId,
        ...keepIds,
      );
    } else {
      await db.runAsync('DELETE FROM subtasks WHERE task_id = ?', taskId);
    }
    for (let i = 0; i < input.subtasks.length; i++) {
      const s = input.subtasks[i];
      if (s.id != null) {
        await db.runAsync('UPDATE subtasks SET title = ?, done_date = ?, position = ? WHERE id = ?', s.title, s.doneDate, i, s.id);
      } else {
        await db.runAsync('INSERT INTO subtasks (task_id, title, done_date, position) VALUES (?, ?, ?, ?)', taskId, s.title, s.doneDate, i);
      }
    }
  });
  return taskId;
}

export async function deleteTask(id: number) {
  const db = await getDb();
  // История выполнений и полученный XP сохраняются — заработанное не отнимается.
  await db.runAsync('DELETE FROM tasks WHERE id = ?', id);
}

export async function moveTask(id: number, dateKey: string) {
  const db = await getDb();
  await db.runAsync('UPDATE tasks SET date_key = ? WHERE id = ?', dateKey, id);
}

export async function setSubtaskDone(subtaskId: number, doneDate: string | null) {
  const db = await getDb();
  await db.runAsync('UPDATE subtasks SET done_date = ? WHERE id = ?', doneDate, subtaskId);
}

// ---------- Выполнение и XP ----------

export async function addCompletion(c: Completion) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT OR IGNORE INTO completions (task_id, date_key, title, priority, category_id, xp, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      c.taskId,
      c.dateKey,
      c.title,
      c.priority,
      c.categoryId,
      c.xp,
      c.completedAt,
    );
    // Ключ уникален: XP за одно и то же выполнение нельзя получить дважды.
    await db.runAsync(
      'INSERT OR IGNORE INTO xp_events (key, amount, created_at) VALUES (?, ?, ?)',
      `task:${c.taskId}:${c.dateKey}`,
      c.xp,
      c.completedAt,
    );
  });
}

export async function removeCompletion(taskId: number, dateKey: string) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM completions WHERE task_id = ? AND date_key = ?', taskId, dateKey);
    await db.runAsync('DELETE FROM xp_events WHERE key = ?', `task:${taskId}:${dateKey}`);
  });
}

/** Разовая награда XP (например, за фокус-сессию). Ключ должен быть уникальным. */
export async function addXpEvent(key: string, amount: number) {
  const db = await getDb();
  await db.runAsync('INSERT OR IGNORE INTO xp_events (key, amount, created_at) VALUES (?, ?, ?)', key, amount, new Date().toISOString());
}

export async function setDailyBonus(dateKey: string, amount: number | null) {
  const db = await getDb();
  const key = `bonus:${dateKey}`;
  if (amount == null) await db.runAsync('DELETE FROM xp_events WHERE key = ?', key);
  else await db.runAsync('INSERT OR IGNORE INTO xp_events (key, amount, created_at) VALUES (?, ?, ?)', key, amount, new Date().toISOString());
}

export async function hasDailyBonus(dateKey: string): Promise<boolean> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM xp_events WHERE key = ?', `bonus:${dateKey}`);
  return !!row && row.n > 0;
}

// ---------- Категории ----------

export async function addCategory(name: string, color: string, icon: string): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync('INSERT INTO categories (name, color, icon, is_custom) VALUES (?, ?, ?, 1)', name, color, icon);
  return Number(res.lastInsertRowId);
}

export async function deleteCategory(id: number) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE tasks SET category_id = NULL WHERE category_id = ?', id);
    await db.runAsync('DELETE FROM categories WHERE id = ? AND is_custom = 1', id);
  });
}

// ---------- Резервная копия ----------

const BACKUP_TABLES = ['categories', 'tasks', 'subtasks', 'completions', 'xp_events', 'settings', 'achievements', 'cats', 'items', 'box_log', 'treats'];

export interface Backup {
  app: 'TaskFlow';
  schema: number;
  createdAt: string;
  tables: Record<string, Record<string, unknown>[]>;
}

/** Все данные приложения одним объектом (для файла резервной копии). */
export async function exportAll(): Promise<Backup> {
  const db = await getDb();
  const tables: Backup['tables'] = {};
  for (const t of BACKUP_TABLES) tables[t] = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${t}`);
  return { app: 'TaskFlow', schema: SCHEMA_VERSION, createdAt: new Date().toISOString(), tables };
}

/** Заменить все данные данными из резервной копии. Бросает ошибку, если файл не подходит. */
export async function importAll(data: unknown): Promise<void> {
  const b = data as Partial<Backup>;
  if (!b || b.app !== 'TaskFlow' || typeof b.tables !== 'object' || !b.tables) throw new Error('Это не файл резервной копии TaskFlow');
  if ((b.schema ?? 0) > SCHEMA_VERSION) throw new Error('Копия сделана более новой версией приложения. Сначала обновите приложение.');
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    // Сначала очищаем всё, чтобы от старых данных ничего не осталось (даже таблицы, которых нет в файле).
    for (const t of [...BACKUP_TABLES].reverse()) await db.runAsync(`DELETE FROM ${t}`);
    for (const t of BACKUP_TABLES) {
      const rows = b.tables![t];
      if (!Array.isArray(rows)) continue;
      // Берём только настоящие столбцы таблицы — лишнее из файла игнорируется.
      const cols = (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name);
      for (const row of rows) {
        const keys = Object.keys(row).filter((k) => cols.includes(k));
        if (!keys.length) continue;
        await db.runAsync(
          `INSERT OR REPLACE INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
          ...keys.map((k) => row[k] as SQLite.SQLiteBindValue),
        );
      }
    }
    // В старой копии могло не быть котиков — без них задачи остались бы пустыми.
    const n = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM cats');
    if (!n || n.n === 0) {
      await db.runAsync("INSERT INTO cats (breed, variant, name, cost, created_at) VALUES ('domestic', 0, 'Мурка', 0, '')");
      await db.runAsync("INSERT INTO cats (breed, variant, name, cost, created_at) VALUES ('domestic', 1, 'Барсик', 0, '')");
    }
  });
}

// ---------- Промокод ----------

/**
 * Выдать все породы и все вещи, которых ещё нет. Что именно выдано —
 * запоминается, чтобы потом откатить ровно это (своё, полученное честно, не трогаем).
 */
export async function grantAll(cats: { breed: string; name: string }[], items: string[]): Promise<PromoGrant> {
  const db = await getDb();
  const now = new Date().toISOString();
  const prevRow = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'promo'");
  const prev: PromoGrant = prevRow ? JSON.parse(prevRow.value) : { petIds: [], items: [] };
  const added: PromoGrant = { petIds: [...prev.petIds], items: [...prev.items] };
  await db.withTransactionAsync(async () => {
    for (const c of cats) {
      const r = await db.runAsync('INSERT INTO cats (breed, variant, name, cost, created_at) VALUES (?, 0, ?, 0, ?)', c.breed, c.name, now);
      added.petIds.push(r.lastInsertRowId);
    }
    for (const id of items) {
      const r = await db.runAsync('INSERT OR IGNORE INTO items (id, created_at) VALUES (?, ?)', id, now);
      if (r.changes > 0) added.items.push(id);
    }
    await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('promo', ?)", JSON.stringify(added));
  });
  return added;
}

/** Откатить промокод: убрать выданных котиков и вещи, снять эти вещи с котиков. */
export async function revokePromo(): Promise<void> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'promo'");
  if (!row) return;
  const g: PromoGrant = JSON.parse(row.value);
  await db.withTransactionAsync(async () => {
    for (const id of g.petIds) await db.runAsync('DELETE FROM cats WHERE id = ?', id);
    for (const it of g.items) {
      await db.runAsync('DELETE FROM items WHERE id = ?', it);
      await db.runAsync('UPDATE cats SET outfit = NULL WHERE outfit = ?', it);
      await db.runAsync('UPDATE cats SET house = NULL WHERE house = ?', it);
    }
    await db.runAsync("DELETE FROM settings WHERE key = 'promo'");
  });
}

// ---------- Котики ----------

export async function addPet(breed: string, variant: number, name: string, cost: number): Promise<number> {
  const db = await getDb();
  const r = await db.runAsync(
    'INSERT INTO cats (breed, variant, name, cost, created_at) VALUES (?, ?, ?, ?, ?)',
    breed,
    variant,
    name,
    cost,
    new Date().toISOString(),
  );
  return r.lastInsertRowId;
}

/** Записать открытие коробки и её результат одной транзакцией. */
export async function recordBox(
  cost: number,
  result: { kind: 'cat'; breed: string; variant: number; name: string } | { kind: 'item'; item: string } | { kind: 'treat'; food: number; water: number },
): Promise<number | null> {
  const db = await getDb();
  const now = new Date().toISOString();
  let petId: number | null = null;
  await db.withTransactionAsync(async () => {
    const label = result.kind === 'cat' ? result.breed : result.kind === 'item' ? result.item : 'treat';
    await db.runAsync('INSERT INTO box_log (created_at, cost, kind, result) VALUES (?, ?, ?, ?)', now, cost, result.kind, label);
    if (result.kind === 'cat') {
      const r = await db.runAsync(
        'INSERT INTO cats (breed, variant, name, cost, created_at) VALUES (?, ?, ?, 0, ?)',
        result.breed,
        result.variant,
        result.name,
        now,
      );
      petId = r.lastInsertRowId;
    } else if (result.kind === 'item') {
      await db.runAsync('INSERT OR IGNORE INTO items (id, created_at) VALUES (?, ?)', result.item, now);
    } else {
      await db.runAsync('INSERT INTO treats (created_at, food, water) VALUES (?, ?, ?)', now, result.food, result.water);
    }
  });
  return petId;
}

export async function setPetGear(id: number, field: 'outfit' | 'house', value: string | null) {
  const db = await getDb();
  await db.runAsync(`UPDATE cats SET ${field === 'outfit' ? 'outfit' : 'house'} = ? WHERE id = ?`, value, id);
}

export async function renamePet(id: number, name: string) {
  const db = await getDb();
  await db.runAsync('UPDATE cats SET name = ? WHERE id = ?', name, id);
}

// ---------- Настройки и достижения ----------

export async function saveSetting(key: keyof Settings, value: unknown) {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(value));
}

export async function unlockAchievement(id: string) {
  const db = await getDb();
  await db.runAsync('INSERT OR IGNORE INTO achievements (id, unlocked_at) VALUES (?, ?)', id, new Date().toISOString());
}
