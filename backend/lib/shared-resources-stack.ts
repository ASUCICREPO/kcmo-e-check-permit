// SPDX-License-Identifier: MIT
import * as cdk from 'aws-cdk-lib';
import { RemovalPolicy } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';

export interface SharedResourcesStackProps extends cdk.StackProps {
  bucketNamePrefix: string;
}

/**
 * Shared S3 bucket used by all pipeline stacks.
 * Prefixes:
 *   raw-emails/      — SES inbound emails (EmailStack writes, ResponseGeneratorLambda reads)
 *   admin-responses/ — Staff CC replies captured by SES for KB retraining
 *   kb-documents/    — Written by CrawlerStack (via WebCrawlerConstruct bucket)
 *
 * Note: Crawler documents live in the CrawlerStack's own bucket (exported as
 * KcmoCrawlerBucketArn). This bucket covers the email pipeline side.
 */
export class SharedResourcesStack extends cdk.Stack {
  public readonly chatbotBucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: SharedResourcesStackProps) {
    super(scope, id, props);

    this.chatbotBucket = new s3.Bucket(this, 'ChatbotBucket', {
      bucketName: `${props.bucketNamePrefix}-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.RETAIN,
      versioned: false,
    });

    new cdk.CfnOutput(this, 'ChatbotBucketName', {
      value: this.chatbotBucket.bucketName,
      exportName: 'KcmoChatbotBucketName',
      description: 'Shared S3 bucket — raw-emails/ and admin-responses/ prefixes',
    });

    new cdk.CfnOutput(this, 'ChatbotBucketArn', {
      value: this.chatbotBucket.bucketArn,
      exportName: 'KcmoChatbotBucketArn',
      description: 'Shared S3 bucket ARN',
    });
  }
}
