#!/bin/bash
# Makes one reference picture per library prompt that doesn't have one yet, into $RAW (default /tmp/prompt-library/raw).
# Run from expo/: bash scripts/prompt-library/generate.sh, then python3 scripts/prompt-library/build.py
RAW="${RAW:-/tmp/prompt-library/raw}"
mkdir -p "$RAW" "$RAW/../logs"
one() {
  id="$1"; text="$2"
  [ -s "$RAW/$id.png" ] && return 0
  lovable image generate --prompt "A simple hand-drawn marker doodle of: $text. Line drawing only, with bold, even, thick marker outlines on plain white paper. Mostly dark navy lines, with a few lines in bright red, orange, green, blue or purple. No filled areas, no shading, no hatching, no text, no border, no background. The whole subject is centred with a wide white margin." --aspect-ratio 1:1 --out "$RAW/$id.png" > "$RAW/../logs/$id.log" 2>&1
  echo "$id exit=$?" >> "$RAW/../logs/_summary.log"
}
export -f one; export RAW
# The project renders 3 images at a time.
bun -e 'import { PROMPTS } from "./lib/game/prompts"; console.log(PROMPTS.map((p) => p.id + "\n" + p.text).join("\n"))' | xargs -d '\n' -n 2 -P 3 bash -c 'one "$0" "$1"'
