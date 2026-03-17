// SPDX-License-Identifier: MIT
import * as path from 'path';
import * as os from 'os';
import * as cdk from 'aws-cdk-lib';
import { RemovalPolicy, Duration } from 'aws-cdk-lib';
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

  inboundQueueName: string;
  inboundDlqName: string;
  outboundQueueName: string;
  outboundDlqName: string;
  queueVisibilityTimeoutSec: number;
  queueRetentionDays: number;
  dlqRetentionDays: number;
  dlqMaxReceiveCount: number;

  emailDispatchFunctionName: string;
  emailDispatchTimeoutSec: number;
  emailDispatchMemoryMb: number;
  emailDispatchBatchSize: number;

  emailDispatchLogGroup: string;
  logRetentionDays: string;

  sesRuleSetName: string;
  rawEmailPrefix: string;
  adminResponsePrefix: string;
}

interface EmailIngestionOutboundStackProps extends cdk.StackProps {
  chatbotBucket: s3.IBucket;
  emailConfig: EmailConfig;
}

/**
 * Map a numeric day count to the closest `logs.RetentionDays` enum value.
 * Falls back to THREE_MONTHS (90 days) if no match is found.
 */
function toLogRetention(days: string): logs.RetentionDays {
  const map: Record<string, logs.RetentionDays> = {
    '1': logs.RetentionDays.ONE_DAY,
    '3': logs.RetentionDays.THREE_DAYS,
    '5': logs.RetentionDays.FIVE_DAYS,
    '7': logs.RetentionDays.ONE_WEEK,
    '14': logs.RetentionDays.TWO_WEEKS,
    '30': logs.RetentionDays.ONE_MONTH,
    '60': logs.RetentionDays.TWO_MONTHS,
    '90': logs.RetentionDays.THREE_MONTHS,
    '120': logs.RetentionDays.FOUR_MONTHS,
    '150': logs.RetentionDays.FIVE_MONTHS,
    '180': logs.RetentionDays.SIX_MONTHS,
    '365': logs.RetentionDays.ONE_YEAR,
    '400': logs.RetentionDays.THIRTEEN_MONTHS,
    '545': logs.RetentionDays.EIGHTEEN_MONTHS,
    '731': logs.RetentionDays.TWO_YEARS,
    '1827': logs.RetentionDays.FIVE_YEARS,
    '3653': logs.RetentionDays.TEN_YEARS,
  };
  return map[days] ?? logs.RetentionDays.THREE_MONTHS;
}

export class EmailIngestionOutboundStack extends cdk.Stack {
  public readonly inboundQueue: sqs.IQueue;
  public readonly outboundQueue: sqs.IQueue;

  constructor(scope: Construct, id: string, props: EmailIngestionOutboundStackProps) {
    super(scope, id, props);

    const cfg = props.emailConfig;

    // ---------------------------------------------------------------
    // Lambda architecture — detect host to support ARM64 + x86_64 devs
    // ---------------------------------------------------------------
    const hostArch = os.arch();
    const lambdaArch = hostArch === 'arm64' ? lambda.Architecture.ARM_64 : lambda.Architecture.X86_64;

    // ================================================================
    // SQS — Inbound queue with DLQ
    // ================================================================
    const inboundDlq = new sqs.Queue(this, 'InboundDLQ', {
      queueName: cfg.inboundDlqName,
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      retentionPeriod: Duration.days(cfg.dlqRetentionDays),
    });

    this.inboundQueue = new sqs.Queue(this, 'InboundQueue', {
      queueName: cfg.inboundQueueName,
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      visibilityTimeout: Duration.seconds(cfg.queueVisibilityTimeoutSec),
      retentionPeriod: Duration.days(cfg.queueRetentionDays),
      deadLetterQueue: {
        queue: inboundDlq,
        maxReceiveCount: cfg.dlqMaxReceiveCount,
      },
    });

    // ================================================================
    // SQS — Outbound queue with DLQ
    // ================================================================
    const outboundDlq = new sqs.Queue(this, 'OutboundDLQ', {
      queueName: cfg.outboundDlqName,
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      retentionPeriod: Duration.days(cfg.dlqRetentionDays),
    });

    this.outboundQueue = new sqs.Queue(this, 'OutboundQueue', {
      queueName: cfg.outboundQueueName,
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      visibilityTimeout: Duration.seconds(cfg.queueVisibilityTimeoutSec),
      retentionPeriod: Duration.days(cfg.queueRetentionDays),
      deadLetterQueue: {
        queue: outboundDlq,
        maxReceiveCount: cfg.dlqMaxReceiveCount,
      },
    });

    // ================================================================
    // S3 Event Notifications — Email Ingestion Pipeline
    // ================================================================
    // ADR: S3 notification triggers SQS instead of SES direct action
    // Rationale: S3 notifications provide object metadata (key, size, etag) automatically
    props.chatbotBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.SqsDestination(this.inboundQueue),
      { prefix: cfg.rawEmailPrefix }
    );

