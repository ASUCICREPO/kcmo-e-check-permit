# Requirements Document

## Introduction

The KCMO Email Chatbot is an AI-powered system for Kansas City, Missouri's Building Permit / Planning and Development department. It uses AWS SES to receive customer inquiries at a dedicated inbound email address and automatically drafts responses using a curated knowledge base of public-facing planning documentation. All AI-generated draft responses are delivered via email to a designated staff reviewer for human review before any reply is sent to the customer. The system supports bilingual (English and Spanish) responses and includes a mechanism for staff to flag emails for retraining. This is a proof-of-concept (POC) and does not replace existing intake workflows or integrate with permit management systems.

Note: AWS SES inbound email receiving is only available in us-east-1, us-west-2, and eu-west-1. The POC deployment region must be one of these.

## Glossary

- **Chatbot**: The AI-powered system that generates draft email responses to customer inquiries.
- **Email_Ingestion_Service**: The component responsible for receiving inbound emails via AWS SES receipt rules, storing raw emails in S3, and triggering a Lambda function for ingestion processing.
- **Inbound_Inquiry_Inbox**: The SES email address (e.g., `inquiries@...`) that receives customer inquiries. SES receipt rules route incoming messages to S3 and/or trigger the Email_Ingestion_Service Lambda.
- **Outbound_Response_Address**: The SES email address (e.g., `noreply@...`) used to send draft review emails to staff and, post-approval, approved responses to customers.
- **Staff_Review_Inbox**: The SES email address accessible to staff reviewers where AI-generated draft responses are delivered for human review.
- **Knowledge_Base**: The structured repository of public-facing planning documentation used to generate responses.
- **Response_Generator**: The AI component (backed by Amazon Bedrock) that produces draft responses from the Knowledge_Base.
- **Feedback_Inbox**: A dedicated email address where staff can forward poor-quality AI drafts to flag them for knowledge base improvement and quality review.
- **Staff_Reviewer**: A city employee who receives AI-generated draft responses by email, edits if needed, and manually sends the approved response to the original customer.
- **FAQ_Manager**: The component that identifies, stores, and surfaces frequently asked questions and their approved answers.
- **Bilingual_Responder**: The component responsible for detecting inquiry language and generating responses in English or Spanish.
- **Audit_Log**: An immutable record of all system actions including email receipt, draft generation, review decisions, and email delivery.
- **Knowledge_Base_Admin**: A city employee with permissions to manually place documents in the `kb-documents/` S3 prefix, review the feedback queue, and manage FAQ entries.
- **Web_Crawler**: A separate ECS Fargate service (Docker image from Amazon ECR) that crawls public city planning website URLs, extracts PDF and Markdown documents, and deposits them in the `kb-documents/` S3 prefix. Developed independently; this system integrates with it via the shared S3 prefix.
- **Inbound_Queue**: The SQS queue that buffers inbound email notifications from SES receipt rules, decoupling email receipt from ingestion processing.
- **Outbound_Queue**: The SQS queue that buffers outbound draft email delivery tasks, decoupling draft generation from email dispatch.
- **Email_Dispatch_Service**: The Lambda function that polls the Outbound_Queue and calls SES SendEmail to deliver draft review emails to the Staff_Review_Inbox.
- **Dead_Letter_Queue (DLQ)**: An SQS queue that captures messages that fail processing after the maximum number of retries, for manual inspection and reprocessing.

---

## Requirements

### Requirement 1: Email Ingestion

**User Story:** As a Staff_Reviewer, I want the system to automatically receive customer inquiries sent to the city's inbound inquiry address, so that inquiries are captured without manual forwarding or copy-paste.

#### Acceptance Criteria

1. WHEN an email is delivered to the Inbound_Inquiry_Inbox, THE Email_Ingestion_Service SHALL ingest the email including sender address, subject, body, and timestamp within 5 minutes of receipt via SES receipt rules.
2. WHEN an SES receipt rule stores a raw email in S3, THE Email_Ingestion_Service SHALL publish a notification message to the Inbound_Queue and the Email_Ingestion_Service Lambda SHALL poll the Inbound_Queue to process incoming emails.
3. IF an email cannot be ingested due to a service error after 3 retry attempts, THEN THE Email_Ingestion_Service SHALL move the message to the Inbound Dead_Letter_Queue and log the failure with the email identifier.
4. THE Email_Ingestion_Service SHALL store ingested emails in an encrypted data store with sender PII redacted from logs.
5. WHEN an email contains attachments, THE Email_Ingestion_Service SHALL ingest the email body and metadata and flag the email as containing attachments for Staff_Reviewer attention.

