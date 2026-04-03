// SPDX-License-Identifier: MIT
import * as path from 'path';
import * as os from 'os';
import * as cdk from 'aws-cdk-lib';
import { RemovalPolicy } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambda_event_sources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as events from 'aws-cdk-lib/aws-events';
import * as events_targets from 'aws-cdk-lib/aws-events-targets';
import * as bedrock_cfn from 'aws-cdk-lib/aws-bedrock';
import { bedrock, s3vectors } from '@cdklabs/generative-ai-cdk-constructs';

// ---------------------------------------------------------------
// Configuration interface — all values resolved in bin/backend.ts
// from .env / cdk.json context. Cross-stack CDK construct refs
// (emailBucket, inboundQueue, outboundQueue) are passed as props.
// ---------------------------------------------------------------
export interface KbConfig {
  /** Bedrock KB name */
  knowledgeBaseName: string;
  /** Foundation model for answer synthesis — must be enabled in Bedrock Model Access */
  bedrockModelId: string;
  /** Comma-separated list of allowed sender emails (empty = allow all) */
  allowedSenders?: string;
  /** Response Generator Lambda tuning */
  responseGeneratorFunctionName: string;
  responseGeneratorTimeoutSec: number;
  responseGeneratorMemoryMb: number;
  responseGeneratorBatchSize: number;
}

export interface KnowledgeBaseStackProps extends cdk.StackProps {
  kbConfig: KbConfig;
  /** Email bucket from EmailIngestionStack — holds raw-emails/ */
  emailBucket: s3.IBucket;
  /** Inbound SQS queue from EmailIngestionStack — triggers response generator */
  inboundQueue: sqs.IQueue;
  /** Outbound SQS queue from EmailIngestionStack — receives draft responses */
  outboundQueue: sqs.IQueue;
  /** Crawler bucket from CrawlerStack — holds kb-documents/ for KB ingestion */
  crawlerBucket: s3.IBucket;
}

export class KnowledgeBaseStack extends cdk.Stack {
  /** Exported for CrawlerStack KB sync Lambda (uncomment when ready) */
  public readonly knowledgeBaseId: string;
  public readonly dataSourceId: string;

