# Design Document: KCMO Email Chatbot

## Overview

The KCMO Email Chatbot is a serverless, AI-powered email triage system for Kansas City, Missouri's Building Permit / Planning and Development department. It receives customer inquiries via AWS SES, generates bilingual draft responses grounded in a curated knowledge base using Amazon Bedrock, and delivers those drafts to staff reviewers via email for human-in-the-loop approval. No response is ever sent directly to a customer — the staff reviewer manually sends the approved reply from their own email client.

This is a proof-of-concept (POC). It does not integrate with permit management systems or replace existing intake workflows.

### Key Design Goals

- Zero customer-facing automation: all outbound responses require human approval
- Serverless-first: Lambda, SQS, SES, S3, Bedrock — no servers to manage
- Minimal Lambda footprint: Response_Generator polls Inbound_Queue directly — no separate ingestion Lambda
- Bilingual: English and Spanish detection and response generation via Bedrock
- Auditable: structured CloudWatch log events for every system action
- Secure: KMS encryption at rest, TLS in transit, IAM least privilege, Secrets Manager for credentials
- Deployable in us-east-1, us-west-2, or eu-west-1 (SES inbound constraint)

---

## Architecture

### High-Level Data Flow

```mermaid
flowchart TD
    Customer([Customer]) -->|Incoming Query| SES_IN[Amazon SES\nInbound_Inquiry_Inbox]
    SES_IN -->|Receipt Rule: store raw email| S3_RAW[Amazon S3\nStores Raw Emails]
    S3_RAW -->|S3 Event Notification| IQ[Amazon SQS\nInbound_Queue]
    IQ_DLQ[SQS\nInbound_DLQ] -.->|failed msgs| IQ
    IQ -->|Poll| RG[Amazon Lambda\nResponse_Generator]
    RG -->|Retrieve and Generate| BEDROCK[Bedrock Model]
    BEDROCK -->|RAG query| KB[Bedrock\nKnowledge Base]
    KB --- S3_VS[S3 Vector Store]
    RG -->|publish draft task| OQ[Amazon SQS\nOutbound_Queue]
    OQ_DLQ[SQS\nOutbound_DLQ] -.->|failed msgs| OQ
    OQ -->|Poll| EDS[Amazon Lambda\nEmail_Dispatch_Service]
    EDS -->|Send AI Draft Email| SES_OUT[Amazon SES\nOutbound_Response_Address]
    EDS -->|Write query+response record| S3_FAQ[S3\nfaq-storage/ prefix]
    S3_FAQ -->|Glue Data Catalog| ATHENA[Amazon Athena\nFAQ Analytics]
    KBA([Knowledge_Base_Admin]) -->|SQL queries| ATHENA
    SES_OUT -->|Forward the AI Generated Email| Admin([Admin / Staff_Reviewer])
    Admin -->|Review: Send Response Email for Retraining| SES_OUT
    SES_OUT -->|Index Admin Response for Retraining| S3_KB[Amazon S3\nKB Documents Storage]
    KBA -->|manual doc upload| S3_KB
    S3_KB -->|Sync| SYNC[Sync Lambda]
    EB[Amazon EventBridge\nCRON Job] -->|Cron Job| SYNC
    SYNC --> KB
    CRAWLER[Amazon ECS Fargate\nWeb_Crawler] -->|deposits docs to kb-documents/| S3_KB
```

> Note: All S3 prefixes (`raw-emails/`, `kb-documents/`, `approved-responses/`, `faq-storage/`, `athena-results/`, `crawler-config/`) live within a single shared bucket named `kcmo-chatbot-{account}-{region}`. The Outbound_Response_Address serves dual purpose: sending draft emails to staff outbound, and receiving CC'd approved responses from staff inbound via a SES receipt rule that routes to the `approved-responses/` prefix. The Outbound_Response_Address is a different SES address from the Inbound_Inquiry_Inbox. The Web_Crawler is an active ECS Fargate service (not future) — it writes crawled content directly to `kb-documents/` via the `S3_PREFIX` environment variable. Multi-URL crawling is configured via `crawler-config/urls.yaml` in S3; the crawler is triggered weekly by EventBridge or on-demand via AWS CLI.

