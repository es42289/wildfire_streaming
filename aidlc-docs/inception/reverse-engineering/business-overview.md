# Business Overview

## Business Description
- **Business Description**: Wildfire Live Map is a real-time wildfire monitoring system that ingests satellite fire detection data from NASA FIRMS (Fire Information for Resource Management System), processes it into actionable incident clusters, and delivers it to users through a web-based map interface. Users can set up "watch locations" to receive email alerts when fire activity is detected near points of interest.
- **Business Transactions**:
  1. **Hotspot Ingestion** — Scheduled retrieval of fire detection data from NASA FIRMS API (MODIS, VIIRS satellites) covering CONUS, stored in DynamoDB with 24-hour TTL
  2. **Incident Processing** — Clustering of hotspots into incident groups based on spatial proximity (5km threshold), generating convex hull footprint polygons and broadcasting updates via WebSocket
  3. **Snapshot Archival** — Hourly snapshots of current state written to S3 for replay, with 7-day retention and automated pruning
  4. **Watch Location Creation** — User registers a geographic point + radius + email, receives verification email via SES
  5. **Email Verification** — Token-based verification flow that activates a watch location
  6. **Alert Checking** — Scheduled scanning of all active watch locations against current hotspots, sending deduplicated email alerts (48h dedup window)
  7. **Watch Location Management** — GET/DELETE for individual watch locations with recent alert history
  8. **Live Data Delivery** — REST API for initial state load + WebSocket push for real-time incident updates to connected browsers
  9. **Replay Browsing** — Users can browse historical snapshots over configurable time ranges (6h/24h/3d/7d) with playback controls
- **Business Dictionary**:
  - **Hotspot**: A satellite-detected thermal anomaly indicating potential fire activity. Characterized by latitude, longitude, confidence, FRP (Fire Radiative Power), satellite source, and acquisition time.
  - **Incident**: A cluster of nearby hotspots grouped by spatial proximity (within 5km). Has a convex hull footprint polygon, centroid, and aggregated metrics.
  - **Watch Location**: A user-defined geographic point with a radius and email for receiving fire proximity alerts. Goes through unverified -> active -> deleted lifecycle.
  - **FRP (Fire Radiative Power)**: Measured in megawatts (MW), indicates fire intensity.
  - **FIRMS**: NASA's Fire Information for Resource Management System — the data source.
  - **MODIS/VIIRS**: Satellite instruments providing fire detection at ~1km and ~375m resolution respectively.
  - **Snapshot**: An hourly point-in-time capture of all hotspots and incidents stored in S3 for replay.

## Component Level Business Descriptions

### Frontend (Next.js Web Application)
- **Purpose**: Provides the user-facing web interface for real-time wildfire monitoring
- **Responsibilities**: Renders interactive map with hotspot dots and incident polygons, connects via WebSocket for live updates, supports replay mode with historical snapshots, provides watch location creation UI

### Backend Lambda Functions
- **Purpose**: Serverless compute layer handling all data processing and API operations
- **Responsibilities**: Data ingestion from NASA FIRMS, incident clustering, alert checking, watch location CRUD, WebSocket connection management, snapshot archival, and state API endpoints

### Infrastructure (AWS SAM)
- **Purpose**: Infrastructure-as-code defining the complete AWS deployment
- **Responsibilities**: DynamoDB tables, S3 buckets, CloudFront CDN, HTTP API Gateway, WebSocket API Gateway, Lambda functions, EventBridge schedules, SES email, and IAM policies
