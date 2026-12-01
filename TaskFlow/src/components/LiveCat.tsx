/**
 * Живые котики над карточкой задачи. На полоске живёт свой котик, а иногда
 * в гости прыгает котик с соседней задачи. Один котик гуляет, спит (в своём
 * домике), мяукает, вылизывается, играет с клубком, гоняется за мышкой.
 * Вдвоём — здороваются, спят рядышком, догоняют друг друга, катают клубок.
 * Анимация останавливается, когда экран не виден или приложение свёрнуто.
 */
import { useIsFocused } from 'expo-router';
import React, { useEffect, useId, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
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

type Solo = 'walk' | 'sleep' | 'meow' | 'groom' | 'yarn' | 'mouse';
type Duo = 'greet' | 'sleepTogether' | 'chase' | 'yarnTogether';
const SOLO: [Solo, number][] = [
  ['sleep', 3],
  ['walk', 3],
  ['groom', 2],
  ['meow', 1.5],
  ['yarn', 1.6],
  ['mouse', 1.3],
];
const DUO: [Duo, number][] = [
  ['greet', 1],
  ['sleepTogether', 1.6],
  ['chase', 1.4],
  ['yarnTogether', 1.4],
];
/** Шанс, что котик пойдёт в гости, когда он один. */
const VISIT_CHANCE = 0.16;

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
}

type OwnCat = Omit<CatActor, 'key' | 'homeStrip'>;

