# Requirements Verification Questions — Polygon/Shapefile Watch Areas

Please answer each question by filling in the letter choice after the [Answer]: tag.
If none of the options match your needs, choose the last option (Other) and describe your preference.
Let me know when you're done.

---

## Question 1
What file formats should the shapefile/area upload support?

A) Shapefile (.shp + .shx + .dbf as a .zip bundle)
B) GeoJSON (.geojson / .json)
C) Both Shapefile (.zip) and GeoJSON
D) GeoJSON, KML, and Shapefile (.zip)
X) Other (please describe after [Answer]: tag below)

[Answer]: D.

## Question 2
When drawing a polygon on the map, what drawing tools should be available?

A) Freeform polygon only (click vertices to define shape)
B) Freeform polygon + rectangle tool
C) Freeform polygon + rectangle + circle (drawn as polygon approximation)
X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 3
Should there be a limit on polygon complexity (number of vertices) or area size to prevent performance issues with point-in-polygon checks?

A) Yes — limit to a reasonable max (e.g., 1000 vertices, 10,000 sq mi)
B) No limits — trust the user
C) Soft warning for large/complex polygons but allow them
X) Other (please describe after [Answer]: tag below)

[Answer]: lets limit the area to 1 square mile.

## Question 4
For polygon-based watch locations, the current alert email shows "distance from location" for each hotspot. Since polygons have no center-based radius, how should hotspot alerts be presented?

A) Just show "within area" with no distance — list hotspot details only
B) Show distance from the polygon centroid as an informational reference
C) Show both "within area" and distance from nearest polygon edge
X) Other (please describe after [Answer]: tag below)

[Answer]: A.

## Question 5
Should a single uploaded shapefile/GeoJSON be allowed to contain multiple polygons (e.g., several parcels)?

A) Yes — treat each polygon as a separate watch area under one watch location
B) Yes — merge/union all polygons into one watch area
C) No — only allow a single polygon per upload (reject multi-polygon files)
X) Other (please describe after [Answer]: tag below)

[Answer]: A.

## Question 6
Should polygon watch locations count toward the existing per-email limit (currently max 5 watch locations per email)?

A) Yes — same limit applies (point and polygon locations share the 5-location cap)
B) Yes — but increase the limit (specify new limit after [Answer]: tag)
C) No — polygon watch locations should have a separate limit
X) Other (please describe after [Answer]: tag below)

[Answer]: A.

## Question 7
How should the polygon be stored in DynamoDB? The current WatchLocationsTable stores lat/lon/radius_miles as strings.

A) Store GeoJSON geometry as a JSON string in a new "geometry" field (alongside existing lat/lon for backward compatibility)
B) Store in a completely new field, and migrate the existing point+radius model to also use GeoJSON internally
C) Leave it to design phase — no strong preference
X) Other (please describe after [Answer]: tag below)

[Answer]: A.

## Question 8
Should the drawn/uploaded polygon be displayed on the map as a persistent overlay (similar to the current watch radius circle)?

A) Yes — show the polygon preview while creating, and also allow viewing saved polygon watch locations on the live map
B) Yes — show polygon preview during creation only (not persisted on the live map)
C) Only show during creation in the modal/tab
X) Other (please describe after [Answer]: tag below)

[Answer]: A.

---

## Question 9: Security Extension
Should security extension rules be enforced for this project?

A) Yes — enforce all SECURITY rules as blocking constraints (recommended for production-grade applications)
B) No — skip all SECURITY rules (suitable for PoCs, prototypes, and experimental projects)
X) Other (please describe after [Answer]: tag below)

[Answer]: B.

## Question 10: Property-Based Testing Extension
Should property-based testing (PBT) rules be enforced for this project?

A) Yes — enforce all PBT rules as blocking constraints (recommended for projects with business logic, data transformations, serialization, or stateful components)
B) Partial — enforce PBT rules only for pure functions and serialization round-trips (suitable for projects with limited algorithmic complexity)
C) No — skip all PBT rules (suitable for simple CRUD applications, UI-only projects, or thin integration layers with no significant business logic)
X) Other (please describe after [Answer]: tag below)

[Answer]: A.
