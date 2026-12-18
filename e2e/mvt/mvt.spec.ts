import { expect, test } from "@playwright/test";

import {
  credits,
  hex,
  imageryState,
  isDark,
  mvtLayer,
  near,
  record,
  setLayers,
  setup,
  settle,
  snapshot,
  where,
} from "./helpers";
import { POS } from "./tiles";

const RES = "#E8868F";
const COM = "#DF5555";
const WHITE = "#ffffff";

const landUse = {
  polygon: {
    fillColor: {
      expression: {
        conditions: [
          ['startsWith(${cls}, "住宅")', `color("${RES}", 1)`],
          ['startsWith(${cls}, "商業")', `color("${COM}", 1)`],
          ["true", `color("${WHITE}", 1)`],
        ],
      },
    },
    stroke: false,
  },
};

test("2 polygon fill constant", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [
    mvtLayer("l", "a", "a", { polygon: { fillColor: "#336699", stroke: false } }),
  ]);
  await settle(page, obs);
  const s = await snapshot(page, ti, "fill");
  const c = s.at((await where(page, POS.commercial)).x, (await where(page, POS.commercial)).y);
  record(ti, { c, requests: obs.requests.length });
  expect(near(c, hex("#336699"))).toBe(true);
  expect(obs.pageErrors).toEqual([]);
});

test("3 expression style", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [mvtLayer("l", "a", "a", landUse)]);
  await settle(page, obs);
  const s = await snapshot(page, ti, "expr");
  const px = async (p: typeof POS.commercial) => {
    const w = await where(page, p);
    return s.at(w.x, w.y);
  };
  const res = await px(POS.residential),
    com = await px(POS.commercial),
    oth = await px(POS.other);
  record(ti, { res, com, oth });
  expect(near(res, hex(RES))).toBe(true);
  expect(near(com, hex(COM))).toBe(true);
  expect(near(oth, hex(WHITE))).toBe(true);
});

test("4 stroke on and off", async ({ page }, ti) => {
  const obs = await setup(page);
  const edge = { lng: POS.commercial.lng - 0.0015, lat: POS.commercial.lat }; // west edge of the square
  await setLayers(page, [
    mvtLayer("l", "a", "a", { polygon: { fillColor: "#00ff00", stroke: false } }),
  ]);
  await settle(page, obs);
  const w = await where(page, edge);
  const off = (await snapshot(page, ti, "off")).at(w.x, w.y);
  await setLayers(page, [
    mvtLayer("l", "a", "a", {
      polygon: { fillColor: "#00ff00", stroke: true, strokeColor: "#ff0000", strokeWidth: 6 },
    }),
  ]);
  await settle(page, obs);
  const on = (await snapshot(page, ti, "on")).at(w.x, w.y);
  record(ti, { off, on });
  expect(on[0]).toBeGreaterThan(off[0] + 40); // red outline appears
});

test("5 show expression", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [
    mvtLayer("l", "a", "a", {
      polygon: {
        show: {
          expression: {
            conditions: [
              ['${cls} === "住宅用地"', "true"],
              ["true", "false"],
            ],
          },
        },
        fillColor: "#ffffff",
        stroke: false,
      },
    }),
  ]);
  await settle(page, obs);
  const s = await snapshot(page, ti, "show");
  const r = await where(page, POS.residential),
    c = await where(page, POS.commercial);
  const res = s.at(r.x, r.y),
    com = s.at(c.x, c.y);
  record(ti, { res, com });
  expect(near(res, hex(WHITE))).toBe(true);
  expect(isDark(com)).toBe(true);
});

test("6 line and point layers", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [
    mvtLayer("l", "b", "b", {
      polygon: { show: false },
      polyline: { strokeColor: "#ff00ff", strokeWidth: 8 },
      marker: { pointColor: "#00ffff", pointSize: 24 },
    }),
  ]);
  await settle(page, obs);
  const s = await snapshot(page, ti, "linepoint");
  const l = await where(page, POS.line),
    p = await where(page, POS.point);
  const line = s.at(l.x + 40, l.y),
    point = s.at(p.x, p.y);
  record(ti, { line, point });
  expect.soft(isDark(line), "line should draw").toBe(false);
  expect.soft(isDark(point), "point should draw").toBe(false);
});

