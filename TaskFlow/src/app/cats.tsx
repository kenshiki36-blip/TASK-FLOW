import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { CatSvg, FOOD_COLOR, Need, WATER_COLOR } from '../components/Cat';
import { Card, Gap, Icon, IconButton, Row, Screen, T } from '../components/ui';
import { CATS, FOOD_BY_PRIORITY, WATER_PER_TASK, catMood, catName, catStates } from '../lib/cats';
import { useApp } from '../store';
import { space } from '../theme';

export default function CatsScreen() {
  const { colors: c, data, level, today, updateSettings } = useApp();
  const names = data.settings.catNames;
  const rename = (id: string, name: string) => updateSettings({ catNames: { ...names, [id]: name.trim() } });
  // today в зависимостях — чтобы сытость пересчитывалась при смене дня.
  const states = useMemo(() => catStates(data.completions, level.level), [data.completions, level.level, today]);
  const locked = CATS.filter((x) => x.unlockLevel > level.level);

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="title">Мои котики</T>
        <IconButton icon="close" onPress={() => router.back()} />
      </Row>
      <Gap h={space.sm} />
      <T v="dim">
        Котики спят на твоих задачах. Выполнил задачу — котик получает корм 🐟 и воду 💧. Каждый день они снова проголодаются,
        так что не забывай про задачи! Чтобы дать котику своё имя, нажми на его имя.
      </T>
      <Gap h={space.md} />

      <View style={{ gap: space.md }}>
        {states.map((s) => {
          const mood = catMood(s);
          const moodColor = mood.level === 'happy' ? c.success : mood.level === 'ok' ? c.accent2 : mood.level === 'hungry' ? c.warning : c.danger;
          return (
            <Card key={s.cat.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <CatSvg cat={s.cat} width={84} sleeping={mood.level === 'starving'} />
              <View style={{ flex: 1, gap: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <NameInput value={catName(s.cat, names)} onSave={(v) => rename(s.cat.id, v)} />
                  <T v="small">покормлен {s.meals} раз</T>
                </Row>
                <Text style={{ color: moodColor, fontSize: 12, fontWeight: '700' }}>{mood.text}</Text>
                <Need icon="fish" value={s.food} color={FOOD_COLOR} />
                <Need icon="water" value={s.water} color={WATER_COLOR} />
              </View>
            </Card>
          );
        })}
      </View>

      {locked.length ? (
        <>
          <Gap />
          <T v="label">Скоро появятся</T>
          <Gap h={space.sm} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {locked.map((cat) => (
              <Card key={cat.id} style={{ width: '48%', alignItems: 'center', gap: 4, opacity: 0.55, padding: space.md }}>
                <View style={{ opacity: 0.35 }}>
                  <CatSvg cat={{ ...cat, fur: c.textFaint, stripe: c.border }} width={64} sleeping />
                </View>
                <T v="h3">{cat.name}</T>
                <Row gap={4}>
                  <Icon name="lock-closed" size={12} color={c.textDim} />
                  <T v="small">с {cat.unlockLevel} уровня</T>
                </Row>
              </Card>
            ))}
          </View>
        </>
      ) : null}

      <Gap />
      <Card style={{ gap: 6 }}>
        <T v="h3">Сколько корма за задачу</T>
        <T v="small">
          Низкий приоритет — {FOOD_BY_PRIORITY.low} корма, средний — {FOOD_BY_PRIORITY.medium}, высокий — {FOOD_BY_PRIORITY.high}. Вода — +{WATER_PER_TASK} за любую задачу.
        </T>
      </Card>
    </Screen>
  );
}

/** Имя котика, которое можно переписать нажатием. */
function NameInput({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const { colors: c } = useApp();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <Row gap={4} style={{ flex: 1 }}>
      <TextInput
        value={text}
        onChangeText={setText}
        onEndEditing={() => text.trim() !== value && onSave(text)}
        maxLength={16}
        selectTextOnFocus
        placeholder="Имя"
        placeholderTextColor={c.textFaint}
        style={{ color: c.text, fontSize: 16, fontWeight: '700', padding: 0, flexShrink: 1, minWidth: 40 }}
      />
      <Icon name="pencil" size={12} color={c.textFaint} />
    </Row>
  );
}
