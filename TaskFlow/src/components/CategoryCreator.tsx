import React, { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { useApp } from '../store';
import { radius, space } from '../theme';
import { Button, Icon, Row, T } from './ui';

export const CATEGORY_COLORS = ['#8B5CF6', '#5B8CFF', '#22C55E', '#F59E0B', '#EC4899', '#14B8A6', '#F43F5E', '#EAB308'];
export const CATEGORY_ICONS = ['pricetag', 'home', 'cart', 'musical-notes', 'brush', 'code-slash', 'cash', 'airplane', 'book', 'leaf', 'people', 'game-controller'];

/** Форма создания своей категории. onDone(id) — id новой категории или null при отмене. */
export function CategoryCreator({ onDone }: { onDone: (id: number | null) => void }) {
  const { colors: c, addCategory, data } = useApp();
  const [name, setName] = useState('');
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [icon, setIcon] = useState(CATEGORY_ICONS[0]);

  const create = async () => {
    const n = name.trim();
    if (!n) {
      Alert.alert('Нужно название', 'Введите название категории.');
      return;
    }
    if (data.categories.some((x) => x.name.toLowerCase() === n.toLowerCase())) {
      Alert.alert('Уже есть', 'Категория с таким названием уже существует.');
      return;
    }
    const id = await addCategory(n, color, icon);
    onDone(id);
  };

  return (
    <View style={{ marginTop: space.md, backgroundColor: c.surface, borderRadius: radius.lg, padding: space.md, gap: space.md, borderWidth: 1, borderColor: c.border }}>
      <T v="h3">Новая категория</T>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Например: Дом"
        placeholderTextColor={c.textFaint}
        style={{ backgroundColor: c.surface2, borderRadius: radius.md, color: c.text, padding: space.md, fontSize: 15 }}
      />
      <Row style={{ flexWrap: 'wrap' }}>
        {CATEGORY_COLORS.map((col) => (
          <Pressable
            key={col}
            onPress={() => setColor(col)}
            style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: col, borderWidth: 3, borderColor: color === col ? c.text : 'transparent' }}
          />
        ))}
      </Row>
      <Row style={{ flexWrap: 'wrap' }}>
        {CATEGORY_ICONS.map((ic) => (
          <Pressable
            key={ic}
            onPress={() => setIcon(ic)}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: icon === ic ? color + '33' : c.surface2,
              borderWidth: 1,
              borderColor: icon === ic ? color : 'transparent',
            }}
          >
            <Icon name={ic} size={18} color={icon === ic ? color : c.textDim} />
          </Pressable>
        ))}
      </Row>
      <Row>
        <Button title="Отмена" kind="ghost" onPress={() => onDone(null)} style={{ flex: 1 }} />
        <Button title="Создать" onPress={create} style={{ flex: 1 }} />
      </Row>
    </View>
  );
}
