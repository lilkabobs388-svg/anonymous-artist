# Anonymous Artist

- The app is the Expo mobile app in `expo/`; there is no web app or backend. Why: the owner asked for an iPhone and Android prototype, with production architecture decided later.
- Multiplayer is simulated on the device in `expo/lib/game/store.tsx`; add no networking, accounts or database until the owner asks. Why: the brief rules out backend work for the prototype.
- Approved gameplay rules live as pure functions in `expo/lib/game/rules.ts` with `bun test` tests beside them; screens never re-implement scoring, judge selection or hint rules. Why: one place to check against the specification.
- Every drawing, real or simulated, is a list of strokes in a 0–1000 square rendered by `expo/components/game/Canvas.tsx`. Why: thumbnails, the gallery and results stay identical to what was drawn.
- Undecided product rules are shown as labelled stand-ins and listed in `expo/app/questions.tsx`, never settled silently in code. Why: the owner has not decided them.
- Prompts are listed by hand in `expo/lib/game/prompts.ts`; each one's hint picture and sample strokes (`hints.gen.ts`, `sketches.gen.json`) are built by `expo/scripts/prompt-library/`, never edited by hand. Why: the library must stay expandable and every prompt needs both.
