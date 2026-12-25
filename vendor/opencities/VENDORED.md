# OpenCities, vendored

Clue Wallah's 3D cities come from [OpenCities](https://github.com/william-wei-zhu/opencities), an open-source 3D map of real cities by William Zhu and contributors.

- **Code** (`engine/`): MIT, see `LICENSE`. Copied unchanged from `packages/opencities/src/engine` on the `main` branch as of 2026-12-25.
- **City data** (`public/places/`): mostly ODbL, see `DATA-LICENSE.md`. Credit "© OpenStreetMap contributors" and "OpenCities", plus the sources each place lists in its `place.json` (the viewer shows them in the corner of the map). Improvements to the data must be shared under the same license.
- **Not included:** OpenCities' avatars and music, which its license doesn't let others reuse.

## What we changed

- `engine/explore/avatar.ts` is replaced by `overrides/explore/avatar.ts`, Clue Wallah's own runner made in code, with the same API.
- Places are prepared by `scripts/vendor-opencities.mjs` the way opencities.dev prepares them (map cut into squares, contributors' buildings applied, landmark positions filled in), for five places: Mumbai, Tokyo, Paris, New York and Rio de Janeiro. The whole-map `scene.json` is left out because the squares hold the same map.
- `public/opencities/drive/car.bin` is OpenCities' car, an original design by zhou-boxuan.

## Updating

```sh
curl -L -o /tmp/oc.tar.gz https://codeload.github.com/william-wei-zhu/opencities/tar.gz/refs/heads/main
tar -xzf /tmp/oc.tar.gz -C /tmp
npm run vendor -- /tmp/opencities-main
npm test
```
