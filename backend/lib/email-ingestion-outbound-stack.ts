// SPDX-License-Identifier: MIT
// ============================================================
// CROSS-ACCOUNT TESTING NOTES:
// - SESReceiptStack: REMOVE for production (only needed for cross-account SES)
// - EmailIngestionOutboundStack: Remove lines marked "// TESTING ONLY" and
//   uncomment lines marked "// PRODUCTION" to restore single-account behavior
// ============================================================
import * as path from 'path';
import * as os from 'os';
import * as cdk from 'aws-cdk-lib';
import { RemovalPolicy, Duration, CfnOutput } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambda_event_sources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as ses from 'aws-cdk-lib/aws-ses';
import * as ses_actions from 'aws-cdk-lib/aws-ses-actions';

// ---------------------------------------------------------------
// Configuration interface — values are resolved in bin/backend.ts
// from .env and passed in via props.
// ---------------------------------------------------------------
export interface EmailConfig {
  inboundEmailAddress: string;
  outboundEmailAddress: string;
  staffReviewEmail: string;
  allowedSenders: string[];
  originalAccount: string; // TESTING ONLY — remove for production

  // PRODUCTION — uncomment these for production config-driven names
  // inboundQueueName: string;
  // inboundDlqName: string;
  // outboundQueueName: string;
  // outboundDlqName: string;
  // queueVisibilityTimeoutSec: number;
  // queueRetentionDays: number;
  // dlqRetentionDays: number;
  // dlqMaxReceiveCount: number;
  // emailDispatchFunctionName: string;
  // emailDispatchTimeoutSec: number;
  // emailDispatchMemoryMb: number;
  // emailDispatchBatchSize: number;
  // emailDispatchLogGroup: string;
  // logRetentionDays: string;
  // sesRuleSetName: string;
  // rawEmailPrefix: string;
  // adminResponsePrefix: string;
}

interface EmailIngestionOutboundStackProps extends cdk.StackProps {
  emailConfig: EmailConfig;
  // PRODUCTION — uncomment to receive the shared bucket from crawler stack
  chatbotBucket: s3.IBucket;
}

// ================================================================
// TESTING ONLY — SES Receipt Stack
// Deploys in the ORIGINAL account where SES identities are verified.
// Creates receipt rules and a cross-account IAM role.
// REMOVE this entire class for production.
// ================================================================
interface SESReceiptStackProps extends cdk.StackProps {
  inboundEmailAddress: string;
  outboundEmailAddress: string;
  newAccountId: string;
  chatbotBucketName: string;
}

export class SESReceiptStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: SESReceiptStackProps) {
    super(scope, id, props);

    const { inboundEmailAddress, outboundEmailAddress, newAccountId, chatbotBucketName } = props;

    // Email stack's own bucket — for raw inbound emails
    const emailBucket = s3.Bucket.fromBucketName(
      this, 'CrossAccountEmailBucket',
      `email-storage-${newAccountId}`,
    );

    // Crawler's shared bucket — for admin-responses
    const chatbotBucket = s3.Bucket.fromBucketName(
      this, 'CrossAccountChatbotBucket',
      chatbotBucketName,
    );

    const ruleSet = new ses.ReceiptRuleSet(this, 'EmailRuleSet', {
      receiptRuleSetName: 'email-ingestion-rules',
    });

    // Citizen inquiries → raw-emails/ (email bucket)
    ruleSet.addRule('InboundRule', {
      recipients: [inboundEmailAddress],
      actions: [
        new ses_actions.S3({
          bucket: emailBucket,
          objectKeyPrefix: 'raw-emails/',
        }),
      ],
      scanEnabled: true,
    });

    // Staff-approved responses (CC'd by staff) → admin-responses/ (chatbot bucket)
    ruleSet.addRule('KbResponseRule', {
      recipients: [outboundEmailAddress],
      actions: [
        new ses_actions.S3({
          bucket: chatbotBucket,
          objectKeyPrefix: 'admin-responses/',
        }),
      ],
      scanEnabled: true,
    });

    const sesSendRole = new iam.Role(this, 'SESCrossAccountRole', {
      roleName: 'ses-cross-account-send-role',
      assumedBy: new iam.AccountPrincipal(newAccountId),
    });

