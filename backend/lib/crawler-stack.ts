import * as path from 'path';
import * as os from 'os';
import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as events from 'aws-cdk-lib/aws-events';
import * as events_targets from 'aws-cdk-lib/aws-events-targets';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { RemovalPolicy } from 'aws-cdk-lib';
import { WebCrawlerConstruct } from '../web_crawler_construct';

// ----------------------------------------------------------------
// Per-URL crawler job configuration
// ----------------------------------------------------------------
interface CrawlerJob {
  /** Human-readable job ID — becomes the S3 prefix: kb-documents/{jobId}/ */
  jobId: string;
  /** Seed URL for this crawl */
  url: string;
  /** USE_BROWSER env: "on" for JS-rendered sites (municode), "auto" for kcmo.gov */
  useBrowser: 'on' | 'auto' | 'off';
  /** SCOPE_TYPE env: per-job crawl boundary — "path" keeps crawler within seed path prefix */
  scopeType: 'path' | 'host' | 'subdomains' | 'all';
  /** MAX_PAGES env: per-job page cap — overrides the global crawlerMaxPages context value */
  maxPages: number;
}

export interface CrawlerStackProps extends cdk.StackProps {}

export class CrawlerStack extends cdk.Stack {
  /** The S3 bucket created by the WebCrawlerConstruct — shared with other stacks. */
  public readonly crawlerBucket: s3.IBucket;