### Component Inventory

| Component | Type | Responsibility |
|---|---|---|
| Response_Generator | Lambda (Python) | Poll Inbound_Queue, fetch raw email from S3, language detection, Bedrock RAG query, draft generation, publish to Outbound_Queue |
| Email_Dispatch_Service | Lambda (Python) | Poll Outbound_Queue, compose and send draft review email via SES SendEmail |
| KB_Sync_Service | Lambda (Python) | Triggered by EventBridge cron; calls Bedrock StartIngestionJob for both S3 data sources |
| Inbound_Queue | SQS | Buffers S3 event notifications for inbound emails |
| Outbound_Queue | SQS | Buffers draft delivery tasks |
| Inbound_DLQ | SQS | Captures failed inbound processing messages |
| Outbound_DLQ | SQS | Captures failed outbound dispatch messages |
| `raw-emails/` prefix | S3 | Stores raw SES-received customer inquiry emails |
| `kb-documents/` prefix | S3 | Stores planning documents (manual uploads + Web Crawler) |
| `approved-responses/` prefix | S3 | Stores staff-approved responses CC'd to Outbound_Response_Address |
| `faq-storage/` prefix | S3 | Stores per-email JSON records (query + draft response) for Athena analytics |
| S3 Vector Store | S3 | Bedrock KB managed vector index storage |
| Bedrock Knowledge Base | Amazon Bedrock | RAG retrieval over both S3 data sources |
| Amazon Athena | Athena | Serverless SQL queries over `faq-storage/` for FAQ analysis |
| AWS Glue Data Catalog | Glue | Schema definition for `faq-storage/` table enabling Athena queries |
| EventBridge Rule | EventBridge | Cron schedules: daily KB sync (KB_Sync_Service) and weekly crawler run (Web_Crawler ECS task) |
| Web_Crawler | ECS Fargate (ECR image) | Active service; crawls public city planning URLs using a multi-phase pipeline (sitemap → BFS → PDF discovery → parallel scraping). Writes output directly to `kb-documents/` prefix via `S3_PREFIX` env var. Supports auto browser-mode detection for JS-rendered sites via crawl4ai. |

---

## Components and Interfaces

### Response_Generator Lambda

Triggered by polling the Inbound_Queue. Each SQS message contains an S3 object key for a raw email stored by SES.

**Responsibilities:**
- Fetch raw email from S3 using the key from the SQS message
- Parse sender, subject, body, timestamp, attachment flags using Python `email` stdlib
- Redact PII from all log output
- Detect language of inquiry body (English/Spanish) via Bedrock prompt
- Query Bedrock Knowledge Base with inquiry text (RAG)
- Generate draft response via Bedrock foundation model in detected language
- If no relevant KB content found: generate "requires manual handling" draft
- Assign internal confidence score (emitted to CloudWatch only, not in draft email)
- Publish draft task to Outbound_Queue
- Emit structured CloudWatch log events for ingestion and draft generation
- On failure after retries: message routes to Inbound_DLQ via SQS redrive policy

**Input (SQS message body):**
```json
{
  "s3_bucket": "kcmo-chatbot-{account}-{region}",
  "s3_key": "raw-emails/2024/01/15/<message-id>.eml",
  "receipt_timestamp": "2024-01-15T10:30:00Z"
}
```

**Output (SQS Outbound_Queue message):**
```json
{
  "email_id": "<uuid>",
  "original_sender": "<email>",
  "original_subject": "How do I get a building permit?",
  "original_body": "...",
  "draft_response": "...",
  "detected_language": "en",
  "has_attachments": false,
  "generated_at": "2024-01-15T10:30:45Z"
}
```

