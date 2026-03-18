"""
KB Sync Service Lambda
Triggered by EventBridge cron. Calls Bedrock StartIngestionJob
to sync the kb-documents/ data source into the Bedrock Knowledge Base.
"""
import json
import os
import boto3
from botocore.exceptions import ClientError

bedrock_agent = boto3.client('bedrock-agent')


def lambda_handler(event: dict, context) -> dict:
    knowledge_base_id = os.environ.get('KNOWLEDGE_BASE_ID')
    data_source_id = os.environ.get('DATA_SOURCE_ID')

    if not knowledge_base_id:
        raise ValueError("Environment variable KNOWLEDGE_BASE_ID must be set")
    if not data_source_id:
        raise ValueError("Environment variable DATA_SOURCE_ID must be set")

    print(json.dumps({
        'step': 'start_ingestion',
        'knowledge_base_id': knowledge_base_id,
        'data_source_id': data_source_id,
    }))

    try:
        response = bedrock_agent.start_ingestion_job(
            knowledgeBaseId=knowledge_base_id,
            dataSourceId=data_source_id,
        )
        job = response['ingestionJob']
        job_id = job['ingestionJobId']
        status = job['status']

        print(json.dumps({
            'step': 'ingestion_started',
            'job_id': job_id,
            'status': status,
        }))

        return {
            'statusCode': 200,
            'body': json.dumps({
                'jobId': job_id,
                'status': status,
            }),
        }

    except ClientError as e:
        error_code = e.response['Error']['Code']
        error_msg = e.response['Error']['Message']
        print(json.dumps({
            'step': 'ingestion_failed',
            'error_code': error_code,
            'error_message': error_msg,
        }))
        raise
