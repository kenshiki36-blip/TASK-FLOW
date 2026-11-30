export type Priority = 'low' | 'medium' | 'high';
export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export interface Category {
  id: number;
  name: string;
  color: string;
  icon: string;
  isCustom: boolean;
}

export interface Subtask {
  id: number;
  taskId: number;
  title: string;
  /** Дата (YYYY-MM-DD), в которую подзадача отмечена выполненной, или null. */
  doneDate: string | null;
  position: number;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  /** Дата выполнения (для повторяющихся — дата начала), формат YYYY-MM-DD, местное время. */
  dateKey: string;
  /** Время HH:MM или null, если время не задано. */
  time: string | null;
  priority: Priority;
  categoryId: number | null;
  repeat: Repeat;
  createdAt: string;
  subtasks: Subtask[];
}

export interface Completion {
  taskId: number;
  dateKey: string;
  title: string;
  priority: Priority;
  categoryId: number | null;
  xp: number;
  completedAt: string;
}

export interface NotificationSettings {
  enabled: boolean;
  taskReminders: boolean;
  /** За сколько минут до срока предупреждать (0 — не предупреждать заранее). */
  beforeMinutes: number;
  morningEnabled: boolean;
  morningTime: string;
  eveningEnabled: boolean;
  eveningTime: string;
  unfinishedEnabled: boolean;
  unfinishedTime: string;
}

export interface Settings {
  userName: string;
  theme: 'dark' | 'light';
  notifications: NotificationSettings;
  /** Котики на задачах двигаются (иначе спокойно спят). */
  liveCats: boolean;
  /** Звуки котиков. */
  sounds: boolean;
  /** Котик-спутник дня: задача с двойным XP. */
  companion: { date: string; taskId: number } | null;
}

/** Одно «появление» задачи в конкретный день (у повторяющихся их много). */
export interface Occurrence {
  task: Task;
  dateKey: string;
  done: boolean;
  overdue: boolean;
}
