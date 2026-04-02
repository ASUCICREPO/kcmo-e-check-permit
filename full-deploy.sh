#!/bin/bash
# Scottsdale Plan Review - Hybrid Deployment with Minimal VPC Support
# Uses CodeBuild for CDK, CloudShell for frontend

echo "🚀 Scottsdale Plan Review - Hybrid Deployment with VPC Support"
echo "=============================================================="

# ------------------------- VPC Configuration (MINIMAL) -------------------------

echo "🏗️ VPC Configuration:"
echo "This deployment requires an existing VPC with private subnets for Lambda functions."
echo ""

# Simple VPC ID prompt
read -p "Enter VPC ID (vpc-xxxxxxxxx): " VPC_ID

# Basic validation
if [[ ! "$VPC_ID" =~ ^vpc-[a-f0-9]{8,17}$ ]]; then
    echo "❌ Invalid VPC ID format"
    exit 1
fi

# Quick check if VPC exists
if ! aws ec2 describe-vpcs --vpc-ids "$VPC_ID" >/dev/null 2>&1; then
    echo "❌ VPC $VPC_ID not found"
    exit 1
fi

echo "✅ Using VPC: $VPC_ID"
echo ""

# ------------------------- Configuration -------------------------

# Auto-detect GitHub URL from current repo
GITHUB_URL=$(git remote get-url origin 2>/dev/null)
if [ -z "$GITHUB_URL" ]; then
    echo "❌ Could not detect GitHub URL. Make sure you're in a git repository."
    exit 1
fi
echo "📡 Detected GitHub URL: $GITHUB_URL"

if [ -z "$PROJECT_NAME" ]; then
    read -p "Enter CodeBuild project name [scottsdale-plan-review-vpc]: " PROJECT_NAME
    PROJECT_NAME=${PROJECT_NAME:-scottsdale-plan-review-vpc}
fi

AWS_ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
AWS_REGION=$(aws configure get region)
AWS_REGION=${AWS_REGION:-us-west-2}

echo "📋 Configuration:"
echo "  Project: $PROJECT_NAME"
echo "  GitHub: $GITHUB_URL"  
echo "  Account: $AWS_ACCOUNT"
echo "  Region: $AWS_REGION"
echo "  VPC: $VPC_ID"
echo ""

# ------------------------- Setup CodeBuild  -------------------------

ROLE_NAME="${PROJECT_NAME}-codebuild-service-role"

echo "🔧 Setting up CodeBuild for VPC-enabled CDK deployment..."

# Create IAM role if needed
if ! aws iam get-role --role-name "$ROLE_NAME" >/dev/null 2>&1; then
    echo "Creating IAM role..."
    
    TRUST_POLICY='{
        "Version": "2012-10-17",
        "Statement": [{
            "Effect": "Allow",
            "Principal": {"Service": "codebuild.amazonaws.com"},
            "Action": "sts:AssumeRole"
        }]
    }'

    aws iam create-role --role-name "$ROLE_NAME" --assume-role-policy-document "$TRUST_POLICY" >/dev/null
    aws iam attach-role-policy --role-name "$ROLE_NAME" --policy-arn "arn:aws:iam::aws:policy/AdministratorAccess"
    sleep 10
    echo "✅ IAM role created"
else
    echo "✅ IAM role exists"
fi

ROLE_ARN=$(aws iam get-role --role-name "$ROLE_NAME" --query 'Role.Arn' --output text)

# Create CodeBuild project 
echo "Creating CodeBuild project with VPC configuration..."

if aws codebuild create-project \
    --name "$PROJECT_NAME" \
    --source '{"type": "GITHUB", "location": "'"$GITHUB_URL"'", "buildspec": "buildspec.yml"}' \
    --artifacts '{"type": "NO_ARTIFACTS"}' \
    --environment '{
        "type": "LINUX_CONTAINER",
        "image": "aws/codebuild/amazonlinux-x86_64-standard:5.0",
        "computeType": "BUILD_GENERAL1_MEDIUM",
        "environmentVariables": [
            {"name": "AWS_ACCOUNT", "value": "'$AWS_ACCOUNT'"},
            {"name": "AWS_REGION", "value": "'$AWS_REGION'"},
            {"name": "VPC_ID", "value": "'$VPC_ID'"}
        ]
    }' \
    --service-role "$ROLE_ARN"; then
    echo "✅ CodeBuild project created with VPC support"
