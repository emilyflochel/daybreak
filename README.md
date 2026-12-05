# Daybreak

**Win your morning before your feed does.**

Built for the Encode Wellness Hackathon (Mind track), 5 December 2026. Design by Celina (Figma page "v3").

Our phone is our alarm, so the moment we switch it off we are one swipe from Instagram. Daybreak is the alarm: you turn it off inside the app, and instead of a feed you get today's five short games. Feeds never end, but games do. We don't block anything, we just give you something better to do first.

## Try it

Open `index.html` in any browser. One self-contained file, no build step, no login, fake data. On a laptop it shows in a phone frame; on a phone it fills the screen.

## Demo path (about 2 minutes)

1. **Wake up**: the page opens on an iPhone-style lock screen. The alarm is set in Daybreak (setup or Settings). At bedtime a Daybreak notification says "Phone down in 30 to get 8 hours". Tap the lock-screen clock to jump to the morning: 3 seconds later the alarm rings (sound and vibration where supported) and a Daybreak notification appears. There's no snooze: the alarm only stops once you open Daybreak from the notification. The sun rises and you see which teammates are already up (they've opened Daybreak to turn their own alarm off), or "You're the first one awake" if nobody is. Try a 6:30 alarm in Settings to see that.
2. **Today's five**: word of the day, the mini crossword, and four quick games.
3. **Mini crossword**: 5x5 with its own keyboard. Correct letters pop mint, wrong ones shake.
4. **Check-in**: your time, confetti, today's weather and how you feel.
5. **Start your day**: today's morning stats and three habits to tick off. *Start my day* loops back to the alarm for the next demo.

## Everything else in v3

- **First-time setup** (shown the first time the page opens, or add `#setup` to the URL): name and wake-up time, pick your games and habits, Team Dawn with invite code DAWN-42.
- **Games**: Sunrise Sort (sort the colours into jars), Odd One Out (5 rounds, harder each time), Birdsong (repeat the song, up to 5 notes), Quick Maths (reach 211 from the tiles). Finishing all of them opens **All done** with a bonus puzzle.
- **Word of the day** with pronunciation and yesterday's word quiz.
- **Friends tab**: team leaderboard with moods and a nudge, plus best scores by game.
- **Me tab**: alarm time and days (feeds the alarm screen), morning music toggle, links back to games, habits and team.

## Stage shortcuts

- Any game, including the crossword: long-press its title, or press the backtick key, to finish it instantly.
- Lock screen: tap the clock, or press backtick, to fast-forward to the alarm.
- Laptop typing in the crossword: letters, Backspace, Tab or Enter for the next clue, Space to switch direction, arrow keys.

All names, times and team data are made up for the demo.

## Evenings

- **Bedtime nudge**: worked back from your alarm so you get 8 hours (7:00 alarm, nudge at 22:30: "Phone down in 30 to get 8 hours"). It shows on the night screen; switch it off in Settings.
- **What do you want to achieve tomorrow?** Tap the nudge, tap the mic and just say it. It's split into a short list you can trim, then *Save and go to sleep*. The next morning it appears as a list under the weather on the check-in after the crossword ("Here's your day"), one point per thing, to tick off. If you skip the crossword it shows on *Start your day* instead. Voice uses the browser's speech recognition (Chrome, Edge, Safari); anywhere it isn't available or the mic is blocked, you type instead. The claude.ai artifact viewer blocks the microphone, so open `index.html` directly in Chrome or Safari to demo voice.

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
- **Alarm**: tapping the lock-screen clock rings it 3 seconds later for the stage. Left open on the lock screen, the page also rings at the real alarm time and keeps the screen awake where the browser allows. A web page can't wake a locked phone, iPhones don't vibrate for web pages, and silent mode may mute it. If sound is blocked, a button asks you to tap to turn it on.
- **Made up**: the teammates and their scores, weather, word of the day and streak.
- **Morning music**: a soft pad generated in the browser while you play (not during Birdsong).

## Testing

`node tests/smoke.js` clicks through setup, the alarm, all three crosswords, every game, the leaderboard, settings and a refresh in a headless browser. It needs Playwright (`npm i -D playwright && npx playwright install chromium`).
