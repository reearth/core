# MVT provider upgrade: Playwright test plan

Purpose: after `@reearth/cesium-mvt-imagery-provider` is bumped (1.6.2 → 1.6.3, dependency-only security fix), prove in `core` that every MVT feature still works. Pass criterion: every scenario below gives the same result on the baseline (1.6.2) and on the candidate (1.6.3).

## Scope

- Code under test: `src/engines/Cesium/Feature/Raster/mvt.ts` and `hooks.ts` (`useImageryProvider`), through the `example/` app (`pnpm dev`).
- Changed in the provider: `lodash-es` 4.17.21 → 4.18.1, `protocol-buffers-schema` 3.6.0 → 3.6.1 (via `pbf`), dev tooling (`vite` 4.5.14). No source change. Risk is in decoding, style evaluation (lodash helpers) and the build output (`dist`).
- Out of scope: other Raster types (tiles, TMS, WMS), 3D Tiles, GeoJSON.

## Approach

1. **Deterministic tiles.** Mock the tile URL with `page.route()` and serve fixture `.mvt` files saved under `e2e/fixtures/mvt/` (polygon, line, point, multi-layer, `jsonProperties` attribute). The PLATEAU CDN is used only in the smoke test, so a network failure does not mask a regression.
2. **Observe the result two ways.**
   - Pixels: read the Cesium canvas (`page.screenshot` / `canvas.toDataURL`) at fixed camera positions and compare with a tolerance, or sample specific pixels for fill colors.
   - State: expose `viewer.imageryLayers` through a test hook in `example/` (e.g. `window.__viewer`, test builds only) to assert layer count, order, `alpha`, `show`, tag, and request URLs.
3. **Fixed camera and window size** (e.g. 1280×720, `flyTo` disabled, `requestRenderMode` settled before capture). Wait for `viewer.scene.globe.tilesLoaded` and the imagery request queue to be idle.
4. **Run twice.** Baseline: `core` with provider 1.6.2 (current `main`). Candidate: `core` with 1.6.3 (published, or `pnpm link` / tarball from the provider PR). Keep both screenshot sets and diff them. Real GPU, headed Chrome, same as the U002 suite in the Next PoC; not in CI.

## Scenarios

| # | Feature | Setup | Assert |
|---|---------|-------|--------|
| 1 | Smoke, real data | `LAND_USE` from `example/testLayers/mvt.ts` against PLATEAU | Tiles requested (200), canvas not empty, no console error |
| 2 | Polygon fill | Fixture polygon, `fillColor` constant | Sampled pixel equals the fill color |
| 3 | Expression style | `fillColor` with `conditions` on `attributes[...]` (`startsWith`, `===`, `Number`/`isNaN`) | Each class renders its own color; fallthrough `true` color works |
| 4 | Stroke | `stroke`, `strokeColor` alpha 0 vs 1, `strokeWidth` 0 vs >0 | Outline pixels present or absent |
| 5 | `show` expression | `LSLD_NIJIMA`-style `show` condition | Only matching features drawn |
| 6 | Line and point | Fixture line and point layers, `polyline` / `marker` style, `pickLineWidth` / `pickPointRadius` | Pixels at feature positions |
| 7 | `layers` as string and array | `"lsld"` vs `["lsld"]`; multiple layers `"a,b"` | Same output, multiple source layers both drawn |
| 8 | `jsonProperties` | `LSLD_NIJIMA` with `jsonProperties: ["attributes"]` | Nested attributes usable in expressions |
| 9 | Zoom limits | `raster.minimumLevel` / `maximumLevel` (`LSLD_SAPPORO`) | No tile request below min, overzoom above max, tile URLs match `{z}` range |
| 10 | `credit` | Layer with `credit` | Credit appears in the Cesium credit container |
| 11 | `alpha` | `raster.alpha` 0.3 → 1 | `imageryLayer.alpha` updated; pixel blends; no provider rebuild |
| 12 | Visibility | Toggle `isVisible` and `property.show` | Imagery layer removed/added; request count unchanged on re-show (or re-requested, record which) |
| 13 | Layer order | Two MVT layers, `bringToFront` / `sendToBack` | `imageryLayers` order and pixel overlap change |
| 14 | Style update | Change `fillColor` at runtime | New style rendered; old layer removed (no leak: layer count stays 1) |
| 15 | Picking | Click on a polygon (`pickFeatures`) and `onSelectFeature` | Selected feature id and attributes returned; click on empty area selects nothing |
| 16 | Worker path | `worker: true` (core default) | Rendering works; worker created (no main-thread fallback error); tiles still render after fast pan/zoom |
| 17 | Error handling | Tile route returns 404 / invalid bytes | No crash, other tiles render, a console warning at most |
| 18 | Unmount | Remove the layer from the scene | `imageryLayers.length` back to baseline; no worker left running |
| 19 | Package consumption | `pnpm build` in `core` and load the built bundle | Bundle imports `@reearth/cesium-mvt-imagery-provider` without error (guards the new `dist` output) |
| 20 | Visualizer integration | `reearth-visualizer/web` with the new `@reearth/core`, one project with an MVT layer in the Editor and the Published page | Same as scenario 1; run once before releasing |

## Execution plan

1. Add `@playwright/test` (or `playwright-core` + system Chrome, as in the U002 suite) as a dev dependency of `core`, `e2e/` with `playwright.config.ts` (headed, fixed viewport, one worker).
2. Record fixtures once from the PLATEAU tiles used in `testLayers/mvt.ts` (small tiles at a fixed z/x/y), plus synthetic line/point tiles.
3. Implement scenarios 1–19; scenario 20 is a manual/Visualizer-side check.
4. Run on baseline, save screenshots under `e2e/__baseline__/` (not committed, kept as evidence), then bump to 1.6.3 and re-run. Differences go through a tolerance check; anything outside it blocks the release.
5. Record results (commands, pass counts, diffs) in the core PR description.

## Release order

1. `reearth-cesium-mvt-imagery-provider`: security-deps PR → publish 1.6.3.
2. `core`: bump to 1.6.3, run this plan on baseline vs candidate, then publish the new `@reearth/core` version.
3. `reearth-visualizer/web`: bump `@reearth/core`, run scenario 20.

## Risks and open points

- `lodash-es` 4.18.x behaviour change: not reviewed in detail; scenarios 3, 5 and 8 exercise the code paths that use it.
- Pixel comparisons depend on GPU and driver; compare baseline and candidate on the same machine.
- A test hook exposing the viewer must not ship in production builds.
- GitHub Dependabot alert list was not accessible; the vulnerable set was derived with `npm audit`.
