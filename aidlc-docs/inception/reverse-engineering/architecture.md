# System Architecture

## System Overview
Wildfire Live Map is a fully serverless application running on AWS. Satellite fire data is ingested on a 5-minute schedule, clustered into incidents, and delivered to browsers via both REST API (initial load) and WebSocket (real-time pushes). Users can create email-based watch locations that trigger alerts when fire activity is detected nearby.

## Architecture Diagram

```mermaid
flowchart TD
    subgraph External["External Data Sources"]
        FIRMS["NASA FIRMS API"]
        OSM["OpenStreetMap Nominatim"]
    end

    subgraph Scheduled["Scheduled Triggers (EventBridge)"]
        SCHED_INGEST["rate(5 min)"]
        SCHED_PROCESS["rate(5 min)"]
        SCHED_ALERTS["rate(5 min)"]
        SCHED_SNAP["rate(1 hour)"]
    end

    subgraph Lambdas["Lambda Functions"]
        INGEST["IngestHotspots"]
        PROCESS["ProcessIncidents"]
        CHECK["CheckAlerts"]
        SNAP["WriteSnapshot"]
        STATE["LatestState"]
        REPLAY["ReplayApi"]
        CREATE["CreateWatchLocation"]
        VERIFY["VerifyEmail"]
        MANAGE["ManageWatchLocation"]
        WSCON["WsConnect"]
        WSDIS["WsDisconnect"]
        WSDEF["WsDefault"]
    end

    subgraph Storage["Data Stores"]
        HOTDB[("HotspotsTable\n(DynamoDB)")]
        INCDB[("IncidentsTable\n(DynamoDB)")]
        WATCHDB[("WatchLocationsTable\n(DynamoDB)")]
        ALERTDB[("AlertHistoryTable\n(DynamoDB)")]
        CURDB[("CursorsTable\n(DynamoDB)")]
        WSDB[("WsConnectionsTable\n(DynamoDB)")]
        S3DATA[("DataBucket\n(S3)")]
        S3WEB[("WebBucket\n(S3)")]
    end

    subgraph APIs["API Layer"]
        HTTP["HTTP API Gateway"]
        WS["WebSocket API Gateway"]
        CF["CloudFront CDN"]
    end

    subgraph Client["Browser"]
        BROWSER["Next.js SPA\n(MapLibre GL)"]
    end

    SES["Amazon SES"]

    FIRMS --> INGEST
    SCHED_INGEST --> INGEST
    INGEST --> HOTDB
    INGEST --> CURDB

    SCHED_PROCESS --> PROCESS
    PROCESS --> HOTDB
    PROCESS --> INCDB
    PROCESS --> WSDB
    PROCESS --> WS

    SCHED_ALERTS --> CHECK
    CHECK --> HOTDB
    CHECK --> WATCHDB
    CHECK --> ALERTDB
    CHECK --> SES

    SCHED_SNAP --> SNAP
    SNAP --> HOTDB
    SNAP --> INCDB
    SNAP --> S3DATA

    HTTP --> STATE
    HTTP --> REPLAY
    HTTP --> CREATE
    HTTP --> VERIFY
    HTTP --> MANAGE

    STATE --> HOTDB
    STATE --> INCDB
    REPLAY --> S3DATA
    CREATE --> WATCHDB
    CREATE --> SES
    VERIFY --> WATCHDB
    MANAGE --> WATCHDB
    MANAGE --> ALERTDB

    WS --> WSCON
    WS --> WSDIS
    WS --> WSDEF
    WSCON --> WSDB
    WSDIS --> WSDB

    CF --> S3WEB
    BROWSER --> CF
    BROWSER --> HTTP
    BROWSER --> WS
    BROWSER --> OSM
```

### Text Alternative
```
Data Flow:
1. NASA FIRMS API -> IngestHotspots Lambda (every 5min) -> HotspotsTable + CursorsTable
2. ProcessIncidents Lambda (every 5min) -> reads HotspotsTable -> writes IncidentsTable -> pushes via WebSocket API
3. CheckAlerts Lambda (every 5min) -> reads HotspotsTable + WatchLocationsTable -> writes AlertHistoryTable -> sends SES emails
4. WriteSnapshot Lambda (every 1hr) -> reads HotspotsTable + IncidentsTable -> writes to S3 DataBucket
5. Browser -> CloudFront -> S3 WebBucket (static assets)
6. Browser -> HTTP API Gateway -> LatestState/ReplayApi/CreateWatchLocation/VerifyEmail/ManageWatchLocation Lambdas
7. Browser -> WebSocket API Gateway -> WsConnect/WsDisconnect/WsDefault Lambdas
```

## Integration Points
- **External APIs**: NASA FIRMS API (fire detection data ingestion via CSV)
- **External APIs**: OpenStreetMap Nominatim (client-side address geocoding)
- **Databases**: 6 DynamoDB tables (hotspots, incidents, watch locations, alert history, cursors, WS connections)
- **Object Storage**: 2 S3 buckets (web static files, data snapshots)
- **Email**: Amazon SES (verification emails, alert emails)
- **CDN**: CloudFront distribution with custom domain

## Infrastructure Components
- **API Layer**: HTTP API Gateway (REST endpoints), WebSocket API Gateway (real-time push)
- **CDN**: CloudFront with S3 OAC, custom domain via parameter, SPA error page routing
- **Networking**: Public APIs with CORS configured for production domain + localhost:3000
- **Deployment Model**: AWS SAM template, all Lambda functions use Python 3.12
