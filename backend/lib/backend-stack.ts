import * as path from 'path';
import * as os from 'os';
import * as cdk from 'aws-cdk-lib';
import { Aspects, RemovalPolicy, Duration } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambda_event_sources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as events from 'aws-cdk-lib/aws-events';
import * as events_targets from 'aws-cdk-lib/aws-events-targets';
import * as ses from 'aws-cdk-lib/aws-ses';
import * as ses_actions from 'aws-cdk-lib/aws-ses-actions';
import * as bedrock from 'aws-cdk-lib/aws-bedrock';
import * as glue from 'aws-cdk-lib/aws-glue';
import * as athena from 'aws-cdk-lib/aws-athena';
import { AwsSolutionsChecks, NagSuppressions } from 'cdk-nag';
import { WebCrawlerConstruct } from '../web_crawler_construct';

export class BackendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ADR: cdk-nag scoped to stack for self-contained security checks
    Aspects.of(this).add(new AwsSolutionsChecks({ verbose: true }));

    // ---------------------------------------------------------------
    // Context — all deployment-specific config lives in cdk.json
    // Override at deploy time: cdk deploy -c inboundEmailAddress=...
    // ---------------------------------------------------------------
    const inboundEmailAddress: string = this.node.tryGetContext('inboundEmailAddress');
    const outboundEmailAddress: string = this.node.tryGetContext('outboundEmailAddress');
    const staffReviewEmail: string = this.node.tryGetContext('staffReviewEmail');
    const crawlerSeedUrl: string = this.node.tryGetContext('crawlerSeedUrl');
    const crawlerScopeType: string = this.node.tryGetContext('crawlerScopeType') ?? 'host';
    const crawlerMaxPages: number = this.node.tryGetContext('crawlerMaxPages') ?? 5000;
    const kbSyncSchedule: string = this.node.tryGetContext('kbSyncSchedule') ?? 'cron(0 2 * * ? *)';
    const bedrockModelId: string = this.node.tryGetContext('bedrockModelId') ?? 'anthropic.claude-3-sonnet-20240229-v1:0';
    const bedrockEmbeddingModelArn: string = this.node.tryGetContext('bedrockEmbeddingModelArn')
      ?? `arn:aws:bedrock:${this.region}::foundation-model/amazon.titan-embed-text-v2:0`;

    if (!inboundEmailAddress) throw new Error('Missing context: inboundEmailAddress');
    if (!outboundEmailAddress) throw new Error('Missing context: outboundEmailAddress');
    if (!staffReviewEmail) throw new Error('Missing context: staffReviewEmail');

    // ---------------------------------------------------------------
    // Lambda architecture — detect host to support ARM64 + x86_64 devs
    // ADR: Dynamic arch detection | Rationale: supports Apple Silicon + Intel Macs
    // ---------------------------------------------------------------
    const hostArch = os.arch();
    const lambdaArch = hostArch === 'arm64' ? lambda.Architecture.ARM_64 : lambda.Architecture.X86_64;

    // ================================================================
    // S3 — single bucket, all prefixes
    // ================================================================
    const chatbotBucket = new s3.Bucket(this, 'ChatbotBucket', {
      bucketName: `kcmo-chatbot-${this.account}-${this.region}`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: true,
      // ADR: DESTROY for PoC | Rationale: clean teardown in dev | Alternative: RETAIN (use for prod)
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // ================================================================
    // SQS — Inbound + Outbound queues with DLQs
    // ================================================================
    const inboundDlq = new sqs.Queue(this, 'InboundDLQ', {
      queueName: 'kcmo-inbound-dlq',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      retentionPeriod: Duration.days(14),
    });

    const inboundQueue = new sqs.Queue(this, 'InboundQueue', {
      queueName: 'kcmo-inbound-queue',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      visibilityTimeout: Duration.seconds(300),
      retentionPeriod: Duration.days(4),
      deadLetterQueue: {
        queue: inboundDlq,
        maxReceiveCount: 3,
      },
    });

    const outboundDlq = new sqs.Queue(this, 'OutboundDLQ', {
      queueName: 'kcmo-outbound-dlq',
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      retentionPeriod: Duration.days(14),
    });

    const outboundQueue = new sqs.Queue(this, 'OutboundQueue', {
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
    // Bedrock Knowledge Base IAM Role
    // ================================================================
    const kbRole = new iam.Role(this, 'BedrockKBRole', {
      assumedBy: new iam.ServicePrincipal('bedrock.amazonaws.com', {
        conditions: {
          StringEquals: { 'aws:SourceAccount': this.account },
          ArnLike: { 'aws:SourceArn': `arn:aws:bedrock:${this.region}:${this.account}:knowledge-base/*` },
        },
      }),
    });

    // KB role needs to read both data source prefixes and write to vector store prefix
    kbRole.addToPolicy(new iam.PolicyStatement({
      actions: ['s3:GetObject', 's3:ListBucket'],
      resources: [
        chatbotBucket.bucketArn,
        `${chatbotBucket.bucketArn}/kb-documents/*`,
        `${chatbotBucket.bucketArn}/approved-responses/*`,
      ],
    }));

    kbRole.addToPolicy(new iam.PolicyStatement({
      actions: ['bedrock:InvokeModel'],
      resources: [bedrockEmbeddingModelArn],
    }));

    // ================================================================
    // Bedrock Knowledge Base (OpenSearch Serverless vector store)
    // ================================================================
    const knowledgeBase = new bedrock.CfnKnowledgeBase(this, 'KnowledgeBase', {
      name: 'kcmo-chatbot-kb',
      description: 'KCMO planning docs + approved staff responses',
      roleArn: kbRole.roleArn,
      knowledgeBaseConfiguration: {
        type: 'VECTOR',
        vectorKnowledgeBaseConfiguration: {
          embeddingModelArn: bedrockEmbeddingModelArn,
        },
      },
      // ADR: OpenSearch Serverless for vector store
      // Rationale: Managed, no cluster provisioning, scales to zero
      // Alternative: Pinecone / Aurora pgvector (rejected — adds external dependency)
      storageConfiguration: {
        type: 'OPENSEARCH_SERVERLESS',
        opensearchServerlessConfiguration: {
          collectionArn: `arn:aws:aoss:${this.region}:${this.account}:collection/kcmo-chatbot-kb`,
          vectorIndexName: 'kcmo-kb-index',
          fieldMapping: {
            vectorField: 'embedding',
            textField: 'text',
            metadataField: 'metadata',
          },
        },
      },
    });

    // Data source 1: kb-documents/
    const kbDocumentsDataSource = new bedrock.CfnDataSource(this, 'KBDocumentsDataSource', {
      knowledgeBaseId: knowledgeBase.attrKnowledgeBaseId,
      name: 'kb-documents',
      dataSourceConfiguration: {
        type: 'S3',
        s3Configuration: {
          bucketArn: chatbotBucket.bucketArn,
          inclusionPrefixes: ['kb-documents/'],
        },
      },
    });

    // Data source 2: approved-responses/
    const approvedResponsesDataSource = new bedrock.CfnDataSource(this, 'ApprovedResponsesDataSource', {
      knowledgeBaseId: knowledgeBase.attrKnowledgeBaseId,
      name: 'approved-responses',
      dataSourceConfiguration: {
        type: 'S3',
        s3Configuration: {
          bucketArn: chatbotBucket.bucketArn,
          inclusionPrefixes: ['approved-responses/'],
        },
      },
    });


    // ================================================================
    // Lambda — Response Generator
    // ================================================================
    const responseGeneratorFn = new lambda.Function(this, 'ResponseGenerator', {
      functionName: 'kcmo-response-generator',
      runtime: lambda.Runtime.PYTHON_3_12,
      architecture: lambdaArch,
      handler: 'index.lambda_handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '..', 'lambda', 'response-generator')),
      timeout: Duration.seconds(300),
      memorySize: 512,
      logGroup: new logs.LogGroup(this, 'ResponseGeneratorLogs', {
        logGroupName: '/kcmo-chatbot/response-generator',
        retention: logs.RetentionDays.THREE_MONTHS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        S3_BUCKET_NAME: chatbotBucket.bucketName,
        RAW_EMAILS_PREFIX: 'raw-emails/',
        OUTBOUND_QUEUE_URL: outboundQueue.queueUrl,
        KNOWLEDGE_BASE_ID: knowledgeBase.attrKnowledgeBaseId,
        BEDROCK_MODEL_ID: bedrockModelId,
        BEDROCK_MODEL_ARN: `arn:aws:bedrock:${this.region}::foundation-model/${bedrockModelId}`,
      },
    });

    // Trigger: poll InboundQueue
    responseGeneratorFn.addEventSource(new lambda_event_sources.SqsEventSource(inboundQueue, {
      batchSize: 1,
    }));

    // IAM: read raw-emails/ only
    responseGeneratorFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['s3:GetObject'],
      resources: [`${chatbotBucket.bucketArn}/raw-emails/*`],
    }));

    // IAM: publish to outbound queue
    outboundQueue.grantSendMessages(responseGeneratorFn);

    // IAM: Bedrock KB retrieve + Bedrock model invoke (scoped to specific model)
    responseGeneratorFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['bedrock:Retrieve'],
      resources: [knowledgeBase.attrKnowledgeBaseArn],
    }));
    responseGeneratorFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['bedrock:InvokeModel'],
      resources: [`arn:aws:bedrock:${this.region}::foundation-model/${bedrockModelId}`],
    }));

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
        S3_BUCKET_NAME: chatbotBucket.bucketName,
        FAQ_STORAGE_PREFIX: 'faq-storage/',
        OUTBOUND_EMAIL_ADDRESS: outboundEmailAddress,
        STAFF_REVIEW_EMAIL: staffReviewEmail,
      },
    });

    // Trigger: poll OutboundQueue
    emailDispatchFn.addEventSource(new lambda_event_sources.SqsEventSource(outboundQueue, {
      batchSize: 1,
    }));

    // IAM: write faq-storage/ only
    emailDispatchFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['s3:PutObject'],
      resources: [`${chatbotBucket.bucketArn}/faq-storage/*`],
    }));

    // IAM: SES send email (scoped to verified identity)
    emailDispatchFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['ses:SendEmail', 'ses:SendRawEmail'],
      resources: [
        `arn:aws:ses:${this.region}:${this.account}:identity/${outboundEmailAddress}`,
        `arn:aws:ses:${this.region}:${this.account}:identity/${staffReviewEmail}`,
      ],
    }));

    // ================================================================
    // Lambda — KB Sync Service
    // ================================================================
    const kbSyncFn = new lambda.Function(this, 'KBSyncService', {
      functionName: 'kcmo-kb-sync-service',
      runtime: lambda.Runtime.PYTHON_3_12,
      architecture: lambdaArch,
      handler: 'index.lambda_handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '..', 'lambda', 'kb-sync-service')),
      timeout: Duration.seconds(60),
      memorySize: 128,
      logGroup: new logs.LogGroup(this, 'KBSyncLogs', {
        logGroupName: '/kcmo-chatbot/kb-sync',
        retention: logs.RetentionDays.THREE_MONTHS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        KNOWLEDGE_BASE_ID: knowledgeBase.attrKnowledgeBaseId,
        KB_DOCUMENTS_DATA_SOURCE_ID: kbDocumentsDataSource.attrDataSourceId,
        APPROVED_RESPONSES_DATA_SOURCE_ID: approvedResponsesDataSource.attrDataSourceId,
      },
    });

    // IAM: start ingestion jobs on both data sources
    kbSyncFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['bedrock:StartIngestionJob'],
      resources: [knowledgeBase.attrKnowledgeBaseArn],
    }));


    // ================================================================
    // EventBridge — cron trigger for KB sync
    // ================================================================
    const kbSyncRule = new events.Rule(this, 'KBSyncSchedule', {
      ruleName: 'kcmo-kb-sync-schedule',
      description: 'Triggers KB sync Lambda on configurable cron schedule',
      schedule: events.Schedule.expression(kbSyncSchedule),
    });
    kbSyncRule.addTarget(new events_targets.LambdaFunction(kbSyncFn));

    // ================================================================
    // SES — Receipt Rules
    // SES inbound only available in us-east-1, us-west-2, eu-west-1
    // ================================================================

    // Rule set (must be set as active in the console after deploy)
    const ruleSet = new ses.ReceiptRuleSet(this, 'ChatbotRuleSet', {
      receiptRuleSetName: 'kcmo-chatbot-rules',
    });

    // Rule 1: Inbound_Inquiry_Inbox → S3 raw-emails/ + SQS InboundQueue
    ruleSet.addRule('InboundInquiryRule', {
      recipients: [inboundEmailAddress],
      actions: [
        new ses_actions.S3({
          bucket: chatbotBucket,
          objectKeyPrefix: 'raw-emails/',
        }),
        new ses_actions.Sqs({
          queue: inboundQueue,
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
          bucket: chatbotBucket,
          objectKeyPrefix: 'approved-responses/',
        }),
      ],
      scanEnabled: true,
    });

    // ================================================================
    // Glue — Data Catalog for faq-storage/ Athena queries
    // ================================================================
    const glueDatabase = new glue.CfnDatabase(this, 'FaqGlueDatabase', {
      catalogId: this.account,
      databaseInput: {
        name: 'kcmo_chatbot_faq',
        description: 'FAQ analytics data from kcmo-chatbot faq-storage/ prefix',
      },
    });

    new glue.CfnTable(this, 'FaqGlueTable', {
      catalogId: this.account,
      databaseName: 'kcmo_chatbot_faq',
      tableInput: {
        name: 'faq_storage',
        description: 'Per-email query+response records (no PII), date-partitioned',
        tableType: 'EXTERNAL_TABLE',
        parameters: {
          'classification': 'json',
          'projection.enabled': 'true',
          'projection.year.type': 'integer',
          'projection.year.range': '2024,2030',
          'projection.month.type': 'integer',
          'projection.month.range': '1,12',
          'projection.month.digits': '2',
          'projection.day.type': 'integer',
          'projection.day.range': '1,31',
          'projection.day.digits': '2',
          'storage.location.template':
            `s3://${chatbotBucket.bucketName}/faq-storage/year=\${year}/month=\${month}/day=\${day}/`,
        },
        partitionKeys: [
          { name: 'year', type: 'int' },
          { name: 'month', type: 'int' },
          { name: 'day', type: 'int' },
        ],
        storageDescriptor: {
          location: `s3://${chatbotBucket.bucketName}/faq-storage/`,
          inputFormat: 'org.apache.hadoop.mapred.TextInputFormat',
          outputFormat: 'org.apache.hadoop.hive.ql.io.HiveIgnoreKeyTextOutputFormat',
          serdeInfo: {
            serializationLibrary: 'org.openx.data.jsonserde.JsonSerDe',
          },
          columns: [
            { name: 'email_id', type: 'string' },
            { name: 'subject', type: 'string' },
            { name: 'query_text', type: 'string' },
            { name: 'draft_response', type: 'string' },
            { name: 'detected_language', type: 'string' },
            { name: 'confidence_score', type: 'double' },
            { name: 'has_attachments', type: 'boolean' },
            { name: 'dispatched_at', type: 'string' },
          ],
        },
      },
    });
    glueDatabase.node.addDependency(chatbotBucket);

    // ================================================================
    // Athena — Workgroup with results stored in same bucket
    // ================================================================
    new athena.CfnWorkGroup(this, 'FaqAthenaWorkgroup', {
      name: 'kcmo-chatbot-faq',
      description: 'Athena workgroup for FAQ analytics queries',
      workGroupConfiguration: {
        resultConfiguration: {
          outputLocation: `s3://${chatbotBucket.bucketName}/athena-results/`,
          encryptionConfiguration: {
            encryptionOption: 'SSE_S3',
          },
        },
        enforceWorkGroupConfiguration: true,
        publishCloudWatchMetricsEnabled: true,
      },
    });

