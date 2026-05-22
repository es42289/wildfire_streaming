# Integration Test Instructions — polygon-watch-areas

## Purpose
Test the end-to-end flow of polygon watch location creation and alert checking to ensure frontend, API, and Lambda functions work together.

## Prerequisites
- AWS SAM CLI installed
- Docker running (for SAM local)
- DynamoDB Local or live DynamoDB tables
- SES configured (or mock for local testing)

---

## Scenario 1: Polygon Watch Location Creation (API)

### Description
Verify that POST /alerts/watch accepts polygon geometry, validates it, and stores correctly.

### Setup
```bash
cd infra
sam local start-api --template template.yaml --env-vars env.json
```

### Test Steps

#### 1a. Create polygon watch location (valid)
```bash
curl -X POST http://localhost:3000/alerts/watch \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Polygon",
    "email": "test@example.com",
    "watch_type": "polygon",
    "geometry": {
      "type": "Polygon",
      "coordinates": [[[-100, 40], [-99.99, 40], [-99.99, 40.01], [-100, 40.01], [-100, 40]]]
    }
  }'
```
**Expected**: 201 with `location_id` and verification message

#### 1b. Create polygon watch location (too large)
```bash
curl -X POST http://localhost:3000/alerts/watch \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Too Large",
    "email": "test@example.com",
    "watch_type": "polygon",
    "geometry": {
      "type": "Polygon",
      "coordinates": [[[-100, 40], [-98, 40], [-98, 42], [-100, 42], [-100, 40]]]
    }
  }'
```
**Expected**: 400 with error about area exceeding 1 sq mi limit

#### 1c. Create point watch location (backward compat)
```bash
curl -X POST http://localhost:3000/alerts/watch \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Point",
    "email": "test@example.com",
    "lat": 40.0,
    "lon": -100.0,
    "radius_miles": 10
  }'
```
**Expected**: 201 (existing point flow works without watch_type field)

---

## Scenario 2: CheckAlerts Lambda — Polygon PIP

### Description
Verify that CheckAlerts correctly identifies hotspots within polygon watch areas.

### Setup
1. Insert a polygon watch location into WatchLocationsTable with `status: "active"`
2. Insert test hotspots into HotspotsTable — one inside the polygon, one outside

### Test Steps

#### 2a. Invoke CheckAlerts locally
```bash
cd infra
sam local invoke CheckAlertsFunction --template template.yaml --env-vars env.json
```

#### 2b. Verify results
- Hotspot inside polygon: AlertHistoryTable entry created, email sent
- Hotspot outside polygon: No entry, no email
- Dedup: Re-invoking should not create duplicate alert entries

### Expected Results
- Alert count matches number of hotspots inside polygon
- AlertHistoryTable entries keyed on (location_id, hotspot_id)
- Email subject contains "detected within [name]"
- Email body uses "Within area" instead of distance column

---

## Scenario 3: Multi-Polygon Watch Location

### Description
Verify that a MultiPolygon geometry correctly checks all constituent polygons.

### Test Steps
1. Create watch location with MultiPolygon geometry (2 separate polygons)
2. Insert hotspot inside polygon 1 only
3. Insert hotspot inside polygon 2 only
4. Insert hotspot outside both
5. Run CheckAlerts

### Expected Results
- Hotspot 1: alert generated (inside polygon 1)
- Hotspot 2: alert generated (inside polygon 2)
- Hotspot 3: no alert
- Total: 2 alerts, 1 email (dedup per location)

---

## Scenario 4: Frontend File Upload Flow (Manual)

### Description
Manually test the file upload and polygon display flow in the browser.

### Steps
1. Start dev server: `cd frontend && npm run dev`
2. Open browser to http://localhost:3000
3. Click "Watch Location" in dashboard bar
4. Click "Area" tab
5. Upload a small .geojson file with one polygon
6. Verify: polygon appears in list with area, displayed on map as preview
7. Enter name and email
8. Click "Create Watch Area"
9. Verify: success message shown, preview polygon on map

### Test Files
Create a test GeoJSON file:
```json
{
  "type": "FeatureCollection",
  "features": [{
    "type": "Feature",
    "geometry": {
      "type": "Polygon",
      "coordinates": [[[-100, 40], [-99.99, 40], [-99.99, 40.01], [-100, 40.01], [-100, 40]]]
    },
    "properties": {}
  }]
}
```

---

## Scenario 5: Frontend Polygon Drawing Flow (Manual)

### Steps
1. Open Watch Location modal → Area tab
2. Click "Draw on Map"
3. Modal closes, drawing banner appears
4. Click 3+ points on map to place vertices
5. Click first vertex or double-click to close
6. Toolbar appears with Confirm/Cancel and live area
7. Drag vertices to adjust
8. Click Confirm
9. Modal reopens with drawn polygon in list
10. Verify polygon preview on map

---

## Cleanup
```bash
# Stop SAM local API
# Remove test entries from DynamoDB tables if using live tables
```
