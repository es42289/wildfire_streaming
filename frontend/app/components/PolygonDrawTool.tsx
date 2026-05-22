"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import {
  polygonAreaSqMi,
  isSelfIntersecting,
  type Coord,
} from "../utils/geometry";

interface PolygonDrawToolProps {
  map: maplibregl.Map;
  active: boolean;
  onComplete: (geometry: GeoJSON.Polygon) => void;
  onCancel: () => void;
  onError?: (msg: string) => void;
}

const EMPTY_FC: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
const CLOSE_THRESHOLD_PX = 12;

export default function PolygonDrawTool({
  map,
  active,
  onComplete,
  onCancel,
  onError,
}: PolygonDrawToolProps) {
  const onCompleteRef = useRef(onComplete);
  const onCancelRef = useRef(onCancel);
  const onErrorRef = useRef(onError);
  const sessionRef = useRef<{ vertices: Coord[]; teardown: (() => void) | null }>({
    vertices: [],
    teardown: null,
  });
  onCompleteRef.current = onComplete;
  onCancelRef.current = onCancel;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!active) {
      if (sessionRef.current.teardown) {
        sessionRef.current.teardown();
        sessionRef.current.teardown = null;
      }
      return;
    }

    // Already set up for this session — don't re-init
    if (sessionRef.current.teardown) return;

    const verts: Coord[] = [];
    sessionRef.current.vertices = verts;

    // --- Add map sources/layers ---
    const layerIds = ["draw-vertices-layer", "draw-first-vertex", "draw-edges-layer", "draw-preview-layer", "draw-fill-layer"];
    const sourceIds = ["draw-vertices", "draw-edges", "draw-preview", "draw-fill"];

    if (!map.getSource("draw-vertices")) {
      map.addSource("draw-vertices", { type: "geojson", data: EMPTY_FC });
      map.addLayer({
        id: "draw-vertices-layer", type: "circle", source: "draw-vertices",
        filter: ["!=", ["get", "isFirst"], true],
        paint: { "circle-radius": 6, "circle-color": "#00e5ff", "circle-stroke-width": 2, "circle-stroke-color": "#fff" },
      });
      map.addLayer({
        id: "draw-first-vertex", type: "circle", source: "draw-vertices",
        filter: ["==", ["get", "isFirst"], true],
        paint: { "circle-radius": 10, "circle-color": "#00e5ff", "circle-stroke-width": 3, "circle-stroke-color": "#fff" },
      });
    }
    if (!map.getSource("draw-edges")) {
      map.addSource("draw-edges", { type: "geojson", data: EMPTY_FC });
      map.addLayer({ id: "draw-edges-layer", type: "line", source: "draw-edges", paint: { "line-color": "#00e5ff", "line-width": 2 } });
    }
    if (!map.getSource("draw-preview")) {
      map.addSource("draw-preview", { type: "geojson", data: EMPTY_FC });
      map.addLayer({ id: "draw-preview-layer", type: "line", source: "draw-preview", paint: { "line-color": "#00e5ff", "line-width": 2, "line-dasharray": [4, 3] } });
    }
    if (!map.getSource("draw-fill")) {
      map.addSource("draw-fill", { type: "geojson", data: EMPTY_FC });
      map.addLayer({ id: "draw-fill-layer", type: "fill", source: "draw-fill", paint: { "fill-color": "#00e5ff", "fill-opacity": 0.15 } });
    }

    map.doubleClickZoom.disable();
    map.getCanvas().style.cursor = "crosshair";

    // --- Helper: set GeoJSON on a source ---
    function setSource(id: string, data: GeoJSON.FeatureCollection) {
      const src = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
      src?.setData(data);
    }

    function redraw() {
      setSource("draw-vertices", {
        type: "FeatureCollection",
        features: verts.map((v, i) => ({
          type: "Feature" as const,
          geometry: { type: "Point" as const, coordinates: v },
          properties: { index: i, isFirst: i === 0 },
        })),
      });
      setSource("draw-edges", verts.length < 2 ? EMPTY_FC : {
        type: "FeatureCollection",
        features: [{ type: "Feature", geometry: { type: "LineString", coordinates: verts }, properties: {} }],
      });
      setSource("draw-fill", verts.length < 3 ? EMPTY_FC : {
        type: "FeatureCollection",
        features: [{ type: "Feature", geometry: { type: "Polygon", coordinates: [[...verts, verts[0]]] }, properties: {} }],
      });
    }

    function teardown() {
      map.off("click", handleClick);
      map.off("mousemove", handleMouseMove);
      window.removeEventListener("keydown", handleKeyDown);
      for (const id of layerIds) { if (map.getLayer(id)) map.removeLayer(id); }
      for (const id of sourceIds) { if (map.getSource(id)) map.removeSource(id); }
      map.doubleClickZoom.enable();
      map.getCanvas().style.cursor = "";
      sessionRef.current.vertices = [];
      sessionRef.current.teardown = null;
    }

    function finishDrawing() {
      if (verts.length < 3) { onErrorRef.current?.("Place at least 3 vertices"); return; }
      const ring: Coord[] = [...verts, verts[0]];
      if (isSelfIntersecting(ring)) { onErrorRef.current?.("Polygon is self-intersecting"); return; }
      const area = polygonAreaSqMi(ring);
      if (area > 1.0) { onErrorRef.current?.(`Area too large (${area.toFixed(2)} sq mi). Max is 1 sq mi.`); return; }
      const geometry: GeoJSON.Polygon = { type: "Polygon", coordinates: [ring] };
      teardown();
      onCompleteRef.current(geometry);
    }

    function handleClick(e: maplibregl.MapMouseEvent) {
      if (verts.length >= 3) {
        const firstPx = map.project(new maplibregl.LngLat(verts[0][0], verts[0][1]));
        const dist = Math.sqrt((firstPx.x - e.point.x) ** 2 + (firstPx.y - e.point.y) ** 2);
        if (dist < CLOSE_THRESHOLD_PX) {
          finishDrawing();
          return;
        }
      }
      verts.push([e.lngLat.lng, e.lngLat.lat]);
      redraw();
    }

    function handleMouseMove(e: maplibregl.MapMouseEvent) {
      if (verts.length === 0) { setSource("draw-preview", EMPTY_FC); return; }
      setSource("draw-preview", {
        type: "FeatureCollection",
        features: [{ type: "Feature", geometry: { type: "LineString", coordinates: [verts[verts.length - 1], [e.lngLat.lng, e.lngLat.lat]] }, properties: {} }],
      });
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Enter") finishDrawing();
      else if (e.key === "Escape") { teardown(); onCancelRef.current(); }
    }

    map.on("click", handleClick);
    map.on("mousemove", handleMouseMove);
    window.addEventListener("keydown", handleKeyDown);
    sessionRef.current.teardown = teardown;

    // Only clean up when active changes to false (handled above)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, map]);

  return null;
}
