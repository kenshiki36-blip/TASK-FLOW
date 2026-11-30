"""
Рисует значок приложения и картинку заставки TaskFlow без сторонних библиотек.
Запуск из папки TaskFlow:  python scripts/make-icons.py
Логотип: незамкнутое кольцо прогресса и галочка на фиолетовом градиенте.
"""
import math
import os
import struct
import zlib

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')

C1 = (109, 40, 217)   # #6D28D9 — тёмно-фиолетовый
C2 = (192, 132, 252)  # #C084FC — светло-фиолетовый
WHITE = (255, 255, 255)


def write_png(path, size, pixels):
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        raw.extend(pixels[y * size * 4:(y + 1) * size * 4])

    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    png += chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def logo_dist(x, y, cx, cy, s):
    """Расстояние до логотипа (кольцо + галочка), s — масштаб логотипа (радиус кольца)."""
    R = s
    # Кольцо: дуга 300°, начинается сверху и идёт по часовой стрелке, разрыв справа сверху.
    dx, dy = x - cx, y - cy
    ang = math.degrees(math.atan2(dx, -dy)) % 360  # 0 — вверх, по часовой
    start, sweep = 60.0, 300.0
    if (ang - start) % 360 <= sweep:
        d_ring = abs(math.hypot(dx, dy) - R)
    else:
        a1 = math.radians(start)
        a2 = math.radians(start + sweep)
        d_ring = min(
            math.hypot(x - (cx + R * math.sin(a1)), y - (cy - R * math.cos(a1))),
            math.hypot(x - (cx + R * math.sin(a2)), y - (cy - R * math.cos(a2))),
        )
    # Галочка внутри кольца.
    p1 = (cx - 0.42 * R, cy + 0.02 * R)
    p2 = (cx - 0.10 * R, cy + 0.34 * R)
    p3 = (cx + 0.48 * R, cy - 0.30 * R)
    d_check = min(seg_dist(x, y, *p1, *p2), seg_dist(x, y, *p2, *p3))
    return d_ring, d_check


def cover(d, half_width):
    return max(0.0, min(1.0, half_width - d + 0.5))


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def render(size, mode):
    """mode: icon | bg | fg | mono | splash"""
    px = bytearray(size * size * 4)
    c = size / 2
    logo_r = size * (0.26 if mode in ('icon',) else 0.20 if mode in ('fg', 'mono') else 0.24)
    ring_w = logo_r * 0.22
    check_w = logo_r * 0.24
    badge_r = size * 0.44
    for y in range(size):
        for x in range(size):
            fx, fy = x + 0.5, y + 0.5
            grad = mix(C1, C2, (fx + fy) / (2 * size))
            if mode == 'bg':
                r, g, b, a = (*grad, 255)
            else:
                d_ring, d_check = logo_dist(fx, fy, c, c, logo_r)
                logo = max(cover(d_ring, ring_w / 2), cover(d_check, check_w / 2))
                if mode == 'icon':
                    col = mix(grad, WHITE, logo)
                    r, g, b, a = (*col, 255)
                elif mode in ('fg', 'mono'):
                    r, g, b, a = (*WHITE, int(255 * logo))
                else:  # splash: круглый градиентный значок на прозрачном фоне
                    badge = cover(math.hypot(fx - c, fy - c) - badge_r, 0)
                    col = mix(grad, WHITE, logo)
                    r, g, b, a = (*col, int(255 * badge))
            i = (y * size + x) * 4
            px[i:i + 4] = bytes((r, g, b, a))
    return px


if __name__ == '__main__':
    jobs = [
        ('icon.png', 1024, 'icon'),
        ('android-icon-background.png', 512, 'bg'),
        ('android-icon-foreground.png', 1024, 'fg'),
        ('android-icon-monochrome.png', 1024, 'mono'),
        ('splash-icon.png', 1024, 'splash'),
        ('favicon.png', 64, 'icon'),
    ]
    for name, size, mode in jobs:
        write_png(os.path.join(OUT, name), size, render(size, mode))
        print('готово:', name)
