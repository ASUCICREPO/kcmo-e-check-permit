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

interface EmailIngestionOutboundStackProps extends cdk.StackProps {
  chatbotBucket: s3.IBucket;
}

export class EmailIngestionOutboundStack extends cdk.Stack {
  public readonly inboundQueue: sqs.IQueue;
  public readonly outboundQueue: sqs.IQueue;

  constructor(scope: Construct, id: string, props: EmailIngestionOutboundStackProps) {
    super(scope, id, props);

    // ---------------------------------------------------------------
    // Context — all deployment-specific config lives in cdk.json
    // ---------------------------------------------------------------
    const inboundEmailAddress: string = this.node.tryGetContext('inboundEmailAddress');
    const outboundEmailAddress: string = this.node.tryGetContext('outboundEmailAddress');
    const staffReviewEmail: string = this.node.tryGetContext('staffReviewEmail');

    if (!inboundEmailAddress) throw new Error('Missing context: inboundEmailAddress');
    if (!outboundEmailAddress) throw new Error('Missing context: outboundEmailAddress');
    if (!staffReviewEmail) throw new Error('Missing context: staffReviewEmail');

    // ---------------------------------------------------------------
    // Lambda architecture — detect host to support ARM64 + x86_64 devs
    // ---------------------------------------------------------------
    const hostArch = os.arch();
    const lambdaArch = hostArch === 'arm64' ? lambda.Architecture.ARM_64 : lambda.Architecture.X86_64;

    // ================================================================
    // SQS — Inbound queue with DLQ
    // ================================================================
    const inboundDlq = new sqs.Queue(this, 'InboundDLQ', {
      queueName: 'kcmo-inbound-dlq',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      retentionPeriod: Duration.days(14),
    });

    this.inboundQueue = new sqs.Queue(this, 'InboundQueue', {
      queueName: 'kcmo-inbound-queue',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      visibilityTimeout: Duration.seconds(300),
      retentionPeriod: Duration.days(4),
      deadLetterQueue: {
        queue: inboundDlq,
        maxReceiveCount: 3,
      },
    });

    // ================================================================
    // SQS — Outbound queue with DLQ
    // ================================================================
    const outboundDlq = new sqs.Queue(this, 'OutboundDLQ', {
      queueName: 'kcmo-outbound-dlq',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      retentionPeriod: Duration.days(14),
    });

    this.outboundQueue = new sqs.Queue(this, 'OutboundQueue', {
      queueName: 'kcmo-outbound-queue',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      visibilityTimeout: Duration.seconds(300),
      retentionPeriod: Duration.days(4),
      deadLetterQueue: {
        queue: outboundDlq,
        maxReceiveCount: 3,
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
      { prefix: 'raw-emails/' }
    );

    // ================================================================
    // Lambda — Email Dispatch Service
    // ================================================================
    const emailDispatchFn = new lambda.Function(this, 'EmailDispatchService', {
      functionName: 'kcmo-email-dispatch-service',
      runtime: lambda.Runtime.PYTHON_3_12,
      architecture: lambdaArch,
      handler: 'index.lambda_handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '..', 'lambda', 'email-dispatch-service')),
      timeout: Duration.seconds(300),
      memorySize: 256,
      logGroup: new logs.LogGroup(this, 'EmailDispatchLogs', {
        logGroupName: '/kcmo-chatbot/email-dispatch',
        retention: logs.RetentionDays.THREE_MONTHS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        OUTBOUND_EMAIL_ADDRESS: outboundEmailAddress,
        STAFF_REVIEW_EMAIL: staffReviewEmail,
      },
    });

    // Trigger: poll OutboundQueue
    emailDispatchFn.addEventSource(new lambda_event_sources.SqsEventSource(this.outboundQueue, {
      batchSize: 1,
    }));

    // IAM: SES send email (scoped to verified identity)
    emailDispatchFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['ses:SendEmail'],
      resources: [
        `arn:aws:ses:${this.region}:${this.account}:identity/${outboundEmailAddress}`,
        `arn:aws:ses:${this.region}:${this.account}:identity/${staffReviewEmail}`,
      ],
    }));

    // ================================================================
    // SES — Receipt Rules
    // SES inbound only available in us-east-1, us-west-2, eu-west-1
    // ================================================================

    // Rule set (must be set as active in the console after deploy)
    const ruleSet = new ses.ReceiptRuleSet(this, 'ChatbotRuleSet', {
      receiptRuleSetName: 'kcmo-chatbot-rules',
    });

    // Rule 1: Inbound_Inquiry_Inbox → S3 raw-emails/
    // S3 event notification (configured above) triggers SQS when email arrives
    ruleSet.addRule('InboundInquiryRule', {
      recipients: [inboundEmailAddress],
      actions: [
        new ses_actions.S3({
          bucket: props.chatbotBucket,
          objectKeyPrefix: 'raw-emails/',
        }),
      ],
      scanEnabled: true,
    });

    // Rule 2: Outbound_Response_Address (retraining inbox) → S3 approved-responses/
    // Staff CC this address when sending approved replies; SES captures and stores for KB retraining
    ruleSet.addRule('ApprovedResponseRule', {
      recipients: [outboundEmailAddress],
      actions: [
        new ses_actions.S3({
          bucket: props.chatbotBucket,
          objectKeyPrefix: 'approved-responses/',
        }),
      ],
      scanEnabled: true,
    });
  }
}
