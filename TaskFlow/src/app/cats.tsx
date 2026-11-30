import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { CatArt, FOOD_COLOR, Need, WATER_COLOR } from '../components/Cat';
import { Button, Card, Gap, Icon, IconButton, Row, Screen, T } from '../components/ui';
import {
  BOX_ODDS,
  BOX_PRICE,
  BREEDS,
  BoxResult,
  FOOD_BY_PRIORITY,
  ITEMS,
  PetCat,
  RARITY,
  TREAT_FOOD,
  TREAT_WATER,
  WATER_PER_TASK,
  breedOf,
  catMood,
  catStates,
  itemDef,
  lookOf,
  sizeOf,
} from '../lib/cats';
import { playSound } from '../lib/sound';
import { useApp } from '../store';
import { radius, space } from '../theme';

/** Котик для картинок предметов в коллекции. */
const MODEL: PetCat = { id: 0, breed: 'domestic', variant: 0, name: '', cost: 0, createdAt: '', outfit: null, house: null };

export default function CatsScreen() {
  const { colors: c, data, today, wallet, openBox, renamePet, setPetGear } = useApp();
  // today в зависимостях — чтобы сытость пересчитывалась при смене дня.
  const states = useMemo(() => catStates(data.completions, data.pets, new Date(), data.treats), [data.completions, data.pets, data.treats, today]);
  const found = new Set(data.pets.map((p) => p.breed));
  const owned = new Set(data.items);
  const [reveal, setReveal] = useState<{ result: BoxResult; petId: number | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [wardrobe, setWardrobe] = useState<{ pet: PetCat; kind: 'outfit' | 'house' } | null>(null);

  const buy = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await openBox();
      if (r) {
        setReveal(r);
        playSound(r.result.kind === 'cat' ? 'meow' : 'chime');
      }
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
        Котики живут на твоих задачах и ходят друг к другу в гости. Выполнил задачу — котик получает корм 🐟 и воду 💧. Нажми на имя, чтобы
        переименовать, а кнопки ниже — чтобы одеть котика и выбрать ему домик.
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
              <T v="h3">Коробка-сюрприз</T>
              <T v="small">Котик, одежда или домик</T>
            </View>
          </Row>
          <View style={{ alignItems: 'flex-end' }}>
            <T v="small">Есть</T>
            <Text style={{ color: c.accent2, fontWeight: '900', fontSize: 16 }}>{wallet} XP</Text>
          </View>
        </Row>
        <Button
          title={wallet >= BOX_PRICE ? `Открыть за ${BOX_PRICE} XP` : `Нужно ${BOX_PRICE} XP (ещё ${BOX_PRICE - wallet})`}
          icon="sparkles"
          disabled={wallet < BOX_PRICE || busy}
          onPress={buy}
        />
        <Row style={{ justifyContent: 'space-around' }}>
          <Odds icon="paw" label="Котик" value={BOX_ODDS.cat} />
          <Odds icon="shirt" label="Одежда" value={BOX_ODDS.outfit} />
          <Odds icon="home" label="Домик" value={BOX_ODDS.house} />
        </Row>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {(Object.keys(RARITY) as (keyof typeof RARITY)[]).map((k) => (
            <View key={k} style={{ alignItems: 'center' }}>
              <Text style={{ color: RARITY[k].color, fontSize: 11, fontWeight: '800' }}>{RARITY[k].label}</Text>
              <T v="small">{RARITY[k].chance}%</T>
            </View>
          ))}
        </View>
        <T v="small">
          Повтор не пропадает: повторный котик превращается в мешок корма (всем котикам +{TREAT_FOOD} 🐟 и +{TREAT_WATER} 💧) или в новое
          украшение, повторное украшение — в мешок корма. Уровень от покупки не падает.
        </T>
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
            <Card key={s.cat.id} style={{ gap: space.sm, padding: space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View style={{ width: 112, alignItems: 'center' }}>
                  <CatArt look={lookOf(s.cat)} width={Math.min(112, 86 * sizeOf(s.cat))} outfit={s.cat.outfit} />
                </View>
                <View style={{ flex: 1, gap: 5 }}>
                  <NameInput value={s.cat.name} onSave={(v) => renamePet(s.cat.id, v)} />
                  <Text style={{ color: RARITY[breed.rarity].color, fontSize: 11, fontWeight: '700' }}>
                    {breed.name} · {RARITY[breed.rarity].label}
                  </Text>
                  <Text style={{ color: moodColor, fontSize: 12, fontWeight: '700' }}>{mood.text}</Text>
                  <Need icon="fish" value={s.food} color={FOOD_COLOR} />
                  <Need icon="water" value={s.water} color={WATER_COLOR} />
                </View>
              </View>
              <Row>
                <GearButton icon="shirt" text={itemDef(s.cat.outfit)?.name ?? 'Одежда'} onPress={() => setWardrobe({ pet: s.cat, kind: 'outfit' })} />
                <GearButton icon="home" text={itemDef(s.cat.house)?.name ?? 'Домик'} onPress={() => setWardrobe({ pet: s.cat, kind: 'house' })} />
              </Row>
            </Card>
          );
        })}
      </View>

      <Gap />
      <T v="label">
        Породы · {found.size} / {BREEDS.length}
      </T>
      <Gap h={space.sm} />
      <Grid>
        {BREEDS.map((b) => {
          const has = found.has(b.id);
          return (
            <Tile key={b.id} has={has} rarity={b.rarity} title={has ? b.name : '???'}>
              <CatArt look={b.looks[0]} width={112} silhouette={!has} color={c.mode === 'dark' ? '#000000' : '#2A2433'} />
            </Tile>
          );
        })}
      </Grid>

      <Gap />
      <T v="label">
        Одежда и домики · {ITEMS.filter((i) => owned.has(i.id)).length} / {ITEMS.length}
      </T>
      <Gap h={space.sm} />
      <Grid>
        {ITEMS.map((i) => {
          const has = owned.has(i.id);
          return (
            <Tile key={i.id} has={has} rarity={i.rarity} title={has ? i.name : '???'} note={i.season ? `🗓 Сезонная: ${i.season.label}` : undefined}>
              <ItemArt id={i.id} silhouette={!has} />
            </Tile>
          );
        })}
      </Grid>

      <Gap />
      <Card style={{ gap: 6 }}>
        <T v="h3">Сколько корма за задачу</T>
        <T v="small">
          Низкий приоритет — {FOOD_BY_PRIORITY.low} корма, средний — {FOOD_BY_PRIORITY.medium}, высокий — {FOOD_BY_PRIORITY.high}. Вода — +{WATER_PER_TASK} за любую
          задачу.
        </T>
      </Card>

      {reveal ? <Reveal data={reveal} pets={data.pets} onClose={() => setReveal(null)} /> : null}
      {wardrobe ? (
        <Wardrobe
          pet={data.pets.find((p) => p.id === wardrobe.pet.id) ?? wardrobe.pet}
          kind={wardrobe.kind}
          owned={data.items}
          onPick={(v) => setPetGear(wardrobe.pet.id, wardrobe.kind, v)}
          onClose={() => setWardrobe(null)}
        />
      ) : null}
    </Screen>
  );
}