test("7 layers as string, array and multiple", async ({ page }, ti) => {
  const obs = await setup(page);
  const style = { polygon: { fillColor: "#ff8800", stroke: false } };
  const res: Record<string, unknown> = {};
  for (const [key, layers] of [
    ["string", "a"],
    ["array", ["a"]],
    ["multi", "a,b"],
    ["multiArray", ["a", "b"]],
  ] as const) {
    await setLayers(page, []);
    await setLayers(page, [mvtLayer(`l-${key}`, "ab", layers as string | string[], style)]);
    await settle(page, obs);
    const s = await snapshot(page, ti, key);
    const c = await where(page, POS.commercial),
      o = await where(page, POS.bOverlap);
    // bOverlap sits at the corner shared by "a" commercial and "b" polygon; polygon b alone lies outside a's square
    const bOnly = await where(page, {
      lng: POS.commercial.lng + 0.0028,
      lat: POS.commercial.lat + 0.0028,
    });
    res[key] = { a: s.at(c.x, c.y), b: s.at(bOnly.x, bOnly.y), o: s.at(o.x, o.y) };
  }
  record(ti, res);
  const r = res as Record<string, { a: number[]; b: number[] }>;
  expect(near(r.string.a as never, hex("#ff8800"))).toBe(true);
  expect(isDark(r.string.b as never)).toBe(true); // "a" only: nothing from b
  expect(near(r.array.a as never, hex("#ff8800"))).toBe(true);
  expect(isDark(r.multi.b as never)).toBe(false); // "a,b": b polygon drawn too
  expect(isDark(r.multiArray.b as never)).toBe(false);
});

test("8 jsonProperties", async ({ page }, ti) => {
  const obs = await setup(page);
  const code = '${attributes["urf:areaType_code"]}';
  await setLayers(page, [
    mvtLayer("l", "a", ["a"], {
      polygon: {
        fillColor: {
          expression: {
            conditions: [
              [`${code} === "1"`, 'color("#EDD86F", 1)'],
              [`${code} === "2"`, 'color("#b35464", 1)'],
              ["true", 'color("#ffffff", 1)'],
            ],
          },
        },
        stroke: false,
      },
    }),
  ]);
  // jsonProperties lives on data
  await setLayers(page, [
    {
      ...mvtLayer("l", "a", ["a"], {
        polygon: {
          fillColor: {
            expression: {
              conditions: [
                [`${code} === "1"`, 'color("#EDD86F", 1)'],
                [`${code} === "2"`, 'color("#b35464", 1)'],
                ["true", 'color("#ffffff", 1)'],
              ],
            },
          },
          stroke: false,
        },
      }),
      data: {
        type: "mvt",
        url: "https://mvt.test/a/{z}/{x}/{y}.mvt",
        layers: ["a"],
        jsonProperties: ["attributes"],
      },
    },
  ]);
  await settle(page, obs);
  const s = await snapshot(page, ti, "json");
  const a = await where(page, POS.json1),
    b = await where(page, POS.json2);
  const c1 = s.at(a.x, a.y),
    c2 = s.at(b.x, b.y);
  record(ti, { c1, c2 });
  expect(near(c1, hex("#EDD86F"))).toBe(true);
  expect(near(c2, hex("#b35464"))).toBe(true);
});

test("9 zoom limits", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [
    mvtLayer("l", "a", "a", {
      polygon: { fillColor: "#ffffff", stroke: false },
      raster: { maximumLevel: 14 },
    }),
  ]);
  await settle(page, obs);
  const s = await snapshot(page, ti, "zoom");
  const w = await where(page, POS.commercial);
  const zs = [...new Set(obs.requests.map(r => r.z))].sort((a, b) => a - b);
  record(ti, { zs, c: s.at(w.x, w.y) });
  expect(zs.length).toBeGreaterThan(0);
  expect(Math.max(...zs)).toBeLessThanOrEqual(14);
  expect(isDark(s.at(w.x, w.y))).toBe(false); // still drawn by overzooming level 14
});

