# MVT provider upgrade: Playwright test plan

Purpose: after `@reearth/cesium-mvt-imagery-provider` is bumped (1.6.2 → 1.6.3, dependency-only security fix), prove in `core` that every MVT feature still works. Pass criterion: every scenario below gives the same result on the baseline (1.6.2) and on the candidate (1.6.3).

## Scope

- Code under test: `src/engines/Cesium/Feature/Raster/mvt.ts` and `hooks.ts` (`useImageryProvider`), through the `example/` app (`pnpm dev`).
- Changed in the provider: `lodash-es` 4.17.21 → 4.18.1, `protocol-buffers-schema` 3.6.0 → 3.6.1 (via `pbf`), dev tooling (`vite` 4.5.14). No source change. Risk is in decoding, style evaluation (lodash helpers) and the build output (`dist`).
- Out of scope: other Raster types (tiles, TMS, WMS), 3D Tiles, GeoJSON.

## Approach

1. **Deterministic tiles.** Mock the tile URL with `page.route()` and serve fixture `.mvt` files saved under `e2e/fixtures/mvt/` (polygon, line, point, multi-layer, `jsonProperties` attribute). The PLATEAU CDN is used only in the smoke test, so a network failure does not mask a regression.
2. **Observe the result two ways.**
   - Pixels: `page.screenshot` at a fixed camera, sampling 5x5 pixels at projected feature positions.
   - State: Core already exposes the Cesium viewer as `window.REEARTH_E2E_CESIUM_VIEWER` when `window.REEARTH_E2E_ACCESS_TOKEN` is set (`src/e2eConfig.ts`), so no new production hook is needed. The harness (`e2e/harness/`) adds `window.__harness` for layers, camera, projection, selection and credits.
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

## How to run

```
pnpm exec playwright install chrome   # once, or use the system Chrome
E2E_LABEL=baseline  pnpm test:mvt-e2e   # with the current provider (1.6.2)
# bump @reearth/cesium-mvt-imagery-provider (or install the packed tarball), clear node_modules/.vite
E2E_LABEL=candidate pnpm test:mvt-e2e
node e2e/mvt/compare.mjs baseline candidate
# production build of the harness (bundled worker):
E2E_PROD=1 E2E_LABEL=prod-candidate pnpm test:mvt-e2e   # after `pnpm exec vite build -c vite.config.e2e-prod.ts`
```

Results (JSON observations and screenshots) go to `e2e/results/<label>/` and are not committed.

## Local results (2026-12-21)

Provider 1.6.2 (baseline) vs 1.6.3 built from `reearth-cesium-mvt-imagery-provider` with the security fixes and the full dev-tooling update (`vite` 6.4.6, `vite-plugin-dts` 4.5.4, dev `cesium` 1.148.1, `lodash-es` 4.18.1, `protocol-buffers-schema` 3.6.1):

| Run | Result | Comparison with baseline |
|---|---|---|
| Dev server, baseline 1.6.2 | 18 of 18 passed | - |
| Dev server, 1.6.3 | 18 of 18 passed | 42 files, 0 differences |
| Production build, 1.6.2 (`E2E_PROD=1`) | 18 of 18 passed | - |
| Production build, 1.6.3 (`E2E_PROD=1`) | 18 of 18 passed | 42 files, 0 differences |

- The production run matters because the 1.6.3 bundle no longer inlines the worker as a base64 `data:` URL, so the worker is loaded differently. Scenario 16 passes in both runs and sees a worker.
- Also with 1.6.3: `tsc --noEmit` clean, `pnpm build` ok, `vitest` 34 files / 220 tests passed.
- The comparer was checked to flag a deliberately swapped screenshot.
- Not covered: scenario 1 (real PLATEAU data) and scenario 20 (Visualizer integration). Scenario 19 is covered by `pnpm build` and by the production-build run, not by loading the published npm package.
- The production build needs a stub for Node's `stream` (`e2e/harness/stream-stub.ts`) because `csv-parse` in Core imports it. This also happens with 1.6.2, so it is not caused by the upgrade.
- Observed on both versions (not caused by the upgrade): `minimumLevel` is slow (about 24 s to settle with `minimumLevel` 10), and `minimumLevel` 12 with `maximumLevel` 14 crashed the Chrome tab once during development. Scenario 9b records the slow case only.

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
