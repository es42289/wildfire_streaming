# Domain Entities — polygon-watch-areas

## Entities

### WatchLocation (extended)
Existing entity with new fields for polygon support.

| Field | Type | Point | Polygon | Description |
|---|---|---|---|---|
| location_id | string (UUID) | required | required | Primary key |
| name | string (max 100) | required | required | User-defined name |
| email | string | required | required | Notification email |
| status | enum | required | required | unverified / active / deleted |
| verified | boolean | required | required | Email verified flag |
| verification_token | string (UUID) | required | required | Email verification token |
| watch_type | string | "point" | "polygon" | **NEW** — Type discriminator |
| lat | string (number) | required | centroid | Latitude (centroid for polygon) |
| lon | string (number) | required | centroid | Longitude (centroid for polygon) |
| radius_miles | string (number) | required | null | Alert radius (point only) |
| geometry | string (JSON) | null | required | **NEW** — GeoJSON geometry string |
| subscription_id | string | optional | optional | Future use |
| subscription_status | string | "free" | "free" | Future use |
| created_at | string (ISO) | required | required | Creation timestamp |
| verified_at | string (ISO) | optional | optional | Verification timestamp |

### GeoJSON Polygon
Standard GeoJSON Polygon geometry.

```json
{
  "type": "Polygon",
  "coordinates": [
    [[lon, lat], [lon, lat], [lon, lat], [lon, lat]]
  ]
}
```

- First ring is exterior boundary
- Subsequent rings are holes (interior rings wound in opposite direction)
- First and last coordinate in each ring must be identical (closed ring)

### GeoJSON MultiPolygon
Multiple polygons grouped in one geometry.

```json
{
  "type": "MultiPolygon",
  "coordinates": [
    [[[lon, lat], [lon, lat], ...]],
    [[[lon, lat], [lon, lat], ...]]
  ]
}
```

### ParsedPolygon (frontend transient)
Client-side representation of a parsed/drawn polygon before submission.

| Field | Type | Description |
|---|---|---|
| geometry | GeoJSON.Polygon | Polygon geometry |
| areaSqMi | number | Calculated area in square miles |
| valid | boolean | Passes all validation rules |
| error | string or null | Validation error message if invalid |
| source | "drawn" or "uploaded" | How the polygon was created |

### AlertHistoryEntry (unchanged)
Existing entity, no changes needed.

| Field | Type | Description |
|---|---|---|
| location_id | string | Watch location ID (HASH key) |
| hotspot_id | string | Hotspot ID (RANGE key) |
| alerted_at | number | Epoch timestamp |
| expires_at | number | TTL (48h from alerted_at) |

## Entity Relationships

```
WatchLocation (watch_type="polygon")
    |-- has geometry containing 1+ Polygon(s)
    |-- checked against Hotspots via point_in_polygon
    |-- generates AlertHistoryEntry per (location_id, hotspot_id)
    |-- shares email limit with WatchLocation (watch_type="point")
```

## Testable Properties (PBT-01)

### Property Category: Round-Trip (PBT-02)
| Component | Property | Category |
|---|---|---|
| GeoJSON parse/serialize | `JSON.parse(JSON.stringify(polygon)) == polygon` | Round-trip |
| Polygon coordinate ring closure | Closing a ring and extracting yields original vertices | Round-trip |

### Property Category: Invariant (PBT-03)
| Component | Property | Category |
|---|---|---|
| point_in_polygon | All vertices of a polygon are inside that polygon (boundary inclusive) | Invariant |
| point_in_polygon | Points far outside bounding box are always outside | Invariant |
| polygon_area | Area is always non-negative | Invariant |
| polygon_area | Area of a polygon is invariant to vertex starting position (rotation of ring) | Invariant |
| polygon_area | Area is invariant to ring direction (CW vs CCW yields same absolute value) | Invariant |
| self_intersection_check | A convex polygon is never self-intersecting | Invariant |

### Property Category: Oracle (PBT-05)
| Component | Property | Category |
|---|---|---|
| point_in_polygon | For axis-aligned rectangles: PIP result matches simple bounds check | Oracle |
| polygon_area | For rectangles: area matches width * height (in miles) | Oracle |

### Property Category: Idempotence (PBT-04)
| Component | Property | Category |
|---|---|---|
| Ring auto-closure | Closing an already-closed ring yields the same ring | Idempotence |
| Polygon validation | Validating a valid polygon twice yields same result | Idempotence |

### Property Category: N/A
| Rule | Status | Rationale |
|---|---|---|
| PBT-06 (Stateful) | N/A | No stateful components in this unit — drawing state is ephemeral UI, not domain logic |
