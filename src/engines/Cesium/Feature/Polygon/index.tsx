/* eslint-disable react-hooks/exhaustive-deps */
import { Cartesian3, Entity as CesiumEntity, PolygonHierarchy } from "cesium";
import { isEqual } from "lodash-es";
import { useEffect, useMemo, useRef } from "react";
import { CesiumComponentRef, Entity, PolygonGraphics, PolylineGraphics } from "resium";
import { useCustomCompareMemo } from "use-custom-compare";

import type { PolygonAppearance } from "../../..";
import { Polygon as PolygonValue, toColor } from "../../../../utils";
import { classificationType, heightReference, shadowMode } from "../../common";
import { useContext } from "../context";
import {
  EntityExt,
  toDistanceDisplayCondition,
  toTimeInterval,
  type FeatureComponentConfig,
  type FeatureProps,
  getTag,
} from "../utils";

export type Props = FeatureProps<Property> & {
  disableWorkaround?: boolean;
};

export type Property = PolygonAppearance & {
  polygon?: PolygonValue;
};

export default function Polygon({
  id,
  isVisible,
  property,
  geometry,
  layer,
  feature,
  disableWorkaround,
}: Props) {
  const coordiantes = useMemo(
    () =>
      geometry?.type === "Polygon"
        ? geometry.coordinates
        : property?.polygon
          ? property.polygon.map(p => p.map(q => [q.lng, q.lat, q.height]))
          : undefined,
    [geometry?.coordinates, geometry?.type, property?.polygon],
  );

  const { requestRender } = useContext();

  const {
    show = true,
    fill = true,
    stroke,
    fillColor,
    strokeColor,
    strokeWidth = 1,
    height,
    heightReference: hr,
    shadows,
    extrudedHeight,
    classificationType: ct,
    hideIndicator,
  } = property ?? {};

  const hierarchy = useCustomCompareMemo(
    () =>
      coordiantes?.[0]
        ? new PolygonHierarchy(
            coordiantes[0].map(c => Cartesian3.fromDegrees(c[0], c[1], c[2] ?? 0)),
            coordiantes
              .slice(1)
              .map(
                p =>
                  new PolygonHierarchy(p.map(c => Cartesian3.fromDegrees(c[0], c[1], c[2] ?? 0))),
              ),
          )
        : undefined,
    [coordiantes ?? []],
    isEqual,
  );

  const strokes = useMemo(() => {
    if (!coordiantes || !stroke || disableWorkaround) return [];
    // The fill doesn't use perPositionHeight, so Cesium ignores coordinate heights and puts the base at `height`.
    const baseHeight = height ?? 0;
    // Cesium offsets only the base by the terrain height, so only the bottom ring follows the ground.
    // A relative non-zero height can't be matched without sampling terrain, so it's drawn as an absolute height.
    const clampBottom = hr === "clamp" || (hr === "relative" && !baseHeight);
    return coordiantes.flatMap(hole => [
      // bottom
      {
        positions: hole.map(c => Cartesian3.fromDegrees(c[0], c[1], baseHeight)),
        clampToGround: clampBottom,
      },
      ...(extrudedHeight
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
  }, [coordiantes, stroke, disableWorkaround, height, hr, extrudedHeight]);

  const memoStrokeColor = useMemo(
    () => (stroke ? toColor(strokeColor) : undefined),
    [stroke, strokeColor],
  );

  const entityRef = useRef<CesiumComponentRef<CesiumEntity>>(null);
  const tag = getTag(entityRef.current?.cesiumElement);

  const memoFillColor = useMemo(
    () =>
      fill
        ? tag?.isFeatureSelected && typeof layer?.["polygon"]?.selectedFeatureColor === "string"
          ? toColor(layer["polygon"]?.selectedFeatureColor)
          : toColor(fillColor)
        : undefined,
    [fill, fillColor, layer?.id, feature?.id, tag?.isFeatureSelected],
  );

  const availability = useMemo(() => toTimeInterval(feature?.interval), [feature?.interval]);
  const distanceDisplayCondition = useMemo(
    () => toDistanceDisplayCondition(property?.near, property?.far),
    [property?.near, property?.far],
  );

  const extrudedHeightProperty: { extrudedHeight: number } | undefined = useMemo(
    () => (extrudedHeight !== undefined ? { extrudedHeight } : undefined),
    [extrudedHeight],
  );

  useEffect(() => {
    requestRender?.();
  });

  return !isVisible || !coordiantes || !show ? null : (
    <>
      <EntityExt
        id={id}
        layerId={layer?.id}
        featureId={feature?.id}
        ref={entityRef}
        availability={availability}
        properties={feature?.properties}
        hideIndicator={hideIndicator}>
        <PolygonGraphics
          hierarchy={hierarchy}
          fill={fill}
          material={memoFillColor}
          outline={!!memoStrokeColor}
          outlineColor={memoStrokeColor}
          outlineWidth={strokeWidth}
          height={height}
          heightReference={heightReference(hr)}
          shadows={shadowMode(shadows)}
          distanceDisplayCondition={distanceDisplayCondition}
          classificationType={classificationType(ct)}
          {...extrudedHeightProperty}
        />
      </EntityExt>
      {/* workaround */}
      {strokes?.map((s, i) => (
        <Entity key={i} id={`${id}-stroke${i}`}>
          <PolylineGraphics
            positions={s.positions}
            clampToGround={s.clampToGround}
            width={strokeWidth}
            material={memoStrokeColor}
            shadows={shadowMode(shadows)}
            distanceDisplayCondition={distanceDisplayCondition}
            classificationType={classificationType(ct)}
          />
        </Entity>
      ))}
    </>
  );
}

export const config: FeatureComponentConfig = {
  noLayer: true,
};
