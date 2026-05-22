# API Documentation

## REST APIs (HTTP API Gateway)

### GET /state/latest
- **Handler**: `backend/lambdas/latest_state/handler.py`
- **Purpose**: Returns current hotspots and incidents as GeoJSON FeatureCollections
- **Request**: No parameters
- **Response**:
  ```json
  {
    "hotspots": {
      "type": "FeatureCollection",
      "features": [
        {
          "type": "Feature",
          "geometry": { "type": "Point", "coordinates": [-120.5, 37.2] },
          "properties": {
            "hotspot_id": "VIIRS_SNPP_NRT_2024-01-15_0300_37.2_-120.5",
            "confidence": 85,
            "frp": 12.5,
            "acq_date": "2024-01-15",
            "acq_time": "0300",
            "satellite": "SNPP"
          }
        }
      ]
    },
    "incidents": {
      "type": "FeatureCollection",
      "features": [
        {
          "type": "Feature",
          "geometry": { "type": "Polygon", "coordinates": [[...]] },
          "properties": {
            "incident_id": "INC-A1B2C3D4",
            "first_seen": "2024-01-15 0100",
            "last_seen": "2024-01-15 0300",
            "hotspot_count": 15,
            "hotspot_count_1h": 3,
            "hotspot_count_6h": 10,
            "intensity": 45.2,
            "avg_confidence": 72.5,
            "centroid_lat": 37.2,
            "centroid_lon": -120.5
          }
        }
      ]
    }
  }
  ```

### GET /replay/list
- **Handler**: `backend/lambdas/replay_api/handler.py`
- **Purpose**: Lists available snapshot timestamps within a time range
- **Request**: Query param `range` (6h, 24h, 3d, 7d; default: 24h)
- **Response**:
  ```json
  {
    "range": "24h",
    "count": 24,
    "snapshots": [
      {
        "key": "snapshots/2024-01-15/03.json",
        "timestamp": "2024-01-15T03:00:00+00:00",
        "date": "2024-01-15",
        "hour": "03"
      }
    ]
  }
  ```

### GET /replay/snapshot/{date}/{hour}
- **Handler**: `backend/lambdas/replay_api/handler.py`
- **Purpose**: Serves a specific snapshot's GeoJSON data
- **Request**: Path params `date` (YYYY-MM-DD), `hour` (HH)
- **Response**: Same format as `/state/latest` with an additional `timestamp` field

### POST /alerts/watch
- **Handler**: `backend/lambdas/create_watch_location/handler.py`
- **Purpose**: Creates a new watch location and sends verification email
- **Request**:
  ```json
  {
    "name": "My Cabin",
    "lat": 37.2,
    "lon": -120.5,
    "radius_miles": 10,
    "email": "user@example.com"
  }
  ```
- **Response** (201):
  ```json
  {
    "location_id": "uuid-string",
    "message": "Check your email to verify this watch location"
  }
  ```
- **Validation**: name (required, max 100), lat (-90..90), lon (-180..180), radius_miles (0..100), email (valid format)
- **Rate Limit**: Max 5 watch locations per email

### GET /alerts/verify
- **Handler**: `backend/lambdas/verify_email/handler.py`
- **Purpose**: Verifies a watch location via token, activates it
- **Request**: Query param `token` (UUID)
- **Response**: HTML page confirming verification status

### GET /alerts/watch/{location_id}
- **Handler**: `backend/lambdas/manage_watch_location/handler.py`
- **Purpose**: Retrieves watch location details and recent alert history
- **Response**:
  ```json
  {
    "location": { "location_id": "...", "name": "...", "lat": "...", "lon": "...", "radius_miles": "...", "status": "active", ... },
    "recent_alerts": [ { "location_id": "...", "hotspot_id": "...", "alerted_at": 1234567890 } ]
  }
  ```

### DELETE /alerts/watch/{location_id}
- **Handler**: `backend/lambdas/manage_watch_location/handler.py`
- **Purpose**: Soft-deletes (deactivates) a watch location
- **Response**: `{ "message": "Watch location deactivated" }`

## WebSocket API

### $connect
- **Handler**: `backend/lambdas/ws_connect/handler.py`
- **Purpose**: Stores connection ID with 24h TTL

### $disconnect
- **Handler**: `backend/lambdas/ws_disconnect/handler.py`
- **Purpose**: Removes connection from table

### $default (action: "ping")
- **Handler**: `backend/lambdas/ws_default/handler.py`
- **Purpose**: Client keepalive, responds with `{ "action": "pong" }`

### Server Push: incidents_updated
- **Origin**: `backend/lambdas/process_incidents/handler.py` (broadcast_update function)
- **Purpose**: Pushes updated incident data to all connected clients
- **Payload**:
  ```json
  {
    "action": "incidents_updated",
    "incidents": [
      {
        "incident_id": "INC-A1B2C3D4",
        "hotspot_count": 15,
        "intensity_max": 45.2,
        "centroid_lat": 37.2,
        "centroid_lon": -120.5,
        "footprint_geojson": "{\"type\":\"Polygon\",\"coordinates\":[...]}"
      }
    ]
  }
  ```

## Data Models

### Hotspot (HotspotsTable)
- **Key**: `hotspot_id` (HASH)
- **Fields**: latitude, longitude, acq_date, acq_time, acq_datetime, confidence (int), frp (string), satellite, brightness, source, ingested_at, expires_at (TTL)

### Incident (IncidentsTable)
- **Key**: `incident_id` (HASH)
- **Fields**: status, first_seen, last_seen, hotspot_count, hotspot_count_1h, hotspot_count_6h, centroid_lat, centroid_lon, intensity_max, avg_confidence, footprint_geojson (JSON string), hotspot_ids (list), updated_at

### WatchLocation (WatchLocationsTable)
- **Key**: `location_id` (HASH)
- **GSIs**: `email-index` (email HASH), `token-index` (verification_token HASH, KEYS_ONLY)
- **Fields**: name, lat (string), lon (string), radius_miles (string), email, status (unverified/active/deleted), verified (bool), verification_token, subscription_id, subscription_status, created_at, verified_at

### AlertHistory (AlertHistoryTable)
- **Key**: `location_id` (HASH) + `hotspot_id` (RANGE)
- **Fields**: alerted_at (epoch), expires_at (TTL, 48h)

### Cursor (CursorsTable)
- **Key**: `source_name` (HASH)
- **Fields**: last_acq_datetime, updated_at

### WsConnection (WsConnectionsTable)
- **Key**: `connection_id` (HASH)
- **Fields**: connected_at (epoch), expires_at (TTL, 24h)
