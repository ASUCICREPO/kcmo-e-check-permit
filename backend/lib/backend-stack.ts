import * as path from 'path';
import * as os from 'os';
import * as cdk from 'aws-cdk-lib';
import { RemovalPolicy, Duration } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as events from 'aws-cdk-lib/aws-events';
import * as events_targets from 'aws-cdk-lib/aws-events-targets';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambda_event_sources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as bedrock from 'aws-cdk-lib/aws-bedrock';
import { EmailIngestionOutboundStack } from './email-ingestion-outbound-stack';
import { CrawlerStack } from './crawler-stack';

export class BackendStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ---------------------------------------------------------------
    // Context — all deployment-specific config lives in cdk.json
    // Override at deploy time: cdk deploy -c inboundEmailAddress=...
    // ---------------------------------------------------------------
    const kbSyncSchedule: string = this.node.tryGetContext('kbSyncSchedule') ?? 'cron(0 2 * * ? *)';
    const bedrockModelId: string = this.node.tryGetContext('bedrockModelId') ?? 'anthropic.claude-3-sonnet-20240229-v1:0';
    const bedrockEmbeddingModelArn: string = this.node.tryGetContext('bedrockEmbeddingModelArn')
      ?? `arn:aws:bedrock:${this.region}::foundation-model/amazon.titan-embed-text-v2:0`;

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
        `${chatbotBucket.bucketArn}/admin-responses/*`,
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

    // Data source 2: admin-responses/
    const adminResponsesDataSource = new bedrock.CfnDataSource(this, 'AdminResponsesDataSource', {
      knowledgeBaseId: knowledgeBase.attrKnowledgeBaseId,
      name: 'admin-responses',
      dataSourceConfiguration: {
        type: 'S3',
        s3Configuration: {
          bucketArn: chatbotBucket.bucketArn,
          inclusionPrefixes: ['admin-responses/'],
        },
      },
    });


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
        ADMIN_RESPONSES_DATA_SOURCE_ID: adminResponsesDataSource.attrDataSourceId,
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
    // Email Ingestion & Outbound Stack
    // ================================================================
    const emailStack = new EmailIngestionOutboundStack(this, 'EmailIngestionOutbound', {
      chatbotBucket: chatbotBucket,
    });

    // ================================================================
    // Crawler Stack — ECS Fargate web crawler + EventBridge weekly trigger
    // Writes crawled docs to chatbotBucket/kb-documents/
    // ================================================================
    new CrawlerStack(this, 'Crawler', {
      kbBucket: chatbotBucket,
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
        OUTBOUND_QUEUE_URL: emailStack.outboundQueue.queueUrl,
        KNOWLEDGE_BASE_ID: knowledgeBase.attrKnowledgeBaseId,
        BEDROCK_MODEL_ID: bedrockModelId,
        BEDROCK_MODEL_ARN: `arn:aws:bedrock:${this.region}::foundation-model/${bedrockModelId}`,
      },
    });

    // Trigger: poll InboundQueue from email stack
    responseGeneratorFn.addEventSource(new lambda_event_sources.SqsEventSource(emailStack.inboundQueue, {
      batchSize: 1,
    }));

    // IAM: read raw-emails/ only
    responseGeneratorFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['s3:GetObject'],
      resources: [`${chatbotBucket.bucketArn}/raw-emails/*`],
    }));

    // IAM: Bedrock KB retrieve + Bedrock model invoke (scoped to specific model)
    responseGeneratorFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['bedrock:Retrieve'],
      resources: [knowledgeBase.attrKnowledgeBaseArn],
    }));
    responseGeneratorFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['bedrock:InvokeModel'],
      resources: [`arn:aws:bedrock:${this.region}::foundation-model/${bedrockModelId}`],
    }));
    
    // IAM: publish to outbound queue
    emailStack.outboundQueue.grantSendMessages(responseGeneratorFn);

  }
}
