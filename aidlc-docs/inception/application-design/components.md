# Components — Polygon Watch Areas

## New Frontend Components

### 1. PolygonDrawTool (new)
- **Location**: `frontend/app/components/PolygonDrawTool.tsx`
- **Purpose**: Custom lightweight polygon drawing tool using MapLibre native event handlers
- **Responsibilities**:
  - Manage drawing state (idle, drawing, complete)
  - Handle map click events to place vertices
  - Render vertex markers and edge lines as the user draws
  - Close polygon on first-vertex click or double-click
  - Provide cancel/reset capability
  - Output completed polygon as GeoJSON Polygon geometry
  - Enforce visual feedback (crosshair cursor, dashed preview line)
- **Design Decision**: Custom tool chosen over library (Q1: B) — only freeform polygon needed, no dependency, full control

### 2. FileUploadParser (new)
- **Location**: `frontend/app/hooks/useFileParser.ts` (custom hook)
- **Purpose**: Parse uploaded geospatial files into GeoJSON polygon geometries
- **Responsibilities**:
  - Accept file input (drag-drop or file picker)
  - Detect file type by extension (.geojson/.json, .kml, .zip)
  - Parse GeoJSON natively (JSON.parse + validation)
  - Parse KML using `@tmcw/togeojson` (Q3: A)
  - Parse Shapefile (.zip) using `shapefile` npm package (Q2: B)
  - Extract polygon geometries only (ignore points, lines)
  - Validate each polygon area against 1 sq mi limit (Q6: A — client-side)
  - Return array of GeoJSON Polygon geometries + error messages
- **Design Decision**: Implemented as a hook rather than component for reusability and separation of concerns

### 3. AreaWatchTab (new)
- **Location**: Inline within `WatchLocationModal.tsx` or extracted as `AreaWatchTab.tsx`
- **Purpose**: UI for the "Area" tab in the Watch Location modal
- **Responsibilities**:
  - Provide file upload interface (drop zone + file picker button)
  - Provide "Draw on Map" button to activate PolygonDrawTool
  - Display parsed polygon list with area info
  - Allow removing individual polygons from a multi-polygon upload
  - Show validation errors (area too large, invalid format, etc.)
  - Collect name + email (independent state from Point tab — Q5: A)
  - Submit polygon watch location via API

## Modified Frontend Components

### 4. WatchLocationModal (modified)
- **Location**: `frontend/app/components/WatchLocationModal.tsx`
- **Changes**:
  - Add tab switcher (Point | Area) at top of modal
  - Point tab contains existing form (unchanged)
  - Area tab contains AreaWatchTab
  - Each tab maintains independent state (Q5: A)
  - Reset both tabs on modal close
- **Interface Change**: New props for polygon drawing mode coordination

### 5. LiveMap (modified)
- **Location**: `frontend/app/components/LiveMap.tsx`
- **Changes**:
  - Add polygon drawing mode (activated from Area tab's "Draw on Map" button)
  - Add polygon preview source/layer (GeoJSON source for drawn/uploaded polygons)
  - Add saved polygon watch location overlay (persistent display)
  - New props: `polygonDrawMode`, `onPolygonDrawComplete`, `watchPolygons`
- **New Map Layers**:
  - `watch-polygon-fill` — fill layer for polygon watch areas
  - `watch-polygon-line` — outline layer for polygon watch areas

### 6. page.tsx (modified)
- **Location**: `frontend/app/page.tsx`
- **Changes**:
  - Add state for polygon draw mode
  - Add state for polygon watch area overlays
  - Wire polygon drawing callbacks between LiveMap and WatchLocationModal

## New Backend Components

### 7. check_alerts/geo_utils.py (new)
- **Location**: `backend/lambdas/check_alerts/geo_utils.py`
- **Purpose**: Geometry utilities for alert checking
- **Responsibilities**:
  - Point-in-polygon test (ray casting algorithm)
  - Polygon area calculation in square miles
  - GeoJSON geometry validation
- **Design Decision**: Self-contained in check_alerts (Q4: C) — consistent with project's independent Lambda pattern

## Modified Backend Components

### 8. CreateWatchLocation Lambda (modified)
- **Location**: `backend/lambdas/create_watch_location/handler.py`
- **Changes**:
  - Accept `watch_type` field ("point" or "polygon")
  - Accept `geometry` field (GeoJSON geometry object) for polygon types
  - Validate geometry is valid Polygon or MultiPolygon
  - Validate each polygon area <= 1 sq mi (server-side backup validation)
  - Store `watch_type` and `geometry` in WatchLocationsTable
  - For polygon types, compute centroid and store in lat/lon for informational purposes
  - Backward compatible: requests without `watch_type` default to "point"

### 9. CheckAlerts Lambda (modified)
- **Location**: `backend/lambdas/check_alerts/handler.py`
- **Changes**:
  - Import from new geo_utils.py
  - For `watch_type: "point"` — existing haversine logic (unchanged)
  - For `watch_type: "polygon"` — point-in-polygon test for each hotspot against each polygon in geometry
  - Adapt email template for polygon alerts ("within area" instead of distance)

### 10. ManageWatchLocation Lambda (modified)
- **Location**: `backend/lambdas/manage_watch_location/handler.py`
- **Changes**:
  - Return `geometry` and `watch_type` fields in GET response
  - No other changes needed
