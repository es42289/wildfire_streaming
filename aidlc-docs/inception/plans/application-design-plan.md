# Application Design Plan — Polygon Watch Areas

## Design Plan Steps

- [x] Define new frontend components and modified existing components
- [x] Define new backend utilities and modified Lambda handlers
- [x] Define component method signatures and interfaces
- [x] Define service layer and data flow
- [x] Define component dependencies and communication patterns
- [x] Generate components.md
- [x] Generate component-methods.md
- [x] Generate services.md
- [x] Generate component-dependency.md
- [x] Generate consolidated application-design.md
- [x] Validate design completeness and consistency

---

## Design Questions

Please answer each question by filling in the letter choice after the [Answer]: tag.

### Component Design Questions

## Question 1
For polygon drawing on the map, should we use an existing MapLibre drawing library or build a custom vertex-click polygon tool?

A) Use `@maplibre/maplibre-gl-draw` (fork of mapbox-gl-draw) — mature, feature-rich, but adds a dependency (~50KB)
B) Build a custom lightweight drawing tool using MapLibre's native event handlers — no new dependency, minimal code, full control
C) Use `terra-draw` — library-agnostic drawing tool with MapLibre adapter, modern and lightweight
X) Other (please describe after [Answer]: tag below)

[Answer]: Ill take your best recommendation for best user experience.

## Question 2
For client-side Shapefile (.zip) parsing, which approach should we use?

A) Use `shpjs` npm package — well-known Shapefile-to-GeoJSON converter (~15KB)
B) Use `shapefile` npm package by Mike Bostock (D3 author) — streaming parser, more modern
C) Use a generic approach with JSZip + manual .shp binary parsing — no shapefile-specific dependency
X) Other (please describe after [Answer]: tag below)

[Answer]: B

## Question 3
For client-side KML parsing, which approach should we use?

A) Use `@tmcw/togeojson` npm package — lightweight KML/GPX to GeoJSON converter (~8KB), well-maintained
B) Use native DOMParser to parse KML XML and extract coordinates manually — no dependency
C) Use `togeojson` (original) — older but stable
X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 4
For the backend point-in-polygon algorithm, where should it live?

A) Add to existing `backend/lambdas/process_incidents/geo_utils.py` and share it (Lambda layer or copy to check_alerts)
B) Create a new shared `backend/lambdas/shared/geo_utils.py` module used by both process_incidents and check_alerts
C) Add directly to `backend/lambdas/check_alerts/handler.py` (or a new `geo_utils.py` in that folder) — keep it self-contained
X) Other (please describe after [Answer]: tag below)

[Answer]: I'll follow your recommendation for the best user experience.

## Question 5
For the Watch Location modal tab design, how should the tab state be managed when switching between Point and Area tabs?

A) Independent state — each tab maintains its own form data; switching tabs preserves both
B) Shared state where applicable — name and email are shared between tabs, location-specific fields are tab-specific
X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 6
For polygon area calculation (enforcing the 1 sq mi limit), where should the validation occur?

A) Client-side only — calculate area in the browser before submission, reject immediately
B) Both client-side and server-side — browser validates for UX, backend validates authoritatively
C) Server-side only — keep validation logic centralized in the backend
X) Other (please describe after [Answer]: tag below)

[Answer]: A
