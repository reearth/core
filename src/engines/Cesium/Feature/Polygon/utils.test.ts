import { Cartesian3 } from "cesium";
import { describe, expect, test } from "vitest";

import { computeStrokes } from "./utils";

const square = [
  [
    [0, 0, 100],
    [1, 0, 100],
    [1, 1, 100],
    [0, 0, 100],
  ],
];

const ring = (h: number) => square[0].map(c => Cartesian3.fromDegrees(c[0], c[1], h));

describe("computeStrokes", () => {
  test("ignores coordinate heights and uses height as the base", () => {
    const strokes = computeStrokes(square, { height: 5, heightReference: "none", fill: true });
    expect(strokes).toEqual([{ positions: ring(5), clampToGround: false }]);
  });

  test("clamps the ring when the fill is draped on the ground", () => {
    const strokes = computeStrokes(square, { fill: true });
    expect(strokes).toEqual([{ positions: ring(0), clampToGround: true }]);
  });

  test("does not clamp without fill, height and heightReference", () => {
    const strokes = computeStrokes(square, { fill: false });
    expect(strokes).toEqual([{ positions: ring(0), clampToGround: false }]);
  });

  test("clamp: clamps only the bottom ring of an extruded polygon", () => {
    const strokes = computeStrokes(square, {
      height: 0,
      extrudedHeight: 30,
      heightReference: "clamp",
      fill: true,
    });
    expect(strokes).toHaveLength(2 + 3);
    expect(strokes[0]).toEqual({ positions: ring(0), clampToGround: true });
    expect(strokes[1]).toEqual({ positions: ring(30), clampToGround: false });
    expect(strokes.slice(2).every(s => !s.clampToGround && s.positions.length === 2)).toBe(true);
  });

  test("relative: clamps a non-extruded polygon with non-zero height", () => {
    const strokes = computeStrokes(square, { height: 10, heightReference: "relative", fill: true });
    expect(strokes).toEqual([{ positions: ring(10), clampToGround: true }]);
  });

  test("relative: keeps the absolute base of an extruded polygon with non-zero height", () => {
    const strokes = computeStrokes(square, {
      height: 10,
      extrudedHeight: 30,
      heightReference: "relative",
      fill: true,
    });
    expect(strokes[0]).toEqual({ positions: ring(10), clampToGround: false });
  });

  test("relative: clamps the base of an extruded polygon with zero height", () => {
    const strokes = computeStrokes(square, {
      extrudedHeight: 30,
      heightReference: "relative",
      fill: true,
    });
    expect(strokes[0]).toEqual({ positions: ring(0), clampToGround: true });
  });

  test("treats extrudedHeight 0 as extruded down to the ground", () => {
    const strokes = computeStrokes(square, { height: 50, extrudedHeight: 0, fill: true });
    expect(strokes).toHaveLength(2 + 3);
    expect(strokes[1].positions).toEqual(ring(0));
  });

  test("does not extrude when extrudedHeight equals height", () => {
    const strokes = computeStrokes(square, { height: 20, extrudedHeight: 20, fill: true });
    expect(strokes).toHaveLength(1);
  });
});
