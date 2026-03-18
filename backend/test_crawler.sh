#!/bin/bash
# ============================================================
# KCMO Crawler Test Script
#
# Modes:
#   local  — run crawler locally using Python venv (fast iteration)
#   ecs    — trigger a real ECS Fargate task using CDK stack outputs
#
# Usage:
#   ./test_crawler.sh local  [job-id]
#   ./test_crawler.sh ecs    [job-id]
#   ./test_crawler.sh ecs    all        ← triggers all 13 jobs
#
# Examples:
#   ./test_crawler.sh local kcmo-information-bulletins
#   ./test_crawler.sh ecs   municode-ch88-zoning-dev-code
#   ./test_crawler.sh ecs   all
#
# If job-id is omitted, defaults to: kcmo-information-bulletins
# ============================================================

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

ALL_JOBS="kcmo-information-bulletins municode-ch88-zoning-dev-code municode-ch18-building-rehab municode-ch8-air-quality municode-ch26-fire-prevention municode-ch39-arterial-impact-fees municode-ch63-erosion-sediment municode-ch64-streets-sidewalks municode-ch74-urban-ag-zone municode-ch27-fences-walls municode-ch28-floodplain kcmo-short-term-rentals kcmo-trash-recycling"

# ============================================================
# Job lookup — returns url, browser, scope for a given job-id
# ============================================================
get_job_url() {
  case "$1" in
    kcmo-information-bulletins)     echo "https://www.kcmo.gov/city-hall/departments/city-planning-development/information-bulletin-ib-index" ;;
    municode-ch88-zoning-dev-code)  echo "https://library.municode.com/mo/kansas_city/codes/zoning_and_development_code" ;;
    municode-ch18-building-rehab)   echo "https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH18BURECO" ;;
    municode-ch8-air-quality)       echo "https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH8AIQU" ;;
    municode-ch26-fire-prevention)  echo "https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH26FIPRPR" ;;
    municode-ch39-arterial-impact-fees) echo "https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH39ARSTIMFE" ;;
    municode-ch63-erosion-sediment) echo "https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=COORKAMIVOII_CH63ERSECO" ;;
    municode-ch64-streets-sidewalks) echo "https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=COORKAMIVOII_CH64STSIPUPL" ;;
    municode-ch74-urban-ag-zone)    echo "https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=COORKAMIVOII_CH74KAREOR_ARTVIURAGZO" ;;
    municode-ch27-fences-walls)     echo "https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH27FEWA" ;;
    municode-ch28-floodplain)       echo "https://library.municode.com/mo/kansas_city/codes/code_of_ordinances?nodeId=PTIICOOR_CH28FLMA" ;;
    kcmo-short-term-rentals)        echo "https://www.kcmo.gov/programs-initiatives/str" ;;
    kcmo-trash-recycling)           echo "https://www.kcmo.gov/city-hall/departments/trash" ;;
    *) echo "" ;;
  esac
}

get_job_browser() {
  case "$1" in
    kcmo-information-bulletins|kcmo-short-term-rentals|kcmo-trash-recycling) echo "auto" ;;
    *) echo "on" ;;
  esac
}

get_job_scope() {
  case "$1" in
    kcmo-information-bulletins|kcmo-trash-recycling) echo "path" ;;
    kcmo-short-term-rentals) echo "host" ;;
    *) echo "host" ;;
  esac
}

get_job_max_pages() {
  echo "500"
}

# ============================================================
# Parse args
# ============================================================
MODE="${1:-local}"
JOB_ID="${2:-kcmo-information-bulletins}"

if [[ "$MODE" != "local" && "$MODE" != "ecs" ]]; then
  echo -e "${RED}Error: mode must be 'local' or 'ecs'${NC}"
  echo "Usage: ./test_crawler.sh [local|ecs] [job-id|all]"
  exit 1
fi

