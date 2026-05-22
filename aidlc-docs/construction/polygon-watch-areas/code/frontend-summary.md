# Frontend Code Summary — polygon-watch-areas

## New Files

| File | Purpose |
|---|---|
| `frontend/app/utils/geometry.ts` | Shared geometry utilities: `polygonAreaSqMi`, `isSelfIntersecting`, `autoCloseRing`, `validateCoordinateRanges`, `computeCentroid` |
| `frontend/app/utils/__tests__/geometry.test.ts` | PBT tests (fast-check): 13 tests covering invariants, oracles, idempotence, round-trips |
| `frontend/app/hooks/useFileParser.ts` | Hook for parsing GeoJSON/KML/Shapefile uploads. Returns `ParseResult` with validated `ParsedPolygon[]` |
| `frontend/app/components/AreaWatchTab.tsx` | Area tab UI: file drop zone, draw button, polygon list, name/email/submit |
| `frontend/app/components/PolygonDrawTool.tsx` | MapLibre polygon drawing tool with IDLE→DRAWING→EDITING→IDLE state machine |
| `frontend/app/types/shapefile.d.ts` | Type declarations for `shapefile` npm package |

## Modified Files

| File | Changes |
|---|---|
| `frontend/package.json` | Added `shapefile`, `@tmcw/togeojson`, `jszip` deps; `fast-check`, `vitest` devDeps |
| `frontend/app/components/WatchLocationModal.tsx` | Added [Point]/[Area] tab system, new props for polygon drawing coordination |
| `frontend/app/components/WatchLocationModal.module.css` | Added tab bar, drop zone, polygon list, divider, draw button styles |
| `frontend/app/components/LiveMap.tsx` | Added `polygonDrawMode`, `onPolygonDrawComplete`, `previewPolygons` props; integrated PolygonDrawTool |
| `frontend/app/page.tsx` | Added polygon draw mode state, draw/complete/cancel handlers, preview polygon orchestration |

## New Dependencies
- `shapefile` — Parse Shapefile .zip bundles
- `@tmcw/togeojson` — Convert KML to GeoJSON
- `jszip` — Extract .zip archives
- `fast-check` (dev) — Property-based testing
- `vitest` (dev) — Test runner