else
    echo "❌ Failed to create CodeBuild project"
    exit 1
fi

# ------------------------- CODE BUILD Starting CDK deployment -------------------------

echo ""
echo "🗂️ Running VPC-enabled CDK deployment via CodeBuild..."

BUILD_ID=$(aws codebuild start-build --project-name "$PROJECT_NAME" --query 'build.id' --output text)
if [ -z "$BUILD_ID" ] || [ "$BUILD_ID" = "None" ]; then
    echo "❌ Failed to start CodeBuild"
    exit 1
fi
echo "Build started: $BUILD_ID"

# Wait for build to complete
echo "⏳ Waiting for CDK deployment to complete..."

while true; do
    BUILD_STATUS=$(aws codebuild batch-get-builds --ids "$BUILD_ID" --query 'builds[0].buildStatus' --output text)
    
    case $BUILD_STATUS in
        "IN_PROGRESS")
            echo "  🔄 Still building... ($(date '+%H:%M:%S'))"
            sleep 30
            ;;
        "SUCCEEDED")
            echo "✅ CDK deployment completed successfully!"
            break
            ;;
        "FAILED")
            echo "❌ CDK deployment failed!"
            echo "Check CodeBuild logs at:"
            echo "https://$AWS_REGION.console.aws.amazon.com/codesuite/codebuild/projects/$PROJECT_NAME/history"
            exit 1
            ;;
        *)
            echo "⏳ Build status: $BUILD_STATUS"
            sleep 30
            ;;
    esac
done

# ------------------------- Get CDK Outputs from CloudFormation -------------------------

echo ""
echo "📄 Getting outputs from CloudFormation stacks..."

# Wait a moment for stacks to be available
sleep 10

# Get API URL from backend stack
echo "Getting API URL from backend stack..."
export API_URL=$(aws cloudformation describe-stacks \
    --stack-name AiScottsdalePlanReviewV1BackendStack \
    --query 'Stacks[0].Outputs[?OutputKey==`ApiUrl`].OutputValue' \
    --output text 2>/dev/null)

# Get S3 bucket name from backend stack
echo "Getting S3 bucket name from backend stack..."
export S3_BUCKET_NAME=$(aws cloudformation describe-stacks \
    --stack-name AiScottsdalePlanReviewV1BackendStack \
    --query 'Stacks[0].Outputs[?OutputKey==`S3BucketName`].OutputValue' \
    --output text 2>/dev/null)

# Get Amplify App ID from amplify stack  
echo "Getting Amplify App ID from amplify stack..."
export AMPLIFY_APP_ID=$(aws cloudformation describe-stacks \
    --stack-name AmplifyHostingStack \
    --query 'Stacks[0].Outputs[?OutputKey==`AmplifyAppId`].OutputValue' \
    --output text 2>/dev/null)

echo "🔗 API URL: $API_URL"
echo "🪣 S3 Bucket: $S3_BUCKET_NAME"
echo "📱 Amplify App ID: $AMPLIFY_APP_ID"

# Verify outputs
if [ "$API_URL" = "None" ] || [ -z "$API_URL" ]; then
    echo "❌ Could not get API URL from CloudFormation stack"
    echo "Available stacks:"
    aws cloudformation list-stacks --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE --query 'StackSummaries[].StackName'
    exit 1
fi

if [ "$S3_BUCKET_NAME" = "None" ] || [ -z "$S3_BUCKET_NAME" ]; then
    echo "❌ Could not get S3 bucket name from CloudFormation stack"
    exit 1
fi