**CloudWatch log events (structured JSON, no PII):**
```json
{ "event_type": "EMAIL_FETCHED", "email_id": "<uuid>", "has_attachments": false, "timestamp": "..." }
{ "event_type": "DRAFT_GENERATED", "email_id": "<uuid>", "detected_language": "en", "confidence_score": 0.87, "timestamp": "..." }
```

**Bedrock prompt strategy:**
- System prompt instructs model to respond only from provided KB context, in the detected language
- If context is empty or insufficient, model produces a "requires manual handling" response
- No KB citations in draft output (post-POC enhancement)

### Email_Dispatch_Service Lambda

Triggered by polling the Outbound_Queue.

**Responsibilities:**
- Compose draft review email with `[AI DRAFT]` subject prefix
- Include original sender address, original subject, original body, and AI draft in email body
- Include instruction to CC Outbound_Response_Address when replying to customer
- If `has_attachments` is true: include attachment notice in email body
- Send via SES SendEmail from Outbound_Response_Address to Staff_Review_Inbox
- Write a JSON record to `faq-storage/` S3 prefix (no PII — sender address excluded)
- Emit structured CloudWatch log event for dispatch
- On failure after retries: message routes to Outbound_DLQ

**FAQ Storage record (written to `faq-storage/year=YYYY/month=MM/day=DD/<email_id>.json`):**
```json
{
  "email_id": "<uuid>",
  "subject": "How do I get a building permit?",
  "query_text": "...",
  "draft_response": "...",
  "detected_language": "en",
  "confidence_score": 0.87,
  "has_attachments": false,
  "dispatched_at": "2024-01-15T10:31:00Z"
}
```

**Draft review email format:**
```
Subject: [AI DRAFT] Re: How do I get a building permit?

--- Original Inquiry ---
From: <customer email>
Subject: How do I get a building permit?

<original inquiry body>

[NOTE: This inquiry contained attachments that require manual review.]

--- AI-Generated Draft Response ---
<draft response text>

---
This draft was generated by the KCMO Email Chatbot. Please review, edit if needed,
and send your approved response directly to the customer from your email client.
To help improve the knowledge base, CC noreply@... when sending your reply.
```

**CloudWatch log event:**
```json
{ "event_type": "DRAFT_DISPATCHED", "email_id": "<uuid>", "recipient": "staff-review-inbox", "timestamp": "..." }
```

### KB_Sync_Service Lambda

Triggered by EventBridge cron rule on a configurable schedule.

**Responsibilities:**
- Call Bedrock `StartIngestionJob` for the Knowledge Base
- Bedrock KB is configured with two S3 data sources: `kb-documents/` and `approved-responses/`
- Both data sources are synced in a single ingestion job
- Emit structured CloudWatch log event with job ID and status
- On Bedrock error: log error with job details for manual retry

---

## Web_Crawler: ECS Fargate Service

The Web_Crawler is a fully implemented ECS Fargate service backed by the `backend/worker/` Python application. It is not a future component — it is wired into the CDK stack via `WebCrawlerConstruct` (`backend/web_crawler_construct/index.ts`).

### Crawl Pipeline (multi-phase)

| Phase | Description |
|---|---|
| Phase 1 | Sitemap discovery — fetch and parse `sitemap.xml` for all page URLs |
| Phase 1b | BFS link crawl fallback — auto-triggered when no sitemap found |
| Phase 1b+ | JS site auto-detection — if BFS finds ≤2 links, relaunches with headless browser (crawl4ai) |
| Phase 1.5 | Document discovery — lightweight HTTP scan for PDF and office doc links |
| Phase 2 | Parallel execution: markdown scraping (aiohttp/browser) + PDF downloads + doc downloads |
| Phase 2.5 | Extra PDF/doc downloads discovered during scraping |
| Phase 2.6 | Optional image downloads |
| Phase 3 | Reports, manifest, `job_summary.json` written to S3 |

