/**
 * Виджет на главный экран Android: задачи на сегодня, прогресс и котик.
 * Нажатие открывает приложение.
 */
import React from 'react';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

export interface WidgetTask {
  title: string;
  time: string | null;
  done: boolean;
  star: boolean;
}

export interface TodayWidgetProps {
  tasks: WidgetTask[];
  done: number;
  total: number;
  level: number;
  catSvg: string | null;
  catLine: string;
}

const BG = '#131319';
const TEXT = '#F4F3FF';
const DIM = '#A3A1B8';
const ACCENT = '#C084FC';
const GREEN = '#22C55E';

export function TodayWidget({ tasks, done, total, level, catSvg, catLine }: TodayWidgetProps) {
  const shown = tasks.slice(0, 4);
  const rest = tasks.length - shown.length;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: BG, borderRadius: 22, padding: 12, flexDirection: 'row' }}
    >
      <FlexWidget style={{ width: 96, height: 'match_parent', alignItems: 'center', justifyContent: 'center' }}>
        {catSvg ? <SvgWidget svg={catSvg} style={{ width: 92, height: 64 }} /> : null}
        <TextWidget text={catLine} maxLines={2} truncate="END" style={{ fontSize: 10, color: DIM, textAlign: 'center' }} />
        <TextWidget text={`LV ${level}`} style={{ fontSize: 12, color: ACCENT, fontWeight: '900', marginTop: 2 }} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, height: 'match_parent', paddingLeft: 8 }}>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent' }}>
          <FlexWidget style={{ flex: 1 }}>
            <TextWidget text="Сегодня" style={{ fontSize: 15, color: TEXT, fontWeight: '800' }} />
          </FlexWidget>
          <TextWidget text={`${done}/${total}`} style={{ fontSize: 14, color: total && done === total ? GREEN : ACCENT, fontWeight: '800' }} />
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: 6, borderRadius: 3, backgroundColor: '#272733', marginTop: 4, marginBottom: 6 }}>
          {done > 0 ? <FlexWidget style={{ flex: done, height: 6, borderRadius: 3, backgroundColor: done === total ? GREEN : '#8B5CF6' }} /> : null}
          {total - done > 0 ? <FlexWidget style={{ flex: total - done, height: 6 }} /> : null}
        </FlexWidget>
        {total === 0 ? <TextWidget text="Задач на сегодня нет 🎉" style={{ fontSize: 12, color: DIM }} /> : null}
        {shown.map((t, i) => (
          <FlexWidget key={i} style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', marginTop: 2 }}>
            <TextWidget text={t.done ? '✓' : t.star ? '★' : '○'} style={{ fontSize: 12, color: t.done ? GREEN : t.star ? '#F59E0B' : ACCENT, fontWeight: '900' }} />
            <FlexWidget style={{ flex: 1 }}>
              <TextWidget text={' ' + t.title} maxLines={1} truncate="END" style={{ fontSize: 12, color: t.done ? DIM : TEXT }} />
            </FlexWidget>
            {t.time ? <TextWidget text={t.time} style={{ fontSize: 11, color: DIM }} /> : null}
          </FlexWidget>
        ))}
        {rest > 0 ? <TextWidget text={`и ещё ${rest}…`} style={{ fontSize: 11, color: DIM, marginTop: 2 }} /> : null}
      </FlexWidget>
    </FlexWidget>
  );
}
