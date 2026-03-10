import * as path from 'path';
import * as cdk from 'aws-cdk-lib';
import { RemovalPolicy, Duration } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as events from 'aws-cdk-lib/aws-events';
import * as events_targets from 'aws-cdk-lib/aws-events-targets';
import * as ecr_assets from 'aws-cdk-lib/aws-ecr-assets';

export interface CrawlerStackProps extends cdk.StackProps {
  // The shared KB bucket (kb-documents/ and admin-responses/ prefixes)
  kbBucket: s3.IBucket;
}

export class CrawlerStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: CrawlerStackProps) {
    super(scope, id, props);

    // ---------------------------------------------------------------
    // Context — all deployment-specific config lives in cdk.json
    // Override at deploy time: cdk deploy -c crawlerSeedUrl=...
    // ---------------------------------------------------------------
    const crawlerSeedUrl: string = this.node.tryGetContext('crawlerSeedUrl');
    const crawlerScopeType: string = this.node.tryGetContext('crawlerScopeType') ?? 'host';
    const crawlerMaxPages: number = this.node.tryGetContext('crawlerMaxPages') ?? 5000;
    const crawlerSchedule: string = this.node.tryGetContext('crawlerSchedule') ?? 'cron(0 2 ? * SUN *)';

    if (!crawlerSeedUrl) throw new Error('Missing context: crawlerSeedUrl');

    // ================================================================
    // VPC — public subnets only, no NAT gateway (cost-optimised for PoC)
    // ADR: Public subnets + no NAT | Rationale: crawler only needs outbound internet,
    //      NAT gateway adds ~$32/mo for a PoC | Alternative: private + NAT (use for prod)
    // ================================================================
    const vpc = new ec2.Vpc(this, 'CrawlerVpc', {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        {
          name: 'Public',
          subnetType: ec2.SubnetType.PUBLIC,
          cidrMask: 24,
        },
      ],
    });

    // ================================================================
    // Security Group — allow all outbound (crawler needs to reach the web)
    // ================================================================
    const crawlerSg = new ec2.SecurityGroup(this, 'CrawlerSG', {
      vpc,
      description: 'Web crawler ECS task — outbound only',
      allowAllOutbound: true,
    });

    // ================================================================
    // ECS Cluster
    // ================================================================
    const cluster = new ecs.Cluster(this, 'CrawlerCluster', {
      vpc,
      clusterName: 'kcmo-web-crawler-cluster',
      containerInsightsV2: ecs.ContainerInsights.ENHANCED,
    });

    // ================================================================
    // CloudWatch Log Group
    // ================================================================
    const logGroup = new logs.LogGroup(this, 'CrawlerLogGroup', {
      logGroupName: '/kcmo-chatbot/web-crawler',
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // ================================================================
    // IAM — Task Role (scoped to kb-documents/ write only)
    // ================================================================
    const taskRole = new iam.Role(this, 'CrawlerTaskRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      description: 'KCMO web crawler ECS task — writes crawled docs to kb-documents/',
    });

    // Scoped to kb-documents/ prefix only — crawler has no reason to touch admin-responses/
    props.kbBucket.grantPut(taskRole, 'kb-documents/*');
    props.kbBucket.grantRead(taskRole, 'kb-documents/*');

    // ================================================================
    // IAM — Execution Role (ECS pulls image + writes logs)
    // ================================================================
    const executionRole = new iam.Role(this, 'CrawlerExecutionRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSTaskExecutionRolePolicy'),
      ],
    });

    // ================================================================
    // Docker Image — built from backend/worker/ Dockerfile
    // ================================================================
    const crawlerImage = new ecr_assets.DockerImageAsset(this, 'CrawlerImage', {
      // ADR: Build from repo root so Dockerfile can reference backend/worker/
      // Rationale: worker code lives at backend/worker/, Dockerfile at repo root
      directory: path.resolve(__dirname, '..', '..'),
      file: 'Dockerfile',
      exclude: [
        'frontend',
        'docs',
        '.git',
        '__pycache__',
        '*.md',
        '.DS_Store',
        '*.pyc',
        'node_modules',
        'cdk.out',
      ],
    });

    // ================================================================
    // ECS Fargate Task Definition — 1 vCPU / 2 GB
    // ================================================================
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'CrawlerTaskDef', {
      memoryLimitMiB: 2048,
      cpu: 1024,
      taskRole,
      executionRole,
    });

    taskDefinition.addContainer('CrawlerContainer', {
      containerName: 'kcmo-crawler',
      image: ecs.ContainerImage.fromDockerImageAsset(crawlerImage),
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: 'crawler',
        logGroup,
      }),
      environment: {
        USE_S3: 'true',
        S3_BUCKET: props.kbBucket.bucketName,
        S3_PREFIX: 'kb-documents/',
        START_URL: crawlerSeedUrl,
        SCOPE_TYPE: crawlerScopeType,
        MAX_PAGES: String(crawlerMaxPages),
      },
      stopTimeout: Duration.seconds(120),
    });

    // ================================================================
    // EventBridge — weekly cron trigger for the ECS Fargate crawler
    // Default: every Sunday at 2 AM UTC
    // Override via CDK context: cdk deploy -c crawlerSchedule="cron(...)"
    // ================================================================
    const crawlerScheduleRule = new events.Rule(this, 'CrawlerSchedule', {
      ruleName: 'kcmo-crawler-schedule',
      description: 'Triggers KCMO web crawler ECS task on weekly cadence',
      schedule: events.Schedule.expression(crawlerSchedule),
    });

    // IAM role for EventBridge to run ECS tasks
    const eventBridgeRole = new iam.Role(this, 'CrawlerEventBridgeRole', {
      assumedBy: new iam.ServicePrincipal('events.amazonaws.com'),
      description: 'Allows EventBridge to run the KCMO crawler ECS task',
    });

    eventBridgeRole.addToPolicy(new iam.PolicyStatement({
      actions: ['ecs:RunTask'],
      resources: [taskDefinition.taskDefinitionArn],
    }));

    // Allow EventBridge to pass the task and execution roles to ECS
    eventBridgeRole.addToPolicy(new iam.PolicyStatement({
      actions: ['iam:PassRole'],
      resources: [taskRole.roleArn, executionRole.roleArn],
    }));

    crawlerScheduleRule.addTarget(
      new events_targets.EcsTask({
        cluster,
        taskDefinition,
        taskCount: 1,
        subnetSelection: { subnetType: ec2.SubnetType.PUBLIC },
        securityGroups: [crawlerSg],
        assignPublicIp: true,
        // ADR: assignPublicIp=true required for public subnets without NAT
        // Rationale: tasks in public subnets need a public IP to pull ECR images + reach the web
        containerOverrides: [
          {
            containerName: 'kcmo-crawler',
            environment: [
              { name: 'START_URL', value: crawlerSeedUrl },
            ],
          },
        ],
      }),
    );

    // ================================================================
    // Outputs
    // ================================================================
    new cdk.CfnOutput(this, 'CrawlerClusterArn', {
      value: cluster.clusterArn,
      description: 'ECS cluster ARN for the web crawler',
    });

    new cdk.CfnOutput(this, 'CrawlerTaskDefinitionArn', {
      value: taskDefinition.taskDefinitionArn,
      description: 'Fargate task definition ARN — use this to trigger manual crawl runs',
    });

    new cdk.CfnOutput(this, 'CrawlerScheduleExpression', {
      value: crawlerSchedule,
      description: 'Active EventBridge schedule expression for the crawler',
    });
  }
}
