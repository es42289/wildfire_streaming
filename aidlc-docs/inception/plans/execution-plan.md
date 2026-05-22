# Execution Plan

## Detailed Analysis Summary

### Transformation Scope
- **Transformation Type**: Multi-component feature addition
- **Primary Changes**: New polygon/shapefile watch area input method (frontend UI + backend logic + data model extension)
- **Related Components**: WatchLocationModal, LiveMap, CreateWatchLocation Lambda, CheckAlerts Lambda, WatchLocationsTable

### Change Impact Assessment
- **User-facing changes**: Yes — New "Area" tab in Watch Location modal, polygon drawing on map, polygon overlays on live map
- **Structural changes**: No — No architectural changes; extends existing component patterns
- **Data model changes**: Yes — New `geometry` and `watch_type` fields in WatchLocationsTable (backward compatible, no migration)
- **API changes**: Yes — `POST /alerts/watch` extended to accept polygon geometry (backward compatible)
- **NFR impact**: Minimal — Point-in-polygon adds compute to CheckAlerts Lambda but within existing 120s/512MB limits

### Component Relationships
- **Primary Components**:
  - `frontend/app/components/WatchLocationModal.tsx` — Major change (new tab, file upload, polygon drawing coordination)
  - `frontend/app/components/LiveMap.tsx` — Moderate change (polygon drawing mode, polygon overlay display)
  - `backend/lambdas/create_watch_location/handler.py` — Moderate change (accept geometry, validate polygon area)
  - `backend/lambdas/check_alerts/handler.py` — Moderate change (point-in-polygon logic for polygon watch types)
- **Supporting Components**:
  - `frontend/app/page.tsx` — Minor change (pass polygon drawing state props)
  - `backend/lambdas/manage_watch_location/handler.py` — Minor change (return geometry in GET response)
  - `backend/lambdas/process_incidents/geo_utils.py` — May extend with point-in-polygon utility or create new shared module
- **No Change Required**:
  - `infra/template.yaml` — DynamoDB schema is schemaless; no template changes needed for new fields
  - All other Lambda functions, WebSocket handlers, snapshot/replay functions

### Risk Assessment
- **Risk Level**: Medium
- **Rollback Complexity**: Easy — New fields are additive; removing the feature leaves existing data untouched
- **Testing Complexity**: Moderate — Geometry logic (point-in-polygon, area calculation, file parsing) needs thorough testing including PBT

---

## Workflow Visualization

```mermaid
flowchart TD
    Start(["User Request"])

    subgraph INCEPTION["INCEPTION PHASE"]
        WD["Workspace Detection<br/>COMPLETED"]
        RE["Reverse Engineering<br/>COMPLETED"]
        RA["Requirements Analysis<br/>COMPLETED"]
        US["User Stories<br/>SKIP"]
        WP["Workflow Planning<br/>COMPLETED"]
        AD["Application Design<br/>EXECUTE"]
        UG["Units Generation<br/>SKIP"]
    end

    subgraph CONSTRUCTION["CONSTRUCTION PHASE"]
        FD["Functional Design<br/>EXECUTE"]
        NFRA["NFR Requirements<br/>SKIP"]
        NFRD["NFR Design<br/>SKIP"]
        ID["Infrastructure Design<br/>SKIP"]
        CG["Code Generation<br/>EXECUTE"]
        BT["Build and Test<br/>EXECUTE"]
    end

    Start --> WD
    WD --> RE
    RE --> RA
    RA --> WP
    WP --> AD
    AD --> FD
    FD --> CG
    CG --> BT
    BT --> End(["Complete"])

    style WD fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RE fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RA fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style WP fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style AD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style FD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style CG fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style BT fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style US fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style UG fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style NFRA fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style NFRD fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style ID fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style INCEPTION fill:#BBDEFB,stroke:#1565C0,stroke-width:3px,color:#000
    style CONSTRUCTION fill:#C8E6C9,stroke:#2E7D32,stroke-width:3px,color:#000
    style Start fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000
    style End fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000
    linkStyle default stroke:#333,stroke-width:2px
```

### Text Alternative
```
INCEPTION PHASE:
1. Workspace Detection — COMPLETED
2. Reverse Engineering — COMPLETED
3. Requirements Analysis — COMPLETED
4. User Stories — SKIP
5. Workflow Planning — COMPLETED
6. Application Design — EXECUTE
7. Units Generation — SKIP

CONSTRUCTION PHASE (single unit):
8. Functional Design — EXECUTE
9. NFR Requirements — SKIP
10. NFR Design — SKIP
11. Infrastructure Design — SKIP
12. Code Generation — EXECUTE
13. Build and Test — EXECUTE
```

---

## Phases to Execute

### INCEPTION PHASE
- [x] Workspace Detection (COMPLETED)
- [x] Reverse Engineering (COMPLETED)
- [x] Requirements Analysis (COMPLETED)
- [x] User Stories — SKIP
  - **Rationale**: Single user type (existing app user), clear requirements, no personas or acceptance criteria that user stories would add beyond what's already captured
- [x] Workflow Planning (COMPLETED)
- [ ] Application Design — EXECUTE
  - **Rationale**: New components needed (polygon drawing tool, file upload/parser, point-in-polygon utility). Component methods and business rules need definition before code generation.
- [ ] Units Generation — SKIP
  - **Rationale**: Feature is cohesive — frontend and backend changes are tightly coupled via a single API contract. Single unit of work is sufficient.

### CONSTRUCTION PHASE (Single Unit: polygon-watch-areas)
- [ ] Functional Design — EXECUTE
  - **Rationale**: Complex business logic: point-in-polygon algorithm, area calculation, GeoJSON/KML/Shapefile parsing, multi-polygon handling. Needs detailed design before coding.
- [ ] NFR Requirements — SKIP
  - **Rationale**: NFRs already captured in requirements.md (performance, backward compat). No new tech stack decisions needed — extends existing Python + TypeScript stack.
- [ ] NFR Design — SKIP
  - **Rationale**: No complex NFR patterns to incorporate. Performance constraints are straightforward (Lambda timeout/memory already sufficient).
- [ ] Infrastructure Design — SKIP
  - **Rationale**: No new AWS resources. DynamoDB is schemaless — new fields require no template changes. Same API Gateway endpoints.
- [ ] Code Generation — EXECUTE
  - **Rationale**: Implementation of all frontend and backend changes
- [ ] Build and Test — EXECUTE
  - **Rationale**: Build verification, unit tests, property-based tests for geometry logic

### OPERATIONS PHASE
- [ ] Operations — PLACEHOLDER

## Module Update Sequence
1. **Backend first** — Add point-in-polygon utility, update CreateWatchLocation API, update CheckAlerts logic
2. **Frontend second** — Add polygon tab UI, file parsing, drawing tool, polygon overlay visualization
3. **Tests** — Property-based tests for geometry logic (point-in-polygon, area calculation, file parsing)

## Success Criteria
- **Primary Goal**: Users can create polygon-based watch areas via file upload or map drawing
- **Key Deliverables**:
  - New "Area" tab in Watch Location modal
  - GeoJSON, KML, Shapefile upload support
  - Freeform polygon drawing on map
  - Point-in-polygon alert checking
  - Polygon overlay visualization
  - Property-based tests for geometry logic
- **Quality Gates**:
  - Existing point-type watch locations continue working unchanged
  - PBT passes for all geometry functions
  - 1 sq mi area limit enforced
  - Multi-polygon files handled correctly
