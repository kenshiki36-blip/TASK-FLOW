import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useColors } from '../store';
import { radius, space } from '../theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 20, color }: { name: string; size?: number; color: string }) {
  return <Ionicons name={name as IconName} size={size} color={color} />;
}

// ---------- Текст ----------

type Variant = 'title' | 'h2' | 'h3' | 'body' | 'dim' | 'small' | 'label';

export function T({ v = 'body', style, ...rest }: TextProps & { v?: Variant }) {
  const c = useColors();
  const base: Record<Variant, object> = {
    title: { fontSize: 28, fontWeight: '800', color: c.text, letterSpacing: -0.5 },
    h2: { fontSize: 20, fontWeight: '700', color: c.text },
    h3: { fontSize: 16, fontWeight: '700', color: c.text },
    body: { fontSize: 15, color: c.text },
    dim: { fontSize: 14, color: c.textDim },
    small: { fontSize: 12, color: c.textDim },
    label: { fontSize: 12, fontWeight: '700', color: c.textFaint, letterSpacing: 1, textTransform: 'uppercase' },
  };
  return <Text {...rest} style={[base[v], style]} />;
}

// ---------- Контейнеры ----------

export function Screen({ children, scroll = true }: { children: React.ReactNode; scroll?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: insets.top + space.md, paddingHorizontal: space.lg, paddingBottom: space.xl * 3 };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: c.bg }, pad]}>{children}</View>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={pad} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View
      style={[
        { backgroundColor: c.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: c.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Row({ children, style, gap = space.sm }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Gap({ h = space.lg }: { h?: number }) {
  return <View style={{ height: h }} />;
}

// ---------- Кнопки ----------

export function Button({
  title,
  onPress,
  icon,
  kind = 'primary',
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  icon?: string;
  kind?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const bg = kind === 'primary' ? c.accent : kind === 'danger' ? c.dangerSoft : c.surface2;
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? c.danger : c.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderRadius: radius.md,
          paddingVertical: 14,
          paddingHorizontal: 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, color, size = 22, bg }: { icon: string; onPress: () => void; color?: string; size?: number; bg?: string }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: bg ?? c.surface2,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={size} color={color ?? c.text} />
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
  color,
  icon,
  onLongPress,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  color?: string;
  icon?: string;
  onLongPress?: () => void;
}) {
  const c = useColors();
  const tint = color ?? c.accent;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? tint : c.border,
        backgroundColor: active ? tint + '26' : c.surface2,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      {icon ? <Icon name={icon} size={14} color={active ? tint : c.textDim} /> : null}
      <Text style={{ color: active ? tint : c.textDim, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
}) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.surface2, borderRadius: radius.md, padding: 4 }}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={{
              flex: 1,
              paddingVertical: 9,
              borderRadius: radius.sm,
              alignItems: 'center',
              backgroundColor: active ? c.accent : 'transparent',
            }}
          >
            <Text style={{ color: active ? '#fff' : c.textDim, fontWeight: '700', fontSize: 13 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Checkbox({ checked, onPress, size = 26, color }: { checked: boolean; onPress: () => void; size?: number; color?: string }) {
  const c = useColors();
  const scale = useRef(new Animated.Value(1)).current;
  const tint = color ?? c.success;
  const press = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.8, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    onPress();
  };
  return (
    <Pressable onPress={press} hitSlop={10}>
      <Animated.View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: checked ? tint : c.textFaint,
          backgroundColor: checked ? tint : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale }],
        }}
      >
        {checked ? <Icon name="checkmark" size={size * 0.62} color="#fff" /> : null}
      </Animated.View>
    </Pressable>
  );
}

// ---------- Индикаторы прогресса ----------

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function ProgressRing({
  progress,
  size = 120,
  stroke = 12,
  color,
  color2,
  children,
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  color2?: string;
  children?: React.ReactNode;
}) {
  const c = useColors();
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.max(0, Math.min(1, progress)),
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, anim]);
  const offset = anim.interpolate({ inputRange: [0, 1], outputRange: [len, 0] });
  const gid = `g${size}${stroke}`;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color ?? c.accent} />
            <Stop offset="1" stopColor={color2 ?? c.accent2} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surface2} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#${gid})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${len} ${len}`}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function ProgressBar({ progress, color, height = 8 }: { progress: number; color?: string; height?: number }) {
  const c = useColors();
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: Math.max(0, Math.min(1, progress)), duration: 600, useNativeDriver: false }).start();
  }, [progress, anim]);
  return (
    <View style={{ height, borderRadius: height, backgroundColor: c.surface2, overflow: 'hidden' }}>
      <Animated.View
        style={{
          height,
          borderRadius: height,
          backgroundColor: color ?? c.accent,
          width: anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  );
}

export function EmptyState({ icon, title, text }: { icon: string; title: string; text?: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xl, gap: 8 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={28} color={c.accent} />
      </View>
      <T v="h3">{title}</T>
      {text ? <T v="dim" style={{ textAlign: 'center' }}>{text}</T> : null}
    </View>
  );
}

export function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.surface2, borderRadius: radius.md, padding: space.md }}>
      <Text style={{ color: color ?? c.text, fontSize: 22, fontWeight: '800' }}>{value}</Text>
      <T v="small">{label}</T>
    </View>
  );
}
