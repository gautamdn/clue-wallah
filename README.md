# Clue Wallah

Race the world, one city a day.

Every day there's a new leg in a real 3D city. You start on the street, follow the clue and the arrow to four famous landmarks, read one true fact at each, and race eight computer teams to the check-in. The slowest team goes home. Five legs make a season: Mumbai, Tokyo, Paris, New York and Rio de Janeiro.

- **Move:** the thumb stick on a phone, or WASD and the arrow keys. Shift runs. Drag to look around.
- **Jump and hover:** Space or the Jump button. Jump again to hover over the rooftops.
- **Car:** costs 15 coins and lasts until the next stop. **Shortcut:** 40 coins, flies you straight there.
- **Solo** stops are on foot only. At a **Fork** you choose one of two places; the farther one pays 25 coins.
- **Share** your time as text and a picture with the season's route on a globe.

Every fact has a source, linked in the game, checked on 2026-12-25.

## Run it

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # logic tests and a full leg played headless with a stub viewer
npm run build    # type check and build into dist/
```

The 3D cities need a browser with WebGL 2. `netlify.toml` builds and serves `dist/`.

## Credits

The 3D cities and the viewer are from [OpenCities](https://opencities.dev) (code MIT, city data ODbL, © OpenStreetMap contributors). See `vendor/opencities/VENDORED.md` for what's copied and what changed.
