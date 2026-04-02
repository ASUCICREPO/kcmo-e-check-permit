#!/bin/bash
# ============================================================
# KCMO Chatbot — Full Deployment Script
# Uses CodeBuild to deploy 3 CDK stacks:
#   1. KcmoChatbotCrawlerStack  (ECS crawler, S3, purge Lambda)
#   2. EmailIngestionStack       (SES, SQS, email Lambdas)
#   3. KcmoChatbotKBStack        (Bedrock KB, response generator)
#
# Prerequisites:
#   - AWS CLI configured with sufficient permissions
#   - Git repo with remote origin set
#   - backend/.env populated (copy from backend/.env.example)
# ============================================================

set -euo pipefail

echo "========================================================"
echo "  KCMO Chatbot — Deployment"
echo "========================================================"
echo ""

# -------------------------------------------------------------------------
# 1. Pre-flight checks
# -------------------------------------------------------------------------

# AWS CLI
if ! command -v aws &> /dev/null; then
    echo "ERROR: AWS CLI not found. Install it first."
    exit 1
fi

# Git repo
GITHUB_URL=$(git remote get-url origin 2>/dev/null || true)
if [ -z "$GITHUB_URL" ]; then
    echo "ERROR: Not a git repository or no remote origin set."
    exit 1
fi
echo "Repo: $GITHUB_URL"

# backend/.env
if [ ! -f "backend/.env" ]; then
    echo "ERROR: backend/.env not found."
    echo "Copy backend/.env.example to backend/.env and fill in the values."
    exit 1
fi
echo ".env: found"

# AWS identity
AWS_ACCOUNT=$(aws sts get-caller-identity --query Account --output text 2>/dev/null || true)
if [ -z "$AWS_ACCOUNT" ]; then
    echo "ERROR: Could not determine AWS account. Check your credentials."
    exit 1
fi

AWS_REGION=$(aws configure get region 2>/dev/null || true)
AWS_REGION=${AWS_REGION:-us-east-1}

echo "Account: $AWS_ACCOUNT"
echo "Region:  $AWS_REGION"
echo ""

# -------------------------------------------------------------------------
# 2. VPC configuration
# -------------------------------------------------------------------------

echo "The crawler ECS tasks require a VPC with public subnets."
echo ""

if [ -n "${VPC_ID:-}" ]; then
    echo "Using VPC_ID from environment: $VPC_ID"
else
    read -p "Enter VPC ID (vpc-xxxxxxxxx): " VPC_ID
fi

# Validate format
if [[ ! "$VPC_ID" =~ ^vpc-[a-f0-9]{8,17}$ ]]; then
    echo "ERROR: Invalid VPC ID format."
    exit 1
fi

# Validate existence
if ! aws ec2 describe-vpcs --vpc-ids "$VPC_ID" --region "$AWS_REGION" > /dev/null 2>&1; then
    echo "ERROR: VPC $VPC_ID not found in $AWS_REGION."
    exit 1
fi

echo "VPC $VPC_ID validated"
echo ""

# -------------------------------------------------------------------------
# 3. Project name
# -------------------------------------------------------------------------

if [ -z "${PROJECT_NAME:-}" ]; then
    read -p "CodeBuild project name [kcmo-chatbot-deploy]: " PROJECT_NAME
    PROJECT_NAME=${PROJECT_NAME:-kcmo-chatbot-deploy}
fi

echo ""
echo "Configuration:"
echo "  Project:  $PROJECT_NAME"
echo "  Repo:     $GITHUB_URL"
echo "  Account:  $AWS_ACCOUNT"
echo "  Region:   $AWS_REGION"
echo "  VPC:      $VPC_ID"
echo ""
read -p "Proceed? (y/N) " CONFIRM
if [[ ! "$CONFIRM" =~ ^[Yy]$ ]]; then
    echo "Aborted."
    exit 0
fi
echo ""

# -------------------------------------------------------------------------
# 4. IAM role for CodeBuild
# -------------------------------------------------------------------------

ROLE_NAME="${PROJECT_NAME}-codebuild-role"

if ! aws iam get-role --role-name "$ROLE_NAME" > /dev/null 2>&1; then
    echo "Creating IAM role: $ROLE_NAME"

    TRUST_POLICY='{
        "Version": "2012-10-17",
        "Statement": [{
            "Effect": "Allow",
            "Principal": {"Service": "codebuild.amazonaws.com"},
            "Action": "sts:AssumeRole"
        }]
    }'

    aws iam create-role \
        --role-name "$ROLE_NAME" \
        --assume-role-policy-document "$TRUST_POLICY" > /dev/null

    # CDK deploy needs broad permissions (creates IAM roles, ECS, S3, Lambda, etc.)
    aws iam attach-role-policy \
        --role-name "$ROLE_NAME" \
        --policy-arn "arn:aws:iam::aws:policy/AdministratorAccess"

    echo "Waiting for IAM role propagation..."
    sleep 10
    echo "IAM role created"
else
    echo "IAM role exists: $ROLE_NAME"
fi

ROLE_ARN=$(aws iam get-role --role-name "$ROLE_NAME" --query 'Role.Arn' --output text)

# -------------------------------------------------------------------------
# 5. Create or update CodeBuild project
# -------------------------------------------------------------------------

echo "Setting up CodeBuild project..."

ENV_VARS='[
    {"name": "AWS_ACCOUNT", "value": "'"$AWS_ACCOUNT"'"},
    {"name": "AWS_REGION",  "value": "'"$AWS_REGION"'"},
    {"name": "VPC_ID",      "value": "'"$VPC_ID"'"}
]'