test("9b minimum level", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [
    mvtLayer("l", "a", "a", {
      polygon: { fillColor: "#ffffff", stroke: false },
      raster: { minimumLevel: 10, maximumLevel: 16 },
    }),
  ]);
  await settle(page, obs);
  const s = await snapshot(page, ti, "minzoom");
  const w = await where(page, POS.commercial);
  const zs = [...new Set(obs.requests.map(r => r.z))].sort((a, b) => a - b);
  record(ti, { zs, c: s.at(w.x, w.y) });
  expect(Math.min(...zs)).toBeGreaterThanOrEqual(10);
  expect(isDark(s.at(w.x, w.y))).toBe(false);
});

test("10 credit", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [
    mvtLayer("l", "a", "a", {
      polygon: { fillColor: "#ffffff" },
      raster: { credit: "MVT-TEST-CREDIT" },
    }),
  ]);
  await settle(page, obs);
  const text = await credits(page);
  record(ti, { text });
  expect(text).toContain("MVT-TEST-CREDIT");
});

test("11 alpha", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [
    mvtLayer("l", "a", "a", {
      polygon: { fillColor: "#ffffff", stroke: false },
      raster: { alpha: 0.5 },
    }),
  ]);
  await settle(page, obs);
  const s = await snapshot(page, ti, "half");
  const w = await where(page, POS.commercial);
  const half = s.at(w.x, w.y),
    state = await imageryState(page);
  await setLayers(page, [
    mvtLayer("l", "a", "a", {
      polygon: { fillColor: "#ffffff", stroke: false },
      raster: { alpha: 1 },
    }),
  ]);
  await settle(page, obs);
  const full = (await snapshot(page, ti, "full")).at(w.x, w.y),
    state2 = await imageryState(page);
  record(ti, { half, full, state, state2 });
  expect(state[0].alpha).toBeCloseTo(0.5);
  expect(state2[0].alpha).toBeCloseTo(1);
  expect(half[0]).toBeGreaterThan(60);
  expect(half[0]).toBeLessThan(full[0] - 40);
});

test("12 visibility", async ({ page }, ti) => {
  const obs = await setup(page);
  const L = (visible: boolean) =>
    mvtLayer("l", "a", "a", { visible, polygon: { fillColor: "#ffffff", stroke: false } });
  const out: Record<string, unknown> = {};
  const w = async () => where(page, POS.commercial);
  for (const [k, v] of [
    ["shown", true],
    ["hidden", false],
    ["shownAgain", true],
  ] as const) {
    await setLayers(page, [L(v)]);
    await settle(page, obs);
    const p = await w();
    out[k] = {
      px: (await snapshot(page, ti, k)).at(p.x, p.y),
      layers: (await imageryState(page)).length,
    };
  }
  record(ti, out);
  const o = out as Record<string, { px: number[] }>;
  expect(isDark(o.shown.px as never)).toBe(false);
  expect(isDark(o.hidden.px as never)).toBe(true);
  expect(isDark(o.shownAgain.px as never)).toBe(false);
});

test("13 layer order", async ({ page }, ti) => {
  const obs = await setup(page);
  const red = mvtLayer("red", "a", "a", { polygon: { fillColor: "#ff0000", stroke: false } });
  const blue = mvtLayer("blue", "b", "b", {
    polygon: { fillColor: "#0000ff", stroke: false },
    polyline: { show: false },
    marker: { show: false },
  });
  const out: Record<string, unknown> = {};
  const p = await where(page, POS.bOverlap).catch(() => undefined);
  for (const [k, order] of [
    ["redThenBlue", [red, blue]],
    ["blueThenRed", [blue, red]],
  ] as const) {
    await setLayers(page, []);
    await setLayers(page, [...order]);
    await settle(page, obs);
    const w = p ?? (await where(page, POS.bOverlap));
    out[k] = (await snapshot(page, ti, k)).at(w.x, w.y);
  }
  record(ti, out);
  const o = out as Record<string, number[]>;
  expect(o.redThenBlue).not.toEqual(o.blueThenRed); // order changes what is on top
});

