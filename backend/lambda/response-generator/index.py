"""
Response Generator Lambda

Trigger: SQS InboundQueue (each message is an S3 PUT event notification
         for a new raw email in the raw-emails/ prefix).

Flow:
  1. Parse the S3 notification to get bucket + key of the raw email.
  2. Fetch the RFC 2822 email from S3.
  3. Extract sender, subject, and plain-text body.
  4. Call Bedrock Knowledge Base RetrieveAndGenerate to draft a response.
  5. Publish the draft to the Outbound SQS queue for staff review.
"""
import datetime
import email as email_lib
import json
import logging
import os

import boto3
from botocore.exceptions import ClientError

logger = logging.getLogger()
logger.setLevel(logging.INFO)

s3 = boto3.client('s3')
sqs = boto3.client('sqs')
bedrock_agent_runtime = boto3.client('bedrock-agent-runtime')

KNOWLEDGE_BASE_ID   = os.environ['KNOWLEDGE_BASE_ID']
BEDROCK_MODEL_ARN   = os.environ['BEDROCK_MODEL_ARN']
OUTBOUND_QUEUE_URL  = os.environ['OUTBOUND_QUEUE_URL']
EMAIL_BUCKET_NAME   = os.environ['EMAIL_BUCKET_NAME']
LOGS_BUCKET_NAME    = os.environ['LOGS_BUCKET_NAME']

_raw = os.environ.get('ALLOWED_SENDERS', '')
ALLOWED_SENDERS = {s.strip().lower() for s in _raw.split(',') if s.strip()}

# Prompt injected into the RetrieveAndGenerate call.
# $search_results$ and $query$ are Bedrock template variables.
_PROMPT_TEMPLATE = """\
You are a staff member in the City of Kansas City, Missouri (KCMO) City Planning and \
Development department. Using only the knowledge base context provided below, draft a \
concise, professional response to the resident's inquiry — matching the tone and style \
of a KCMO staff email.

Response style guidelines:
- Open with "Hi [first name]," if the sender's name is known, otherwise use \
"Good morning," or "Good afternoon,"
- Answer the question directly in the first sentence — no preamble or restating \
the question.
- Cite specific code sections, Information Bulletins (IB numbers), or IRC/IBC \
section numbers wherever available (e.g., "per 88-445-07", "please see IB100", \
"per 2018 IBC Section 309").
- Keep the response short: typically 1–4 sentences. Do not over-explain.
- If the knowledge base does not contain enough information, say so briefly and \
advise the resident to contact the department directly.
- If the inquiry is outside the scope of permits or development (e.g., complaints, \
tenant disputes), politely redirect to the appropriate department.
- Do not invent code sections, IB numbers, or requirements not present in the context.
- End with: "Thank you,\\nKCMO e-Check Permit Office"

Knowledge base context:
$search_results$

Resident inquiry:
$query$

Draft response:\
"""


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _parse_raw_email(raw_bytes: bytes) -> dict:
    """Return sender, subject, and plain-text body from RFC 2822 bytes."""
    msg = email_lib.message_from_bytes(raw_bytes)
    sender = msg.get('From', '')
    subject = msg.get('Subject', '(no subject)')

    body = ''
    if msg.is_multipart():
        for part in msg.walk():
            if part.get_content_type() == 'text/plain':
                payload = part.get_payload(decode=True)
                if payload:
                    charset = part.get_content_charset() or 'utf-8'
                    body = payload.decode(charset, errors='replace')
                    break
    else:
        payload = msg.get_payload(decode=True)
        if payload:
            charset = msg.get_content_charset() or 'utf-8'
            body = payload.decode(charset, errors='replace')

    return {
        'sender': sender,
        'subject': subject,
        'body': body.strip(),
    }


def _generate_draft(subject: str, body: str) -> str:
    """Call Bedrock RetrieveAndGenerate and return the generated text."""
    prompt_text = f'Subject: {subject}\n\nInquiry:\n{body}'

    response = bedrock_agent_runtime.retrieve_and_generate(
        input={'text': prompt_text},
        retrieveAndGenerateConfiguration={
            'type': 'KNOWLEDGE_BASE',
            'knowledgeBaseConfiguration': {
                'knowledgeBaseId': KNOWLEDGE_BASE_ID,
                'modelArn': BEDROCK_MODEL_ARN,
                'retrievalConfiguration': {
                    'vectorSearchConfiguration': {
                        'numberOfResults': 5,
                    },
                },
                'generationConfiguration': {
                    'promptTemplate': {
                        'textPromptTemplate': _PROMPT_TEMPLATE,
                    },
                    'inferenceConfig': {
                        'textInferenceConfig': {
                            'maxTokens': 1024,
                            'temperature': 0.3,
                        },
                    },
                },
            },
        },
    )
    return response['output']['text']


