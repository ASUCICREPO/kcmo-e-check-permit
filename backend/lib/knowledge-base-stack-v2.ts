// SPDX-License-Identifier: MIT
import * as cdk from 'aws-cdk-lib';
import { RemovalPolicy } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { bedrock, s3vectors } from '@cdklabs/generative-ai-cdk-constructs';


export interface KbConfigV2 {
  knowledgeBaseName: string;
  allowedSenders?: string;
}

export interface KnowledgeBaseStackV2Props extends cdk.StackProps {
  kbConfig: KbConfigV2;
  crawlerBucketName: string;
}

export class KnowledgeBaseStackV2 extends cdk.Stack {
  public readonly knowledgeBaseId: string;
  public readonly dataSourceId: string;

  constructor(scope: Construct, id: string, props: KnowledgeBaseStackV2Props) {
    super(scope, id, props);

    const cfg = props.kbConfig;
    const crawlerBucket = s3.Bucket.fromBucketName(this, 'ImportedCrawlerBucket', props.crawlerBucketName);

    // ================================================================
    // Embeddings model — single source of truth for model + dimension.
    // Used by both VectorIndex (dimension) and VectorKnowledgeBase.
    // ================================================================
    const embeddingsModel = bedrock.BedrockFoundationModel.TITAN_EMBED_TEXT_V2_1024;

    // ================================================================
    // S3 Vector Store — the vector store backend for the Bedrock KB.
    // VectorBucket  = Amazon S3 Vectors bucket  (NOT a regular S3 bucket)
    // VectorIndex   = index inside that bucket, referenced by the KB
    // ================================================================
    const vectorBucket = new s3vectors.VectorBucket(this, 'KcmoVectorBucket', {
      vectorBucketName: `kcmo-vector-store-v2-2-${this.account}`,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const vectorIndex = new s3vectors.VectorIndex(this, 'KcmoVectorIndex', {
      vectorBucket,
      vectorIndexName: 'kcmo-kb-index-v4',
      dimension: embeddingsModel.vectorDimensions!,
      nonFilterableMetadataKeys: ['AMAZON_BEDROCK_TEXT', 'AMAZON_BEDROCK_METADATA'],
    });

    // ================================================================
    // Supplemental Data Storage — used by Bedrock Data Automation
    // to store extracted multimodal artifacts (images, tables, charts).
    // Must be a different bucket than the data source.
    // ================================================================
    const supplementalBucket = new s3.Bucket(this, 'SupplementalDataBucket', {
      bucketName: `kcmo-kb-supplemental-v2-2-${this.account}`,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const supplementalStorage = bedrock.SupplementalDataStorageLocation.s3({
      uri: `s3://${supplementalBucket.bucketName}/`,
    });

    // ================================================================
    // Bedrock Knowledge Base
    // vectorStore: vectorIndex  →  selects S3 Vectors as the backend
    // ================================================================
    const kb = new bedrock.VectorKnowledgeBase(this, 'KnowledgeBase', {
      name: cfg.knowledgeBaseName,
      description: 'KCMO e-check permit KB — sources: ECS web crawler, municipal codes',
      embeddingsModel,
      vectorStore: vectorIndex,
      instruction: 'Use this knowledge base to answer questions about KCMO e-check permits, municipal codes, and building regulations.',
      supplementalDataStorageLocations: [supplementalStorage],
    });

    supplementalBucket.grantReadWrite(kb.role);

    this.knowledgeBaseId = kb.knowledgeBaseId;

    // ================================================================
    // S3 Data Source (L2 construct) — ingests kb-documents/ and
    // admin-responses/ from the crawler bucket.
    //
    // The L2 bedrock.S3DataSource automatically:
    //  - grants the KB role read access to the source bucket
    //  - manages the dependency graph with the KB
    //  - exposes a typed dataSourceId property
    // ================================================================
    const s3DataSource = new bedrock.S3DataSource(this, 'S3DataSource', {
      bucket: crawlerBucket,
      knowledgeBase: kb,
      dataSourceName: 'kcmo-kb-s3-source-v2-2',
      inclusionPrefixes: ['test-kb-docs/kb-data-source/'],
      chunkingStrategy: bedrock.ChunkingStrategy.DEFAULT,
      parsingStrategy: bedrock.ParsingStrategy.bedrockDataAutomation(),
    });

    this.dataSourceId = s3DataSource.dataSourceId;

    // ================================================================
    // S3 Logs Bucket — THIS BUSKET DOES NOT NEED TO SAVE EACH RESPOSNE thew ides is to have a bucket created and then link it in aws 
    // console bedrock automatically save to logs their of each model invocation not the AI lambda function invocation 
    // Response Generator Lambda (email input + KB response + citations).
    // Used for auditing, debugging, and future KB retraining.
    // ================================================================

    // ================================================================
    // Outputs
    // ================================================================
    new cdk.CfnOutput(this, 'KnowledgeBaseId', {
      value: kb.knowledgeBaseId,
      exportName: 'KcmoKnowledgeBaseIdV2',
      description: 'Bedrock KB ID — import in CrawlerStack KB sync Lambda',
    });

    new cdk.CfnOutput(this, 'DataSourceId', {
      value: s3DataSource.dataSourceId,
      exportName: 'KcmoDataSourceIdV2',
      description: 'Bedrock KB S3 data source ID — import in CrawlerStack KB sync Lambda',
    });

    new cdk.CfnOutput(this, 'VectorBucketName', {
      value: vectorBucket.vectorBucketName,
      description: 'Amazon S3 Vectors bucket name',
    });

    /* ================================================================
     * COMMENTED OUT — Response Generator Lambda
     * Uncomment when ready to wire the full email → KB → response flow.
     * Requires adding these imports:
     *   import * as path from 'path';
     *   import * as lambda from 'aws-cdk-lib/aws-lambda';
     *   import * as lambda_event_sources from 'aws-cdk-lib/aws-lambda-event-sources';
     *   import * as iam from 'aws-cdk-lib/aws-iam';
     *   import * as logs from 'aws-cdk-lib/aws-logs';
     *   import * as sqs from 'aws-cdk-lib/aws-sqs';
     * And adding to KnowledgeBaseStackV2Props:
     *   emailBucket: s3.IBucket;
     *   inboundQueue: sqs.IQueue;
     *   outboundQueue: sqs.IQueue;
     * ================================================================
     *
     * const responseGeneratorFn = new lambda.Function(this, 'ResponseGenerator', {
     *   functionName: 'kcmo-response-generator-v2',
     *   runtime: lambda.Runtime.PYTHON_3_12,
     *   architecture: lambda.Architecture.ARM_64,
     *   handler: 'index.lambda_handler',
     *   code: lambda.Code.fromAsset(
     *     path.join(__dirname, '..', 'lambda', 'response-generator'),
     *   ),
     *   timeout: cdk.Duration.seconds(300),
     *   memorySize: 512,
     *   logGroup: new logs.LogGroup(this, 'ResponseGeneratorLogs', {
     *     logGroupName: '/kcmo-chatbot/response-generator-v2',
     *     retention: logs.RetentionDays.THREE_MONTHS,
     *     removalPolicy: RemovalPolicy.DESTROY,
     *   }),
     *   environment: {
     *     KNOWLEDGE_BASE_ID:    kb.knowledgeBaseId,
     *     BEDROCK_MODEL_ARN:    process.env.BEDROCK_MODEL_ARN ?? '',
     *     OUTBOUND_QUEUE_URL:   outboundQueue.queueUrl,
     *     EMAIL_BUCKET_NAME:    emailBucket.bucketName,
     *     LOGS_BUCKET_NAME:     logsBucket.bucketName,
     *     ALLOWED_SENDERS:      cfg.allowedSenders ?? '',
     *   },
     * });
     *
     * responseGeneratorFn.addEventSource(
     *   new lambda_event_sources.SqsEventSource(inboundQueue, {
     *     batchSize: 1,
     *   }),
     * );
     *
     * responseGeneratorFn.addToRolePolicy(new iam.PolicyStatement({
     *   actions: [
     *     'bedrock:RetrieveAndGenerate',
     *     'bedrock:Retrieve',
     *     'bedrock:InvokeModel',
     *     'bedrock:GetInferenceProfile',
     *   ],
     *   resources: [
     *     kb.knowledgeBaseArn,
     *     process.env.BEDROCK_MODEL_ARN ?? '',
     *   ],
     * }));
     *
     * emailBucket.grantRead(responseGeneratorFn, 'raw-emails/*');
     * outboundQueue.grantSendMessages(responseGeneratorFn);
     * logsBucket.grantWrite(responseGeneratorFn);
     *
     * new cdk.CfnOutput(this, 'LogsBucketName', {
     *   value: logsBucket.bucketName,
     *   description: 'S3 bucket for response generator interaction logs',
     * });
     *
     * new cdk.CfnOutput(this, 'ResponseGeneratorFunctionArn', {
     *   value: responseGeneratorFn.functionArn,
     *   description: 'Response Generator Lambda ARN',
     * });
     *
     * ================================================================ */

    /* ================================================================
     * COMMENTED OUT — KB Sync Lambda + EventBridge rules
     * Uncomment when ready to schedule automatic KB ingestion.
     * Requires adding these imports:
     *   import * as path from 'path';
     *   import * as lambda from 'aws-cdk-lib/aws-lambda';
     *   import * as iam from 'aws-cdk-lib/aws-iam';
     *   import * as logs from 'aws-cdk-lib/aws-logs';
     *   import * as events from 'aws-cdk-lib/aws-events';
     *   import * as events_targets from 'aws-cdk-lib/aws-events-targets';
     * ================================================================
     *
     * const kbSyncFn = new lambda.Function(this, 'KbSyncService', {
     *   functionName: 'kcmo-kb-sync-service-v2',
     *   runtime: lambda.Runtime.PYTHON_3_12,
     *   architecture: lambda.Architecture.ARM_64,
     *   handler: 'index.lambda_handler',
     *   code: lambda.Code.fromAsset(path.join(__dirname, '..', 'lambda', 'kb-sync-service')),
     *   timeout: cdk.Duration.minutes(5),
     *   memorySize: 256,
     *   logGroup: new logs.LogGroup(this, 'KbSyncLogs', {
     *     logGroupName: '/kcmo-chatbot/kb-sync-v2',
     *     retention: logs.RetentionDays.THREE_MONTHS,
     *     removalPolicy: RemovalPolicy.DESTROY,
     *   }),
     *   environment: {
     *     KNOWLEDGE_BASE_ID: kb.knowledgeBaseId,
     *     DATA_SOURCE_ID:    s3DataSource.dataSourceId,
     *   },
     * });
     *
     * kbSyncFn.addToRolePolicy(new iam.PolicyStatement({
     *   actions: ['bedrock:StartIngestionJob'],
     *   resources: [kb.knowledgeBaseArn],
     * }));
     *
     * // Monthly — sync kb-documents/ on the 1st of each month at 05:00 UTC
     * new events.Rule(this, 'KbSyncMonthlyV2', {
     *   ruleName: 'kcmo-kb-sync-monthly-v2',
     *   description: 'Monthly KB sync — ingests kb-documents/ into Bedrock Knowledge Base on the 1st of each month',
     *   schedule: events.Schedule.expression('cron(0 5 1 * ? *)'),
     *   targets: [new events_targets.LambdaFunction(kbSyncFn, {
     *     event: events.RuleTargetInput.fromObject({ syncPrefix: 'kb-documents/' }),
     *   })],
     * });
     *
     * // Daily — sync admin-responses/ every day at 06:00 UTC
     * new events.Rule(this, 'KbSyncDailyV2', {
     *   ruleName: 'kcmo-kb-sync-daily-v2',
     *   description: 'Daily KB sync — ingests admin-responses/ into Bedrock Knowledge Base',
     *   schedule: events.Schedule.expression('cron(0 6 * * ? *)'),
     *   targets: [new events_targets.LambdaFunction(kbSyncFn, {
     *     event: events.RuleTargetInput.fromObject({ syncPrefix: 'admin-responses/' }),
     *   })],
     * });
     *
     * ================================================================ */
  }
}
