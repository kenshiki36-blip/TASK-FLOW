/**
 * Рисунок лежащего котика. sleeping — глаза закрыты (ждёт, пока задачу выполнят),
 * иначе котик проснулся и доволен.
 */
import React from 'react';
import Svg, { Circle, Ellipse, Path, Text as SvgText } from 'react-native-svg';
import { View } from 'react-native';
import type { CatDef } from '../lib/cats';
import { Icon, ProgressBar, Row, T } from './ui';

export const FOOD_COLOR = '#F59E0B';
export const WATER_COLOR = '#38BDF8';

/** Полоска «корм» или «вода» с процентом. */
export function Need({ icon, value, color, compact }: { icon: string; value: number; color: string; compact?: boolean }) {
  return (
    <Row gap={6}>
      <Icon name={icon} size={compact ? 12 : 14} color={color} />
      <View style={{ flex: 1 }}>
        <ProgressBar progress={value / 100} color={color} height={compact ? 4 : 6} />
      </View>
      {compact ? null : (
        <T v="small" style={{ width: 36, textAlign: 'right' }}>
          {value}%
        </T>
      )}
    </Row>
  );
}

export function CatSvg({ cat, width = 56, sleeping = false }: { cat: CatDef; width?: number; sleeping?: boolean }) {
  const h = (width * 40) / 64;
  const eye = cat.id === 'ugolek' ? '#FDE68A' : '#2A2433';
  const line = cat.id === 'ugolek' ? '#9A9AB0' : '#2A2433';
  return (
    <Svg width={width} height={h} viewBox="0 0 64 40">
      {/* хвост */}
      <Path d="M50 32 C60 32 62 24 57 20" stroke={cat.fur} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M58.5 22.5 L57 20" stroke={cat.stripe} strokeWidth={5} strokeLinecap="round" />
      {/* тело */}
      <Ellipse cx={35} cy={29} rx={19} ry={10} fill={cat.fur} />
      <Path d="M34 20 q2 4 0 8 M41 20.5 q2 4 0 8 M47 22.5 q1.5 3 0 6" stroke={cat.stripe} strokeWidth={2} strokeLinecap="round" fill="none" />
      {/* лапки */}
      <Ellipse cx={20} cy={37} rx={4.5} ry={2.6} fill={cat.fur} />
      <Ellipse cx={28} cy={37.5} rx={4.5} ry={2.4} fill={cat.fur} />
      {/* уши */}
      <Path d="M7 19 L8.5 6 L17 14 Z" fill={cat.fur} />
      <Path d="M19 13 L27 6 L28 19 Z" fill={cat.fur} />
      <Path d="M9 16 L9.8 9 L14.5 13.5 Z" fill="#F9A8D4" />
      <Path d="M21.5 13.5 L26 9 L26.3 16 Z" fill="#F9A8D4" />
      {/* голова */}
      <Circle cx={17.5} cy={22} r={11} fill={cat.fur} />
      <Path d="M14 12.5 l1 3 M17.5 11.5 v3 M21 12.5 l-1 3" stroke={cat.stripe} strokeWidth={1.6} strokeLinecap="round" />
      {/* глаза */}
      {sleeping ? (
        <>
          <Path d="M10.5 21.5 q2.5 2.2 5 0" stroke={line} strokeWidth={1.6} strokeLinecap="round" fill="none" />
          <Path d="M19.5 21.5 q2.5 2.2 5 0" stroke={line} strokeWidth={1.6} strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <Ellipse cx={13} cy={21} rx={2} ry={2.4} fill={eye} />
          <Ellipse cx={22} cy={21} rx={2} ry={2.4} fill={eye} />
          <Circle cx={13.6} cy={20.2} r={0.7} fill="#fff" />
          <Circle cx={22.6} cy={20.2} r={0.7} fill="#fff" />
        </>
      )}
      {/* нос, рот, щёки */}
      <Path d="M16.3 25 h2.4 l-1.2 1.5 Z" fill="#F472B6" />
      <Path d="M17.5 26.5 q-1.2 1.6 -2.6 0.6 M17.5 26.5 q1.2 1.6 2.6 0.6" stroke={line} strokeWidth={1} strokeLinecap="round" fill="none" />
      <Ellipse cx={10.5} cy={26} rx={2} ry={1.2} fill="#F9A8D4" opacity={0.6} />
      <Ellipse cx={24.5} cy={26} rx={2} ry={1.2} fill="#F9A8D4" opacity={0.6} />
      {sleeping ? (
        <SvgText x={30} y={9} fontSize={8} fontWeight="bold" fill="#C084FC">
          z
        </SvgText>
      ) : null}
      {sleeping ? (
        <SvgText x={36} y={5} fontSize={6} fontWeight="bold" fill="#C084FC">
          z
        </SvgText>
      ) : null}
    </Svg>
  );
}
