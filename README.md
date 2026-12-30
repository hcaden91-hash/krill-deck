# Krill Deck

Answers for [Krillion](https://krillion.io) prompts, in a panel beside the game in Chrome, and on a page for your phone.

- `panel/` is the Chrome extension, `host/` its small helper on Windows (updates, and asking Claude Code).
- `index.html` is the phone page. `krill.user.js` puts the answers inside the game in Safari on an iPhone, through the Userscripts add-on. It is made from `phone/overlay.js`: raise `phone/build.txt` when that changes.
- `days.json` holds the last days' answers. A job writes it once a day (`tools/day.js`).
- `version.json` tells installed copies what the newest version is. Run `tools/release.py` after changing `panel/` or `host/`.

Answers come from [minutecryptic.today](https://minutecryptic.today/krillion-answers) and [krillionanswersguide.com](https://krillionanswersguide.com/). Not made by or connected to Krillion.

## Prompts that aren't in the book

`panel/rules.js` works answers out from `panel/facts.json` and checks each one against every part of the prompt. When there's a part it can't check, it gives nothing.

Where the facts come from: countries from [mledoze/countries](https://github.com/mledoze/countries) (ODbL 1.0, so the country part of `facts.json` is under the same licence) and [country-json](https://github.com/samayo/country-json) (MIT), cities from [GeoNames](https://www.geonames.org/) (CC BY 4.0) through all-the-cities, words from [SCOWL](http://wordlist.aspell.net/) (© Kevin Atkinson) through wordlist-english, and answers the game has accepted in past dives.
