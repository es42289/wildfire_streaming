# Build Instructions — polygon-watch-areas

## Prerequisites
- **Node.js**: v18+ (for Next.js 16.1.6)
- **Python**: 3.10+ (for Lambda functions)
- **AWS SAM CLI**: For local Lambda testing and deployment
- **AWS CLI**: Configured with appropriate credentials

## Build Steps

### 1. Install Frontend Dependencies
```bash
cd frontend
npm install
```

Expected: `shapefile`, `@tmcw/togeojson`, `jszip` in dependencies; `fast-check`, `vitest` in devDependencies.

### 2. Build Frontend
```bash
cd frontend
npx next build
```

Expected output:
```
✓ Compiled successfully
✓ Generating static pages (4/4)
Route (app)
┌ ○ /
└ ○ /_not-found
```

### 3. Verify Backend Lambda Structure
No build step for Python Lambdas (stdlib + boto3 only). Verify files exist:
```bash
# New file
ls backend/lambdas/check_alerts/geo_utils.py

# Modified files
ls backend/lambdas/check_alerts/handler.py
ls backend/lambdas/create_watch_location/handler.py
ls backend/lambdas/manage_watch_location/handler.py
```

### 4. SAM Validate (Infrastructure)
```bash
cd infra
sam validate --template template.yaml
```

No template changes were made for this feature (DynamoDB is schemaless), so this validates existing config.

## Build Artifacts
- `frontend/.next/` — Next.js production build output
- `backend/lambdas/check_alerts/geo_utils.py` — New Python module (deployed with Lambda)
- No new infrastructure artifacts

## Troubleshooting

### TypeScript Compilation Error on `shapefile` module
- **Cause**: Missing type declarations
- **Solution**: Verify `frontend/app/types/shapefile.d.ts` exists with module declarations

### `next build` Fails on Import Errors
- **Cause**: Missing npm dependencies
- **Solution**: Run `npm install` in `frontend/` to install `shapefile`, `@tmcw/togeojson`, `jszip`
