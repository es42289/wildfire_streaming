# Dependencies

## Internal Dependencies

```mermaid
flowchart TD
    FE["Frontend (Next.js)"]
    HTTP["HTTP API Gateway"]
    WS["WebSocket API Gateway"]

    INGEST["IngestHotspots"]
    PROCESS["ProcessIncidents"]
    CHECK["CheckAlerts"]
    SNAP["WriteSnapshot"]
    STATE["LatestState"]
    REPLAY["ReplayApi"]
    CREATE["CreateWatchLocation"]
    VERIFY["VerifyEmail"]
    MANAGE["ManageWatchLocation"]
    GEO["geo_utils.py"]

    HOTDB[("HotspotsTable")]
    INCDB[("IncidentsTable")]
    WATCHDB[("WatchLocationsTable")]
    ALERTDB[("AlertHistoryTable")]
    CURDB[("CursorsTable")]
    WSDB[("WsConnectionsTable")]
    S3["S3 DataBucket"]

    FE --> HTTP
    FE --> WS

    INGEST --> HOTDB
    INGEST --> CURDB
    PROCESS --> HOTDB
    PROCESS --> INCDB
    PROCESS --> WS
    PROCESS --> GEO
    CHECK --> HOTDB
    CHECK --> WATCHDB
    CHECK --> ALERTDB
    SNAP --> HOTDB
    SNAP --> INCDB
    SNAP --> S3
    STATE --> HOTDB
    STATE --> INCDB
    REPLAY --> S3
    CREATE --> WATCHDB
    VERIFY --> WATCHDB
    MANAGE --> WATCHDB
    MANAGE --> ALERTDB
```

### Text Alternative
```
Frontend -> HTTP API Gateway -> LatestState, ReplayApi, CreateWatchLocation, VerifyEmail, ManageWatchLocation
Frontend -> WebSocket API Gateway -> WsConnect, WsDisconnect, WsDefault

IngestHotspots -> HotspotsTable, CursorsTable
ProcessIncidents -> HotspotsTable, IncidentsTable, WsConnectionsTable, geo_utils.py
CheckAlerts -> HotspotsTable, WatchLocationsTable, AlertHistoryTable
WriteSnapshot -> HotspotsTable, IncidentsTable, S3 DataBucket
LatestState -> HotspotsTable, IncidentsTable
ReplayApi -> S3 DataBucket
CreateWatchLocation -> WatchLocationsTable
VerifyEmail -> WatchLocationsTable
ManageWatchLocation -> WatchLocationsTable, AlertHistoryTable
```

## External Dependencies

### Frontend
| Dependency | Version | Purpose | License |
|---|---|---|---|
| next | 16.1.6 | React framework | MIT |
| react | 19.2.3 | UI library | MIT |
| react-dom | 19.2.3 | React DOM renderer | MIT |
| maplibre-gl | 5.17.0 | Map rendering | BSD-3-Clause |
| typescript | ^5 | Type checking (dev) | Apache-2.0 |
| eslint | ^9 | Linting (dev) | MIT |

### Backend
| Dependency | Version | Purpose | License |
|---|---|---|---|
| boto3 | (Lambda runtime) | AWS SDK for Python | Apache-2.0 |
| botocore | (Lambda runtime) | Low-level AWS SDK | Apache-2.0 |

All backend functions use only Python stdlib + boto3 (included in Lambda runtime). No third-party packages required.
