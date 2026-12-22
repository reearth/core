import geojsonvt from "geojson-vt";
import vtpbf from "vt-pbf";

// Synthetic dataset around (139.75, 35.68). Tiles are cut on the fly for any z/x/y, so no binary fixtures.
const C = { lng: 139.75, lat: 35.68 };
const d = 0.003; // ~300 m

const sq = (lng: number, lat: number, s = d) => [
  [
    [lng, lat],
    [lng + s, lat],
    [lng + s, lat + s],
    [lng, lat + s],
    [lng, lat],
  ],
];

type F = GeoJSON.Feature;
const poly = (lng: number, lat: number, properties: Record<string, unknown>, s = d): F => ({
  type: "Feature",
  properties,
  geometry: { type: "Polygon", coordinates: sq(lng, lat, s) },
});

// Centres of the features, used by the tests to find them on screen.
export const POS = {
  residential: { lng: C.lng - 0.006 + d / 2, lat: C.lat + d / 2 },
  commercial: { lng: C.lng + d / 2, lat: C.lat + d / 2 },
  other: { lng: C.lng + 0.006 + d / 2, lat: C.lat + d / 2 },
  json1: { lng: C.lng - 0.006 + d / 2, lat: C.lat - 0.006 + d / 2 },
  json2: { lng: C.lng + d / 2, lat: C.lat - 0.006 + d / 2 },
  bOverlap: { lng: C.lng + d / 2 + 0.0015, lat: C.lat + d / 2 + 0.0015 },
  line: { lng: C.lng - 0.006, lat: C.lat + 0.006 },
  point: { lng: C.lng + 0.006, lat: C.lat + 0.006 },
  empty: { lng: C.lng, lat: C.lat - 0.0135 },
};

// Layer "a": three land-use polygons (string attributes) and two polygons with a JSON string attribute.
const layerA: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [
    poly(C.lng - 0.006, C.lat, { cls: "住宅用地", name: "res" }),
    poly(C.lng, C.lat, { cls: "商業用地", name: "com" }),
    poly(C.lng + 0.006, C.lat, { cls: "その他", name: "oth" }),
    poly(C.lng - 0.006, C.lat - 0.006, {
      name: "json1",
      attributes: JSON.stringify({ "urf:areaType_code": "1", "urf:disasterType_code": "2" }),
    }),
    poly(C.lng, C.lat - 0.006, {
      name: "json2",
      attributes: JSON.stringify({ "urf:areaType_code": "2", "urf:disasterType_code": "1" }),
    }),
  ],
};

// Layer "b": a polygon overlapping the commercial one (for layer order), a line and a point.
const layerB: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [
    poly(C.lng + 0.0015, C.lat + 0.0015, { name: "b-poly" }),
    {
      type: "Feature",
      properties: { name: "b-line" },
      geometry: {
        type: "LineString",
        coordinates: [
          [C.lng - 0.008, C.lat + 0.006],
          [C.lng - 0.004, C.lat + 0.006],
        ],
      },
    },
    {
      type: "Feature",
      properties: { name: "b-point" },
      geometry: { type: "Point", coordinates: [C.lng + 0.006, C.lat + 0.006] },
    },
  ],
};

const opts = { maxZoom: 22, indexMaxZoom: 14, indexMaxPoints: 0, buffer: 64 };
// geojson-vt 5 exports a class; its typings still describe the old factory function.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const GeoJSONVT = geojsonvt as any;
const index: Record<"a" | "b", { getTile: (z: number, x: number, y: number) => unknown }> = {
  a: new GeoJSONVT(layerA, opts),
  b: new GeoJSONVT(layerB, opts),
};
const empty = {
  features: [] as never[],
  numPoints: 0,
  numSimplified: 0,
  numFeatures: 0,
  source: null,
  x: 0,
  y: 0,
  z: 0,
  transformed: true,
  minX: 0,
  minY: 0,
  maxX: 0,
  maxY: 0,
};

/** Build one .mvt tile. `names` picks which source layers are included. */
export const buildTile = (
  z: number,
  x: number,
  y: number,
  names: Array<"a" | "b"> = ["a", "b"],
) => {
  const layers: Record<string, unknown> = {};
  for (const n of names) {
    const t = index[n].getTile(z, x, y);
    layers[n] = t ?? empty;
  }
  return Buffer.from(vtpbf.fromGeojsonVt(layers, { version: 2 }));
};
