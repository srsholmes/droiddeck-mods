"""Paints the page's skies, one for each game, and the paper of the guidebook. Made up, nothing of it is the game's art.
blender -b -P scripts/skies.py -- <out folder>"""
import sys

import bpy
import numpy as np

OUT = sys.argv[sys.argv.index("--") + 1]
W, H = 1100, 880


def grid(w=W, h=H):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return x / h, y / h


def noise(x, y, seed):
    rng = np.random.default_rng(seed)
    t = rng.random((256, 256), np.float32)
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    g = lambda a, b: t[(yi + b) & 255, (xi + a) & 255]
    return (g(0, 0) * (1 - fx) + g(1, 0) * fx) * (1 - fy) + (g(0, 1) * (1 - fx) + g(1, 1) * fx) * fy


def fbm(x, y, seed, octaves=6):
    s, a = 0, 0.5
    for i in range(octaves):
        s = s + a * noise(x * 2**i, y * 2**i, seed + i)
        a *= 0.5
    return s


def mix(a, b, t):
    t = np.clip(t, 0, 1)[..., None] if np.ndim(t) == 2 else t
    return a * (1 - t) + b * t


def smooth(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


rgb = lambda h: np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


def save(name, p, quality=82):
    h, w = p.shape[:2]
    a = np.ones((h, w, 4), np.float32)
    a[..., : p.shape[2]] = np.clip(p, 0, 1)
    im = bpy.data.images.new(name, w, h, alpha=p.shape[2] == 4)
    im.pixels = a[::-1].ravel()
    im.filepath_raw, im.file_format = f"{OUT}/{name}.webp", "WEBP"
    im.save(quality=quality)


def sky(name, tones, sun, cloud, lit, hills, castle, seed):
    """tones: from the top to the horizon; hills: far to near."""
    x, y = grid()
    horizon = 0.62
    p = np.zeros((H, W, 3), np.float32)
    stops = np.linspace(0, horizon, len(tones))
    for c in range(3):
        p[..., c] = np.interp(y, stops, [rgb(t)[c] for t in tones])
    sx, sy = sun
    d = np.hypot(x - sx, (y - sy) * 1.15)
    p = mix(p, rgb("#fff3c4"), np.exp(-((d / 0.2) ** 1.3)) * 0.95)
    p += np.exp(-d / 0.3)[..., None] * rgb(lit) * 0.34
    # clouds in layers, the brush strokes long and flat, lit where they look at the sun
    for layer, (at, size, cover) in enumerate(((0.10, 2.0, 0.50), (0.27, 2.9, 0.53), (0.43, 4.2, 0.55))):
        warp = fbm(x * 2, y * 4, seed + 40 + layer, 4)
        f = lambda dx, dy: fbm((x + dx) * size + warp * 0.9, (y + dy) * size * 2.7 + warp, seed + 10 * layer)
        density = f(0, 0)
        band = np.exp(-(((y - at) / 0.13) ** 2))
        body = smooth(cover, cover + 0.09, density * (0.72 + 0.42 * band))
        toward = np.stack([sx - x, sy - y]) / (d + 0.05)
        edge = np.clip((density - fbm((x + 0.03 * toward[0]) * size + warp * 0.9, (y + 0.03 * toward[1]) * size * 2.7 + warp, seed + 10 * layer)) * 9, 0, 1)
        shade = mix(rgb(cloud[0]), rgb(cloud[1]), smooth(cover, cover + 0.3, density))
        col = mix(shade, rgb(lit), edge * (0.55 + 0.6 * np.exp(-d / 0.5)))
        p = mix(p, col, body * (0.9 - 0.12 * layer))
    # beams from the sun
    ang = np.arctan2(y - sy, x - sx)
    beams = smooth(0.5, 0.75, fbm(ang * 5 + 9, ang * 0 + 3.3, seed + 70, 3)) * np.exp(-d / 0.55) * smooth(0.03, 0.2, d)
    p += beams[..., None] * rgb(lit) * 0.3
    n = len(hills)
    for i, (low, high) in enumerate(hills):
        k = i / max(1, n - 1)
        top = horizon - 0.055 + 0.085 * i
        ridge = top + 0.17 * (1 - 0.35 * k) * (0.5 - fbm(x * (2.1 - 0.5 * k) + 7 * i, x * 0 + i * 3.7, seed + 90 + i, 5 if i < 2 else 3)) * 2
        if castle and i == 1:  # a small castle on the second ridge
            cx, base = castle, float(ridge[0, min(W - 1, int(castle * H))])
            tower = np.zeros((H, W), bool)
            for ox, w2, h2, roof in ((0, 0.016, 0.13, 1), (-0.045, 0.02, 0.07, 0), (0.05, 0.014, 0.09, 1), (0.018, 0.055, 0.045, 0), (-0.075, 0.012, 0.09, 1)):
                left = np.abs(x - cx - ox)
                tower |= (left < w2) & (y > base - h2)
                if roof:
                    tower |= (left < (y - (base - h2 - 0.055)) * 0.5) & (y < base - h2) & (y > base - h2 - 0.055)
                else:
                    tower |= (left < w2) & (y > base - h2 - 0.01) & (np.floor((x - cx - ox) / 0.0072) % 2 == 0)
            side = smooth(-0.1, 0.1, (x - cx) * (1 if sx > cx else -1))
            stone_ = mix(rgb(low) * np.ones_like(p), rgb(lit) * 0.9, 0.22 + 0.4 * side)
            p = mix(p, stone_, tower.astype(np.float32))
        inside = smooth(0, 0.004, y - ridge)
        depth = smooth(0, 0.16, y - ridge)
        paint = fbm(x * 7, y * 16, seed + 120 + i)
        col = mix(rgb(high) * np.ones_like(p), rgb(low), depth * 0.85 + (paint - 0.5) * 0.9)
        rim = np.exp(-((y - ridge) / 0.011) ** 2) * (0.35 + 0.65 * np.exp(-np.abs(x - sx) / 0.5))
        col = mix(col, rgb(lit), rim * 0.75)
        p = mix(p, col, inside)
    # the grain of a canvas, darker corners
    p *= (1 + 0.05 * (fbm(x * 90, y * 30, seed + 200, 2) - 0.4))[..., None]
    p *= (1 - 0.28 * smooth(0.5, 1.05, np.hypot(x - W / H / 2, y - 0.45)))[..., None]
    save(name, p)


sky("sky-1", ("#3b1d6e", "#7b3a93", "#d9628a", "#ff9d5c", "#ffd98a"), (0.83, 0.44), ("#7a3d8f", "#c9648f"), "#ffcf8a",
    (("#7d3c86", "#d77a90"), ("#4f2370", "#8d3f86"), ("#2c1450", "#5a2a72")), 1.02, 3)  # fmt: skip
sky("sky-2", ("#0a5f86", "#1793a8", "#56c6bd", "#ffd98c", "#ffe9b0"), (0.86, 0.43), ("#9adfd6", "#e9f7e6"), "#fff0bd",
    (("#2a8f93", "#7fd2b4"), ("#136b72", "#3aa58c"), ("#083f4c", "#17706a")), None, 17)  # fmt: skip
sky("sky-3", ("#3f6fd0", "#8aa9ee", "#d9b7ea", "#ffc3bf", "#ffe3b8"), (0.84, 0.44), ("#b9a3e2", "#f6d5ea"), "#fff0d0",
    (("#9a8ad0", "#e7b0cf"), ("#5c6db0", "#a48cc8"), ("#2c3b78", "#5f66a8")), 0.98, 29)  # fmt: skip

# the page of an old book
x, y = grid(800, 640)
n = fbm(x * 5, y * 5, 300)
fine = fbm(x * 60, y * 60, 310, 3)
p = mix(rgb("#f7e2b4") * np.ones((640, 800, 3), np.float32), rgb("#dcb277"), smooth(0.42, 0.75, n) * 0.7 + (fine - 0.45) * 0.35)
edge = np.minimum(np.minimum(x, 800 / 640 - x), np.minimum(y, 1 - y)) + (n - 0.5) * 0.05
p = mix(p, rgb("#a8693a"), np.exp(-np.clip(edge, 0, 1) / 0.035) * 0.75)
save("paper", p)
