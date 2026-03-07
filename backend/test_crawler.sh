#!/bin/bash
# Test script for web crawler with detailed logging
# Usage: ./test_crawler.sh "https://example.com"

set -e  # Exit on error

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Web Crawler Test Script${NC}"
echo -e "${GREEN}========================================${NC}"

# Check if URL provided
if [ -z "$1" ]; then
    echo -e "${RED}Error: No URL provided${NC}"
    echo "Usage: ./test_crawler.sh \"https://example.com\""
    exit 1
fi

TEST_URL="$1"
echo -e "${YELLOW}Test URL: ${TEST_URL}${NC}"

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo -e "${YELLOW}Virtual environment not found. Creating...${NC}"
    python3 -m venv venv
fi

# Activate virtual environment
echo -e "${YELLOW}Activating virtual environment...${NC}"
source venv/bin/activate

# Check if dependencies are installed
echo -e "${YELLOW}Checking dependencies...${NC}"
if ! python3 -c "import aiohttp" 2>/dev/null; then
    echo -e "${YELLOW}Installing dependencies...${NC}"
    pip3 install -q aiohttp httpx html2text pyyaml python-dotenv boto3 crawl4ai
fi

# Check if chromium is installed
if ! python3 -c "from playwright.sync_api import sync_playwright; sync_playwright().start().chromium.launch()" 2>/dev/null; then
    echo -e "${YELLOW}Installing Chromium browser...${NC}"
    playwright install chromium
fi

# Create output directory
mkdir -p output

# Run crawler with default settings
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Starting crawler with DEFAULT settings${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${YELLOW}Configuration:${NC}"
echo "  - Browser mode: auto (will detect JS sites)"
echo "  - Max pages: 50 (test mode)"
echo "  - Max depth: 3"
echo "  - Scope: all"
echo "  - Storage: local (output/ folder)"
echo ""
echo -e "${YELLOW}Watch for these indicators:${NC}"
echo "  ✅ 'Found X sitemap URLs' - If 0, uses BFS"
echo "  🚨 'Detected JavaScript-rendered site' - Auto-switches to browser"
echo "  ⚠️  'Filtered to X URLs' - Check if scope is too restrictive"
echo "  📊 'Depth X: Y URLs found' - Progress through site"
echo ""
echo -e "${GREEN}========================================${NC}"
echo ""

# Run the crawler
python3 -m worker.main --url "$TEST_URL" --max-pages 50 2>&1 | tee crawler_test.log

# Check results
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Test Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${YELLOW}Results:${NC}"
echo "  - Full log saved to: crawler_test.log"
echo "  - Output directory: output/"
echo ""

# Find the job directory
JOB_DIR=$(ls -t output/ | head -n 1)
if [ -n "$JOB_DIR" ]; then
    echo -e "${YELLOW}Job directory: output/${JOB_DIR}${NC}"
    echo ""
    
    # Show summary if available
    if [ -f "output/${JOB_DIR}/job_summary.json" ]; then
        echo -e "${YELLOW}Summary:${NC}"
        cat "output/${JOB_DIR}/job_summary.json" | python -m json.tool | grep -E "(markdown|pdfs|docs|pages_scraped)" || true
    fi
    
    # Count files
    if [ -d "output/${JOB_DIR}/all/markdown" ]; then
        MD_COUNT=$(ls -1 output/${JOB_DIR}/all/markdown/*.md 2>/dev/null | wc -l)
        echo "  - Markdown files: $MD_COUNT"
    fi
    
    if [ -d "output/${JOB_DIR}/pdfs" ]; then
        PDF_COUNT=$(ls -1 output/${JOB_DIR}/pdfs/*.pdf 2>/dev/null | wc -l)
        echo "  - PDF files: $PDF_COUNT"
    fi
fi

echo ""
echo -e "${GREEN}To view the log:${NC}"
echo "  cat crawler_test.log"
echo ""
echo -e "${GREEN}To test with browser mode forced:${NC}"
echo "  USE_BROWSER=on python -m worker.main --url \"$TEST_URL\""
echo ""
