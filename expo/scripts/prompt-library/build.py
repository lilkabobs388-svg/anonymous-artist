"""Builds the prompt library's generated files from the reference pictures.

Run from expo/ after generate.sh:  python3 scripts/prompt-library/build.py [raw folder]
- saves each new picture as a 640px WebP in assets/hints/, bundled with the app so a hint opens at once, offline too
- writes lib/game/hints.gen.ts (prompt id -> bundled picture)
- writes lib/game/sketches.gen.json (prompt id -> sample strokes for simulated players)
"""
import json, os, sys, warnings
from PIL import Image, ImageStat

warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(__file__))
from trace import trace

raw = sys.argv[1] if len(sys.argv) > 1 else "/tmp/prompt-library/raw"
os.makedirs("assets/hints", exist_ok=True)
ids = sorted(f[:-4] for f in os.listdir(raw) if f.endswith(".png"))

for i in ids:
    out = f"assets/hints/{i}.webp"
    if not os.path.exists(out):
        Image.open(os.path.join(raw, f"{i}.png")).convert("RGB").resize((640, 640), Image.LANCZOS).save(out, "WEBP", quality=82)

# Index every picture in the app, not only this run's, so a partial run unlinks nothing.
bundled = sorted(f[:-5] for f in os.listdir("assets/hints") if f.endswith(".webp"))
# Stop on a picture that is mostly dark: hints must be marker lines on white.
dark = [i for i in bundled if ImageStat.Stat(Image.open(f"assets/hints/{i}.webp").convert("L")).mean[0] < 150]
if dark:
    sys.exit("Dark pictures, regenerate these: " + ", ".join(dark))
lines = "".join(f'  "{i}": require("../../assets/hints/{i}.webp"),\n' for i in bundled)
open("lib/game/hints.gen.ts", "w").write(
    "// Built by scripts/prompt-library/build.py. Do not edit by hand.\n"
    "/* eslint-disable @typescript-eslint/no-require-imports */\n"
    "export const HINT_PICTURES: Record<string, number> = {\n" + lines + "};\n"
)
SKETCHES = "lib/game/sketches.gen.json"
sketches = json.load(open(SKETCHES)) if os.path.exists(SKETCHES) else {}
sketches.update({i: trace(os.path.join(raw, f"{i}.png")) for i in ids})
sketches = {i: sketches[i] for i in bundled if i in sketches}
json.dump(sketches, open(SKETCHES, "w"), separators=(",", ":"))
print(len(ids), "new,", len(bundled), "bundled,", os.path.getsize("lib/game/sketches.gen.json") // 1024, "KB of strokes")
