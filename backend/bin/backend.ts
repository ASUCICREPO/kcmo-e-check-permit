#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { SharedResourcesStack } from '../lib/shared-resources-stack';
import { EmailIngestionOutboundStack } from '../lib/email-ingestion-outbound-stack';
import { CrawlerStack } from '../lib/crawler-stack';

const app = new cdk.App();

// ADR: Explicit env binding for account/region
// Rationale: SES inbound is only available in us-east-1, us-west-2, eu-west-1.
//            VPC lookups require a concrete account+region at synth time.
// Alternative: Environment-agnostic stack (rejected — breaks VPC lookup and SES region constraint)
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION,
};

// ================================================================
// Shared Resources — S3 bucket used by all stacks
// Deploy this first: cdk deploy KcmoChatbotSharedStack
// ================================================================
const sharedStack = new SharedResourcesStack(app, 'KcmoChatbotSharedStack', {
  env,
  description: 'KCMO Chatbot — shared S3 bucket for all pipeline stacks',
});

// ================================================================
// Email Ingestion & Outbound Stack
// Owns: SES rules, inbound/outbound SQS queues, email dispatch Lambda
// Deploy: cdk deploy KcmoChatbotEmailStack
// ================================================================
const emailStack = new EmailIngestionOutboundStack(app, 'KcmoChatbotEmailStack', {
  env,
  chatbotBucket: sharedStack.chatbotBucket,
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
  env,
  kbBucket: sharedStack.chatbotBucket,
  description: 'KCMO Chatbot — ECS Fargate web crawler with EventBridge weekly trigger',
});
crawlerStack.addDependency(sharedStack);

// ================================================================
// KB Stack — owned by separate teammate
// Will own: Bedrock KB, OpenSearch Serverless, KB sync Lambda,
//           response generator Lambda, Glue/Athena analytics
// Import the shared bucket via Fn.importValue('KcmoChatbotBucketArn')
// ================================================================
