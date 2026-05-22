# Application Design — Polygon Watch Areas (Consolidated)

## Overview

This feature adds polygon-based watch areas as an alternative to the existing point+radius watch locations. It introduces 3 new frontend components, modifies 3 existing frontend components, adds 1 new backend module, and modifies 3 existing backend Lambdas.

## Architecture Summary

```
+-------------------------------------------------------------------+
| Frontend (Next.js / React)                                        |
|                                                                   |
|  page.tsx (orchestrator)                                          |
|    |                                                              |
|    +-- LiveMap.tsx (modified)                                     |
|    |     +-- PolygonDrawTool.tsx (NEW)                            |
|    |     +-- watch-polygon-fill/line layers (NEW)                 |
|    |                                                              |
|    +-- WatchLocationModal.tsx (modified)                          |
|          +-- [Point tab] (existing, unchanged)                    |
|          +-- [Area tab] (NEW)                                     |
|                +-- useFileParser.ts hook (NEW)                    |
|                      +-- shapefile (npm)                          |
|                      +-- @tmcw/togeojson (npm)                    |
|                      +-- jszip (npm)                              |
+-------------------------------------------------------------------+
                            |
                     POST /alerts/watch
                     (extended for polygon)
                            |
+-------------------------------------------------------------------+
| Backend (AWS Lambda / Python 3.12)                                |
|                                                                   |
|  CreateWatchLocation (modified)                                   |
|    +-- accepts watch_type + geometry                              |
|    +-- validates polygon area                                     |
|    +-- stores geometry in WatchLocationsTable                     |
|                                                                   |
|  CheckAlerts (modified)                                           |
|    +-- check_alerts/geo_utils.py (NEW)                            |
|    |     +-- point_in_polygon (ray casting)                       |
|    |     +-- polygon_area_sq_miles                                |
|    +-- branches on watch_type for alert logic                     |
|    +-- polygon-specific email template                            |
|                                                                   |
|  ManageWatchLocation (modified)                                   |
|    +-- returns geometry + watch_type in GET response              |
+-------------------------------------------------------------------+
                            |
+-------------------------------------------------------------------+
| Data (DynamoDB — WatchLocationsTable)                             |
|                                                                   |
|  Existing fields: location_id, name, lat, lon, radius_miles,     |
|                   email, status, verified, verification_token...  |
|                                                                   |
|  New fields:      watch_type ("point" | "polygon")               |
|                   geometry (GeoJSON string)                       |
+-------------------------------------------------------------------+
```

## Design Decisions Summary

| Decision | Choice | Rationale |
|---|---|---|
| Polygon drawing | Custom lightweight tool (MapLibre native) | Only need freeform polygon; no dependency, full control |
| Shapefile parsing | `shapefile` npm (Mike Bostock) | Modern streaming parser, well-maintained |
| KML parsing | `@tmcw/togeojson` npm | Lightweight (~8KB), well-maintained |
| Backend PIP location | Self-contained `check_alerts/geo_utils.py` | Matches project's independent Lambda pattern |
| Tab state | Independent per tab | Switching tabs preserves form data |
| Area validation | Client-side | Immediate UX feedback |
| DynamoDB storage | New `geometry` + `watch_type` fields | Backward compatible, no migration |

## New npm Dependencies
- `shapefile` — Shapefile parsing
- `@tmcw/togeojson` — KML to GeoJSON conversion
- `jszip` — .zip extraction for Shapefile bundles

## No New Backend Dependencies
All Python changes use stdlib only (math module).

## No Infrastructure Changes
DynamoDB is schemaless — new fields require no SAM template changes.

## Detailed Artifacts
- [components.md](components.md) — Full component definitions
- [component-methods.md](component-methods.md) — Method signatures and interfaces
- [services.md](services.md) — Service interactions and data flows
- [component-dependency.md](component-dependency.md) — Dependency matrix and communication patterns
