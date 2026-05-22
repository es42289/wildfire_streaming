# Unit Test Execution — polygon-watch-areas

## Frontend Unit Tests

### Run All Frontend Tests
```bash
cd frontend
npx vitest run
```

### Run Geometry Tests Only
```bash
cd frontend
npx vitest run app/utils/__tests__/geometry.test.ts
```

### Expected Results
- **Total Tests**: 13
- **Passed**: 13
- **Failed**: 0

### Test Inventory

| Test File | Tests | Framework |
|---|---|---|
| `app/utils/__tests__/geometry.test.ts` | 13 | vitest + fast-check |

### PBT Tests (fast-check)
Each PBT test runs 100 randomly generated examples by default:
- `polygonAreaSqMi` — 4 property tests (non-negative, rotation-invariant, direction-invariant, rectangle oracle)
- `isSelfIntersecting` — 3 tests (convex never intersects, bowtie detected, triangles safe)
- `autoCloseRing` — 2 tests (idempotent on closed, closes open)
- Round-trip — 1 test (JSON parse/stringify)
- `validateCoordinateRanges` — 3 deterministic tests

---

## Backend Unit Tests

### Prerequisites
```bash
pip install hypothesis pytest
```

### Run All Backend Tests
```bash
cd backend/lambdas/check_alerts
python -m pytest test_geo_utils.py -v
```

### Expected Results
- **Total Tests**: 15
- **Passed**: 15
- **Failed**: 0

### Test Inventory

| Test File | Tests | Framework |
|---|---|---|
| `backend/lambdas/check_alerts/test_geo_utils.py` | 15 | pytest + Hypothesis |

### PBT Tests (Hypothesis)
Each PBT test runs 100 randomly generated examples by default:
- `point_in_polygon` — 4 tests (vertices inside, far points outside, rectangle oracle, convex centroid inside)
- `polygon_area_sq_miles` — 4 tests (non-negative, rotation-invariant, direction-invariant, rectangle oracle)
- `validate_geometry` — 1 test (idempotent)
- Deterministic — 6 tests (square PIP, multipolygon PIP, valid geometry, too-large, bad type, centroid)

---

## Fix Failing Tests

If tests fail:
1. Review the Hypothesis/fast-check counterexample output — it shows the minimal failing input
2. Check if the failure is a floating-point precision issue (adjust tolerance if < 1e-6 relative error)
3. For PIP failures: verify boundary handling in `_point_on_segment` epsilon
4. For area failures: verify midLat calculation excludes closing vertex
5. Rerun with `--seed` (Hypothesis) or `seed` option (fast-check) to reproduce exact failure
