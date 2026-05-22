# Business Logic Model — polygon-watch-areas

## 1. Point-in-Polygon Algorithm

### Algorithm: Ray Casting with Boundary Inclusion
- Cast a ray from the test point horizontally to the right
- Count intersections with polygon edges
- Odd count = inside, even count = outside
- **Boundary handling**: Points on edges or vertices are treated as **inside** (inclusive)
  - Implementation: After standard ray cast, perform explicit edge proximity check (distance to nearest edge < epsilon ~1e-9 degrees)

### Input/Output
- **Input**: `(lat, lon)` point, `polygon_coords` (list of [lon, lat] rings — GeoJSON convention, first ring is exterior, subsequent are holes)
- **Output**: `bool` — True if point is inside or on boundary

### Multi-Polygon Support
- For MultiPolygon geometry: test point against each Polygon, return True if inside any
- **Deduplication**: A hotspot found in multiple polygons of the same watch location is counted **once**

### Edge Cases
- Polygon with holes: point must be inside exterior ring AND outside all interior rings
- Degenerate polygons (< 3 unique vertices): rejected during validation, never reach PIP test
- Hotspots at extreme coordinates (near poles, date line): CONUS-only system, not a concern

## 2. Polygon Area Calculation

### Algorithm: Spherical Excess (Simplified Shoelace on Sphere)
For polygons small enough (< 1 sq mi limit), the shoelace formula with latitude correction provides sufficient accuracy:

```
area_sq_degrees = 0.5 * |sum(x[i]*y[i+1] - x[i+1]*y[i])|  (shoelace)
lat_mid = average latitude of polygon vertices
area_sq_km = area_sq_degrees * (111.32)^2 * cos(lat_mid_radians)
area_sq_miles = area_sq_km / 2.58999
```

- **Input**: `polygon_coords` (exterior ring only — holes reduce area)
- **Output**: `float` — area in square miles
- **Precision**: Sufficient for CONUS at 1 sq mi scale (error < 1% at mid-latitudes)
- **Limit enforcement**: Each polygon must be <= 1.0 sq mi

### Hole Handling
- Area of polygon with holes = exterior ring area - sum(hole areas)
- Each hole's area calculated independently

## 3. File Parsing Logic

### GeoJSON Parsing
1. `JSON.parse()` the file content
2. Accept: `FeatureCollection`, `Feature`, `GeometryCollection`, or bare `Geometry`
3. Walk the structure extracting geometries of type `Polygon` or `MultiPolygon`
4. Flatten `MultiPolygon` into individual `Polygon` geometries
5. Ignore `Point`, `LineString`, `MultiPoint`, `MultiLineString` with a warning
6. If no polygons found: error "No polygon geometries found in file"

### KML Parsing
1. Parse with `@tmcw/togeojson` -> produces GeoJSON FeatureCollection
2. Apply same extraction logic as GeoJSON above
3. KML Placemarks with Polygon geometries become GeoJSON Polygons
4. KML MultiGeometry with Polygons are extracted individually

### Shapefile Parsing
1. Read .zip file with `jszip`
2. Locate `.shp` and `.dbf` files within the zip
3. Parse with `shapefile` npm package -> produces GeoJSON features
4. Apply same polygon extraction logic
5. If zip doesn't contain .shp: error "No .shp file found in archive"
6. If zip contains multiple shapefiles: use the first one found

### Post-Parse Validation (applies to all formats)
For each extracted polygon:
1. **Minimum vertices**: >= 3 unique vertices (excluding closing vertex)
2. **Ring closure**: First and last coordinates must match (auto-close if not)
3. **Self-intersection check**: Detect edge crossings -> reject with error
4. **Area check**: Must be <= 1.0 sq mi -> reject with "Polygon area (X.XX sq mi) exceeds 1 sq mi limit"
5. **Coordinate range**: lon in [-180, 180], lat in [-90, 90]

## 4. Self-Intersection Detection

### Algorithm: Brute-Force Edge Crossing Check
For polygons under 1 sq mi (typically few hundred vertices max), O(n^2) is acceptable:
1. For each pair of non-adjacent edges, test for intersection
2. Two edges `(a1,a2)` and `(b1,b2)` intersect if they cross (orientation test)
3. Adjacent edges sharing a vertex are excluded from check
4. If any crossing found: polygon is self-intersecting -> reject

## 5. Polygon Drawing Interaction

### Drawing Flow
1. User clicks "Draw on Map" -> modal hides, map enters draw mode
2. **Placing vertices**: Each click adds a vertex, shown as a marker
3. **Preview line**: Dashed line from last vertex follows cursor
4. **Closing**: Click first vertex marker OR double-click -> polygon closes
5. **Minimum**: Must have >= 3 vertices to close
6. **Edit mode**: After closing, vertex markers become draggable handles
7. **Confirm/Cancel**: Toolbar appears with "Confirm" and "Cancel" buttons
8. On confirm: polygon GeoJSON returned via callback, modal reopens
9. On cancel: polygon cleared, modal reopens

### Vertex Editing Rules
- Drag any vertex marker to move it
- No vertex deletion or insertion during edit (keep it simple)
- Self-intersection check runs on confirm — if polygon becomes self-intersecting after edit, show error and remain in edit mode
- Area check runs on confirm — if over 1 sq mi, show error

## 6. Alert Checking Logic (Polygon Watch Locations)

### Flow (extension of existing CheckAlerts Lambda)
```
for each active watch location:
    if watch_type == "point":
        (existing haversine logic — unchanged)
    elif watch_type == "polygon":
        geometry = json.loads(location["geometry"])
        for each hotspot:
            if already_in_alerts_for_this_location:
                skip (same dedup as point)
            if point_in_any_polygon(hs_lat, hs_lon, geometry):
                add to alerts (deduplicated — one entry per hotspot per location)
```

### Dedup Behavior
- Same as existing: AlertHistoryTable keyed on (location_id, hotspot_id)
- A hotspot found in 2 polygons of the same watch location = 1 alert entry
- 48h TTL on dedup records (unchanged)

## 7. API Contract Extension

### POST /alerts/watch — Extended Request Body
```json
{
  "name": "My Area",
  "email": "user@example.com",
  "watch_type": "polygon",
  "geometry": {
    "type": "Polygon",
    "coordinates": [[[lon, lat], [lon, lat], ...]]
  }
}
```

For multi-polygon:
```json
{
  "name": "My Parcels",
  "email": "user@example.com",
  "watch_type": "polygon",
  "geometry": {
    "type": "MultiPolygon",
    "coordinates": [[[[lon, lat], ...]], [[[lon, lat], ...]]]
  }
}
```

### Backward Compatibility
- Requests without `watch_type` field default to `"point"` and require `lat`, `lon`, `radius_miles`
- Requests with `watch_type: "point"` use existing validation
- Requests with `watch_type: "polygon"` require `geometry` field, ignore `lat`/`lon`/`radius_miles`

### Server-Side Validation (polygon type)
1. `geometry` must be valid JSON with `type` of `Polygon` or `MultiPolygon`
2. Each polygon ring must have >= 4 coordinates (3 vertices + closing)
3. Each polygon area must be <= 1.0 sq mi
4. Coordinates must be valid (lon: -180..180, lat: -90..90)
5. `name` and `email` validated same as point type
