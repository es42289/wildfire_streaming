# Requirements: Polygon/Shapefile Watch Areas

## Intent Analysis
- **User Request**: Add the ability for users to upload a shapefile or draw a polygon on the map as an alternative to point+radius watch locations. Polygon watch areas alert only for hotspots within the area (no radius). Implemented as a separate tab in the Watch Location interface.
- **Request Type**: New Feature
- **Scope**: Multiple Components (frontend modal/map, backend API + alert logic, DynamoDB schema)
- **Complexity**: Moderate

---

## Functional Requirements

### FR-1: Polygon Watch Location Tab
A new "Area" tab shall be added to the Watch Location modal alongside the existing point+radius functionality (which becomes the "Point" tab). The Area tab provides two methods for defining a watch area: file upload and map drawing.

### FR-2: File Upload — Supported Formats
The file upload interface shall accept the following geospatial file formats:
- **GeoJSON** (.geojson, .json)
- **KML** (.kml)
- **Shapefile** (.zip bundle containing .shp, .shx, .dbf at minimum)

The system shall parse the uploaded file client-side and extract polygon geometries. Non-polygon geometries (points, lines) shall be ignored or rejected with an informative error.

### FR-3: Polygon Drawing on Map
Users shall be able to draw a freeform polygon directly on the map by clicking to place vertices. The tool provides:
- Click to add vertices
- Close the polygon by clicking the first vertex or double-clicking
- Ability to cancel/reset the drawn polygon

No rectangle or circle drawing tools are required.

### FR-4: Multi-Polygon Support
A single uploaded file may contain multiple polygons. Each polygon shall be treated as a **separate watch area under one watch location record**. This means:
- One upload = one watch location (counts as 1 toward the per-email limit)
- Each polygon within that watch location is independently checked for hotspot containment
- Alerts aggregate across all polygons within the watch location

### FR-5: Area Size Limit
Each individual polygon shall be limited to a maximum area of **1 square mile** (~2.59 sq km). If an uploaded file contains a polygon exceeding this limit, the system shall reject that polygon with an informative error message. The limit is enforced per-polygon, not cumulative across multi-polygon uploads.

### FR-6: Polygon Storage in DynamoDB
Polygon watch locations shall be stored in the existing WatchLocationsTable with:
- A new `geometry` field containing the GeoJSON geometry as a JSON string
- A new `watch_type` field with value `"polygon"` (existing records implicitly have type `"point"`)
- Existing `lat`, `lon`, `radius_miles` fields remain for backward compatibility with point-type locations
- For polygon types, `lat`/`lon` may store the centroid for informational purposes

### FR-7: Point-in-Polygon Alert Checking
The CheckAlerts Lambda shall be updated to handle polygon watch locations:
- For `watch_type: "point"` — existing haversine distance logic (unchanged)
- For `watch_type: "polygon"` — point-in-polygon test for each hotspot against each polygon in the geometry
- No radius/buffer applied to polygon areas — only exact containment counts
- Deduplication logic remains the same (AlertHistoryTable)

### FR-8: Polygon Alert Email Content
For polygon-based watch locations, alert emails shall:
- Show "within area" rather than distance for each hotspot
- List hotspot details (confidence, FRP, satellite, time) without distance column
- Adapt the email template to distinguish polygon from point watch locations

### FR-9: Polygon Map Visualization
- **During creation**: The drawn or uploaded polygon shall be displayed as a preview overlay on the map (similar to the existing watch radius circle)
- **On live map**: Saved polygon watch locations shall be viewable as persistent overlays on the map
- The polygon overlay shall use distinct but consistent styling with the existing watch location circle (e.g., same color scheme with dashed outline)

### FR-10: Per-Email Limit
Polygon watch locations share the same per-email limit as point locations (currently 5 total). One multi-polygon upload counts as 1 watch location.

### FR-11: Watch Location Modal — Shared Fields
Both point and polygon tabs share:
- Location Name (required, max 100 chars)
- Email (required, valid format)
- Submit button and verification email flow

The polygon tab does NOT have: address search, lat/lon inputs, or radius selector.

### FR-12: Backend API — Polygon Watch Creation
The `POST /alerts/watch` endpoint shall be extended to accept polygon watch locations:
- Accept a `watch_type` field (`"point"` or `"polygon"`)
- Accept a `geometry` field (GeoJSON geometry object) for polygon types
- Validate geometry is a valid Polygon or MultiPolygon
- Validate each polygon is within the 1 sq mi area limit
- Existing point-based requests remain backward compatible

---

## Non-Functional Requirements

### NFR-1: Performance
- Client-side file parsing (GeoJSON, KML, Shapefile) shall complete within 3 seconds for typical files (<5MB)
- Point-in-polygon checks in CheckAlerts shall not significantly increase Lambda execution time (currently 120s timeout, 512MB memory)
- Polygon geometry stored as JSON string shall not exceed DynamoDB's 400KB item size limit

### NFR-2: Usability
- The tab-based UI shall be intuitive — users can switch between Point and Area without losing entered data in either tab
- File upload shall provide clear feedback on parsing status and any errors
- Drawing mode shall have visual feedback (vertex markers, polygon outline as drawn)

### NFR-3: Compatibility
- All changes must be backward compatible with existing point-type watch locations
- Existing API consumers shall not be affected (point-type requests work unchanged)
- No migration of existing data required

### NFR-4: Property-Based Testing
- PBT rules shall be enforced as blocking constraints
- Point-in-polygon logic, area calculation, and geometry parsing shall have property-based tests
