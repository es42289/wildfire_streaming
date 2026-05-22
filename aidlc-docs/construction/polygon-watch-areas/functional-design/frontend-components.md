# Frontend Components — polygon-watch-areas

## WatchLocationModal (modified)

### State
```typescript
// Tab state
activeTab: "point" | "area"

// Point tab state (existing, unchanged)
name: string, address: string, lat: string, lon: string,
radius: number, email: string, error: string,
state: "idle" | "loading" | "success", searching: boolean

// Area tab state (new, independent — BR-D1, Q5:A)
areaName: string
areaEmail: string
polygons: ParsedPolygon[]
areaError: string
areaState: "idle" | "loading" | "success"
```

### User Interaction Flow
1. Modal opens with tab bar: **[Point] [Area]**
2. Switching tabs preserves both tabs' state
3. Each tab has its own name, email, error, and submit state
4. On modal close: both tabs reset

### Tab Bar Rendering
```
+----------------------------------------------------+
| [Point]  [Area]                              [X]   |
+----------------------------------------------------+
| (active tab content)                               |
+----------------------------------------------------+
```

## AreaWatchTab (new)

### Props
```typescript
interface AreaWatchTabProps {
  onDrawOnMap: () => void;
  drawnPolygon: GeoJSON.Polygon | null;
  onPreviewPolygons: (fc: GeoJSON.FeatureCollection | null) => void;
}
```

### UI Layout
```
+----------------------------------------------------+
| Location Name                                      |
| [___________________________]                      |
|                                                    |
| Define Area                                        |
| +------------------------------------------------+ |
| |  Drop a file here or click to browse           | |
| |  Supports: .geojson, .kml, .zip (shapefile)   | |
| +------------------------------------------------+ |
|                                                    |
|  --- or ---                                        |
|                                                    |
| [Draw on Map]                                      |
|                                                    |
| Polygons (2):                                      |
| +----------------------------------------------+  |
| | Polygon 1 — 0.42 sq mi              [Remove] |  |
| | Polygon 2 — 0.18 sq mi              [Remove] |  |
| +----------------------------------------------+  |
|                                                    |
| Email                                              |
| [___________________________]                      |
|                                                    |
| [Create Watch Area]                                |
+----------------------------------------------------+
```

### File Upload Behavior
1. User drops file or clicks drop zone -> file picker opens
2. File selected -> useFileParser.parse(file) called
3. Loading indicator shown during parsing
4. On success: polygons added to list, previewed on map
5. On partial success: valid polygons kept, errors shown per invalid polygon
6. On failure: error message displayed
7. Uploading a new file replaces previous upload polygons (drawn polygon kept separately)

### Polygon List Management
- Each polygon shows: index, area in sq mi, source (drawn/uploaded), remove button
- Remove button deletes that polygon from list and updates map preview
- Drawn polygon and uploaded polygons coexist in the list

### Submit Behavior
1. Validate name (required, max 100)
2. Validate polygons list is non-empty
3. Validate email (required, valid format)
4. Build geometry: if 1 polygon -> Polygon type; if multiple -> MultiPolygon type
5. POST to `/alerts/watch` with `watch_type: "polygon"`, `geometry`, `name`, `email`
6. On success: show verification email confirmation (same as point tab)
7. On error: display error message

## PolygonDrawTool (new)

### Integration with LiveMap
- Activated via `polygonDrawMode` prop on LiveMap
- Uses MapLibre sources and layers for visualization
- All interaction handled via map event listeners

### Map Sources and Layers (drawing mode)
- Source `draw-vertices`: GeoJSON FeatureCollection of Point features (vertices)
- Layer `draw-vertices-layer`: Circle markers for vertices (cyan, radius 6)
- Layer `draw-first-vertex`: Larger circle for first vertex (close target)
- Source `draw-edges`: GeoJSON LineString of placed edges
- Layer `draw-edges-layer`: Solid line connecting placed vertices
- Source `draw-preview`: GeoJSON LineString from last vertex to cursor
- Layer `draw-preview-layer`: Dashed line following cursor

