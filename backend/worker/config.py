"""
Configuration constants, dataclasses, and environment variable loading.
"""

import os
import uuid
from dataclasses import dataclass, field
from typing import Any, List, Optional

from dotenv import load_dotenv

load_dotenv()

# ---------------------------------------------------------------------------
# Environment-driven configuration
# ---------------------------------------------------------------------------
USE_S3: bool = os.getenv("USE_S3", "false").lower() == "true"
S3_BUCKET: str = os.getenv("S3_BUCKET", "")
# S3_PREFIX controls where crawler output lands in the bucket.
# Default is "jobs" (original behaviour). Set to "kb-documents" in ECS
# task environment to deposit crawled content directly into the KB data source.
S3_PREFIX: str = os.getenv("S3_PREFIX", "jobs")
AWS_REGION: str = os.getenv("AWS_DEFAULT_REGION", "us-east-1")

# Job identity (ECS run_task passes these as env overrides)
JOB_ID: str = os.getenv("JOB_ID", "")
SEED_URL: str = os.getenv("SEED_URL", "")
SCOPE_TYPE: str = os.getenv("SCOPE_TYPE", "all")          # path | host | subdomains | all | none
PDF_SCOPE: str = os.getenv("PDF_SCOPE", "")               # separate PDF scope; empty = same as SCOPE_TYPE
DOC_SCOPE: str = os.getenv("DOC_SCOPE", "")               # separate doc scope; empty = same as SCOPE_TYPE
INCLUDE_IMAGES: bool = os.getenv("INCLUDE_IMAGES", "true").lower() == "true"
DOWNLOAD_IMAGES: bool = os.getenv("DOWNLOAD_IMAGES", "false").lower() == "true"
MATERIAL_TYPES: str = os.getenv("MATERIAL_TYPES", "pdf,markdown")
MAX_DEPTH: int = int(os.getenv("MAX_DEPTH", "3"))
MAX_PAGES: int = int(os.getenv("MAX_PAGES", "500"))

# Concurrency
MAX_CONCURRENT: int = int(os.getenv("MAX_CONCURRENT", "10"))
PDF_DISCOVERY_CONCURRENCY: int = int(os.getenv("PDF_DISCOVERY_CONCURRENCY", "20"))
REQUEST_DELAY: float = float(os.getenv("REQUEST_DELAY", "0.3"))

# Browser-based rendering (for JS-heavy sites like Municode)
USE_BROWSER: str = os.getenv("USE_BROWSER", "auto")           # auto | on | off
BROWSER_CONCURRENCY: int = int(os.getenv("BROWSER_CONCURRENCY", "6"))
JS_DETECTION_THRESHOLD: int = 2    # ≤ this many BFS links = suspect JS site

# --no-limit caps (generous but always finite — prevents infinite BFS)
NO_LIMIT_MAX_PAGES: int = int(os.getenv("NO_LIMIT_MAX_PAGES", "99999"))
NO_LIMIT_MAX_DEPTH: int = int(os.getenv("NO_LIMIT_MAX_DEPTH", "10"))

# Sitemap caps
MAX_SITEMAP_ENTRIES: int = int(os.getenv("MAX_SITEMAP_ENTRIES", "5000"))
MAX_SITEMAP_SUB_FILES: int = int(os.getenv("MAX_SITEMAP_SUB_FILES", "50"))

# Rate-limiter
BACKOFF_BASE: float = 2.0
BACKOFF_MAX: float = 60.0
MAX_RETRIES: int = 3

# JS to scroll the page so lazy-loaded content appears
SCROLL_JS = """
(async () => {
    const delay = ms => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 8; i++) {
        window.scrollBy(0, window.innerHeight);
        await delay(400);
    }
    window.scrollTo(0, 0);
})();
"""

# Phase names for status.json
PHASE_DISCOVERING = "DISCOVERING"
PHASE_PDF_DISCOVERY = "PDF_DISCOVERY"
PHASE_SCRAPING = "SCRAPING"
PHASE_UPLOADING = "UPLOADING"
STATUS_RUNNING = "RUNNING"
STATUS_COMPLETED = "COMPLETED"
STATUS_FAILED = "FAILED"


# ---------------------------------------------------------------------------
# Dataclasses
# ---------------------------------------------------------------------------

@dataclass
class SitemapEntry:
    url: str
    lastmod: Optional[str] = None
    priority: Optional[float] = None


@dataclass
class ScopeConfig:
    name: str
    url_filter: Any           # compiled regex
    max_pages: int = 500
    max_depth: int = 3


@dataclass
class ArtifactEntry:
    type: str                 # "markdown" | "pdf" | "doc" | "image"
    source_url: str
    s3_key: str               # S3 key or local path
    size_bytes: int


@dataclass
class CrawlResult:
    url: str
    scope: str
    title: str
    word_count: int
    char_count: int
    content_type: str         # "markdown" | "pdf" | "doc" | "image"
    file_path: str
    crawled_at: str = ""
    domain: str = ""
    summary: str = ""
    price: Optional[str] = None


# Skip extensions and URL patterns
SKIP_EXT = {
    ".css", ".js", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico",
    ".woff", ".woff2", ".ttf", ".eot", ".mp4", ".mp3", ".zip", ".gz",
    ".tar", ".rar", ".7z", ".exe", ".dmg", ".webp", ".bmp", ".tiff",
}

SKIP_URL_PATTERNS = [
    r"ap/signin", r"customer-preferences", r"/cart", r"wishlist",
    r"\?replytocom=", r"wp-login", r"wp-admin", r"wp-json",
    r"wp-content/uploads/.*\.(png|jpg|jpeg|gif|svg|webp)",
    r"feed/?$", r"/trackback/?$", r"#respond$",
    r"/attachment/", r"/comment-page-",
]

# Office document extensions (for --doc-scope discovery)
DOC_EXTENSIONS = (
    ".doc", ".docx", ".pptx", ".ppt", ".xlsx", ".xls", ".odt", ".ods", ".odp",
)
