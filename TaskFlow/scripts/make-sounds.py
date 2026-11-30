"""
Создаёт звуки котиков программно (без чужих записей).
Запуск из папки TaskFlow:  python scripts/make-sounds.py
meow.wav — короткое «мяу», purr.wav — мурчание.
"""
import math
import os
import random
import struct
import wave

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
RATE = 22050


def save(name, samples):
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        peak = max(1e-9, max(abs(s) for s in samples))
        w.writeframes(b''.join(struct.pack('<h', int(s / peak * 0.8 * 32767)) for s in samples))


def meow():
    dur = 0.62
    n = int(RATE * dur)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / n
        # Высота: вверх «ми-», потом вниз «-яу».
        f0 = 520 + 380 * math.sin(math.pi * min(1.0, t * 1.6)) - 180 * max(0.0, t - 0.55)
        f0 *= 1 + 0.012 * math.sin(2 * math.pi * 6 * i / RATE)  # лёгкое дрожание
        phase += 2 * math.pi * f0 / RATE
        # Гармоники с «гласной» окраской: от «и» к «а» к «у».
        vowel = 0.6 + 0.4 * math.sin(math.pi * t)
        s = math.sin(phase) + 0.55 * vowel * math.sin(2 * phase) + 0.35 * vowel * math.sin(3 * phase) + 0.15 * math.sin(4 * phase)
        env = min(1.0, t / 0.08) * (1 - t) ** 1.4
        out.append(s * env)
    return out


def purr():
    dur = 1.6
    n = int(RATE * dur)
    out = []
    lp = 0.0
    random.seed(7)
    for i in range(n):
        t = i / RATE
        # Мурчание — шум с частотой «вдохов» ~26 Гц и медленным дыханием.
        lp += 0.08 * (random.uniform(-1, 1) - lp)
        pulse = (0.5 + 0.5 * math.sin(2 * math.pi * 26 * t)) ** 3
        breath = 0.55 + 0.45 * math.sin(2 * math.pi * 0.9 * t - math.pi / 2)
        tone = 0.4 * math.sin(2 * math.pi * 52 * t)
        env = min(1.0, t / 0.15) * min(1.0, (dur - t) / 0.3)
        out.append((lp * 3 + tone) * pulse * breath * env)
    return out


def chime():
    # Короткий «дзинь» для фокус-таймера.
    dur = 0.9
    n = int(RATE * dur)
    out = []
    for i in range(n):
        t = i / RATE
        s = math.sin(2 * math.pi * 880 * t) + 0.5 * math.sin(2 * math.pi * 1320 * t) + 0.25 * math.sin(2 * math.pi * 1760 * t)
        out.append(s * math.exp(-4 * t) * min(1.0, t / 0.01))
    return out


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    save('meow.wav', meow())
    save('purr.wav', purr())
    save('chime.wav', chime())
    print('готово: meow.wav, purr.wav, chime.wav')
