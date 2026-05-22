# Code Generation Plan — polygon-watch-areas

This plan is the single source of truth for Code Generation of the polygon-watch-areas unit.

## Unit Context

- **Unit**: polygon-watch-areas (single unit — all polygon watch area functionality)
- **Project Type**: Brownfield
- **Workspace Root**: `C:\Users\es422\Documents\personal\projects\wildfire\wildfire_streaming`
- **Dependencies**: No external unit dependencies (self-contained feature addition)
- **Requirements**: FR-1 through FR-12, NFR-1 through NFR-4

## Code Locations

- **Frontend application code**: `frontend/app/` (existing Next.js structure)
- **Backend application code**: `backend/lambdas/` (existing Lambda structure)
- **Documentation summaries**: `aidlc-docs/construction/polygon-watch-areas/code/`

## Dependencies to Install

- `shapefile` — Parse .shp/.dbf from Shapefile .zip bundles
- `@tmcw/togeojson` — Convert KML to GeoJSON
- `jszip` — Extract .zip files for Shapefile parsing
- `@turf/boolean-point-in-polygon` — NOT used (custom implementation per design)
- `fast-check` — Property-based testing framework (devDependency)

Backend: No new pip packages (Python stdlib only).

---

## Plan Steps

### Step 1: Install frontend npm dependencies
- [x] Install `shapefile`, `@tmcw/togeojson`, `jszip` as dependencies in `frontend/`
- [x] Install `fast-check` as devDependency in `frontend/`
- **Rationale**: Required by useFileParser hook (FR-2) and PBT tests (NFR-4)

### Step 2: Create geometry utility functions (frontend)
- [x] Create `frontend/app/utils/geometry.ts`
- [x] Implement `polygonAreaSqMi(coords)` — shoelace formula with latitude correction (business-logic-model.md §2)
- [x] Implement `isSelfIntersecting(coords)` — O(n^2) edge crossing check (business-logic-model.md §4)
- [x] Implement `edgesIntersect(a1, a2, b1, b2)` — segment intersection via orientation test
- [x] Implement `autoCloseRing(coords)` — ensure first/last coordinate match
- [x] Implement `validateCoordinateRanges(coords)` — lon [-180,180], lat [-90,90] (BR-V4)
- [x] Implement `computeCentroid(coords)` — average of vertices
- **References**: FR-5, BR-V1, BR-V3, BR-V4, frontend-components.md §useFileParser

### Step 3: Create geometry utility tests (frontend PBT)
- [x] Create `frontend/app/utils/__tests__/geometry.test.ts`
- [x] PBT: `polygonAreaSqMi` — area is always non-negative (PBT-03 Invariant)
- [x] PBT: `polygonAreaSqMi` — area invariant to vertex starting position (ring rotation) (PBT-03 Invariant)
- [x] PBT: `polygonAreaSqMi` — area invariant to ring direction CW/CCW (PBT-03 Invariant)
- [x] PBT: `polygonAreaSqMi` — for rectangles, area matches width * height in miles (PBT-05 Oracle)
- [x] PBT: `isSelfIntersecting` — convex polygon is never self-intersecting (PBT-03 Invariant)
- [x] PBT: `autoCloseRing` — closing an already-closed ring yields same ring (PBT-04 Idempotence)
- [x] PBT: Round-trip: `JSON.parse(JSON.stringify(polygon)) == polygon` (PBT-02)
- **References**: NFR-4, domain-entities.md §Testable Properties

### Step 4: Create useFileParser hook
- [x] Create `frontend/app/hooks/useFileParser.ts`
- [x] Implement `ParseResult` and `ParsedPolygon` interfaces (frontend-components.md §useFileParser)
- [x] Implement GeoJSON parsing: `JSON.parse` + extract Polygon/MultiPolygon geometries (business-logic-model.md §3.1)
- [x] Implement KML parsing: `@tmcw/togeojson` kml() -> extract polygons (business-logic-model.md §3.2)
- [x] Implement Shapefile parsing: `jszip` + `shapefile` -> extract polygons (business-logic-model.md §3.3)
- [x] Implement per-polygon validation: min vertices, ring closure, self-intersection, area <= 1 sq mi, coordinate ranges (business-logic-model.md §3.4)
- [x] Return `ParseResult` with valid/invalid polygons and per-polygon errors
- **References**: FR-2, BR-V1 through BR-V6, BR-F1 through BR-F3

