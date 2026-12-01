/**
 * Живые котики над карточкой задачи. На полоске живут несколько своих котиков,
 * а иногда в гости прыгают котики с соседних задач.
 *
 * У каждого котика своя «жизнь»: гуляет, спит (клубочком или в домике)
 * от 10 секунд до минуты, потом медленно открывает глаза, зевает и потягивается,
 * мяукает, вылизывается, катает клубок, охотится на мышку (ловит её или мышка
 * спрыгивает вниз). Время от времени котики собираются вместе: спят в обнимку,
 * догоняют друг друга, катают клубок вдвоём, здороваются.
 * Анимация останавливается, когда экран не виден или приложение свёрнуто.
 */
import * as Haptics from 'expo-haptics';
import { useIsFocused } from 'expo-router';
import React, { useEffect, useId, useRef, useState } from 'react';
import { Animated, AppState, Easing, Platform, Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Pose, mousePixels } from '../lib/catArt';
import { CatActor, catWorld } from '../lib/catWorld';
import { playSound } from '../lib/sound';
import { CatArt } from './Cat';

export const CAT_W = 64;
/** Высота полосы над карточкой, где живут котики. */
export const STRIP_H = 56;
const FLOOR_K = 62 / 70; // где у рисунка «пол» (доля высоты)
const YARN_R = 6.5;
const MOUSE_SCALE = 1.4;
const MOUSE_W = 22 * MOUSE_SCALE;
const MOUSE_H = 9 * MOUSE_SCALE;
/** Сколько котиков помещается на одной задаче (свои + гости). */
const MAX_PER_STRIP = 5;
/** Сон: от 10 секунд до минуты. */
const SLEEP_MIN = 10000;
const SLEEP_MAX = 60000;

type Solo = 'walk' | 'sleep' | 'meow' | 'groom' | 'yarn' | 'mouse';
type Group = 'greet' | 'sleepTogether' | 'chase' | 'yarnTogether';
const SOLO: [Solo, number][] = [
  ['sleep', 3],
  ['walk', 3],
  ['groom', 2],
  ['meow', 1.5],
  ['yarn', 1.6],
  ['mouse', 1.4],
];
const GROUP: [Group, number][] = [
  ['greet', 1],
  ['sleepTogether', 2],
  ['chase', 1.4],
  ['yarnTogether', 1.4],
];
/** Шанс, что котик пойдёт в гости между делами. */
const VISIT_CHANCE = 0.1;

function pick<T>(list: [T, number][], prev: T | null): T {
  const l = list.filter(([a]) => a !== prev);
  const total = l.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [a, w] of l) {
    if (r < w) return a;
    r -= w;
  }
  return l[0][0];
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const shuffle = <T,>(l: T[]) => [...l].sort(() => Math.random() - 0.5);

interface Runtime {
  x: Animated.Value;
  y: Animated.Value;
  op: Animated.Value;
  xVal: number;
}
interface ViewState {
  pose: Pose;
  dir: 1 | -1;
  bubble: string | null;
  /** Спит в своём домике. */
  house?: boolean;
}

export type OwnCat = Omit<CatActor, 'key' | 'homeStrip'>;