    sesSendRole.addToPolicy(new iam.PolicyStatement({
      actions: ['ses:SendEmail', 'ses:SendRawEmail'],
      resources: [
        `arn:aws:ses:${this.region}:${this.account}:identity/*`,
      ],
    }));

    new CfnOutput(this, 'SESRoleArn', {
      value: sesSendRole.roleArn,
      description: 'Role ARN for cross-account SES sending',
    });
  }
}

// ================================================================
// Email Ingestion & Outbound Stack
// Owns: S3 bucket (testing) or uses shared bucket (production),
//       SQS queues, inbound processor Lambda, outbound dispatch Lambda
// ================================================================
export class EmailIngestionOutboundStack extends cdk.Stack {
  public readonly emailBucket: s3.Bucket;
  public readonly chatbotBucket: s3.IBucket;
  public readonly inboundQueue: sqs.Queue;
  public readonly outboundQueue: sqs.Queue;
  public readonly processorFn: lambda.Function;
  public readonly outboundFn: lambda.Function;

  constructor(scope: Construct, id: string, props: EmailIngestionOutboundStackProps) {
    super(scope, id, props);

    const cfg = props.emailConfig;

    // Lambda architecture detection
    const hostArch = os.arch();
    const lambdaArch = hostArch === 'arm64'
      ? lambda.Architecture.ARM_64
      : lambda.Architecture.X86_64;

    // ================================================================
    // S3 — Email storage (two buckets)
    // ================================================================
    // Own bucket for raw inbound emails
    this.emailBucket = new s3.Bucket(this, 'EmailBucket', {
      bucketName: `email-storage-${this.account}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // Shared crawler bucket for admin-responses (staff-approved replies)
    this.chatbotBucket = props.chatbotBucket;

    // TESTING ONLY — allow SES from original account to write to both buckets
    this.emailBucket.addToResourcePolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      principals: [new iam.ServicePrincipal('ses.amazonaws.com')],
      actions: ['s3:PutObject'],
      resources: [this.emailBucket.arnForObjects('raw-emails/*')],
      conditions: {
        StringEquals: { 'aws:SourceAccount': cfg.originalAccount },
      },
    }));

    this.chatbotBucket.addToResourcePolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      principals: [new iam.ServicePrincipal('ses.amazonaws.com')],
      actions: ['s3:PutObject'],
      resources: [this.chatbotBucket.arnForObjects('admin-responses/*')],
      conditions: {
        StringEquals: { 'aws:SourceAccount': cfg.originalAccount },
      },
    }));

    // ================================================================
    // SQS — Inbound queue with DLQ
    // ================================================================
    const inboundDlq = new sqs.Queue(this, 'InboundDLQ', {
      queueName: 'email-inbound-dlq',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      retentionPeriod: Duration.days(14),
    });

    this.inboundQueue = new sqs.Queue(this, 'InboundQueue', {
      queueName: 'email-inbound-queue',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      visibilityTimeout: Duration.seconds(300),
      retentionPeriod: Duration.days(4),
      deadLetterQueue: { queue: inboundDlq, maxReceiveCount: 3 },
    });

    // S3 notification → SQS when email arrives
    this.emailBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.SqsDestination(this.inboundQueue),
      { prefix: 'raw-emails/' },
    );

    // ================================================================
    // SQS — Outbound queue with DLQ
    // ================================================================
    const outboundDlq = new sqs.Queue(this, 'OutboundDLQ', {
      queueName: 'email-outbound-dlq',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      retentionPeriod: Duration.days(14),
    });

    this.outboundQueue = new sqs.Queue(this, 'OutboundQueue', {
      queueName: 'email-outbound-queue',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      visibilityTimeout: Duration.seconds(300),
      retentionPeriod: Duration.days(4),
      deadLetterQueue: { queue: outboundDlq, maxReceiveCount: 3 },
    });

    // ================================================================
    // Lambda — Inbound Email Processor (response-generator)
    // ================================================================
    const processorLogGroup = new logs.LogGroup(this, 'EmailProcessorLogs', {
      logGroupName: '/aws/lambda/email-processor',
      retention: logs.RetentionDays.THREE_MONTHS,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    this.processorFn = new lambda.Function(this, 'EmailProcessor', {
      functionName: 'email-processor',
      runtime: lambda.Runtime.PYTHON_3_12,
      architecture: lambdaArch,
      handler: 'index.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '..', 'lambda', 'response-generator')),
      timeout: Duration.seconds(300),
      memorySize: 256,
      logGroup: processorLogGroup,
      environment: {
        EMAIL_BUCKET: this.emailBucket.bucketName,
        ALLOWED_SENDERS: cfg.allowedSenders.length > 0 ? cfg.allowedSenders.join(',') : '',
        OUTBOUND_QUEUE_URL: this.outboundQueue.queueUrl,
      },
    });

    this.processorFn.addEventSource(
      new lambda_event_sources.SqsEventSource(this.inboundQueue, { batchSize: 1 }),
    );

    this.emailBucket.grantRead(this.processorFn);
    this.outboundQueue.grantSendMessages(this.processorFn);

    // ================================================================
    // Lambda — Outbound Email Dispatch
    // ================================================================
    // TESTING ONLY — cross-account SES via STS AssumeRole
    const sesRoleArn = `arn:aws:iam::${cfg.originalAccount}:role/ses-cross-account-send-role`;
    // PRODUCTION — remove sesRoleArn and SES_ROLE_ARN/SES_REGION env vars,
    //   use direct SES permissions instead (see IAM section below)

    const outboundLogGroup = new logs.LogGroup(this, 'OutboundProcessorLogs', {
      logGroupName: '/aws/lambda/email-outbound-processor',
      retention: logs.RetentionDays.THREE_MONTHS,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    this.outboundFn = new lambda.Function(this, 'OutboundProcessor', {
      functionName: 'email-outbound-processor',
      runtime: lambda.Runtime.PYTHON_3_12,
      architecture: lambdaArch,
      handler: 'index.lambda_handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '..', 'lambda', 'email-dispatch-service')),
      timeout: Duration.seconds(300),
      memorySize: 256,
      logGroup: outboundLogGroup,
      environment: {
        OUTBOUND_EMAIL_ADDRESS: cfg.outboundEmailAddress,
        STAFF_REVIEW_EMAIL: cfg.staffReviewEmail,
        SES_ROLE_ARN: sesRoleArn,   // TESTING ONLY — remove for production
        SES_REGION: this.region,     // TESTING ONLY — remove for production
      },
    });

    this.outboundFn.addEventSource(
      new lambda_event_sources.SqsEventSource(this.outboundQueue, { batchSize: 1 }),
    );

    // TESTING ONLY — grant STS AssumeRole for cross-account SES sending
    this.outboundFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['sts:AssumeRole'],
      resources: [sesRoleArn],
    }));

    // PRODUCTION — uncomment for direct SES permissions instead:
    // this.outboundFn.addToRolePolicy(new iam.PolicyStatement({
    //   actions: ['ses:SendEmail'],
    //   resources: [
    //     `arn:aws:ses:${this.region}:${this.account}:identity/${cfg.outboundEmailAddress}`,
    //     `arn:aws:ses:${this.region}:${this.account}:identity/${cfg.staffReviewEmail}`,
    //   ],
    // }));

    // ================================================================
    // SES — Receipt Rules
    // PRODUCTION — uncomment for same-account SES receipt rules:
    // ================================================================
    // const ruleSet = new ses.ReceiptRuleSet(this, 'ChatbotRuleSet', {
    //   receiptRuleSetName: cfg.sesRuleSetName,
    // });
    //
    // ruleSet.addRule('InboundInquiryRule', {
    //   recipients: [cfg.inboundEmailAddress],
    //   actions: [
    //     new ses_actions.S3({ bucket: this.emailBucket, objectKeyPrefix: 'raw-emails/' }),
    //   ],
    //   scanEnabled: true,
    // });
    //
    // ruleSet.addRule('KbResponseRule', {
    //   recipients: [cfg.outboundEmailAddress],
    //   actions: [
    //     new ses_actions.S3({ bucket: this.emailBucket, objectKeyPrefix: 'admin-responses/' }),
    //   ],
    //   scanEnabled: true,
    // });
  }
}
