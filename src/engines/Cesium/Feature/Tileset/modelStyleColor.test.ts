import { describe, expect, test } from "vitest";

import { getModelStyleColor } from "./modelStyleColor";

describe("getModelStyleColor()", () => {
  test("uses the selected feature color when the model is selected", () => {
    expect(getModelStyleColor("#2979ff", "#ff1744", true)).toBe('color("#ff1744")');
  });

  test("uses the selected feature color even when the style has no color", () => {
    expect(getModelStyleColor(undefined, "#ff1744", true)).toBe('color("#ff1744")');
  });

  test("uses the style color when the model is not selected", () => {
    expect(getModelStyleColor("#2979ff", "#ff1744", false)).toBe('color("#2979ff")');
    expect(getModelStyleColor("#2979ff", "#ff1744", undefined)).toBe('color("#2979ff")');
  });

  test("returns undefined when there is no style color and nothing is selected", () => {
    expect(getModelStyleColor(undefined, "#ff1744", false)).toBeUndefined();
    expect(getModelStyleColor(undefined, undefined, true)).toBeUndefined();
  });

  test("falls back to the style color when no selected feature color is set", () => {
    expect(getModelStyleColor("#2979ff", undefined, true)).toBe('color("#2979ff")');
  });

  test("falls back to the style color when the selected feature color is invalid", () => {
    expect(getModelStyleColor("#2979ff", "not-a-color", true)).toBe('color("#2979ff")');
    expect(getModelStyleColor("#2979ff", 123, true)).toBe('color("#2979ff")');
  });
});