  constructor(scope: Construct, id: string, props: CrawlerStackProps) {
    super(scope, id, props);

    // ---------------------------------------------------------------
    // Context — schedule and crawler tuning from cdk.json
    // Override at deploy time: cdk deploy -c crawlerSchedule="cron(...)"
    // ---------------------------------------------------------------
    const vpcId: string | undefined = this.node.tryGetContext('vpcId');
    const crawlerMaxPages: number = this.node.tryGetContext('crawlerMaxPages') ?? 5000;
    const crawlerSchedule: string = this.node.tryGetContext('crawlerSchedule') ?? 'cron(0 3 ? * SUN *)';

    // ---------------------------------------------------------------
    // 13 seed URLs — each gets its own ECS task on the weekly schedule.
    // jobId becomes the S3 prefix: kb-documents/{jobId}/
    // All municode.com URLs use USE_BROWSER=on (JS-rendered site).
    // kcmo.gov URLs use USE_BROWSER=auto (aiohttp first, browser fallback).
    // ADR: Fixed jobIds | Rationale: predictable S3 paths for KB sync,
    //      each weekly run overwrites the same prefix with fresh content.
    //      Alternative: random job IDs (rejected — accumulates stale data)
    // ADR: Per-job scopeType | Rationale: kcmo.gov jobs use "path" to stay
    //      within the specific department page; municode jobs use "host" so
    //      the crawler follows cross-chapter navigation links on the same host.
    //      Alternative: global "host" for all (rejected — kcmo.gov jobs would
    //      wander across unrelated city departments)
    // ---------------------------------------------------------------
    const crawlerJobs: CrawlerJob[] = [
      {
        jobId: 'kcmo-information-bulletins',
        url: 'https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'municode-ch88-zoning-dev-code',
        url: 'https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'municode-ch18-building-rehab',
        url: 'https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH18BURECO',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'municode-ch8-air-quality',
        url: 'https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH8AIQU',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'municode-ch26-fire-prevention',
        url: 'https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH26FIPRPR',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'municode-ch39-arterial-impact-fees',
        url: 'https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH39ARSTIMFE',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'municode-ch63-erosion-sediment',
        url: 'https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=COORKAMIVOII_CH63ERSECO',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'municode-ch64-streets-sidewalks',
        url: 'https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=COORKAMIVOII_CH64STSIPUPL',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'municode-ch74-urban-ag-zone',
        url: 'https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=COORKAMIVOII_CH74KAREOR_ARTVIURAGZO',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'municode-ch27-fences-walls',
        url: 'https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH27FEWA',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'municode-ch28-floodplain',
        url: 'https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH28FLMA',
        useBrowser: 'on',
        scopeType: 'path',
        maxPages: 500,
      },
      {
        jobId: 'kcmo-short-term-rentals',
        url: 'https://www.kcmo.gov/programs-initiatives/str',
        useBrowser: 'auto',
        scopeType: 'host',
        maxPages: 500,
      },
      {
        jobId: 'kcmo-trash-recycling',
        url: 'https://www.kcmo.gov/city-hall/departments/trash',
        useBrowser: 'auto',
        scopeType: 'host',
        maxPages: 500,
      },
    ];

    // ================================================================
    // WebCrawlerConstruct — provisions VPC, ECS cluster, Fargate task,
    // IAM roles, Docker image, CloudWatch logs, and security group.
    // One shared construct — all 13 jobs reuse the same task definition,
    // differentiated only by container env overrides at runtime.
    // ================================================================
    // ADR: Reuse existing VPC | Rationale: avoids creating a new VPC per deploy,
    //      reduces cost and complexity. vpcId set in cdk.json context.
    //      Alternative: create new VPC per stack (rejected — wasteful, hits VPC limits)
    // ADR: CrawlerStack owns its S3 bucket | Rationale: self-contained stack,
    //      no dependency on SharedResourcesStack. Bucket ARN exported as output
    //      so KB stack can import it. Alternative: shared bucket (rejected — adds
    //      cross-stack dependency, complicates independent deployment)
    const crawler = new WebCrawlerConstruct(this, 'WebCrawler', {
      vpcId,
      crawlerConfig: {
        maxPages: crawlerMaxPages,
      },
    });

    // Expose the bucket so other stacks (email, KB) can share it
    this.crawlerBucket = crawler.bucket;

    // Grant crawler task role write access to kb-documents/ prefix only.
    // ADR: Scope to kb-documents/ | Rationale: least privilege — crawler
    //      has no reason to touch any other prefix.
    crawler.bucket.grantPut(crawler.taskRole, 'kb-documents/*');

    // ================================================================
    // EventBridge — 3 rules on the same schedule (max 5 targets per rule).
    // ADR: Multiple rules | Rationale: EventBridge hard limit is 5 targets
    //      per rule. 13 jobs split across 3 rules: 5 + 5 + 3.
    //      Alternative: Step Functions to fan out (rejected — over-engineered for PoC)
    // ================================================================
    const makeRule = (id: string, ruleName: string) => new events.Rule(this, id, {
      ruleName,
      description: 'Triggers KCMO web crawler ECS Fargate tasks on weekly cadence',
      schedule: events.Schedule.expression(crawlerSchedule),
    });

    const scheduleRules = [
      makeRule('CrawlerSchedule1', 'kcmo-crawler-schedule-1'),
      makeRule('CrawlerSchedule2', 'kcmo-crawler-schedule-2'),
      makeRule('CrawlerSchedule3', 'kcmo-crawler-schedule-3'),
    ];

    // IAM role that allows EventBridge to call ecs:RunTask
    const eventBridgeRole = new iam.Role(this, 'CrawlerEventBridgeRole', {
      assumedBy: new iam.ServicePrincipal('events.amazonaws.com'),
      description: 'Allows EventBridge to run KCMO crawler ECS Fargate tasks',
    });

    eventBridgeRole.addToPolicy(new iam.PolicyStatement({
      actions: ['ecs:RunTask'],
      resources: [crawler.taskDefinition.taskDefinitionArn],
    }));

    // EventBridge must be able to pass both the task role and execution role to ECS
    eventBridgeRole.addToPolicy(new iam.PolicyStatement({
      actions: ['iam:PassRole'],
      resources: [crawler.taskRole.roleArn, crawler.executionRole.roleArn],
    }));

    // ================================================================
    // One ECS target per crawler job, distributed across 3 rules (max 5 each).
    // containerOverrides inject per-URL config at runtime — no image rebuild needed.
    // ================================================================
    const makeTarget = (job: CrawlerJob) => new events_targets.EcsTask({
      cluster: crawler.cluster,
      taskDefinition: crawler.taskDefinition,
      taskCount: 1,
      subnetSelection: { subnetType: ec2.SubnetType.PUBLIC },
      securityGroups: [crawler.securityGroup],
      assignPublicIp: true,
      // ADR: assignPublicIp=true | Rationale: public subnets without NAT need a
      //      public IP to pull ECR images and reach crawl targets.
      //      Alternative: private subnets + NAT gateway (higher cost, use in prod)
      containerOverrides: [
        {
          containerName: crawler.containerName,
          environment: [
            { name: 'SEED_URL',    value: job.url },
            { name: 'JOB_ID',      value: job.jobId },
            { name: 'USE_BROWSER', value: job.useBrowser },
            { name: 'SCOPE_TYPE',  value: job.scopeType },
            { name: 'MAX_PAGES',   value: String(job.maxPages) },
            { name: 'PDF_SCOPE',   value: 'all' },
            { name: 'DOC_SCOPE',   value: 'all' },
            { name: 'S3_PREFIX',   value: 'kb-documents' },
            { name: 'USE_S3',      value: 'true' },
          ],
        },
      ],
    });

    // Distribute jobs: rule1 → jobs 0-4, rule2 → jobs 5-9, rule3 → jobs 10-12
    const CHUNK = 5;
    for (let i = 0; i < crawlerJobs.length; i++) {
      const ruleIndex = Math.floor(i / CHUNK);
      scheduleRules[ruleIndex].addTarget(makeTarget(crawlerJobs[i]));
    }

    // KB sync Lambda is wired after KnowledgeBaseStack is instantiated.
    // Call crawlerStack.addKbSync(knowledgeBaseId, dataSourceId) in bin/backend.ts.

    // ================================================================
    // Outputs
    // ================================================================
    new cdk.CfnOutput(this, 'CrawlerClusterArn', {
      value: crawler.cluster.clusterArn,
      description: 'ECS cluster ARN — use to trigger manual crawl runs via AWS CLI',
    });

    new cdk.CfnOutput(this, 'CrawlerTaskDefinitionArn', {
      value: crawler.taskDefinition.taskDefinitionArn,
      description: 'Fargate task definition ARN',
    });

    new cdk.CfnOutput(this, 'CrawlerScheduleExpression', {
      value: crawlerSchedule,
      description: 'Active EventBridge cron expression for the crawler',
    });

    new cdk.CfnOutput(this, 'CrawlerJobCount', {
      value: String(crawlerJobs.length),
      description: 'Number of crawler jobs (ECS tasks) triggered per schedule run',
    });

    new cdk.CfnOutput(this, 'CrawlerBucketName', {
      value: crawler.bucket.bucketName,
      exportName: 'KcmoCrawlerBucketName',
      description: 'S3 bucket where crawler writes kb-documents/ — import in KB stack',
    });

    new cdk.CfnOutput(this, 'CrawlerBucketArn', {
      value: crawler.bucket.bucketArn,
      exportName: 'KcmoCrawlerBucketArn',
      description: 'S3 bucket ARN — import in KB stack via Fn.importValue',
    });

    new cdk.CfnOutput(this, 'CrawlerVpcId', {
      value: crawler.vpc.vpcId,
      description: 'VPC ID used by the crawler ECS tasks — used by test_crawler.sh for subnet/SG lookup',
    });
  }