---

### Requirement 2: AI-Powered Draft Response Generation

**User Story:** As a Staff_Reviewer, I want the system to automatically generate a draft response for each ingested inquiry, so that I spend less time composing replies from scratch.

#### Acceptance Criteria

1. WHEN an email is successfully ingested, THE Response_Generator SHALL produce a draft response grounded in the Knowledge_Base within 60 seconds.
2. IF the Response_Generator cannot identify relevant Knowledge_Base content for an inquiry, THEN THE Response_Generator SHALL produce a draft response indicating that the inquiry requires manual staff handling and SHALL NOT fabricate information.
3. THE Response_Generator SHALL preserve the original customer inquiry text alongside the draft response for Staff_Reviewer context.
4. WHEN a draft response is generated, THE Response_Generator SHALL assign a confidence score for internal use and audit logging purposes. The confidence score SHALL NOT be included in the draft email sent to the Staff_Reviewer.
5. WHEN a draft response is generated, THE Response_Generator SHALL publish a message to the Outbound_Queue and THE Email_Dispatch_Service SHALL poll the Outbound_Queue and deliver the draft review email to the Staff_Review_Inbox via SES SendEmail.

> Note: Citations and references to specific Knowledge_Base documents in draft responses are deferred as a post-POC enhancement.

---

### Requirement 3: Human-in-the-Loop Review via Email

**User Story:** As a Staff_Reviewer, I want to receive AI-generated draft responses in my email inbox so that I can review, edit if needed, and manually send the approved response to the customer, ensuring no response reaches a customer without human oversight.

#### Acceptance Criteria

1. WHEN a draft response is generated, THE Response_Generator SHALL send a draft review email to the Staff_Review_Inbox using the Outbound_Response_Address.
2. THE draft review email sent to the Staff_Review_Inbox SHALL include the original customer email address, the original subject line, the original inquiry body, and the AI-generated draft response.
3. THE subject line of the draft review email SHALL be prefixed with `[AI DRAFT]` followed by the original subject line (e.g., `[AI DRAFT] Re: How do I get a building permit?`).
4. THE Chatbot SHALL NOT send any email directly to the original customer sender — the Staff_Reviewer is responsible for manually sending the approved response from their email client.
5. WHEN an email contains attachments, THE draft review email SHALL notify the Staff_Reviewer that the original inquiry contained attachments that require manual review.

---

### Requirement 4: Knowledge Base Management

**User Story:** As a Knowledge_Base_Admin, I want to seed the knowledge base with planning documents and have the system automatically index them, so that the Response_Generator can answer customer inquiries from current content.

#### Acceptance Criteria

1. THE Knowledge_Base SHALL use the `kb-documents/` prefix of the shared S3 bucket as its document intake point — any document placed in that prefix SHALL be eligible for Bedrock KB indexing.
2. WHEN a new document is placed in the `kb-documents/` S3 prefix, THE Knowledge_Base SHALL trigger a Bedrock KB sync via S3 event notification to index the new content.
3. THE Knowledge_Base_Admin SHALL be able to manually place PDF and Markdown documents in the `kb-documents/` S3 prefix to seed the knowledge base for the POC.
4. THE Knowledge_Base SHALL require Knowledge_Base_Admin authentication via Amazon Cognito before permitting access to admin endpoints for viewing indexed documents or managing the retraining queue.

> Note: A Web_Crawler (ECS Fargate task using a Docker image from Amazon ECR) is being developed as a separate service. It crawls public city planning websites, extracts PDF and Markdown documents, and deposits them into the `kb-documents/` S3 prefix. This system integrates with it via the shared S3 prefix and the S3 event-triggered Bedrock KB sync.

---

### Requirement 5: Bilingual Response Capability

**User Story:** As a customer, I want to receive responses in the same language I used to write my inquiry, so that I can understand the information provided.

#### Acceptance Criteria

1. WHEN an ingested email is detected as written in Spanish, THE Bilingual_Responder SHALL generate the draft response in Spanish.
2. WHEN an ingested email is detected as written in English, THE Bilingual_Responder SHALL generate the draft response in English.
3. IF the Bilingual_Responder cannot determine the language of an inquiry with sufficient confidence, THEN THE Bilingual_Responder SHALL generate the draft response in English and SHALL flag the inquiry for Staff_Reviewer language verification.
4. THE Bilingual_Responder SHALL support language detection and response generation for English and Spanish only within this POC scope.

---

### Requirement 6: Quality Feedback Loop

**User Story:** As a Staff_Reviewer, I want to forward poor-quality AI drafts to a dedicated feedback inbox, so that the knowledge base can be improved over time based on real failure cases.

