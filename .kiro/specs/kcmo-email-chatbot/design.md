# Design Document: KCMO Email Chatbot

## Overview

The KCMO Email Chatbot is a serverless, AI-powered email triage system for Kansas City, Missouri's Building Permit / Planning and Development department. It receives customer inquiries via AWS SES, generates bilingual draft responses grounded in a curated knowledge base using Amazon Bedrock, and delivers those drafts to staff reviewers via email for human-in-the-loop approval. No response is ever sent directly to a customer — the staff reviewer manually sends the approved reply from their own email client.

This is a proof-of-concept (POC). It does not integrate with permit management systems or replace existing intake workflows.

### Key Design Goals

- Zero customer-facing automation: all outbound responses require human approval
- Serverless-first: Lambda, SQS, SES, DynamoDB, S3, Bedrock — no servers to manage
- Bilingual: English and Spanish detection and response generation via Bedrock
- Auditable: immutable DynamoDB audit log for every system action
- Secure: KMS encryption at rest, TLS in transit, IAM least privilege, Secrets Manager for credentials
- Deployable in us-east-1, us-west-2, or eu-west-1 (SES inbound constraint)

---

## Architecture

### High-Level Data Flow

```mermaid
flowchart TD
    Customer([Customer]) -->|Email to inquiries@...| SES_IN[AWS SES\nInbound_Inquiry_Inbox]
    SES_IN -->|Receipt Rule: store raw email| S3_RAW[S3\nraw-emails/ prefix]
    S3_RAW -->|S3 Event Notification| IQ[SQS\nInbound_Queue]
    IQ_DLQ[SQS\nInbound_DLQ] -.->|failed msgs| IQ
    IQ -->|poll| EIS[Lambda\nEmail_Ingestion_Service]
    EIS -->|store parsed email| DDB[DynamoDB\nEmail Store]
    EIS -->|write audit event| DDB_AUDIT[DynamoDB\nAudit Log]
    EIS -->|trigger| RG[Lambda\nResponse_Generator]
    RG -->|RAG query| KB[Bedrock\nKnowledge Base]
    KB -->|retrieve docs| S3_KB[S3\nkb-documents/ prefix]
    RG -->|generate draft| BEDROCK[Amazon Bedrock\nFoundation Model]
    RG -->|update: draft_response + confidence_score| DDB
    RG -->|publish draft task| OQ[SQS\nOutbound_Queue]
    OQ_DLQ[SQS\nOutbound_DLQ] -.->|failed msgs| OQ
    OQ -->|poll| EDS[Lambda\nEmail_Dispatch_Service]
    EDS -->|SES SendEmail| SES_OUT[AWS SES\nOutbound_Response_Address]
    SES_OUT -->|AI DRAFT email| Staff([Staff_Reviewer\nEmail Inbox])
    Staff -->|approved: forward to customer| Customer2([Customer\nEmail Inbox])
    Staff -->|poor draft: forward to feedback inbox| SES_FB[AWS SES\nFeedback_Inbox]
    SES_FB -->|Receipt Rule| S3_FB[S3\nfeedback/ prefix]
    S3_FB -->|S3 Event| FBS[Lambda\nFeedback_Service]
    FBS -->|store feedback item| DDB_FB[DynamoDB\nFeedback Queue]

    Admin([Knowledge_Base_Admin]) -->|HTTPS| APIGW[API Gateway]
    APIGW -->|Cognito JWT| KBA[Lambda\nKB_Admin_Service]
    KBA -->|view feedback queue| DDB_FB
    KBA -->|view FAQ entries| DDB_FAQ[DynamoDB\nFAQ Store]
    KBA -->|list KB documents| S3_KB

    Admin -->|manual doc upload| S3_KB
    S3_KB -->|S3 Event: new doc| KB

    FUTURE[ECS Fargate\nWeb_Crawler\n- ECR Docker image\n- deposits docs to kb-documents/] -->|writes docs| S3_KB

    EIS -->|FAQ analysis| FAQ[Lambda\nFAQ_Manager]
    FAQ -->|store/update FAQ| DDB_FAQ

    FRONTEND[Next.js Admin UI\nAmplify] -->|API calls| APIGW
    Admin -->|HTTPS| FRONTEND
```

