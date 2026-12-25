# Nidarosian Compline

Compline according to the Breviary of Nidaros (1519), for any evening of the year, with chant. It works like [Benjamin Bloomfield's Compline](https://bbloomf.github.io/compline/), with the Nidarosian texts, kalendar and melodies from the draft book *Nidarosian Compline*.

## What it does

- Picks the season, feast, hymn, antiphons, collect and memorials from the date. Each can be changed by hand.
- Shows Latin and English, Latin only, or English only, for the whole office or for one section.
- Notates the first verse of each psalm and points the rest. Psalms and canticle can also be plain text, pointed, or fully notated, with a choice of tone.
- Plays any chant: tap the notation, set the starting pitch, and press Play.
- Follows a priest, a deacon, or neither.
- Has light and dark themes, prints cleanly, and works offline once it has been opened from an https address.

## Running it

There is no build step.

    npm start     # then open http://localhost:8080
    npm test

To publish it with GitHub Pages: Settings, Pages, Deploy from a branch, `main`, `/ (root)`.

## Where things are

| Path | Contents |
| --- | --- |
| `gabc/` | The chants. Edit or replace a file and the app shows the change. |
| `js/office.js` | Every text of the office, by season and feast |
| `js/calendar.js` | Seasons, feasts and memorials for a date |
| `js/psalter.js`, `js/tones.js` | Psalms, psalm tones and pointing |
| `js/app.js` | Puts the office together and runs the controls |
| `js/chant.js`, `js/play.js` | Draws and plays the chants |

If you add a file, add it to the list in `sw.js` too, so that it is available offline.

See [EDITORIAL-NOTES.md](EDITORIAL-NOTES.md) for what was supplied, what is uncertain and what still lacks a melody.

## Credits

The design follows bbloomf/compline (public domain). Notation is drawn by exsurge (MIT). EB Garamond is under the SIL Open Font License. Licences are in `vendor/` and `fonts/`.
