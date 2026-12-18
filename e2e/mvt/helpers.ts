import fs from "node:fs";
import path from "node:path";

import { expect, type Page, type TestInfo } from "@playwright/test";
import { PNG } from "pngjs";

import { buildTile } from "./tiles";

export const LABEL = process.env.E2E_LABEL ?? "adhoc";
const OUT = path.resolve(process.cwd(), "e2e", "results", LABEL);

export type Observed = {
  requests: Array<{ layer: string; z: number }>;
  pageErrors: string[];
  workers: number;
};

/** Route https://mvt.test/<name>/{z}/{x}/{y}.mvt to synthetic tiles. `fail` makes a dataset answer 404. */
export const setup = async (page: Page, opts: { fail?: string[] } = {}) => {
  const obs: Observed = { requests: [], pageErrors: [], workers: 0 };
  page.on("pageerror", e => obs.pageErrors.push(String(e)));
  page.on("worker", () => obs.workers++);
  await page.route("https://mvt.test/**", route => {
    const m = new URL(route.request().url()).pathname.match(
      /^\/([^/]+)\/(\d+)\/(\d+)\/(\d+)\.mvt$/,
    );
    if (!m) return route.fulfill({ status: 404 });
    const [, name, z, x, y] = m;
    obs.requests.push({ layer: name, z: Number(z) });
    if (opts.fail?.includes(name)) return route.fulfill({ status: 404, body: "" });
    const names = name === "a" ? ["a"] : name === "b" ? ["b"] : ["a", "b"];
    return route.fulfill({
      status: 200,
      contentType: "application/x-protobuf",
      headers: { "access-control-allow-origin": "*" },
      body: buildTile(Number(z), Number(x), Number(y), names as Array<"a" | "b">),
    });
  });
  // Core only exposes the viewer (REEARTH_E2E_CESIUM_VIEWER) when this token is set.
  await page.addInitScript(() => {
    (window as any).REEARTH_E2E_ACCESS_TOKEN = "e2e";
  });
  await page.goto("/e2e/harness/index.html");
  await page.waitForFunction(
    () => (window as any).REEARTH_E2E_CESIUM_VIEWER && (window as any).__harness?.ready(),
  );
  return obs;
};

type LayerOpts = Record<string, unknown>;
/** A simple MVT layer. `src` is the dataset path: "a", "b" or "ab" (all source layers). */
export const mvtLayer = (
  id: string,
  src: string,
  layers: string | string[],
  extra: LayerOpts = {},
) => ({
  id,
  type: "simple",
  data: { type: "mvt", url: `https://mvt.test/${src}/{z}/{x}/{y}.mvt`, layers },
  ...extra,
});

export const setLayers = (page: Page, layers: unknown[]) =>
  page.evaluate(l => (window as any).__harness.setLayers(l), layers);

/** Wait until tile requests stop and the globe reports loaded, then render once more. */
export const settle = async (page: Page, obs?: Observed) => {
  let last = -1;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(500);
    const n = obs?.requests.length ?? 0;
    const loaded = await page.evaluate(() => {
      const v = (window as any).REEARTH_E2E_CESIUM_VIEWER;
      if (!v) return false;
      v.scene.requestRender();
      const layers = v.imageryLayers;
      for (let j = 0; j < layers.length; j++) {
        const p = layers.get(j).imageryProvider;
        if (p && p.ready === false) return false;
      }
      return v.scene.globe.tilesLoaded;
    });
    if (loaded && n === last) break;
    last = n;
  }
  await page.waitForTimeout(500);
};

export const imageryState = (page: Page) =>
  page.evaluate(() => {
    const v = (window as any).REEARTH_E2E_CESIUM_VIEWER;
    const out: Array<{ alpha: number; show: boolean }> = [];
    for (let i = 0; i < v.imageryLayers.length; i++) {
      const l = v.imageryLayers.get(i);
      out.push({ alpha: l.alpha, show: l.show });
    }
    return out;
  });

export const credits = (page: Page) =>
  page.evaluate(() => JSON.stringify((window as any).__harness.credits() ?? null));

export type RGB = [number, number, number];
let shotSeq = 0;

/** Screenshot the page and return an averaged RGB sampler (5x5 box, CSS px == device px). */
export const snapshot = async (page: Page, testInfo: TestInfo, tag: string) => {
  const buf = await page.screenshot();
  fs.mkdirSync(OUT, { recursive: true });
  const name = `${testInfo.title.replace(/[^a-z0-9]+/gi, "_")}__${tag}_${shotSeq++}`;
  fs.writeFileSync(path.join(OUT, `${name}.png`), buf);
  const png = PNG.sync.read(buf);
  const at = (x: number, y: number): RGB => {
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const px = Math.round(x) + dx,
          py = Math.round(y) + dy;
        if (px < 0 || py < 0 || px >= png.width || py >= png.height) continue;
        const i = (py * png.width + px) * 4;
        r += png.data[i];
        g += png.data[i + 1];
        b += png.data[i + 2];
        n++;
      }
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  };
  return { at, png };
};

export const where = async (page: Page, p: { lng: number; lat: number }) => {
  const xy = await page.evaluate(
    ([lng, lat]) => (window as any).__harness.project(lng, lat),
    [p.lng, p.lat],
  );
  expect(xy, "feature must project onto the screen").toBeTruthy();
  return xy as { x: number; y: number };
};

export const hex = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
export const near = (a: RGB, b: RGB, tol = 8) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
export const isDark = (c: RGB) => c.every(v => v < 12);

/** Save what a test saw, so baseline and candidate runs can be diffed by compare.mjs. */
export const record = (testInfo: TestInfo, data: unknown) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(
    path.join(OUT, `${testInfo.title.replace(/[^a-z0-9]+/gi, "_")}.json`),
    JSON.stringify(data, null, 2),
  );
};
