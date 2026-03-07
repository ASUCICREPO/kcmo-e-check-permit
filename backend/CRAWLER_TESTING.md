# Web Crawler Testing Guide

This guide helps you test the web crawler with detailed logging to diagnose issues.

## Quick Start

### 1. Setup (First Time Only)

```bash
cd backend

# Create virtual environment
python3 -m venv venv

# Activate it
source venv/bin/activate

# Install dependencies
pip install aiohttp httpx html2text pyyaml python-dotenv boto3 crawl4ai

# Install browser for JavaScript sites
playwright install chromium
```

### 2. Run Test with Your URL

```bash
# Using the test script (recommended)
./test_crawler.sh "https://your-site.com"

# Or manually
python -m worker.main --url "https://your-site.com"
```

## Understanding the Logs

### Key Indicators to Watch For

#### ✅ **Sitemap Discovery**
```
🗺️  [SITEMAP] Discovering sitemaps for https://example.com
✅ Found in robots.txt: https://example.com/sitemap.xml
🎉 [SITEMAP] Discovered 250 seed URLs
```
- **If you see 0 URLs**: No sitemap found, will use BFS link crawling

#### 🕷️ **BFS Link Crawling** (Fallback when no sitemap)
```
🕷️  [LINK CRAWLER] Starting BFS from https://example.com
🔄 [LINK CRAWLER] Depth 0: fetching 1 pages...
✅ [LINK CRAWLER] Depth 0: 1 URLs discovered, 15 in next queue
```
- **Watch the "in next queue" number**: Should grow at each depth
- **If it stays at 0-2**: Likely a JavaScript site

#### 🚨 **JavaScript Detection** (Auto-switches to browser)
```
🚨 Detected JavaScript-rendered site!
⚠️  Only 2 links found (threshold: 2)
🌐 Auto-launching headless browser to render JavaScript...
```
- **This is GOOD**: Crawler detected the issue and is fixing it
- **After this**: Should find many more links

#### 🔍 **Scope Filtering**
```
🔍 Applying scope filter: 'host'
   Regex pattern: ^https?://example\.com([/?#].*)?$
✅ Filtered to 180 URLs matching scope 'host'
⚠️  Excluded 70 URLs outside scope
```
- **If "Excluded" is high**: Your scope might be too restrictive
- **Solution**: Try `--scope-type subdomains` or `--scope-type all`

## Common Problems & Solutions

### Problem 1: Only Finding 1-3 Links

**Symptoms:**
```
[LINK CRAWLER] Depth 0: 1 URLs discovered, 2 in next queue
[LINK CRAWLER] Depth 1: 3 URLs discovered, 0 in next queue
```

**Diagnosis:** JavaScript-rendered site, but auto-detection didn't trigger

**Solution:** Force browser mode
```bash
USE_BROWSER=on python -m worker.main --url "https://your-site.com"
```

### Problem 2: Scope Filter Excluding Everything

**Symptoms:**
```
✅ Filtered to 5 URLs matching scope 'path'
⚠️  Excluded 495 URLs outside scope
```

**Diagnosis:** Scope is too restrictive

**Solution:** Use broader scope
```bash
# Try subdomains scope
python -m worker.main --url "https://your-site.com" --scope-type subdomains

# Or no scope filter
python -m worker.main --url "https://your-site.com" --scope-type all
```

### Problem 3: Rate Limiting (429/503 Errors)

**Symptoms:**
```
[PDF] 429 on https://example.com/doc.pdf, retry in 2.5s
[SCRAPER] HTTP 503 on https://example.com/page
```

**Diagnosis:** Server is rate limiting requests

**Solution:** Reduce concurrency
```bash
python -m worker.main --url "https://your-site.com" --concurrency 5
```

### Problem 4: Hitting Max Pages/Depth Limits

**Symptoms:**
```
⚠️  Max pages (500) reached at depth 2
⚠️  Capped to 500 pages (found 2000 total)
```

**Diagnosis:** Site has more content than default limits

**Solution:** Increase limits
```bash
python -m worker.main --url "https://your-site.com" --max-pages 2000 --no-limit
```

## Testing Different Scenarios

### Test 1: Simple HTML Site (Fast)
```bash
# Should complete in 1-2 minutes
python -m worker.main --url "https://example.com" --max-pages 50
```

### Test 2: JavaScript Site (Requires Browser)
```bash
# Force browser mode for React/Vue/Angular sites
USE_BROWSER=on python -m worker.main --url "https://react-site.com"
```

