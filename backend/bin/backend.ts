#!/usr/bin/env node
// SPDX-License-Identifier: MIT
import * as path from 'path';
import * as dotenv from 'dotenv';
import * as cdk from 'aws-cdk-lib';
import { SharedResourcesStack } from '../lib/shared-resources-stack';
import { EmailIngestionOutboundStack } from '../lib/email-ingestion-outbound-stack';
import { CrawlerStack } from '../lib/crawler-stack';

// ---------------------------------------------------------------
// Load .env from backend root — populates process.env before
// any config is read below.
// ---------------------------------------------------------------
dotenv.config({ path: path.join(__dirname, '..', '.env') });

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------
function env(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function envInt(key: string, fallback: number): number {
  const raw = process.env[key];
  return raw !== undefined ? parseInt(raw, 10) : fallback;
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
  region: process.env.CDK_DEFAULT_REGION,
};

// ---------------------------------------------------------------
// Shared Resources configuration
// ---------------------------------------------------------------
const sharedConfig = {
  bucketNamePrefix: env('BUCKET_NAME_PREFIX', 'kcmo-chatbot'),
};

// ---------------------------------------------------------------
// Email stack configuration
// ---------------------------------------------------------------
const emailConfig = {
  inboundEmailAddress: env('INBOUND_EMAIL_ADDRESS'),
  outboundEmailAddress: env('OUTBOUND_EMAIL_ADDRESS'),
  staffReviewEmail: env('STAFF_REVIEW_EMAIL'),

  inboundQueueName: env('INBOUND_QUEUE_NAME', 'kcmo-inbound-queue'),
  inboundDlqName: env('INBOUND_DLQ_NAME', 'kcmo-inbound-dlq'),
  outboundQueueName: env('OUTBOUND_QUEUE_NAME', 'kcmo-outbound-queue'),
  outboundDlqName: env('OUTBOUND_DLQ_NAME', 'kcmo-outbound-dlq'),
  queueVisibilityTimeoutSec: envInt('QUEUE_VISIBILITY_TIMEOUT_SEC', 300),
  queueRetentionDays: envInt('QUEUE_RETENTION_DAYS', 4),
  dlqRetentionDays: envInt('DLQ_RETENTION_DAYS', 14),
  dlqMaxReceiveCount: envInt('DLQ_MAX_RECEIVE_COUNT', 3),

  emailDispatchFunctionName: env('EMAIL_DISPATCH_FUNCTION_NAME', 'kcmo-email-dispatch-service'),
  emailDispatchTimeoutSec: envInt('EMAIL_DISPATCH_TIMEOUT_SEC', 300),
  emailDispatchMemoryMb: envInt('EMAIL_DISPATCH_MEMORY_MB', 256),
  emailDispatchBatchSize: envInt('EMAIL_DISPATCH_BATCH_SIZE', 1),

  emailDispatchLogGroup: env('EMAIL_DISPATCH_LOG_GROUP', '/kcmo-chatbot/email-dispatch'),
  logRetentionDays: env('LOG_RETENTION_DAYS', '90'),

  sesRuleSetName: env('SES_RULE_SET_NAME', 'kcmo-chatbot-rules'),
  rawEmailPrefix: env('RAW_EMAIL_PREFIX', 'raw-emails/'),
  adminResponsePrefix: env('ADMIN_RESPONSE_PREFIX', 'admin-responses/'),
};

// ---------------------------------------------------------------
// Crawler stack configuration
// ---------------------------------------------------------------
const crawlerConfig = {
  seedUrl: env('CRAWLER_SEED_URL'),
  scopeType: env('CRAWLER_SCOPE_TYPE', 'host'),
  maxPages: envInt('CRAWLER_MAX_PAGES', 5000),
  schedule: env('CRAWLER_SCHEDULE', 'cron(0 2 ? * SUN *)'),

  clusterName: env('CRAWLER_CLUSTER_NAME', 'kcmo-web-crawler-cluster'),
  taskCpu: envInt('CRAWLER_TASK_CPU', 1024),
  taskMemoryMb: envInt('CRAWLER_TASK_MEMORY_MB', 2048),

  vpcMaxAzs: envInt('CRAWLER_VPC_MAX_AZS', 2),
  vpcCidrMask: envInt('CRAWLER_VPC_CIDR_MASK', 24),

  logGroup: env('CRAWLER_LOG_GROUP', '/kcmo-chatbot/web-crawler'),
  logRetentionDays: env('CRAWLER_LOG_RETENTION_DAYS', '30'),

  s3Prefix: env('CRAWLER_S3_PREFIX', 'kb-documents/'),
};

// ================================================================
// Shared Resources — S3 bucket used by all stacks
// Deploy this first: cdk deploy KcmoChatbotSharedStack
// ================================================================
const sharedStack = new SharedResourcesStack(app, 'KcmoChatbotSharedStack', {
  env: cdkEnv,
  sharedConfig,
  description: 'KCMO Chatbot — shared S3 bucket for all pipeline stacks',
});

// ================================================================
// Email Ingestion & Outbound Stack
// Owns: SES rules, inbound/outbound SQS queues, email dispatch Lambda
// Deploy: cdk deploy KcmoChatbotEmailStack
// ================================================================
const emailStack = new EmailIngestionOutboundStack(app, 'KcmoChatbotEmailStack', {
  env: cdkEnv,
  chatbotBucket: sharedStack.chatbotBucket,
  emailConfig,
  description: 'KCMO Chatbot — SES email ingestion, SQS queues, email dispatch Lambda',
});
emailStack.addDependency(sharedStack);

// ================================================================
// Crawler Stack
// Owns: ECS Fargate web crawler, EventBridge weekly schedule
// Writes crawled docs to chatbotBucket/kb-documents/
// Deploy: cdk deploy KcmoChatbotCrawlerStack
// ================================================================
const crawlerStack = new CrawlerStack(app, 'KcmoChatbotCrawlerStack', {
  env: cdkEnv,
  kbBucket: sharedStack.chatbotBucket,
  crawlerConfig,
  description: 'KCMO Chatbot — ECS Fargate web crawler with EventBridge weekly trigger',
});
crawlerStack.addDependency(sharedStack);

// ================================================================
// KB Stack — owned by separate teammate
// Will own: Bedrock KB, OpenSearch Serverless, KB sync Lambda,
//           response generator Lambda, Glue/Athena analytics
// Import the shared bucket via Fn.importValue('KcmoChatbotBucketArn')
// ================================================================
