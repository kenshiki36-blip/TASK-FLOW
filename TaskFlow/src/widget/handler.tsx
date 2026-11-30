/**
 * Обработчик виджета: Android вызывает его, когда виджет добавлен,
 * обновляется по расписанию или на него нажали.
 */
import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { loadAll } from '../lib/db';
import { widgetProps } from './data';
import { TodayWidget } from './TodayWidget';

export const WIDGET_NAME = 'TaskFlowToday';

export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED') return;
  try {
    const snap = await loadAll();
    renderWidget(<TodayWidget {...widgetProps(snap)} />);
  } catch (e) {
    console.warn('Виджет: не удалось загрузить данные', e);
  }
}
