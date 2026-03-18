"""
Email Dispatch Service Lambda
Polls Outbound SQS queue, sends draft review email via SES.

ADR: Email Dispatch Service Implementation
Rationale: Decouples draft generation from email delivery; enables retry logic
Alternative: Direct SES call from Response Generator (rejected - no retry isolation)

CROSS-ACCOUNT TESTING NOTES:
- Lines marked "# TESTING ONLY" use STS AssumeRole for cross-account SES.
  Comment them out for production.
- Lines marked "# PRODUCTION" are commented out for testing.
  Uncomment them for production.
"""
import json
import os
from datetime import datetime
from typing import Dict, Any
import boto3
from botocore.exceptions import ClientError

# TESTING ONLY — STS client for cross-account role assumption
sts = boto3.client('sts')
SES_ROLE_ARN = os.environ.get('SES_ROLE_ARN')
SES_REGION = os.environ.get('SES_REGION', 'us-east-1')

# PRODUCTION — direct SES client (uncomment, comment out STS lines above):
# ses = boto3.client('ses')

print(f"[INIT] Outbound Lambda initialized")
print(f"[INIT] SES_ROLE_ARN={SES_ROLE_ARN}")  # TESTING ONLY
print(f"[INIT] SES_REGION={SES_REGION}")        # TESTING ONLY
print(f"[INIT] OUTBOUND_EMAIL={os.environ.get('OUTBOUND_EMAIL_ADDRESS')}")
print(f"[INIT] STAFF_REVIEW_EMAIL={os.environ.get('STAFF_REVIEW_EMAIL')}")


# TESTING ONLY — get SES client via cross-account role assumption
# For production: comment out this function and use the module-level ses client
def get_ses_client():
    """Get SES client using cross-account role"""
    print(f"[SES] Assuming role: {SES_ROLE_ARN}")
    try:
        credentials = sts.assume_role(
            RoleArn=SES_ROLE_ARN,
            RoleSessionName='outbound-email-sender'
        )['Credentials']
        print(f"[SES] ✓ Role assumed successfully")
    except Exception as e:
        print(f"[SES] ✗ Failed to assume role: {e}")
        raise

    return boto3.client(
        'ses',
        region_name=SES_REGION,
        aws_access_key_id=credentials['AccessKeyId'],
        aws_secret_access_key=credentials['SecretAccessKey'],
        aws_session_token=credentials['SessionToken'],
    )


def lambda_handler(event: dict, context) -> dict:
    """Process outbound queue messages: send draft review email via SES."""
    print(f"[OUTBOUND] Received {len(event.get('Records', []))} SQS record(s)")
    try:
        outbound_email = os.environ.get('OUTBOUND_EMAIL_ADDRESS')
        staff_review_email = os.environ.get('STAFF_REVIEW_EMAIL')

        if not all([outbound_email, staff_review_email]):
            raise ValueError("Missing required environment variables")

        for record in event.get('Records', []):
            try:
                message_body = json.loads(record['body'])
                email_id = message_body.get('email_id', 'unknown')
                print(f"[OUTBOUND] Processing email_id={email_id}")

                process_draft_email(
                    message_body,
                    outbound_email,
                    staff_review_email
                )
            except Exception as e:
                email_id = message_body.get('email_id', 'unknown') if 'message_body' in locals() else 'unknown'
                print(f"[OUTBOUND] ✗ Error processing email_id={email_id}: {e}")
                # PRODUCTION — structured logging (uncomment):
                # print(json.dumps({
                #     'event_type': 'DISPATCH_ERROR',
                #     'email_id': email_id,
                #     'error': str(e),
                #     'timestamp': datetime.utcnow().isoformat()
                # }))
                raise

        print(f"[OUTBOUND] ✓ All records processed")
        return {'statusCode': 200, 'body': json.dumps({'message': 'success'})}

    except Exception as e:
        print(f"[OUTBOUND] ✗ Handler error: {str(e)}")
        return {'statusCode': 500, 'body': json.dumps({'error': str(e)})}


def process_draft_email(
    message: Dict[str, Any],
    outbound_email: str,
    staff_review_email: str
) -> None:
    """Process a single draft email: send via SES."""
    email_id = message.get('email_id')
    original_sender = message.get('original_sender')
    original_subject = message.get('original_subject', '(No Subject)')
    original_body = message.get('original_body', '')
    draft_response = message.get('draft_response', '')
    has_attachments = message.get('has_attachments', False)

    email_subject = f"[AI DRAFT] For: {original_sender}"
    email_body = compose_draft_review_email(
        original_sender, original_subject, original_body,
        draft_response, has_attachments, outbound_email
    )

    print(f"[SES-SEND] Sending to={staff_review_email}, subject={email_subject}")
    try:
        ses = get_ses_client()  # TESTING ONLY — for production comment out and use module-level ses
        # PRODUCTION:
        # ses.send_email(
        ses.send_email(
            Source=outbound_email,
            Destination={'ToAddresses': [staff_review_email]},
            Message={
                'Subject': {'Data': email_subject, 'Charset': 'UTF-8'},
                'Body': {'Text': {'Data': email_body, 'Charset': 'UTF-8'}}
            }
        )
        print(f"[SES-SEND] ✓ Email sent: email_id={email_id}")
        # PRODUCTION — structured logging (uncomment):
        # print(json.dumps({
        #     'event_type': 'DRAFT_DISPATCHED',
        #     'email_id': email_id,
        #     'recipient': 'staff-review-inbox',
        #     'timestamp': datetime.utcnow().isoformat()
        # }))
    except ClientError as e:
        print(f"[SES-SEND] ✗ SES error for email_id={email_id}: {str(e)}")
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

    return f"""--- Original Inquiry ---
From: {original_sender}
Subject: {original_subject}
{original_body}
{attachment_notice}
----------------- AI-Generated Draft Response -----------------
{draft_response}

--------------------------------------
This draft was generated by the Email Chatbot.
- Please review, edit if needed, and
- Send your approved response directly to the customer from your email client by copy->paste.
- To help improve the knowledge base, CC {outbound_email} when sending your reply."""
