# Kuck

Tells you when, and on which side, to look out of the train or bus window: castles, viaducts, rivers, vineyards and
more along any route. The phone plans the trip itself and only talks to public open-data services while planning;
the ride works offline.

An Android app (Capacitor) by Jonathan Hadji-Minaglou, Luxembourg. Free software under the GPL-3.0 with additional
terms (author credit, name and logo): see [Licence](#licence).

## Try it in a browser

    npm install
    npm run serve          # joins src/app/ into www/js/app.js, then serves http://localhost:8123

Turn on **Settings → About → Simulate rides** to run a planned trip at 10× speed without GPS.

## Build the Android app

    npm install
    npm run android        # build, copy www/ into the Android project, open Android Studio

Release builds are signed with the key named in `android/keystore.properties` (not in the repository; copy
`android/keystore.properties.example` and use your own key). Without it they are left unsigned.

## Layout

| Where | What |
|---|---|
| `src/app/` | The main script in parts (screens, planning, ride, alerts, actions, supporter perks). They share one scope and are joined into `www/js/app.js` by `tools/build.mjs`; edit the parts, never `app.js`. |
| `www/js/` | Modules: timetable and map requests (`net.js`), track and route (`router.js`, `plan.js`), sight choice and visibility (`sights.js`, `houses.js`, `cover.js`, `dem.js`), GPS and sensors (`tracker.js`, `motion.js`), music (`music.js`), texts in six languages (`i18n.js`). |
| `www/css/` | One stylesheet; every colour has a light and a dark value at the top. |
| `www/snd/`, `www/fonts/`, `www/data/` | Instrument samples, fonts and country outlines (see `NOTICE.md`). |
| `android/` | The Android project; its own code is in `android/app/src/main/java/com/jhm/kuck/`. |
| `tools/` | Build and licence helpers. |

## How it works

1. **Trip.** Transitous returns the connection with its exact track and stops; Kuck samples the track every 50 m.
2. **Sights.** Wikidata and OpenStreetMap give places, rivers, tunnels and bridges near the track. For each one Kuck
   works out the stretch from which it is visible through a side window: in range, off to the side, not in a tunnel,
   not behind terrain (Terrain Tiles), trees (ESA WorldCover) or houses (OpenStreetMap buildings).
3. **Choice.** Each sight is scored (kind, fame, size, distance); the best are kept with variety and spacing.
4. **Ride.** GPS (battery-light, with a small Kalman filter) and the timetable place the train on the track; an alert,
   a melody and a spoken text come shortly before each sight, on the side to look.

## Limits

The public map servers are shared and sometimes busy; Kuck backs off and tries other mirrors. Sights in towns can still
be announced although houses hide them where building heights are not mapped. "Couldn't see it" during a ride keeps a
sight out on that line from then on.

## Data

Timetables: Transitous (https://transitous.org/sources/). Map data: © OpenStreetMap contributors (ODbL). Places:
Wikidata (CC0). Texts: Wikipedia (CC BY-SA). Photos: Wikimedia Commons (per photo). Weather: Open-Meteo (CC BY 4.0).
Terrain: Terrain Tiles. Land cover: ESA WorldCover (CC BY 4.0). The app lists them all under About → Licences.

## Licence

Kuck is © 2026 Jonathan Hadji-Minaglou, free software under the **GNU General Public License, version 3**
(`LICENSE`), with additional terms under its section 7 (`ADDITIONAL-TERMS.md`):

- copies and changed versions keep the line "Based on Kuck by Jonathan Hadji-Minaglou" on their About screen, with a
  link to this repository;
- changed versions are marked as such and not passed off as the original;
- the name "Kuck" and its logo and icons are not licensed: a changed version needs its own name and icon.

Fonts, sounds, libraries and data by others keep their own licences: see `NOTICE.md` and, in the app,
About → Licences. If you publish a changed version, set `SOURCE_URL` in `www/js/config.js` to your own repository
and `APP`/`CONTACT` to your own app name and contact, so the open-data services can tell the apps apart.
