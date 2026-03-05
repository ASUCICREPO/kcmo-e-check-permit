# Requirements Document

## Introduction

The KCMO Email Chatbot is an AI-powered system for Kansas City, Missouri's Building Permit / Planning and Development department. It uses AWS SES to receive customer inquiries at a dedicated inbound email address and automatically drafts responses using a curated knowledge base of public-facing planning documentation. All AI-generated draft responses are delivered via email to a designated staff reviewer for human review before any reply is sent to the customer. The system supports bilingual (English and Spanish) responses. This is a proof-of-concept (POC) and does not replace existing intake workflows or integrate with permit management systems.

Note: AWS SES inbound email receiving is only available in us-east-1, us-west-2, and eu-west-1. The POC deployment region must be one of these.

## Glossary

- **Chatbot**: The AI-powered system that generates draft email responses to customer inquiries.
- **Inbound_Inquiry_Inbox**: The SES email address (e.g., `inquiries@...`) that receives customer inquiries. SES receipt rules store incoming messages in S3 and publish a notification to the Inbound_Queue.
- **Outbound_Response_Address**: The SES email address (e.g., `noreply@...`) used to send AI draft review emails to staff. Also serves as the retraining address — when staff CC this address while sending approved replies to customers, SES receipt rules capture those emails and store them in the `approved-responses/` S3 prefix. Note: this is a different address from the Inbound_Inquiry_Inbox.
- **Staff_Review_Inbox**: The email inbox accessible to staff reviewers where AI-generated draft responses are delivered for human review.
- **Knowledge_Base**: The structured repository of public-facing planning documentation used to generate responses. Backed by Amazon Bedrock Knowledge Base with two S3 data sources: `kb-documents/` and `approved-responses/`.
- **Response_Generator**: The Lambda function that polls the Inbound_Queue, fetches raw emails from S3, performs language detection, queries the Bedrock Knowledge Base, generates a draft response, and publishes the result to the Outbound_Queue.
- **Email_Dispatch_Service**: The Lambda function that polls the Outbound_Queue and calls SES SendEmail to deliver draft review emails to the Staff_Review_Inbox.
- **KB_Sync_Service**: The Lambda function triggered on a cron schedule by EventBridge that calls Bedrock `StartIngestionJob` to sync both S3 data sources into the Knowledge Base.
- **Staff_Reviewer**: A city employee who receives AI-generated draft responses by email, edits if needed, and manually sends the approved response to the original customer.
- **Bilingual_Responder**: The language detection and response generation capability within the Response_Generator that supports English and Spanish.
- **Knowledge_Base_Admin**: A city employee with permissions to manually place documents in the `kb-documents/` S3 prefix and query the `faq-storage/` prefix via Amazon Athena to analyze frequently asked questions.
- **Web_Crawler**: A separate ECS Fargate service (Docker image from Amazon ECR) that crawls public city planning website URLs, extracts PDF and Markdown documents, and deposits them in the `kb-documents/` S3 prefix. Developed independently; this system integrates with it via the shared S3 prefix.
- **Inbound_Queue**: The SQS queue that buffers S3 event notifications for inbound emails, decoupling email receipt from response generation.
- **Outbound_Queue**: The SQS queue that buffers outbound draft email delivery tasks, decoupling draft generation from email dispatch.
- **Dead_Letter_Queue (DLQ)**: An SQS queue that captures messages that fail processing after the maximum number of retries, for manual inspection and reprocessing.

---

## Requirements

### Requirement 1: Email Ingestion and Draft Triggering

**User Story:** As a Staff_Reviewer, I want the system to automatically receive customer inquiries and trigger draft generation, so that inquiries are handled without manual intervention.

#### Acceptance Criteria

1. WHEN an email is delivered to the Inbound_Inquiry_Inbox, THE system SHALL store the raw email in S3 and publish a notification to the Inbound_Queue via SES receipt rules within 5 minutes of receipt.
2. THE Response_Generator SHALL poll the Inbound_Queue and process each inbound email notification by fetching the raw email from S3.
3. IF an email cannot be processed due to a service error after 3 retry attempts, THEN THE system SHALL move the message to the Inbound Dead_Letter_Queue and log the failure with the email identifier.
4. THE Response_Generator SHALL redact sender PII from all CloudWatch log entries.
5. WHEN an email contains attachments, THE Response_Generator SHALL flag the email as containing attachments and include an attachment notice in the draft review email.

