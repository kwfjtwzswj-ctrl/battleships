# Battleships

Battleships for two to six players: pass one device around, or play online with a four-letter game code.
It works in any browser and can be added to the Home Screen.

- `index.html`, `sw.js`, `manifest.webmanifest`, `fonts/`, `icons/`, `img/`: the site, served as is by GitHub Pages.
- `tools/schema.sql`: the Supabase tables and functions behind online play. The key in `index.html` is a publishable key; players' fleets are only returned to the device that owns them.
- `tools/test/`: a local server and a script that plays full games (`node play.js local`, `online 3`, `views`).
- `version.txt`: change it together with `VERSION` in `index.html` so pages left open pick up the new version.
