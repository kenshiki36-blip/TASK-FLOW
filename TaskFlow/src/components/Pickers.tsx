/**
 * Выбор даты и времени. На Android открывается системное окно,
 * на iPhone — колесо выбора во всплывающей панели.
 */
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import { fromKey, toKey } from '../lib/logic';
import { useColors } from '../store';
import { radius, space } from '../theme';
import { Button } from './ui';

type Mode = 'date' | 'time';

function timeToDate(time: string): Date {
  const [h, m] = time.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

function dateToTime(d: Date): string {
  const pad = (n: number) => (n < 10 ? '0' + n : String(n));
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Открывает выбор даты/времени. value: YYYY-MM-DD или HH:MM. */
export function usePicker() {
  const c = useColors();
  const [ios, setIos] = useState<{ mode: Mode; value: Date; onPick: (v: string) => void } | null>(null);

  const open = (mode: Mode, value: string, onPick: (v: string) => void) => {
    const date = mode === 'date' ? fromKey(value) : timeToDate(value);
    const convert = (d: Date) => (mode === 'date' ? toKey(d) : dateToTime(d));
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        mode,
        is24Hour: true,
        onValueChange: (_e, d) => onPick(convert(d)),
      });
    } else {
      setIos({ mode, value: date, onPick: (v) => onPick(v) });
    }
  };

  const element =
    ios && Platform.OS !== 'android' ? (
      <Modal transparent animationType="slide" onRequestClose={() => setIos(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} onPress={() => setIos(null)} />
        <View style={{ backgroundColor: c.surface, padding: space.lg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, gap: space.md }}>
          <DateTimePicker
            value={ios.value}
            mode={ios.mode}
            display="spinner"
            locale="ru-RU"
            themeVariant={c.mode}
            onValueChange={(_e, d) => setIos({ ...ios, value: d })}
          />
          <Button
            title="Готово"
            onPress={() => {
              ios.onPick(ios.mode === 'date' ? toKey(ios.value) : dateToTime(ios.value));
              setIos(null);
            }}
          />
        </View>
      </Modal>
    ) : null;

  return { open, element };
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
