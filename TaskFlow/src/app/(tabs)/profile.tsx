import * as Notifications from 'expo-notifications';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { CategoryCreator } from '../../components/CategoryCreator';
import { usePicker } from '../../components/Pickers';
import { Button, Card, Chip, Gap, Icon, ProgressBar, ProgressRing, Row, Screen, Stat, T } from '../../components/ui';
import { ACHIEVEMENTS, formatShort, toKey } from '../../lib/logic';
import { pickBackup, shareBackup } from '../../lib/backup';
import { channelId, ensurePermissions } from '../../lib/notifications';
import type { NotificationSettings } from '../../lib/types';
import { useApp } from '../../store';
import { radius, space } from '../../theme';

const BEFORE_OPTIONS = [0, 5, 15, 30, 60];

export default function ProfileScreen() {
  const { colors: c, data, level, streak, updateSettings, deleteCategory, restoreBackup, applyPromo, revokePromo } = useApp();
  const [promo, setPromo] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const [name, setName] = useState(data.settings.userName);
  const [creatingCat, setCreatingCat] = useState(false);
  const picker = usePicker();
  const n = data.settings.notifications;

  useEffect(() => setName(data.settings.userName), [data.settings.userName]);

  const setN = (patch: Partial<NotificationSettings>) => updateSettings({ notifications: { ...n, ...patch } });

  const unlockedCount = ACHIEVEMENTS.filter((a) => data.achievements[a.id]).length;

  const testNotification = async () => {
    const ok = await ensurePermissions();
    if (!ok) {
      Alert.alert('Нет разрешения', 'Разрешите уведомления для Expo Go / TaskFlow в настройках телефона.');
      return;
    }
    await Notifications.scheduleNotificationAsync({
      content: { title: 'TaskFlow', body: 'Уведомления работают! 🎉' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: channelId() },
    });
    Alert.alert('Готово', 'Через 5 секунд придёт тестовое уведомление. Можно свернуть приложение.');
  };

  return (
    <Screen>
      <T v="title">Профиль</T>
      <Gap h={space.md} />

      <Card style={{ alignItems: 'center', gap: space.md }}>
        <ProgressRing progress={level.progress} size={140} stroke={10}>
          <T v="small">УРОВЕНЬ</T>
          <Text style={{ color: c.text, fontSize: 44, fontWeight: '900' }}>{level.level}</Text>
        </ProgressRing>
        <TextInput
          value={name}
          onChangeText={setName}
          onEndEditing={() => name !== data.settings.userName && updateSettings({ userName: name.trim() })}
          placeholder="Ваше имя"
          placeholderTextColor={c.textFaint}
          style={{ color: c.text, fontSize: 20, fontWeight: '700', textAlign: 'center', minWidth: 160 }}
        />
        <View style={{ width: '100%', gap: 6 }}>
          <ProgressBar progress={level.progress} />
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="small">
              {level.current} / {level.need} XP
            </T>
            <T v="small">Всего: {data.totalXp} XP</T>
          </Row>
        </View>
      </Card>

      <Gap h={space.md} />
      <Row>
        <Stat label="Серия сейчас" value={`🔥 ${streak.current}`} />
        <Stat label="Лучшая серия" value={streak.max} />
        <Stat label="Выполнено" value={data.completions.length} color={c.success} />
      </Row>

      <Gap />
      <T v="label">
        Достижения · {unlockedCount}/{ACHIEVEMENTS.length}
      </T>
      <Gap h={space.sm} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {ACHIEVEMENTS.map((a) => {
          const at = data.achievements[a.id];
          return (
            <View
              key={a.id}
              style={{
                width: '31.5%',
                backgroundColor: c.surface,
                borderRadius: radius.md,
                padding: space.md,
                alignItems: 'center',
                gap: 6,
                borderWidth: 1,
                borderColor: at ? c.accent : c.border,
                opacity: at ? 1 : 0.45,
              }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: at ? c.accentSoft : c.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={at ? a.icon : 'lock-closed'} size={22} color={at ? c.accent2 : c.textFaint} />
              </View>
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 12, textAlign: 'center' }}>{a.title}</Text>
              <Text style={{ color: c.textDim, fontSize: 10, textAlign: 'center' }}>{at ? formatShort(toKey(new Date(at))) : a.description}</Text>
            </View>
          );
        })}
      </View>

      <Gap />
      <T v="label">Оформление</T>
      <Gap h={space.sm} />
      <Card>
        <SwitchRow
          icon="moon"
          label="Тёмная тема"
          value={data.settings.theme === 'dark'}
          onChange={(v) => updateSettings({ theme: v ? 'dark' : 'light' })}
        />
        <SwitchRow icon="paw" label="Живые котики на задачах" value={data.settings.liveCats} onChange={(v) => updateSettings({ liveCats: v })} />
        <SwitchRow icon="volume-high" label="Звуки котиков" value={data.settings.sounds} onChange={(v) => updateSettings({ sounds: v })} />
        <T v="small" style={{ marginTop: 4 }}>
          Выключи, чтобы сосредоточиться: котики будут тихо спать на задачах и не будут бегать и ходить в гости.
        </T>
      </Card>

      <Gap />
      <T v="label">Промокод</T>
      <Gap h={space.sm} />
      <Card style={{ gap: space.sm }}>
        <TextInput
          value={promo}
          onChangeText={setPromo}
          placeholder="Введите код"
          placeholderTextColor={c.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          style={{ color: c.text, fontSize: 15, backgroundColor: c.surface2, borderRadius: radius.md, padding: space.md }}
        />
        <Button
          title="Активировать"
          icon="key-outline"
          disabled={!promo.trim()}
          onPress={async () => {
            const r = await applyPromo(promo);
            if (!r) {
              Alert.alert('Неверный код', 'Такого промокода нет.');
              return;
            }
            setPromo('');
            Alert.alert(
              'Промокод активирован! 🎉',
              r.cats || r.items ? `Получено котиков: ${r.cats}, вещей: ${r.items}. Загляни в «Мои котики».` : 'У тебя уже есть все котики и вещи.',
            );
          }}
        />
        {data.promo ? (
          <>
            <T v="small">
              Промокод выдал котиков: {data.promo.petIds.length}, вещей: {data.promo.items.length}.
            </T>
            <Button
              title="Откатить промокод"
              icon="arrow-undo-outline"
              kind="danger"
              onPress={() =>
                Alert.alert('Откатить промокод?', 'Котики и вещи, полученные по промокоду, исчезнут. Всё, что получено честно, останется.', [
                  { text: 'Отмена', style: 'cancel' },
                  { text: 'Откатить', style: 'destructive', onPress: () => revokePromo() },
                ])
              }
            />
          </>
        ) : null}
      </Card>

      <Gap />
      <T v="label">Резервная копия</T>
      <Gap h={space.sm} />
      <Card style={{ gap: space.sm }}>
        <T v="small">
          Все задачи, XP, котики и вещи хранятся только в телефоне. Сохрани копию в файл (например, отправь себе в Telegram или на Google
          Диск), чтобы ничего не потерять при поломке или смене телефона.
        </T>
        <Button
          title="Сохранить копию"
          icon="cloud-upload-outline"
          disabled={backupBusy}
          onPress={async () => {
            setBackupBusy(true);
            try {
              await shareBackup();
            } catch (e) {
              Alert.alert('Не получилось', String(e instanceof Error ? e.message : e));
            } finally {
              setBackupBusy(false);
            }
          }}
        />
        <Button
          title="Восстановить из копии"
          icon="cloud-download-outline"
          kind="ghost"
          disabled={backupBusy}
          onPress={async () => {
            try {
              const backup = await pickBackup();
              if (!backup) return;
              Alert.alert('Восстановить копию?', 'Все текущие задачи, XP и котики заменятся данными из файла. Это нельзя отменить.', [
                { text: 'Отмена', style: 'cancel' },
                {
                  text: 'Восстановить',
                  style: 'destructive',
                  onPress: async () => {
                    try {
                      await restoreBackup(backup);
                      Alert.alert('Готово', 'Данные восстановлены из копии.');
                    } catch (e) {
                      Alert.alert('Не получилось', String(e instanceof Error ? e.message : e));
                    }
                  },
                },
              ]);
            } catch (e) {
              Alert.alert('Не получилось', String(e instanceof Error ? e.message : e));
            }
          }}
        />
      </Card>

      <Gap />
      <T v="label">Уведомления</T>
      <Gap h={space.sm} />
      <Card style={{ gap: space.md }}>
        <SwitchRow icon="notifications" label="Включить уведомления" value={n.enabled} onChange={(v) => setN({ enabled: v })} />
        {n.enabled ? (
          <>
            <SwitchRow icon="alarm-outline" label="Напоминать о задачах в срок" value={n.taskReminders} onChange={(v) => setN({ taskReminders: v })} />
            {n.taskReminders ? (
              <View style={{ gap: 6 }}>
                <T v="small">Предупреждать заранее о дедлайне:</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {BEFORE_OPTIONS.map((m) => (
                    <Chip key={m} label={m === 0 ? 'Нет' : `за ${m} мин`} active={n.beforeMinutes === m} onPress={() => setN({ beforeMinutes: m })} />
                  ))}
                </View>
              </View>
            ) : null}
            <TimeRow
              icon="sunny-outline"
              label="Утренний план дня"
              enabled={n.morningEnabled}
              time={n.morningTime}
              onToggle={(v) => setN({ morningEnabled: v })}
              onTime={() => picker.open('time', n.morningTime, (t) => setN({ morningTime: t }))}
            />
            <TimeRow
              icon="alert-circle-outline"
              label="О невыполненных задачах"
              enabled={n.unfinishedEnabled}
              time={n.unfinishedTime}
              onToggle={(v) => setN({ unfinishedEnabled: v })}
              onTime={() => picker.open('time', n.unfinishedTime, (t) => setN({ unfinishedTime: t }))}
            />
            <TimeRow
              icon="moon-outline"
              label="Вечерние итоги"
              enabled={n.eveningEnabled}
              time={n.eveningTime}
              onToggle={(v) => setN({ eveningEnabled: v })}
              onTime={() => picker.open('time', n.eveningTime, (t) => setN({ eveningTime: t }))}
            />
            <Pressable onPress={testNotification} style={{ paddingVertical: 4 }}>
              <Text style={{ color: c.accent2, fontWeight: '700' }}>Отправить тестовое уведомление</Text>
            </Pressable>
          </>
        ) : null}
      </Card>

      <Gap />
      <T v="label">Категории</T>
      <Gap h={space.sm} />
      <Card style={{ gap: 10 }}>
        {data.categories.map((cat) => (
          <Row key={cat.id} style={{ justifyContent: 'space-between' }}>
            <Row gap={10}>
              <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: cat.color + '26', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={cat.icon} size={16} color={cat.color} />
              </View>
              <T>{cat.name}</T>
            </Row>
            {cat.isCustom ? (
              <Pressable
                hitSlop={8}
                onPress={() =>
                  Alert.alert('Удалить категорию?', `Задачи из «${cat.name}» останутся, но без категории.`, [
                    { text: 'Отмена', style: 'cancel' },
                    { text: 'Удалить', style: 'destructive', onPress: () => deleteCategory(cat.id) },
                  ])
                }
              >
                <Icon name="trash-outline" size={18} color={c.danger} />
              </Pressable>
            ) : (
              <T v="small">стандартная</T>
            )}
          </Row>
        ))}
        {creatingCat ? (
          <CategoryCreator onDone={() => setCreatingCat(false)} />
        ) : (
          <Pressable onPress={() => setCreatingCat(true)}>
            <Text style={{ color: c.accent2, fontWeight: '700', marginTop: 4 }}>+ Добавить свою категорию</Text>
          </Pressable>
        )}
      </Card>

      <Gap />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, opacity: 0.7 }}>
        <Icon name="sparkles" size={22} color={c.accent2} />
        <View style={{ flex: 1 }}>
          <T v="h3">AI-помощник</T>
          <T v="small">Скоро: составление расписания, разбиение целей на шаги и персональные советы.</T>
        </View>
      </Card>
      {picker.element}
    </Screen>
  );
}

function SwitchRow({ icon, label, value, onChange }: { icon: string; label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors: c } = useApp();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Row gap={10} style={{ flex: 1 }}>
        <Icon name={icon} size={18} color={c.accent2} />
        <T style={{ flex: 1 }}>{label}</T>
      </Row>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.accent, false: c.surface2 }} thumbColor="#fff" />
    </Row>
  );
}

function TimeRow(props: { icon: string; label: string; enabled: boolean; time: string; onToggle: (v: boolean) => void; onTime: () => void }) {
  const { colors: c } = useApp();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Row gap={10} style={{ flex: 1 }}>
        <Icon name={props.icon} size={18} color={c.accent2} />
        <T style={{ flex: 1 }}>{props.label}</T>
      </Row>
      {props.enabled ? (
        <Pressable onPress={props.onTime} style={{ backgroundColor: c.surface2, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 }}>
          <Text style={{ color: c.text, fontWeight: '700' }}>{props.time}</Text>
        </Pressable>
      ) : null}
      <Switch value={props.enabled} onValueChange={props.onToggle} trackColor={{ true: c.accent, false: c.surface2 }} thumbColor="#fff" />
    </Row>
  );
}
