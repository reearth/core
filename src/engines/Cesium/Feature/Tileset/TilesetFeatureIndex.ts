import { type Cesium3DTileContent, type Model } from "cesium";

import { FeatureIndex } from "../../FeatureIndex";
import { InternalCesium3DTileFeature } from "../../types";

interface IndexRecord {
  content: Cesium3DTileContent;
  // `batchId` is not available when the tile has no batch table. The tile is a single `Model` then.
  batchId?: number;
  model?: Model;
}

export class TilesetFeatureIndex extends FeatureIndex<IndexRecord, InternalCesium3DTileFeature> {
  has(key: string): boolean {
    return this.records.has(key);
  }

  find(key: string) {
    const record = this.records.get(key);
    if (record == null) {
      return;
    }
    return record.map(
      ({ content, batchId, model }) =>
        (model ??
          (batchId != null
            ? content.getFeature(batchId)
            : undefined)) as InternalCesium3DTileFeature,
    );
  }

  addFeature(content: Cesium3DTileContent, batchId: number, key?: string): void {
    this.addRecord({ content, batchId }, key);
  }

  addModel(content: Cesium3DTileContent, model: Model, key?: string): void {
    this.addRecord({ content, model }, key);
  }

  private addRecord(item: IndexRecord, key?: string): void {
    if (key == null) {
      return;
    }
    const record = this.records.get(key);
    if (record == null) {
      this.records.set(key, [item]);
    } else {
      record.push(item);
    }
  }

  deleteFeature(key: string | undefined): void {
    if (key == null) {
      return;
    }
    if (this.records.has(key)) {
      this.records.delete(key);
    }
  }
}
