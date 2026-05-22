# Test Summary — polygon-watch-areas

## Frontend Tests (vitest + fast-check)

**File**: `frontend/app/utils/__tests__/geometry.test.ts`
**Runner**: vitest
**Results**: 13 passed

| Test | PBT Category | Property |
|---|---|---|
| `polygonAreaSqMi` — non-negative | PBT-03 Invariant | Area >= 0 |
| `polygonAreaSqMi` — rotation invariant | PBT-03 Invariant | Same area regardless of ring start position |
| `polygonAreaSqMi` — direction invariant | PBT-03 Invariant | Same area for CW vs CCW ring |
| `polygonAreaSqMi` — rectangle oracle | PBT-05 Oracle | Area matches width*height for rectangles |
| `isSelfIntersecting` — convex never intersecting | PBT-03 Invariant | Convex polygon never self-intersects |
| `isSelfIntersecting` — bowtie detection | Deterministic | Known self-intersecting shape detected |
| `isSelfIntersecting` — triangle not intersecting | PBT-03 Invariant | Random triangles never self-intersect |
| `autoCloseRing` — idempotent | PBT-04 Idempotence | Closing already-closed ring = no change |
| `autoCloseRing` — closes open ring | Deterministic | Open ring gets closing vertex |
| JSON round-trip | PBT-02 Round-trip | parse(stringify(polygon)) == polygon |
| `validateCoordinateRanges` — valid CONUS | Deterministic | Valid coords accepted |
| `validateCoordinateRanges` — bad longitude | Deterministic | Out-of-range longitude rejected |
| `validateCoordinateRanges` — bad latitude | Deterministic | Out-of-range latitude rejected |

## Backend Tests (pytest + Hypothesis)

**File**: `backend/lambdas/check_alerts/test_geo_utils.py`
**Runner**: pytest
**Results**: 15 passed

| Test | PBT Category | Property |
|---|---|---|
| `point_in_polygon` — vertices inside | PBT-03 Invariant | All vertices of polygon are inside it |
| `point_in_polygon` — far points outside | PBT-03 Invariant | Points far outside bounding box are outside |
| `point_in_polygon` — rectangle oracle | PBT-05 Oracle | PIP matches bounds check for rectangles |
| `polygon_area_sq_miles` — non-negative | PBT-03 Invariant | Area >= 0 |
| `polygon_area_sq_miles` — rotation invariant | PBT-03 Invariant | Same area regardless of ring start |
| `polygon_area_sq_miles` — direction invariant | PBT-03 Invariant | Same area for CW/CCW |
| `polygon_area_sq_miles` — rectangle oracle | PBT-05 Oracle | Area matches width*height |
| `validate_geometry` — idempotent | PBT-04 Idempotence | Validating twice = same result |
| `point_in_polygon` — convex centroid inside | PBT-03 Invariant | Centroid of convex polygon is inside it |
| Simple square PIP | Deterministic | Basic inside/outside test |
| MultiPolygon PIP | Deterministic | Points in/out of multi-polygon geometry |
| Valid geometry validation | Deterministic | Small valid polygon passes |
| Too-large geometry validation | Deterministic | Large polygon rejected |
| Bad geometry type | Deterministic | Non-polygon type rejected |
| Compute centroid | Deterministic | Centroid of square is center |

## PBT Coverage Matrix

| PBT Rule | Frontend | Backend |
|---|---|---|
| PBT-02 Round-trip | JSON round-trip | — |
| PBT-03 Invariant | 4 properties | 5 properties |
| PBT-04 Idempotence | autoCloseRing | validate_geometry |
| PBT-05 Oracle | Area rectangle | PIP rectangle, Area rectangle |
| PBT-06 Stateful | N/A (no stateful domain components) | N/A |