### Step 5: Create AreaWatchTab component
- [x] Create `frontend/app/components/AreaWatchTab.tsx`
- [x] Implement `AreaWatchTabProps` interface (frontend-components.md §AreaWatchTab)
- [x] Implement file drop zone with drag-and-drop support (data-testid: `area-watch-file-dropzone`)
- [x] Implement file picker trigger on click (data-testid: `area-watch-file-input`)
- [x] Implement "Draw on Map" button (data-testid: `area-watch-draw-btn`)
- [x] Implement polygon list display with index, area, source, remove button (data-testid: `area-watch-polygon-list`)
- [x] Implement per-polygon remove button (data-testid: `area-watch-polygon-remove-{index}`)
- [x] Implement name input (data-testid: `area-watch-name-input`)
- [x] Implement email input (data-testid: `area-watch-email-input`)
- [x] Implement submit button "Create Watch Area" (data-testid: `area-watch-submit-btn`)
- [x] Implement submit handler: validate name/polygons/email, build Polygon or MultiPolygon geometry, POST to `/alerts/watch` with `watch_type: "polygon"` (business-rules.md §BR-W1)
- [x] Implement success state: show verification email confirmation
- [x] Implement error display for validation and API errors
- **References**: FR-1, FR-4, FR-11, BR-D1, frontend-components.md §AreaWatchTab

### Step 6: Create PolygonDrawTool component
- [x] Create `frontend/app/components/PolygonDrawTool.tsx`
- [x] Implement drawing state machine: IDLE → DRAWING → EDITING → IDLE (frontend-components.md §PolygonDrawTool)
- [x] DRAWING mode: click to place vertices, add MapLibre sources/layers for vertex markers (`draw-vertices`), edge lines (`draw-edges`), preview line (`draw-preview`) (frontend-components.md §Map Sources and Layers)
- [x] Close polygon: click first vertex OR double-click (min 3 vertices) → transition to EDITING
- [x] EDITING mode: filled polygon display, draggable vertex markers
- [x] Implement vertex drag via MapLibre mousedown/mousemove/mouseup on vertex layer
- [x] Implement Confirm button: validate area <= 1 sq mi + no self-intersection → fire `onComplete` callback (BR-D2)
- [x] Implement Cancel button: discard polygon → fire `onCancel` callback
- [x] Implement floating toolbar with Confirm/Cancel buttons and live area display (data-testid: `polygon-draw-toolbar`)
- [x] Clean up all map sources/layers on unmount or cancel
- **References**: FR-3, BR-D1, BR-D2, frontend-components.md §PolygonDrawTool

### Step 7: Modify WatchLocationModal — add tab system
- [x] Modify `frontend/app/components/WatchLocationModal.tsx`
- [x] Add `activeTab` state: `"point" | "area"` defaulting to `"point"`
- [x] Area tab state managed within AreaWatchTab component (independent per design)
- [x] Add tab bar rendering: [Point] [Area] buttons (data-testid: `watch-modal-tab-point`, `watch-modal-tab-area`)
- [x] Wrap existing point form in conditional render (`activeTab === "point"`)
- [x] Render `AreaWatchTab` when `activeTab === "area"`
- [x] On modal close: reset both tabs' state
- [x] Add new props: `onDrawPolygon`, `drawnPolygon`, `onWatchPolygonsPreview`
- [x] Pass callbacks to AreaWatchTab for draw-on-map and polygon preview
- **References**: FR-1, FR-11, frontend-components.md §WatchLocationModal

### Step 8: Modify WatchLocationModal CSS — tab and area styles
- [x] Modify `frontend/app/components/WatchLocationModal.module.css`
- [x] Add `.tabBar` — flex container for tab buttons
- [x] Add `.tab` and `.tabActive` — tab button styles (matching dark theme)
- [x] Add `.dropZone` — file drop zone with dashed border
- [x] Add `.dropZoneActive` — drag-over highlight state
- [x] Add `.polygonList` — polygon list container
- [x] Add `.polygonItem` — individual polygon row with flex layout
- [x] Add `.removeBtn` — polygon remove button
- [x] Add `.divider` — "or" divider between upload and draw
- [x] Add `.drawBtn` — "Draw on Map" button style
- **References**: frontend-components.md §AreaWatchTab UI Layout

