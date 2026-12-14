import { Cartesian3, Cartographic, Ellipsoid, EllipsoidGeodesic } from "@cesium/engine";
import type { Polygon } from "geojson";
import { describe, expect, test, vi } from "vitest";

import { createGeometry } from "./createGeometry";

const surfaceDistance = (a: Cartesian3, b: Cartesian3) =>
  new EllipsoidGeodesic(
    Cartographic.fromCartesian(a),
    Cartographic.fromCartesian(b),
    Ellipsoid.WGS84,
  ).surfaceDistance;

describe("createGeometry circle", () => {
  test("radius ignores the height difference", () => {
    const center = Cartesian3.fromDegrees(139.7, 35.6, 0);
    const edge = Cartesian3.fromDegrees(139.7055, 35.6, 500);
    const geometry = createGeometry({
      type: "circle",
      controlPoints: [center, edge],
    }) as Polygon;
    const expected = surfaceDistance(center, edge);
    for (const [lng, lat] of geometry.coordinates[0]) {
      // turf builds the ring on a sphere, so allow ~0.5%
      const actual = surfaceDistance(center, Cartesian3.fromDegrees(lng, lat));
      expect(Math.abs(actual - expected) / expected).toBeLessThan(0.005);
    }
  });

  test("identical points give no circle", () => {
    const p = Cartesian3.fromDegrees(139.7, 35.6, 0);
    expect(createGeometry({ type: "circle", controlPoints: [p, p] })).toBeUndefined();
  });

  test("points stacked vertically give no circle without an error", () => {
    // Same lon/lat at different heights leaves a ~7e-10 m radius from floating-point noise.
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const center = Cartesian3.fromDegrees(139.7, 35.6, 0);
    const above = Cartesian3.fromDegrees(139.7, 35.6, 100);
    expect(createGeometry({ type: "circle", controlPoints: [center, above] })).toBeUndefined();
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