export function LiveCat({ cats, label, labelColor, animated = true }: { cats: OwnCat[]; label: string; labelColor: string; animated?: boolean }) {
  const id = useId();
  const keyOf = (petId: number) => `${id}:own:${petId}`;
  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const stripRef = useRef<React.ComponentRef<typeof View>>(null);
  const yRef = useRef(0);

  // Свежие данные своих котиков (одежда, домик, имя могли поменяться).
  const ownRef = useRef(new Map<number, OwnCat>());
  ownRef.current = new Map(cats.map((c) => [c.petId, c]));
  const ownSig = cats.map((c) => c.petId).join(',');
  const toActor = (c: OwnCat): CatActor => ({ ...c, key: keyOf(c.petId), homeStrip: id });

  const [actors, setActors] = useState<CatActor[]>(() => cats.map(toActor));
  const actorsRef = useRef(actors);
  const setActorsSync = (fn: (l: CatActor[]) => CatActor[]) => {
    actorsRef.current = fn(actorsRef.current);
    setActors(actorsRef.current);
  };
  const [views, setViews] = useState<Record<string, ViewState>>({});
  const viewsRef = useRef(views);
  viewsRef.current = views;
  const rt = useRef(new Map<string, Runtime>()).current;
  const getRt = (key: string): Runtime => {
    let r = rt.get(key);
    if (!r) {
      r = { x: new Animated.Value(-1), y: new Animated.Value(0), op: new Animated.Value(1), xVal: -1 };
      rt.set(key, r);
    }
    return r;
  };
  const runningRef = useRef(false);
  const startLoopRef = useRef<((key: string) => void) | null>(null);

  const [toy, setToy] = useState<null | { kind: 'yarn' } | { kind: 'mouse'; color: number; dir: 1 | -1 }>(null);
  const [mouseFrame, setMouseFrame] = useState(0);
  const toyX = useRef(new Animated.Value(0)).current;
  const toyY = useRef(new Animated.Value(0)).current;
  const toyOpacity = useRef(new Animated.Value(1)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const spinVal = useRef(0);
  const zFloat = useRef(new Animated.Value(0)).current;

  // Погладить котика: сердечки и «Мурр~».
  const [petted, setPetted] = useState<Record<string, number>>({});
  const pet = (key: string) => {
    const t = Date.now();
    setPetted((p) => ({ ...p, [key]: t }));
    playSound('purr');
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setTimeout(() => setPetted((p) => (p[key] === t ? Object.fromEntries(Object.entries(p).filter(([k]) => k !== key)) : p)), 1600);
  };

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  const running = animated && focused && appActive && width > CAT_W * 2;

  /** Свои котики, которых нет на полоске и которые не гуляют в гостях, — возвращаем домой. */
  const ensureOwn = () => {
    const present = new Set(actorsRef.current.map((a) => a.key));
    const missing = cats.filter((c) => {
      const k = keyOf(c.petId);
      if (present.has(k)) return false;
      const at = catWorld.locationOf(k);
      return !(at && at !== id && catWorld.get(at));
    });
    if (missing.length) {
      for (const c of missing) catWorld.setLocation({ key: keyOf(c.petId), homeStrip: id }, id);
      setActorsSync((l) => [...l, ...missing.map(toActor)]);
    }
    return missing;
  };

  // Набор котиков изменился (новая коробка, промокод, другие задачи на экране).
  useEffect(() => {
    const ids = new Set(cats.map((c) => c.petId));
    const gone = actorsRef.current.filter((a) => a.homeStrip === id && !ids.has(a.petId));
    if (gone.length) setActorsSync((l) => l.filter((a) => !gone.includes(a)));
    const added = ensureOwn();
    if (runningRef.current) for (const a of added) startLoopRef.current?.(keyOf(a.petId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownSig]);

  // Живые котики выключены: свои котики тихо спят клубочками рядышком.
  useEffect(() => {
    if (animated || width <= 0) return;
    ensureOwn();
    const own = actorsRef.current.filter((a) => a.homeStrip === id);
    own.forEach((a, k) => {
      const r = getRt(a.key);
      const w = CAT_W * a.size;
      r.xVal = Math.max(0, width - w * (1 + k * 0.7) - 4);
      r.x.setValue(r.xVal);
    });
    setViews((v) => {
      const out = { ...v };
      own.forEach((a, k) => {
        const inHouse = own.length === 1 && !!a.house;
        out[a.key] = { pose: inHouse ? { kind: 'lie' } : { kind: 'curl' }, dir: k % 2 ? -1 : 1, bubble: null, house: inHouse };
      });
      return out;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animated, width, ownSig]);

  /** Котик прыгает к нам на полоску (из гостей или в гости). */
  const receive = (a: CatActor) => {
    // Своего котика больше нет в списке (например, откатили промокод) — не возвращаем.
    if (a.homeStrip === id && !ownRef.current.has(a.petId)) {
      catWorld.setLocation(a, id);
      return;
    }
    const r = getRt(a.key);
    const w = CAT_W * a.size;
    r.xVal = rand(0, Math.max(0, widthRef.current - w));
    r.x.setValue(r.xVal);
    setViews((v) => ({ ...v, [a.key]: { pose: { kind: 'sit' }, dir: Math.random() < 0.5 ? 1 : -1, bubble: null } }));
    setActorsSync((l) => [...l.filter((x) => x.key !== a.key), a]);
    catWorld.setLocation(a, id);
    if (runningRef.current) {
      r.y.setValue(-STRIP_H);
      r.op.setValue(0);
      Animated.parallel([
        Animated.spring(r.y, { toValue: 0, friction: 6, tension: 80, useNativeDriver: true }),
        Animated.timing(r.op, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
      startLoopRef.current?.(a.key);
    } else {
      r.y.setValue(0);
      r.op.setValue(1);
    }
  };
  const receiveRef = useRef(receive);
  receiveRef.current = receive;

  useEffect(() => {
    if (!running) return;
    runningRef.current = true;
    let alive = true;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const intervals = new Set<ReturnType<typeof setInterval>>();
    const anims = new Set<Animated.CompositeAnimation>();
    /** Котики, занятые общим делом (не начинают своё). */
    const claimed = new Set<string>();
    /** Котики, которые сейчас заняты своим делом. */
    const soloBusy = new Set<string>();
    /** Гости, которым пора домой. */
    const leaveSoon = new Set<string>();
    /** У кого уже идёт «жизнь». */
    const loopKeys = new Set<string>();
    /** Клубок или мышка одна на полоску. */
    let toyBusy = false;

    catWorld.register({
      id,
      get y() {
        return yRef.current;
      },
      room: () => MAX_PER_STRIP - actorsRef.current.length,
      receive: (a) => receiveRef.current(a),
    });
    ensureOwn();

    const W = (a: CatActor) => CAT_W * a.size;
    const maxXOf = (a: CatActor) => Math.max(0, width - W(a));
    for (const a of actorsRef.current) {
      const r = getRt(a.key);
      if (r.xVal < 0 || r.xVal > maxXOf(a)) {
        r.xVal = rand(0, maxXOf(a));
        r.x.setValue(r.xVal);
      }
    }

    // Когда alive = false, обещания больше не выполняются — цепочка действий замирает.
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        if (!alive) return;
        const t = setTimeout(() => {
          timers.delete(t);
          resolve();
        }, ms);
        timers.add(t);
      });
    const every = (ms: number, fn: (i: number) => void) => {
      let i = 0;
      const iv = setInterval(() => fn(++i), ms);
      intervals.add(iv);
      return () => {
        clearInterval(iv);
        intervals.delete(iv);
      };
    };
    const run = (a: Animated.CompositeAnimation) =>
      new Promise<void>((resolve) => {
        if (!alive) return;
        anims.add(a);
        a.start(() => {
          anims.delete(a);
          if (alive) resolve();
        });
      });
    const until = async (cond: () => boolean, timeout: number) => {
      const end = Date.now() + timeout;
      while (alive && Date.now() < end) {
        if (cond()) return true;
        await wait(300);
      }
      return cond();
    };

    const setView = (k: string, patch: Partial<ViewState>) =>
      setViews((v) => {
        const base: ViewState = v[k] ?? { pose: { kind: 'sit' }, dir: 1, bubble: null };
        return { ...v, [k]: { ...base, ...patch } };
      });
    const pose = (a: CatActor, p: Pose) => setView(a.key, { pose: p });
    const sit = (a: CatActor) => setView(a.key, { pose: { kind: 'sit' }, house: false });
    const face = (a: CatActor, d: 1 | -1) => setView(a.key, { dir: d });
    const say = (a: CatActor, b: string | null) => setView(a.key, { bubble: b });
    const dirOf = (a: CatActor) => viewsRef.current[a.key]?.dir ?? 1;
    const xOf = (a: CatActor) => getRt(a.key).xVal;
    const here = (a: CatActor) => actorsRef.current.some((x) => x.key === a.key);

    const moveTo = async (a: CatActor, target: number, speed = 30) => {
      const r = getRt(a.key);
      const tx = Math.max(0, Math.min(maxXOf(a), target));
      const dist = Math.abs(tx - r.xVal);
      if (dist < 2 || !alive) return;
      face(a, tx > r.xVal ? 1 : -1);
      setView(a.key, { house: false });
      const stop = every(speed > 45 ? 70 : 110, (i) => pose(a, { kind: 'walk', phase: (i % 8) / 8 }));
      await run(Animated.timing(r.x, { toValue: tx, duration: (dist / speed) * 1000, easing: Easing.linear, useNativeDriver: true }));
      stop();
      r.xVal = tx;
      pose(a, { kind: 'walk' });
    };

    /** Котик выпрыгивает с полоски и приземляется на другой (или возвращается домой). */
    const leave = async (a: CatActor, to: ReturnType<typeof catWorld.get> | null) => {
      const r = getRt(a.key);
      sit(a);
      say(a, null);
      await wait(250);
      pose(a, { kind: 'walk' });
      await run(
        Animated.parallel([
          Animated.timing(r.y, { toValue: -STRIP_H, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(r.op, { toValue: 0, duration: 320, useNativeDriver: true }),
        ]),
      );
      setActorsSync((l) => l.filter((x) => x.key !== a.key));
      rt.delete(a.key);
      if (to) to.receive(a);
      else catWorld.setLocation(a, a.homeStrip);
    };

    /** Сон: дыхание и «z z». */
    const sleepFor = async (list: CatActor[], kind: 'curl' | 'lie', ms: number, zOn: CatActor) => {
      say(zOn, 'z');
      const loop = Animated.loop(Animated.timing(zFloat, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true }));
      anims.add(loop);
      loop.start();
      const stop = every(450, (i) => list.forEach((a, k) => pose(a, { kind, breath: ((i + k * 3) % 8) / 8 })));
      await wait(ms);
      stop();
      loop.stop();
      anims.delete(loop);
      zFloat.setValue(0);
      say(zOn, null);
    };

    /** Пробуждение: медленно открывает глаза, зевает и потягивается, как настоящая кошка. */
    const wake = async (a: CatActor, kind: 'curl' | 'lie') => {
      for (const e of [0.2, 0.45, 0.2, 0, 0.35, 0.6, 0.85, 1]) {
        pose(a, { kind, eyeOpen: e });
        await wait(e === 0 ? 450 : 300);
      }
      await wait(500);
      setView(a.key, { house: false });
      for (let k = 0; k <= 8; k++) {
        pose(a, { kind: 'stretch', t: k / 8, mouthOpen: k >= 5 });
        await wait(130);
      }
      await wait(900);
      for (let k = 8; k >= 3; k--) {
        pose(a, { kind: 'stretch', t: k / 8 });
        await wait(90);
      }
      sit(a);
      await wait(600);
    };

    const rollYarn = async (from: number, to: number, ms = 700) => {
      const turns = (to - from) / (2 * Math.PI * YARN_R);
      await run(
        Animated.parallel([
          Animated.timing(toyX, { toValue: to, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(spin, { toValue: (spinVal.current += turns), duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        ]),
      );
    };
    /** Где окажется лапка котика, если он сидит в позиции x лицом в сторону d. */
    const pawX = (a: CatActor, x: number, d: 1 | -1) => (d === 1 ? x + 0.81 * W(a) : x + 0.19 * W(a));

    // ---------- Один котик ----------
    const solo: Record<Solo, (a: CatActor) => Promise<void>> = {
      walk: async (a) => {
        await moveTo(a, rand(0, maxXOf(a)));
        sit(a);
        await wait(rand(800, 2000));
      },
      sleep: async (a) => {
        const inHouse = !!a.house && Math.random() < 0.6;
        const kind = inHouse ? 'lie' : 'curl';
        setView(a.key, { pose: { kind }, house: inHouse });
        await sleepFor([a], kind, rand(SLEEP_MIN, SLEEP_MAX), a);
        await wake(a, kind);
      },
      meow: async (a) => {
        sit(a);
        await wait(600);
        const times = Math.random() < 0.5 ? 1 : 2;
        for (let k = 0; k < times; k++) {
          pose(a, { kind: 'sit', mouthOpen: true });
          say(a, k === 0 ? 'Мяу!' : 'Мяяу~');
          await wait(900);
          sit(a);
          await wait(500);
        }
        say(a, null);
        await wait(600);
      },
      groom: async (a) => {
        sit(a);
        await wait(500);
        const stop = every(160, (i) => pose(a, { kind: 'sit', groom: (i % 6) / 6 }));
        await wait(rand(3500, 6500));
        stop();
        sit(a);
        await wait(800);
      },
      yarn: async (a) => {
        let d = dirOf(a);
        if ((d === 1 && xOf(a) > maxXOf(a) - 50) || (d === -1 && xOf(a) < 50)) d = (-d) as 1 | -1;
        let ball = Math.max(YARN_R, Math.min(width - YARN_R, xOf(a) + (d === 1 ? W(a) + 30 : -30)));
        toyX.setValue(ball);
        toyY.setValue(0);
        toyOpacity.setValue(1);
        setToy({ kind: 'yarn' });
        const pushes = Math.round(rand(2, 4));
        for (let k = 0; k < pushes; k++) {
          const side: 1 | -1 = ball > xOf(a) + W(a) / 2 ? 1 : -1;
          await moveTo(a, side === 1 ? ball - 0.81 * W(a) - YARN_R + 2 : ball - 0.19 * W(a) + YARN_R - 2, 34);
          face(a, side);
          sit(a);
          await wait(350);
          pose(a, { kind: 'sit', swat: true });
          let next = ball + side * rand(35, 75);
          if (next > width - YARN_R || next < YARN_R) next = ball - side * rand(30, 50);
          next = Math.max(YARN_R, Math.min(width - YARN_R, next));
          await rollYarn(ball, next);
          ball = next;
          sit(a);
          await wait(rand(300, 700));
        }
        await run(Animated.timing(toyOpacity, { toValue: 0, duration: 500, useNativeDriver: true }));
        setToy(null);
        await wait(500);
      },
      mouse: async (a) => {
        // Мышка выбегает перед котиком. Половина охот — котик ловит её прыжком,
        // в остальных мышка в последний момент спрыгивает вниз с задачи.
        const d: 1 | -1 = xOf(a) < maxXOf(a) / 2 ? 1 : -1;
        const start = d === 1 ? xOf(a) + W(a) + 6 : xOf(a) - MOUSE_W - 6;
        toyX.setValue(start);
        toyY.setValue(0);
        toyOpacity.setValue(1);
        setToy({ kind: 'mouse', color: Math.floor(Math.random() * 3), dir: d });
        face(a, d);
        sit(a);
        say(a, '!');
        await wait(500);
        say(a, null);
        const stopFeet = every(90, (i) => setMouseFrame(i % 2));
        const r = getRt(a.key);
        if (Math.random() < 0.5) {
          // Поймал: мышка замирает в испуге, котик подбегает и прыгает.
          const stopAt = d === 1 ? Math.min(width - MOUSE_W - 4, start + rand(60, 140)) : Math.max(4, start - rand(60, 140));
          const catTarget = d === 1 ? stopAt - W(a) * 0.7 : stopAt + MOUSE_W - W(a) * 0.3;
          await Promise.all([
            run(Animated.timing(toyX, { toValue: stopAt, duration: (Math.abs(stopAt - start) / 70) * 1000, easing: Easing.linear, useNativeDriver: true })),
            moveTo(a, catTarget - d * 14, 85),
          ]);
          stopFeet();
          sit(a);
          await wait(350);
          pose(a, { kind: 'walk', phase: 0.25 });
          const landX = Math.max(0, Math.min(maxXOf(a), catTarget));
          await run(
            Animated.parallel([
              Animated.sequence([
                Animated.timing(r.y, { toValue: -14, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: true }),
                Animated.timing(r.y, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: true }),
              ]),
              Animated.timing(r.x, { toValue: landX, duration: 340, useNativeDriver: true }),
              Animated.sequence([Animated.delay(250), Animated.timing(toyOpacity, { toValue: 0, duration: 120, useNativeDriver: true })]),
            ]),
          );
          r.xVal = landX;
          setToy(null);
          sit(a);
          say(a, 'Поймал! 😺');
          await wait(1500);
          say(a, null);
        } else {
          // Убежала: мышка мчится к краю задачи и спрыгивает вниз.
          const edgeAt = d === 1 ? width - MOUSE_W - rand(0, 30) : rand(0, 30);
          const mouseRun = run(Animated.timing(toyX, { toValue: edgeAt, duration: (Math.abs(edgeAt - start) / 95) * 1000, easing: Easing.linear, useNativeDriver: true }));
          const chase = moveTo(a, d === 1 ? edgeAt - W(a) * 0.9 : edgeAt + MOUSE_W - W(a) * 0.1, 60);
          await mouseRun;
          stopFeet();
          await run(
            Animated.parallel([
              Animated.sequence([
                Animated.timing(toyY, { toValue: -10, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: true }),
                Animated.timing(toyY, { toValue: 170, duration: 550, easing: Easing.in(Easing.quad), useNativeDriver: true }),
              ]),
              Animated.timing(toyX, { toValue: edgeAt + d * 18, duration: 700, useNativeDriver: true }),
              Animated.sequence([Animated.delay(400), Animated.timing(toyOpacity, { toValue: 0, duration: 300, useNativeDriver: true })]),
            ]),
          );
          setToy(null);
          await chase;
          sit(a);
          say(a, 'Эх… 😿');
          await wait(1400);
          say(a, null);
        }
      },
    };

    // ---------- Вместе ----------
    const group: Record<Group, (g: CatActor[]) => Promise<void>> = {
      greet: async ([a, b]) => {
        const c = rand(W(a), width - W(b));
        await Promise.all([moveTo(a, c - W(a) * 0.95), moveTo(b, c - W(b) * 0.05)]);
        face(a, 1);
        face(b, -1);
        sit(a);
        sit(b);
        await wait(400);
        pose(a, { kind: 'sit', mouthOpen: true });
        say(a, 'Мяу!');
        await wait(900);
        sit(a);
        say(a, null);
        pose(b, { kind: 'sit', mouthOpen: true });
        say(b, 'Мур~');
        await wait(900);
        sit(b);
        say(b, null);
        const s1 = every(160, (i) => pose(a, { kind: 'sit', groom: (i % 6) / 6 }));
        await wait(2500);
        s1();
        sit(a);
        await wait(700);
      },
      sleepTogether: async (g) => {
        // Сворачиваются клубочками в обнимку: головами друг к другу, третий — сзади.
        const c = rand(W(g[0]) * 1.2, width - W(g[0]) * 0.4);
        const spots: [number, 1 | -1][] = [
          [c - W(g[0]) * 0.8, 1],
          [c - W(g[1]) * 0.25, -1],
          [c - W(g[0]) * 1.45, 1],
        ];
        await Promise.all(g.map((a, k) => moveTo(a, spots[k][0])));
        g.forEach((a, k) => {
          face(a, spots[k][1]);
          setView(a.key, { pose: { kind: 'curl' }, house: false });
        });
        await wait(600);
        await sleepFor(g, 'curl', rand(15000, SLEEP_MAX), g[g.length - 1]);
        // Просыпаются по очереди.
        await Promise.all(
          g.map(async (a, k) => {
            await wait(k * 1200);
            await wake(a, 'curl');
          }),
        );
        say(g[0], 'Мур~');
        await wait(900);
        say(g[0], null);
      },
      chase: async ([a, b]) => {
        let [chaser, runner] = Math.random() < 0.5 ? [a, b] : [b, a];
        const laps = Math.round(rand(2, 3));
        say(chaser, '!');
        await wait(400);
        say(chaser, null);
        for (let k = 0; k < laps; k++) {
          const toRight = xOf(runner) < maxXOf(runner) / 2;
          const edge = toRight ? maxXOf(runner) : 0;
          const chaserTarget = toRight ? edge - W(chaser) * 0.9 : edge + W(runner) * 0.9;
          await Promise.all([
            moveTo(runner, edge, 75),
            (async () => {
              await wait(250);
              await moveTo(chaser, chaserTarget, 65);
            })(),
          ]);
          sit(runner);
          sit(chaser);
          await wait(500);
          [chaser, runner] = [runner, chaser];
          say(chaser, k === laps - 1 ? 'Мур!' : '!');
          await wait(350);
          say(chaser, null);
        }
        await wait(800);
      },
      yarnTogether: async ([a, b]) => {
        const gap = Math.min(110, width - W(a) - W(b) - 10);
        if (gap < 40 || toyBusy) return group.greet([a, b]);
        toyBusy = true;
        const left = rand(0, Math.max(0, width - W(a) - W(b) - gap));
        await Promise.all([moveTo(a, left), moveTo(b, left + W(a) + gap)]);
        face(a, 1);
        face(b, -1);
        sit(a);
        sit(b);
        const pa = pawX(a, xOf(a), 1) + YARN_R;
        const pb = pawX(b, xOf(b), -1) - YARN_R;
        let at: 'a' | 'b' = Math.random() < 0.5 ? 'a' : 'b';
        toyX.setValue(at === 'a' ? pa : pb);
        toyY.setValue(0);
        toyOpacity.setValue(1);
        setToy({ kind: 'yarn' });
        await wait(500);
        const passes = Math.round(rand(3, 6));
        for (let k = 0; k < passes; k++) {
          const hitter = at === 'a' ? a : b;
          pose(hitter, { kind: 'sit', swat: true });
          await rollYarn(at === 'a' ? pa : pb, at === 'a' ? pb : pa, 650);
          sit(hitter);
          at = at === 'a' ? 'b' : 'a';
          await wait(rand(250, 600));
        }
        await run(Animated.timing(toyOpacity, { toValue: 0, duration: 500, useNativeDriver: true }));
        setToy(null);
        toyBusy = false;
        say(a, 'Мур~');
        await wait(800);
        say(a, null);
      },
    };

    // ---------- «Жизнь» одного котика ----------
    const actorLoop = async (key: string) => {
      await wait(rand(300, 3000));
      let prev: Solo | null = null;
      let guestActs = 0;
      while (alive) {
        const a = actorsRef.current.find((x) => x.key === key);
        if (!a) return;
        if (claimed.has(key)) {
          await wait(400);
          continue;
        }
        const guest = a.homeStrip !== id;
        if (guest && (guestActs >= 2 || leaveSoon.has(key))) {
          leaveSoon.delete(key);
          soloBusy.add(key);
          await leave(a, catWorld.get(a.homeStrip) ?? null);
          soloBusy.delete(key);
          return;
        }
        if (!guest && Math.random() < VISIT_CHANCE) {
          const target = catWorld.neighbor(id);
          if (target) {
            soloBusy.add(key);
            await leave(a, target);
            soloBusy.delete(key);
            return;
          }
        }
        let act: Solo = pick(SOLO, prev);
        if ((act === 'yarn' || act === 'mouse') && toyBusy) act = 'groom';
        prev = act;
        const usesToy = act === 'yarn' || act === 'mouse';
        soloBusy.add(key);
        if (usesToy) toyBusy = true;
        await solo[act](a);
        if (usesToy) toyBusy = false;
        soloBusy.delete(key);
        if (guest) guestActs++;
        await wait(rand(600, 2500));
      }
    };
    const startLoop = (key: string) => {
      if (loopKeys.has(key) || !alive) return;
      loopKeys.add(key);
      actorLoop(key).finally(() => loopKeys.delete(key));
    };
    startLoopRef.current = startLoop;
    for (const a of actorsRef.current) startLoop(a.key);

    // ---------- Общие дела: котики собираются вместе ----------
    (async () => {
      let prev: Group | null = null;
      while (alive) {
        await wait(rand(8000, 20000));
        const free = actorsRef.current.filter((a) => !claimed.has(a.key));
        if (free.length < 2) continue;
        const act: Group = pick(GROUP, prev);
        prev = act;
        const n = act === 'sleepTogether' ? Math.min(3, free.length) : 2;
        const g = shuffle(free).slice(0, n);
        g.forEach((a) => claimed.add(a.key));
        // Ждём, пока котики закончат свои дела (не дольше 25 секунд).
        const ok = await until(() => g.every((a) => !soloBusy.has(a.key) && here(a)), 25000);
        if (ok) await group[act](g);
        for (const a of g) {
          claimed.delete(a.key);
          if (a.homeStrip !== id) leaveSoon.add(a.key);
        }
      }
    })();

    return () => {
      alive = false;
      runningRef.current = false;
      startLoopRef.current = null;
      catWorld.unregister(id);
      timers.forEach(clearTimeout);
      intervals.forEach(clearInterval);
      anims.forEach((an) => an.stop());
      for (const a of actorsRef.current) {
        const r = getRt(a.key);
        r.x.stopAnimation((v) => (r.xVal = v));
        r.y.setValue(0);
        r.op.setValue(1);
      }
      // Гостей отправляем по домам без анимации.
      const guests = actorsRef.current.filter((a) => a.homeStrip !== id);
      if (guests.length) {
        setActorsSync((l) => l.filter((a) => a.homeStrip === id));
        for (const g of guests) {
          const home = catWorld.get(g.homeStrip);
          if (home) home.receive(g);
          else catWorld.setLocation(g, g.homeStrip);
        }
      }
      setToy(null);
      setViews((v) => {
        const out: Record<string, ViewState> = {};
        for (const [k, s] of Object.entries(v)) out[k] = { ...s, bubble: null };
        return out;
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, width]);

  return (
    <View
      ref={stripRef}
      pointerEvents="box-none"
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        widthRef.current = w;
        setWidth(w);
        stripRef.current?.measureInWindow((_x, y) => (yRef.current = y));
      }}
      style={{ position: 'absolute', top: 0, left: 14, right: 14, height: STRIP_H }}
    >
      {label ? (
        <Text pointerEvents="none" style={{ position: 'absolute', left: 4, top: STRIP_H - 16, color: labelColor, fontSize: 10, fontWeight: '700' }}>
          {label}
        </Text>
      ) : null}

      {toy?.kind === 'yarn' ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: -YARN_R,
            top: STRIP_H - 2 * YARN_R,
            opacity: toyOpacity,
            transform: [{ translateX: toyX }, { rotate: spin.interpolate({ inputRange: [-100, 100], outputRange: ['-36000deg', '36000deg'] }) }],
          }}
        >
          <Yarn />
        </Animated.View>
      ) : null}
      {toy?.kind === 'mouse' ? (
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, top: STRIP_H - MOUSE_H, opacity: toyOpacity, transform: [{ translateX: toyX }, { translateY: toyY }] }}
        >
          <View style={{ transform: [{ scaleX: toy.dir }] }}>
            <PixelMouse frame={mouseFrame} color={toy.color} />
          </View>
        </Animated.View>
      ) : null}

      {actors.map((a0) => {
        const own = a0.homeStrip === id ? ownRef.current.get(a0.petId) : undefined;
        const a = own ? { ...a0, ...own } : a0;
        const r = getRt(a.key);
        const v = views[a.key] ?? { pose: { kind: 'sit' } as Pose, dir: 1 as const, bubble: null };
        const w = CAT_W * a.size;
        const h = w * 0.7;
        const lying = v.pose.kind === 'lie' || v.pose.kind === 'curl';
        const headX = lying ? 0.7 : v.pose.kind === 'sit' ? 0.62 : 0.8;
        return (
          <Animated.View
            key={a.key}
            pointerEvents="box-none"
            style={{ position: 'absolute', left: 0, top: STRIP_H - FLOOR_K * h, opacity: r.op, transform: [{ translateX: r.x }, { translateY: r.y }] }}
          >
            <Pressable onPress={() => pet(a.key)} hitSlop={4} style={{ transform: [{ scaleX: v.dir }] }}>
              <CatArt look={a.look} width={w} pose={v.pose} outfit={a.outfit} house={v.house && v.pose.kind === 'lie' ? a.house : null} />
            </Pressable>
            {petted[a.key] ? <Hearts key={petted[a.key]} left={v.dir === 1 ? headX * w - 10 : (1 - headX) * w - 10} top={h * 0.1} /> : null}
            {petted[a.key] ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: v.dir === 1 ? headX * w + 4 : (1 - headX) * w - 30,
                  top: h * 0.05,
                  backgroundColor: '#FBCFE8',
                  borderRadius: 8,
                  paddingHorizontal: 5,
                  paddingVertical: 1,
                }}
              >
                <Text style={{ color: '#831843', fontSize: 9, fontWeight: '800' }}>Мурр~</Text>
              </View>
            ) : v.bubble === 'z' ? (
              <Animated.Text
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: v.dir === 1 ? w * 0.66 : w * 0.2,
                  top: h * 0.45,
                  color: '#C084FC',
                  fontWeight: '900',
                  fontSize: 11,
                  opacity: zFloat.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [
                    { translateY: zFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -16] }) },
                    { translateX: zFloat.interpolate({ inputRange: [0, 1], outputRange: [0, v.dir * 6] }) },
                  ],
                }}
              >
                z z
              </Animated.Text>
            ) : v.bubble ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: v.dir === 1 ? headX * w - 6 : (1 - headX) * w - 14,
                  top: v.pose.kind === 'sit' ? h * 0.02 : h * 0.05,
                  backgroundColor: '#F4F3FF',
                  borderRadius: 8,
                  paddingHorizontal: 5,
                  paddingVertical: 1,
                }}
              >
                <Text style={{ color: '#16141F', fontSize: 9, fontWeight: '800' }}>{v.bubble}</Text>
              </View>
            ) : null}
          </Animated.View>
        );
      })}
    </View>
  );
}