#### Acceptance Criteria

1. THE Feedback_Inbox SHALL accept emails forwarded by staff to a designated feedback email address.
2. WHEN an email is received by the Feedback_Inbox, THE Feedback_Inbox SHALL store the email and associate it with a feedback queue for Knowledge_Base_Admin review.
3. THE Chatbot SHALL provide a mechanism for Staff_Reviewers to flag an inquiry and its draft response as a quality issue by forwarding the draft review email to the Feedback_Inbox.
4. WHEN a Staff_Reviewer forwards a draft review email to the Feedback_Inbox, THE Feedback_Inbox SHALL add the inquiry and draft to the feedback queue.
5. THE Knowledge_Base_Admin SHALL be able to view all items in the feedback queue and mark each as reviewed.

---

### Requirement 7: Frequently Asked Questions Identification

**User Story:** As a Knowledge_Base_Admin, I want the system to identify and surface frequently asked questions, so that I can prioritize knowledge base improvements and create canonical answers.

#### Acceptance Criteria

1. THE FAQ_Manager SHALL analyze ingested inquiries and identify questions that match or are semantically similar to previously received inquiries.
2. WHEN an inquiry is identified as a frequently asked question, THE FAQ_Manager SHALL associate it with an existing FAQ entry or create a new candidate FAQ entry.
3. THE Knowledge_Base SHALL provide Knowledge_Base_Admins with access to current FAQ entries and their occurrence counts.
4. WHEN a Knowledge_Base_Admin approves a candidate FAQ entry, THE FAQ_Manager SHALL promote it to the active FAQ list and make it available to the Response_Generator as a high-priority knowledge source.
5. THE FAQ_Manager SHALL rank FAQ entries by frequency of occurrence and recency.

---

### Requirement 8: Audit Logging and Traceability

**User Story:** As a Knowledge_Base_Admin, I want a complete audit trail of all system actions, so that I can verify compliance, investigate issues, and demonstrate human oversight.

#### Acceptance Criteria

1. THE Audit_Log SHALL record every email ingestion event including timestamp, inbox source, and a non-PII email identifier.
2. THE Audit_Log SHALL record every draft response generation event including the confidence score.
3. THE Audit_Log SHALL record every draft review email delivery event including the timestamp and the Staff_Review_Inbox recipient.
4. THE Audit_Log SHALL record every email delivery event including the timestamp and the identity of the approving Staff_Reviewer.
5. THE Audit_Log SHALL be immutable — once written, log entries SHALL NOT be modified or deleted by any user role.
6. IF a Staff_Reviewer edits a draft response before sending, THEN THE Audit_Log SHALL record both the original AI-generated text and the final approved text.

---

### Requirement 9: Security and Data Protection

**User Story:** As a Knowledge_Base_Admin, I want all customer data and system communications to be encrypted and access-controlled, so that the city meets its data protection obligations.

#### Acceptance Criteria

1. THE Chatbot SHALL encrypt all data at rest in DynamoDB and S3 using AWS managed keys (KMS).
2. THE Chatbot SHALL enforce HTTPS/TLS for all API endpoints and data in transit.
3. THE Chatbot SHALL store all credentials and API keys in AWS Secrets Manager and SHALL NOT hardcode secrets in source code or configuration files.
4. THE Chatbot SHALL apply IAM least-privilege policies, granting each Lambda function only the minimum permissions required for its specific operations. IAM policies SHALL scope S3 access to specific prefixes using resource ARNs (e.g., `arn:aws:s3:::kcmo-chatbot-*/{prefix}/*`) rather than granting full bucket access.
5. THE Chatbot SHALL redact sender PII (name, email address, phone number) from all CloudWatch log entries.

---

### Requirement 10: Message Queue Reliability

**User Story:** As a Knowledge_Base_Admin, I want the SQS queues to be reliable and fault-tolerant, so that no email messages are silently lost due to processing failures.

#### Acceptance Criteria

1. THE Inbound_Queue SHALL have a configured Dead_Letter_Queue to capture messages that fail processing after the maximum number of retries.
2. THE Outbound_Queue SHALL have a configured Dead_Letter_Queue to capture messages that fail processing after the maximum number of retries.
3. WHEN a message in the Inbound_Queue or Outbound_Queue fails processing 3 times, THE Chatbot SHALL move the message to the respective Dead_Letter_Queue.
4. THE Inbound_Queue and Outbound_Queue SHALL use server-side encryption (SSE) with AWS managed keys.
5. THE Chatbot SHALL support configurable visibility timeout and message retention periods for both queues without requiring code changes.
