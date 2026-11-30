/**
 * Звуки котиков: «мяу», мурчание и «дзинь». Звуки созданы программой
 * scripts/make-sounds.py. Если звук не загрузился — приложение работает дальше молча.
 */
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { Platform } from 'react-native';

const SOURCES = {
  meow: require('../../assets/sounds/meow.wav'),
  purr: require('../../assets/sounds/purr.wav'),
  chime: require('../../assets/sounds/chime.wav'),
};
export type SoundName = keyof typeof SOURCES;

let enabled = true;
let modeSet = false;
const players: Partial<Record<SoundName, AudioPlayer>> = {};

export function setSoundsEnabled(v: boolean) {
  enabled = v;
}

export function playSound(name: SoundName) {
  if (!enabled || Platform.OS === 'web') return;
  try {
    if (!modeSet) {
      modeSet = true;
      // Не перебиваем музыку пользователя и уважаем беззвучный режим.
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    }
    let p = players[name];
    if (!p) {
      p = createAudioPlayer(SOURCES[name]);
      p.volume = name === 'purr' ? 0.9 : 0.6;
      players[name] = p;
    }
    p.seekTo(0).catch(() => {});
    p.play();
  } catch (e) {
    console.warn('Звук не воспроизведён', e);
  }
}
