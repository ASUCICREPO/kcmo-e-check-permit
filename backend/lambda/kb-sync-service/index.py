"""
KB Sync Service Lambda
Triggered by EventBridge cron. Calls Bedrock StartIngestionJob
for both kb-documents/ and approved-responses/ data sources.
"""
import json
import os
import boto3

bedrock_agent = boto3.client('bedrock-agent')


def lambda_handler(event: dict, context) -> dict:
    # TODO: implement full handler
    return {'statusCode': 200, 'body': json.dumps({'message': 'stub'})}
