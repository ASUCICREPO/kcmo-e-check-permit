// SPDX-License-Identifier: MIT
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

export interface CrawlerConfig {
  seedUrl: string;
  scopeType: string;
  maxPages: number;
  schedule: string;

  clusterName: string;
  taskCpu: number;
  taskMemoryMb: number;

  vpcMaxAzs: number;
  vpcCidrMask: number;

  logGroup: string;
  logRetentionDays: string;

  s3Prefix: string;
}

export interface CrawlerStackProps extends cdk.StackProps {
  kbBucket: s3.IBucket;
  crawlerConfig: CrawlerConfig;
}

/**
 * Map a numeric day count to the closest `logs.RetentionDays` enum value.
 * Falls back to ONE_MONTH (30 days) if no match is found.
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
  return map[days] ?? logs.RetentionDays.ONE_MONTH;
}

export class CrawlerStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: CrawlerStackProps) {
    super(scope, id, props);

    const cfg = props.crawlerConfig;

    // ================================================================
    // VPC — public subnets only, no NAT gateway (cost-optimised for PoC)
    // ADR: Public subnets + no NAT | Rationale: crawler only needs outbound internet,
    //      NAT gateway adds ~$32/mo for a PoC | Alternative: private + NAT (use for prod)
    // ================================================================
    const vpc = new ec2.Vpc(this, 'CrawlerVpc', {
      maxAzs: cfg.vpcMaxAzs,
      natGateways: 0,
      subnetConfiguration: [
        {
          name: 'Public',
          subnetType: ec2.SubnetType.PUBLIC,
          cidrMask: cfg.vpcCidrMask,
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
      clusterName: cfg.clusterName,
      containerInsightsV2: ecs.ContainerInsights.ENHANCED,
    });

    // ================================================================
    // CloudWatch Log Group
    // ================================================================
    const logGroup = new logs.LogGroup(this, 'CrawlerLogGroup', {
      logGroupName: cfg.logGroup,
      retention: toLogRetention(cfg.logRetentionDays),
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // ================================================================
    // IAM — Task Role (scoped to kb-documents/ write only)
    // ================================================================
    const taskRole = new iam.Role(this, 'CrawlerTaskRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      description: 'KCMO web crawler ECS task — writes crawled docs to S3',
    });

    // Scoped to configured prefix only
    props.kbBucket.grantPut(taskRole, `${cfg.s3Prefix}*`);
    props.kbBucket.grantRead(taskRole, `${cfg.s3Prefix}*`);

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
    // ECS Fargate Task Definition
    // ================================================================
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'CrawlerTaskDef', {
      memoryLimitMiB: cfg.taskMemoryMb,
      cpu: cfg.taskCpu,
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
        S3_PREFIX: cfg.s3Prefix,
        START_URL: cfg.seedUrl,
        SCOPE_TYPE: cfg.scopeType,
        MAX_PAGES: String(cfg.maxPages),
      },
      stopTimeout: Duration.seconds(120),
    });

    // ================================================================
    // EventBridge — scheduled trigger for the ECS Fargate crawler
    // ================================================================
    const crawlerScheduleRule = new events.Rule(this, 'CrawlerSchedule', {
      ruleName: 'kcmo-crawler-schedule',
      description: 'Triggers KCMO web crawler ECS task on configured cadence',
      schedule: events.Schedule.expression(cfg.schedule),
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
              { name: 'START_URL', value: cfg.seedUrl },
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
      value: cfg.schedule,
      description: 'Active EventBridge schedule expression for the crawler',
    });
  }
}
