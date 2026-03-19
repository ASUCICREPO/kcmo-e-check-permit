#!/usr/bin/env node
// SPDX-License-Identifier: MIT
import * as path from 'path';
import * as dotenv from 'dotenv';
import * as cdk from 'aws-cdk-lib';
import { SharedResourcesStack } from '../lib/shared-resources-stack';
import { EmailIngestionOutboundStack } from '../lib/email-ingestion-outbound-stack';
import { CrawlerStack } from '../lib/crawler-stack';
import {
  SESReceiptStack,              // TESTING ONLY — remove for production
  EmailIngestionOutboundStack,
} from '../lib/email-ingestion-outbound-stack';
import { KnowledgeBaseStack } from '../lib/knowledge-base-stack';

// ---------------------------------------------------------------
// Load .env from backend root — populates process.env before
// any config is read below.
// ---------------------------------------------------------------
dotenv.config({ path: path.join(__dirname, '..', '.env') });

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
function getEnv(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

// ---------------------------------------------------------------
// CDK App
// ---------------------------------------------------------------
const app = new cdk.App();

// ADR: Explicit env binding for account/region
// Rationale: SES inbound is only available in us-east-1, us-west-2, eu-west-1.
//            VPC lookups require a concrete account+region at synth time.
// Alternative: Environment-agnostic stack (rejected — breaks VPC lookup and SES region constraint)
const cdkEnv = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region:  process.env.CDK_DEFAULT_REGION,
};

// ---------------------------------------------------------------
// Email config (from .env)
// ---------------------------------------------------------------
const allowedSendersRaw = process.env.ALLOWED_SENDERS ?? '';
const allowedSenders = allowedSendersRaw ? allowedSendersRaw.split(',').map(s => s.trim()) : [];

const emailConfig = {
  inboundEmailAddress: getEnv('INBOUND_EMAIL_ADDRESS'),
  outboundEmailAddress: getEnv('OUTBOUND_EMAIL_ADDRESS'),
  staffReviewEmail: getEnv('STAFF_REVIEW_EMAIL'),
  allowedSenders,
  originalAccount: getEnv('ORIGINAL_ACCOUNT_ID'), // TESTING ONLY — remove for production
  inboundEmailAddress: env('INBOUND_EMAIL_ADDRESS'),
  outboundEmailAddress: env('OUTBOUND_EMAIL_ADDRESS'),
  staffReviewEmail: env('STAFF_REVIEW_EMAIL'),

  inboundQueueName:  env('INBOUND_QUEUE_NAME',  'kcmo-inbound-queue'),
  inboundDlqName:    env('INBOUND_DLQ_NAME',    'kcmo-inbound-dlq'),
  outboundQueueName: env('OUTBOUND_QUEUE_NAME', 'kcmo-outbound-queue'),
  outboundDlqName:   env('OUTBOUND_DLQ_NAME',   'kcmo-outbound-dlq'),
  queueVisibilityTimeoutSec: envInt('QUEUE_VISIBILITY_TIMEOUT_SEC', 300),
  queueRetentionDays:        envInt('QUEUE_RETENTION_DAYS', 4),
  dlqRetentionDays:          envInt('DLQ_RETENTION_DAYS', 14),
  dlqMaxReceiveCount:        envInt('DLQ_MAX_RECEIVE_COUNT', 3),

  emailDispatchFunctionName: env('EMAIL_DISPATCH_FUNCTION_NAME', 'kcmo-email-dispatch-service'),
  emailDispatchTimeoutSec:   envInt('EMAIL_DISPATCH_TIMEOUT_SEC', 300),
  emailDispatchMemoryMb:     envInt('EMAIL_DISPATCH_MEMORY_MB', 256),
  emailDispatchBatchSize:    envInt('EMAIL_DISPATCH_BATCH_SIZE', 1),

  emailDispatchLogGroup: env('EMAIL_DISPATCH_LOG_GROUP', '/kcmo-chatbot/email-dispatch'),
  logRetentionDays:      env('LOG_RETENTION_DAYS', '90'),

  sesRuleSetName:      env('SES_RULE_SET_NAME',      'kcmo-chatbot-rules'),
  rawEmailPrefix:      env('RAW_EMAIL_PREFIX',       'raw-emails/'),
  adminResponsePrefix: env('ADMIN_RESPONSE_PREFIX',  'admin-responses/'),
};

