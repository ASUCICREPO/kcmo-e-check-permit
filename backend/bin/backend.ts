#!/usr/bin/env node
// SPDX-License-Identifier: MIT
import * as path from 'path';
import * as dotenv from 'dotenv';
import * as cdk from 'aws-cdk-lib';
import { CrawlerStack } from '../lib/crawler-stack';
import {
  SESReceiptStack,              // TESTING ONLY — remove for production
  EmailIngestionOutboundStack,
} from '../lib/email-ingestion-outbound-stack';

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
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION,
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
};

// ================================================================
// Crawler Stack — deploys first (owns the shared S3 bucket)
// Deploy: cdk deploy KcmoChatbotCrawlerStack
// ================================================================
const crawlerStack = new CrawlerStack(app, 'KcmoChatbotCrawlerStack', {
  env,
  description: 'KCMO Chatbot — ECS Fargate web crawler with EventBridge weekly trigger',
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
  chatbotBucketName: crawlerStack.crawlerBucket.bucketName,
  description: 'SES receipt rules and cross-account send role (original account)',
});

// ================================================================
// Email Ingestion & Outbound Stack
// Deploy: cdk deploy EmailIngestionStack --profile newaccount
// ================================================================
new EmailIngestionOutboundStack(app, 'EmailIngestionStack', {
  env,
  emailConfig,
  // PRODUCTION — uncomment to use shared bucket from crawler stack:
  chatbotBucket: crawlerStack.crawlerBucket,
  description: 'Email ingestion, SQS queues, and outbound Lambda',
});

// ================================================================
// Future stacks (not yet implemented):
//   KcmoChatbotKBStack — Bedrock KB, OpenSearch, KB sync Lambda
// ================================================================