> Note: `S3 raw-emails/ prefix`, `S3 kb-documents/ prefix`, and `S3 retraining/ prefix` are all prefixes within a single shared bucket named `kcmo-chatbot-{account}-{region}`.

### Component Inventory

| Component | Type | Responsibility |
|---|---|---|
| Email_Ingestion_Service | Lambda (Python) | Parse SES-stored emails from S3, store in DynamoDB, trigger Response_Generator |
| Response_Generator | Lambda (Python) | Language detection, Bedrock RAG query, draft generation, publish to Outbound_Queue |
| Email_Dispatch_Service | Lambda (Python) | Poll Outbound_Queue, send draft review email via SES SendEmail |
| Feedback_Service | Lambda (Python) | Process forwarded feedback emails, store in DynamoDB feedback queue |
| KB_Admin_Service | Lambda (Python) | FAQ/feedback queue management, KB document listing |
| FAQ_Manager | Lambda (Python) | Semantic similarity analysis of ingested inquiries, FAQ candidate creation |
| Inbound_Queue | SQS | Buffers S3 event notifications for email ingestion |
| Outbound_Queue | SQS | Buffers draft delivery tasks |
| Inbound_DLQ | SQS | Captures failed inbound processing messages |
| Outbound_DLQ | SQS | Captures failed outbound dispatch messages |
| `raw-emails/` prefix | S3 | Stores raw SES-received email files |
| `kb-documents/` prefix | S3 | Stores planning documents for Bedrock KB; S3 event triggers KB sync on new uploads |
| `feedback/` prefix | S3 | Stores raw forwarded feedback emails |
| Email Store | DynamoDB | Parsed email records |
| Audit Log | DynamoDB | Immutable audit events |
| FAQ Store | DynamoDB | FAQ entries and candidate FAQs |
| Feedback Queue | DynamoDB | Feedback items pending admin review |
| Bedrock Knowledge Base | Amazon Bedrock | RAG retrieval over planning documents |
| Admin UI | Next.js / Amplify | FAQ review, retraining queue, KB document listing |
| Web_Crawler | ECS Fargate (ECR image) | Separate service that crawls public city planning URLs and deposits PDF/Markdown docs to `kb-documents/` prefix, triggering Bedrock KB sync via S3 event |

---

## Components and Interfaces

### Email_Ingestion_Service Lambda

Triggered by SQS messages from the Inbound_Queue. Each message contains an S3 object key for a raw email stored by SES.

**Responsibilities:**
- Fetch raw email from S3
- Parse sender, subject, body, timestamp, attachment flags using Python `email` stdlib
- Redact PII from all log output
- Store parsed email record in DynamoDB Email Store
- Write ingestion audit event to Audit Log
- Invoke Response_Generator Lambda asynchronously (or publish to an internal SNS/direct invoke)
- On failure after retries: message routes to Inbound_DLQ automatically via SQS redrive policy

**Input (SQS message body):**
```json
{
  "s3_bucket": "kcmo-chatbot-{account}-{region}",
  "s3_key": "raw-emails/2024/01/15/<message-id>.eml",
  "receipt_timestamp": "2024-01-15T10:30:00Z"
}
```

**Output (DynamoDB Email Store record):**
```json
{
  "email_id": "<uuid>",
  "s3_key": "raw-emails/2024/01/15/<message-id>.eml",
  "sender_address": "<stored encrypted, redacted from logs>",
  "subject": "How do I get a building permit?",
  "body_text": "...",
  "has_attachments": false,
  "language_hint": null,
  "ingested_at": "2024-01-15T10:30:05Z",
  "status": "INGESTED"
}
```

### Response_Generator Lambda

Invoked by Email_Ingestion_Service after successful ingestion.

**Responsibilities:**
- Detect language of inquiry body (English/Spanish) via Bedrock prompt
- Query Bedrock Knowledge Base with inquiry text (RAG)
- Generate draft response via Bedrock foundation model, in detected language
- If no relevant KB content found: generate "requires manual handling" draft
- Assign internal confidence score (stored in audit log only, not in draft email)
- Publish draft task to Outbound_Queue
- Write draft generation audit event to Audit Log
- Invoke FAQ_Manager Lambda asynchronously

