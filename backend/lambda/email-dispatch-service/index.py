"""
Email Dispatch Service Lambda
Polls Outbound SQS queue, sends draft review email via SES,
writes FAQ record to S3 faq-storage/ prefix.
"""
import json
import os
import boto3

sqs = boto3.client('sqs')
ses = boto3.client('ses')
s3 = boto3.client('s3')


def lambda_handler(event: dict, context) -> dict:
    # TODO: implement full handler
    return {'statusCode': 200, 'body': json.dumps({'message': 'stub'})}
