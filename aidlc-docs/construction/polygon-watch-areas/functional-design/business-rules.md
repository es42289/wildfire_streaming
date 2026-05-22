# Business Rules — polygon-watch-areas

## Validation Rules

### BR-V1: Polygon Area Limit
- Each individual polygon must have area <= 1.0 square mile
- Enforced client-side (primary) and server-side (backup)
- Area calculated using shoelace formula with latitude correction
- For polygons with holes: area = exterior - sum(holes)

### BR-V2: Minimum Vertices
- A polygon must have at least 3 unique vertices
- GeoJSON convention: first and last coordinate must match (closing vertex)
- Therefore minimum coordinate array length = 4

### BR-V3: No Self-Intersections
- Polygon edges must not cross each other
- Self-intersecting polygons are rejected with descriptive error
- Checked client-side during drawing (on confirm) and file parsing

### BR-V4: Valid Coordinates
- Longitude: -180.0 to 180.0
- Latitude: -90.0 to 90.0
- Applied to all vertices in uploaded/drawn polygons

### BR-V5: Geometry Type Restriction
- Only `Polygon` and `MultiPolygon` GeoJSON types are accepted
- Points, LineStrings, and other geometry types are ignored from uploads (with warning)
- If an upload contains no polygon geometries: error

### BR-V6: File Format Validation
- GeoJSON: Must be valid JSON, must contain recognized GeoJSON structure
- KML: Must be valid XML with KML namespace
- Shapefile: Must be valid .zip containing at least .shp and .dbf files
- Max file size: 5 MB (practical limit for client-side parsing performance)

## Alert Rules

### BR-A1: Point-in-Polygon Containment
- A hotspot triggers an alert if its (lat, lon) is inside or on the boundary of any polygon in the watch location's geometry
- No radius/buffer applied — exact containment only
- Boundary points are treated as inside (inclusive)

### BR-A2: Multi-Polygon Deduplication
- A hotspot that falls in multiple polygons of the same watch location generates ONE alert entry
- Dedup key: (location_id, hotspot_id) — same as point-type locations
- 48-hour TTL on dedup records (unchanged)

### BR-A3: Polygon Alert Email Format
- Subject: "Fire Alert: N hotspot(s) detected within [name]"
- Body: "within area" instead of distance column
- Hotspot details: confidence, FRP, satellite, acquisition time (no distance)
- All other email structure matches existing point-type alerts

## Watch Location Rules

### BR-W1: Watch Type Field
- `watch_type` must be `"point"` or `"polygon"`
- Missing `watch_type` defaults to `"point"` (backward compatibility)
- `watch_type` is immutable — cannot be changed after creation

### BR-W2: Shared Per-Email Limit
- Point and polygon watch locations share the same limit: max 5 per email
- One multi-polygon upload = 1 watch location (regardless of polygon count)

### BR-W3: Polygon Storage
- Geometry stored as GeoJSON string in `geometry` field
- `watch_type` stored as string (`"point"` or `"polygon"`)
- For polygon types: `lat`/`lon` store centroid of first polygon (informational)
- For polygon types: `radius_miles` is not set

### BR-W4: Verification Flow
- Polygon watch locations use the same email verification flow as point types
- Verification email includes location name (no coordinates/radius)
- Same verification token mechanism

## Drawing Rules

### BR-D1: Draw-and-Edit Flow
- Draw mode: click to place vertices, close by clicking first vertex or double-click
- Edit mode: after closing, vertices are draggable
- No vertex add/delete during edit
- Confirm button validates (area, self-intersection) then returns polygon
- Cancel button discards and returns to modal

### BR-D2: Drawing Validation
- Self-intersection check on confirm — reject if found, remain in edit mode
- Area check on confirm — reject if > 1 sq mi, remain in edit mode
- Minimum 3 vertices to close polygon

## File Upload Rules

### BR-F1: Multi-Polygon Files
- A single file may yield multiple polygons
- Each polygon validated independently (area, self-intersection, coordinates)
- Invalid polygons are reported individually — valid polygons are kept
- If ALL polygons fail validation: upload rejected

### BR-F2: Feature Properties
- Properties from GeoJSON features, KML placemarks, or Shapefile attributes are ignored
- Only geometry data is extracted

### BR-F3: Coordinate System
- Input coordinates must be WGS84 (EPSG:4326) — standard for GeoJSON/KML
- No coordinate system transformation is performed
- Shapefiles without .prj or with non-WGS84 .prj: warn but attempt to use as-is
