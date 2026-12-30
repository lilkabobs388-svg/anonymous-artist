# Anonymous Artist

- The app is the Expo mobile app in `expo/`; it ships as a web build on Vercel, with Supabase as the backend (SQL in `supabase/migrations/`). Why: the owner approved this.
- Multiplayer is simulated on the device in `expo/lib/game/store.tsx`; online rooms live in `expo/app/online.tsx` until gameplay is online too. Why: the simulated game keeps working while the real one is built.
- Approved gameplay rules live as pure functions in `expo/lib/game/rules.ts` with `bun test` tests beside them; screens never re-implement scoring, judge selection or hint rules. Why: one place to check against the specification.
- Every drawing, real or simulated, is a list of strokes in a 0–1000 square rendered by `expo/components/game/Canvas.tsx`. Why: thumbnails, the gallery and results stay identical to what was drawn.
- Undecided product rules are shown as labelled stand-ins and listed in `expo/app/questions.tsx`, never settled silently in code. Why: the owner has not decided them.
- Prompts are listed by hand in `expo/lib/game/prompts.ts`; each one's hint picture and sample strokes (`hints.gen.ts`, `sketches.gen.json`) are built by `expo/scripts/prompt-library/`, never edited by hand. Why: the library must stay expandable and every prompt needs both.
