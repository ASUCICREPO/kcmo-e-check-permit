#!/usr/bin/env node
// SPDX-License-Identifier: MIT
import * as path from 'path';
import * as dotenv from 'dotenv';
import * as cdk from 'aws-cdk-lib';
import {
  SESReceiptStack,              // TESTING ONLY — remove for production
  EmailIngestionOutboundStack,
} from '../lib/email-ingestion-outbound-stack';
import { CrawlerStack } from '../lib/crawler-stack';
import { KnowledgeBaseStack } from '../lib/knowledge-base-stack';

dotenv.config({ path: path.join(__dirname, '..', '.env') });

function getEnv(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

function envInt(key: string, fallback: number): number {
  const raw = process.env[key];
  return raw !== undefined ? parseInt(raw, 10) : fallback;
}

const app = new cdk.App();

// ADR: Explicit env binding for account/region
// Rationale: SES inbound is only available in us-east-1, us-west-2, eu-west-1.
//            VPC lookups require a concrete account+region at synth time.
// Alternative: Environment-agnostic stack (rejected — breaks VPC lookup and SES region constraint)
const cdkEnv = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region:  process.env.CDK_DEFAULT_REGION,
};

const allowedSendersRaw = process.env.ALLOWED_SENDERS ?? '';
const allowedSenders = allowedSendersRaw ? allowedSendersRaw.split(',').map(s => s.trim()) : [];

const emailConfig = {
  inboundEmailAddress:  getEnv('INBOUND_EMAIL_ADDRESS'),
  outboundEmailAddress: getEnv('OUTBOUND_EMAIL_ADDRESS'),
  staffReviewEmail:     getEnv('STAFF_REVIEW_EMAIL'),
  allowedSenders,
  originalAccount: getEnv('ORIGINAL_ACCOUNT_ID', ''), // TESTING ONLY — remove for production
};

// ================================================================
// Stack instantiation order:
//   1. CrawlerStack        — owns the shared S3 bucket
//   2. EmailIngestionStack — needs crawlerBucket
//   3. KnowledgeBaseStack  — needs emailBucket, queues, crawlerBucket
//
// ADR: CrawlerStack receives KB IDs via addKbSync() after KBStack is ready
// Rationale: CrawlerStack must be instantiated first (owns the bucket that
//   EmailStack and KBStack both need), but the KB sync Lambda needs IDs
//   from KBStack. Passing them as constructor props would create a circular
//   dependency. A post-instantiation method breaks the cycle cleanly.
// Alternative: Fn.importValue (rejected — both stacks are in the same app,
//   direct prop passing is safer and type-checked)
// ================================================================

// ================================================================
// 1. Crawler Stack
// Owns: ECS Fargate web crawler, EventBridge weekly schedule, S3 bucket,
//       KB sync Lambda (wired after KBStack via addKbSync())
// ================================================================
const crawlerStack = new CrawlerStack(app, 'KcmoChatbotCrawlerStack', {
  env: cdkEnv,
  description: 'KCMO Chatbot — ECS Fargate web crawler with EventBridge weekly trigger',
});

// ================================================================
// TESTING ONLY — SES Receipt Stack (original account)
// Remove for production.
// ================================================================
if (getEnv('ORIGINAL_ACCOUNT_ID', '') && getEnv('TEST_ACCOUNT_ID', '') && getEnv('CRAWLER_BUCKET_NAME', '')) {
  new SESReceiptStack(app, 'SESReceiptStack', {
    env: {
      account: getEnv('ORIGINAL_ACCOUNT_ID', ''),
      region:  getEnv('ORIGINAL_ACCOUNT_REGION', 'us-east-1'),
    },
    inboundEmailAddress:  emailConfig.inboundEmailAddress,
    outboundEmailAddress: emailConfig.outboundEmailAddress,
    newAccountId:      getEnv('TEST_ACCOUNT_ID', ''),
    chatbotBucketName: getEnv('CRAWLER_BUCKET_NAME', ''),
    description: 'SES receipt rules and cross-account send role (original account)',
  });
}

// ================================================================
// 2. Email Ingestion & Outbound Stack
// Owns: S3 email bucket, SQS queues, inbound processor Lambda, outbound dispatch Lambda
// ================================================================
const emailStack = new EmailIngestionOutboundStack(app, 'EmailIngestionStack', {
  env: cdkEnv,
  emailConfig,
  chatbotBucket: crawlerStack.crawlerBucket,
  description: 'Email ingestion, SQS queues, and outbound Lambda',
});
emailStack.addDependency(crawlerStack);

// ================================================================
// 3. Knowledge Base Stack
// Owns: S3 vector store, Bedrock KB, S3 data source, response generator Lambda
// ================================================================
const kbStack = new KnowledgeBaseStack(app, 'KcmoChatbotKBStack', {
  env: cdkEnv,
  emailBucket:   emailStack.emailBucket,
  inboundQueue:  emailStack.inboundQueue,
  outboundQueue: emailStack.outboundQueue,
  crawlerBucket: crawlerStack.crawlerBucket,
  kbConfig: {
    knowledgeBaseName: getEnv('KNOWLEDGE_BASE_NAME', 'kcmo-knowledge-base'),
    bedrockModelId:    getEnv('BEDROCK_MODEL_ID', 'anthropic.claude-sonnet-4-6'),
    allowedSenders:    getEnv('ALLOWED_SENDERS', ''),
    responseGeneratorFunctionName: getEnv('RESPONSE_GENERATOR_FUNCTION_NAME', 'kcmo-response-generator'),
    responseGeneratorTimeoutSec:   envInt('RESPONSE_GENERATOR_TIMEOUT_SEC', 300),
    responseGeneratorMemoryMb:     envInt('RESPONSE_GENERATOR_MEMORY_MB', 512),
    responseGeneratorBatchSize:    envInt('RESPONSE_GENERATOR_BATCH_SIZE', 1),
  },
  description: 'KCMO Chatbot — Bedrock KB (S3 vectors), response generator Lambda',
});
kbStack.addDependency(crawlerStack);
kbStack.addDependency(emailStack);

// ================================================================
// Wire KB sync Lambda into CrawlerStack now that KBStack IDs are known.
// CrawlerStack.addKbSync() creates the Lambda + two EventBridge rules:
//   - Monthly cron: syncs kb-documents/
//   - Daily cron:   syncs admin-responses/
// ================================================================
crawlerStack.addKbSync(kbStack.knowledgeBaseId, kbStack.dataSourceId);
crawlerStack.addDependency(kbStack);
