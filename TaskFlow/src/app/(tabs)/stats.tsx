import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Card, Gap, Icon, IconButton, ProgressBar, ProgressRing, Row, Screen, Segmented, Stat, T } from '../../components/ui';
import {
  ChartBar,
  Period,
  WEEKDAYS_FULL,
  addDays,
  bestWeekday,
  categoryBreakdown,
  chartForPeriod,
  formatLong,
  formatShort,
  monthTitle,
  percent,
  periodRange,
  previousAnchor,
  statsForRange,
} from '../../lib/logic';
import { useApp } from '../../store';
import { PRIORITY_COLORS, radius, space } from '../../theme';

const PERIOD_NAMES: Record<Period, string> = { day: 'вчера', week: 'прошлой неделе', month: 'прошлом месяце', year: 'прошлом году' };

export default function StatsScreen() {
  const { colors: c, data, doneIndex, today, streak } = useApp();
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(today);

  const { stats, prev, bars, cats, range } = useMemo(() => {
    const range = periodRange(period, anchor);
    const prevRange = periodRange(period, previousAnchor(period, anchor));
    return {
      range,
      stats: statsForRange(data.tasks, data.completions, doneIndex, range.from, range.to, today),
      prev: statsForRange(data.tasks, data.completions, doneIndex, prevRange.from, prevRange.to, today),
      bars: chartForPeriod(period, anchor, data.completions),
      cats: categoryBreakdown(data.completions, range.from, range.to),
    };
  }, [period, anchor, data, doneIndex, today]);

  const best = useMemo(() => bestWeekday(data.completions), [data.completions]);
  const diff = stats.completed - prev.completed;
  const rateDiff = Math.round((stats.rate - prev.rate) * 100);

  const title =
    period === 'day'
      ? formatLong(anchor)
      : period === 'week'
        ? `${formatShort(range.from)} – ${formatShort(range.to)}`
        : period === 'month'
          ? monthTitle(anchor)
          : anchor.slice(0, 4);

  const catTotal = [...cats.values()].reduce((a, b) => a + b, 0);
  const catRows = [...cats.entries()]
    .map(([id, n]) => {
      const cat = data.categories.find((x) => x.id === id);
      return { id, n, name: cat?.name ?? 'Без категории', color: cat?.color ?? c.textDim, icon: cat?.icon ?? 'pricetag-outline' };
    })
    .sort((a, b) => b.n - a.n);

  const atCurrent = periodRange(period, today).from === range.from;

  return (
    <Screen>
      <T v="title">Статистика</T>
      <Gap h={space.md} />
      <Segmented
        options={[
          { key: 'day', label: 'День' },
          { key: 'week', label: 'Неделя' },
          { key: 'month', label: 'Месяц' },
          { key: 'year', label: 'Год' },
        ]}
        value={period}
        onChange={(p) => {
          setPeriod(p);
          setAnchor(today);
        }}
      />
      <Gap h={space.md} />
      <Row style={{ justifyContent: 'space-between' }}>
        <IconButton icon="chevron-back" onPress={() => setAnchor(previousAnchor(period, anchor))} />
        <T v="h3">{title}</T>
        <IconButton
          icon="chevron-forward"
          color={atCurrent ? c.textFaint : c.text}
          onPress={() => {
            if (atCurrent) return;
            const next = nextAnchor(period, anchor);
            setAnchor(next > today ? today : next);
          }}
        />
      </Row>
      <Gap h={space.md} />

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <ProgressRing progress={stats.rate} size={110} stroke={11}>
          <Text style={{ color: c.text, fontSize: 24, fontWeight: '900' }}>{percent(stats.rate)}</Text>
          <T v="small">выполнено</T>
        </ProgressRing>
        <View style={{ flex: 1, gap: 6 }}>
          <T v="dim">Запланировано: {stats.planned}</T>
          <T v="dim">Получено XP: {stats.xp}</T>
          <Row gap={6}>
            <Icon name={diff >= 0 ? 'trending-up' : 'trending-down'} size={18} color={diff >= 0 ? c.success : c.danger} />
            <T v="small" style={{ flex: 1 }}>
              {diff === 0 ? 'Столько же' : `${diff > 0 ? '+' : ''}${diff} задач`}, чем в {PERIOD_NAMES[period]}
              {rateDiff !== 0 ? ` (${rateDiff > 0 ? '+' : ''}${rateDiff}% к проценту)` : ''}
            </T>
          </Row>
        </View>
      </Card>

      <Gap h={space.md} />
      <Row>
        <Stat label="Выполнено" value={stats.completed} color={c.success} />
        <Stat label="Просрочено" value={stats.overdue} color={stats.overdue ? c.danger : c.text} />
        <Stat label="Серия / рекорд" value={`${streak.current}/${streak.max}`} color={c.warning} />
      </Row>

      <Gap />
      <T v="label">График продуктивности</T>
      <Gap h={space.sm} />
      <Card>
        <BarChart bars={bars} />
      </Card>

      <Gap />
      <T v="label">По категориям</T>
      <Gap h={space.sm} />
      <Card style={{ gap: space.md }}>
        {catRows.length === 0 ? (
          <T v="dim">За этот период выполненных задач пока нет.</T>
        ) : (
          catRows.map((r) => (
            <View key={String(r.id)} style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={6}>
                  <Icon name={r.icon} size={16} color={r.color} />
                  <T>{r.name}</T>
                </Row>
                <T v="dim">
                  {r.n} · {percent(r.n / catTotal)}
                </T>
              </Row>
              <ProgressBar progress={r.n / catTotal} color={r.color} height={6} />
            </View>
          ))
        )}
      </Card>

      <Gap />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="trophy" size={22} color={c.accent2} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="small">Самый продуктивный день недели</T>
          <T v="h3">{best ? `${WEEKDAYS_FULL[best.index][0].toUpperCase()}${WEEKDAYS_FULL[best.index].slice(1)} · ${best.count} задач` : 'Пока мало данных'}</T>
        </View>
      </Card>

      <Gap />
      <T v="label">История выполнения</T>
      <Gap h={space.sm} />
      <Card style={{ gap: 10 }}>
        {data.completions.length === 0 ? (
          <T v="dim">Здесь появятся выполненные задачи.</T>
        ) : (
          data.completions.slice(0, 30).map((h) => (
            <Row key={`${h.taskId}-${h.dateKey}`} style={{ justifyContent: 'space-between' }}>
              <Row gap={8} style={{ flex: 1 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PRIORITY_COLORS[h.priority] }} />
                <T numberOfLines={1} style={{ flex: 1 }}>
                  {h.title}
                </T>
              </Row>
              <T v="small">
                {formatShort(h.dateKey)} · <Text style={{ color: c.success, fontWeight: '700' }}>+{h.xp}</Text>
              </T>
            </Row>
          ))
        )}
      </Card>
    </Screen>
  );
}

function nextAnchor(period: Period, anchor: string): string {
  return addDays(periodRange(period, anchor).to, 1);
}

function BarChart({ bars }: { bars: ChartBar[] }) {
  const { colors: c } = useApp();
  const max = Math.max(1, ...bars.map((b) => b.value));
  const dense = bars.length > 12;
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 140, gap: dense ? 2 : 8 }}>
        {bars.map((b, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
            {!dense && b.value > 0 ? <Text style={{ color: c.textDim, fontSize: 10, marginBottom: 2 }}>{b.value}</Text> : null}
            <View
              style={{
                width: '100%',
                height: `${Math.max(b.value ? 6 : 2, (b.value / max) * 85)}%`,
                borderRadius: radius.sm / 2,
                backgroundColor: b.value ? c.accent : c.surface2,
              }}
            />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: dense ? 2 : 8, marginTop: 6 }}>
        {bars.map((b, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', color: c.textFaint, fontSize: dense ? 8 : 11 }} numberOfLines={1}>
            {dense && i % 5 !== 0 ? '' : b.label}
          </Text>
        ))}
      </View>
    </View>
  );
}