test("14 runtime style update", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [
    mvtLayer("l", "a", "a", { polygon: { fillColor: "#ff0000", stroke: false } }),
  ]);
  await settle(page, obs);
  const w = await where(page, POS.commercial);
  const before = (await snapshot(page, ti, "before")).at(w.x, w.y);
  await setLayers(page, [
    mvtLayer("l", "a", "a", { polygon: { fillColor: "#0000ff", stroke: false } }),
  ]);
  await settle(page, obs);
  const after = (await snapshot(page, ti, "after")).at(w.x, w.y);
  const n = (await imageryState(page)).length;
  record(ti, { before, after, n });
  expect(near(before, hex("#ff0000"))).toBe(true);
  expect(near(after, hex("#0000ff"))).toBe(true);
  expect(n).toBe(1); // old provider layer removed
});

test("15 picking", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [
    mvtLayer("l", "a", "a", { polygon: { fillColor: "#ffffff", stroke: false } }),
  ]);
  await settle(page, obs);
  const w = await where(page, POS.commercial),
    e = await where(page, POS.empty);
  // Empty area first: a click there must select nothing (selection is kept once made).
  await page.mouse.click(e.x, e.y);
  await page.waitForTimeout(1500);
  const miss = await page.evaluate(() => (window as any).__harness.getSelected());
  await page.mouse.click(w.x, w.y);
  await page.waitForTimeout(1500);
  const hit = await page.evaluate(() => (window as any).__harness.getSelected());
  record(ti, { hit, miss });
  expect(miss).toBeUndefined();
  expect(hit?.layerId).toBe("l");
  expect(JSON.stringify(hit?.properties)).toContain("com");
});

test("16 worker path", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [mvtLayer("l", "a", "a", landUse)]);
  await settle(page, obs);
  // fast pan and zoom, then settle
  for (const h of [1200, 4000, 2500]) {
    await page.evaluate(height => (window as any).__harness.setCamera({ height }), h);
    await page.waitForTimeout(400);
  }
  await settle(page, obs);
  const w = await where(page, POS.commercial);
  const c = (await snapshot(page, ti, "after-zoom")).at(w.x, w.y);
  record(ti, { workers: obs.workers, c });
  expect(obs.workers).toBeGreaterThan(0);
  expect(near(c, hex(COM))).toBe(true);
  expect(obs.pageErrors).toEqual([]);
});

test("17 error tiles", async ({ page }, ti) => {
  const obs = await setup(page, { fail: ["b"] });
  await setLayers(page, [
    mvtLayer("good", "a", "a", { polygon: { fillColor: "#ff8800", stroke: false } }),
    mvtLayer("bad", "b", "b", { polygon: { fillColor: "#0000ff", stroke: false } }),
  ]);
  await settle(page, obs);
  const w = await where(page, POS.commercial);
  const c = (await snapshot(page, ti, "err")).at(w.x, w.y);
  record(ti, { c, pageErrors: obs.pageErrors });
  expect(near(c, hex("#ff8800"))).toBe(true);
  expect(obs.pageErrors).toEqual([]);
});

test("18 unmount", async ({ page }, ti) => {
  const obs = await setup(page);
  await setLayers(page, [mvtLayer("l", "a", "a", { polygon: { fillColor: "#ffffff" } })]);
  await settle(page, obs);
  const before = (await imageryState(page)).length;
  await setLayers(page, []);
  await settle(page, obs);
  const after = (await imageryState(page)).length;
  record(ti, { before, after });
  expect(before).toBe(1);
  expect(after).toBe(0);
});
