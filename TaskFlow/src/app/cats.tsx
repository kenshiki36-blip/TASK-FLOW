import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { CatArt, FOOD_COLOR, Need, WATER_COLOR } from '../components/Cat';
import { Button, Card, Gap, Icon, IconButton, Row, Screen, T } from '../components/ui';
import { BOX_PRICE, BREEDS, FOOD_BY_PRIORITY, PetCat, RARITY, WATER_PER_TASK, breedOf, catMood, catStates, lookOf } from '../lib/cats';
import { useApp } from '../store';
import { radius, space } from '../theme';

export default function CatsScreen() {
  const { colors: c, data, today, wallet, openBox, renamePet } = useApp();
  // today в зависимостях — чтобы сытость пересчитывалась при смене дня.
  const states = useMemo(() => catStates(data.completions, data.pets), [data.completions, data.pets, today]);
  const found = new Set(data.pets.map((p) => p.breed));
  const [reveal, setReveal] = useState<PetCat | null>(null);
  const [busy, setBusy] = useState(false);

  const buy = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const pet = await openBox();
      if (pet) setReveal(pet);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="title">Мои котики</T>
        <IconButton icon="close" onPress={() => router.back()} />
      </Row>
      <Gap h={space.sm} />
      <T v="dim">
        Котики гуляют по твоим задачам. Выполнил задачу — котик получает корм 🐟 и воду 💧. Каждый день они снова проголодаются. Чтобы
        переименовать котика, нажми на его имя.
      </T>
      <Gap h={space.md} />

      {/* Коробка-сюрприз */}
      <Card style={{ gap: space.md, borderColor: c.accent + '66' }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={10}>
            <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="gift" size={26} color={c.accent2} />
            </View>
            <View>
              <T v="h3">Коробка с котиком</T>
              <T v="small">Случайная порода и окрас</T>
            </View>
          </Row>
          <View style={{ alignItems: 'flex-end' }}>
            <T v="small">Есть</T>
            <Text style={{ color: c.accent2, fontWeight: '900', fontSize: 16 }}>{wallet} XP</Text>
          </View>
        </Row>
        <Button
          title={wallet >= BOX_PRICE ? `Открыть за ${BOX_PRICE} XP` : `Нужно ${BOX_PRICE} XP — выполни задачи`}
          icon="sparkles"
          disabled={wallet < BOX_PRICE || busy}
          onPress={buy}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {(Object.keys(RARITY) as (keyof typeof RARITY)[]).map((k) => (
            <View key={k} style={{ alignItems: 'center' }}>
              <Text style={{ color: RARITY[k].color, fontSize: 11, fontWeight: '800' }}>{RARITY[k].label}</Text>
              <T v="small">{RARITY[k].chance}%</T>
            </View>
          ))}
        </View>
        <T v="small">Уровень от покупки не падает: XP тратится из отдельного кошелька.</T>
      </Card>

      <Gap />
      <T v="label">Мои котики · {data.pets.length}</T>
      <Gap h={space.sm} />
      <View style={{ gap: space.md }}>
        {[...states].reverse().map((s) => {
          const mood = catMood(s);
          const breed = breedOf(s.cat);
          const moodColor = mood.level === 'happy' ? c.success : mood.level === 'ok' ? c.accent2 : mood.level === 'hungry' ? c.warning : c.danger;
          return (
            <Card key={s.cat.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md }}>
              <CatArt look={lookOf(s.cat)} width={104} />
              <View style={{ flex: 1, gap: 5 }}>
                <NameInput value={s.cat.name} onSave={(v) => renamePet(s.cat.id, v)} />
                <Text style={{ color: RARITY[breed.rarity].color, fontSize: 11, fontWeight: '700' }}>
                  {breed.name} · {RARITY[breed.rarity].label}
                </Text>
                <Text style={{ color: moodColor, fontSize: 12, fontWeight: '700' }}>{mood.text}</Text>
                <Need icon="fish" value={s.food} color={FOOD_COLOR} />
                <Need icon="water" value={s.water} color={WATER_COLOR} />
              </View>
            </Card>
          );
        })}
      </View>

      <Gap />
      <T v="label">
        Коллекция пород · {found.size} / {BREEDS.length}
      </T>
      <Gap h={space.sm} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.sm }}>
        {BREEDS.map((b) => {
          const has = found.has(b.id);
          return (
            <View
              key={b.id}
              style={{
                width: '48.5%',
                alignItems: 'center',
                backgroundColor: c.surface,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: has ? RARITY[b.rarity].color + '66' : c.border,
                padding: space.sm,
              }}
            >
              <CatArt look={b.looks[0]} width={112} silhouette={!has} color={c.mode === 'dark' ? '#000000' : '#2A2433'} />
              <Text style={{ color: has ? c.text : c.textFaint, fontWeight: '700', fontSize: 13, textAlign: 'center' }}>{has ? b.name : '???'}</Text>
              <Text style={{ color: RARITY[b.rarity].color, fontSize: 11, fontWeight: '700' }}>{RARITY[b.rarity].label}</Text>
            </View>
          );
        })}
      </View>

      <Gap />
      <Card style={{ gap: 6 }}>
        <T v="h3">Сколько корма за задачу</T>
        <T v="small">
          Низкий приоритет — {FOOD_BY_PRIORITY.low} корма, средний — {FOOD_BY_PRIORITY.medium}, высокий — {FOOD_BY_PRIORITY.high}. Вода — +{WATER_PER_TASK} за любую
          задачу.
        </T>
      </Card>

      {reveal ? <Reveal pet={reveal} isNew={data.pets.filter((p) => p.breed === reveal.breed).length === 1} onClose={() => setReveal(null)} /> : null}
    </Screen>
  );
}

/** Окно «Выпал котик!» с анимацией. */
function Reveal({ pet, isNew, onClose }: { pet: PetCat; isNew: boolean; onClose: () => void }) {
  const { colors: c } = useApp();
  const breed = breedOf(pet);
  const rar = RARITY[breed.rarity];
  const scale = useRef(new Animated.Value(0.3)).current;
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(scale, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scale, glow]);

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', alignItems: 'center', justifyContent: 'center', padding: space.xl }} onPress={onClose}>
        <Animated.View
          style={{
            width: '100%',
            backgroundColor: c.surface,
            borderRadius: radius.xl,
            borderWidth: 2,
            borderColor: rar.color,
            padding: space.xl,
            alignItems: 'center',
            gap: space.sm,
            transform: [{ scale }],
          }}
        >
          <Text style={{ color: rar.color, fontSize: 13, fontWeight: '900', letterSpacing: 2 }}>{rar.label.toUpperCase()}</Text>
          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View
              style={{
                position: 'absolute',
                width: 200,
                height: 200,
                borderRadius: 100,
                backgroundColor: rar.color,
                opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.08, 0.22] }),
              }}
            />
            <CatArt look={lookOf(pet)} width={230} />
          </View>
          <Text style={{ color: c.text, fontSize: 24, fontWeight: '900' }}>{pet.name}</Text>
          <T v="dim">{breed.name}</T>
          {isNew ? <Text style={{ color: c.success, fontWeight: '800' }}>Новая порода в коллекции!</Text> : null}
          <Gap h={space.sm} />
          <Button title="Ура!" onPress={onClose} style={{ alignSelf: 'stretch' }} />
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

/** Имя котика, которое можно переписать нажатием. */
function NameInput({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const { colors: c } = useApp();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <Row gap={4}>
      <TextInput
        value={text}
        onChangeText={setText}
        onEndEditing={() => {
          if (!text.trim()) setText(value);
          else if (text.trim() !== value) onSave(text);
        }}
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
