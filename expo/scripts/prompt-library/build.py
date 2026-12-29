"""Builds the prompt library's generated files from the reference pictures.

Run from expo/ after generate.sh:  python3 scripts/prompt-library/build.py [raw folder]
- saves each new picture as a 640px WebP in assets/hints/, bundled with the app so a hint opens at once, offline too
- writes lib/game/hints.gen.ts (prompt id -> bundled picture)
- writes lib/game/sketches.gen.json (prompt id -> sample strokes for simulated players)
"""
import json, os, sys, warnings
from PIL import Image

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

lines = "".join(f'  "{i}": require("../../assets/hints/{i}.webp"),\n' for i in ids)
open("lib/game/hints.gen.ts", "w").write(
    "// Built by scripts/prompt-library/build.py. Do not edit by hand.\n"
    "/* eslint-disable @typescript-eslint/no-require-imports */\n"
    "export const HINT_PICTURES: Record<string, number> = {\n" + lines + "};\n"
)
sketches = {i: trace(os.path.join(raw, f"{i}.png")) for i in ids}
json.dump(sketches, open("lib/game/sketches.gen.json", "w"), separators=(",", ":"))
print(len(ids), "hint pictures and sketches,", os.path.getsize("lib/game/sketches.gen.json") // 1024, "KB of strokes")
