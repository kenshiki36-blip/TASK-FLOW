import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CategoryCreator } from '../../components/CategoryCreator';
import { PickerField, usePicker } from '../../components/Pickers';
import { Button, Checkbox, Chip, Gap, Icon, IconButton, Row, Segmented, T } from '../../components/ui';
import { PRIORITY_LABELS, REPEAT_LABELS, XP_BY_PRIORITY, formatLong, isSubtaskDone, todayKey } from '../../lib/logic';
import type { Priority, Repeat } from '../../lib/types';
import { useApp } from '../../store';
import { PRIORITY_COLORS, radius, space } from '../../theme';

interface DraftSub {
  id?: number;
  key: string;
  title: string;
  doneDate: string | null;
}

const REPEATS: Repeat[] = ['none', 'daily', 'weekdays', 'weekly', 'monthly'];

export default function TaskEditor() {
  const params = useLocalSearchParams<{ id: string; date?: string }>();
  const { colors: c, data, saveTask, deleteTask } = useApp();
  const insets = useSafeAreaInsets();
  const picker = usePicker();
  const isNew = params.id === 'new';
  const existing = useMemo(() => (isNew ? undefined : data.tasks.find((t) => t.id === Number(params.id))), [isNew, data.tasks, params.id]);
  const occurrenceDate = params.date ?? todayKey();

  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [dateKey, setDateKey] = useState(existing?.dateKey ?? params.date ?? todayKey());
  const [time, setTime] = useState<string | null>(existing?.time ?? null);
  const [priority, setPriority] = useState<Priority>(existing?.priority ?? 'medium');
  const [categoryId, setCategoryId] = useState<number | null>(existing?.categoryId ?? null);
  const [repeat, setRepeat] = useState<Repeat>(existing?.repeat ?? 'none');
  const [subs, setSubs] = useState<DraftSub[]>(
    existing?.subtasks.map((s) => ({ id: s.id, key: String(s.id), title: s.title, doneDate: s.doneDate })) ?? [],
  );
  const [newSub, setNewSub] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!isNew && !existing) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <T v="h3">Задача не найдена</T>
        <Button title="Назад" kind="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  const addSub = () => {
    const t = newSub.trim();
    if (!t) return;
    setSubs((s) => [...s, { key: `n${Date.now()}`, title: t, doneDate: null }]);
    setNewSub('');
  };

  const save = async () => {
    const t = title.trim();
    if (!t) {
      Alert.alert('Нужно название', 'Введите название задачи.');
      return;
    }
    setSaving(true);
    try {
      await saveTask(existing?.id ?? null, {
        title: t,
        description: description.trim(),
        dateKey,
        time,
        priority,
        categoryId,
        repeat,
        subtasks: subs.filter((s) => s.title.trim()).map((s) => ({ id: s.id, title: s.title.trim(), doneDate: s.doneDate })),
      });
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert('Ошибка', 'Не удалось сохранить задачу: ' + String(e));
    }
  };

  const remove = () => {
    if (!existing) return;
    Alert.alert('Удалить задачу?', existing.repeat !== 'none' ? 'Будут удалены все повторения этой задачи. Заработанный XP сохранится.' : 'Заработанный XP сохранится.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          await deleteTask(existing);
          router.back();
        },
      },
    ]);
  };

  const input = {
    backgroundColor: c.surface2,
    borderRadius: radius.md,
    color: c.text,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    fontSize: 15,
  } as const;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: (Platform.OS === 'ios' ? space.md : insets.top + space.sm), paddingHorizontal: space.lg }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <IconButton icon="close" onPress={() => router.back()} />
          <T v="h3">{isNew ? 'Новая задача' : 'Редактирование'}</T>
          {existing ? <IconButton icon="trash-outline" color={c.danger} onPress={remove} /> : <View style={{ width: 40 }} />}
        </Row>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Что нужно сделать?"
          placeholderTextColor={c.textFaint}
          autoFocus={isNew}
          style={{ color: c.text, fontSize: 22, fontWeight: '700', paddingVertical: 8 }}
        />
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Описание (необязательно)"
          placeholderTextColor={c.textFaint}
          multiline
          style={[input, { minHeight: 70, textAlignVertical: 'top' }]}
        />
        {existing ? (
          <>
            <Gap h={space.sm} />
            <Button
              title="Фокус с котиком (помидор)"
              icon="timer-outline"
              kind="ghost"
              onPress={() => router.push({ pathname: '/focus', params: { id: String(existing.id), date: occurrenceDate } })}
            />
          </>
        ) : null}

        <Gap />
        <T v="label">Когда</T>
        <Gap h={space.sm} />
        <Row>
          <PickerField
            icon={<Icon name="calendar-outline" size={20} color={c.accent2} />}
            label={repeat === 'none' ? 'Дата' : 'Начиная с'}
            value={formatLong(dateKey)}
            onPress={() => picker.open('date', dateKey, setDateKey)}
          />
        </Row>
        <Gap h={space.sm} />
        <Row>
          <PickerField
            icon={<Icon name="time-outline" size={20} color={c.accent2} />}
            label="Время"
            value={time ?? 'Без времени'}
            onPress={() => picker.open('time', time ?? '09:00', setTime)}
          />
          {time ? <IconButton icon="close-circle" color={c.textDim} onPress={() => setTime(null)} /> : null}
        </Row>

        <Gap />
        <T v="label">Повторение</T>
        <Gap h={space.sm} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {REPEATS.map((r) => (
            <Chip key={r} label={REPEAT_LABELS[r]} active={repeat === r} onPress={() => setRepeat(r)} icon={r === 'none' ? undefined : 'repeat'} />
          ))}
        </View>

        <Gap />
        <T v="label">Приоритет и награда</T>
        <Gap h={space.sm} />
        <Segmented
          options={(['low', 'medium', 'high'] as Priority[]).map((p) => ({ key: p, label: PRIORITY_LABELS[p] }))}
          value={priority}
          onChange={setPriority}
        />
        <Row style={{ marginTop: 6 }} gap={6}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PRIORITY_COLORS[priority] }} />
          <T v="small">
            {priority === 'low' ? 'Лёгкая задача' : priority === 'medium' ? 'Средняя задача' : 'Сложная задача'}: +{XP_BY_PRIORITY[priority]} XP за выполнение
          </T>
        </Row>

        <Gap />
        <T v="label">Категория</T>
        <Gap h={space.sm} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="Без категории" active={categoryId == null} onPress={() => setCategoryId(null)} />
          {data.categories.map((cat) => (
            <Chip
              key={cat.id}
              label={cat.name}
              icon={cat.icon}
              color={cat.color}
              active={categoryId === cat.id}
              onPress={() => setCategoryId(cat.id)}
            />
          ))}
          <Chip label="Своя" icon="add" onPress={() => setCreatingCat(true)} />
        </View>
        {creatingCat ? (
          <CategoryCreator
            onDone={(id) => {
              setCreatingCat(false);
              if (id != null) setCategoryId(id);
            }}
          />
        ) : null}

        <Gap />
        <T v="label">Подзадачи{subs.length ? ` · ${subs.length}` : ''}</T>
        <Gap h={space.sm} />
        {repeat !== 'none' && subs.length > 0 ? (
          <T v="small" style={{ marginBottom: 6 }}>У повторяющейся задачи подзадачи отмечаются заново каждый раз.</T>
        ) : null}
        <View style={{ gap: 6 }}>
          {subs.map((s, i) => {
            const checked = isSubtaskDone({ repeat }, s.doneDate, occurrenceDate);
            return (
              <Row key={s.key} style={{ backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 6 }}>
                <Checkbox
                  size={20}
                  checked={checked}
                  onPress={() =>
                    setSubs((list) => list.map((x, j) => (j === i ? { ...x, doneDate: checked ? null : occurrenceDate } : x)))
                  }
                />
                <TextInput
                  value={s.title}
                  onChangeText={(v) => setSubs((list) => list.map((x, j) => (j === i ? { ...x, title: v } : x)))}
                  style={{ flex: 1, color: c.text, fontSize: 15, paddingVertical: 6 }}
                />
                <Pressable onPress={() => setSubs((list) => list.filter((_, j) => j !== i))} hitSlop={8}>
                  <Icon name="remove-circle-outline" size={20} color={c.textFaint} />
                </Pressable>
              </Row>
            );
          })}
          <Row>
            <TextInput
              value={newSub}
              onChangeText={setNewSub}
              onSubmitEditing={addSub}
              placeholder="Добавить подзадачу"
              placeholderTextColor={c.textFaint}
              returnKeyType="done"
              blurOnSubmit={false}
              style={[input, { flex: 1 }]}
            />
            <IconButton icon="add" onPress={addSub} bg={c.accentSoft} color={c.accent2} />
          </Row>
        </View>
      </ScrollView>

      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          padding: space.lg,
          paddingBottom: insets.bottom + space.md,
          backgroundColor: c.bg,
          borderTopWidth: 1,
          borderTopColor: c.border,
        }}
      >
        <Button title={isNew ? 'Создать задачу' : 'Сохранить'} icon="checkmark" onPress={save} disabled={saving} />
      </View>
      {picker.element}
    </KeyboardAvoidingView>
  );
}
