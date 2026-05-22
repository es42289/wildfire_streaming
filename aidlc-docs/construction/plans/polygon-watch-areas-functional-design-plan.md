# Functional Design Plan — polygon-watch-areas

## Plan Steps

- [x] Define point-in-polygon algorithm and edge case handling
- [x] Define polygon area calculation formula (lat/lon to sq miles)
- [x] Define file parsing business logic (GeoJSON, KML, Shapefile)
- [x] Define multi-polygon handling rules
- [x] Define polygon drawing interaction rules
- [x] Define API request/response contracts for polygon watch type
- [x] Define alert checking logic for polygon watch locations
- [x] Define domain entities and data structures
- [x] Define business rules and validation constraints
- [x] Identify testable properties for PBT (PBT-01)
- [x] Generate business-logic-model.md
- [x] Generate business-rules.md
- [x] Generate domain-entities.md
- [x] Generate frontend-components.md

---

## Functional Design Questions

Please answer each question by filling in the letter choice after the [Answer]: tag.

## Question 1
If a hotspot lies exactly on a polygon boundary edge, should it be considered "inside" the polygon?

A) Yes — boundary counts as inside (inclusive, avoids missed alerts)
B) No — must be strictly inside (exclusive)
C) No preference — use whatever the ray casting algorithm naturally does
X) Other (please describe after [Answer]: tag below)

[Answer]: A>

## Question 2
Should self-intersecting polygons (bowtie shapes) be accepted?

A) No — reject with an error message explaining the polygon must be simple (non-self-intersecting)
B) Yes — attempt to handle them as-is (may produce unpredictable point-in-polygon results)
C) Auto-fix — detect and attempt to correct self-intersections by splitting into valid polygons
X) Other (please describe after [Answer]: tag below)

[Answer]: A.

## Question 3
When drawing a polygon on the map, should users be able to edit/move individual vertices after placing them, or is it strictly draw-then-confirm?

A) Draw-then-confirm only — place vertices, close polygon, accept or redo entirely
B) Allow vertex editing — after closing, show drag handles on each vertex for adjustment before confirming
X) Other (please describe after [Answer]: tag below)

[Answer]: B.

## Question 4
If a multi-polygon watch location has, say, 3 polygons and a hotspot falls in 2 of them, should the alert count it once or twice?

A) Once — deduplicate across polygons within the same watch location
B) Once per polygon — but this seems unlikely to matter in practice, so just count once
X) Other (please describe after [Answer]: tag below)

[Answer]: A.

## Question 5
For the polygon alert email, should it include a small static map image showing where the hotspots are relative to the polygon, or keep it text-only like the current point-based alert emails?

A) Text-only — consistent with existing email design, simpler to implement
B) Include a static map image (would require a map image generation service or API)
X) Other (please describe after [Answer]: tag below)

[Answer]: A.