  /**
   * Wire the KB sync Lambda and EventBridge rules into this stack.
   * Called from bin/backend.ts after KnowledgeBaseStack is instantiated,
   * breaking the circular dependency (CrawlerStack owns the bucket that
   * KnowledgeBaseStack needs, so CrawlerStack must be created first).
   *
   * ADR: Post-constructor method for KB sync wiring
   * Rationale: CrawlerStack must be instantiated before KnowledgeBaseStack
   *   (it owns the shared S3 bucket). But the KB sync Lambda needs IDs from
   *   KnowledgeBaseStack. A post-constructor method breaks the cycle cleanly
   *   without resorting to Fn.importValue.
   * Alternative: Fn.importValue (rejected — both stacks are in the same app,
   *   direct references are type-safe and validated at synth time)
   */
  public addKbSync(knowledgeBaseId: string, dataSourceId: string): void {
    const hostArch = os.arch();
    const lambdaArch = hostArch === 'arm64' ? lambda.Architecture.ARM_64 : lambda.Architecture.X86_64;

    // Single Lambda handles both sync jobs — EventBridge passes syncPrefix in the event payload
    const kbSyncFn = new lambda.Function(this, 'KbSyncService', {
      functionName: 'kcmo-kb-sync-service',
      runtime: lambda.Runtime.PYTHON_3_12,
      architecture: lambdaArch,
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
        KNOWLEDGE_BASE_ID: knowledgeBaseId,
        DATA_SOURCE_ID:    dataSourceId,
      },
    });

    // IAM: StartIngestionJob scoped to the specific KB ARN (least privilege)
    kbSyncFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ['bedrock:StartIngestionJob'],
      resources: [
        `arn:aws:bedrock:${this.region}:${this.account}:knowledge-base/${knowledgeBaseId}`,
      ],
    }));

    // Rule 1: Monthly — sync kb-documents/ on the 1st of every month at 05:00 UTC
    new events.Rule(this, 'KbSyncMonthly', {
      ruleName: 'kcmo-kb-sync-monthly',
      description: 'Monthly KB sync — ingests kb-documents/ into Bedrock Knowledge Base',
      schedule: events.Schedule.expression('cron(0 5 1 * ? *)'),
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
