import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../components/ui';
import { useApp } from '../../store';

const ICONS: Record<string, [string, string]> = {
  index: ['home', 'home-outline'],
  calendar: ['calendar', 'calendar-outline'],
  stats: ['stats-chart', 'stats-chart-outline'],
  profile: ['person', 'person-outline'],
};

export default function TabsLayout() {
  const { colors: c, today } = useApp();
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: c.accent2,
        tabBarInactiveTintColor: c.textFaint,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        sceneStyle: { backgroundColor: c.bg },
        tabBarIcon: ({ focused, color }) => {
          const pair = ICONS[route.name];
          return pair ? <Icon name={focused ? pair[0] : pair[1]} size={22} color={String(color)} /> : null;
        },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Главная' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Календарь' }} />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Добавить',
          tabBarLabel: () => null,
          tabBarButton: () => (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Pressable
                accessibilityLabel="Добавить задачу"
                onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new', date: today } })}
                style={({ pressed }) => ({
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: c.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: -18,
                  shadowColor: c.accent,
                  shadowOpacity: 0.6,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 4 },
                  elevation: 8,
                  transform: [{ scale: pressed ? 0.92 : 1 }],
                })}
              >
                <Icon name="add" size={32} color="#fff" />
              </Pressable>
            </View>
          ),
        }}
      />
      <Tabs.Screen name="stats" options={{ title: 'Статистика' }} />
      <Tabs.Screen name="profile" options={{ title: 'Профиль' }} />
    </Tabs>
  );
}
