# Implemented Features

This document tracks all features that have been fully implemented in the codebase. **Check this document before creating new specs** to avoid duplicating existing functionality.

---

## Backend Stack

**Status**: ✅ Fully Implemented  
**Location**: `backend/lib/backend-stack.ts`  
**Implemented Date**: [Pre-existing in codebase]

### What This Stack Manages
- S3 bucket (all prefixes: `raw-emails/`, `approved-responses/`, `kb-documents/`)
- Bedrock Knowledge Base with OpenSearch Serverless vector store
- KB Sync Lambda (syncs KB data sources on cron schedule)
- Response Generator Lambda (polls inbound queue, writes to outbound queue)

### Key Resources

**S3 Bucket**: `kcmo-chatbot-${account}-${region}`
- Block public access, enforce SSL, versioned, SSE-S3 encryption
- Removal policy: DESTROY (for PoC/dev)

**Bedrock Knowledge Base**: `kcmo-chatbot-kb`
- Vector store: OpenSearch Serverless
- Data sources: `kb-documents/`, `approved-responses/`
- Embedding model: Amazon Titan Embed Text v2

**KB Sync Lambda**: `kcmo-kb-sync-service`
- Trigger: EventBridge cron (default: 2 AM daily)
- Syncs both KB data sources

**Response Generator Lambda**: `kcmo-response-generator`
- Runtime: Python 3.12, 512 MB, 300s timeout
- Trigger: Polls inbound queue from Email Ingestion & Outbound Stack
- Output: Writes to outbound queue in Email Ingestion & Outbound Stack
- Status: ⚠️ Infrastructure complete, handler is stub

### Configuration
- `bedrockModelId`: Bedrock model for response generation
- `bedrockEmbeddingModelArn`: Embedding model for KB
- `kbSyncSchedule`: Cron schedule for KB sync

---

## Email Ingestion & Outbound Stack

**Status**: ✅ Fully Implemented  
**Location**: `backend/lib/email-ingestion-outbound-stack.ts`  
**Implemented Date**: 2026-03-09

### What This Stack Manages
- Inbound SQS queue (receives S3 notifications)
- Outbound SQS queue (receives from Response Generator)
- S3 event notifications (raw-emails/ → Inbound SQS)
- Email Dispatch Lambda (polls outbound queue, sends via SES)
- SES receipt rules (inbound emails, approved responses)

### Architecture Flow
```
Customer Email → SES → S3 → S3 Notification → Inbound SQS → Response Generator → Outbound SQS → Email Dispatch → SES (staff)
```

### Key Resources

**Inbound SQS Queue**: `kcmo-inbound-queue`
- Encryption: SQS_MANAGED, 300s visibility, 4 days retention
- DLQ: `kcmo-inbound-dlq` (14 days, max 3 retries)
- Trigger source: S3 event notifications

**Outbound SQS Queue**: `kcmo-outbound-queue`
- Encryption: SQS_MANAGED, 300s visibility, 4 days retention
- DLQ: `kcmo-outbound-dlq` (14 days, max 3 retries)
- Trigger source: Response Generator Lambda

**S3 Event Notification**
- Event: OBJECT_CREATED on `raw-emails/` prefix
- Destination: Inbound SQS queue

**Email Dispatch Lambda**: `kcmo-email-dispatch-service`
- Runtime: Python 3.12, 256 MB, 300s timeout
- Trigger: Polls outbound queue (batch size: 1)
- Handler: `backend/lambda/email-dispatch-service/index.py`
- Sends draft review emails to staff via SES
- Email subject: `[AI DRAFT] For: {original_sender}`

**SES Receipt Rules**: `kcmo-chatbot-rules`
- `InboundInquiryRule`: Customer emails → S3 `raw-emails/`
- `ApprovedResponseRule`: Staff CC emails → S3 `approved-responses/`
- Must be set as active in AWS Console after deployment
- Available regions: us-east-1, us-west-2, eu-west-1

### Configuration
- `inboundEmailAddress`: Customer inquiry email address
- `outboundEmailAddress`: Staff CC address for approved responses
- `staffReviewEmail`: Staff reviewer recipient for draft emails

### Stack Props
- `chatbotBucket`: S3 bucket reference (from Backend Stack)

### Exported Resources
- `inboundQueue`: Used by Response Generator Lambda
- `outboundQueue`: Used by Response Generator Lambda

---

## How to Update This Document

When implementing new features:

1. Add to the appropriate stack section (or create new section)
2. Set status: ✅ Fully Implemented | ⚠️ Partial | 🚧 In Progress
3. List what the stack/feature manages (bullet points)
4. Document key resources with essential details only
5. Note configuration variables

**Commit this file with your feature implementation** so teammates know what exists.
