# Clue Wallah

One ride a day through a real city. Every stop is an India-style quiz clue whose answer is a real
place: crack it, ride your auto there on the map, learn one true thing about the place, and at the
end name the connect that ties the stops together. Then share a spoiler-free grid.

## Play it locally

```
npm install
npm run dev        # open the printed URL on your phone (same Wi-Fi) or desktop
npm test           # engine, every route, and a full ride through the UI
npm run build      # static site in dist/
```

Controls: put a thumb down anywhere to drive, slide it left or right to steer, lift it to coast,
and hold BRAKE to stop. Arrow keys or WASD on a laptop. Every ride starts at Majestic bus stand.
`#bombay` at the end of the URL opens the Bombay preview.

## How a ride scores

| Tile | Meaning |
| --- | --- |
| 🟩 | Rode straight to the answer |
| 🟨 | Checked in at a wrong place first (+15 s each) |
| 🟧 | Used the hint (+20 s) |
| 🟥 | Needed the red arrow (+45 s) |
| 🔗✅ / 🔗❌ | Named the connect within three tries |

The streak counts consecutive days. Missing a day resets it.

## Cities, in ship order

1. **Bengaluru** (live): three rides from Majestic. *Behind bars*, *Hidden royals*, *The tiger's den*.
2. **Bombay** (preview at `#bombay`): two rides in Fort. Some coordinates are still estimates.
3. **Atlanta** (planned): Buckhead, Midtown and Duluth first.

The engine is city-agnostic. A city is one file in `src/cities/` with places, routes, ranks and
voice lines. See `src/cities/types.ts`.

## Content rules

- Every place has a coordinate with a named source. `estimate` means it still needs a map check.
- Every stop has a clue, a hint, one true `learn` line and at least one source.
- Clues never name their own answer (the route tests enforce this).
- Clues are original. Don't reuse league questions: they belong to their setters.

## The 3D city

The ride is a three.js scene built from real OpenStreetMap data: every road, park, lake and
building footprint in central Bengaluru, with heights from OSM where they're mapped. The data is
baked ahead of time into `public/data/<city>.json` (whole metres east and north of an origin), so
the game never calls a map server.

To re-bake, run the **Bake map data** workflow in GitHub Actions, or `node scripts/bake-osm.mjs
bengaluru` on a machine that can reach Overpass. Map data © OpenStreetMap contributors (ODbL);
the credit shows on the start screen.

Buildings stream in around the auto in 320 m chunks. The route tests drive every ride on the
real road network with a simple autopilot, so a broken stop or an unreachable beacon fails CI.

## Deploy on Netlify

`netlify.toml` is ready: build `npm run build`, publish `dist`, Node 22.

1. In Netlify, choose **Add new site → Import an existing project → GitHub** and pick
   `gautamdn/clue-wallah`.
2. Keep the detected settings and deploy. Pull requests get deploy previews automatically.

Nothing in this repo deploys by itself.