### Browser Mode

Controlled by `USE_BROWSER` env var (`auto` | `on` | `off`). In `auto` mode (default), the crawler starts with lightweight aiohttp and only activates a headless browser if the site appears JS-rendered. This keeps costs low for static sites while handling dynamic ones correctly.

### S3 Output Routing

The crawler writes all output under `{S3_PREFIX}/{JOB_ID}/` in the shared bucket. `S3_PREFIX` is set to `kb-documents` by the CDK stack, so files land at:

```
kb-documents/{JOB_ID}/pages/       ← scraped markdown
kb-documents/{JOB_ID}/pdfs/        ← downloaded PDFs
kb-documents/{JOB_ID}/docs/        ← downloaded office docs
kb-documents/{JOB_ID}/status.json  ← job status
kb-documents/{JOB_ID}/manifest.json
```

Bedrock KB is configured with `kb-documents/` as a data source prefix, so it indexes all content regardless of sub-folder depth.

### Key Environment Variables (set by CDK stack)

| Variable | Value | Source |
|---|---|---|
| `USE_S3` | `true` | CDK construct |
| `S3_BUCKET` | `kcmo-chatbot-{account}-{region}` | CDK — `chatbotBucket.bucketName` |
| `S3_PREFIX` | `kb-documents` | CDK construct override |
| `SEED_URL` | e.g. `https://www.kcmo.gov/planning` | `cdk.json` context |
| `SCOPE_TYPE` | `host` | `cdk.json` context |
| `MAX_PAGES` | `5000` | `cdk.json` context |
| `USE_BROWSER` | `auto` | `cdk.json` context |
| `BROWSER_CONCURRENCY` | `6` | `cdk.json` context |
| `CONFIG_S3_KEY` | `crawler-config/urls.yaml` | CDK construct — path to multi-URL config in S3 |

### IAM

The ECS task role is granted `s3:GetObject` and `s3:PutObject` scoped to `kb-documents/*` on the shared bucket. No other permissions are granted.

### Multi-URL Configuration

The crawler supports multiple seed URLs via a YAML config file stored in S3 at `crawler-config/urls.yaml`. The container downloads this file at startup and processes each job sequentially. Each job gets its own `JOB_ID` so outputs never collide in S3.

Example `crawler-config/urls.yaml`:
```yaml
crawl_jobs:
  - source_url: "https://www.kcmo.gov/planning"
    max_pages: 5000
    scope_type: host
  - source_url: "https://www.kcmo.gov/building-permits"
    max_pages: 2000
    scope_type: host
  - source_url: "https://kcmo.gov/city-hall/ordinances"
    max_pages: 1000
    scope_type: path
```

To add or remove URLs, update `crawler-config/urls.yaml` in S3 — no redeployment needed.

### Triggering

**Scheduled (automatic):** An EventBridge cron rule fires weekly (configurable via `crawlerSchedule` in `cdk.json`, default `cron(0 3 ? * SUN *)`) and runs the ECS task. The task downloads `crawler-config/urls.yaml` from S3 and processes all URLs in sequence.

**Ad-hoc (manual):** Anyone with AWS access can trigger an immediate crawl via CLI:
```bash
aws ecs run-task \
  --cluster kcmo-web-crawler-cluster \
  --task-definition kcmo-crawler-task \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-xxx],securityGroups=[sg-xxx],assignPublicIp=ENABLED}"
```
The task reads `crawler-config/urls.yaml` from S3 and processes all configured URLs. No environment variable overrides are needed for normal runs.

Each run generates a unique `JOB_ID` (auto-generated from hostname + timestamp + UUID).

---

## Data Flow: KB Retraining via Approved Responses

