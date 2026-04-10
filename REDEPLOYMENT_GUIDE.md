# Redeployment Guide — Wildfire Live Map

This project was shelved on 2026-04-08. All AWS resources were deleted to eliminate costs.
This guide contains everything an AI assistant needs to stand the project back up from scratch.

---

## Prerequisites

Before redeploying, ensure these tools are installed:

- **AWS CLI** with a profile named `wildfire` configured for account `983102014556`, region `us-east-1`
- **AWS SAM CLI** (install from https://github.com/aws/aws-sam-cli/releases/latest)
- **Python 3.12+**
- **pnpm** (for frontend builds)
- **Docker Desktop** (SAM uses it for builds)

Verify:
```bash
aws sts get-caller-identity --profile wildfire
sam --version
python --version
pnpm --version
docker info
```

---

## Step 1: Re-create the FIRMS API Key SSM Parameter

The Lambda `IngestHotspotsFunction` reads a NASA FIRMS API key from SSM Parameter Store.
The user's FIRMS API key needs to be stored before the stack is deployed.

1. Get a FIRMS API key from: https://firms.modaps.eosdis.nasa.gov/api/area/
2. Store it:
```bash
MSYS_NO_PATHCONV=1 aws ssm put-parameter \
  --name "/wildfire/firms-api-key" \
  --type SecureString \
  --value "THE_FIRMS_API_KEY_HERE" \
  --profile wildfire \
  --region us-east-1
```

**Ask the user for their FIRMS API key** — do not guess or skip this step.

---

## Step 2: Request an ACM Certificate

CloudFront requires an ACM certificate in `us-east-1` for the custom domain.

```bash
MSYS_NO_PATHCONV=1 aws acm request-certificate \
  --domain-name "eliiskeans.com" \
  --subject-alternative-names "*.eliiskeans.com" \
  --validation-method DNS \
  --region us-east-1 \
  --profile wildfire
```

This returns a **Certificate ARN** — save it for Step 3.

### Validate the certificate via DNS

1. Run:
```bash
MSYS_NO_PATHCONV=1 aws acm describe-certificate \
  --certificate-arn "THE_CERT_ARN" \
  --region us-east-1 \
  --profile wildfire \
  --query "Certificate.DomainValidationOptions"
```
2. Add the returned CNAME record in **Cloudflare** under `eliiskeans.com` DNS settings.
   - Type: CNAME
   - Proxy status: **DNS only (gray cloud)**
3. Wait for the certificate status to become `ISSUED` (usually a few minutes).

**This is a manual step** — the user must add the DNS record in Cloudflare.

---

## Step 3: Deploy the SAM Stack

From the project root, deploy the infrastructure:

```bash
cd infra
sam build && sam deploy \
  --stack-name wildfire-live-map \
  --profile wildfire \
  --region us-east-1 \
  --resolve-s3 \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
    DomainName=wildfire-alert.eliiskeans.com \
    CertificateArn=THE_NEW_CERT_ARN \
    AlertFromEmail=alerts@wildfire-alert.eliiskeans.com
```

On Windows with SAM installed via MSI, you may need to use `sam.cmd` instead of `sam`.

After deployment, note the stack outputs:
```bash
MSYS_NO_PATHCONV=1 aws cloudformation describe-stacks \
  --stack-name wildfire-live-map \
  --profile wildfire \
  --region us-east-1 \
  --query "Stacks[0].Outputs"
```

Key outputs needed:
- **WebBucketName** — for frontend deployment
- **CloudFrontDistributionId** — for cache invalidation
- **CloudFrontDomainName** — for the Cloudflare CNAME
- **ApiUrl** — HTTP API endpoint (frontend needs this)
- **WsApiUrl** — WebSocket endpoint (frontend needs this)

---

## Step 4: Update Cloudflare DNS

Add a CNAME record in Cloudflare pointing to the new CloudFront distribution:

| Field | Value |
|-------|-------|
| Type | **CNAME** |
| Name | `wildfire-alert` |
| Target | *(CloudFrontDomainName from Step 3 outputs)* |
| Proxy status | **DNS only (gray cloud)** |

**This is a manual step** — the user must do this in Cloudflare.

---

## Step 5: Verify SES Email Sending

SES is used for alert emails. Check if the domain/email identities still exist:

```bash
aws ses list-identities --profile wildfire --region us-east-1
```

If empty, re-verify:
```bash
aws ses verify-domain-identity --domain wildfire-alert.eliiskeans.com --profile wildfire --region us-east-1
aws ses verify-email-identity --email-address es42289@gmail.com --profile wildfire --region us-east-1
```

The domain verification requires a TXT record in Cloudflare (the CLI will return the value).
The email verification sends a confirmation link to the email address.

If the account is still in the SES sandbox, only verified addresses can receive email.
To send to arbitrary addresses, request production access in the AWS Console under SES > Account dashboard.

---

## Step 6: Build and Deploy Frontend

```bash
cd frontend
pnpm install
pnpm build
```

Before building, check that the frontend config points to the correct API endpoints.
Look for API URL references in `frontend/src/` — they should match the **ApiUrl** and **WsApiUrl** outputs from Step 3.

Deploy to S3 and invalidate CloudFront cache:

```bash
aws s3 sync frontend/dist/ s3://WEB_BUCKET_NAME/ --delete --profile wildfire --region us-east-1

MSYS_NO_PATHCONV=1 aws cloudfront create-invalidation \
  --distribution-id CLOUDFRONT_DIST_ID \
  --paths "/*" \
  --profile wildfire
```

Replace `WEB_BUCKET_NAME` and `CLOUDFRONT_DIST_ID` with actual values from Step 3 outputs.

---

## Step 7: Verify Everything Works

1. Visit `https://wildfire-alert.eliiskeans.com` — should load the frontend
2. Check Lambda schedules are running:
```bash
MSYS_NO_PATHCONV=1 aws logs describe-log-groups \
  --log-group-name-prefix "/aws/lambda/wildfire-live-map" \
  --profile wildfire \
  --region us-east-1
```
3. Wait ~5 minutes, then check DynamoDB for ingested hotspot data:
```bash
MSYS_NO_PATHCONV=1 aws dynamodb scan \
  --table-name wildfire-live-map-hotspots-recent \
  --select COUNT \
  --profile wildfire \
  --region us-east-1
```

---

## Summary of Manual Steps (require user action)

| Step | What | Where |
|------|------|-------|
| 1 | Provide FIRMS API key | User must supply or retrieve from https://firms.modaps.eosdis.nasa.gov |
| 2 | Add ACM validation CNAME | Cloudflare DNS for eliiskeans.com |
| 4 | Add CloudFront CNAME | Cloudflare DNS for eliiskeans.com |
| 5 | Verify SES domain (TXT record) | Cloudflare DNS for eliiskeans.com |
| 5 | Confirm SES email verification | User's email inbox |

## Architecture Reference

| Service | Count | Purpose |
|---------|-------|---------|
| Lambda | 10 functions | Ingest, process, alerts, snapshots, APIs, WebSocket handlers |
| DynamoDB | 6 tables (PAY_PER_REQUEST) | Hotspots, incidents, cursors, watch locations, alert history, WS connections |
| S3 | 2 buckets | Frontend hosting (WebBucket), snapshot data (DataBucket) |
| CloudFront | 1 distribution + OAC | CDN for frontend, HTTPS termination |
| API Gateway v2 | HTTP API + WebSocket API | REST endpoints + real-time updates |
| EventBridge | 4 scheduled rules | Ingest (5min), process incidents (5min), check alerts (5min), snapshots (1hr) |
| SSM Parameter Store | 1 SecureString | FIRMS API key |
| SES | Domain + email identity | Alert email sending |
| ACM | 1 wildcard certificate | HTTPS for CloudFront custom domain |

## AWS Profile & Region

- **Profile:** `wildfire`
- **Region:** `us-east-1`
- **Account ID:** `983102014556`
- **Stack name:** `wildfire-live-map`
- **SAM template:** `infra/template.yaml`
