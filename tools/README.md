# Puzzle tools

`puzzles.js` is generated. To rebuild it: `python3 build_data.py` from this folder (needs `wordfreq` and `english-words` only if you regenerate crossword grids).

- `vocab.py` builds the word list, `fill.py` fills 5x5 grids (`ban.txt` and `ok3.txt` steer it), `sel.json` holds the chosen grids.
- `clues.txt`: one line per grid in `sel.json`, `index|A1 clue|D1 clue|...`. Edit clues here.
- `anagram.py` picks the anagram words into `ana.json` (needs `wordfreq` and `english-words`).
- `sort.py` makes solvable Sunrise Sort starts (12 to 20 moves), `games.py` makes Quick Maths targets that need at least 4 tiles.
- `wotd.txt`: word of the day, `word|part of speech|say it|meaning|example`.

Day 1 is 6 Dec 2026 (`EPOCH` in `app.js`); each list cycles when it runs out.