1. Staff receives `[AI DRAFT]` email, edits if needed, sends approved reply to customer
2. Staff CCs `noreply@...` (Outbound_Response_Address) in their reply
3. SES receipt rule on Outbound_Response_Address captures the inbound CC and stores it in `approved-responses/` S3 prefix
4. On the next EventBridge cron trigger, KB_Sync_Service calls `StartIngestionJob` with both `kb-documents/` and `approved-responses/` as data sources
5. Bedrock indexes the approved response content into the Knowledge Base vector store
6. Future RAG queries benefit from accumulated staff-approved responses

---

## Data Models

### S3 Bucket

| Bucket | Prefix | Purpose | Encryption | Versioning |
|---|---|---|---|---|
| `kcmo-chatbot-{account}-{region}` | `raw-emails/` | Raw SES-received customer inquiry emails | SSE-S3 | Enabled |
| `kcmo-chatbot-{account}-{region}` | `kb-documents/` | Planning documents (manual uploads + Web Crawler output) | SSE-S3 | Enabled |
| `kcmo-chatbot-{account}-{region}` | `approved-responses/` | Staff-approved responses for KB retraining | SSE-S3 | Enabled |
| `kcmo-chatbot-{account}-{region}` | `faq-storage/` | Per-email JSON records for Athena FAQ analytics (no PII) | SSE-S3 | Enabled |
| `kcmo-chatbot-{account}-{region}` | `athena-results/` | Athena query result output | SSE-S3 | Enabled |
| `kcmo-chatbot-{account}-{region}` | `crawler-config/` | `urls.yaml` — list of seed URLs for the web crawler | SSE-S3 | Enabled |

Single bucket with Block Public Access enabled and SSL enforced. IAM policies scoped to specific prefix ARNs per Lambda.

### Amazon Athena / Glue

A Glue Data Catalog database and table are provisioned by CDK pointing at the `faq-storage/` prefix. The table is partitioned by `year`, `month`, `day` for efficient time-range queries.

**Example queries:**

```sql
-- Most common subjects
SELECT subject, COUNT(*) AS count
FROM faq_storage
GROUP BY subject
ORDER BY count DESC
LIMIT 20;

-- Low-confidence drafts that may need KB improvement
SELECT email_id, subject, confidence_score, dispatched_at
FROM faq_storage
WHERE confidence_score < 0.5
ORDER BY dispatched_at DESC;

-- Volume by language
SELECT detected_language, COUNT(*) AS count
FROM faq_storage
GROUP BY detected_language;
```

Athena query results are stored in a dedicated `athena-results/` prefix in the same bucket.

### SQS Queues

| Queue | Visibility Timeout | Message Retention | Max Receive Count | DLQ |
|---|---|---|---|---|
| `kcmo-inbound-queue` | 300s | 4 days | 3 | `kcmo-inbound-dlq` |
| `kcmo-outbound-queue` | 300s | 4 days | 3 | `kcmo-outbound-dlq` |

Both queues: SSE with AWS managed key, configurable via CDK context parameters.

### EventBridge Rules

| Rule | Schedule | Target |
|---|---|---|
| `kcmo-kb-sync-schedule` | Configurable cron (default: `cron(0 2 * * ? *)` — daily at 2 AM UTC) | KB_Sync_Service Lambda |
| `kcmo-crawler-schedule` | Configurable cron (default: `cron(0 3 ? * SUN *)` — weekly Sunday at 3 AM UTC) | ECS RunTask (Web_Crawler) |

### CloudWatch Log Groups

| Log Group | Retention | Contents |
|---|---|---|
| `/kcmo-chatbot/response-generator` | 90 days | EMAIL_FETCHED + DRAFT_GENERATED events (no PII) |
| `/kcmo-chatbot/email-dispatch` | 90 days | DRAFT_DISPATCHED events |
| `/kcmo-chatbot/kb-sync` | 90 days | KB sync job IDs and statuses |
| `/ecs/web-crawler-WebCrawler` | 14 days | ECS Fargate crawler task stdout — phase transitions, artifact counts, errors |

---

## Correctness Properties

### Property 1: Email parsing completeness

