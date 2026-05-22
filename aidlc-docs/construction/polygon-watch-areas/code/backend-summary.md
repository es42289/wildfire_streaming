# Backend Code Summary — polygon-watch-areas

## New Files

| File | Purpose |
|---|---|
| `backend/lambdas/check_alerts/geo_utils.py` | Geometry utilities: `point_in_polygon` (ray casting + boundary inclusion), `point_in_any_polygon` (Polygon/MultiPolygon), `polygon_area_sq_miles`, `validate_geometry`, `compute_centroid` |
| `backend/lambdas/check_alerts/test_geo_utils.py` | PBT tests (Hypothesis): 15 tests covering PIP invariants, area properties, validation idempotence |

## Modified Files

| File | Changes |
|---|---|
| `backend/lambdas/create_watch_location/handler.py` | Accept `watch_type` + `geometry` fields; branch validation for point vs polygon; polygon-specific verification email; inline geometry validation; backward compatible (missing watch_type defaults to "point") |
| `backend/lambdas/check_alerts/handler.py` | Import `point_in_any_polygon` from geo_utils; branch on watch_type in alert loop; polygon-specific email template ("within area"); backward compatible |
| `backend/lambdas/manage_watch_location/handler.py` | No code change needed — GET returns full DynamoDB item which automatically includes new fields |

## No New Dependencies
All backend code uses Python stdlib only (math, json modules). `hypothesis` used for testing only.
