import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { PetCat, catForTask, fedKey, lookOf, sizeOf } from '../lib/cats';
import { REPEAT_LABELS, XP_BY_PRIORITY, isSubtaskDone, subtaskProgress } from '../lib/logic';
import type { Occurrence } from '../lib/types';
import { useApp } from '../store';
import { PRIORITY_COLORS, radius, space } from '../theme';
import { LiveCat, STRIP_H } from './LiveCat';
import { Checkbox, Icon, ProgressBar, T } from './ui';

export function TaskCard({ occ, onLongPress, cats }: { occ: Occurrence; onLongPress?: () => void; cats?: PetCat[] }) {
  const { colors: c, data, toggleTask, toggleSubtask, isCompanion, life } = useApp();
  const [expanded, setExpanded] = useState(false);
  const { task, dateKey, done, overdue } = occ;
  const category = data.categories.find((x) => x.id === task.categoryId);
  const progress = subtaskProgress(task, dateKey);
  const doneSubs = task.subtasks.filter((s) => isSubtaskDone(task, s.doneDate, dateKey)).length;
  // Котик, который «гуляет» по задаче (у выполненной — тот, кого за неё покормили).
  const completion = done ? data.completions.find((x) => x.taskId === task.id && x.dateKey === dateKey) : undefined;
  const completedAt = completion?.completedAt;
  // Котики на этой задаче: экран раздаёт всех котиков по задачам; если нет — один котик по номеру задачи.
  const fallback = catForTask(task.id, data.pets, completedAt);
  const shownCats = cats ?? (fallback ? [fallback] : []);
  const cat = shownCats[0] ?? null;
  // Кого покормили за эту задачу (ест самый голодный котик).
  const fedId = done ? life.fedBy.get(fedKey(task.id, dateKey)) : undefined;
  const fedCat = fedId != null ? data.pets.find((p) => p.id === fedId) : undefined;
  const star = isCompanion(task.id, dateKey);
  const xp = completion?.xp ?? XP_BY_PRIORITY[task.priority] * (star ? 2 : 1);

  return (
    <View style={{ paddingTop: cat ? STRIP_H : 0 }}>
    <Pressable
      onPress={() => router.push({ pathname: '/task/[id]', params: { id: String(task.id), date: dateKey } })}
      onLongPress={onLongPress}
      style={({ pressed }) => ({
        backgroundColor: c.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: overdue ? c.danger + '66' : done ? c.success + '40' : star ? '#F59E0B88' : c.border,
        padding: space.md,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Checkbox checked={done} onPress={() => toggleTask(task, dateKey)} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text
            numberOfLines={2}
            style={{
              color: done ? c.textFaint : c.text,
              fontSize: 15,
              fontWeight: '600',
              textDecorationLine: done ? 'line-through' : 'none',
            }}
          >
            {task.title}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            {task.time ? <Meta icon="time-outline" text={task.time} color={overdue ? c.danger : c.textDim} /> : null}
            {star ? <Meta icon="star" text="Котик-спутник дня · ×2 XP" color="#F59E0B" /> : null}
            {overdue ? <Meta icon="alert-circle-outline" text="Просрочено" color={c.danger} /> : null}
            {category ? <Meta icon={category.icon} text={category.name} color={category.color} /> : null}
            {task.repeat !== 'none' ? <Meta icon="repeat" text={REPEAT_LABELS[task.repeat]} color={c.textDim} /> : null}
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PRIORITY_COLORS[task.priority] }} />
          <Text style={{ color: done ? c.success : c.accent2, fontSize: 11, fontWeight: '800' }}>+{xp} XP</Text>
        </View>
      </View>

      {progress !== null ? (
        <View style={{ marginTop: space.md, gap: 6 }}>
          <Pressable onPress={() => setExpanded((e) => !e)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <ProgressBar progress={progress} color={c.success} height={6} />
            </View>
            <T v="small">
              {doneSubs}/{task.subtasks.length}
            </T>
            <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={c.textDim} />
          </Pressable>
          {expanded
            ? task.subtasks.map((s) => {
                const sDone = isSubtaskDone(task, s.doneDate, dateKey);
                return (
                  <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 4, paddingVertical: 4 }}>
                    <Checkbox size={20} checked={sDone} onPress={() => toggleSubtask(task, s, dateKey)} />
                    <Text style={{ color: sDone ? c.textFaint : c.text, textDecorationLine: sDone ? 'line-through' : 'none', flex: 1 }}>
                      {s.title}
                    </Text>
                  </View>
                );
              })
            : null}
        </View>
      ) : null}
    </Pressable>
      {/* Живой котик над карточкой: гуляет, спит, играет */}
      {cat ? (
        <LiveCat
          cats={shownCats.map((p) => ({ petId: p.id, look: lookOf(p), outfit: p.outfit, house: p.house, size: sizeOf(p), name: p.name }))}
          animated={data.settings.liveCats}
          label={done && fedCat ? `${fedCat.name}: ням! 🐟💧` : ''}
          labelColor={c.success}
        />
      ) : null}
    </View>
  );
}

function Meta({ icon, text, color }: { icon: string; text: string; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Icon name={icon} size={12} color={color} />
      <Text style={{ color, fontSize: 12 }}>{text}</Text>
    </View>
  );
}
