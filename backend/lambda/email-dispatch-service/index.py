"""
Email Dispatch Service Lambda
Polls Outbound SQS queue, sends draft review email via SES,
writes FAQ record to S3 faq-storage/ prefix.

ADR: Email Dispatch Service Implementation
Rationale: Decouples draft generation from email delivery; enables retry logic
Alternative: Direct SES call from Response Generator (rejected - no retry isolation)
"""
import json
import os
from datetime import datetime
from typing import Dict, Any
import boto3
from botocore.exceptions import ClientError

# AWS clients at module level for Lambda warm invocation reuse
ses = boto3.client('ses')
s3 = boto3.client('s3')


def lambda_handler(event: dict, context) -> dict:
    """
    Process outbound queue messages: send draft review email via SES
    and write FAQ analytics record to S3.
    """
    try:
        # Validate required environment variables
        bucket_name = os.environ.get('S3_BUCKET_NAME')
        faq_prefix = os.environ.get('FAQ_STORAGE_PREFIX')
        outbound_email = os.environ.get('OUTBOUND_EMAIL_ADDRESS')
        staff_review_email = os.environ.get('STAFF_REVIEW_EMAIL')
        
        if not all([bucket_name, faq_prefix, outbound_email, staff_review_email]):
            raise ValueError(
                "Missing required environment variables: "
                "S3_BUCKET_NAME, FAQ_STORAGE_PREFIX, OUTBOUND_EMAIL_ADDRESS, STAFF_REVIEW_EMAIL"
            )
        
        # Process each SQS record
        for record in event.get('Records', []):
            try:
                message_body = json.loads(record['body'])
                process_draft_email(
                    message_body,
                    bucket_name,
                    faq_prefix,
                    outbound_email,
                    staff_review_email
                )
            except Exception as e:
                # Log error with email_id (no PII)
                email_id = message_body.get('email_id', 'unknown') if 'message_body' in locals() else 'unknown'
                print(json.dumps({
                    'event_type': 'DISPATCH_ERROR',
                    'email_id': email_id,
                    'error': str(e),
                    'timestamp': datetime.utcnow().isoformat()
                }))
                # Re-raise to trigger SQS retry
                raise
        
        return {'statusCode': 200, 'body': json.dumps({'message': 'success'})}
        
    except Exception as e:
        print(f"Handler error: {str(e)}")
        return {'statusCode': 500, 'body': json.dumps({'error': str(e)})}


def process_draft_email(
    message: Dict[str, Any],
    bucket_name: str,
    faq_prefix: str,
    outbound_email: str,
    staff_review_email: str
) -> None:
    """Process a single draft email: send via SES and write FAQ record to S3."""
    email_id = message.get('email_id')
    original_sender = message.get('original_sender')
    original_subject = message.get('original_subject', '(No Subject)')
    original_body = message.get('original_body', '')
    draft_response = message.get('draft_response', '')
    detected_language = message.get('detected_language', 'en')
    has_attachments = message.get('has_attachments', False)
    confidence_score = message.get('confidence_score', 0.0)
    
    # Compose draft review email
    email_subject = f"[AI DRAFT] Re: {original_subject}"
    email_body = compose_draft_review_email(
        original_sender,
        original_subject,
        original_body,
        draft_response,
        has_attachments,
        outbound_email
    )
    
    # Send email via SES
    try:
        ses.send_email(
            Source=outbound_email,
            Destination={'ToAddresses': [staff_review_email]},
            Message={
                'Subject': {'Data': email_subject, 'Charset': 'UTF-8'},
                'Body': {'Text': {'Data': email_body, 'Charset': 'UTF-8'}}
            }
        )
        
        print(json.dumps({
            'event_type': 'DRAFT_DISPATCHED',
            'email_id': email_id,
            'recipient': 'staff-review-inbox',
            'timestamp': datetime.utcnow().isoformat()
        }))
        
    except ClientError as e:
        print(f"SES SendEmail error for email_id {email_id}: {str(e)}")
        raise
    
    # Write FAQ analytics record to S3 (no PII - sender address excluded)
    try:
        write_faq_record(
            bucket_name,
            faq_prefix,
            email_id,
            original_subject,
            original_body,
            draft_response,
            detected_language,
            confidence_score,
            has_attachments
        )
    except ClientError as e:
        print(f"S3 PutObject error for email_id {email_id}: {str(e)}")
        raise


def compose_draft_review_email(
    original_sender: str,
    original_subject: str,
    original_body: str,
    draft_response: str,
    has_attachments: bool,
    outbound_email: str
) -> str:
    """Compose the draft review email body for staff reviewer."""
    attachment_notice = ""
    if has_attachments:
        attachment_notice = "\n[NOTE: This inquiry contained attachments that require manual review.]\n"
    
    email_body = f"""--- Original Inquiry ---
From: {original_sender}
Subject: {original_subject}

{original_body}
{attachment_notice}
--- AI-Generated Draft Response ---
{draft_response}

---
This draft was generated by the KCMO Email Chatbot. Please review, edit if needed,
and send your approved response directly to the customer from your email client.
To help improve the knowledge base, CC {outbound_email} when sending your reply.
"""
    
    return email_body


def write_faq_record(
    bucket_name: str,
    faq_prefix: str,
    email_id: str,
    subject: str,
    query_text: str,
    draft_response: str,
    detected_language: str,
    confidence_score: float,
    has_attachments: bool
) -> None:
    """Write FAQ analytics record to S3 with date partitioning."""
    now = datetime.utcnow()
    dispatched_at = now.isoformat()
    
    # Date partitioning for Athena
    year = now.year
    month = now.month
    day = now.day
    
    # S3 key with date partitioning
    s3_key = f"{faq_prefix}year={year}/month={month:02d}/day={day:02d}/{email_id}.json"
    
    # FAQ record (no PII - sender address excluded per design spec)
    faq_record = {
        'email_id': email_id,
        'subject': subject,
        'query_text': query_text,
        'draft_response': draft_response,
        'detected_language': detected_language,
        'confidence_score': confidence_score,
        'has_attachments': has_attachments,
        'dispatched_at': dispatched_at
    }
    
    # Write to S3 with server-side encryption
    s3.put_object(
        Bucket=bucket_name,
        Key=s3_key,
        Body=json.dumps(faq_record, ensure_ascii=False),
        ContentType='application/json',
        ServerSideEncryption='AES256'
    )
    
    print(json.dumps({
        'event_type': 'FAQ_RECORD_WRITTEN',
        'email_id': email_id,
        's3_key': s3_key,
        'timestamp': dispatched_at
    }))
