/**
 * Локальные уведомления. Они планируются в самом телефоне,
 * поэтому приходят, даже когда приложение закрыто, и не требуют интернета.
 * После любого изменения задач расписание уведомлений пересоздаётся заново.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { addDays, buildCompletionIndex, occurrencesOn, toDateTime, toKey } from './logic';
import type { Completion, NotificationSettings, Task } from './types';

const CHANNEL_ID = 'taskflow-reminders';
/** iOS хранит не больше 64 запланированных уведомлений — держим запас. */
const MAX_SCHEDULED = 60;
const DAYS_AHEAD = 7;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let channelReady = false;

/** Канал уведомлений Android; если создать его не удалось — системный канал по умолчанию. */
export function channelId(): string | undefined {
  return channelReady ? CHANNEL_ID : undefined;
}

async function ensureChannel() {
  if (Platform.OS !== 'android' || channelReady) return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Напоминания о задачах',
      importance: Notifications.AndroidImportance.HIGH,
    });
    channelReady = true;
  } catch (e) {
    // В некоторых версиях Expo Go создание канала не работает — уведомления пойдут в канал по умолчанию.
    console.warn('Канал уведомлений не создан, используется стандартный', e);
  }
}

/** Запрашивает разрешение на уведомления. Никогда не выбрасывает ошибку: при сбое возвращает false. */
export async function ensurePermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    let granted = current.granted;
    if (!granted && current.canAskAgain) {
      granted = (await Notifications.requestPermissionsAsync()).granted;
    }
    if (granted) await ensureChannel();
    return granted;
  } catch (e) {
    console.warn('Не удалось получить разрешение на уведомления', e);
    return false;
  }
}

interface Planned {
  at: Date;
  title: string;
  body: string;
}

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function tasksWord(n: number) {
  return `${n} ${plural(n, 'задача', 'задачи', 'задач')}`;
}

/** Строит список уведомлений на ближайшие дни (функция без побочных эффектов). */
export function planNotifications(
  tasks: Task[],
  completions: Completion[],
  s: NotificationSettings,
  now: Date = new Date(),
): Planned[] {
  if (!s.enabled) return [];
  const done = buildCompletionIndex(completions);
  const today = toKey(now);
  const list: Planned[] = [];

  for (let i = 0; i < DAYS_AHEAD; i++) {
    const key = addDays(today, i);
    const occ = occurrencesOn(tasks, done, key, today);
    const open = occ.filter((o) => !o.done);

    if (s.morningEnabled) {
      list.push({
        at: toDateTime(key, s.morningTime),
        title: 'Доброе утро! ☀️',
        body: occ.length
          ? `На сегодня запланировано: ${tasksWord(occ.length)}. Вперёд за XP!`
          : 'На сегодня задач нет. Запланируйте что-нибудь полезное.',
      });
    }

    if (s.taskReminders) {
      for (const o of open) {
        if (!o.task.time) continue;
        const at = toDateTime(key, o.task.time);
        list.push({ at, title: `⏰ ${o.task.title}`, body: 'Пора выполнить задачу.' });
        if (s.beforeMinutes > 0) {
          list.push({
            at: new Date(at.getTime() - s.beforeMinutes * 60000),
            title: `Скоро дедлайн: ${o.task.title}`,
            body: `Осталось ${s.beforeMinutes} мин.`,
          });
        }
      }
    }

    // Напоминание о невыполненных — только на сегодня: про будущее ещё неизвестно.
    if (s.unfinishedEnabled && i === 0 && open.length > 0) {
      list.push({
        at: toDateTime(key, s.unfinishedTime),
        title: 'Остались невыполненные задачи',
        body: `Не выполнено: ${tasksWord(open.length)}. Ещё есть время сохранить серию 🔥`,
      });
    }

    if (s.eveningEnabled) {
      list.push({
        at: toDateTime(key, s.eveningTime),
        title: 'Итоги дня 🌙',
        body: 'Загляните в TaskFlow: посмотрите прогресс и спланируйте завтра.',
      });
    }
  }

  return list
    .filter((p) => p.at.getTime() > now.getTime() + 5000)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);
}

let running: Promise<void> = Promise.resolve();

/** Пересоздаёт все уведомления. Вызовы выстраиваются в очередь, чтобы не мешать друг другу. */
export function rescheduleAll(tasks: Task[], completions: Completion[], s: NotificationSettings): Promise<void> {
  running = running.then(async () => {
    if (Platform.OS === 'web') return;
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!s.enabled) return;
      const perm = await Notifications.getPermissionsAsync();
      if (!perm.granted) return;
      for (const p of planNotifications(tasks, completions, s)) {
        await Notifications.scheduleNotificationAsync({
          content: { title: p.title, body: p.body, sound: true },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: channelId() },
        });
      }
    } catch (e) {
      console.warn('Не удалось запланировать уведомления', e);
    }
  });
  return running;
}