---

### Requirement 2: AI-Powered Draft Response Generation

**User Story:** As a Staff_Reviewer, I want the system to automatically generate a draft response for each ingested inquiry, so that I spend less time composing replies from scratch.

#### Acceptance Criteria

1. WHEN an inbound email is fetched from S3, THE Response_Generator SHALL produce a draft response grounded in the Knowledge_Base within 60 seconds.
2. IF the Response_Generator cannot identify relevant Knowledge_Base content for an inquiry, THEN THE Response_Generator SHALL produce a draft response indicating that the inquiry requires manual staff handling and SHALL NOT fabricate information.
3. THE Response_Generator SHALL include the original customer inquiry text alongside the draft response in the Outbound_Queue message for Staff_Reviewer context.
4. WHEN a draft response is generated, THE Response_Generator SHALL assign a confidence score for internal use and audit logging purposes. The confidence score SHALL NOT be included in the draft email sent to the Staff_Reviewer.
5. WHEN a draft response is generated, THE Response_Generator SHALL publish a message to the Outbound_Queue and THE Email_Dispatch_Service SHALL poll the Outbound_Queue and deliver the draft review email to the Staff_Review_Inbox via SES SendEmail.

> Note: Citations and references to specific Knowledge_Base documents in draft responses are deferred as a post-POC enhancement.

---

### Requirement 3: Human-in-the-Loop Review via Email

**User Story:** As a Staff_Reviewer, I want to receive AI-generated draft responses in my email inbox so that I can review, edit if needed, and manually send the approved response to the customer, ensuring no response reaches a customer without human oversight.

#### Acceptance Criteria

1. WHEN a draft response is generated, THE Email_Dispatch_Service SHALL send a draft review email to the Staff_Review_Inbox using the Outbound_Response_Address.
2. THE draft review email SHALL include the original customer email address, the original subject line, the original inquiry body, and the AI-generated draft response.
3. THE subject line of the draft review email SHALL be prefixed with `[AI DRAFT]` followed by the original subject line (e.g., `[AI DRAFT] Re: How do I get a building permit?`).
4. THE Chatbot SHALL NOT send any email directly to the original customer sender — the Staff_Reviewer is responsible for manually sending the approved response from their email client.
5. WHEN an email contains attachments, THE draft review email SHALL notify the Staff_Reviewer that the original inquiry contained attachments that require manual review.

---

### Requirement 4: Knowledge Base Management

**User Story:** As a Knowledge_Base_Admin, I want to seed the knowledge base with planning documents and have the system automatically index them on a schedule, so that the Response_Generator can answer customer inquiries from current content.

#### Acceptance Criteria

1. THE Knowledge_Base SHALL use two S3 data sources: the `kb-documents/` prefix (planning documents and Web Crawler output) and the `approved-responses/` prefix (staff-approved responses submitted via the Outbound_Response_Address).
2. THE KB_Sync_Service SHALL be triggered on a configurable cron schedule via EventBridge and SHALL call Bedrock `StartIngestionJob` to sync both S3 data sources into the Knowledge Base.
3. THE Knowledge_Base_Admin SHALL be able to manually place PDF and Markdown documents in the `kb-documents/` S3 prefix to seed the knowledge base for the POC.

> Note: A Web_Crawler (ECS Fargate task using a Docker image from Amazon ECR) is being developed as a separate service. It crawls public city planning websites, extracts PDF and Markdown documents, and deposits them into the `kb-documents/` S3 prefix.

---

### Requirement 5: Bilingual Response Capability

**User Story:** As a customer, I want to receive responses in the same language I used to write my inquiry, so that I can understand the information provided.

#### Acceptance Criteria

1. WHEN an inbound email is detected as written in Spanish, THE Response_Generator SHALL generate the draft response in Spanish.
2. WHEN an inbound email is detected as written in English, THE Response_Generator SHALL generate the draft response in English.
3. IF the Response_Generator cannot determine the language of an inquiry with sufficient confidence, THEN THE Response_Generator SHALL generate the draft response in English and SHALL flag the inquiry for Staff_Reviewer language verification.
4. THE Response_Generator SHALL support language detection and response generation for English and Spanish only within this POC scope.

---

### Requirement 6: Knowledge Base Retraining via Approved Responses

