/**
 * Рисунок котика (силуэт идущей кошки) и полоски корма и воды.
 */
import React from 'react';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { View } from 'react-native';
import { CatLook, Pose, sceneShapes } from '../lib/catArt';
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

/** silhouette — тёмный силуэт без деталей (для ещё не найденных пород). */
export function CatArt({
  look,
  width = 80,
  silhouette,
  color,
  pose,
  outfit,
  house,
}: {
  look: CatLook;
  width?: number;
  silhouette?: boolean;
  color?: string;
  pose?: Pose;
  outfit?: string | null;
  /** Домик рисуется, только когда котик лежит. */
  house?: string | null;
}) {
  const shapes = sceneShapes(look, pose, silhouette ? null : outfit, silhouette ? null : house);
  const h = (width * 70) / 100;
  return (
    <Svg width={width} height={h} viewBox="0 0 100 70">
      {shapes.map((sh, i) => {
        const a: Record<string, string | number> = { ...sh.a };
        if (silhouette) {
          if (a.fill && a.fill !== 'none') a.fill = color ?? '#000';
          if (a.stroke) a.stroke = color ?? '#000';
          delete a.opacity;
        }
        if (sh.t === 'ellipse') return <Ellipse key={i} {...(a as object)} />;
        if (sh.t === 'circle') return <Circle key={i} {...(a as object)} />;
        return <Path key={i} {...(a as object)} />;
      })}
    </Svg>
  );
}
