/**
 * Поле «Быстро добавить»: пишешь задачу одной строкой —
 * дата, время, важность и категория распознаются сами.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { formatShort } from '../lib/logic';
import { parseQuick } from '../lib/quick';
import { useApp } from '../store';
import { radius, space } from '../theme';
import { Icon } from './ui';

export function QuickAdd() {
  const { colors: c, data, today, saveTask } = useApp();
  const [text, setText] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  const parsed = useMemo(() => (text.trim() ? parseQuick(text, today, data.categories) : null), [text, today, data.categories]);

  const submit = async () => {
    if (!parsed || !parsed.title) return;
    await saveTask(null, {
      title: parsed.title,
      description: '',
      dateKey: parsed.dateKey,
      time: parsed.time,
      priority: parsed.priority,
      categoryId: parsed.categoryId,
      repeat: parsed.repeat,
      subtasks: [],
    });
    setSaved(parsed.dateKey === today ? 'Добавлено на сегодня' : `Добавлено на ${formatShort(parsed.dateKey)}`);
    setText('');
    setTimeout(() => setSaved(null), 2500);
  };

  const chips: string[] = [];
  if (parsed) {
    chips.push(`📅 ${parsed.dateKey === today ? 'сегодня' : formatShort(parsed.dateKey)}`);
    if (parsed.time) chips.push(`⏰ ${parsed.time}`);
    if (parsed.priority === 'high') chips.push('🔥 важно');
    if (parsed.priority === 'low') chips.push('🐢 не срочно');
    if (parsed.found.category) chips.push(`# ${parsed.found.category}`);
    if (parsed.found.repeat) chips.push(`🔁 ${parsed.found.repeat}`);
  }

  return (
    <View style={{ gap: 6 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: c.surface,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: text ? c.accent + '88' : c.border,
          paddingLeft: space.md,
        }}
      >
        <Icon name="flash" size={16} color={c.accent2} />
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          returnKeyType="done"
          placeholder="Быстро: «купить хлеб завтра в 18:00»"
          placeholderTextColor={c.textFaint}
          style={{ flex: 1, color: c.text, fontSize: 14, paddingVertical: 12, paddingHorizontal: 8 }}
        />
        <Pressable
          onPress={submit}
          disabled={!parsed?.title}
          hitSlop={6}
          style={{ padding: 10, opacity: parsed?.title ? 1 : 0.35 }}
        >
          <Icon name="arrow-up-circle" size={26} color={c.accent} />
        </Pressable>
      </View>
      {parsed ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {chips.map((ch) => (
            <View key={ch} style={{ backgroundColor: c.accentSoft, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 }}>
              <Text style={{ color: c.accent2, fontSize: 11, fontWeight: '700' }}>{ch}</Text>
            </View>
          ))}
        </View>
      ) : saved ? (
        <Text style={{ color: c.success, fontSize: 12, fontWeight: '700' }}>✓ {saved}</Text>
      ) : (
        <Text style={{ color: c.textFaint, fontSize: 11 }}>Можно писать: завтра, в пятницу, 5 декабря, вечером, в 9:30, важно, #спорт, каждый день</Text>
      )}
    </View>
  );
}