### Step 9: Modify LiveMap — polygon drawing and display layers
- [x] Modify `frontend/app/components/LiveMap.tsx`
- [x] Add new props to `LiveMapProps`: `polygonDrawMode`, `onPolygonDrawComplete`, `onPolygonDrawCancel`, `previewPolygons`
- [x] Import and integrate `PolygonDrawTool` — activate when `polygonDrawMode` is true
- [x] Reuse existing `watch-location` source for polygon preview (simpler than separate source — same styling)
- [x] Add effect to update `watch-location` source with preview polygon FeatureCollection during area creation
- [x] Add effect to switch between watchMarker and previewPolygons based on active mode
- **References**: FR-9, frontend-components.md §LiveMap

### Step 10: Modify page.tsx — orchestrate polygon drawing state
- [x] Modify `frontend/app/page.tsx`
- [x] Add `polygonDrawMode` state (boolean)
- [x] Add `drawnPolygon` state (`GeoJSON.Polygon | null`)
- [x] Add `previewPolygons` state (`GeoJSON.FeatureCollection | null`)
- [x] Implement `handleDrawOnMap` callback: hide modal, set `polygonDrawMode = true`
- [x] Implement `handlePolygonDrawComplete` callback: store polygon, set `polygonDrawMode = false`, reopen modal
- [x] Implement `handlePolygonDrawCancel` callback: set `polygonDrawMode = false`, reopen modal
- [x] Implement `handlePreviewPolygons` callback: set preview polygons for map display
- [x] Wire new props to `LiveMap` and `WatchLocationModal`
- [x] Add polygon draw mode banner (similar to existing pickBanner)
- **References**: frontend-components.md §LiveMap, component-dependency.md §Frontend Communication

### Step 11: Create backend geo_utils.py
- [x] Create `backend/lambdas/check_alerts/geo_utils.py`
- [x] Implement `point_in_polygon(lat, lon, polygon_coords)` — ray casting with boundary inclusion (business-logic-model.md §1)
- [x] Implement boundary check: edge proximity < epsilon (~1e-9 degrees)
- [x] Implement hole handling: inside exterior AND outside all interior rings
- [x] Implement `point_in_any_polygon(lat, lon, geometry)` — handle Polygon and MultiPolygon types (business-logic-model.md §1.3)
- [x] Implement `polygon_area_sq_miles(polygon_coords)` — shoelace + lat correction (business-logic-model.md §2)
- [x] Implement `validate_geometry(geometry)` — type check, coordinate ranges, min vertices, ring closure, area limit (business-logic-model.md §7 Server-Side Validation)
- [x] Implement `compute_centroid(polygon_coords)` — average of exterior ring vertices
- **References**: FR-7, BR-A1, BR-V1 through BR-V5

### Step 12: Create backend geo_utils tests (PBT)
- [x] Create `backend/lambdas/check_alerts/test_geo_utils.py`
- [x] PBT: `point_in_polygon` — all vertices of a polygon are inside that polygon (PBT-03 Invariant)
- [x] PBT: `point_in_polygon` — points far outside bounding box are always outside (PBT-03 Invariant)
- [x] PBT: `point_in_polygon` — for axis-aligned rectangles, PIP matches simple bounds check (PBT-05 Oracle)
- [x] PBT: `polygon_area_sq_miles` — area is always non-negative (PBT-03 Invariant)
- [x] PBT: `polygon_area_sq_miles` — area invariant to vertex starting position (PBT-03 Invariant)
- [x] PBT: `polygon_area_sq_miles` — area invariant to ring direction (PBT-03 Invariant)
- [x] PBT: `polygon_area_sq_miles` — for rectangles, area matches width * height (PBT-05 Oracle)
- [x] PBT: `validate_geometry` — validating a valid polygon twice yields same result (PBT-04 Idempotence)
- [x] Install `hypothesis` as test dependency
- **References**: NFR-4, domain-entities.md §Testable Properties

