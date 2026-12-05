# Daybreak

**Win your morning before your feed does.**

Built for the Encode Wellness Hackathon (Mind track), 5 December 2026. Design by Celina (Figma page "v3").

Our phone is our alarm, so the moment we switch it off we are one swipe from Instagram. Daybreak is the alarm: you turn it off inside the app, and instead of a feed you get today's five short games. Feeds never end, but games do. We don't block anything, we just give you something better to do first.

## Try it

Open `index.html` in any browser. One self-contained file, no build step, no login, fake data. On a laptop it shows in a phone frame; on a phone it fills the screen.

## Demo path (about 2 minutes)

1. **Open the app**: the prototype is the app only (no phone lock screen or alarm simulation). In the real product the alarm is set in Daybreak, has no snooze, and stops once you open the app. You land on Today: who in the team is up, then the games.
2. **Today's five**: word of the day, the mini crossword, and four quick games.
3. **Mini crossword**: 5x5 with its own keyboard. Correct letters pop mint, wrong ones shake.
4. **Check-in**: your time, confetti, today's weather and how you feel.
5. **Start your day** (from "OK, I'm up"): weather, how you're feeling, today's stats and three habits. *Start my day* loops back to a fresh Today for the next demo.

## Everything else in v3

- **First-time setup** (shown the first time the page opens, or add `#setup` to the URL): name and wake-up time, pick your games and habits, Team Dawn with invite code DAWN-42.
- **Games**: Sunrise Sort (sort the colours into jars; a run of the same colour on top moves together), Odd One Out (5 rounds from a 4x4 to a 6x6 grid with smaller differences; a wrong tap costs 3 seconds), Birdsong (repeat the song: starts at 3 notes, adds one each round up to 8, all four birds, a bit faster each round), Quick Maths (get as close to 211 as you can from the tiles, then Submit; ranked by how close, then by time).
- **Word of the day** with pronunciation and yesterday's word quiz.
- **Friends tab**: Today or This week. Podium for the crossword, a team table (still asleep / awake / completed, with a Nudge button for anyone asleep and moods once picked), and the top 3 for each game.
- **Leaderboard (Friends tab)**: Today or This week. The week view ranks crossword points (5 for 1st each day down to 1 for playing) with a day-by-day strip; By game shows the week's bests.
- **Me tab**: alarm time and days, bedtime nudge, morning music, hints, games, habits and team.

## Stage shortcuts

- Any game, including the crossword: long-press its title, or press the backtick key, to finish it instantly.
- Laptop typing in the crossword: letters, Backspace, Tab or Enter for the next clue, Space to switch direction, arrow keys.

All names, times and team data are made up for the demo.

## Evenings

- **Bedtime nudge**: worked back from your alarm so you get 8 hours (7:00 alarm, nudge at 22:30: "Phone down in 30 to get 8 hours. Alarm set for 7:00."). In the real app this is a phone notification; the prototype no longer simulates the lock screen. Switch it off in Settings.

## The puzzles

Three hand-made 5x5 puzzles rotate by day. Everyone on the team gets the same puzzle, so times can be compared on the leaderboard. Edit `PUZZLES` in the script to change them; `#` is a black square.

| # | Across | Down |
|---|---|---|
| 1 | CAB, SALAD, ARISE, TOKEN, LED | CAROL, ALIKE, BASED, SAT, DEN |
| 2 | GET, HEART, ANGER, DELAY, SET | GENES, EAGLE, TREAT, HAD, TRY |
| 3 | MAN, CORAL, ANIME, RESET, YES | MONEY, ARISE, NAMES, CAR, LET |

Settings has a *Crossword hints* switch. On, letters turn mint or shake as you type. Off, the grid is only checked once it's full.

## What's real and what's simulated

- **Real**: every game's rules and win check, your times, your rank against the teammates, settings, and saving in this browser (today's progress resets at midnight).
- **Alarm**: not simulated. Opening the page counts as turning the alarm off at your alarm time. Phone lock-screen mock-ups of the alarm and bedtime notifications are only in the Drive folder "Daybreak screens".
- **Made up**: the teammates and their scores, weather, word of the day and streak.
- **Morning ambient**: a light plucked loop generated in the browser. Off until you tap the music button at the top of Today; it keeps playing while you play (not during Birdsong).

## Testing

`node tests/smoke.js` clicks through setup, all three crosswords, every game, the leaderboard, settings and a refresh in a headless browser. It needs Playwright (`npm i -D playwright && npx playwright install chromium`).