**User Story:** As a Staff_Reviewer, I want to contribute approved responses to the knowledge base by CC'ing the outbound address when sending replies to customers, so that the system learns from real staff responses over time.

#### Acceptance Criteria

1. THE system SHALL reuse the Outbound_Response_Address as the retraining address — staff CC this address when sending approved responses to customers, requiring no additional SES address configuration.
2. WHEN an email is received by the Outbound_Response_Address as a CC from staff, THE system SHALL store the email in the `approved-responses/` S3 prefix via SES receipt rule.
3. WHEN the KB_Sync_Service runs on its cron schedule, it SHALL include the `approved-responses/` S3 prefix as a data source in the Bedrock `StartIngestionJob` call, alongside `kb-documents/`.
4. THE draft review email sent to the Staff_Review_Inbox SHALL instruct staff to CC the Outbound_Response_Address when sending their approved reply to the customer, so the response is captured for KB retraining.

---

### Requirement 7: Audit Logging

**User Story:** As a Knowledge_Base_Admin, I want a record of all system actions, so that I can verify compliance, investigate issues, and demonstrate human oversight.

#### Acceptance Criteria

1. THE Chatbot SHALL emit structured CloudWatch log events for every draft generation and draft dispatch action.
2. EACH structured log event SHALL include a non-PII email identifier, event type, timestamp, and relevant metadata (e.g., confidence score for draft generation events).
3. THE Chatbot SHALL NOT include sender PII (name, email address, phone number) in any CloudWatch log entry.
4. CloudWatch log groups SHALL have a configured retention period.

---

### Requirement 8: Security and Data Protection

**User Story:** As a Knowledge_Base_Admin, I want all customer data and system communications to be encrypted and access-controlled, so that the city meets its data protection obligations.

#### Acceptance Criteria

1. THE Chatbot SHALL encrypt all data at rest in S3 using AWS managed keys (KMS).
2. THE Chatbot SHALL enforce TLS for all data in transit.
3. THE Chatbot SHALL store all credentials and API keys in AWS Secrets Manager and SHALL NOT hardcode secrets in source code or configuration files.
4. THE Chatbot SHALL apply IAM least-privilege policies, granting each Lambda function only the minimum permissions required for its specific operations. IAM policies SHALL scope S3 access to specific prefixes using resource ARNs (e.g., `arn:aws:s3:::kcmo-chatbot-*/{prefix}/*`) rather than granting full bucket access.
5. THE Chatbot SHALL redact sender PII (name, email address, phone number) from all CloudWatch log entries.

---

### Requirement 9: Frequently Asked Questions Analytics

**User Story:** As a Knowledge_Base_Admin, I want to query accumulated email interactions to identify frequently asked questions, so that I can prioritize knowledge base improvements based on real usage patterns.

#### Acceptance Criteria

1. WHEN a draft review email is dispatched, THE Email_Dispatch_Service SHALL write a JSON record to the `faq-storage/` S3 prefix containing the email_id, subject, query text, draft response, detected language, confidence score, and dispatch timestamp.
2. THE `faq-storage/` records SHALL be partitioned by date (year/month/day) to enable efficient Athena queries over time ranges.
3. THE system SHALL provision an AWS Glue Data Catalog table pointing at the `faq-storage/` S3 prefix so that Knowledge_Base_Admins can query it via Amazon Athena without manual schema setup.
4. THE `faq-storage/` records SHALL NOT contain sender PII — the sender email address SHALL be omitted from all records written to this prefix.

---

### Requirement 10: Message Queue Reliability**User Story:** As a Knowledge_Base_Admin, I want the SQS queues to be reliable and fault-tolerant, so that no email messages are silently lost due to processing failures.

#### Acceptance Criteria

1. THE Inbound_Queue SHALL have a configured Dead_Letter_Queue to capture messages that fail processing after the maximum number of retries.
2. THE Outbound_Queue SHALL have a configured Dead_Letter_Queue to capture messages that fail processing after the maximum number of retries.
3. WHEN a message in the Inbound_Queue or Outbound_Queue fails processing 3 times, THE Chatbot SHALL move the message to the respective Dead_Letter_Queue.
4. THE Inbound_Queue and Outbound_Queue SHALL use server-side encryption (SSE) with AWS managed keys.
5. THE Chatbot SHALL support configurable visibility timeout and message retention periods for both queues without requiring code changes.