/** Сердечки, которые всплывают над котиком, когда его гладят. */
function Hearts({ left, top }: { left: number; top: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [t]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left, top }}>
      {[0, 1, 2].map((i) => (
        <Animated.Text
          key={i}
          style={{
            position: 'absolute',
            left: (i - 1) * 9,
            fontSize: 10 + (i % 2) * 3,
            color: '#F472B6',
            opacity: t.interpolate({ inputRange: [0, 0.15 + i * 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -22 - i * 6] }) }],
          }}
        >
          ♥
        </Animated.Text>
      ))}
    </View>
  );
}

function Yarn() {
  const d = YARN_R * 2;
  return (
    <Svg width={d} height={d} viewBox="0 0 20 20">
      <Circle cx={10} cy={10} r={9.5} fill="#C084FC" />
      <Path d="M3 7 C8 4 14 5 18 9 M2.5 11 C8 8 14 9 17.5 14 M5 16 C9 12 13 12 15 17" stroke="#7C3AED" strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <Path d="M6 3 C10 8 10 13 7 18" stroke="#E9D5FF" strokeWidth={1.2} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

function PixelMouse({ frame, color }: { frame: number; color: number }) {
  return (
    <Svg width={MOUSE_W} height={MOUSE_H} viewBox="0 0 22 9">
      {mousePixels(frame, color).map((p, i) => (
        <Rect key={i} x={p.x} y={p.y} width={1.05} height={1.05} fill={p.c} />
      ))}
    </Svg>
  );
}