// ================================================================
// Crawler Stack — deploys first (owns the shared S3 bucket)
// Deploy: cdk deploy KcmoChatbotCrawlerStack
// Shared Resources Stack
// Owns: shared S3 bucket (raw-emails/, admin-responses/)
// Deploy: cdk deploy KcmoChatbotSharedStack
// ================================================================
const crawlerStack = new CrawlerStack(app, 'KcmoChatbotCrawlerStack', {
  env,
  description: 'KCMO Chatbot — ECS Fargate web crawler with EventBridge weekly trigger',
const sharedStack = new SharedResourcesStack(app, 'KcmoChatbotSharedStack', {
  env: cdkEnv,
  bucketNamePrefix: sharedConfig.bucketNamePrefix,
  description: 'KCMO Chatbot — shared S3 bucket for all pipeline stacks',
});

// ================================================================
// TESTING ONLY — SES Receipt Stack (original account)
// Remove for production.
// Deploy: cdk deploy SESReceiptStack --profile original
// ================================================================
new SESReceiptStack(app, 'SESReceiptStack', {
  env: {
    account: getEnv('ORIGINAL_ACCOUNT_ID'),
    region: getEnv('ORIGINAL_ACCOUNT_REGION', 'us-east-1'),
  },
  inboundEmailAddress: emailConfig.inboundEmailAddress,
  outboundEmailAddress: emailConfig.outboundEmailAddress,
  newAccountId: getEnv('TEST_ACCOUNT_ID'), // TESTING ONLY — explicit test account ID from .env
  description: 'SES receipt rules and cross-account send role (original account)',
});
const emailStack = new EmailIngestionOutboundStack(app, 'KcmoChatbotEmailStack', {
  env: cdkEnv,
  chatbotBucket: sharedStack.chatbotBucket,
  emailConfig,
  description: 'KCMO Chatbot — SES email ingestion, SQS queues, email dispatch Lambda',
});
emailStack.addDependency(sharedStack);

// ================================================================
// Email Ingestion & Outbound Stack
// Deploy: cdk deploy EmailIngestionStack --profile newaccount
// Crawler Stack
// Owns: ECS Fargate web crawler, EventBridge weekly schedule, S3 bucket
// Writes crawled docs to s3://crawler-bucket/kb-documents/
// Exports: KcmoCrawlerBucketArn, KcmoCrawlerBucketName
// Deploy: cdk deploy KcmoChatbotCrawlerStack
// ================================================================
new EmailIngestionOutboundStack(app, 'EmailIngestionStack', {
  env,
  emailConfig,
  // PRODUCTION — uncomment to use shared bucket from crawler stack:
  // chatbotBucket: crawlerStack.crawlerBucket,
  description: 'Email ingestion, SQS queues, and outbound Lambda',
const crawlerStack = new CrawlerStack(app, 'KcmoChatbotCrawlerStack', {
  env: cdkEnv,
  description: 'KCMO Chatbot — ECS Fargate web crawler with EventBridge weekly trigger',
});

// ================================================================
// Future stacks (not yet implemented):
//   KcmoChatbotKBStack — Bedrock KB, OpenSearch, KB sync Lambda
// Knowledge Base Stack  ← AI reading and responding (Ankitha)
// Owns: S3 vector store, Bedrock KB, S3 data source, S3 logs bucket,
//       response generator Lambda
// Imports internally: crawler bucket (Fn.importValue), email bucket
//       (by name from CHATBOT_BUCKET_NAME), SQS queues (by name)
// Exports: KcmoKnowledgeBaseId, KcmoDataSourceId
// Deploy: cdk deploy KcmoChatbotKBStack
// ================================================================
const kbStack = new KnowledgeBaseStack(app, 'KcmoChatbotKBStack', {
  env: cdkEnv,
  kbConfig: {
    knowledgeBaseName:  env('KNOWLEDGE_BASE_NAME', 'kcmo-knowledge-base'),
    bedrockModelId:     env('BEDROCK_MODEL_ID', 'anthropic.claude-sonnet-4-6'),
    chatbotBucketName:  env('CHATBOT_BUCKET_NAME'),
    inboundQueueName:   env('INBOUND_QUEUE_NAME',  'kcmo-inbound-queue'),
    outboundQueueName:  env('OUTBOUND_QUEUE_NAME', 'kcmo-outbound-queue'),

    responseGeneratorFunctionName: env('RESPONSE_GENERATOR_FUNCTION_NAME', 'kcmo-response-generator'),
    responseGeneratorTimeoutSec:   envInt('RESPONSE_GENERATOR_TIMEOUT_SEC', 300),
    responseGeneratorMemoryMb:     envInt('RESPONSE_GENERATOR_MEMORY_MB', 512),
    responseGeneratorBatchSize:    envInt('RESPONSE_GENERATOR_BATCH_SIZE', 1),
  },
  description: 'KCMO Chatbot — Bedrock KB (S3 vectors), response generator Lambda',
});
kbStack.addDependency(crawlerStack);
