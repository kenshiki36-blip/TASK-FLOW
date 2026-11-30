/** Обновить виджет на главном экране после изменений в приложении (только Android). */
import React from 'react';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import type { Snapshot } from '../lib/db';
import { widgetProps } from './data';
import { TodayWidget } from './TodayWidget';
import { WIDGET_NAME } from './handler';

export function updateWidget(snap: Snapshot) {
  if (Platform.OS !== 'android') return;
  requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => <TodayWidget {...widgetProps(snap)} /> }).catch(() => {});
}