*For any* raw email input, the Response_Generator parser should produce a payload containing non-null values for sender, subject, body, and timestamp.

**Validates: Requirements 1.1, 1.2**

### Property 2: Attachment flag accuracy

*For any* raw email that contains one or more MIME attachments, the parsed payload should have `has_attachments` set to `true`; for any email with no attachments, it should be `false`.

**Validates: Requirements 1.5, 3.5**

### Property 3: PII redaction from logs

*For any* email with a sender address, subject, or body, the structured CloudWatch log output should not contain the raw sender email address, phone number patterns, or personal name fields.

**Validates: Requirements 1.4, 7.3, 8.5**

### Property 4: Draft response always produced

*For any* successfully fetched email, the Response_Generator should produce a non-empty draft response string — either a KB-grounded answer or a "requires manual handling" message.

**Validates: Requirements 2.1, 2.2**

### Property 5: Original inquiry preserved in outbound message

*For any* email processed by Response_Generator, the message published to the Outbound_Queue should contain the original sender address, original subject, and original body text unchanged.

**Validates: Requirements 2.3, 3.2**

### Property 6: Confidence score in logs, not in draft email

*For any* generated draft, the CloudWatch log event of type `DRAFT_GENERATED` should contain a numeric `confidence_score` field, and the Outbound_Queue message body should not contain a `confidence_score` field.

**Validates: Requirements 2.4**

### Property 7: Draft published to Outbound_Queue

*For any* successfully generated draft response, exactly one message should be published to the Outbound_Queue containing the email_id, draft text, and original inquiry fields.

**Validates: Requirements 2.5**

### Property 8: Draft email subject prefix

*For any* original subject line string, the subject line composed by Email_Dispatch_Service should be exactly `"[AI DRAFT] " + original_subject`.

**Validates: Requirements 3.3**

### Property 9: No direct customer email

*For any* draft dispatch task, the SES SendEmail `ToAddresses` field should never equal the original customer sender address — it should always be the Staff_Review_Inbox address.

**Validates: Requirements 3.4**

### Property 10: Attachment notice in draft email

*For any* draft task where `has_attachments` is `true`, the composed draft review email body should contain a notice about attachments requiring manual review.

**Validates: Requirements 3.5**

### Property 11: Retraining instruction in draft email

*For any* draft review email composed by Email_Dispatch_Service, the email body should contain the Outbound_Response_Address as the CC address for retraining.

**Validates: Requirements 6.4**

### Property 12: Language-matched draft response

*For any* email body detected as Spanish (`es`), the draft response language should be Spanish; for any body detected as English (`en`), the draft response language should be English. For ambiguous input, the draft response language should default to English with a flag.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 12: FAQ record written on dispatch

*For any* draft dispatch task, the Email_Dispatch_Service should write exactly one JSON record to the `faq-storage/` prefix containing email_id, subject, query_text, draft_response, detected_language, confidence_score, and dispatched_at — and the record should NOT contain the sender email address.

**Validates: Requirements 9.1, 9.4**

### Property 13: Infrastructure encryption configuration

*For any* S3 bucket or SQS queue defined in the CDK stack, the synthesized CloudFormation template should specify KMS or SSE encryption at rest.

**Validates: Requirements 8.1, 9.4**

### Property 14: DLQ configuration invariant

*For any* SQS queue (Inbound_Queue or Outbound_Queue) defined in the CDK stack, the synthesized CloudFormation template should specify a redrive policy with `maxReceiveCount` of 3 pointing to a corresponding DLQ.

**Validates: Requirements 9.1, 9.2, 9.3**

---

## Error Handling

### Response Generation Failures

| Failure | Handling |
|---|---|
| S3 fetch error (raw email) | Lambda raises exception → SQS retries up to 3 times → Inbound_DLQ; failure logged with S3 key (no PII) |
| Email parse error (malformed MIME) | Log parse error with S3 key; do not publish to Outbound_Queue |
| Bedrock KB query timeout | Retry once with exponential backoff; on second failure, generate "requires manual handling" draft |
| Bedrock model error | Generate "requires manual handling" draft; log error with email_id |
| Outbound_Queue publish error | Lambda raises exception → SQS retry |

