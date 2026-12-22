// Minimal Core page for the MVT upgrade e2e (see docs/testing/mvt-provider-upgrade-playwright-plan.md).
// The test drives it through `window.__harness`. No external imagery, terrain or atmosphere, so
// only the layers under test draw.
import { Cartesian3, SceneTransforms } from "cesium";
import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactDOM from "react-dom/client";

import { CoreVisualizer, type Layer, type MapRef, type ViewerProperty } from "@reearth/core";

type Camera = {
  lat: number;
  lng: number;
  height: number;
  heading: number;
  pitch: number;
  roll: number;
  fov: number;
};

const VIEWER_PROPERTY: ViewerProperty = {
  tiles: [],
  terrain: { enabled: false },
  globe: { baseColor: "#000000", enableLighting: false, atmosphere: { enabled: false } },
  scene: { backgroundColor: "#000000" },
  sky: { skyBox: { show: false }, skyAtmosphere: { show: false } },
};

const App = () => {
  const ref = useRef<MapRef>(null);
  const [isReady, setIsReady] = useState(false);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [camera, setCamera] = useState<Camera>({
    lat: 35.68,
    lng: 139.75,
    height: 2500,
    heading: 0,
    pitch: -Math.PI / 2,
    roll: 0,
    fov: 1.0471975511965976,
  });
  const [selected, setSelected] = useState<
    { layerId?: string; properties?: unknown } | undefined
  >();

  const handleMount = useCallback(() => {
    requestAnimationFrame(() => setIsReady(true));
  }, []);

  useEffect(() => {
    const w = window as unknown as { __harness: unknown };
    w.__harness = {
      setLayers: (l: Layer[]) => setLayers(l),
      setCamera: (c: Partial<Camera>) => setCamera(prev => ({ ...prev, ...c })),
      getSelected: () => selected,
      selectedFeature: () => ref.current?.layers.selectedFeature(),
      // canvas pixel of a lng/lat on the ground, in CSS px
      project: (lng: number, lat: number) => {
        const viewer = (window as any).REEARTH_E2E_CESIUM_VIEWER;
        if (!viewer) return undefined;
        const p = SceneTransforms.worldToWindowCoordinates(
          viewer.scene,
          Cartesian3.fromDegrees(lng, lat, 0),
        );
        return p ? { x: p.x, y: p.y } : undefined;
      },
      credits: () => ref.current?.engine?.getCredits(),
      ready: () => isReady,
    };
  }, [selected, isReady]);

  const viewerProperty = useMemo(() => (isReady ? VIEWER_PROPERTY : undefined), [isReady]);

  return (
    <CoreVisualizer
      ref={ref}
      ready={isReady}
      onMount={handleMount}
      engine="cesium"
      viewerProperty={viewerProperty}
      camera={camera}
      layers={layers}
      onLayerSelect={(layerId, _layer, feature) =>
        setSelected(feature ? { layerId, properties: feature.properties } : undefined)
      }
    />
  );
};

ReactDOM.createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
