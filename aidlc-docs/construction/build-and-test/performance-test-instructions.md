# Performance Test Instructions — polygon-watch-areas

## Purpose
Validate that polygon watch area functionality does not degrade CheckAlerts Lambda execution time beyond its 120s timeout and 512MB memory constraint.

## Performance Requirements
- **CheckAlerts Lambda**: Must complete within 120s timeout with up to 100 active watch locations and 10,000 hotspots
- **File parsing (client-side)**: Must complete within 3 seconds for files under 5MB
- **Point-in-polygon**: O(n) per polygon per hotspot — acceptable for polygon sizes under 1 sq mi (typically < 100 vertices)

---

## Test 1: CheckAlerts Lambda — Point-in-Polygon Performance

### Setup
Create test data:
- 50 point-type watch locations (existing behavior baseline)
- 50 polygon-type watch locations (each with ~20 vertex polygon)
- 5,000 hotspots spread across CONUS

### Measurement
```python
import time
from handler import lambda_handler

start = time.time()
result = lambda_handler({}, None)
elapsed = time.time() - start
print(f"CheckAlerts completed in {elapsed:.2f}s")
print(f"Result: {result}")
```

### Expected
- Execution time: < 60s (well within 120s timeout)
- Memory: < 256MB (within 512MB limit)
- If > 60s: Consider batch processing or DynamoDB query optimization

---

## Test 2: Client-Side File Parsing Performance

### Setup
Create test files of various sizes:
- Small: 10 polygon GeoJSON (< 50KB)
- Medium: 100 polygon GeoJSON (~ 500KB)
- Large: Complex polygons approaching 5MB limit

### Measurement (browser console)
```javascript
const start = performance.now();
// Use useFileParser.parse(file)
const elapsed = performance.now() - start;
console.log(`Parsed in ${elapsed.toFixed(0)}ms`);
```

### Expected
- Small files: < 100ms
- Medium files: < 500ms
- Large files: < 3000ms
- If > 3s: Consider Web Worker for parsing

---

## Test 3: Point-in-Polygon Micro-Benchmark

### Setup
```python
import time
from geo_utils import point_in_polygon

# 50-vertex polygon (realistic complex shape)
polygon = [...]  # Generate 50-vertex convex polygon
coords = [polygon]

# 10,000 random test points
points = [...]  # Generate random lat/lon pairs
```

### Measurement
```python
start = time.time()
for lat, lon in points:
    point_in_polygon(lat, lon, coords)
elapsed = time.time() - start
print(f"10,000 PIP checks in {elapsed:.3f}s ({elapsed/10000*1000:.3f}ms each)")
```

### Expected
- 10,000 PIP checks: < 1s total
- Per-check: < 0.1ms
- O(n^2) self-intersection check is only done at creation time, not per alert cycle

---

## Performance Optimization Notes

If CheckAlerts exceeds acceptable time:
1. **Bounding box pre-filter**: Skip PIP check if hotspot is outside polygon's bounding box
2. **Batch DynamoDB reads**: Use BatchGetItem instead of per-hotspot dedup checks
3. **Spatial indexing**: Not needed at current scale (< 100 locations, < 10K hotspots)
