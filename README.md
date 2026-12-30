# Krill Deck

Answers for [Krillion](https://krillion.io) prompts, in a panel beside the game in Chrome, and on a page for your phone.

- `panel/` is the Chrome extension, `host/` its small helper on Windows (updates, and asking Claude Code).
- `index.html` is the phone page.
- `days.json` holds the last days' answers. A job writes it once a day (`tools/day.js`).
- `version.json` tells installed copies what the newest version is. Run `tools/release.py` after changing `panel/` or `host/`.

Answers come from [minutecryptic.today](https://minutecryptic.today/krillion-answers) and [krillionanswersguide.com](https://krillionanswersguide.com/). Not made by or connected to Krillion.