### Drawing State Machine
```
IDLE -> DRAWING (on first click)
DRAWING -> DRAWING (on subsequent clicks, adds vertex)
DRAWING -> EDITING (on close: click first vertex OR double-click, if >= 3 vertices)
EDITING -> EDITING (on vertex drag)
EDITING -> IDLE (on confirm or cancel)
```

### Editing Mode
- Polygon displayed as filled polygon (semi-transparent) with vertex markers
- Vertex markers are draggable (MapLibre drag events)
- On drag end: update polygon coordinates, re-render
- Confirm button: validate (area, self-intersection) -> if valid, return polygon via onComplete
- Cancel button: discard polygon, fire onCancel
- If validation fails on confirm: show error toast/banner, remain in editing mode

### Toolbar (editing mode)
```
+---------------------------------------------------+
| [Confirm]  [Cancel]           Area: 0.42 sq mi    |
+---------------------------------------------------+
```
- Positioned as a floating bar over the map (similar to existing pick banner)
- Shows live area calculation as vertices are dragged

## LiveMap (modified) — New Layers

### Saved Polygon Watch Areas
- Source `watch-polygons`: GeoJSON FeatureCollection of saved polygon watch areas
- Layer `watch-polygons-fill`: Fill layer, same styling as `watch-location-fill` (#4fc3f7, opacity 0.12)
- Layer `watch-polygons-line`: Line layer, same styling as `watch-location-line` (#4fc3f7, dashed)
- Data fed via `watchPolygons` prop

### Preview Polygons (during creation)
- Reuse `watch-location` source (existing) to display polygon preview
- When Area tab has polygons: set source data to FeatureCollection of those polygons
- When no polygons: set to EMPTY_FC

## useFileParser Hook (new)

### API
```typescript
function useFileParser(): {
  parse: (file: File) => Promise<ParseResult>;
  parsing: boolean;
}

interface ParseResult {
  polygons: ParsedPolygon[];
  errors: string[];
  fileName: string;
}

interface ParsedPolygon {
  geometry: GeoJSON.Polygon;
  areaSqMi: number;
  valid: boolean;
  error: string | null;
  source: "drawn" | "uploaded";
}
```

### Parsing Flow
1. Read file as text (GeoJSON, KML) or ArrayBuffer (Shapefile .zip)
2. Detect format by extension
3. Parse to GeoJSON features
4. Extract Polygon geometries (flatten MultiPolygon)
5. For each polygon:
   a. Validate coordinate ranges
   b. Auto-close ring if needed
   c. Check self-intersection -> mark invalid if found
   d. Calculate area -> mark invalid if > 1 sq mi
6. Return all polygons with validity status and errors

### Area Calculation (client-side)
```typescript
function polygonAreaSqMi(coords: [number, number][]): number {
  // Shoelace formula with latitude correction
  // coords are [lon, lat] pairs (GeoJSON convention)
  let area = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    area += coords[i][0] * coords[i + 1][1];
    area -= coords[i + 1][0] * coords[i][1];
  }
  area = Math.abs(area) / 2; // in square degrees
  const midLat = coords.reduce((s, c) => s + c[1], 0) / coords.length;
  const sqKm = area * (111.32 ** 2) * Math.cos(midLat * Math.PI / 180);
  return sqKm / 2.58999;
}
```

### Self-Intersection Check (client-side)
```typescript
function isSelfIntersecting(coords: [number, number][]): boolean {
  // O(n^2) edge crossing check — acceptable for small polygons
  for (let i = 0; i < coords.length - 1; i++) {
    for (let j = i + 2; j < coords.length - 1; j++) {
      if (i === 0 && j === coords.length - 2) continue; // skip first-last edge pair
      if (edgesIntersect(coords[i], coords[i+1], coords[j], coords[j+1])) {
        return true;
      }
    }
  }
  return false;
}
```