export function LiveCat({ cat, label, labelColor, animated = true }: { cat: OwnCat; label: string; labelColor: string; animated?: boolean }) {
  const id = useId();
  const ownKey = id + ':own';
  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const stripRef = useRef<React.ComponentRef<typeof View>>(null);
  const yRef = useRef(0);

  const [actors, setActors] = useState<CatActor[]>(() => [{ ...cat, key: ownKey, homeStrip: id }]);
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
  // Свежие данные своего котика (одежда, домик, имя могли поменяться).
  const ownRef = useRef(cat);
  ownRef.current = cat;

  const [toy, setToy] = useState<null | { kind: 'yarn' } | { kind: 'mouse'; color: number; dir: 1 | -1 }>(null);
  const [mouseFrame, setMouseFrame] = useState(0);
  const toyX = useRef(new Animated.Value(0)).current;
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

  // Живые котики выключены: свой котик спокойно спит на задаче (в своём домике).
  useEffect(() => {
    if (animated || width <= 0) return;
    if (!actorsRef.current.some((a) => a.key === ownKey)) {
      catWorld.setLocation(id, id);
      setActorsSync((l) => [...l, { ...ownRef.current, key: ownKey, homeStrip: id }]);
    }
    const r = getRt(ownKey);
    r.xVal = Math.max(0, width - CAT_W * cat.size - 8);
    r.x.setValue(r.xVal);
    setViews((v) => ({ ...v, [ownKey]: { pose: { kind: 'lie' }, dir: 1, bubble: null } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animated, width]);

  /** Котик прыгает к нам на полоску (из гостей или в гости). */
  const receive = (a: CatActor) => {
    const r = getRt(a.key);
    const w = CAT_W * a.size;
    r.xVal = rand(0, Math.max(0, widthRef.current - w));
    r.x.setValue(r.xVal);
    setViews((v) => ({ ...v, [a.key]: { pose: { kind: 'sit' }, dir: Math.random() < 0.5 ? 1 : -1, bubble: null } }));
    setActorsSync((l) => [...l.filter((x) => x.key !== a.key), a]);
    catWorld.setLocation(a.homeStrip, id);
    if (runningRef.current) {
      r.y.setValue(-STRIP_H);
      r.op.setValue(0);
      Animated.parallel([
        Animated.spring(r.y, { toValue: 0, friction: 6, tension: 80, useNativeDriver: true }),
        Animated.timing(r.op, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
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

    catWorld.register({ id, get y() { return yRef.current; }, room: () => 2 - actorsRef.current.length, receive: (a) => receiveRef.current(a) });

    // Свой котик дома? Если он «потерялся» в гостях (та задача исчезла) — возвращаем.
    const ensureOwn = () => {
      if (actorsRef.current.some((a) => a.key === ownKey)) return;
      const at = catWorld.locationOf(id);
      if (at && at !== id && catWorld.get(at)) return;
      catWorld.setLocation(id, id);
      setActorsSync((l) => [...l, { ...ownRef.current, key: ownKey, homeStrip: id }]);
    };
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

    const setView = (k: string, patch: Partial<ViewState>) =>
      setViews((v) => {
        const base: ViewState = v[k] ?? { pose: { kind: 'sit' }, dir: 1, bubble: null };
        return { ...v, [k]: { ...base, ...patch } };
      });
    const pose = (a: CatActor, p: Pose) => setView(a.key, { pose: p });
    const sit = (a: CatActor) => pose(a, { kind: 'sit' });
    const face = (a: CatActor, d: 1 | -1) => setView(a.key, { dir: d });
    const say = (a: CatActor, b: string | null) => setView(a.key, { bubble: b });
    const dirOf = (a: CatActor) => viewsRef.current[a.key]?.dir ?? 1;
    const xOf = (a: CatActor) => getRt(a.key).xVal;

    const moveTo = async (a: CatActor, target: number, speed = 30) => {
      const r = getRt(a.key);
      const tx = Math.max(0, Math.min(maxXOf(a), target));
      const dist = Math.abs(tx - r.xVal);
      if (dist < 2 || !alive) return;
      face(a, tx > r.xVal ? 1 : -1);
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
      else catWorld.setLocation(a.homeStrip, a.homeStrip);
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
        pose(a, { kind: 'lie' });
        say(a, 'z');
        const loop = Animated.loop(Animated.timing(zFloat, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true }));
        anims.add(loop);
        loop.start();
        const stop = every(400, (i) => pose(a, { kind: 'lie', breath: (i % 8) / 8 }));
        await wait(rand(9000, 18000));
        stop();
        loop.stop();
        anims.delete(loop);
        zFloat.setValue(0);
        say(a, null);
        sit(a);
        await wait(900);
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
        const d: 1 | -1 = xOf(a) < maxXOf(a) / 2 ? 1 : -1;
        const start = d === 1 ? xOf(a) + W(a) + 6 : xOf(a) - MOUSE_W - 6;
        const end = d === 1 ? width + 4 : -MOUSE_W - 4;
        toyX.setValue(start);
        toyOpacity.setValue(1);
        setToy({ kind: 'mouse', color: Math.floor(Math.random() * 3), dir: d });
        face(a, d);
        sit(a);
        say(a, '!');
        await wait(500);
        say(a, null);
        const stopFeet = every(90, (i) => setMouseFrame(i % 2));
        const mouseRun = run(Animated.timing(toyX, { toValue: end, duration: (Math.abs(end - start) / 90) * 1000, easing: Easing.linear, useNativeDriver: true }));
        await wait(150);
        await moveTo(a, d === 1 ? maxXOf(a) : 0, 62);
        await mouseRun;
        stopFeet();
        setToy(null);
        sit(a);
        say(a, '?');
        await wait(1200);
        say(a, null);
      },
    };

    // ---------- Вдвоём ----------
    const duo: Record<Duo, (a: CatActor, b: CatActor) => Promise<void>> = {
      greet: async (a, b) => {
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
      sleepTogether: async (a, b) => {
        const c = rand(W(a) * 0.8, width - W(b) * 0.3);
        await Promise.all([moveTo(a, c - W(a) * 0.8), moveTo(b, c - W(b) * 0.15)]);
        face(a, 1);
        face(b, 1);
        pose(a, { kind: 'lie' });
        await wait(500);
        pose(b, { kind: 'lie' });
        say(b, 'z');
        const loop = Animated.loop(Animated.timing(zFloat, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true }));
        anims.add(loop);
        loop.start();
        const stop = every(400, (i) => {
          pose(a, { kind: 'lie', breath: (i % 8) / 8 });
          pose(b, { kind: 'lie', breath: ((i + 3) % 8) / 8 });
        });
        await wait(rand(10000, 16000));
        stop();
        loop.stop();
        anims.delete(loop);
        zFloat.setValue(0);
        say(b, null);
        sit(a);
        sit(b);
        await wait(900);
      },
      chase: async (a, b) => {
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
      yarnTogether: async (a, b) => {
        // a слева, b справа, клубок между ними.
        const gap = Math.min(110, width - W(a) - W(b) - 10);
        if (gap < 40) return duo.greet(a, b);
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
        say(a, 'Мур~');
        await wait(800);
        say(a, null);
      },
    };

    (async () => {
      let prevSolo: Solo | null = null;
      let prevDuo: Duo | null = null;
      // Первое действие — с задержкой, чтобы котики на разных задачах не делали всё одновременно.
      await wait(rand(300, 2500));
      while (alive) {
        const list = actorsRef.current;
        if (list.length === 0) {
          await wait(1500);
          ensureOwn();
          continue;
        }
        if (list.length >= 2) {
          const [a, b] = list;
          const act: Duo = pick(DUO, prevDuo);
          prevDuo = act;
          // Новенький котик сначала приземлился — даём ему секунду.
          await wait(900);
          await duo[act](a, b);
          // Гости возвращаются домой.
          for (const g of actorsRef.current.filter((x) => x.homeStrip !== id)) await leave(g, catWorld.get(g.homeStrip) ?? null);
          await wait(rand(500, 1200));
          continue;
        }
        const a = list[0];
        if (a.homeStrip !== id) {
          // Гость остался один — немного погуляет и пойдёт домой.
          await solo[Math.random() < 0.5 ? 'walk' : 'meow'](a);
          await leave(a, catWorld.get(a.homeStrip) ?? null);
          continue;
        }
        if (Math.random() < VISIT_CHANCE) {
          const target = catWorld.neighbor(id);
          if (target) {
            await leave(a, target);
            continue;
          }
        }
        const act: Solo = pick(SOLO, prevSolo);
        prevSolo = act;
        await solo[act](a);
        await wait(rand(400, 1600));
      }
    })();

    return () => {
      alive = false;
      runningRef.current = false;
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
          else catWorld.setLocation(g.homeStrip, g.homeStrip);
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

  const ownHere = actors.some((a) => a.key === ownKey);
  const shownLabel = ownHere ? label : `${cat.name} в гостях`;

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
      <Text pointerEvents="none" style={{ position: 'absolute', left: 4, top: STRIP_H - 16, color: labelColor, fontSize: 10, fontWeight: '700' }}>{shownLabel}</Text>

      {toy?.kind === 'yarn' ? (
        <Animated.View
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
        <Animated.View style={{ position: 'absolute', left: 0, top: STRIP_H - MOUSE_H, opacity: toyOpacity, transform: [{ translateX: toyX }] }}>
          <View style={{ transform: [{ scaleX: toy.dir }] }}>
            <PixelMouse frame={mouseFrame} color={toy.color} />
          </View>
        </Animated.View>
      ) : null}

      {actors.map((a0) => {
        const a = a0.key === ownKey ? { ...a0, ...cat } : a0;
        const r = getRt(a.key);
        const v = views[a.key] ?? { pose: { kind: 'sit' } as Pose, dir: 1 as const, bubble: null };
        const w = CAT_W * a.size;
        const h = w * 0.7;
        const headX = v.pose.kind === 'lie' ? 0.72 : v.pose.kind === 'sit' ? 0.62 : 0.8;
        return (
          <Animated.View
            key={a.key}
            style={{ position: 'absolute', left: 0, top: STRIP_H - FLOOR_K * h, opacity: r.op, transform: [{ translateX: r.x }, { translateY: r.y }] }}
          >
            <Pressable onPress={() => pet(a.key)} hitSlop={4} style={{ transform: [{ scaleX: v.dir }] }}>
              <CatArt look={a.look} width={w} pose={v.pose} outfit={a.outfit} house={actors.length === 1 ? a.house : null} />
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