### Email Dispatch Failures

| Failure | Handling |
|---|---|
| SES SendEmail throttle | Exponential backoff retry; SQS visibility timeout provides natural retry window |
| SES SendEmail hard failure | Lambda raises exception → SQS retries → Outbound_DLQ after 3 failures; CloudWatch alarm on DLQ depth |

### KB Sync Failures

| Failure | Handling |
|---|---|
| Bedrock StartIngestionJob error | Log error with timestamp; next cron run retries automatically |

### Dead-Letter Queue Monitoring

Both DLQs should have CloudWatch alarms on `ApproximateNumberOfMessagesVisible > 0` to alert operations staff.

---

## Testing Strategy

### Unit Tests

Focus areas:
- Email parser: specific MIME structures (plain text, HTML, multipart, attachments, no-body)
- Draft email composer: subject line formatting, body structure, retraining CC instruction presence
- Language detection fallback: ambiguous input defaults to English with flag
- CloudWatch log emitter: correct event types, field presence, no PII
- CDK stack: synthesized template assertions for encryption, DLQ, IAM policies

### Property-Based Tests

**Library:** `hypothesis` (Python) for Lambda unit tests; `aws-cdk-lib/assertions` for CDK stack tests.

Each property test must run a minimum of 100 iterations. Tag format: `# Feature: kcmo-email-chatbot, Property {N}: {property_text}`

| Property | Test Description | Library |
|---|---|---|
| P1: Email parsing completeness | Generate random email fields; assert all four fields present in parsed output | hypothesis |
| P2: Attachment flag accuracy | Generate emails with/without attachments; assert flag matches | hypothesis |
| P3: PII redaction from logs | Generate emails with realistic sender addresses; assert log output contains no email/phone patterns | hypothesis |
| P4: Draft response always produced | Generate email payloads with varying KB context (including empty); assert non-empty draft | hypothesis |
| P5: Original inquiry preserved | Generate email payloads; assert outbound message fields match input unchanged | hypothesis |
| P6: Confidence score placement | Generate draft outputs; assert CloudWatch log has score, outbound message does not | hypothesis |
| P7: Draft published to queue | Generate email payloads; assert exactly one queue message per draft | hypothesis |
| P8: Subject prefix | Generate arbitrary subject strings; assert composed subject equals `[AI DRAFT] ` + original | hypothesis |
| P9: No direct customer email | Generate draft tasks with random sender addresses; assert To: is never the sender | hypothesis |
| P10: Attachment notice | Generate draft tasks with has_attachments=true; assert body contains attachment notice | hypothesis |
| P11: Retraining CC in email | Generate draft tasks; assert email body contains Outbound_Response_Address as CC instruction | hypothesis |
| P12: Language-matched response | Generate Spanish/English/ambiguous bodies; assert response language matches | hypothesis |
| P12b: FAQ record no PII | Generate dispatch tasks; assert written S3 record contains no sender address field | hypothesis |
| P13: Infrastructure encryption | CDK synth assertions; assert all buckets/queues have encryption | cdk assertions |
| P14: DLQ configuration | CDK synth assertions; assert both queues have redrive policy with maxReceiveCount=3 | cdk assertions |

### Integration Tests

- End-to-end: send test email to SES Inbound_Inquiry_Inbox → verify Outbound_Queue message → verify SES SendEmail called with correct To: address
- Bedrock KB: upload document to `kb-documents/` → trigger KB sync → query KB → verify document content returned
- Retraining: send test email to Outbound_Response_Address → verify email stored in `approved-responses/` S3 prefix

### Test Data

All test data must use placeholder PII: `[email]`, `[name]`, `[phone_number]`. No real customer data in test fixtures.
