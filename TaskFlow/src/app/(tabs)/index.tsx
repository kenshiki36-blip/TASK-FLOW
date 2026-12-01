import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CatArt, FOOD_COLOR, Need, WATER_COLOR } from '../../components/Cat';
import { QuickAdd } from '../../components/QuickAdd';
import { TaskCard } from '../../components/TaskCard';
import { Card, EmptyState, Gap, Icon, ProgressBar, ProgressRing, Row, Screen, T } from '../../components/ui';
import { BOX_PRICE, catMood, lookOf, sizeOf, spreadCats } from '../../lib/cats';
import { DAILY_BONUS_XP, addDays, formatLong, occurrencesOn } from '../../lib/logic';
import { useApp } from '../../store';
import { space } from '../../theme';

function greeting(hour: number) {
  if (hour < 5) return 'Доброй ночи';
  if (hour < 12) return 'Доброе утро';
  if (hour < 18) return 'Добрый день';
  return 'Добрый вечер';
}

export default function Home() {
  const { colors: c, data, today, doneIndex, level, streak, wallet, life } = useApp();
  const occ = useMemo(() => occurrencesOn(data.tasks, doneIndex, today, today), [data.tasks, doneIndex, today]);
  // Просроченные задачи прошлых дней (за последние 30 дней), чтобы их не потерять.
  const overdue = useMemo(() => {
    const list = [];
    for (let i = 30; i >= 1; i--) {
      list.push(...occurrencesOn(data.tasks, doneIndex, addDays(today, -i), today).filter((o) => o.overdue && o.task.repeat === 'none'));
    }
    return list;
  }, [data.tasks, doneIndex, today]);

  const cats = life.states;
  // Все котики игрока живут на задачах этого экрана (по несколько на задачу).
  const spread = useMemo(() => spreadCats(data.pets, overdue.length + occ.length), [data.pets, overdue.length, occ.length]);
  const hungry = cats.filter((s) => catMood(s).level === 'hungry' || catMood(s).level === 'starving').length;

  const done = occ.filter((o) => o.done).length;
  const left = occ.length - done;
  const progress = occ.length ? done / occ.length : 0;
  const name = data.settings.userName.trim();

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <T v="dim">{formatLong(today)}</T>
          <T v="title">
            {greeting(new Date().getHours())}
            {name ? `, ${name}` : ''}
          </T>
        </View>
        <Pressable
          onPress={() => router.push('/profile')}
          style={{ backgroundColor: c.accentSoft, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' }}
        >
          <Text style={{ color: c.accent2, fontWeight: '900', fontSize: 16 }}>LV {level.level}</Text>
        </Pressable>
      </Row>

      <Gap />

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <ProgressRing progress={progress} size={118} stroke={12} color={progress === 1 ? c.success : undefined} color2={progress === 1 ? '#4ADE80' : undefined}>
          <Text style={{ color: c.text, fontSize: 28, fontWeight: '900' }}>{Math.round(progress * 100)}%</Text>
          <T v="small">сегодня</T>
        </ProgressRing>
        <View style={{ flex: 1, gap: 10 }}>
          <Row>
            <Icon name="checkmark-circle" size={18} color={c.success} />
            <T>
              Выполнено: <Text style={{ fontWeight: '800' }}>{done}</Text>
            </T>
          </Row>
          <Row>
            <Icon name="ellipse-outline" size={18} color={c.accent2} />
            <T>
              Осталось: <Text style={{ fontWeight: '800' }}>{left}</Text>
            </T>
          </Row>
          <Row>
            <Icon name="flame" size={18} color={c.warning} />
            <T>
              Серия: <Text style={{ fontWeight: '800' }}>{streak.current}</Text> дн.
            </T>
          </Row>
          {occ.length > 0 && left === 0 ? (
            <T v="small" style={{ color: c.success }}>Все задачи выполнены! +{DAILY_BONUS_XP} XP бонус</T>
          ) : null}
        </View>
      </Card>

      <Gap h={space.md} />

      <Card style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="h3">Уровень {level.level}</T>
          <T v="small">
            {level.current} / {level.need} XP
          </T>
        </Row>
        <ProgressBar progress={level.progress} />
        <T v="small">До следующего уровня: {level.need - level.current} XP</T>
      </Card>

      <Gap h={space.md} />

      <Pressable onPress={() => router.push('/cats')} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <Card style={{ gap: space.sm }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="h3">Мои котики</T>
            <Row gap={4}>
              <Text style={{ color: hungry ? c.warning : c.success, fontSize: 12, fontWeight: '700' }}>
                {hungry ? `Голодных: ${hungry}` : 'Все сыты'}
              </Text>
              <Icon name="chevron-forward" size={16} color={c.textDim} />
            </Row>
          </Row>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            {cats.slice(0, 3).map((s) => (
              <View key={s.cat.id} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <CatArt look={lookOf(s.cat)} width={Math.min(84, 64 * sizeOf(s.cat))} outfit={s.cat.outfit} />
                <T v="small" style={{ fontWeight: '700' }}>{s.cat.name}</T>
                <View style={{ width: '100%', gap: 3 }}>
                  <Need icon="fish" value={s.food} color={FOOD_COLOR} compact />
                  <Need icon="water" value={s.water} color={WATER_COLOR} compact />
                </View>
              </View>
            ))}
          </View>
          {wallet >= BOX_PRICE ? (
            <Row gap={6}>
              <Icon name="gift" size={14} color={c.accent2} />
              <Text style={{ color: c.accent2, fontSize: 12, fontWeight: '700' }}>Можно открыть коробку с новым котиком!</Text>
            </Row>
          ) : null}
        </Card>
      </Pressable>

      {overdue.length > 0 ? (
        <>
          <Gap />
          <T v="label" style={{ color: c.danger }}>Просрочено · {overdue.length}</T>
          <Gap h={space.sm} />
          <View style={{ gap: space.sm }}>
            {overdue.map((o, i) => (
              <TaskCard key={`${o.task.id}-${o.dateKey}`} occ={o} cats={spread[i]} />
            ))}
          </View>
        </>
      ) : null}

      <Gap />
      <QuickAdd />
      <Gap h={space.md} />
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label">Задачи на сегодня · {occ.length}</T>
        <Pressable onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new', date: today } })} hitSlop={8}>
          <Row gap={4}>
            <Icon name="add-circle" size={18} color={c.accent2} />
            <Text style={{ color: c.accent2, fontWeight: '700' }}>Добавить</Text>
          </Row>
        </Pressable>
      </Row>
      <Gap h={space.sm} />
      {occ.length === 0 ? (
        <Card>
          <EmptyState icon="sparkles" title="На сегодня задач нет" text="Нажмите «+» внизу экрана, чтобы добавить первую задачу и начать получать XP." />
        </Card>
      ) : (
        <View style={{ gap: space.sm }}>
          {occ.map((o, i) => (
            <TaskCard key={`${o.task.id}-${o.dateKey}`} occ={o} cats={spread[overdue.length + i]} />
          ))}
        </View>
      )}
    </Screen>
  );
}