if [ "$AMPLIFY_APP_ID" = "None" ] || [ -z "$AMPLIFY_APP_ID" ]; then
    echo "❌ Could not get Amplify App ID from CloudFormation stack"
    exit 1
fi

# ------------------------- Setup S3 Reference Files -------------------------

echo ""
echo "📄 Setting up S3 reference files..."

# Create resources folder and upload reference template
echo "Creating resources folder in S3..."
aws s3api put-object --bucket "$S3_BUCKET_NAME" --key "resources/"

echo "Uploading reference template PDF..."
if [ -f "Backend/AI-Scottsdale-plan-review-v1-backend/s3-file-add-reference/reference_base_pool_template.pdf" ]; then
    aws s3 cp Backend/AI-Scottsdale-plan-review-v1-backend/s3-file-add-reference/reference_base_pool_template.pdf "s3://$S3_BUCKET_NAME/resources/reference_base_pool_template.pdf"
    if [ $? -eq 0 ]; then
        echo "✅ Reference template uploaded successfully"
    else
        echo "⚠️ Failed to upload reference template (non-critical)"
    fi
else
    echo "⚠️ Reference template not found (skipping)"
fi

# ------------------------- Build Frontend -------------------------

echo ""
echo "🗂️ Building frontend..."

# Check prerequisites
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not available"
    exit 1
fi

if ! command -v jq &> /dev/null; then
    sudo yum install -y jq
fi

# Navigate to frontend
if [ -d "frontend" ]; then
    cd frontend
else
    echo "❌ Frontend directory not found"
    exit 1
fi

# Install and build
echo "Installing frontend dependencies..."
npm install

echo "Building React app with API URL..."
export REACT_APP_API_URL=$API_URL
npm run build

if [ ! -f "build/index.html" ]; then
    echo "❌ Frontend build failed"
    exit 1
fi

# Create deployment package
echo "📦 Creating deployment package..."
cd build
zip -r ../frontend-build.zip .
cd ..

echo "✅ Frontend built and packaged"
cd .. # Back to project root

# ------------------------- Deploy to Amplify -------------------------

echo ""
echo "🚀 Deploying to Amplify..."

# Your tested deployment method
DEPLOYMENT_RESULT=$(aws amplify create-deployment \
    --app-id "$AMPLIFY_APP_ID" \
    --branch-name main \
    --output json)

ZIP_UPLOAD_URL=$(echo "$DEPLOYMENT_RESULT" | jq -r '.zipUploadUrl')
JOB_ID=$(echo "$DEPLOYMENT_RESULT" | jq -r '.jobId')

echo "🎯 Job ID: $JOB_ID"

# Upload
echo "📤 Uploading frontend..."
curl -T frontend/frontend-build.zip "$ZIP_UPLOAD_URL"

# Start deployment
echo "🚀 Starting Amplify deployment..."
aws amplify start-deployment \
    --app-id "$AMPLIFY_APP_ID" \
    --branch-name main \
    --job-id "$JOB_ID"

# Monitor deployment
echo "⏳ Monitoring deployment..."
for i in {1..15}; do
    STATUS=$(aws amplify get-job --app-id $AMPLIFY_APP_ID --branch-name main --job-id $JOB_ID --query 'job.summary.status' --output text)
    
    if [ "$STATUS" = "SUCCEED" ]; then
        echo "✅ Frontend deployment completed!"
        break
    elif [ "$STATUS" = "FAILED" ]; then
        echo "❌ Frontend deployment failed!"
        exit 1
    else
        echo "  Status: $STATUS"
        sleep 30
    fi
done

# ------------------------- Success -------------------------

echo ""
echo "🎉 VPC-ENABLED DEPLOYMENT COMPLETE!"
echo "=================================="
echo ""
echo "📊 Your secure application:"
echo "  🔧 Backend API: $API_URL"
echo "  🌐 Frontend: https://main.$AMPLIFY_APP_ID.amplifyapp.com"
echo "  🏗️ VPC: $VPC_ID (Lambda functions in private subnets)"
echo ""
echo "✅ All done!"