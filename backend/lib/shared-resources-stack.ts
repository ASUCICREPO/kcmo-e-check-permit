// SPDX-License-Identifier: MIT
import * as cdk from 'aws-cdk-lib';
import { RemovalPolicy } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';

export interface SharedConfig {
  bucketNamePrefix: string;
}

interface SharedResourcesStackProps extends cdk.StackProps {
  sharedConfig: SharedConfig;
}

/**
 * SharedResourcesStack
 *
 * Owns resources shared across all stacks:
 *   - chatbotBucket: single S3 bucket with prefixes for each domain
 *       raw-emails/        → email ingestion (EmailIngestionOutboundStack)
 *       admin-responses/   → staff-approved replies (EmailIngestionOutboundStack)
 *       kb-documents/      → crawler output + KB source (CrawlerStack / KBStack)
 *       faq-storage/       → FAQ analytics (KBStack)
 *       athena-results/    → Athena query output (KBStack)
 *
 * Exports the bucket so other stacks can import it via bucketArn.
 */
export class SharedResourcesStack extends cdk.Stack {
  public readonly chatbotBucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: SharedResourcesStackProps) {
    super(scope, id, props);

    const cfg = props.sharedConfig;

    // ================================================================
    // S3 — single shared bucket, all prefixes
    // ADR: One bucket, multiple prefixes | Rationale: simplifies IAM scoping,
    //      avoids cross-bucket CORS/policy complexity for a PoC
    // Alternative: one bucket per domain (use for prod with stricter isolation)
    // ================================================================
    this.chatbotBucket = new s3.Bucket(this, 'ChatbotBucket', {
      bucketName: `${cfg.bucketNamePrefix}-${this.account}-${this.region}`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: true,
      // ADR: DESTROY for PoC | Rationale: clean teardown in dev | Alternative: RETAIN (use for prod)
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // Export bucket ARN so other stacks can import without a direct reference
    new cdk.CfnOutput(this, 'ChatbotBucketArn', {
      value: this.chatbotBucket.bucketArn,
      exportName: 'KcmoChatbotBucketArn',
      description: 'Shared S3 bucket ARN — used by email, crawler, and KB stacks',
    });

    new cdk.CfnOutput(this, 'ChatbotBucketName', {
      value: this.chatbotBucket.bucketName,
      exportName: 'KcmoChatbotBucketName',
      description: 'Shared S3 bucket name',
    });
  }
}
