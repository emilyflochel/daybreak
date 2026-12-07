# Daybreak

**Win your morning before your feed does.**

Our phone is our alarm, so the moment we switch it off we are one swipe from Instagram. Daybreak gives you something better for the first ten minutes: a daily mini crossword, six quick games and a word of the day. Feeds never end, but games do. Built at the Encode Wellness Hackathon (5 Dec 2026), design by Celina.

Live: https://daybreak-eight-rose.vercel.app/

## What players get

- **New puzzles every day**, the same for everyone so times compare. Day #1 was 6 Dec 2026.
  - Mini crossword: 53 hand-clued 5x5 grids, then it cycles.
  - Sunrise Sort: 370 starts, each checked solvable in 12 to 20 moves.
  - Odd One Out: colour and differences picked by the date.
  - Birdsong: song picked by the date.
  - Mini Sudoku: a 6x6 grid made from the date, always with exactly one answer.
  - Anagram: three words a day (5, 6 and 7 letters), 519 days of words, each with only one common answer.
  - Quick Maths: 740 targets (one daily plus a bonus), each reachable and needing at least 4 tiles.
  - Word of the day: 111 words, with a quiz on yesterday’s word.
- **Teams**: make a team, share the link (or the 10-character code), and see who’s up, today’s crossword race, a weekly points table, per-game top 3, and nudges for anyone not up yet. No accounts.
- **Your Dawnling**: an avatar that hatches on your first game and gets smarter as your streak grows (7 levels). Draw its body shape yourself and Daybreak tidies the sketch into a clean character in the house style. Hats, glasses and things to hold are earned by streaks and by how you play (for example 5 Sudokus for smart specs, 5 Birdsongs for headphones), and your most-played game shows as a mark on its belly. Miss a day and it nods off. Teammates see it next to your name.
- **Quiz room**: a live group quiz. Start a room, share the code, and everyone answers 8 quick questions at the same time. Faster right answers score more. Teammates get an invite on Today. Runs on its own ntfy.sh topic per room.
- **Streaks and history** kept on the phone. **Share my results** posts a Wordle-style summary.
- **Installable**: add to home screen, works offline, icon and link preview.
- Optional local weather on Start your day (asks for location only when tapped), light generated morning music (five tracks to pick from), morning habits.

## How it works

Plain static files, no build step. Vercel serves them as they are.

- `index.html` markup and styles, `app.js` all logic, `puzzles.js` generated daily content, `sw.js` offline support, `manifest.webmanifest` and `icons/` for installing.
- Everything a player does is saved in their browser (localStorage).
- Teams post scores to a private topic on the free ntfy.sh service (`daybreak-t-<code>`). ntfy.sh keeps messages for about 12 hours, so a teammate’s score from more than 12 hours ago shows once they open Daybreak again (each post also carries 7 days of history for the weekly table). A small database would remove that limit.
- Weather comes from Open-Meteo (free, no key).
- `tools/` rebuilds `puzzles.js`; see `tools/README.md`.

## Testing

Serve the folder (`python3 -m http.server 8123`) and run `node tests/smoke.js`. Two headless phones set up, make and join a team through the invite link, and play every game through the real UI, with ntfy.sh faked in memory. Needs Playwright.
