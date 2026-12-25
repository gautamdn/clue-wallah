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

Controls: hold anywhere on the map and the auto steers there. Arrow keys or WASD on a laptop.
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

1. **Bengaluru** (live): three rides. *Behind bars*, *Hidden royals*, *Far from home*.
2. **Bombay** (preview at `#bombay`): two rides in Fort. Some coordinates are still estimates.
3. **Atlanta** (planned): Buckhead, Midtown and Duluth first.

The engine is city-agnostic. A city is one file in `src/cities/` with places, routes, ranks and
voice lines. See `src/cities/types.ts`.

## Content rules

- Every place has a coordinate with a named source. `estimate` means it still needs a map check.
- Every stop has a clue, a hint, one true `learn` line and at least one source.
- Clues never name their own answer (the route tests enforce this).
- Clues are original. Don't reuse league questions: they belong to their setters.

## Maps

The live site draws real streets from OpenStreetMap tiles, credited on screen. Before a public
launch with real traffic, switch `TILE_URL` in `src/engine/map.ts` to a tile provider with a
plan that allows it (OSM's own tile servers are for light use). Sandboxed previews can't load
outside images, so they fall back to hand-traced main roads labelled as approximate.

## Deploy on Netlify

`netlify.toml` is ready: build `npm run build`, publish `dist`, Node 22.

1. In Netlify, choose **Add new site → Import an existing project → GitHub** and pick
   `gautamdn/clue-wallah`.
2. Keep the detected settings and deploy. Pull requests get deploy previews automatically.

Nothing in this repo deploys by itself.