function Odds({ icon, label, value }: { icon: string; label: string; value: number }) {
  const { colors: c } = useApp();
  return (
    <Row gap={4}>
      <Icon name={icon} size={14} color={c.accent2} />
      <T v="small">
        {label} {value}%
      </T>
    </Row>
  );
}

function GearButton({ icon, text, onPress }: { icon: string; text: string; onPress: () => void }) {
  const { colors: c } = useApp();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 9,
        borderRadius: radius.sm,
        backgroundColor: pressed ? c.accentSoft : c.surface2,
      })}
    >
      <Icon name={icon} size={15} color={c.accent2} />
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 12, fontWeight: '700', flexShrink: 1 }}>
        {text}
      </Text>
    </Pressable>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.sm }}>{children}</View>;
}

function Tile({ has, rarity, title, note, children }: { has: boolean; rarity: keyof typeof RARITY; title: string; note?: string; children: React.ReactNode }) {
  const { colors: c } = useApp();
  return (
    <View
      style={{
        width: '48.5%',
        alignItems: 'center',
        backgroundColor: c.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: has ? RARITY[rarity].color + '66' : c.border,
        padding: space.sm,
      }}
    >
      {children}
      <Text style={{ color: has ? c.text : c.textFaint, fontWeight: '700', fontSize: 13, textAlign: 'center' }}>{title}</Text>
      <Text style={{ color: RARITY[rarity].color, fontSize: 11, fontWeight: '700' }}>{RARITY[rarity].label}</Text>
      {note ? <Text style={{ color: c.textDim, fontSize: 10, textAlign: 'center' }}>{note}</Text> : null}
    </View>
  );
}

