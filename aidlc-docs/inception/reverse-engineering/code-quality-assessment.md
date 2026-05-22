# Code Quality Assessment

## Test Coverage
- **Overall**: None
- **Unit Tests**: None detected
- **Integration Tests**: None detected
- **E2E Tests**: None detected

## Code Quality Indicators
- **Linting**: ESLint configured for frontend (eslint-config-next)
- **Code Style**: Consistent across both frontend (TypeScript) and backend (Python)
- **Documentation**: Minimal — Python files have brief module docstrings, no inline documentation
- **Type Safety**: TypeScript strict mode for frontend; Python uses no type annotations

## Technical Debt
- **No test coverage** — No tests of any kind exist
- **Hardcoded API URLs** — Frontend has hardcoded API Gateway URLs in LiveMap.tsx, WatchLocationModal.tsx, and ReplayControls.tsx (should be environment variables)
- **Full table scans** — CheckAlerts, LatestState, and WriteSnapshot perform full DynamoDB table scans which won't scale
- **Duplicated scan_all utility** — The `scan_all()` function is copied across multiple Lambda handlers instead of shared
- **Duplicated DecimalEncoder** — The `DecimalEncoder` JSON class is defined in multiple Lambda handlers
- **DynamoDB stores numbers as strings** — WatchLocationsTable stores lat, lon, radius_miles as strings (DynamoDB supports Number type)
- **No error handling on external API** — FIRMS API failures are silently swallowed with just a print statement

## Patterns and Anti-patterns

### Good Patterns
- **TTL-based cleanup** — Hotspots, connections, and alert history use DynamoDB TTL for automatic expiration
- **Cursor-based ingestion** — Prevents re-processing of already-seen data
- **Deduplication** — Alert history prevents repeated notifications for the same hotspot
- **Exponential backoff** — WebSocket reconnection uses proper backoff strategy
- **Soft deletes** — Watch locations use status field rather than hard deletion
- **SPA-friendly CDN** — CloudFront configured with 403/404 -> index.html for client-side routing

### Anti-patterns
- **Hardcoded URLs** — API endpoints hardcoded in frontend components
- **No shared code layer** — Each Lambda copies common utilities rather than sharing a layer
- **No input sanitization logging** — Backend logs don't include request context for debugging