BUILD_ENV='{
    "type": "LINUX_CONTAINER",
    "image": "aws/codebuild/amazonlinux-x86_64-standard:5.0",
    "computeType": "BUILD_GENERAL1_MEDIUM",
    "environmentVariables": '"$ENV_VARS"'
}'

SOURCE='{
    "type": "GITHUB",
    "location": "'"$GITHUB_URL"'",
    "buildspec": "buildspec.yml"
}'

if aws codebuild batch-get-projects --names "$PROJECT_NAME" --query 'projects[0].name' --output text 2>/dev/null | grep -q "$PROJECT_NAME"; then
    echo "Updating existing CodeBuild project..."
    aws codebuild update-project \
        --name "$PROJECT_NAME" \
        --source "$SOURCE" \
        --artifacts '{"type": "NO_ARTIFACTS"}' \
        --environment "$BUILD_ENV" \
        --service-role "$ROLE_ARN" > /dev/null
    echo "CodeBuild project updated"
else
    echo "Creating CodeBuild project..."
    aws codebuild create-project \
        --name "$PROJECT_NAME" \
        --source "$SOURCE" \
        --artifacts '{"type": "NO_ARTIFACTS"}' \
        --environment "$BUILD_ENV" \
        --service-role "$ROLE_ARN" > /dev/null
    echo "CodeBuild project created"
fi

# -------------------------------------------------------------------------
# 6. Start CodeBuild
# -------------------------------------------------------------------------

echo ""
echo "Starting CDK deployment via CodeBuild..."

BUILD_ID=$(aws codebuild start-build \
    --project-name "$PROJECT_NAME" \
    --query 'build.id' \
    --output text)

if [ -z "$BUILD_ID" ] || [ "$BUILD_ID" = "None" ]; then
    echo "ERROR: Failed to start CodeBuild."
    exit 1
fi

echo "Build ID: $BUILD_ID"
echo ""

# -------------------------------------------------------------------------
# 7. Poll build status
# -------------------------------------------------------------------------

echo "Waiting for deployment to complete..."
echo "(View logs: https://$AWS_REGION.console.aws.amazon.com/codesuite/codebuild/projects/$PROJECT_NAME/history)"
echo ""

while true; do
    BUILD_STATUS=$(aws codebuild batch-get-builds \
        --ids "$BUILD_ID" \
        --query 'builds[0].buildStatus' \
        --output text)

    PHASE=$(aws codebuild batch-get-builds \
        --ids "$BUILD_ID" \
        --query 'builds[0].currentPhase' \
        --output text 2>/dev/null || echo "UNKNOWN")

    case $BUILD_STATUS in
        "IN_PROGRESS")
            echo "  [$PHASE] in progress... ($(date '+%H:%M:%S'))"
            sleep 30
            ;;
        "SUCCEEDED")
            echo ""
            echo "CDK deployment succeeded"
            break
            ;;
        "FAILED"|"FAULT"|"TIMED_OUT"|"STOPPED")
            echo ""
            echo "ERROR: Build $BUILD_STATUS"
            echo "Check logs: https://$AWS_REGION.console.aws.amazon.com/codesuite/codebuild/projects/$PROJECT_NAME/history"
            exit 1
            ;;
        *)
            echo "  Status: $BUILD_STATUS"
            sleep 30
            ;;
    esac
done

# -------------------------------------------------------------------------
# 8. Print stack outputs
# -------------------------------------------------------------------------

echo ""
echo "========================================================"
echo "  Stack Outputs"
echo "========================================================"
echo ""

# Crawler stack
CRAWLER_BUCKET=$(aws cloudformation describe-stacks \
    --stack-name KcmoChatbotCrawlerStack \
    --query 'Stacks[0].Outputs[?ExportName==`KcmoCrawlerBucketName`].OutputValue' \
    --output text 2>/dev/null || echo "N/A")

CRAWLER_CLUSTER=$(aws cloudformation describe-stacks \
    --stack-name KcmoChatbotCrawlerStack \
    --query 'Stacks[0].Outputs[?OutputKey==`CrawlerClusterArn`].OutputValue' \
    --output text 2>/dev/null || echo "N/A")

# KB stack
KB_ID=$(aws cloudformation describe-stacks \
    --stack-name KcmoChatbotKBStack \
    --query 'Stacks[0].Outputs[?ExportName==`KcmoKnowledgeBaseId`].OutputValue' \
    --output text 2>/dev/null || echo "N/A")

DATA_SOURCE_ID=$(aws cloudformation describe-stacks \
    --stack-name KcmoChatbotKBStack \
    --query 'Stacks[0].Outputs[?ExportName==`KcmoDataSourceId`].OutputValue' \
    --output text 2>/dev/null || echo "N/A")

echo "  Crawler Bucket:    $CRAWLER_BUCKET"
echo "  ECS Cluster:       $CRAWLER_CLUSTER"
echo "  Knowledge Base ID: $KB_ID"
echo "  Data Source ID:    $DATA_SOURCE_ID"
echo "  VPC:               $VPC_ID"
echo ""
echo "========================================================"
echo "  Deployment complete"
echo "========================================================"
echo ""
echo "Weekly schedule (UTC):"
echo "  Sun 02:45  KB purge Lambda (clears kb-documents/)"
echo "  Sun 03:00  Web crawler (13 ECS tasks)"
echo "  Sun 05:00  KB sync — kb-documents/"
echo "  Daily 06:00  KB sync — admin-responses/"
echo ""
echo "To trigger a manual crawl, use test_crawler.sh or run:"
echo "  aws ecs run-task --cluster <cluster-arn> --task-definition <task-def-arn> ..."
echo ""
