/** Красивое окно при новом уровне или новом достижении. */
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Modal, Platform, Text, View } from 'react-native';
import { useApp } from '../store';
import { radius, space } from '../theme';
import { Button, Icon } from './ui';

const SPARKS = Array.from({ length: 12 }, (_, i) => i);

export function CelebrationOverlay() {
  const { celebrations, dismissCelebration, colors: c } = useApp();
  const current = celebrations[0];
  const scale = useRef(new Animated.Value(0.3)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!current) return;
    scale.setValue(0.3);
    glow.setValue(0);
    burst.setValue(0);
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }),
      Animated.timing(burst, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(glow, { toValue: 1, duration: 1200, useNativeDriver: true }),
          Animated.timing(glow, { toValue: 0, duration: 1200, useNativeDriver: true }),
        ]),
      ),
    ]).start();
  }, [current, scale, glow, burst]);

  if (!current) return null;

  const isLevel = current.kind === 'level';
  const title = isLevel ? `Уровень ${current.level}!` : current.def.title;
  const subtitle = isLevel ? 'Вы стали сильнее. Так держать!' : `Новое достижение: ${current.def.description}`;
  const icon = isLevel ? 'arrow-up-circle' : current.def.icon;

  return (
    <Modal transparent animationType="fade" visible onRequestClose={dismissCelebration}>
      <View style={{ flex: 1, backgroundColor: 'rgba(5,3,15,0.85)', alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
        <Animated.View style={{ alignItems: 'center', transform: [{ scale }] }}>
          <View style={{ width: 180, height: 180, alignItems: 'center', justifyContent: 'center' }}>
            {SPARKS.map((i) => {
              const angle = (i / SPARKS.length) * Math.PI * 2;
              return (
                <Animated.View
                  key={i}
                  style={{
                    position: 'absolute',
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: i % 2 ? c.accent2 : c.success,
                    opacity: burst.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
                    transform: [
                      { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * 90] }) },
                      { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * 90] }) },
                    ],
                  }}
                />
              );
            })}
            <Animated.View
              style={{
                position: 'absolute',
                width: 150,
                height: 150,
                borderRadius: 75,
                backgroundColor: c.accent,
                opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.4] }),
                transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.1] }) }],
              }}
            />
            <View
              style={{
                width: 110,
                height: 110,
                borderRadius: 55,
                backgroundColor: c.accent,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 3,
                borderColor: c.accent2,
              }}
            >
              <Icon name={icon} size={56} color="#fff" />
            </View>
          </View>
          <Text style={{ color: '#fff', fontSize: 32, fontWeight: '900', marginTop: space.lg, textAlign: 'center' }}>{title}</Text>
          <Text style={{ color: '#C9C5E0', fontSize: 15, marginTop: space.sm, textAlign: 'center' }}>{subtitle}</Text>
          <Button title="Отлично!" onPress={dismissCelebration} style={{ marginTop: space.xl, minWidth: 200, borderRadius: radius.xl }} />
        </Animated.View>
      </View>
    </Modal>
  );
}