### Test 3: Large Site (Many Pages)
```bash
# Increase limits and concurrency
python -m worker.main \
  --url "https://large-site.com" \
  --max-pages 2000 \
  --concurrency 20 \
  --no-limit
```

### Test 4: Subdomain Crawling
```bash
# Crawl all subdomains (docs.example.com, blog.example.com, etc.)
python -m worker.main \
  --url "https://example.com" \
  --scope-type subdomains
```

### Test 5: PDF/Document Only (No Markdown)
```bash
# Skip page scraping, only download PDFs and docs
python -m worker.main \
  --url "https://example.com" \
  --scope-type none \
  --pdf-scope all \
  --doc-scope all
```

## Configuration Options

### Environment Variables (.env file)

Create `backend/.env`:
```bash
# Storage
USE_S3=false                    # Use local storage for testing
S3_BUCKET=                      # Leave empty for local

# Browser
USE_BROWSER=auto                # auto | on | off
BROWSER_CONCURRENCY=6           # Browser tabs (2-10)

# Crawling
SCOPE_TYPE=all                  # path | host | subdomains | all | none
MAX_DEPTH=5                     # Link depth (1-10)
MAX_PAGES=2000                  # Page limit
MAX_CONCURRENT=10               # HTTP concurrency (5-20)

# Documents
PDF_SCOPE=subdomains            # Same options as SCOPE_TYPE
DOC_SCOPE=subdomains            # Same options as SCOPE_TYPE
INCLUDE_IMAGES=true             # Include images in markdown
DOWNLOAD_IMAGES=false           # Download image files
```

### Command Line Options

```bash
python -m worker.main \
  --url "https://example.com"           # Required: URL to crawl
  --max-pages 1000                      # Max pages to scrape
  --no-limit                            # Remove page limits (up to 99,999)
  --scope-type subdomains               # Scope filter
  --pdf-scope all                       # PDF discovery scope
  --doc-scope all                       # Doc discovery scope
  --use-browser on                      # Browser mode: auto|on|off
  --concurrency 15                      # HTTP concurrency
  --download-images                     # Download images
  --no-images                           # Exclude images from markdown
  --output custom_output                # Output directory
  --job-id my-test-job                  # Custom job ID
```

## Interpreting Results

### Output Structure
```
backend/output/
└── example-com_20240306-143022_a1b2c3d4/
    ├── all/
    │   ├── markdown/              # Scraped pages (.md files)
    │   └── metadata/              # JSON metadata for each page
    ├── pdfs/                      # Downloaded PDFs
    ├── docs/                      # Downloaded office documents
    ├── images/                    # Downloaded images (if enabled)
    ├── crawl_report.csv           # Summary of all content
    ├── job_summary.json           # Detailed statistics
    ├── manifest.json              # List of all artifacts
    └── status.json                # Final status
```

### Check job_summary.json
```bash
# View summary
cat output/*/job_summary.json | python -m json.tool

# Key fields to check:
# - totals.pages_scraped: How many pages were processed
# - totals.markdown: Markdown files created
# - totals.pdfs: PDFs downloaded
# - browser_activated: Whether browser was used
```

### Check crawl_report.csv
```bash
# View in terminal
cat output/*/crawl_report.csv | head -20

# Or open in Excel/Google Sheets
```

## Debugging Tips

### 1. Save Full Log
```bash
python -m worker.main --url "https://example.com" 2>&1 | tee debug.log
```

### 2. Check What Was Found
```bash
# Count markdown files
ls -1 output/*/all/markdown/*.md | wc -l

# List first 10 URLs scraped
head -10 output/*/crawl_report.csv
```

### 3. Test Sitemap Manually
```bash
# Check if sitemap exists
curl -I https://your-site.com/sitemap.xml
curl -I https://your-site.com/robots.txt
```

### 4. Test Single Page
```bash
# See what a single page returns
curl -s https://your-site.com | head -50
```

## Performance Expectations

| Site Type | Pages | Time | Browser |
|-----------|-------|------|---------|
| Simple HTML | 100 | 1-2 min | No |
| Simple HTML | 500 | 5-10 min | No |
| JavaScript SPA | 100 | 10-15 min | Yes |
| JavaScript SPA | 500 | 45-60 min | Yes |
| Large site | 2000 | 30-40 min | No |

## Getting Help

If you're still having issues, share:
1. The full log output
2. The URL you're testing
3. The `job_summary.json` file
4. Any error messages

## Next Steps

Once testing works locally:
- Deploy to ECS for production crawling
- Configure S3 storage (`USE_S3=true`)
- Set up scheduled crawls
- Integrate with knowledge base ingestion
