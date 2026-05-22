# Technology Stack

## Programming Languages
- **TypeScript 5** — Frontend (Next.js components, hooks)
- **Python 3.12** — Backend (all Lambda functions)
- **YAML** — Infrastructure (SAM template)

## Frameworks
- **Next.js 16.1.6** — React framework for frontend SPA
- **React 19.2.3** — UI component library
- **MapLibre GL 5.17.0** — Open-source map rendering library

## Infrastructure (AWS Services)
- **AWS Lambda** — Serverless compute (12 functions)
- **Amazon DynamoDB** — NoSQL database (6 tables, PAY_PER_REQUEST billing)
- **Amazon S3** — Object storage (2 buckets: web static files, data snapshots)
- **Amazon CloudFront** — CDN with custom domain and OAC
- **Amazon API Gateway** — HTTP API (REST endpoints) + WebSocket API (real-time push)
- **Amazon EventBridge** — Scheduled triggers for Lambda functions
- **Amazon SES** — Email sending (verification, alerts)
- **AWS SSM Parameter Store** — Secure storage for FIRMS API key

## Build Tools
- **npm** — Frontend package management and build scripts
- **AWS SAM CLI** — Backend/infrastructure build and deployment

## Testing Tools
- None configured
