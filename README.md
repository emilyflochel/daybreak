# Daybreak

**Win your morning before your feed does.**

Built for the Encode Wellness Hackathon (Mind track), 5 December 2026.

Our phone is our alarm, so the moment we switch it off we are one swipe from Instagram. Daybreak owns the first 10 minutes after the alarm: instead of a feed you get a daily mini crossword. Feeds never end, but games do. When you finish, you are nudged to get up, and your feeds unlock.

## Try it

Open `index.html` in any browser. It is one self-contained file with no build step, no login and no database. On a laptop it shows inside a phone frame; on a phone it fills the screen.

## The four screens

1. **Good morning**: a simulated alarm. Tap *Stop alarm* and the sun comes up. (A web app cannot replace the real alarm, so this is simulated.)
2. **Daily mini crossword**: a 5x5 grid with its own on-screen keyboard. One clue per puzzle is a *personal clue* about your day (fake for the demo), marked with a coral dot.
3. **Done**: time taken, streak, a share button and a "now get up" nudge.
4. **Feed unlock countdown**: "Instagram unlocks in m:ss", counting down to 10 minutes after you stopped the alarm, plus a short get-up checklist. Simulated, no real app blocking.

## Demo controls (for the stage)

- **Skip the countdown**: triple tap the big countdown number.
- **Demo panel**: triple tap the Daybreak logo on the crossword screen (or press the backtick key on a laptop). It can solve the puzzle, skip the countdown, switch puzzle or restart.
- Playing on a laptop: type letters, Backspace to delete, Tab or Enter for the next clue, Space to switch direction, arrow keys to move.

## Puzzles

Three hand-made puzzles rotate by day. Each one passes the checklist from the team brief: every answer fits its slot, every crossing letter matches both ways, and each has one personal clue.

| Puzzle | Across | Down | Personal clue |
|---|---|---|---|
| 1 | CRISP, ARENA, SALSA | CLASS, IDEAL, PLAZA | 5 Across, SALSA |
| 2 | VAPOR, SUSHI, THEME | VISIT, PASTE, RAISE | 4 Across, SUSHI |
| 3 | PIZZA, TABLE, HEART | PATCH, ZEBRA, AGENT | 1 Across, PIZZA |

To change a puzzle, edit the `PUZZLES` list near the top of the script in `index.html`. Each `grid` is five rows of five letters with `#` for a black square.

## V2 ideas (not built today)

Automatic crossword generation, real app blocking, a friends league, a money forfeit or group pot, 2am mode for parking night thoughts, and calendar integration for real personal clues.