def _publish_draft(
    email_id: str,
    sender: str,
    subject: str,
    original_body: str,
    draft_response: str,
) -> None:
    """Send the draft response message to the outbound SQS queue."""
    message = {
        'email_id': email_id,
        'original_sender': sender,
        'original_subject': subject,
        'original_body': original_body,
        'draft_response': draft_response,
        'has_attachments': False,
    }
    sqs.send_message(
        QueueUrl=OUTBOUND_QUEUE_URL,
        MessageBody=json.dumps(message),
    )


def _write_interaction_log(
    email_id: str,
    sender: str,
    subject: str,
    original_body: str,
    draft_response: str,
) -> None:
    """
    Write a structured interaction log to S3 for auditing and future KB retraining.
    Key pattern: logs/{YYYY}/{MM}/{DD}/{email_id}.json
    """
    now = datetime.datetime.utcnow()
    key = f"logs/{now.strftime('%Y/%m/%d')}/{email_id.replace('/', '_')}.json"

    record = {
        'timestamp':      now.isoformat() + 'Z',
        'email_id':       email_id,
        'sender':         sender,
        'subject':        subject,
        'original_body':  original_body,
        'draft_response': draft_response,
    }
    s3.put_object(
        Bucket=LOGS_BUCKET_NAME,
        Key=key,
        Body=json.dumps(record, ensure_ascii=False),
        ContentType='application/json',
    )


# ---------------------------------------------------------------------------
# Per-record processing
# ---------------------------------------------------------------------------

def _process_s3_record(s3_record: dict) -> None:
    """Fetch, parse, generate, and publish for a single S3 object event."""
    bucket = s3_record['s3']['bucket']['name']
    key = s3_record['s3']['object']['key']

    logger.info(json.dumps({
        'event': 'processing_email',
        'bucket': bucket,
        'key': key,
    }))

    # Fetch the raw RFC 2822 email from S3
    obj = s3.get_object(Bucket=bucket, Key=key)
    raw_bytes = obj['Body'].read()

    # Parse email fields
    parsed = _parse_raw_email(raw_bytes)
    sender = parsed['sender']
    subject = parsed['subject']
    body = parsed['body']

    if not body:
        logger.warning(json.dumps({
            'event': 'empty_email_body_skipped',
            'key': key,
        }))
        return

    # Allowed senders check (skip if list is empty — allow all)
    if ALLOWED_SENDERS:
        import email.utils as email_utils
        _, addr = email_utils.parseaddr(sender)
        if addr.lower() not in ALLOWED_SENDERS:
            logger.warning(json.dumps({
                'event': 'unauthorized_sender_rejected',
                'key': key,
            }))
            return

    # Generate AI draft via Bedrock KB
    draft = _generate_draft(subject, body)

    # Use the S3 object key as a stable, unique email identifier
    _publish_draft(key, sender, subject, body, draft)
    _write_interaction_log(key, sender, subject, body, draft)

    logger.info(json.dumps({
        'event': 'draft_published',
        'email_id': key,
        'subject': subject,
        'draft_length': len(draft),
    }))


def _process_sqs_record(record: dict) -> None:
    """
    Each SQS record body is an S3 event notification JSON.
    S3 → SQS notifications may also be SNS-wrapped; handle both.
    """
    body = json.loads(record['body'])

    # SNS-wrapped S3 notification (if SQS is subscribed via SNS topic)
    if 'Message' in body:
        body = json.loads(body['Message'])

    for s3_record in body.get('Records', []):
        if s3_record.get('eventSource') == 'aws:s3':
            _process_s3_record(s3_record)


# ---------------------------------------------------------------------------
# Handler
# ---------------------------------------------------------------------------

def lambda_handler(event: dict, context) -> dict:
    """
    Entry point. Processes each SQS record from the inbound queue.
    Raising an exception causes SQS to retry the message (up to DLQ
    max-receive-count), so errors propagate naturally.
    """
    for record in event.get('Records', []):
        try:
            _process_sqs_record(record)
        except ClientError as exc:
            logger.error(json.dumps({
                'event': 'aws_client_error',
                'error': str(exc),
                'message_id': record.get('messageId'),
            }))
            raise
        except Exception as exc:  # noqa: BLE001
            logger.error(json.dumps({
                'event': 'unexpected_error',
                'error': str(exc),
                'message_id': record.get('messageId'),
            }))
            raise

    return {'statusCode': 200}
