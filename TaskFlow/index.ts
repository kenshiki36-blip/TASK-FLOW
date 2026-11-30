// Точка входа: обычный запуск приложения (expo-router) + обработчик виджета на главном экране Android.
import 'expo-router/entry';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './src/widget/handler';

registerWidgetTaskHandler(widgetTaskHandler);