/** Картинка предмета: одежда — на котике, домик — со спящим котиком. */
function ItemArt({ id, silhouette, width = 112, pet }: { id: string; silhouette?: boolean; width?: number; pet?: PetCat }) {
  const { colors: c } = useApp();
  const def = itemDef(id);
  const model = pet ?? MODEL;
  if (silhouette) {
    return (
      <View style={{ width, height: width * 0.7, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={def?.kind === 'house' ? 'home' : 'shirt'} size={width * 0.32} color={c.mode === 'dark' ? '#000000' : '#2A2433'} />
      </View>
    );
  }
  return def?.kind === 'house' ? (
    <CatArt look={lookOf(model)} width={width} pose={{ kind: 'lie' }} house={id} outfit={pet?.outfit} />
  ) : (
    <CatArt look={lookOf(model)} width={width} pose={{ kind: 'sit' }} outfit={id} />
  );
}

/** Выбор одежды или домика для котика. */
function Wardrobe({
  pet,
  kind,
  owned,
  onPick,
  onClose,
}: {
  pet: PetCat;
  kind: 'outfit' | 'house';
  owned: string[];
  onPick: (v: string | null) => void;
  onClose: () => void;
}) {
  const { colors: c } = useApp();
  const items = ITEMS.filter((i) => i.kind === kind && owned.includes(i.id));
  const current = kind === 'outfit' ? pet.outfit : pet.house;
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' }} onPress={onClose} />
      <View
        style={{
          backgroundColor: c.surface,
          borderTopLeftRadius: radius.xl,
          borderTopRightRadius: radius.xl,
          borderWidth: 1,
          borderColor: c.border,
          padding: space.lg,
          gap: space.md,
          maxHeight: '75%',
        }}
      >
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="h2">
            {kind === 'outfit' ? 'Одежда' : 'Домик'} для «{pet.name}»
          </T>
          <IconButton icon="close" onPress={onClose} />
        </Row>
        {items.length === 0 ? (
          <T v="dim">
            {kind === 'outfit' ? 'Одежды пока нет.' : 'Домиков пока нет.'} Они выпадают из коробки-сюрприза.
          </T>
        ) : null}
        <ScrollView>
          <Grid>
            {[null, ...items.map((i) => i.id)].map((idv) => {
              const active = (current ?? null) === idv;
              return (
                <Pressable
                  key={idv ?? 'none'}
                  onPress={() => onPick(idv)}
                  style={{
                    width: '48.5%',
                    alignItems: 'center',
                    padding: space.sm,
                    borderRadius: radius.lg,
                    backgroundColor: active ? c.accentSoft : c.surface2,
                    borderWidth: 1.5,
                    borderColor: active ? c.accent : 'transparent',
                  }}
                >
                  {kind === 'outfit' ? (
                    <CatArt look={lookOf(pet)} width={112} pose={{ kind: 'sit' }} outfit={idv} />
                  ) : idv ? (
                    <ItemArt id={idv} pet={pet} />
                  ) : (
                    <CatArt look={lookOf(pet)} width={112} pose={{ kind: 'lie' }} outfit={pet.outfit} />
                  )}
                  <Text style={{ color: c.text, fontWeight: '700', fontSize: 12 }}>
                    {idv ? itemDef(idv)?.name : kind === 'outfit' ? 'Без одежды' : 'Без домика'}
                  </Text>
                </Pressable>
              );
            })}
          </Grid>
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Окно «Что выпало из коробки» с анимацией. */
function Reveal({ data, pets, onClose }: { data: { result: BoxResult; petId: number | null }; pets: PetCat[]; onClose: () => void }) {
  const { colors: c } = useApp();
  const { result } = data;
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

  let rarity: keyof typeof RARITY = 'common';
  let art: React.ReactNode = null;
  let title = '';
  let subtitle = '';
  let note: string | null = null;
  const dup = 'dupOf' in result && result.dupOf ? result.dupOf : null;
  const dupName = dup ? (dup.kind === 'cat' ? BREEDS.find((b) => b.id === dup.id)?.name : itemDef(dup.id)?.name) : null;

  if (result.kind === 'cat') {
    const pet = pets.find((p) => p.id === data.petId) ?? { ...MODEL, breed: result.breed, variant: result.variant, name: result.name };
    const breed = breedOf(pet);
    rarity = breed.rarity;
    art = <CatArt look={lookOf(pet)} width={Math.min(250, 200 * sizeOf(pet))} />;
    title = pet.name;
    subtitle = breed.name;
    note = 'Новый котик! Он уже живёт на твоих задачах.';
  } else if (result.kind === 'item') {
    const def = itemDef(result.item)!;
    rarity = def.rarity;
    art = <ItemArt id={def.id} width={220} />;
    title = def.name;
    subtitle = def.kind === 'outfit' ? 'Одежда' : 'Домик';
    note = dup ? `Повтор (${dupName}) превратился в украшение!` : 'Надеть можно в карточке котика.';
  } else {
    rarity = 'common';
    art = <Text style={{ fontSize: 80 }}>🐟💧</Text>;
    title = 'Мешок корма';
    subtitle = `Все котики: +${TREAT_FOOD} корма и +${TREAT_WATER} воды`;
    note = `Повтор (${dupName}) превратился в корм.`;
  }
  const rar = RARITY[rarity];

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
          <Text style={{ color: rar.color, fontSize: 13, fontWeight: '900', letterSpacing: 2 }}>{result.kind === 'treat' ? 'ПОВТОР' : rar.label.toUpperCase()}</Text>
          <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: 160 }}>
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
            {art}
          </View>
          <Text style={{ color: c.text, fontSize: 24, fontWeight: '900', textAlign: 'center' }}>{title}</Text>
          <T v="dim" style={{ textAlign: 'center' }}>
            {subtitle}
          </T>
          {note ? <Text style={{ color: c.success, fontWeight: '800', textAlign: 'center' }}>{note}</Text> : null}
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
