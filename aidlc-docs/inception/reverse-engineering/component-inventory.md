# Component Inventory

## Application Packages

### Frontend (`frontend/`)
- Next.js 16 web application with React 19
- MapLibre GL for map rendering
- CSS Modules for styling
- WebSocket hook for real-time updates

### Backend Lambda Functions (`backend/lambdas/`)
- `ingest_hotspots/` — NASA FIRMS data ingestion (scheduled, 5min)
- `process_incidents/` — Hotspot clustering and incident management (scheduled, 5min)
- `check_alerts/` — Watch location alert checking and email dispatch (scheduled, 5min)
- `write_snapshot/` — Hourly state snapshot to S3 (scheduled, 1hr)
- `latest_state/` — REST API: current state GeoJSON
- `replay_api/` — REST API: historical snapshot browsing
- `create_watch_location/` — REST API: watch location creation + verification email
- `verify_email/` — REST API: email verification (returns HTML)
- `manage_watch_location/` — REST API: GET/DELETE watch locations
- `ws_connect/` — WebSocket: connection handler
- `ws_disconnect/` — WebSocket: disconnection handler
- `ws_default/` — WebSocket: ping/pong keepalive

## Infrastructure Packages
- `infra/template.yaml` — AWS SAM — Complete serverless infrastructure definition

## Shared Packages
- `backend/lambdas/process_incidents/geo_utils.py` — Shared geo utilities (haversine, convex hull, centroid, buffered point)

## Test Packages
- None detected

## Total Count
- **Total Packages**: 3 (frontend, backend lambdas, infrastructure)
- **Application**: 2 (frontend, backend lambdas with 12 functions)
- **Infrastructure**: 1 (AWS SAM template)
- **Shared**: 1 (geo_utils module within process_incidents)
- **Test**: 0
