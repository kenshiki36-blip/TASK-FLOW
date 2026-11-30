/**
 * «Мир котиков»: общий список полосок над задачами, видимых сейчас на экране.
 * Через него котики ходят друг к другу в гости — прыгают на соседние задачи.
 */
import type { CatLook } from './catArt';

/** Котик, который может переходить с задачи на задачу. */
export interface CatActor {
  key: string;
  /** Полоска (задача), где котик живёт. */
  homeStrip: string;
  look: CatLook;
  outfit: string | null;
  house: string | null;
  size: number;
  name: string;
}

export interface StripHandle {
  id: string;
  /** Положение на экране по вертикали — чтобы находить соседей. */
  y: number;
  /** Сколько ещё котиков поместится (на одной задаче — не больше двух). */
  room: () => number;
  /** Принять котика (он прилетает прыжком сверху). */
  receive: (a: CatActor) => void;
}

const strips = new Map<string, StripHandle>();
/** Где сейчас находится котик полоски X (если в гостях). */
const location = new Map<string, string>();

export const catWorld = {
  register(h: StripHandle) {
    strips.set(h.id, h);
  },
  unregister(id: string) {
    strips.delete(id);
  },
  get(id: string): StripHandle | undefined {
    return strips.get(id);
  },
  setLocation(homeStrip: string, at: string) {
    if (homeStrip === at) location.delete(homeStrip);
    else location.set(homeStrip, at);
  },
  locationOf(homeStrip: string): string | undefined {
    return location.get(homeStrip);
  },
  /** Ближайшая соседняя задача, где есть место (иногда — вторая по близости). */
  neighbor(id: string): StripHandle | null {
    const me = strips.get(id);
    if (!me) return null;
    const list = [...strips.values()]
      .filter((h) => h.id !== id && h.room() > 0 && Math.abs(h.y - me.y) < 700)
      .sort((a, b) => Math.abs(a.y - me.y) - Math.abs(b.y - me.y));
    if (!list.length) return null;
    return list.length > 1 && Math.random() < 0.3 ? list[1] : list[0];
  },
};
