import { Cartesian3 } from "cesium";

import type { PolygonAppearance } from "../../..";

export type Stroke = {
  positions: Cartesian3[];
  clampToGround: boolean;
};

export function computeStrokes(
  coordinates: number[][][],
  {
    height,
    extrudedHeight,
    heightReference: hr,
    fill,
  }: Pick<PolygonAppearance, "height" | "extrudedHeight" | "heightReference" | "fill">,
): Stroke[] {
  // The fill doesn't use perPositionHeight, so Cesium ignores coordinate heights and puts the base at `height`.
  const baseHeight = height ?? 0;
  // Without `height` and `extrudedHeight`, Cesium drapes the fill on the ground regardless of the height reference.
  const fillOnGround = !!fill && height === undefined && extrudedHeight === undefined;
  // A non-extruded polygon is offset by the terrain height as a whole, so its ring follows the ground.
  // For an extruded polygon Cesium raises only the top by the terrain height and the bottom stays at its absolute height.
  // A relative non-zero base of an extruded polygon is therefore already right as an absolute height.
  const clampBottom =
    fillOnGround ||
    hr === "clamp" ||
    (hr === "relative" && (!baseHeight || extrudedHeight === undefined));
  const extruded = extrudedHeight !== undefined && extrudedHeight !== baseHeight;

  return coordinates.flatMap(hole => [
    // bottom
    {
      positions: hole.map(c => Cartesian3.fromDegrees(c[0], c[1], baseHeight)),
      clampToGround: clampBottom,
    },
    // The top ring and vertical lines are not raised by the terrain height like the fill's top is,
    // so with `clamp` or `relative` over terrain they end up below the fill. Matching it needs terrain sampling.
    ...(extruded
      ? [
          // top
          {
            positions: hole.map(c => Cartesian3.fromDegrees(c[0], c[1], extrudedHeight)),
            clampToGround: false,
          },
          // vertical
          ...hole.slice(0, -1).map(c => ({
            positions: [
              Cartesian3.fromDegrees(c[0], c[1], baseHeight),
              Cartesian3.fromDegrees(c[0], c[1], extrudedHeight),
            ],
            clampToGround: false,
          })),
        ]
      : []),
  ]);
}