  constructor(scope: Construct, id: string, props: KnowledgeBaseStackProps) {
    super(scope, id, props);

    const cfg = props.kbConfig;

    // ---------------------------------------------------------------
    // Lambda architecture — detect build host (ARM64 vs x86_64)
    // ---------------------------------------------------------------
    const hostArch = os.arch();
    const lambdaArch = hostArch === 'arm64'
      ? lambda.Architecture.ARM_64
      : lambda.Architecture.X86_64;

    // ================================================================
    // Cross-stack references
    // emailBucket:   passed as prop from EmailIngestionStack (raw-emails/)
    // inboundQueue:  passed as prop from EmailIngestionStack
    // outboundQueue: passed as prop from EmailIngestionStack
    // crawlerBucket: passed as prop from CrawlerStack (kb-documents/)
    // ================================================================
    const emailBucket = props.emailBucket;
    const inboundQueue = props.inboundQueue;
    const outboundQueue = props.outboundQueue;
    const crawlerBucket = props.crawlerBucket;

    // ================================================================
    // S3 Vector Store — the vector store backend for the Bedrock KB.
    //
    // ADR: S3 Vectors over OpenSearch Serverless
    // Rationale: lower baseline cost for a PoC; no VPC required; fully
    //            managed by AWS.
    // Alternative: OpenSearch Serverless (default) — higher cost.
    //
    // VectorBucket  = Amazon S3 Vectors bucket  (NOT a regular S3 bucket)
    // VectorIndex   = index inside that bucket, referenced by the KB
    // ================================================================
    const vectorBucket = new s3vectors.VectorBucket(this, 'KcmoVectorBucket', {
      vectorBucketName: `kcmo-vector-store-${this.account}`,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // Titan Embed Text V2 produces 1024-dimensional vectors.
    // Cosine distance is standard for semantic similarity search.
    const vectorIndex = new s3vectors.VectorIndex(this, 'KcmoVectorIndex', {
      vectorBucket,
      vectorIndexName: 'kcmo-kb-index',
      dimension: 1024,
      distanceMetric: s3vectors.VectorIndexDistanceMetric.COSINE,
    });

    // ================================================================
    // Bedrock Knowledge Base
    // vectorStore: vectorIndex  →  selects S3 Vectors as the backend
    // ================================================================
    const kb = new bedrock.VectorKnowledgeBase(this, 'KnowledgeBase', {
      name: cfg.knowledgeBaseName,
      description: 'KCMO e-check permit KB — sources: ECS web crawler, municipal codes',
      embeddingsModel: bedrock.BedrockFoundationModel.TITAN_EMBED_TEXT_V2_1024,
      vectorStore: vectorIndex,
    });

    this.knowledgeBaseId = kb.knowledgeBaseId;

    // KB service role needs read access to crawler bucket to ingest kb-documents/ and admin-responses/
    crawlerBucket.grantRead(kb.role, 'kb-documents/*');
    crawlerBucket.grantRead(kb.role, 'admin-responses/*');

    // ================================================================
    // S3 Data Source — ingests kb-documents/ from the crawler bucket
    // ================================================================
    const s3DataSource = new bedrock_cfn.CfnDataSource(this, 'S3DataSource', {
      name: 'kcmo-kb-s3-source',
      knowledgeBaseId: kb.knowledgeBaseId,
      dataSourceConfiguration: {
        type: 'S3',
        s3Configuration: {
          bucketArn: crawlerBucket.bucketArn,
          inclusionPrefixes: ['kb-documents/kb-data-source/', 'admin-responses/'],
        },
      },
      vectorIngestionConfiguration: {
        parsingConfiguration: {
          parsingStrategy: 'BEDROCK_DATA_AUTOMATION',
        },
      },
    });
    s3DataSource.node.addDependency(kb);
    this.dataSourceId = s3DataSource.attrDataSourceId;

    // ================================================================
    // S3 Logs Bucket — stores per-interaction logs written by the
    // Response Generator Lambda (email input + KB response + citations).
    // Used for auditing, debugging, and future KB retraining.
    // ================================================================
    const logsBucket = new s3.Bucket(this, 'LogsBucket', {
      bucketName: `kcmo-chatbot-logs-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [
        {
          // Auto-expire logs after 1 year to control storage costs
          expiration: cdk.Duration.days(365),
        },
      ],
    });

    // ================================================================
    // Response Generator Lambda
    // Trigger : SQS InboundQueue  (S3 PUT notifications for raw-emails/)
    // Flow    : fetch email → parse → Bedrock RetrieveAndGenerate → outbound SQS → log to S3
    // ================================================================
    const responseGeneratorFn = new lambda.Function(this, 'ResponseGenerator', {
      functionName: cfg.responseGeneratorFunctionName,
      runtime: lambda.Runtime.PYTHON_3_12,
      architecture: lambdaArch,
      handler: 'index.lambda_handler',
      code: lambda.Code.fromAsset(
        path.join(__dirname, '..', 'lambda', 'response-generator'),
      ),
      timeout: cdk.Duration.seconds(cfg.responseGeneratorTimeoutSec),
      memorySize: cfg.responseGeneratorMemoryMb,
      logGroup: new logs.LogGroup(this, 'ResponseGeneratorLogs', {
        logGroupName: '/kcmo-chatbot/response-generator',
        retention: logs.RetentionDays.THREE_MONTHS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        KNOWLEDGE_BASE_ID:    kb.knowledgeBaseId,
        BEDROCK_MODEL_ARN:    `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/us.${cfg.bedrockModelId}`,
        OUTBOUND_QUEUE_URL:   outboundQueue.queueUrl,
        EMAIL_BUCKET_NAME:    emailBucket.bucketName,
        LOGS_BUCKET_NAME:     logsBucket.bucketName,
        ALLOWED_SENDERS:      cfg.allowedSenders ?? '',
      },
    });

    // One email per invocation — predictable Bedrock billing + simpler DLQ retries
    responseGeneratorFn.addEventSource(
      new lambda_event_sources.SqsEventSource(inboundQueue, {
        batchSize: cfg.responseGeneratorBatchSize,
      }),
    );

    // IAM: Bedrock retrieve and generate
    responseGeneratorFn.addToRolePolicy(new iam.PolicyStatement({
      actions: [
        'bedrock:RetrieveAndGenerate',
        'bedrock:Retrieve',
        'bedrock:InvokeModel',
        'bedrock:GetInferenceProfile',
      ],
      resources: [
        kb.knowledgeBaseArn,
        `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/us.${cfg.bedrockModelId}`,
      ],
    }));

    // IAM: read raw emails from email bucket
    emailBucket.grantRead(responseGeneratorFn, 'raw-emails/*');

    // IAM: publish drafts to outbound queue
    outboundQueue.grantSendMessages(responseGeneratorFn);

    // IAM: write interaction logs to logs bucket
    logsBucket.grantWrite(responseGeneratorFn);

    // ================================================================
    // Outputs — KnowledgeBaseId + DataSourceId are exported so that
    // CrawlerStack can import them for the KB sync Lambda (uncomment
    // the KB sync block in crawler-stack.ts once this stack is live).
    // ================================================================
    new cdk.CfnOutput(this, 'KnowledgeBaseId', {
      value: kb.knowledgeBaseId,
      exportName: 'KcmoKnowledgeBaseId',
      description: 'Bedrock KB ID — import in CrawlerStack KB sync Lambda',
    });

    new cdk.CfnOutput(this, 'DataSourceId', {
      value: s3DataSource.attrDataSourceId,
      exportName: 'KcmoDataSourceId',
      description: 'Bedrock KB S3 data source ID — import in CrawlerStack KB sync Lambda',
    });

    new cdk.CfnOutput(this, 'VectorBucketName', {
      value: vectorBucket.vectorBucketName,
      description: 'Amazon S3 Vectors bucket name',
    });

    new cdk.CfnOutput(this, 'LogsBucketName', {
      value: logsBucket.bucketName,
      description: 'S3 bucket for response generator interaction logs',
    });

    new cdk.CfnOutput(this, 'ResponseGeneratorFunctionArn', {
      value: responseGeneratorFn.functionArn,
      description: 'Response Generator Lambda ARN',
    });

    // ================================================================
    // KB Sync Lambda + EventBridge rules
    // Triggers Bedrock StartIngestionJob on a schedule so the KB stays
    // fresh after each crawler run and after admin-responses/ updates.
    // ================================================================
    const lambdaArchKbSync = os.arch() === 'arm64'
      ? lambda.Architecture.ARM_64
      : lambda.Architecture.X86_64;

    const kbSyncFn = new lambda.Function(this, 'KbSyncService', {
      functionName: 'kcmo-kb-sync-service',
      runtime: lambda.Runtime.PYTHON_3_12,
      architecture: lambdaArchKbSync,
      handler: 'index.lambda_handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '..', 'lambda', 'kb-sync-service')),
      timeout: cdk.Duration.minutes(5),
      memorySize: 256,
      logGroup: new logs.LogGroup(this, 'KbSyncLogs', {
        logGroupName: '/kcmo-chatbot/kb-sync',
        retention: logs.RetentionDays.THREE_MONTHS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: {
        KNOWLEDGE_BASE_ID: kb.knowledgeBaseId,
        DATA_SOURCE_ID:    s3DataSource.attrDataSourceId,
      },
    });

    // IAM: StartIngestionJob scoped to this specific KB (least privilege)
    kbSyncFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['bedrock:StartIngestionJob'],
      resources: [kb.knowledgeBaseArn],
    }));

    // Rule 1: Weekly — sync kb-documents/ every Sunday at 05:00 UTC (~2h after crawler finishes)
    new events.Rule(this, 'KbSyncWeekly', {
      ruleName: 'kcmo-kb-sync-weekly',
      description: 'Weekly KB sync — ingests kb-documents/ into Bedrock Knowledge Base after Sunday crawler run',
      schedule: events.Schedule.expression('cron(0 5 ? * SUN *)'),
      targets: [new events_targets.LambdaFunction(kbSyncFn, {
        event: events.RuleTargetInput.fromObject({ syncPrefix: 'kb-documents/' }),
      })],
    });

    // Rule 2: Daily — sync admin-responses/ every day at 06:00 UTC
    new events.Rule(this, 'KbSyncDaily', {
      ruleName: 'kcmo-kb-sync-daily',
      description: 'Daily KB sync — ingests admin-responses/ into Bedrock Knowledge Base',
      schedule: events.Schedule.expression('cron(0 6 * * ? *)'),
      targets: [new events_targets.LambdaFunction(kbSyncFn, {
        event: events.RuleTargetInput.fromObject({ syncPrefix: 'admin-responses/' }),
      })],
    });
  }
}
