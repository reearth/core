import type { Cesium3DTileContent, Model } from "cesium";
import { describe, expect, test } from "vitest";

import { TilesetFeatureIndex } from "./TilesetFeatureIndex";

describe("TilesetFeatureIndex", () => {
  test("finds a feature by its batch id", () => {
    const feature = {};
    const content = { getFeature: (id: number) => (id === 3 ? feature : undefined) };
    const index = new TilesetFeatureIndex();

    index.addFeature(content as unknown as Cesium3DTileContent, 3, "a");

    expect(index.find("a")).toEqual([feature]);
  });

  test("finds a model of a tile without a batch table", () => {
    const model = {} as Model;
    const content = { getFeature: () => undefined };
    const index = new TilesetFeatureIndex();

    index.addModel(content as unknown as Cesium3DTileContent, model, "a");

    expect(index.has("a")).toBe(true);
    expect(index.find("a")?.[0]).toBe(model);
  });

  test("ignores records without a key and deletes by key", () => {
    const content = {} as Cesium3DTileContent;
    const index = new TilesetFeatureIndex();

    index.addModel(content, {} as Model, undefined);
    expect(index.records.size).toBe(0);

    index.addModel(content, {} as Model, "a");
    index.deleteFeature("a");
    expect(index.find("a")).toBeUndefined();
  });
});
