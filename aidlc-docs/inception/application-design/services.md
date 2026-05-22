# Services — Polygon Watch Areas

## Service Layer Overview

The application follows a serverless event-driven architecture. There is no traditional service layer — Lambda functions serve as the service boundaries. The new polygon feature extends existing service interactions without introducing new services.

## Service Interactions

### 1. Watch Location Creation Service (existing, extended)
- **Entry Point**: `POST /alerts/watch` via HTTP API Gateway
- **Handler**: CreateWatchLocation Lambda
- **Flow**:
  1. Receive request (now with optional `watch_type` + `geometry`)
  2. Validate input (branching on watch_type: point validation vs polygon validation)
  3. For polygon: validate GeoJSON geometry, check area limit per polygon
  4. For polygon: compute centroid for lat/lon fields
  5. Rate limit check (shared 5-location cap, unchanged)
  6. Write to WatchLocationsTable (new fields: `watch_type`, `geometry`)
  7. Send verification email via SES
- **Orchestration**: Synchronous request-response, no new service dependencies

### 2. Alert Checking Service (existing, extended)
- **Entry Point**: EventBridge schedule (rate: 5 min)
- **Handler**: CheckAlerts Lambda
- **Flow**:
  1. Scan all active watch locations (unchanged)
  2. Scan all current hotspots (unchanged)
  3. For each watch location:
     - If `watch_type == "point"`: haversine distance check (unchanged)
     - If `watch_type == "polygon"`: point-in-polygon test against each polygon in geometry
  4. Dedup check via AlertHistoryTable (unchanged)
  5. Send alert email — select template based on watch_type
- **Orchestration**: Scheduled batch job, no new service dependencies

### 3. Polygon Drawing Service (new, frontend-only)
- **Entry Point**: User clicks "Draw on Map" in Area tab
- **Flow**:
  1. Modal hides, map enters drawing mode
  2. PolygonDrawTool handles vertex clicks via MapLibre events
  3. On completion: polygon GeoJSON returned to modal via callback
  4. Modal reopens with polygon preview on map
- **Orchestration**: Entirely client-side, no backend interaction

### 4. File Upload Parsing Service (new, frontend-only)
- **Entry Point**: User uploads file in Area tab
- **Flow**:
  1. File selected via input or drag-drop
  2. useFileParser hook detects format and parses
  3. Polygons extracted and area-validated
  4. Valid polygons displayed as previews on map
  5. Invalid/oversized polygons reported as errors
- **Orchestration**: Entirely client-side, no backend interaction

### 5. Watch Location Display Service (existing, extended)
- **Entry Point**: GET `/alerts/watch/{location_id}` or frontend local state
- **Flow**:
  1. ManageWatchLocation Lambda returns location with geometry data
  2. Frontend renders polygon overlay on map
- **Orchestration**: Simple request-response, read-only

## No New AWS Services Required
- No new Lambda functions
- No new DynamoDB tables
- No new API Gateway routes (existing POST /alerts/watch is extended)
- No new EventBridge rules
- No Lambda layers (consistent with existing independent deployment pattern)