### Step 13: Modify CreateWatchLocation Lambda
- [x] Modify `backend/lambdas/create_watch_location/handler.py`
- [x] Inlined validation functions (Lambda independence — consistent with project pattern)
- [x] Accept `watch_type` field from request body (default to `"point"` for backward compat — BR-W1)
- [x] Branch validation: if `watch_type == "polygon"` → validate `geometry` field; else → existing point validation
- [x] For polygon: validate geometry (type, coordinates, area limit), compute centroid for lat/lon, skip radius_miles
- [x] Store additional fields: `watch_type`, `geometry` (as JSON string) (FR-6, BR-W3)
- [x] Update verification email to show location name only (no coordinates/radius) for polygon type (BR-W4)
- [x] Maintain backward compatibility: requests without `watch_type` treated as `"point"` (BR-W1)
- **References**: FR-12, BR-W1 through BR-W4

### Step 14: Modify CheckAlerts Lambda
- [x] Modify `backend/lambdas/check_alerts/handler.py`
- [x] Import `point_in_any_polygon` from `geo_utils`
- [x] In alert loop: branch on `watch_type` — "point" uses existing haversine, "polygon" uses PIP (FR-7)
- [x] For polygon locations: load geometry, test each hotspot via `point_in_any_polygon`
- [x] Handle dedup identically (location_id, hotspot_id key — BR-A2)
- [x] For polygon alerts: omit distance_miles, set placeholder for email template
- [x] Create `_send_polygon_alert_email(location, hotspot_list)` — "within area" template (BR-A3)
- [x] Handle `watch_type` missing (treat as "point" — backward compat)
- **References**: FR-7, FR-8, BR-A1 through BR-A3

### Step 15: Modify ManageWatchLocation Lambda
- [x] Verified `backend/lambdas/manage_watch_location/handler.py` — GET response returns full DynamoDB item directly, so `geometry` and `watch_type` fields are automatically included. No code change needed.
- **References**: FR-9 (frontend needs geometry to display saved polygons)

### Step 16: Create code documentation summaries
- [x] Create `aidlc-docs/construction/polygon-watch-areas/code/frontend-summary.md`
- [x] Create `aidlc-docs/construction/polygon-watch-areas/code/backend-summary.md`
- [x] Create `aidlc-docs/construction/polygon-watch-areas/code/test-summary.md`
- [x] Document all created/modified files with brief descriptions
- [x] Document test coverage and PBT property mapping

---

## File Summary

### New Files (8)
| # | File | Purpose |
|---|---|---|
| 1 | `frontend/app/utils/geometry.ts` | Shared geometry utilities (area, self-intersection, ring closure) |
| 2 | `frontend/app/utils/__tests__/geometry.test.ts` | PBT tests for geometry utilities |
| 3 | `frontend/app/hooks/useFileParser.ts` | Hook for parsing GeoJSON/KML/Shapefile uploads |
| 4 | `frontend/app/components/AreaWatchTab.tsx` | Area tab UI component |
| 5 | `frontend/app/components/PolygonDrawTool.tsx` | MapLibre polygon drawing tool |
| 6 | `backend/lambdas/check_alerts/geo_utils.py` | Python geometry utilities (PIP, area, validation) |
| 7 | `backend/lambdas/check_alerts/test_geo_utils.py` | PBT tests for Python geometry utilities |
| 8 | Documentation summaries (3 files) | Code documentation in aidlc-docs |

### Modified Files (5)
| # | File | Changes |
|---|---|---|
| 1 | `frontend/package.json` | Add shapefile, @tmcw/togeojson, jszip, fast-check deps |
| 2 | `frontend/app/components/WatchLocationModal.tsx` | Add tab system, area tab state, new props |
| 3 | `frontend/app/components/WatchLocationModal.module.css` | Add tab and area-specific styles |
| 4 | `frontend/app/components/LiveMap.tsx` | Add polygon drawing integration and display layers |
| 5 | `frontend/app/page.tsx` | Add polygon draw mode orchestration state |
| 6 | `backend/lambdas/create_watch_location/handler.py` | Accept watch_type + geometry, polygon validation |
| 7 | `backend/lambdas/check_alerts/handler.py` | Point-in-polygon alert checking, polygon email template |
| 8 | `backend/lambdas/manage_watch_location/handler.py` | Verify geometry/watch_type in GET response |

### Total: 16 steps, 8 new files, 8 modified files
