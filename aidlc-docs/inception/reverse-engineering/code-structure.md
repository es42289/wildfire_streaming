# Code Structure

## Build System
- **Frontend**: npm / Next.js 16.1.6 (React 19, TypeScript 5)
- **Backend**: Python 3.12 Lambda functions (no package manager — stdlib + boto3 only)
- **Infrastructure**: AWS SAM (`template.yaml`)

## Existing Files Inventory

### Frontend
- `frontend/package.json` — Project dependencies and scripts
- `frontend/next.config.ts` — Next.js configuration
- `frontend/app/layout.tsx` — Root layout with Geist fonts
- `frontend/app/page.tsx` — Main page orchestrating all components
- `frontend/app/globals.css` — Global styles
- `frontend/app/hooks/useWebSocket.ts` — WebSocket hook with reconnection and keepalive
- `frontend/app/components/LiveMap.tsx` — MapLibre GL map with hotspot/incident layers, watch marker
- `frontend/app/components/WatchLocationModal.tsx` — Modal for creating point-based watch locations
- `frontend/app/components/WatchLocationModal.module.css` — Watch location modal styles
- `frontend/app/components/DashboardBar.tsx` — Top navigation bar with mode toggle, layer controls, stats
- `frontend/app/components/DashboardBar.module.css` — Dashboard bar styles
- `frontend/app/components/Sidebar.tsx` — Right sidebar showing incident details or top incidents list
- `frontend/app/components/Sidebar.module.css` — Sidebar styles
- `frontend/app/components/ReplayControls.tsx` — Replay timeline with playback controls
- `frontend/app/components/ReplayControls.module.css` — Replay controls styles
- `frontend/app/components/HeroSection.tsx` — Hero banner with satellite source logos
- `frontend/app/components/HeroSection.module.css` — Hero section styles
- `frontend/app/components/StackSection.tsx` — Technology pipeline visualization
- `frontend/app/components/StackSection.module.css` — Stack section styles

### Backend Lambda Functions
- `backend/lambdas/ingest_hotspots/handler.py` — Fetches NASA FIRMS CSV data, parses and writes to DynamoDB
- `backend/lambdas/process_incidents/handler.py` — Clusters hotspots into incidents, computes footprints, broadcasts via WebSocket
- `backend/lambdas/process_incidents/geo_utils.py` — Pure Python geo utilities (haversine, convex hull, centroid, buffered point)
- `backend/lambdas/check_alerts/handler.py` — Scans watch locations against hotspots, sends deduped email alerts
- `backend/lambdas/create_watch_location/handler.py` — Creates watch location with email verification
- `backend/lambdas/verify_email/handler.py` — Token-based email verification, activates watch location
- `backend/lambdas/manage_watch_location/handler.py` — GET/DELETE for watch locations with alert history
- `backend/lambdas/latest_state/handler.py` — Returns current hotspots + incidents as GeoJSON
- `backend/lambdas/replay_api/handler.py` — Lists available snapshots, serves individual snapshot data
- `backend/lambdas/write_snapshot/handler.py` — Writes hourly GeoJSON snapshots to S3, prunes old data
- `backend/lambdas/ws_connect/handler.py` — Stores WebSocket connection ID in DynamoDB
- `backend/lambdas/ws_disconnect/handler.py` — Removes WebSocket connection from DynamoDB
- `backend/lambdas/ws_default/handler.py` — Handles ping/pong keepalive messages

### Infrastructure
- `infra/template.yaml` — Complete AWS SAM template defining all resources

## Design Patterns

### Event-Driven Scheduled Pipeline
- **Location**: All scheduled Lambda functions
- **Purpose**: Decoupled data pipeline stages triggered independently via EventBridge
- **Implementation**: IngestHotspots, ProcessIncidents, CheckAlerts, WriteSnapshot all run on independent schedules

### Cursor-Based Incremental Ingestion
- **Location**: `backend/lambdas/ingest_hotspots/handler.py`
- **Purpose**: Avoid re-processing previously ingested data
- **Implementation**: Stores `last_acq_datetime` cursor in CursorsTable, only processes newer records

### Deduplication via DynamoDB
- **Location**: `backend/lambdas/check_alerts/handler.py`
- **Purpose**: Prevent duplicate alert emails for the same hotspot
- **Implementation**: AlertHistoryTable with composite key (location_id, hotspot_id) and 48h TTL

### Spatial Clustering
- **Location**: `backend/lambdas/process_incidents/handler.py`
- **Purpose**: Group nearby hotspots into meaningful incident entities
- **Implementation**: Nearest-neighbor assignment within 5km distance threshold, convex hull footprint generation

## Critical Dependencies

### maplibre-gl (v5.17.0)
- **Usage**: Frontend map rendering
- **Purpose**: Open-source map library for vector tile rendering, used for all map visualization

### boto3 (AWS SDK for Python)
- **Usage**: All backend Lambda functions
- **Purpose**: DynamoDB, S3, SES, API Gateway management API, SSM parameter access