# ============================================================
# ECS MODE
# ============================================================
if [[ "$MODE" == "ecs" ]]; then
  echo -e "${CYAN}========================================"
  echo -e "  KCMO Crawler — ECS Mode"
  echo -e "========================================${NC}"

  STACK_NAME="KcmoChatbotCrawlerStack"

  echo -e "${YELLOW}Fetching CDK stack outputs...${NC}"

  CLUSTER_ARN=$(aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='CrawlerClusterArn'].OutputValue" \
    --output text)

  TASK_DEF_ARN=$(aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='CrawlerTaskDefinitionArn'].OutputValue" \
    --output text)

  VPC_ID=$(aws cloudformation describe-stacks \
    --stack-name "$STACK_NAME" \
    --query "Stacks[0].Outputs[?OutputKey=='CrawlerVpcId'].OutputValue" \
    --output text)

  if [[ -z "$CLUSTER_ARN" || -z "$TASK_DEF_ARN" || -z "$VPC_ID" ]]; then
    echo -e "${RED}Error: Could not fetch stack outputs. Is KcmoChatbotCrawlerStack deployed?${NC}"
    echo "Run: cd backend && npx cdk deploy KcmoChatbotCrawlerStack"
    exit 1
  fi

  echo -e "  Cluster:   ${CLUSTER_ARN}"
  echo -e "  Task def:  ${TASK_DEF_ARN}"

  SUBNET_ID=$(aws ec2 describe-subnets \
    --filters "Name=vpc-id,Values=$VPC_ID" "Name=map-public-ip-on-launch,Values=true" \
    --query "Subnets[0].SubnetId" \
    --output text)

  SG_ID=$(aws ec2 describe-security-groups \
    --filters "Name=vpc-id,Values=$VPC_ID" "Name=tag:aws:cloudformation:stack-name,Values=$STACK_NAME" \
    --query "SecurityGroups[0].GroupId" \
    --output text)

  echo -e "  VPC:       ${VPC_ID}"
  echo -e "  Subnet:    ${SUBNET_ID}"
  echo -e "  Sec Group: ${SG_ID}"
  echo ""

  # Helper to trigger one ECS task
  trigger_ecs_job() {
    local job_id="$1"
    local url
    url=$(get_job_url "$job_id")
    local browser
    browser=$(get_job_browser "$job_id")
    local scope
    scope=$(get_job_scope "$job_id")
    local max_pages
    max_pages=$(get_job_max_pages "$job_id")

    if [[ -z "$url" ]]; then
      echo -e "${RED}Unknown job-id: $job_id${NC}"
      echo "Available jobs:"
      for j in $ALL_JOBS; do echo "  $j"; done
      exit 1
    fi

    echo -e "${YELLOW}Triggering ECS task: ${job_id}${NC}"
    echo -e "  URL:         ${url}"
    echo -e "  USE_BROWSER: ${browser}"
    echo -e "  SCOPE_TYPE:  ${scope}"
    echo -e "  MAX_PAGES:   ${max_pages}"

    TASK_ARN=$(aws ecs run-task \
      --cluster "$CLUSTER_ARN" \
      --task-definition "$TASK_DEF_ARN" \
      --launch-type FARGATE \
      --network-configuration "awsvpcConfiguration={subnets=[$SUBNET_ID],securityGroups=[$SG_ID],assignPublicIp=ENABLED}" \
      --overrides "{
        \"containerOverrides\": [{
          \"name\": \"CrawlerContainer\",
          \"environment\": [
            {\"name\": \"SEED_URL\",    \"value\": \"$url\"},
            {\"name\": \"JOB_ID\",      \"value\": \"$job_id\"},
            {\"name\": \"USE_BROWSER\", \"value\": \"$browser\"},
            {\"name\": \"SCOPE_TYPE\",  \"value\": \"$scope\"},
            {\"name\": \"MAX_PAGES\",   \"value\": \"$max_pages\"},
            {\"name\": \"PDF_SCOPE\",   \"value\": \"all\"},
            {\"name\": \"DOC_SCOPE\",   \"value\": \"all\"},
            {\"name\": \"S3_PREFIX\",   \"value\": \"kb-documents\"},
            {\"name\": \"USE_S3\",      \"value\": \"true\"}
          ]
        }]
      }" \
      --query "tasks[0].taskArn" --output text)

    echo -e "  ${GREEN}Task started: ${TASK_ARN}${NC}"
    echo -e "  Monitor logs:"
    echo -e "    aws logs tail /ecs/web-crawler-WebCrawler --follow"
    echo ""
  }

  if [[ "$JOB_ID" == "all" ]]; then
    echo -e "${YELLOW}Triggering all crawler jobs...${NC}"
    echo ""
    for job in $ALL_JOBS; do
      trigger_ecs_job "$job"
    done
    echo -e "${GREEN}All ECS tasks submitted.${NC}"
  else
    trigger_ecs_job "$JOB_ID"
  fi

  exit 0
fi

# ============================================================
# LOCAL MODE
# ============================================================
echo -e "${CYAN}========================================"
echo -e "  KCMO Crawler — Local Mode"
echo -e "========================================${NC}"

URL=$(get_job_url "$JOB_ID")
BROWSER=$(get_job_browser "$JOB_ID")
SCOPE=$(get_job_scope "$JOB_ID")

if [[ -z "$URL" ]]; then
  echo -e "${RED}Unknown job-id: $JOB_ID${NC}"
  echo "Available jobs:"
  for j in $ALL_JOBS; do echo "  $j"; done
  exit 1
fi

echo -e "${YELLOW}Job ID:      ${JOB_ID}${NC}"
echo -e "${YELLOW}URL:         ${URL}${NC}"
echo -e "${YELLOW}USE_BROWSER: ${BROWSER}${NC}"
echo -e "${YELLOW}SCOPE_TYPE:  ${SCOPE}${NC}"
echo ""

# Set up venv
if [ ! -d "venv" ]; then
  echo -e "${YELLOW}Creating virtual environment...${NC}"
  python3 -m venv venv
fi

source venv/bin/activate

# Install deps if needed
if ! python3 -c "import aiohttp" 2>/dev/null; then
  echo -e "${YELLOW}Installing dependencies...${NC}"
  pip3 install -q -r requirements.txt
fi

# Install Chromium if browser mode is on
if [[ "$BROWSER" == "on" ]]; then
  if ! python3 -c "from playwright.sync_api import sync_playwright; sync_playwright().start().chromium.launch()" 2>/dev/null; then
    echo -e "${YELLOW}Installing Chromium for browser mode...${NC}"
    playwright install chromium
  fi
fi

mkdir -p output

echo -e "${GREEN}Starting local crawl (max 50 pages for testing)...${NC}"
echo ""

JOB_ID="$JOB_ID" \
USE_BROWSER="$BROWSER" \
SCOPE_TYPE="$SCOPE" \
  python3 -m worker.main \
    --url "$URL" \
    --max-pages 50 \
    2>&1 | tee "crawler_test_${JOB_ID}.log"

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Local crawl complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "  Log:    crawler_test_${JOB_ID}.log"
echo -e "  Output: output/"
echo ""

JOB_DIR=$(ls -t output/ | head -n 1)
if [ -n "$JOB_DIR" ]; then
  echo -e "${YELLOW}Job directory: output/${JOB_DIR}${NC}"
  if [ -d "output/${JOB_DIR}/all/markdown" ]; then
    MD_COUNT=$(ls -1 "output/${JOB_DIR}/all/markdown/"*.md 2>/dev/null | wc -l)
    echo "  Markdown files: $MD_COUNT"
  fi
  if [ -d "output/${JOB_DIR}/pdfs" ]; then
    PDF_COUNT=$(ls -1 "output/${JOB_DIR}/pdfs/"*.pdf 2>/dev/null | wc -l)
    echo "  PDF files: $PDF_COUNT"
  fi
fi
