"""Turns reference pictures (marker line drawings on white) into strokes in the game's 0-1000 square.

usage: trace.py <folder of <prompt id>.png> <out.json>
Output: { promptId: [[colourIndex, x, y, x, y, ...], ...] }, colourIndex into MARKER_NAMES.
"""
import json, sys, os
import numpy as np
from PIL import Image
from skimage.morphology import skeletonize, remove_small_objects

MARKER_NAMES = ["ink", "red", "orange", "yellow", "green", "blue", "purple"]
MARKERS = np.array([[0x14, 0x16, 0x3A], [0xE5, 0x48, 0x4D], [0xF2, 0x81, 0x2A], [0xF5, 0xC4, 0x00], [0x2F, 0xA3, 0x6B], [0x2B, 0x6F, 0xE0], [0x8B, 0x5C, 0xF6]], float)
N = 400  # working size
MAX_POINTS = 420

def rdp(pts, eps):
    if len(pts) < 3: return pts
    a, b = np.array(pts[0], float), np.array(pts[-1], float)
    d = b - a; L = np.hypot(*d)
    arr = np.array(pts, float)
    dist = np.hypot(*(arr - a).T) if L == 0 else np.abs(d[0] * (arr[:, 1] - a[1]) - d[1] * (arr[:, 0] - a[0])) / L
    i = int(dist.argmax())
    if dist[i] <= eps: return [pts[0], pts[-1]]
    return rdp(pts[: i + 1], eps)[:-1] + rdp(pts[i:], eps)

def marker(rgb):
    r, g, b = rgb; mx, mn = max(rgb), min(rgb)
    if mx < 110 or (mx - mn) < 60 and mx < 150: return 0
    if b > 90 and r < 70 and g < 80 and mx < 170: return 0  # navy outline
    return int(((MARKERS[1:] - np.array(rgb)) ** 2).sum(1).argmin()) + 1

def trace(path):
    im = np.asarray(Image.open(path).convert("RGB").resize((N, N), Image.LANCZOS)).astype(int)
    mask = (im.max(2) - im.min(2) > 70) | (im.sum(2) < 380)
    mask = remove_small_objects(mask, 12)
    sk = skeletonize(mask)
    ys, xs = np.nonzero(sk)
    left = set(zip(xs.tolist(), ys.tolist()))
    nb = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)]
    def neighbours(p): return [(p[0] + dx, p[1] + dy) for dx, dy in nb if (p[0] + dx, p[1] + dy) in left]
    def walk(start):
        path = [start]; left.discard(start); cur = start; direction = None
        while True:
            options = neighbours(cur)
            if not options: return path
            if direction is not None:
                options.sort(key=lambda q: -((q[0] - cur[0]) * direction[0] + (q[1] - cur[1]) * direction[1]))
            nxt = options[0]
            back = path[max(0, len(path) - 5)]
            direction = (nxt[0] - back[0], nxt[1] - back[1])
            left.discard(nxt); path.append(nxt); cur = nxt
    paths = []
    while left:
        ends = [p for p in left if len(neighbours(p)) == 1]
        start = min(ends) if ends else min(left)
        fwd = walk(start)
        paths.append(fwd)
    strokes = []
    for p in paths:
        if len(p) < 7: continue
        cols = im[[q[1] for q in p], [q[0] for q in p]]
        rgb = np.median(cols, axis=0)
        strokes.append((len(p), marker(tuple(rgb)), p))
    strokes.sort(key=lambda s: -s[0])
    eps = 0.9
    while True:
        out = [(c, rdp(p, eps)) for _, c, p in strokes]
        if sum(len(p) for _, p in out) <= MAX_POINTS or eps > 4: break
        eps += 0.3
    while sum(len(p) for _, p in out) > MAX_POINTS: out.pop()
    # keep drawing order roughly top-to-bottom of how long strokes come first (outlines before details)
    s = 1000 / N
    return [[c] + [int(round(v * s)) for q in p for v in q] for c, p in out]

if __name__ == "__main__":
    src, dest = sys.argv[1], sys.argv[2]
    data = {}
    for f in sorted(os.listdir(src)):
        if f.endswith(".png"):
            data[f[:-4]] = trace(os.path.join(src, f))
    json.dump(data, open(dest, "w"), separators=(",", ":"))
    print(len(data), "drawings,", os.path.getsize(dest) // 1024, "KB")