**Bedrock prompt strategy:**
- System prompt instructs model to respond only from provided KB context, in the detected language
- If context is empty or insufficient, model is instructed to produce a "requires manual handling" response
- No KB citations included in draft output (post-POC enhancement)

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

### Email_Dispatch_Service Lambda

Triggered by SQS messages from the Outbound_Queue.

**Responsibilities:**
- Compose draft review email with `[AI DRAFT]` subject prefix
- Include original sender address, original subject, original body, and AI draft in email body
- If `has_attachments` is true: include attachment notice in email body
- Send via SES SendEmail from Outbound_Response_Address to Staff_Review_Inbox
- Write dispatch audit event to Audit Log
- On failure after retries: message routes to Outbound_DLQ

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
To flag this email for retraining, forward this message to: retraining@...
```

### Feedback_Service Lambda

Triggered by S3 event notifications from the `feedback/` prefix (SES receipt rule stores forwarded emails there).

**Responsibilities:**
- Parse forwarded email to extract original email_id (if present in headers/body)
- Store feedback item in DynamoDB Feedback Queue with status `PENDING_REVIEW`
- Write feedback receipt audit event

### KB_Admin_Service Lambda

Exposed via API Gateway (Cognito-protected). Handles admin operations for FAQ management, retraining queue review, and crawler control.

**Endpoints:**

| Method | Path | Description |
|---|---|---|
| GET | /documents | List documents currently in KB (read-only) |
| GET | /feedback | List feedback queue items |
| PATCH | /feedback/{item_id} | Mark feedback item as reviewed |
| GET | /faqs | List FAQ entries with occurrence counts |
| PATCH | /faqs/{faq_id} | Approve/reject candidate FAQ entry |

### FAQ_Manager Lambda

Invoked asynchronously by Response_Generator after each ingestion.

**Responsibilities:**
- Generate embedding for new inquiry using Bedrock Titan Embeddings
- Query DynamoDB FAQ Store for semantically similar existing entries (cosine similarity threshold)
- If match found: increment occurrence count, update recency
- If no match: create candidate FAQ entry with status `CANDIDATE`
- Rank FAQ entries by frequency and recency

---

## Data Models

### DynamoDB: Email Store

**Table name:** `kcmo-emails`  
**Partition key:** `email_id` (String, UUID)

| Attribute | Type | Description |
|---|---|---|
| email_id | S | UUID primary key |
| s3_key | S | S3 object key for raw email |
| sender_address | S | Encrypted sender email (PII — not logged) |
| subject | S | Email subject line |
| body_text | S | Parsed plain-text body |
| has_attachments | BOOL | Whether original email had attachments |
| detected_language | S | `en` or `es` or `unknown` |
| ingested_at | S | ISO 8601 timestamp |
| status | S | `INGESTED` \| `DRAFT_GENERATED` \| `DISPATCHED` \| `FAILED` |
| confidence_score | N | Bedrock response confidence (internal only) |
| draft_response | S | AI-generated draft text |

### DynamoDB: Audit Log

**Table name:** `kcmo-audit-log`  
**Partition key:** `event_id` (String, UUID)  
**Sort key:** `timestamp` (String, ISO 8601)  
**Billing:** On-demand  
**TTL:** None (immutable, no deletion)

> IAM policies on this table grant only `PutItem`. No `UpdateItem`, `DeleteItem`, or `BatchWriteItem` with delete operations are permitted for any Lambda role.

| Attribute | Type | Description |
|---|---|---|
| event_id | S | UUID |
| timestamp | S | ISO 8601 |
| event_type | S | `EMAIL_INGESTED` \| `DRAFT_GENERATED` \| `DRAFT_DISPATCHED` \| `FEEDBACK_RECEIVED` \| `FAQ_PROMOTED` |
| email_id | S | Reference to email record (if applicable) |
| actor | S | Lambda function name or admin user sub |
| details | M | Event-specific metadata (no PII) |
| confidence_score | N | Bedrock confidence score (DRAFT_GENERATED events only) |
| original_draft | S | Original AI text (if staff edited before sending) |
| final_approved_text | S | Final text sent to customer (if applicable) |

### DynamoDB: FAQ Store

**Table name:** `kcmo-faqs`  
**Partition key:** `faq_id` (String, UUID)

| Attribute | Type | Description |
|---|---|---|
| faq_id | S | UUID |
| question_text | S | Representative question text |
| embedding | L | Bedrock Titan embedding vector |
| occurrence_count | N | Number of times matched |
| last_seen_at | S | ISO 8601 timestamp of most recent match |
| status | S | `CANDIDATE` \| `ACTIVE` \| `REJECTED` |
| approved_answer | S | Canonical answer (set when promoted to ACTIVE) |
| created_at | S | ISO 8601 |
| updated_at | S | ISO 8601 |

### DynamoDB: Feedback Queue

**Table name:** `kcmo-feedback`  
**Partition key:** `item_id` (String, UUID)

| Attribute | Type | Description |
|---|---|---|
| item_id | S | UUID |
| original_email_id | S | Reference to original email record |
| forwarded_by | S | Staff reviewer identifier (redacted from logs) |
| raw_s3_key | S | S3 key of forwarded email |
| received_at | S | ISO 8601 |
| status | S | `PENDING_REVIEW` \| `REVIEWED` |
| reviewed_by | S | Admin user sub (set on review) |
| reviewed_at | S | ISO 8601 (set on review) |
| notes | S | Admin notes |

### S3 Buckets

| Bucket | Prefix | Purpose | Encryption | Versioning |
|---|---|---|---|---|
| `kcmo-chatbot-{account}-{region}` | `raw-emails/` | Raw SES-received emails | SSE-KMS | Enabled |
| `kcmo-chatbot-{account}-{region}` | `kb-documents/` | Planning documents for Bedrock KB | SSE-KMS | Enabled |
| `kcmo-chatbot-{account}-{region}` | `feedback/` | Forwarded feedback emails | SSE-KMS | Enabled |

All prefixes share a single bucket with Block Public Access enabled and SSL enforced. IAM policies for each Lambda are scoped to their specific prefix ARN (e.g., `arn:aws:s3:::kcmo-chatbot-*/{prefix}/*`) to enforce least-privilege access.

### SQS Queues

| Queue | Visibility Timeout | Message Retention | Max Receive Count | DLQ |
|---|---|---|---|---|
| `kcmo-inbound-queue` | 300s | 4 days | 3 | `kcmo-inbound-dlq` |
| `kcmo-outbound-queue` | 300s | 4 days | 3 | `kcmo-outbound-dlq` |

Both queues: SSE with AWS managed key, configurable via CDK context parameters (no code changes required).

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: Email parsing completeness

*For any* raw email input (with any combination of sender, subject, body, and timestamp), the Email_Ingestion_Service parser should produce a record that contains non-null values for all four required fields.

**Validates: Requirements 1.1**

### Property 2: Attachment flag accuracy

*For any* raw email that contains one or more MIME attachments, the parsed email record should have `has_attachments` set to `true`; for any email with no attachments, it should be `false`.

**Validates: Requirements 1.5, 3.5**

### Property 3: PII redaction from logs

*For any* email with a sender address, subject, or body, the structured log output produced by Email_Ingestion_Service should not contain the raw sender email address, phone number patterns, or personal name fields.

**Validates: Requirements 1.4, 9.5**

### Property 4: Draft response always produced

*For any* successfully ingested email record, the Response_Generator should produce a non-empty draft response string — either a KB-grounded answer or a "requires manual handling" message.

**Validates: Requirements 2.1, 2.2**

### Property 5: Original inquiry preserved in outbound message

*For any* email record processed by Response_Generator, the message published to the Outbound_Queue should contain the original sender address, original subject, and original body text unchanged from the ingested record.

**Validates: Requirements 2.3, 3.2**

### Property 6: Confidence score in audit log, not in draft email

*For any* generated draft, the audit log event of type `DRAFT_GENERATED` should contain a numeric `confidence_score` field, and the Outbound_Queue message body should not contain a `confidence_score` field.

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

### Property 11: KB admin endpoints require authentication

*For any* HTTP request to a KB admin endpoint (GET /documents, PATCH /retraining/{id}, PATCH /faqs/{id}) that does not include a valid Cognito JWT, the response status code should be 401 or 403.

**Validates: Requirements 4.4**

### Property 13: Language-matched draft response

*For any* email body that is detected as Spanish (`es`), the draft response language should be Spanish; for any email body detected as English (`en`), the draft response language should be English. For any ambiguous input, the draft response language should default to English and the record should be flagged for language verification.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 14: Feedback item creation round-trip

*For any* email forwarded to the Feedback_Inbox, a feedback item should be created in the Feedback Queue DynamoDB table with status `PENDING_REVIEW`, and that item should be retrievable via the GET /feedback admin endpoint.

**Validates: Requirements 6.2, 6.4, 6.5**

### Property 15: Feedback address in draft email

*For any* draft review email composed by Email_Dispatch_Service, the email body should contain the feedback inbox address so staff can forward it for quality review.

**Validates: Requirements 6.3**

### Property 16: FAQ occurrence count monotonically increases

*For any* sequence of semantically similar inquiries processed by FAQ_Manager, the occurrence count of the matching FAQ entry should increase by one for each match, and the `last_seen_at` timestamp should be updated to the most recent inquiry's ingestion time.

**Validates: Requirements 7.1, 7.2, 7.3**

### Property 17: FAQ promotion state transition

*For any* FAQ entry with status `CANDIDATE`, approving it via PATCH /faqs/{faq_id} should result in its status changing to `ACTIVE` and the entry appearing in the active FAQ list.

**Validates: Requirements 7.4**

### Property 18: FAQ list ordering invariant

*For any* list of FAQ entries returned by the GET /faqs endpoint, the entries should be ordered such that no entry with a lower `occurrence_count` appears before an entry with a higher `occurrence_count` (with recency as a tiebreaker).

**Validates: Requirements 7.5**

### Property 19: Infrastructure encryption configuration

*For any* DynamoDB table, S3 bucket, or SQS queue defined in the CDK stack, the synthesized CloudFormation template should specify KMS or SSE encryption at rest.

**Validates: Requirements 9.1, 10.4**

### Property 21: DLQ configuration invariant

*For any* SQS queue (Inbound_Queue or Outbound_Queue) defined in the CDK stack, the synthesized CloudFormation template should specify a redrive policy with `maxReceiveCount` of 3 pointing to a corresponding DLQ.

**Validates: Requirements 10.1, 10.2, 10.3**

---

## Error Handling

### Email Ingestion Failures

| Failure | Handling |
|---|---|
| S3 fetch error (raw email) | Lambda raises exception → SQS retries up to 3 times → message moves to Inbound_DLQ; failure logged with email S3 key (no PII) |
| Email parse error (malformed MIME) | Log parse error with S3 key, store record with `status=FAILED`, write audit event, do not invoke Response_Generator |
| DynamoDB write error | Lambda raises exception → SQS retry → DLQ after 3 failures |
| Response_Generator invocation error | Log error with email_id, update email record status to `FAILED`, write audit event |

### Response Generation Failures

| Failure | Handling |
|---|---|
| Bedrock KB query timeout | Retry once with exponential backoff; on second failure, generate "requires manual handling" draft |
| Bedrock model error | Generate "requires manual handling" draft; log error with email_id |
| Outbound_Queue publish error | Lambda raises exception → caller retries; if persistent, email record status set to `FAILED` |

### Email Dispatch Failures

| Failure | Handling |
|---|---|
| SES SendEmail throttle | Exponential backoff retry; SQS visibility timeout provides natural retry window |
| SES SendEmail hard failure | Lambda raises exception → SQS retries → Outbound_DLQ after 3 failures; alert via CloudWatch alarm on DLQ depth |
| DynamoDB audit write error | Log warning; do not fail the dispatch (best-effort audit for dispatch step) |

### KB Admin Failures

| Failure | Handling |
|---|---|
| Bedrock KB sync error | Log error with run_id; admin can view document list via GET /documents |
| Cognito token validation failure | Return 401 immediately; log attempt without PII |

### Dead-Letter Queue Monitoring

Both DLQs should have CloudWatch alarms on `ApproximateNumberOfMessagesVisible > 0` to alert operations staff. A runbook should document the manual reprocessing procedure.

---

## Testing Strategy

### Dual Testing Approach

Both unit tests and property-based tests are required. They are complementary:
- Unit tests cover specific examples, integration points, and error conditions
- Property-based tests verify universal correctness across randomized inputs

### Unit Tests

Focus areas:
- Email parser: specific MIME structures (plain text, HTML, multipart, attachments, no-body)
- Draft email composer: specific subject line formatting, body structure
- Language detection fallback: ambiguous input defaults to English with flag
- KB admin API: authentication rejection, document list response
- Audit log writer: correct event types and field presence
- CDK stack: synthesized template assertions for encryption, DLQ, IAM policies

### Property-Based Tests

**Library:** `hypothesis` (Python) for Lambda unit tests; `aws-cdk-lib/assertions` for CDK stack tests.

Each property test must run a minimum of 100 iterations. Each test must include a comment referencing the design property it validates.

Tag format: `# Feature: kcmo-email-chatbot, Property {N}: {property_text}`

| Property | Test Description | Library |
|---|---|---|
| P1: Email parsing completeness | Generate random email fields; assert all four fields present in parsed output | hypothesis |
| P2: Attachment flag accuracy | Generate emails with/without attachments; assert flag matches | hypothesis |
| P3: PII redaction from logs | Generate emails with realistic sender addresses; assert log output contains no email/phone patterns | hypothesis |
| P4: Draft response always produced | Generate email records with varying KB context (including empty); assert non-empty draft | hypothesis |
| P5: Original inquiry preserved | Generate email records; assert outbound message fields match input unchanged | hypothesis |
| P6: Confidence score placement | Generate draft outputs; assert audit event has score, outbound message does not | hypothesis |
| P7: Draft published to queue | Generate email records; assert exactly one queue message per draft | hypothesis |
| P8: Subject prefix | Generate arbitrary subject strings; assert composed subject equals `[AI DRAFT] ` + original | hypothesis |
| P9: No direct customer email | Generate draft tasks with random sender addresses; assert To: is never the sender | hypothesis |
| P10: Attachment notice | Generate draft tasks with has_attachments=true; assert body contains attachment notice | hypothesis |
| P11: Auth enforcement | Generate requests without/with invalid tokens to admin endpoints; assert 401/403 | hypothesis |
| P13: Language-matched response | Generate Spanish/English/ambiguous bodies; assert response language matches | hypothesis |
| P14: Feedback round-trip | Generate forwarded emails; assert DynamoDB item created and retrievable | hypothesis |
| P16: FAQ occurrence count | Generate sequences of similar inquiries; assert count increments monotonically | hypothesis |
| P17: FAQ promotion | Generate CANDIDATE FAQ entries; assert PATCH changes status to ACTIVE | hypothesis |
| P18: FAQ ordering | Generate FAQ lists with varying counts; assert ordering invariant holds | hypothesis |
| P19: Audit completeness | Generate full pipeline runs; assert three audit events per email_id | hypothesis |
| P20: Infrastructure encryption | CDK synth assertions; assert all tables/buckets/queues have encryption | cdk assertions |
| P21: DLQ configuration | CDK synth assertions; assert both queues have redrive policy with maxReceiveCount=3 | cdk assertions |

### Integration Tests

- End-to-end: send test email to SES → verify DynamoDB email record created → verify Outbound_Queue message → verify SES SendEmail called with correct To: address
- Bedrock KB: upload document → wait for sync → query KB → verify document content returned
- Feedback: forward test email to feedback address → verify DynamoDB feedback item created

### Test Data

All test data must use placeholder PII: `[email]`, `[name]`, `[phone_number]`. No real customer data in test fixtures.