    // ================================================================
    // Lambda — Email Dispatch Service
    // ================================================================
    const emailDispatchFn = new lambda.Function(this, 'EmailDispatchService', {
      functionName: cfg.emailDispatchFunctionName,
      runtime: lambda.Runtime.PYTHON_3_12,
      architecture: lambdaArch,
      handler: 'index.lambda_handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '..', 'lambda', 'email-dispatch-service')),
      timeout: Duration.seconds(cfg.emailDispatchTimeoutSec),
      memorySize: cfg.emailDispatchMemoryMb,
      logGroup: new logs.LogGroup(this, 'EmailDispatchLogs', {
        logGroupName: cfg.emailDispatchLogGroup,
        retention: toLogRetention(cfg.logRetentionDays),
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        OUTBOUND_EMAIL_ADDRESS: cfg.outboundEmailAddress,
        STAFF_REVIEW_EMAIL: cfg.staffReviewEmail,
      },
    });

    // Trigger: poll OutboundQueue
    emailDispatchFn.addEventSource(new lambda_event_sources.SqsEventSource(this.outboundQueue, {
      batchSize: cfg.emailDispatchBatchSize,
    }));

    // IAM: SES send email (scoped to verified identity)
    emailDispatchFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['ses:SendEmail'],
      resources: [
        `arn:aws:ses:${this.region}:${this.account}:identity/${cfg.outboundEmailAddress}`,
        `arn:aws:ses:${this.region}:${this.account}:identity/${cfg.staffReviewEmail}`,
      ],
    }));

    // ================================================================
    // SES — Receipt Rules
    // SES inbound only available in us-east-1, us-west-2, eu-west-1
    // ================================================================

    // Rule set (must be set as active in the console after deploy)
    const ruleSet = new ses.ReceiptRuleSet(this, 'ChatbotRuleSet', {
      receiptRuleSetName: cfg.sesRuleSetName,
    });

    // Rule 1: Inbound_Inquiry_Inbox → S3 raw-emails/
    // S3 event notification (configured above) triggers SQS when email arrives
    ruleSet.addRule('InboundInquiryRule', {
      recipients: [cfg.inboundEmailAddress],
      actions: [
        new ses_actions.S3({
          bucket: props.chatbotBucket,
          objectKeyPrefix: cfg.rawEmailPrefix,
        }),
      ],
      scanEnabled: true,
    });

    // Rule 2: Outbound_Response_Address (retraining inbox) → S3 admin-responses/
    // Staff CC this address when sending admin replies; SES captures and stores for KB retraining
    ruleSet.addRule('AdminResponseRule', {
      recipients: [cfg.outboundEmailAddress],
      actions: [
        new ses_actions.S3({
          bucket: props.chatbotBucket,
          objectKeyPrefix: cfg.adminResponsePrefix,
        }),
      ],
      scanEnabled: true,
    });
  }
}
