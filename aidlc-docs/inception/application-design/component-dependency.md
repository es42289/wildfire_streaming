# Component Dependencies — Polygon Watch Areas

## Dependency Matrix

| Component | Depends On | Depended On By |
|---|---|---|
| **PolygonDrawTool** | MapLibre GL (map instance) | WatchLocationModal (via page.tsx orchestration) |
| **useFileParser** | `shapefile` npm, `@tmcw/togeojson` npm | AreaWatchTab |
| **AreaWatchTab** | useFileParser, PolygonDrawTool (indirectly via props) | WatchLocationModal |
| **WatchLocationModal** | AreaWatchTab, existing Point tab | page.tsx |
| **LiveMap** | MapLibre GL | page.tsx |
| **page.tsx** | LiveMap, WatchLocationModal | — (root) |
| **check_alerts/geo_utils.py** | Python stdlib (math) | CheckAlerts Lambda |
| **CreateWatchLocation Lambda** | WatchLocationsTable, SES | HTTP API Gateway |
| **CheckAlerts Lambda** | check_alerts/geo_utils.py, WatchLocationsTable, HotspotsTable, AlertHistoryTable, SES | EventBridge |
| **ManageWatchLocation Lambda** | WatchLocationsTable, AlertHistoryTable | HTTP API Gateway |

## Communication Patterns

### Frontend Component Communication

```
page.tsx (orchestrator)
  |
  |-- LiveMap
  |     |-- receives: polygonDrawMode, watchPolygons, onPolygonDrawComplete
  |     |-- PolygonDrawTool (internal, activated when polygonDrawMode=true)
  |
  |-- WatchLocationModal
        |-- Tab: Point (existing, unchanged)
        |-- Tab: Area
              |-- AreaWatchTab
              |     |-- useFileParser (hook)
              |     |-- calls onDrawOnMap -> page.tsx sets polygonDrawMode
              |
              |-- receives drawnPolygon from page.tsx (via LiveMap callback)
```

**Key data flows:**
1. **Draw polygon**: AreaWatchTab -> page.tsx (set draw mode) -> LiveMap (activate PolygonDrawTool) -> page.tsx (receive polygon) -> WatchLocationModal (display polygon)
2. **Upload file**: AreaWatchTab -> useFileParser -> AreaWatchTab (polygon list) -> page.tsx (preview on map) -> LiveMap (display polygons)
3. **Submit**: AreaWatchTab -> POST /alerts/watch (with geometry) -> API response

### Backend Communication

```
HTTP API Gateway
  |-- POST /alerts/watch --> CreateWatchLocation Lambda
  |                            |-- WatchLocationsTable (write)
  |                            |-- SES (verification email)
  |
  |-- GET /alerts/watch/{id} --> ManageWatchLocation Lambda
                                   |-- WatchLocationsTable (read)

EventBridge (rate: 5 min)
  |-- CheckAlerts Lambda
        |-- check_alerts/geo_utils.py (point_in_polygon)
        |-- WatchLocationsTable (read)
        |-- HotspotsTable (read)
        |-- AlertHistoryTable (read/write)
        |-- SES (alert email)
```

## New npm Dependencies
| Package | Version | Purpose | Size |
|---|---|---|---|
| `shapefile` | latest | Parse .shp/.dbf from .zip Shapefile bundles | ~25KB |
| `@tmcw/togeojson` | latest | Convert KML to GeoJSON | ~8KB |
| `jszip` | latest | Extract .zip files for Shapefile parsing | ~45KB |

## No New Backend Dependencies
All backend changes use Python stdlib only (math module for geometry calculations). No pip packages needed.
