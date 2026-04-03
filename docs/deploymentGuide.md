# Deployment Guide

## Table of Contents

- [Requirements](#requirements)
- [Pre-Deployment](#pre-deployment)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Post-Deployment Verification](#post-deployment-verification)

## Requirements

Before you deploy, you need:

- **AWS Account** with permissions to create Lambda, S3, SQS, SES, ECS, ECR, Bedrock, EventBridge, IAM, and CloudWatch resources
- **AWS CLI** v2 ([install](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)) configured with `aws configure`
- **Node.js** 20+ and **npm**
- **Docker** (for building the web crawler container image)
- **AWS CDK** v2 — install with `npm install -g aws-cdk`
- **Bedrock model access** — enable `Claude Sonnet` (Anthropic) and `Titan Embeddings G1 - Text v2` (Amazon) in your account via Bedrock Console → Model access → Manage model access
- **Verified email addresses in SES** — three addresses you control: inbound inquiry address, outbound/noreply address, and staff review address. SES email receiving is only available in `us-east-1`, `us-west-2`, and `eu-west-1`.

## Pre-Deployment

1. **Clone the repository** and open a terminal in the project root.

2. **Install backend dependencies:**
   ```bash
   cd backend
   npm install
   ```

3. **CDK bootstrap** (once per account/region):
   ```bash
   cdk bootstrap aws://ACCOUNT_ID/REGION
   ```
   Replace `ACCOUNT_ID` with your 12-digit AWS account ID and `REGION` with your deployment region.

4. **Verify email addresses in SES:**
   ```bash
   aws ses verify-email-identity --email-address inbound@yourdomain.com --region us-east-1
   aws ses verify-email-identity --email-address outbound@yourdomain.com --region us-east-1
   aws ses verify-email-identity --email-address staff@yourdomain.com --region us-east-1
   ```
   Click the verification link in each inbox before deploying.

5. **Configure `.env` file:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your values (see Environment Variables below).

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure:

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `INBOUND_EMAIL_ADDRESS` | Address citizens send permit inquiries to | `inbound@yourdomain.com` |
| `OUTBOUND_EMAIL_ADDRESS` | Sender address for outbound staff emails | `outbound@yourdomain.com` |
| `STAFF_REVIEW_EMAIL` | Staff inbox that receives `[AI DRAFT]` emails | `staff@yourdomain.com` |
| `ORIGINAL_ACCOUNT_ID` | AWS account ID where SES identities are verified | `123456789012` |
| `ORIGINAL_ACCOUNT_REGION` | Region of the SES identity account | `us-east-1` |
| `TEST_ACCOUNT_ID` | AWS account ID for CDK deployment | `123456789012` |

### Optional Variables (with defaults)

| Variable | Description | Default |
|----------|-------------|---------|
| `KNOWLEDGE_BASE_NAME` | Bedrock Knowledge Base name | `kcmo-knowledge-base` |
| `BEDROCK_MODEL_ID` | Bedrock inference profile ID | `us.anthropic.claude-sonnet-4-6` |
| `INBOUND_QUEUE_NAME` | SQS inbound queue name | `email-inbound-queue` |
| `OUTBOUND_QUEUE_NAME` | SQS outbound queue name | `email-outbound-queue` |
| `QUEUE_VISIBILITY_TIMEOUT_SEC` | SQS visibility timeout in seconds | `300` |
| `QUEUE_RETENTION_DAYS` | SQS message retention in days | `4` |
| `DLQ_MAX_RECEIVE_COUNT` | Retries before DLQ | `3` |
| `RESPONSE_GENERATOR_TIMEOUT_SEC` | Response Generator Lambda timeout | `300` |
| `RESPONSE_GENERATOR_MEMORY_MB` | Response Generator Lambda memory | `512` |
| `EMAIL_DISPATCH_TIMEOUT_SEC` | Email Dispatch Lambda timeout | `300` |
| `EMAIL_DISPATCH_MEMORY_MB` | Email Dispatch Lambda memory | `256` |
| `LOG_RETENTION_DAYS` | CloudWatch log retention in days | `90` |

## Deployment

1. **Preview changes (optional but recommended):**
   ```bash
   cd backend
   cdk diff --all
   ```

2. **Deploy all stacks:**
   ```bash
   cdk deploy --all --require-approval never
   ```
   CDK deploys stacks in dependency order: `KcmoChatbotCrawlerStack` → `EmailIngestionStack` → `KcmoChatbotKBStack`. Expected deployment time: 15–20 minutes (includes building and pushing the Docker crawler image).

3. **Note the stack outputs.** After deployment completes, CDK prints key outputs:
   - `KcmoChatbotKBStack.KnowledgeBaseId` — Bedrock KB ID
   - `KcmoChatbotCrawlerStack.CrawlerBucketName` — S3 bucket for crawler output
   - `KcmoChatbotKBStack.DataSourceId` — KB docs data source ID

   Or deploy stacks individually in order:
   ```bash
   cdk deploy KcmoChatbotCrawlerStack
   cdk deploy EmailIngestionStack
   cdk deploy KcmoChatbotKBStack
   ```

## Post-Deployment Verification

1. **Activate the SES receipt rule set** (required — AWS does not auto-activate):
   - AWS Console → SES → Email receiving → Rule sets
   - Select the rule set and click **Set as active**
   - Verify two rules exist: one routing inbound inquiries to `raw-emails/`, one routing CC'd replies to `admin-responses/`

2. **Enable Bedrock model access** (if not done already):
   - AWS Console → Bedrock → Model access → Manage model access
   - Enable `Claude Sonnet` (Anthropic) and `Titan Embeddings G1 - Text v2` (Amazon)

3. **Trigger an initial web crawl:**
   - ECS Console → Clusters → `web-crawler-cluster-WebCrawler` → Run new task, or wait for the Sunday 3:00 AM UTC automatic crawl
   - Monitor crawl progress in CloudWatch: `/kcmo-chatbot/web-crawler`

4. **Sync the Knowledge Base:**
   - Lambda Console → `kcmo-kb-sync-service` → Test tab
   - Use event payload: `{ "syncPrefix": "test-kb-docs/" }`
   - Monitor the ingestion job in Bedrock Console → Knowledge Bases → Ingestion jobs (status: `IN_PROGRESS` → `COMPLETE`)

5. **End-to-end test:**
   - Send an email to `INBOUND_EMAIL_ADDRESS` with a permit question
   - Verify an `[AI DRAFT]` email arrives at `STAFF_REVIEW_EMAIL` within 60 seconds
   - If no draft arrives, check CloudWatch logs at `/kcmo-chatbot/response-generator`

6. **Test the continuous learning loop (optional):**
   - Reply to the citizen and CC `OUTBOUND_EMAIL_ADDRESS`
   - Verify the CC'd email appears in S3 under `admin-responses/`
   - Trigger the admin-responses sync: Lambda Test with `{ "syncPrefix": "admin-responses/" }`
