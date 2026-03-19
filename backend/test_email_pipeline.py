#!/usr/bin/env python3
"""
Test the email pipeline end-to-end.

Options:
  1. Upload a fake raw email to S3 → triggers inbound queue → response-generator → outbound queue → outbound Lambda → SES
  2. Send a message directly to the outbound queue → outbound Lambda → SES (skip inbound)

Usage:
    python3 test_email_pipeline.py              # Full pipeline: fake email → S3 → inbound → outbound → SES
    python3 test_email_pipeline.py --outbound   # Outbound only: message → outbound queue → SES
    python3 test_email_pipeline.py --dry-run    # Print what would happen without sending

Prerequisites:
    - EmailIngestionStack deployed (cdk deploy EmailIngestionStack)
    - SESReceiptStack deployed in original account (cdk deploy SESReceiptStack)
    - AWS credentials configured for the test account
    - ORIGINAL_ACCOUNT_ID set in .env
"""
import boto3
import json
import sys
import uuid
from datetime import datetime
from email.mime.text import MIMEText


def get_stack_outputs():
    """Get resource names from deployed stack."""
    cf = boto3.client('cloudformation')
    try:
        response = cf.describe_stacks(StackName='EmailIngestionStack')
        outputs = {o['OutputKey']: o['OutputValue'] for o in response['Stacks'][0].get('Outputs', [])}
        return outputs
    except Exception:
        return {}


def get_queue_url(sqs_client, queue_name):
    """Look up a queue URL by name."""
    try:
        return sqs_client.get_queue_url(QueueName=queue_name)['QueueUrl']
    except Exception as e:
        print(f"❌ Could not find queue '{queue_name}': {e}")
        print("   Make sure EmailIngestionStack is deployed.")
        sys.exit(1)


def get_bucket_name(s3_client):
    """Find the email storage bucket."""
    sts = boto3.client('sts')
    account_id = sts.get_caller_identity()['Account']
    bucket_name = f'email-storage-{account_id}'
    try:
        s3_client.head_bucket(Bucket=bucket_name)
        return bucket_name
    except Exception as e:
        print(f"❌ Bucket '{bucket_name}' not found: {e}")
        sys.exit(1)


def build_raw_email():
    """Build a fake raw MIME email like SES would store in S3."""
    msg = MIMEText(
        'Hello,\n\n'
        'I recently moved to the area and I need to know how to pay my water bill.\n'
        'Can you help me with this?\n\n'
        'Thank you,\n'
        'Test Citizen'
    )
    msg['From'] = 'test-citizen@example.com'
    msg['To'] = 'inbound@asucic.com'
    msg['Subject'] = 'Test: How do I pay my water bill?'
    msg['Date'] = datetime.utcnow().strftime('%a, %d %b %Y %H:%M:%S +0000')
    msg['Message-ID'] = f'<{uuid.uuid4()}@example.com>'
    return msg.as_bytes()


def build_outbound_message():
    """Build a test message for the outbound queue."""
    return {
        'email_id': str(uuid.uuid4())[:8],
        'original_sender': 'test-citizen@example.com',
        'original_subject': 'Test: How do I pay my water bill?',
        'original_body': (
            'Hello,\n\n'
            'I recently moved to the area and I need to know how to pay my water bill.\n'
            'Can you help me with this?\n\n'
            'Thank you,\n'
            'Test Citizen'
        ),
        'draft_response': (
            'Thank you for reaching out!\n\n'
            'You can pay your water bill in several ways:\n'
            '1. Online at the city utilities portal\n'
            '2. By phone at the customer service number\n'
            '3. In person at City Hall\n'
            '4. By mail to the address on your bill\n\n'
            'For more information, please visit the city website.\n\n'
            'Best regards,\n'
            'City Services'
        ),
        'has_attachments': False,
        'timestamp': datetime.utcnow().isoformat(),
    }


def test_full_pipeline(dry_run=False):
    """Upload fake email to S3 → triggers the full pipeline."""
    s3_client = boto3.client('s3')
    bucket = get_bucket_name(s3_client)
    key = f'raw-emails/{uuid.uuid4()}'
    raw_email = build_raw_email()

    print(f"📧 Full pipeline test")
    print(f"   Bucket: {bucket}")
    print(f"   Key:    {key}")
    print(f"   Size:   {len(raw_email)} bytes")
    print()

    if dry_run:
        print("🔍 DRY RUN — would upload to S3, which triggers:")
        print("   S3 notification → Inbound SQS → response-generator Lambda")
        print("   → Outbound SQS → email-outbound-processor Lambda → SES")
        return

    s3_client.put_object(Bucket=bucket, Key=key, Body=raw_email)
    print(f"✓ Uploaded fake email to s3://{bucket}/{key}")
    print()
    print("⏳ Pipeline flow:")
    print("   1. S3 event notification → Inbound SQS queue")
    print("   2. response-generator Lambda picks up message, parses email")
    print("   3. Sends draft to Outbound SQS queue")
    print("   4. email-outbound-processor Lambda picks up draft")
    print("   5. Assumes cross-account SES role and sends review email")
    print()
    print("💡 Monitor with: python3 view_logs.py --follow")


def test_outbound_only(dry_run=False):
    """Send message directly to outbound queue → tests outbound Lambda + SES."""
    sqs_client = boto3.client('sqs')
    queue_url = get_queue_url(sqs_client, 'email-outbound-queue')
    message = build_outbound_message()

    print(f"📤 Outbound-only test")
    print(f"   Queue: {queue_url}")
    print(f"   Email ID: {message['email_id']}")
    print()

    if dry_run:
        print("🔍 DRY RUN — would send this message to outbound queue:")
        print(json.dumps(message, indent=2))
        return

    sqs_client.send_message(
        QueueUrl=queue_url,
        MessageBody=json.dumps(message),
    )
    print(f"✓ Sent test message to outbound queue (email_id={message['email_id']})")
    print()
    print("⏳ Pipeline flow:")
    print("   1. email-outbound-processor Lambda picks up message")
    print("   2. Assumes cross-account SES role")
    print("   3. Sends draft review email to staff")
    print()
    print("💡 Monitor with: python3 view_logs.py outbound --follow")


if __name__ == '__main__':
    dry_run = '--dry-run' in sys.argv
    outbound_only = '--outbound' in sys.argv

    if outbound_only:
        test_outbound_only(dry_run)
    else:
        test_full_pipeline(dry_run)
