/**
 * Живой котик над карточкой задачи. Сам выбирает, чем заняться:
 * гуляет, спит, мяукает, вылизывается, играет с клубком, гоняется за мышкой.
 * Анимация останавливается, когда экран не виден или приложение свёрнуто.
 */
import { useIsFocused } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { CatLook, Pose, mousePixels } from '../lib/catArt';
import { CatArt } from './Cat';

export const CAT_W = 64;
const CAT_H = (CAT_W * 70) / 100;
/** Высота полосы над карточкой, где живёт котик. */
export const STRIP_H = 50;
const FLOOR = (62 / 70) * CAT_H; // где у рисунка «пол»
const CAT_TOP = STRIP_H - FLOOR;
const YARN_R = 6.5;
const MOUSE_SCALE = 1.4;
const MOUSE_W = 22 * MOUSE_SCALE;
const MOUSE_H = 9 * MOUSE_SCALE;

type Act = 'walk' | 'sleep' | 'meow' | 'groom' | 'yarn' | 'mouse';
const WEIGHTS: [Act, number][] = [
  ['sleep', 3],
  ['walk', 3],
  ['groom', 2],
  ['meow', 1.5],
  ['yarn', 1.6],
  ['mouse', 1.3],
];

function pickAct(prev: Act | null): Act {
  const list = WEIGHTS.filter(([a]) => a !== prev);
  const total = list.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [a, w] of list) {
    if (r < w) return a;
    r -= w;
  }
  return 'walk';
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function LiveCat({ look, label, labelColor }: { look: CatLook; label: string; labelColor: string }) {
  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [width, setWidth] = useState(0);
  const [pose, setPose] = useState<Pose>({ kind: 'lie' });
  const [dir, setDir] = useState<1 | -1>(1);
  const [bubble, setBubble] = useState<string | null>(null);
  const [toy, setToy] = useState<null | { kind: 'yarn' } | { kind: 'mouse'; color: number; dir: 1 | -1 }>(null);
  const [mouseFrame, setMouseFrame] = useState(0);

  const x = useRef(new Animated.Value(-1)).current;
  const xVal = useRef(-1);
  const dirRef = useRef<1 | -1>(1);
  const toyX = useRef(new Animated.Value(0)).current;
  const toyOpacity = useRef(new Animated.Value(1)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const spinVal = useRef(0);
  const zFloat = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  const running = focused && appActive && width > CAT_W + 20;

  useEffect(() => {
    if (!running) return;
    let alive = true;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const intervals = new Set<ReturnType<typeof setInterval>>();
    const anims = new Set<Animated.CompositeAnimation>();
    const maxX = width - CAT_W;

    if (xVal.current < 0 || xVal.current > maxX) {
      xVal.current = rand(0, maxX);
      x.setValue(xVal.current);
    }

    // Когда котик «выключен» (alive = false), обещания больше не выполняются — цепочка действий просто замирает.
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
        anims.add(a);
        a.start(() => {
          anims.delete(a);
          if (alive) resolve();
        });
      });

    const face = (d: 1 | -1) => {
      dirRef.current = d;
      setDir(d);
    };

    /** Идти до точки (левый край котика). speed — пикселей в секунду. */
    const moveTo = async (target: number, speed = 30) => {
      const tx = Math.max(0, Math.min(maxX, target));
      const dist = Math.abs(tx - xVal.current);
      if (dist < 2 || !alive) return;
      face(tx > xVal.current ? 1 : -1);
      const stop = every(speed > 45 ? 70 : 110, (i) => setPose({ kind: 'walk', phase: (i % 8) / 8 }));
      await run(Animated.timing(x, { toValue: tx, duration: (dist / speed) * 1000, easing: Easing.linear, useNativeDriver: true }));
      stop();
      xVal.current = tx;
      if (alive) setPose({ kind: 'walk' });
    };

    const sit = () => setPose({ kind: 'sit' });

    const acts: Record<Act, () => Promise<void>> = {
      walk: async () => {
        await moveTo(rand(0, maxX));
        sit();
        await wait(rand(800, 2000));
      },
      sleep: async () => {
        setPose({ kind: 'lie' });
        setBubble('z');
        const loop = Animated.loop(Animated.timing(zFloat, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true }));
        anims.add(loop);
        loop.start();
        const stop = every(400, (i) => setPose({ kind: 'lie', breath: (i % 8) / 8 }));
        await wait(rand(9000, 18000));
        stop();
        loop.stop();
        anims.delete(loop);
        zFloat.setValue(0);
        setBubble(null);
        sit();
        await wait(900);
      },
      meow: async () => {
        sit();
        await wait(600);
        const times = Math.random() < 0.5 ? 1 : 2;
        for (let k = 0; k < times && alive; k++) {
          setPose({ kind: 'sit', mouthOpen: true });
          setBubble(k === 0 ? 'Мяу!' : 'Мяяу~');
          await wait(900);
          sit();
          await wait(500);
        }
        setBubble(null);
        await wait(600);
      },
      groom: async () => {
        sit();
        await wait(500);
        const stop = every(160, (i) => setPose({ kind: 'sit', groom: (i % 6) / 6 }));
        await wait(rand(3500, 6500));
        stop();
        sit();
        await wait(800);
      },
      yarn: async () => {
        // Клубок появляется впереди, котик подходит и катает его лапкой.
        let d = dirRef.current;
        if ((d === 1 && xVal.current > maxX - 50) || (d === -1 && xVal.current < 50)) d = (-d) as 1 | -1;
        let ball = Math.max(YARN_R, Math.min(width - YARN_R, xVal.current + (d === 1 ? CAT_W + 30 : -30)));
        toyX.setValue(ball);
        toyOpacity.setValue(1);
        setToy({ kind: 'yarn' });
        const pushes = Math.round(rand(2, 4));
        for (let k = 0; k < pushes && alive; k++) {
          const side: 1 | -1 = ball > xVal.current + CAT_W / 2 ? 1 : -1;
          // Лапка котика: справа — на 81% ширины рисунка, слева (зеркально) — на 19%.
          await moveTo(side === 1 ? ball - 0.81 * CAT_W - YARN_R + 2 : ball - 0.19 * CAT_W + YARN_R - 2, 34);
          face(side);
          sit();
          await wait(350);
          setPose({ kind: 'sit', swat: true });
          let next = ball + side * rand(35, 75);
          if (next > width - YARN_R || next < YARN_R) next = ball - side * rand(30, 50);
          next = Math.max(YARN_R, Math.min(width - YARN_R, next));
          const turns = (next - ball) / (2 * Math.PI * YARN_R);
          await run(
            Animated.parallel([
              Animated.timing(toyX, { toValue: next, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
              Animated.timing(spin, { toValue: (spinVal.current += turns), duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            ]),
          );
          ball = next;
          sit();
          await wait(rand(300, 700));
        }
        await run(Animated.timing(toyOpacity, { toValue: 0, duration: 500, useNativeDriver: true }));
        setToy(null);
        await wait(500);
      },
      mouse: async () => {
        // Мышка выбегает и удирает к краю, котик гонится за ней.
        const d: 1 | -1 = xVal.current < maxX / 2 ? 1 : -1;
        const start = d === 1 ? xVal.current + CAT_W + 6 : xVal.current - MOUSE_W - 6;
        const end = d === 1 ? width + 4 : -MOUSE_W - 4;
        toyX.setValue(start);
        toyOpacity.setValue(1);
        setToy({ kind: 'mouse', color: Math.floor(Math.random() * 3), dir: d });
        face(d);
        sit();
        setBubble('!');
        await wait(500);
        setBubble(null);
        const stopFeet = every(90, (i) => setMouseFrame(i % 2));
        const mouseRun = run(Animated.timing(toyX, { toValue: end, duration: (Math.abs(end - start) / 90) * 1000, easing: Easing.linear, useNativeDriver: true }));
        await wait(150);
        await moveTo(d === 1 ? maxX : 0, 62);
        await mouseRun;
        stopFeet();
        setToy(null);
        sit();
        setBubble('?');
        await wait(1200);
        setBubble(null);
      },
    };

    (async () => {
      let prev: Act | null = null;
      // Первое действие — тихое, чтобы котики на разных задачах не делали всё одновременно.
      await wait(rand(300, 2500));
      while (alive) {
        const act = pickAct(prev);
        prev = act;
        await acts[act]();
        if (alive) await wait(rand(400, 1600));
      }
    })();

    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      intervals.forEach(clearInterval);
      anims.forEach((a) => a.stop());
      x.stopAnimation((v) => (xVal.current = v));
      setToy(null);
      setBubble(null);
    };
  }, [running, width, x, toyX, toyOpacity, spin, zFloat]);

  // Где рисовать «облачко» над головой.
  const headX = pose.kind === 'lie' ? 0.72 : pose.kind === 'sit' ? 0.62 : 0.8;
  const bubbleLeft = dir === 1 ? headX * CAT_W - 6 : (1 - headX) * CAT_W - 14;

  return (
    <View
      pointerEvents="none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ position: 'absolute', top: 0, left: 14, right: 14, height: STRIP_H }}
    >
      <Text style={{ position: 'absolute', left: 4, top: STRIP_H - 16, color: labelColor, fontSize: 10, fontWeight: '700' }}>{label}</Text>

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

      <Animated.View style={{ position: 'absolute', left: 0, top: CAT_TOP, transform: [{ translateX: x }] }}>
        <View style={{ transform: [{ scaleX: dir }] }}>
          <CatArt look={look} width={CAT_W} pose={pose} />
        </View>
        {bubble === 'z' ? (
          <Animated.Text
            style={{
              position: 'absolute',
              left: dir === 1 ? CAT_W * 0.66 : CAT_W * 0.2,
              top: CAT_H * 0.45,
              color: '#C084FC',
              fontWeight: '900',
              fontSize: 11,
              opacity: zFloat.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateY: zFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -16] }) },
                { translateX: zFloat.interpolate({ inputRange: [0, 1], outputRange: [0, dir * 6] }) },
              ],
            }}
          >
            z z
          </Animated.Text>
        ) : bubble ? (
          <View
            style={{
              position: 'absolute',
              left: bubbleLeft,
              top: pose.kind === 'sit' ? 0 : 2,
              backgroundColor: '#F4F3FF',
              borderRadius: 8,
              paddingHorizontal: 5,
              paddingVertical: 1,
            }}
          >
            <Text style={{ color: '#16141F', fontSize: 9, fontWeight: '800' }}>{bubble}</Text>
          </View>
        ) : null}
      </Animated.View>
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
