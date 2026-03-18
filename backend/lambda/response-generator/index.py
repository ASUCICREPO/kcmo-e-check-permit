import json
import os
import boto3
from email.parser import BytesParser
from email import policy
import uuid
from datetime import datetime

s3 = boto3.client('s3')
sqs = boto3.client('sqs')

EMAIL_BUCKET = os.environ['EMAIL_BUCKET']
ALLOWED_SENDERS = os.environ.get('ALLOWED_SENDERS', '').split(',')
OUTBOUND_QUEUE_URL = os.environ['OUTBOUND_QUEUE_URL']

print(f"[INIT] Inbound Lambda initialized")
print(f"[INIT] EMAIL_BUCKET={EMAIL_BUCKET}")
print(f"[INIT] ALLOWED_SENDERS={ALLOWED_SENDERS}")
print(f"[INIT] OUTBOUND_QUEUE_URL={OUTBOUND_QUEUE_URL}")


def is_sender_allowed(sender_email: str) -> bool:
    """Check if sender is in allowed list"""
    if not ALLOWED_SENDERS or ALLOWED_SENDERS == ['']:
        print(f"[FILTER] No sender filter configured, allowing all")
        return True
    
    sender_email = sender_email.lower().strip()
    for allowed in ALLOWED_SENDERS:
        if allowed.strip().lower() in sender_email:
            print(f"[FILTER] ✓ Sender '{sender_email}' matches allowed '{allowed.strip()}'")
            return True
    print(f"[FILTER] ✗ Sender '{sender_email}' not in allowed list")
    return False


def handler(event, context):
    """Process emails from SQS triggered by S3 events"""
    print(f"[INBOUND] Received {len(event['Records'])} SQS record(s)")
    
    for record in event['Records']:
        s3_event = json.loads(record['body'])
        print(f"[INBOUND] S3 event: {json.dumps(s3_event, indent=2)}")
        
        for s3_record in s3_event.get('Records', []):
            bucket = s3_record['s3']['bucket']['name']
            key = s3_record['s3']['object']['key']
            print(f"[INBOUND] Fetching email from s3://{bucket}/{key}")
            
            # Fetch raw email from S3
            response = s3.get_object(Bucket=bucket, Key=key)
            raw_email = response['Body'].read()
            print(f"[INBOUND] Raw email size: {len(raw_email)} bytes")
            
            # Parse email
            msg = BytesParser(policy=policy.default).parsebytes(raw_email)
            
            email_data = {
                'from': msg.get('From', ''),
                'to': msg.get('To', ''),
                'subject': msg.get('Subject', ''),
                'body': msg.get_body(preferencelist=('plain',)).get_content() if msg.get_body() else '',
            }
            print(f"[INBOUND] Parsed email: from={email_data['from']}, to={email_data['to']}, subject={email_data['subject']}")
            
            # Filter by sender
            if not is_sender_allowed(email_data['from']):
                print(f"[INBOUND] ⚠️ Rejected email from unauthorized sender: {email_data['from']}")
                continue
            
            print(f"[INBOUND] ✓ Processing email: {email_data['subject']} from {email_data['from']}")
            
            # Send to outbound queue for staff review
            send_to_outbound_queue(email_data)
    
    print(f"[INBOUND] ✓ All records processed")
    return {'statusCode': 200, 'body': 'Processed'}


def send_to_outbound_queue(email_data: dict):
    """Send email data to outbound queue for staff review"""
    email_id = str(uuid.uuid4())
    
    message = {
        'email_id': email_id,
        'original_sender': email_data['from'],
        'original_subject': email_data['subject'],
        'original_body': email_data['body'],
        'draft_response': 'This is a placeholder AI response. Replace with actual AI logic.',
        'has_attachments': False,
        'timestamp': datetime.utcnow().isoformat()
    }
    
    print(f"[OUTBOUND-QUEUE] Sending message to outbound queue: email_id={email_id}")
    
    try:
        sqs.send_message(
            QueueUrl=OUTBOUND_QUEUE_URL,
            MessageBody=json.dumps(message)
        )
        print(f"[OUTBOUND-QUEUE] ✓ Sent to outbound queue: {email_id}")
    except Exception as e:
        print(f"[OUTBOUND-QUEUE] ✗ Error sending to outbound queue: {e}")
        raise
