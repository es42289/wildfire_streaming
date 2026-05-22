# Component Methods — Polygon Watch Areas

## Frontend Components

### PolygonDrawTool

```typescript
interface PolygonDrawToolProps {
  map: maplibregl.Map;
  active: boolean;
  onComplete: (geometry: GeoJSON.Polygon) => void;
  onCancel: () => void;
}
```

| Method | Purpose | Input | Output |
|---|---|---|---|
| `startDrawing()` | Activate drawing mode, set cursor to crosshair | — | void |
| `addVertex(lngLat)` | Add vertex to polygon, update preview | MapLibre LngLat | void |
| `closePolygon()` | Close polygon, validate min 3 vertices, fire onComplete | — | void |
| `cancelDrawing()` | Clear all vertices, reset state, fire onCancel | — | void |
| `resetPreview()` | Clear map sources/layers for drawing preview | — | void |

### useFileParser (hook)

```typescript
interface ParseResult {
  polygons: GeoJSON.Polygon[];
  errors: string[];
  fileName: string;
}

function useFileParser(): {
  parse: (file: File) => Promise<ParseResult>;
  parsing: boolean;
}
```

| Method | Purpose | Input | Output |
|---|---|---|---|
| `parse(file)` | Parse geospatial file to GeoJSON polygons | File object | Promise<ParseResult> |
| `parseGeoJSON(text)` | Parse GeoJSON string, extract polygons | string | Polygon[] |
| `parseKML(text)` | Parse KML via @tmcw/togeojson, extract polygons | string | Polygon[] |
| `parseShapefile(arrayBuffer)` | Parse .zip shapefile via shapefile package | ArrayBuffer | Promise<Polygon[]> |
| `validatePolygonArea(polygon)` | Check polygon area <= 1 sq mi | GeoJSON.Polygon | { valid: boolean; areaSqMi: number } |

### AreaWatchTab

```typescript
interface AreaWatchTabProps {
  onDrawOnMap: () => void;
  drawnPolygon: GeoJSON.Polygon | null;
  onPolygonsChange: (polygons: GeoJSON.Polygon[]) => void;
  onPreviewPolygons: (fc: GeoJSON.FeatureCollection | null) => void;
}
```

| Method | Purpose | Input | Output |
|---|---|---|---|
| `handleFileUpload(file)` | Trigger file parsing, update polygon list | File | void |
| `handleRemovePolygon(index)` | Remove polygon from list by index | number | void |
| `handleSubmit()` | Validate form, POST to API, handle response | — | void |

### WatchLocationModal (modified)

| New Prop | Type | Purpose |
|---|---|---|
| `activeTab` | `"point" \| "area"` | Internal state for tab selection |
| `onDrawPolygon` | `() => void` | Callback to activate polygon drawing on map |
| `drawnPolygon` | `GeoJSON.Polygon \| null` | Polygon received from map drawing |
| `onWatchPolygonsPreview` | `(fc: GeoJSON.FeatureCollection \| null) => void` | Update polygon preview on map |

### LiveMap (modified)

| New Prop | Type | Purpose |
|---|---|---|
| `polygonDrawMode` | `boolean` | Whether polygon drawing is active |
| `onPolygonDrawComplete` | `(geom: GeoJSON.Polygon) => void` | Callback when polygon drawing finishes |
| `watchPolygons` | `GeoJSON.FeatureCollection \| null` | Saved/preview polygon overlays to display |

---

## Backend Components

### check_alerts/geo_utils.py (new)

| Function | Purpose | Input | Output |
|---|---|---|---|
| `point_in_polygon(lat, lon, polygon_coords)` | Ray casting point-in-polygon test | float, float, list[list[tuple]] | bool |
| `point_in_any_polygon(lat, lon, geometry_json)` | Test point against Polygon or MultiPolygon GeoJSON | float, float, str (JSON) | bool |
| `polygon_area_sq_miles(polygon_coords)` | Calculate polygon area using shoelace formula + lat correction | list[tuple] | float |
| `validate_geometry(geometry_json)` | Validate GeoJSON is Polygon or MultiPolygon with valid coordinates | str (JSON) | tuple[bool, str] |

### CreateWatchLocation Lambda (modified)

| New/Modified | Purpose |
|---|---|
| Accept `watch_type` in request body | Distinguish point vs polygon |
| Accept `geometry` in request body | GeoJSON geometry for polygon types |
| `_validate_polygon(geometry)` | Validate geometry type, coordinate validity, area limit |
| `_compute_centroid(geometry)` | Compute centroid of polygon(s) for lat/lon fields |
| Backward compat: default `watch_type` to `"point"` | Existing clients unaffected |

### CheckAlerts Lambda (modified)

| New/Modified | Purpose |
|---|---|
| Import `point_in_any_polygon` from geo_utils | Point-in-polygon checking |
| Branch on `watch_type` in alert loop | Use haversine for point, PIP for polygon |
| `_send_polygon_alert_email(location, hotspot_list)` | Polygon-specific email template ("within area") |

### ManageWatchLocation Lambda (modified)

| Change | Purpose |
|---|---|
| Include `geometry` and `watch_type` in GET response | Allow frontend to display saved polygon overlays |
