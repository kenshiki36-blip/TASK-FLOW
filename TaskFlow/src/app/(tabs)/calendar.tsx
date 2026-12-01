import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { usePicker } from '../../components/Pickers';
import { TaskCard } from '../../components/TaskCard';
import { spreadCats } from '../../lib/cats';
import { Card, EmptyState, Gap, IconButton, Row, Screen, Segmented, T } from '../../components/ui';
import {
  WEEKDAYS_SHORT,
  addDays,
  addMonths,
  formatLong,
  monthTitle,
  occurrencesOn,
  startOfMonth,
  startOfWeek,
} from '../../lib/logic';
import type { Occurrence } from '../../lib/types';
import { useApp } from '../../store';
import { radius, space } from '../../theme';

type View3 = 'day' | 'week' | 'month';

export default function CalendarScreen() {
  const { colors: c, data, doneIndex, today, moveTask } = useApp();
  const [mode, setMode] = useState<View3>('month');
  const [selected, setSelected] = useState(today);
  const picker = usePicker();

  const dayInfo = useMemo(() => {
    const cache = new Map<string, Occurrence[]>();
    return (key: string) => {
      let v = cache.get(key);
      if (!v) {
        v = occurrencesOn(data.tasks, doneIndex, key, today);
        cache.set(key, v);
      }
      return v;
    };
  }, [data.tasks, doneIndex, today]);

  const selectedOcc = dayInfo(selected);

  const shift = (dir: 1 | -1) => {
    if (mode === 'day') setSelected(addDays(selected, dir));
    else if (mode === 'week') setSelected(addDays(selected, 7 * dir));
    else setSelected(addMonths(startOfMonth(selected), dir));
  };

  const askMove = (o: Occurrence) => {
    const doMove = (key: string) => {
      if (o.task.repeat !== 'none') {
        Alert.alert('Повторяющаяся задача', 'Перенос сдвинет дату начала всей серии повторений. Продолжить?', [
          { text: 'Отмена', style: 'cancel' },
          { text: 'Перенести', onPress: () => moveTask(o.task, key) },
        ]);
      } else moveTask(o.task, key);
    };
    Alert.alert(`Перенести «${o.task.title}»`, 'Выберите новую дату', [
      { text: 'На сегодня', onPress: () => doMove(today) },
      { text: 'На завтра', onPress: () => doMove(addDays(today, 1)) },
      { text: 'Выбрать дату…', onPress: () => picker.open('date', o.dateKey, doMove) },
      { text: 'Отмена', style: 'cancel' },
    ]);
  };

  const header =
    mode === 'month' ? monthTitle(selected) : mode === 'week' ? weekTitle(selected) : formatLong(selected);

  return (
    <Screen>
      <T v="title">Календарь</T>
      <Gap h={space.md} />
      <Segmented
        options={[
          { key: 'day', label: 'День' },
          { key: 'week', label: 'Неделя' },
          { key: 'month', label: 'Месяц' },
        ]}
        value={mode}
        onChange={setMode}
      />
      <Gap h={space.md} />
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton icon="chevron-back" onPress={() => shift(-1)} />
        <Pressable onPress={() => setSelected(today)}>
          <T v="h3" style={{ textAlign: 'center' }}>{header}</T>
          {selected !== today ? <T v="small" style={{ textAlign: 'center', color: c.accent2 }}>к сегодняшнему дню</T> : null}
        </Pressable>
        <IconButton icon="chevron-forward" onPress={() => shift(1)} />
      </Row>
      <Gap h={space.md} />

      {mode === 'month' ? <MonthGrid selected={selected} onSelect={setSelected} dayInfo={dayInfo} /> : null}
      {mode === 'week' ? <WeekStrip selected={selected} onSelect={setSelected} dayInfo={dayInfo} /> : null}

      <Gap h={space.md} />
      <Legend />
      <Gap />
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label">{formatLong(selected)} · {selectedOcc.length}</T>
        <Pressable onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new', date: selected } })} hitSlop={8}>
          <Text style={{ color: c.accent2, fontWeight: '700' }}>+ Задача</Text>
        </Pressable>
      </Row>
      <Gap h={space.sm} />
      {selectedOcc.length === 0 ? (
        <Card>
          <EmptyState icon="calendar-clear-outline" title="Свободный день" text="На этот день задач нет." />
        </Card>
      ) : (
        <View style={{ gap: space.sm }}>
          {selectedOcc.map((o, i) => (
            <TaskCard key={`${o.task.id}-${o.dateKey}`} occ={o} cats={spreadCats(data.pets, selectedOcc.length)[i]} onLongPress={() => askMove(o)} />
          ))}
          <T v="small" style={{ textAlign: 'center', marginTop: 4 }}>Удерживайте задачу, чтобы перенести её на другую дату</T>
        </View>
      )}
      {picker.element}
    </Screen>
  );
}

