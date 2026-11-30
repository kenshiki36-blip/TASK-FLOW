/**
 * Выбор даты и времени — своё окно в стиле приложения
 * (тёмный фон, фиолетовые акценты) вместо серого системного.
 */
import React, { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { addDays, addMonths, daysInMonth, formatLong, monthTitle, startOfMonth, todayKey, weekdayMon, WEEKDAYS_SHORT } from '../lib/logic';
import { useColors } from '../store';
import { radius, space } from '../theme';
import { Button, Icon } from './ui';

type Mode = 'date' | 'time';
type State = { mode: Mode; value: string; month: string; onPick: (v: string) => void };

const pad = (n: number) => (n < 10 ? '0' + n : String(n));
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

/** Открывает выбор даты/времени. value: YYYY-MM-DD или HH:MM. */
export function usePicker() {
  const [state, setState] = useState<State | null>(null);

  const open = (mode: Mode, value: string, onPick: (v: string) => void) => {
    setState({ mode, value, month: mode === 'date' ? startOfMonth(value) : '', onPick });
  };

  const element = state ? (
    <PickerModal
      state={state}
      onChange={(patch) => setState((s) => (s ? { ...s, ...patch } : s))}
      onClose={() => setState(null)}
      onDone={() => {
        state.onPick(state.value);
        setState(null);
      }}
    />
  ) : null;

  return { open, element };
}

function PickerModal({
  state,
  onChange,
  onClose,
  onDone,
}: {
  state: State;
  onChange: (p: Partial<State>) => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const c = useColors();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: space.lg }} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: c.surface,
            borderRadius: radius.xl,
            borderWidth: 1,
            borderColor: c.accent + '55',
            padding: space.lg,
            gap: space.md,
          }}
        >
          {state.mode === 'date' ? <DateBody state={state} onChange={onChange} /> : <TimeBody state={state} onChange={onChange} />}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button title="Отмена" kind="ghost" onPress={onClose} style={{ flex: 1 }} />
            <Button title="Готово" icon="checkmark" onPress={onDone} style={{ flex: 1 }} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DateBody({ state, onChange }: { state: State; onChange: (p: Partial<State>) => void }) {
  const c = useColors();
  const today = todayKey();
  const first = state.month;
  const offset = weekdayMon(first);
  const total = daysInMonth(first);
  const cells: (string | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 0; d < total; d++) cells.push(addDays(first, d));
  while (cells.length % 7) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  const pick = (key: string) => onChange({ value: key, month: startOfMonth(key) });
  const quick = [
    { label: 'Сегодня', key: today },
    { label: 'Завтра', key: addDays(today, 1) },
    { label: 'Через неделю', key: addDays(today, 7) },
  ];
  const title = formatLong(state.value);

  return (
    <>
      <View style={{ gap: 2 }}>
        <Text style={{ color: c.textFaint, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>ВЫБЕРИТЕ ДАТУ</Text>
        <Text style={{ color: c.text, fontSize: 22, fontWeight: '800' }}>{title[0].toUpperCase() + title.slice(1)}</Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 6 }}>
        {quick.map((q) => {
          const active = q.key === state.value;
          return (
            <Pressable
              key={q.label}
              onPress={() => pick(q.key)}
              style={{
                flex: 1,
                paddingVertical: 8,
                borderRadius: radius.sm,
                alignItems: 'center',
                backgroundColor: active ? c.accentSoft : c.surface2,
                borderWidth: 1,
                borderColor: active ? c.accent : 'transparent',
              }}
            >
              <Text style={{ color: active ? c.accent2 : c.textDim, fontSize: 12, fontWeight: '700' }}>{q.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <NavButton icon="chevron-back" onPress={() => onChange({ month: addMonths(first, -1) })} />
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>{monthTitle(first)}</Text>
        <NavButton icon="chevron-forward" onPress={() => onChange({ month: addMonths(first, 1) })} />
      </View>

      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', marginBottom: 4 }}>
          {WEEKDAYS_SHORT.map((w, i) => (
            <Text key={w} style={{ flex: 1, textAlign: 'center', color: i >= 5 ? c.accent2 : c.textFaint, fontSize: 12, fontWeight: '700' }}>
              {w}
            </Text>
          ))}
        </View>
        {rows.map((row, ri) => (
          <View key={ri} style={{ flexDirection: 'row' }}>
            {row.map((key, ci) => {
              if (!key) return <View key={ci} style={{ flex: 1, height: 40 }} />;
              const selected = key === state.value;
              const isToday = key === today;
              const past = key < today;
              return (
                <Pressable key={key} onPress={() => pick(key)} style={{ flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: selected ? c.accent : 'transparent',
                      borderWidth: isToday && !selected ? 1.5 : 0,
                      borderColor: c.accent2,
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? '#fff' : isToday ? c.accent2 : past ? c.textFaint : c.text,
                        fontWeight: selected || isToday ? '800' : '500',
                        fontSize: 15,
                      }}
                    >
                      {Number(key.slice(8))}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </>
  );
}

function TimeBody({ state, onChange }: { state: State; onChange: (p: Partial<State>) => void }) {
  const c = useColors();
  const [h, m] = state.value.split(':').map(Number);
  const set = (hh: number, mm: number) => onChange({ value: `${pad(hh)}:${pad(mm)}` });

  const cell = (label: string, active: boolean, onPress: () => void, key: number) => (
    <Pressable
      key={key}
      onPress={onPress}
      style={{
        width: '15%',
        paddingVertical: 9,
        borderRadius: radius.sm,
        alignItems: 'center',
        backgroundColor: active ? c.accent : c.surface2,
      }}
    >
      <Text style={{ color: active ? '#fff' : c.text, fontWeight: active ? '800' : '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );

  return (
    <>
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Text style={{ color: c.textFaint, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>ВЫБЕРИТЕ ВРЕМЯ</Text>
        <Text style={{ color: c.text, fontSize: 44, fontWeight: '900', letterSpacing: 1 }}>
          <Text style={{ color: c.accent2 }}>{pad(h)}</Text>:{pad(m)}
        </Text>
      </View>
      <Text style={{ color: c.textDim, fontSize: 12, fontWeight: '700' }}>Часы</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, justifyContent: 'space-between' }}>
        {HOURS.map((hh) => cell(pad(hh), hh === h, () => set(hh, m), hh))}
      </View>
      <Text style={{ color: c.textDim, fontSize: 12, fontWeight: '700' }}>Минуты</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, justifyContent: 'space-between' }}>
        {MINUTES.map((mm) => cell(pad(mm), mm === m, () => set(h, mm), mm))}
      </View>
    </>
  );
}

function NavButton({ icon, onPress }: { icon: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? c.accentSoft : c.surface2,
      })}
    >
      <Icon name={icon} size={18} color={c.accent2} />
    </Pressable>
  );
}

export function PickerField({ icon, label, value, onPress }: { icon: React.ReactNode; label: string; value: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: c.surface2,
        borderRadius: radius.md,
        padding: space.md,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {icon}
      <View>
        <Text style={{ color: c.textFaint, fontSize: 11 }}>{label}</Text>
        <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>{value}</Text>
      </View>
    </Pressable>
  );
}
