/**
 * Резервная копия: сохранить все данные в файл и поделиться им
 * (например, отправить себе в Telegram или на Google Диск), а потом восстановить.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { exportAll } from './db';

export async function shareBackup(): Promise<void> {
  const data = await exportAll();
  const stamp = data.createdAt.slice(0, 10);
  const file = new File(Paths.cache, `TaskFlow-backup-${stamp}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(data));
  if (!(await Sharing.isAvailableAsync())) throw new Error('На этом устройстве нельзя поделиться файлом');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Сохранить копию TaskFlow' });
}

/** Выбрать файл копии. Возвращает содержимое или null, если пользователь передумал. */
export async function pickBackup(): Promise<unknown | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const text = await new File(res.assets[0].uri).text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Файл повреждён или это не копия TaskFlow');
  }
}
