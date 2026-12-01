/**
 * Фокус-таймер («помидор»): котик спит рядом, пока ты работаешь.
 * Если выйти из приложения дольше чем на 10 секунд — котик просыпается и грустит,
 * сессия сбрасывается. За завершённую сессию — XP.
 */
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { CatArt } from '../components/Cat';
import { Button, Card, Chip, Gap, IconButton, ProgressRing, Row, Screen, T } from '../components/ui';
import { catForTask, focusXp, lookOf, sizeOf } from '../lib/cats';
import { completionKey, todayKey } from '../lib/logic';
import { useApp } from '../store';
import { space } from '../theme';

const DURATIONS = [15, 25, 45];
/** Сколько секунд вне приложения прощается (например, случайно свернул). */
const GRACE_SEC = 10;

type Phase = 'idle' | 'running' | 'paused' | 'done' | 'distracted';

const fmt = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function FocusScreen() {
  const params = useLocalSearchParams<{ id: string; date?: string }>();
  const { colors: c, data, doneIndex, finishFocus, toggleTask } = useApp();
  const task = data.tasks.find((t) => t.id === Number(params.id));
  const dateKey = params.date ?? todayKey();
  const pet = task ? catForTask(task.id, data.pets) : null;

  const [minutes, setMinutes] = useState(25);
  const [phase, setPhase] = useState<Phase>('idle');
  const [left, setLeft] = useState(25 * 60);
  const [earned, setEarned] = useState(0);
  const [breath, setBreath] = useState(0);
  const endAt = useRef(0);
  const leftAt = useRef<number | null>(null);
  const phaseRef = useRef<Phase>('idle');
  phaseRef.current = phase;

  // Тикаем раз в секунду, пока идёт сессия.
  useEffect(() => {
    if (phase !== 'running') return;
    const iv = setInterval(() => {
      // Пока приложение свёрнуто — ничего не засчитываем: при возвращении проверим, не отвлёкся ли.
      if (leftAt.current !== null || AppState.currentState !== 'active') return;
      const rest = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(rest);
      setBreath((b) => (b + 1) % 8);
      if (rest <= 0) {
        clearInterval(iv);
        setPhase('done');
        finishFocus(minutes).then(setEarned);
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [phase, minutes, finishFocus]);

  // Вышел из приложения во время сессии — котик проснётся.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (phaseRef.current !== 'running') return;
      if (s !== 'active') {
        leftAt.current = Date.now();
      } else if (leftAt.current) {
        const away = (Date.now() - leftAt.current) / 1000;
        leftAt.current = null;
        if (away > GRACE_SEC) {
          phaseRef.current = 'distracted';
          setPhase('distracted');
          setLeft(minutes * 60);
        }
      }
    });
    return () => sub.remove();
  }, [minutes]);

  const start = () => {
    endAt.current = Date.now() + (phase === 'paused' ? left : minutes * 60) * 1000;
    if (phase !== 'paused') setLeft(minutes * 60);
    setPhase('running');
  };
  const pause = () => setPhase('paused');
  const reset = () => {
    setPhase('idle');
    setLeft(minutes * 60);
  };

  if (!task) {
    return (
      <Screen>
        <T v="h2">Задача не найдена</T>
        <Gap />
        <Button title="Назад" kind="ghost" onPress={() => router.back()} />
      </Screen>
    );
  }

  const taskDone = doneIndex.has(completionKey(task.id, dateKey));
  const progress = phase === 'idle' ? 0 : 1 - left / (minutes * 60);
  const catPose = phase === 'running' || phase === 'paused' ? { kind: 'lie' as const, breath: breath / 8 } : phase === 'done' ? { kind: 'sit' as const, mouthOpen: true } : { kind: 'sit' as const };
  const message =
    phase === 'idle'
      ? `${pet?.name ?? 'Котик'} уснёт рядом и будет спать, пока ты работаешь. Не выходи из приложения, иначе котик проснётся.`
      : phase === 'running'
        ? `Тсс… ${pet?.name ?? 'котик'} спит. Работай спокойно.`
        : phase === 'paused'
          ? 'Пауза. Котик дремлет и ждёт.'
          : phase === 'done'
            ? `Готово! ${pet?.name ?? 'Котик'} выспался и гордится тобой. +${earned || focusXp(minutes)} XP`
            : `${pet?.name ?? 'Котик'} проснулся и загрустил 😿 Ты вышел из приложения. Попробуй ещё раз!`;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="title">Фокус</T>
        <IconButton icon="close" onPress={() => router.back()} />
      </Row>
      <T v="dim" numberOfLines={2}>
        {task.title}
      </T>
      <Gap />

      <Card style={{ alignItems: 'center', gap: space.md }}>
        <ProgressRing progress={progress} size={220} stroke={12} color={phase === 'done' ? c.success : phase === 'distracted' ? c.danger : undefined}>
          <Text style={{ color: c.text, fontSize: 44, fontWeight: '900', letterSpacing: 1 }}>{fmt(phase === 'idle' ? minutes * 60 : left)}</Text>
          <T v="small">{phase === 'running' ? 'идёт фокус' : phase === 'paused' ? 'пауза' : phase === 'done' ? 'готово!' : 'минут'}</T>
        </ProgressRing>
        {pet ? (
          <CatArt
            look={lookOf(pet)}
            width={150 * Math.min(1.2, sizeOf(pet))}
            pose={catPose}
            outfit={pet.outfit}
            house={phase === 'running' || phase === 'paused' ? pet.house : null}
          />
        ) : null}
        <Text style={{ color: phase === 'distracted' ? c.danger : phase === 'done' ? c.success : c.textDim, textAlign: 'center', fontWeight: '600' }}>{message}</Text>
      </Card>

      <Gap />
      {phase === 'idle' || phase === 'distracted' ? (
        <>
          <Row style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            {DURATIONS.map((d) => (
              <Chip
                key={d}
                label={`${d} мин · +${focusXp(d)} XP`}
                active={minutes === d}
                onPress={() => {
                  setMinutes(d);
                  setLeft(d * 60);
                }}
              />
            ))}
          </Row>
          <Gap h={space.md} />
          <Button title="Начать" icon="play" onPress={start} />
        </>
      ) : phase === 'running' ? (
        <Row>
          <Button title="Пауза" icon="pause" kind="ghost" onPress={pause} style={{ flex: 1 }} />
          <Button title="Стоп" icon="stop" kind="danger" onPress={reset} style={{ flex: 1 }} />
        </Row>
      ) : phase === 'paused' ? (
        <Row>
          <Button title="Продолжить" icon="play" onPress={start} style={{ flex: 1 }} />
          <Button title="Стоп" icon="stop" kind="danger" onPress={reset} style={{ flex: 1 }} />
        </Row>
      ) : (
        <View style={{ gap: space.sm }}>
          {!taskDone ? <Button title="Отметить задачу выполненной" icon="checkmark-done" onPress={() => toggleTask(task, dateKey).then(() => router.back())} /> : null}
          <Button title="Ещё одна сессия" icon="refresh" kind="ghost" onPress={reset} />
        </View>
      )}
    </Screen>
  );
}