function weekTitle(key: string) {
  const from = startOfWeek(key);
  const to = addDays(from, 6);
  return `${Number(from.slice(8))}.${from.slice(5, 7)} – ${Number(to.slice(8))}.${to.slice(5, 7)}`;
}

function statusColor(occ: Occurrence[], c: ReturnType<typeof useApp>['colors']) {
  if (occ.length === 0) return null;
  if (occ.some((o) => o.overdue)) return c.danger;
  if (occ.every((o) => o.done)) return c.success;
  return c.accent;
}

interface GridProps {
  selected: string;
  onSelect: (k: string) => void;
  dayInfo: (k: string) => Occurrence[];
}

function DayCell({ k, inMonth, selected, onSelect, dayInfo }: { k: string; inMonth: boolean } & GridProps) {
  const { colors: c, today } = useApp();
  const occ = dayInfo(k);
  const dot = statusColor(occ, c);
  const isSel = k === selected;
  const isToday = k === today;
  return (
    <Pressable
      onPress={() => onSelect(k)}
      style={{
        flex: 1,
        aspectRatio: 1,
        margin: 2,
        borderRadius: radius.sm,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: isSel ? c.accent : isToday ? c.accentSoft : 'transparent',
      }}
    >
      <Text style={{ color: isSel ? '#fff' : inMonth ? c.text : c.textFaint, fontWeight: isToday ? '900' : '600', fontSize: 14 }}>
        {Number(k.slice(8, 10))}
      </Text>
      <View style={{ height: 6, marginTop: 2, flexDirection: 'row', gap: 2 }}>
        {dot ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: isSel ? '#fff' : dot }} /> : null}
      </View>
    </Pressable>
  );
}

function MonthGrid(props: GridProps) {
  const { colors: c } = useApp();
  const first = startOfMonth(props.selected);
  const gridStart = startOfWeek(first);
  const month = first.slice(0, 7);
  const weeks: string[][] = [];
  for (let w = 0; w < 6; w++) {
    const row = Array.from({ length: 7 }, (_, d) => addDays(gridStart, w * 7 + d));
    if (w > 3 && row[0].slice(0, 7) !== month) break;
    weeks.push(row);
  }
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, padding: space.sm, borderWidth: 1, borderColor: c.border }}>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAYS_SHORT.map((d) => (
          <Text key={d} style={{ flex: 1, textAlign: 'center', color: c.textFaint, fontSize: 12, fontWeight: '700', paddingVertical: 6 }}>
            {d}
          </Text>
        ))}
      </View>
      {weeks.map((row) => (
        <View key={row[0]} style={{ flexDirection: 'row' }}>
          {row.map((k) => (
            <DayCell key={k} k={k} inMonth={k.slice(0, 7) === month} {...props} />
          ))}
        </View>
      ))}
    </View>
  );
}

function WeekStrip(props: GridProps) {
  const { colors: c } = useApp();
  const start = startOfWeek(props.selected);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, padding: space.sm, borderWidth: 1, borderColor: c.border }}>
      <View style={{ flexDirection: 'row' }}>
        {days.map((k, i) => (
          <View key={k} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: c.textFaint, fontSize: 12, fontWeight: '700', paddingVertical: 4 }}>{WEEKDAYS_SHORT[i]}</Text>
            <View style={{ width: '100%' }}>
              <DayCell k={k} inMonth {...props} />
            </View>
            <Text style={{ color: c.textDim, fontSize: 11 }}>{props.dayInfo(k).length || ''}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Legend() {
  const { colors: c } = useApp();
  const items = [
    { color: c.success, label: 'Выполнено' },
    { color: c.accent, label: 'Запланировано' },
    { color: c.danger, label: 'Просрочено' },
  ];
  return (
    <Row style={{ justifyContent: 'center' }} gap={16}>
      {items.map((i) => (
        <Row key={i.label} gap={6}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i.color }} />
          <T v="small">{i.label}</T>
        </Row>
      ))}
    </Row>
  );
}
