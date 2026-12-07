import { toColor } from "../utils";

// Cesium writes the style's color back into `Model.color` on its next update. On tiles without a
// batch table the whole tile is a single `Model`, so the selected color has to be part of the
// style too. Otherwise the style's color (or white) overwrites it.
export const getModelStyleColor = (
  styleColor: unknown,
  selectedFeatureColor: unknown,
  isFeatureSelected: boolean | undefined,
): string | undefined => {
  const color =
    isFeatureSelected && typeof selectedFeatureColor === "string" && toColor(selectedFeatureColor)
      ? selectedFeatureColor
      : styleColor;
  return color === undefined ? undefined : `color("${color}")`;
};
