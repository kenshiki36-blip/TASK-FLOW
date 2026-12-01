/**
 * Быстрое добавление задачи одной строкой, например:
 * «купить хлеб завтра в 18:00», «тренировка в пятницу вечером #спорт !»,
 * «отчёт 5 декабря важно», «позвонить маме через 3 дня».
 * Из строки достаются дата, время, приоритет и категория; остальное — название.
 */
import type { Category, Priority, Repeat } from './types';

export interface QuickResult {
  title: string;
  dateKey: string;
  time: string | null;
  priority: Priority;
  categoryId: number | null;
  repeat: Repeat;
  /** Что удалось распознать — для подсказки под полем. */
  found: { date?: string; time?: string; priority?: boolean; category?: string; repeat?: string };
}

const pad = (n: number) => (n < 10 ? '0' + n : String(n));
// Свои маленькие функции дат (файл не зависит от других модулей — его удобно тестировать).
const fromKey = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)), 12);
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (k: string, n: number) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return toKey(d);
};
const weekdayMon = (k: string) => (fromKey(k).getDay() + 6) % 7;
const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');

const WEEKDAYS: [string, number][] = [
  ['понедельник|пн', 0],
  ['вторник|вт', 1],
  ['сред[ау]|ср', 2],
  ['четверг|чт', 3],
  ['пятниц[ау]|пт', 4],
  ['суббот[ау]|сб', 5],
  ['воскресенье|вс', 6],
];
const MONTHS = ['январ', 'феврал', 'март', 'апрел', 'ма', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'];

export function parseQuick(input: string, today: string, categories: Category[] = []): QuickResult {
  let text = ' ' + input.trim() + ' ';
  const found: QuickResult['found'] = {};
  let dateKey = today;
  let time: string | null = null;
  let priority: Priority = 'medium';
  let categoryId: number | null = null;
  let repeat: Repeat = 'none';

  /** Найти шаблон (без учёта регистра и «ё»), вырезать его из текста. */
  const take = (re: RegExp): RegExpExecArray | null => {
    const m = re.exec(norm(text));
    if (!m) return null;
    text = text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length);
    return m;
  };

  // Категория: #спорт
  const tag = take(/\s#([\p{L}\d_-]+)/u);
  if (tag) {
    const cat = categories.find((c) => norm(c.name).startsWith(tag[1]) || tag[1].startsWith(norm(c.name)));
    if (cat) {
      categoryId = cat.id;
      found.category = cat.name;
    }
  }

  // Приоритет: «!», «важно», «срочно»
  if (take(/\s(?:!+|важно|срочно)(?=\s)/)) {
    priority = 'high';
    found.priority = true;
  } else if (take(/\s(?:не\s?срочно|потом|когда-нибудь)(?=\s)/)) {
    priority = 'low';
  }

  // Повтор
  if (take(/\s(?:каждый день|ежедневно)(?=\s)/)) {
    repeat = 'daily';
    found.repeat = 'каждый день';
  } else if (take(/\s(?:по будням)(?=\s)/)) {
    repeat = 'weekdays';
    found.repeat = 'по будням';
  } else if (take(/\s(?:каждую неделю|еженедельно)(?=\s)/)) {
    repeat = 'weekly';
    found.repeat = 'каждую неделю';
  } else if (take(/\s(?:каждый месяц|ежемесячно)(?=\s)/)) {
    repeat = 'monthly';
    found.repeat = 'каждый месяц';
  }

  // Время: «в 18:00», «в 9.30», «в 7», «18:45»; «утром/днём/вечером»
  // «10.01» без «в» — это дата, а не время; поэтому точка допускается только после «в».
  let m = take(/\s(?:в\s(\d{1,2})[:.](\d{2})|(\d{1,2}):(\d{2}))(?=\s)/);
  if (m) {
    const hh = Number(m[1] ?? m[3]);
    const mm = m[2] ?? m[4];
    if (hh < 24 && Number(mm) < 60) time = `${pad(hh)}:${mm}`;
  }
  if (!time) {
    m = take(/\sв\s(\d{1,2})(?:\s?час(?:а|ов)?)?(?=\s)(?!\s*(?:январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр))/);
    if (m && Number(m[1]) < 24) time = `${pad(Number(m[1]))}:00`;
  }
  if (!time) {
    if (take(/\sутром(?=\s)/)) time = '09:00';
    else if (take(/\sдн[её]м(?=\s)/)) time = '13:00';
    else if (take(/\sвечером(?=\s)/)) time = '19:00';
    else if (take(/\sночью(?=\s)/)) time = '23:00';
  }
  if (time) found.time = time;

  // Дата
  let dm: RegExpExecArray | null;
  if (take(/\sпослезавтра(?=\s)/)) {
    dateKey = addDays(today, 2);
    found.date = 'послезавтра';
  } else if (take(/\sзавтра(?=\s)/)) {
    dateKey = addDays(today, 1);
    found.date = 'завтра';
  } else if (take(/\sсегодня(?=\s)/)) {
    found.date = 'сегодня';
  } else if ((dm = take(/\sчерез\s(\d{1,3})\s(?:дн(?:я|ей|ь)|день)(?=\s)/))) {
    dateKey = addDays(today, Number(dm[1]));
    found.date = `через ${dm[1]} дн.`;
  } else if (take(/\sчерез\sнеделю(?=\s)/)) {
    dateKey = addDays(today, 7);
    found.date = 'через неделю';
  } else if ((dm = take(/\s(\d{1,2})[.\/](\d{1,2})(?:[.\/](\d{2,4}))?(?=\s)/))) {
    const d = Number(dm[1]);
    const mo = Number(dm[2]);
    let y = dm[3] ? Number(dm[3]) : Number(today.slice(0, 4));
    if (y < 100) y += 2000;
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
      let key = `${y}-${pad(mo)}-${pad(d)}`;
      if (!dm[3] && key < today) key = `${y + 1}-${pad(mo)}-${pad(d)}`;
      dateKey = key;
      found.date = `${d}.${pad(mo)}`;
    }
  } else if ((dm = take(/\s(\d{1,2})\s(январ|феврал|март|апрел|ма[йя]|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-я]*(?=\s)/))) {
    const d = Number(dm[1]);
    const mo = MONTHS.findIndex((p) => dm![2].startsWith(p)) + 1;
    let y = Number(today.slice(0, 4));
    let key = `${y}-${pad(mo)}-${pad(d)}`;
    if (key < today) key = `${++y}-${pad(mo)}-${pad(d)}`;
    dateKey = key;
    found.date = `${d} ${dm[2]}…`;
  } else {
    for (const [re, wd] of WEEKDAYS) {
      const w = take(new RegExp(String.raw`\s(?:(?:в|во)\s)?(?:${re})(?=\s)`));
      if (w) {
        const diff = (wd - weekdayMon(today) + 7) % 7;
        dateKey = addDays(today, diff);
        found.date = diff === 0 ? 'сегодня' : `через ${diff} дн.`;
        break;
      }
    }
  }

  const title = text
    .replace(/\s+/g, ' ')
    .replace(/\s(?:в|во|на|к)\s*$/i, '')
    .trim();
  return { title: title ? title[0].toUpperCase() + title.slice(1) : '', dateKey, time, priority, categoryId, repeat, found };
}
