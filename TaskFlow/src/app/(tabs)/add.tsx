// Этот раздел не открывается как экран: кнопка «+» в нижнем меню
// сразу открывает форму новой задачи (см. (tabs)/_layout.tsx).
import { Redirect } from 'expo-router';

export default function AddTab() {
  return <Redirect href="/" />;
}
