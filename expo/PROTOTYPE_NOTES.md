# Anonymous Artist — prototype notes

Interactive prototype of the Master Software Requirements & Development Specification v1.0. Everything multiplayer is simulated on one phone; no approved gameplay rule was changed.

## How to try it

Open the project's preview in Lovable. The prototype runs there at phone size and needs no setup.

- **As the host:** Create a room, enter a name, start the game once friends have arrived. You draw in rounds 1, 3 and 4 and judge in rounds 2 and 5.
- **As a guest:** Join with the example code `DRAW`. The simulated host starts the game after a few seconds, and you judge round 1.
- Pick **30 sec** as the drawing time for a quick run. An artist can submit before the timer ends.

## Visual design decisions

- **World:** a juried art show's entry tags in poster paint. An ultramarine ground in both light and dark appearance (deeper at night), paper-white sheets for every drawing, cadmium yellow for the main action and the judge role, dark ink for lettering on paper.
- **Type:** Bricolage Grotesque ExtraBold for titles, numbers and buttons; the system face for reading text.
- **Signature:** paper letter tiles. They spell the room code and tag each anonymous entry (Entry A, B, C…), so anonymity has one consistent look.
- **Roles:** judges are always yellow, artists always paper white.
- **Motion:** restrained. Names are stamped onto entries from last place up to the winner; the podium rises third, second, first.
- Lists sit directly on the ground with hairlines rather than in dashboard cards.

## Completed screens and interactions

Home · Create room (name, rounds, judges, drawing time) · Join room (code, name, invalid-code message, finding state) · Lobby (code, players, host tag, player count, settings, host start, guest waiting) · Role assignment · Drawing challenge (round, prompt, timer) · Canvas (seven colours, four brush sizes, eraser, undo, redo, clear, submit, mouse and touch) · Judge waiting state · Submission confirmation with locked drawing · Anonymous gallery · Rating 1–10 with confirm, next entry and progress · Round results with reveal · Leaderboard (totals, points this round, position changes) · Final winners · Rematch (same players, scores reset, host can change settings) · Open questions list.

Rules implemented and covered by tests in `lib/game/rules.test.ts`: the placement points table, shared points for ties (a tie for 1st and 2nd gives 18.5 each), fair judge rotation for 4–12 players, shared ranks on equal totals.

## Simulated or incomplete

- Other players, their arrival in the lobby, their drawings and their ratings are simulated on the device. Sample drawings are generated strokes, drawn by the same renderer as the real canvas.
- The room code is not shared anywhere; `DRAW` is the only code that can be joined.
- The demo room has six players. The rules code handles 4–12, but the lobby has no control to change how many simulated friends arrive.
- Rounds can be 3, 4 or 5 because there are five sample prompts.
- Next round and rematch can be started by a guest too; a live game would leave that to the host.
- Nothing is saved when the app is closed. Stepping out to the home screen keeps the game and the canvas in progress.
- Checked in the Lovable preview only, not yet on an iPhone or Android phone.

## Unresolved product questions

The prototype labels these in place and lists them under "Rules still being decided" on the home screen. None of its stand-in behaviour is a decision.

1. An artist has no drawing when the timer ends — the empty canvas is entered and says so.
2. A judge disconnects or does not finish judging — not shown.
3. The host leaves for good — not shown.
4. Whether judges earn points — judges score nothing in the round they judge, and the screens say so.
5. Whether spectators can join an active game — not shown.
6. Only one eligible drawing is submitted — the lobby will not start a game that leaves a single artist.
7. A player leaves during a round — not shown.

## Recommendations (no gameplay changes)

- Show each player's upcoming judge turns in the lobby so rotation feels fair before it starts.
- Add a short "pencils down" warning in the last ten seconds, with a haptic.
- Let judges swipe between entries while rating.
- Offer a shareable results card of the winning drawing after each round.
- Keep the room alive across app restarts so a dropped player can rejoin with the same name.

## Project structure

- `app/` — screens: home, create, join, lobby, play (one screen per game phase), open questions.
- `components/game/` — canvas, phase screens (roles, draw, judging, results, standings) and shared parts.
- `lib/game/rules.ts` — approved rules as pure functions, with tests beside them.
- `lib/game/store.tsx` — game state and the simulation of the other players.
- `lib/game/doodles.ts` — prompts and simulated players' drawings.
