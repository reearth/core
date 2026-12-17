import { Layer } from "@reearth/core";

export const THREEDTILES_KUMAGAYA_LOD2: Layer = {
  id: "3dtiles_kumagaya_lod2",
  type: "simple",
  data: {
    idProperty: "gml_id",
    type: "3dtiles",
    url: "https://assets.cms.plateau.reearth.io/assets/d3/76e129-b9bf-4c49-b2fa-79dee5d80e98/11202_kumagaya-shi_pref_2024_citygml_1_op_bldg_3dtiles_lod2/tileset.json",
  },
  "3dtiles": {
    color: "#ffffff",
    selectedFeatureColor: "#ff0000",
    pbr: "withTexture",
    cacheBytes: Infinity,
  },
};

// Same tileset with collision enabled, so clamped features can sit on the buildings.
// Toggle it together with GEOJSON_MARKER_CLAMPED_KUMAGAYA and hide THREEDTILES_KUMAGAYA_LOD2.
export const THREEDTILES_KUMAGAYA_LOD2_COLLISION: Layer = {
  ...THREEDTILES_KUMAGAYA_LOD2,
  id: "3dtiles_kumagaya_lod2_collision",
  "3dtiles": {
    ...THREEDTILES_KUMAGAYA_LOD2["3dtiles"],
    enableCollision: true,
  },
};

export const GEOJSON_MARKER_CLAMPED_KUMAGAYA: Layer = {
  id: "geojson_marker_clamped_kumagaya",
  type: "simple",
  data: {
    type: "geojson",
    value: {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: {
            coordinates: [139.38897, 36.13949],
            type: "Point",
          },
        },
      ],
    },
  },
  marker: {
    heightReference: "clamp",
    imageColor: "#ff0000",
  },
};
