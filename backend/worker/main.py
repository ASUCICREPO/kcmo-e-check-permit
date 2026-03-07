"""
Entry point for the web crawler.

Architecture:
  Phase 1:    Sitemap discovery — find all page URLs
  Phase 1b:   BFS link crawl fallback — auto when no sitemap found
  Phase 1b+:  Auto-detect JS sites — if BFS finds ≤2 links, retry with browser (crawl4ai)
  Phase 1.5:  Document discovery — HTTP scan for PDF + office doc links (browser if activated)
  Phase 2:    Parallel execution (browser if activated):
              a) Lightweight markdown scraping (aiohttp/browser + html2text) — all pages
              b) PDF downloads — all discovered PDFs
              c) Doc downloads — all discovered office documents
  Phase 2.5:  Extra PDF + doc downloads found during scraping
  Phase 2.6:  Image downloads (optional)
  Phase 3:    Reports & manifest + browser cleanup

Browser modes (--use-browser / USE_BROWSER env):
  auto:  Try aiohttp first; if BFS finds ≤2 links, auto-launch browser (default)
  on:    Always use browser for all phases (for known JS sites)
  off:   Never use browser (pure aiohttp, fastest but fails on JS sites)

Trigger methods:
  1. CLI:       python -m worker.main --url "https://example.com"
  2. Env vars:  SEED_URL="https://example.com" JOB_ID="abc-123" python -m worker.main
  3. Shell:     ./trigger_crawl.sh "https://example.com"
  4. ECS:       ecs.run_task() with env overrides
  5. Config:    python -m worker.main --config urls.yaml
"""

import argparse
import asyncio
import hashlib
import json
import os
import random
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional, Set
from urllib.parse import urlparse, urlunparse

import httpx
import yaml

from .config import (
    USE_S3, S3_BUCKET, MAX_CONCURRENT,
    SEED_URL, JOB_ID, SCOPE_TYPE, PDF_SCOPE, DOC_SCOPE,
    INCLUDE_IMAGES, DOWNLOAD_IMAGES,
    MAX_DEPTH, MAX_PAGES, NO_LIMIT_MAX_PAGES, NO_LIMIT_MAX_DEPTH,
    PHASE_DISCOVERING, PHASE_PDF_DISCOVERY, PHASE_SCRAPING, PHASE_UPLOADING,
    STATUS_RUNNING, STATUS_COMPLETED, STATUS_FAILED,
    BACKOFF_BASE, BACKOFF_MAX, MAX_RETRIES,
    DOC_EXTENSIONS,
    USE_BROWSER, BROWSER_CONCURRENCY, JS_DETECTION_THRESHOLD,
    CrawlResult, ArtifactEntry,
)
from .scopes import build_scope_regex
from .sitemap import SitemapDiscovery
from .pdf_discovery import PDFDiscovery
from .lightweight_scraper import LightweightScraper
from .link_crawler import LinkCrawler
from .browser_fetcher import BrowserFetcher
from .storage import StorageBackend


class CrawlOrchestrator:
    """Orchestrates the full crawl pipeline."""

    def __init__(
        self,
        source_url: str,
        job_id: str = "",
        output_dir: str = "output",
        max_pages: int = 500,
        scope_type: str = "all",
        pdf_scope: str = "",
        doc_scope: str = "",
        include_images: bool = True,
        download_images: bool = False,
        concurrency: int = 0,
        use_browser: str = "auto",
        max_depth: int = 0,
    ):
        # Normalize: ensure path ends with / without mangling query params
        _p = urlparse(source_url)
        self.source_url = urlunparse(_p._replace(path=_p.path.rstrip("/") + "/"))
        self.job_id = job_id or self._make_job_id(source_url)
        self.output_dir = output_dir
        self.max_pages = max_pages
        self.max_depth = max_depth or MAX_DEPTH
        self.scope_type = scope_type
        # For PDF/doc scope: default to "all" when scope_type=none, otherwise same as scope_type
        effective_default = "all" if scope_type == "none" else scope_type
        self.pdf_scope = pdf_scope or effective_default
        self.doc_scope = doc_scope or effective_default
        self.include_images = include_images
        self.download_images = download_images
        self.concurrency = concurrency or MAX_CONCURRENT
        self.use_browser = use_browser
        self.storage = StorageBackend(output_dir, self.job_id)
        self.started_at = datetime.now(timezone.utc).isoformat()

        self._browser_fetcher: Optional[BrowserFetcher] = None
        self._pdf_results: List[CrawlResult] = []
        self._doc_results: List[CrawlResult] = []
        self._image_results: List[CrawlResult] = []
        self._downloaded_urls: Set[str] = set()  # Track downloaded PDF URLs for dedup
        self._downloaded_doc_urls: Set[str] = set()  # Track downloaded doc URLs for dedup
        self._downloaded_image_urls: Set[str] = set()  # Track downloaded image URLs for dedup

    @staticmethod
    def _make_job_id(url: str) -> str:
        p = urlparse(url)
        host = p.netloc.replace(".", "-")
        ts = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
        short_id = uuid.uuid4().hex[:8]
        return f"{host}_{ts}_{short_id}"

    # -- PDF download helpers --

    @staticmethod
    def _pdf_id(url: str) -> str:
        return hashlib.md5(url.encode()).hexdigest()

    async def _fetch_with_backoff(self, client: httpx.AsyncClient, url: str) -> Optional[httpx.Response]:
        for attempt in range(MAX_RETRIES):
            try:
                r = await client.get(url, follow_redirects=True, timeout=180)
                if r.status_code in (429, 503):
                    wait = min(BACKOFF_BASE ** (attempt + 1) + random.uniform(0, 1), BACKOFF_MAX)
                    print(f"  [PDF] {r.status_code} on {url[:60]}, retry in {wait:.1f}s")
                    await asyncio.sleep(wait)
                    continue
                return r
            except Exception as e:
                if attempt < MAX_RETRIES - 1:
                    await asyncio.sleep(BACKOFF_BASE ** attempt)
                else:
                    print(f"  [PDF] Fetch failed after {MAX_RETRIES} attempts: {url[:60]}: {e}")
        return None

    async def _download_one_pdf(self, url: str, sem: asyncio.Semaphore):
        """Download a single PDF (with dedup)."""
        if url in self._downloaded_urls:
            return
        self._downloaded_urls.add(url)

        async with sem:
            try:
                async with httpx.AsyncClient(follow_redirects=True, timeout=180) as client:
                    r = await self._fetch_with_backoff(client, url)
                    if r is None:
                        print(f"  [PDF] SKIP (fetch failed) {url[:80]}")
                        return
                    if r.status_code != 200:
                        print(f"  [PDF] SKIP (HTTP {r.status_code}) {url[:80]}")
                        return

                    ct = r.headers.get("content-type", "")
                    path_low = urlparse(url).path.lower()
                    if "pdf" not in ct and not path_low.endswith(".pdf"):
                        print(f"  [PDF] SKIP (not a PDF, content-type={ct[:40]}) {url[:80]}")
                        return

                    data = r.content
                    parsed = urlparse(url)
                    filename = Path(parsed.path).name
                    if not filename.lower().endswith(".pdf"):
                        filename = f"{self._pdf_id(url)}.pdf"

                    stored = self.storage.save_bytes(
                        "pdfs", "", filename, data,
                        content_type="application/pdf",
                    )

                    now = datetime.now(timezone.utc).isoformat()
                    meta = {
                        "source_url": url, "scope": "all",
                        "content_type": "pdf", "document_id": self._pdf_id(url),
                        "file_size_bytes": len(data), "domain": parsed.netloc,
                        "crawled_at": now, "stored_path": stored,
                    }
                    self.storage.save_text(
                        "pdfs", "metadata",
                        f"{filename}.metadata.json",
                        json.dumps(meta, indent=2),
                        content_type="application/json",
                    )

                    self.storage.record_artifact(ArtifactEntry(
                        type="pdf", source_url=url, s3_key=stored,
                        size_bytes=len(data),
                    ))

                    size_mb = len(data) / (1024 * 1024)
                    self._pdf_results.append(CrawlResult(
                        url=url, scope="all", title=filename,
                        word_count=0, char_count=len(data), content_type="pdf",
                        file_path=stored, crawled_at=now, domain=parsed.netloc,
                    ))
                    print(f"  [PDF] {filename} ({size_mb:.1f} MB)")

            except Exception as e:
                print(f"  [PDF] Error {url[:60]}: {e}")

    async def _download_all_pdfs(self, pdf_urls: Set[str]):
        """Download all PDFs with concurrency control."""
        urls = list(pdf_urls)
        if not urls:
            print("  [PDF] No PDFs to download")
            return

        print(f"  [PDF] Downloading {len(urls)} PDFs...")
        sem = asyncio.Semaphore(self.concurrency)

        for i in range(0, len(urls), 20):
            chunk = urls[i:i + 20]
            await asyncio.gather(
                *(self._download_one_pdf(u, sem) for u in chunk),
                return_exceptions=True,
            )
            done = min(i + 20, len(urls))
            print(f"  [PDF] {done}/{len(urls)} processed ({len(self._pdf_results)} downloaded)")

        print(f"  [PDF] Complete: {len(self._pdf_results)} PDFs downloaded")

    # -- Image download helpers --

    async def _download_one_image(self, url: str, sem: asyncio.Semaphore):
        """Download a single image (with dedup)."""
        if url in self._downloaded_image_urls:
            return
        self._downloaded_image_urls.add(url)

        async with sem:
            try:
                async with httpx.AsyncClient(follow_redirects=True, timeout=60) as client:
                    r = await client.get(url, follow_redirects=True, timeout=60)
                    if r.status_code != 200:
                        return

                    data = r.content
                    if len(data) < 100:  # Skip tiny/broken images
                        return

                    parsed = urlparse(url)
                    filename = Path(parsed.path).name
                    if not filename or '.' not in filename:
                        ext = r.headers.get("content-type", "").split("/")[-1].split(";")[0]
                        filename = f"{hashlib.md5(url.encode()).hexdigest()}.{ext or 'jpg'}"

                    stored = self.storage.save_bytes(
                        "images", "", filename, data,
                        content_type=r.headers.get("content-type", "image/jpeg"),
                    )

                    self.storage.record_artifact(ArtifactEntry(
                        type="image", source_url=url, s3_key=stored,
                        size_bytes=len(data),
                    ))

                    self._image_results.append(CrawlResult(
                        url=url, scope="all", title=filename,
                        word_count=0, char_count=len(data), content_type="image",
                        file_path=stored,
                        crawled_at=datetime.now(timezone.utc).isoformat(),
                        domain=parsed.netloc,
                    ))

            except Exception as e:
                print(f"  [IMAGE] Error {url[:60]}: {e}")

    async def _download_all_images(self, image_urls: Set[str]):
        """Download all images with concurrency control."""
        urls = list(image_urls)
        if not urls:
            print("  [IMAGE] No images to download")
            return

        print(f"  [IMAGE] Downloading {len(urls)} images...")
        sem = asyncio.Semaphore(self.concurrency)

        for i in range(0, len(urls), 50):
            chunk = urls[i:i + 50]
            await asyncio.gather(
                *(self._download_one_image(u, sem) for u in chunk),
                return_exceptions=True,
            )
            done = min(i + 50, len(urls))
            print(f"  [IMAGE] {done}/{len(urls)} processed ({len(self._image_results)} downloaded)")

        print(f"  [IMAGE] Complete: {len(self._image_results)} images downloaded")

    # -- Doc download helpers --

    @staticmethod
    def _doc_id(url: str) -> str:
        return hashlib.md5(url.encode()).hexdigest()

    async def _download_one_doc(self, url: str, sem: asyncio.Semaphore):
        """Download a single office document (with dedup)."""
        if url in self._downloaded_doc_urls:
            return
        self._downloaded_doc_urls.add(url)

        async with sem:
            try:
                async with httpx.AsyncClient(follow_redirects=True, timeout=180) as client:
                    r = await self._fetch_with_backoff(client, url)
                    if r is None:
                        print(f"  [DOC] SKIP (fetch failed) {url[:80]}")
                        return
                    if r.status_code != 200:
                        print(f"  [DOC] SKIP (HTTP {r.status_code}) {url[:80]}")
                        return

                    # Verify it's a document by extension or content-type
                    path_lower = urlparse(url).path.lower()
                    has_doc_ext = any(path_lower.endswith(ext) for ext in DOC_EXTENSIONS)
                    if not has_doc_ext:
                        ct = r.headers.get("content-type", "").lower()
                        doc_types = ("msword", "officedocument", "opendocument",
                                     "ms-excel", "ms-powerpoint", "spreadsheet", "presentation",
                                     "application/octet-stream")
                        if not any(dt in ct for dt in doc_types):
                            print(f"  [DOC] SKIP (not a doc, content-type={ct[:40]}) {url[:80]}")
                            return

                    data = r.content
                    parsed = urlparse(url)
                    filename = Path(parsed.path).name
                    if not any(filename.lower().endswith(ext) for ext in DOC_EXTENSIONS):
                        filename = f"{self._doc_id(url)}.docx"

                    ct_header = r.headers.get("content-type", "application/octet-stream")
                    stored = self.storage.save_bytes(
                        "docs", "", filename, data,
                        content_type=ct_header,
                    )

                    now = datetime.now(timezone.utc).isoformat()
                    meta = {
                        "source_url": url, "scope": "all",
                        "content_type": "doc", "document_id": self._doc_id(url),
                        "file_size_bytes": len(data), "domain": parsed.netloc,
                        "crawled_at": now, "stored_path": stored,
                    }
                    self.storage.save_text(
                        "docs", "metadata",
                        f"{filename}.metadata.json",
                        json.dumps(meta, indent=2),
                        content_type="application/json",
                    )

                    self.storage.record_artifact(ArtifactEntry(
                        type="doc", source_url=url, s3_key=stored,
                        size_bytes=len(data),
                    ))

                    size_mb = len(data) / (1024 * 1024)
                    self._doc_results.append(CrawlResult(
                        url=url, scope="all", title=filename,
                        word_count=0, char_count=len(data), content_type="doc",
                        file_path=stored, crawled_at=now, domain=parsed.netloc,
                    ))
                    print(f"  [DOC] {filename} ({size_mb:.1f} MB)")

            except Exception as e:
                print(f"  [DOC] Error {url[:60]}: {e}")

    async def _download_all_docs(self, doc_urls: Set[str]):
        """Download all office documents with concurrency control."""
        urls = list(doc_urls)
        if not urls:
            print("  [DOC] No documents to download")
            return

        print(f"  [DOC] Downloading {len(urls)} documents...")
        sem = asyncio.Semaphore(self.concurrency)

        for i in range(0, len(urls), 20):
            chunk = urls[i:i + 20]
            await asyncio.gather(
                *(self._download_one_doc(u, sem) for u in chunk),
                return_exceptions=True,
            )
            done = min(i + 20, len(urls))
            print(f"  [DOC] {done}/{len(urls)} processed ({len(self._doc_results)} downloaded)")

        print(f"  [DOC] Complete: {len(self._doc_results)} documents downloaded")

    # -- Main pipeline --

    async def run(self) -> Dict:
        print("=" * 70)
        print("  WEB CRAWLER v4 (Lightweight) - DEBUG MODE")
        print("=" * 70)
        print(f"  URL:         {self.source_url}")
        print(f"  Job ID:      {self.job_id}")
        print(f"  Storage:     {'S3 (' + S3_BUCKET + ')' if USE_S3 else 'Local (' + self.output_dir + ')'}")
        print(f"  Concurrency: {self.concurrency}")
        print(f"  Max pages:   {self.max_pages}")
        print(f"  Max depth:   {self.max_depth}")
        print(f"  Page scope:  {self.scope_type}" + (" (markdown skipped)" if self.scope_type == "none" else ""))
        print(f"  PDF scope:   {self.pdf_scope}")
        print(f"  DOC scope:   {self.doc_scope}")
        print(f"  Images:      {'inline in markdown' if self.include_images else 'excluded'}")
        print(f"  Download images: {'yes' if self.download_images else 'no'}")
        print(f"  Browser:     {self.use_browser}")
        print(f"  JS Detection Threshold: {JS_DETECTION_THRESHOLD} links")
        print("=" * 70)
        print("\n💡 TIP: Watch for these key indicators:")
        print("   - 'Found X sitemap URLs' → If 0, falls back to BFS")
        print("   - 'Detected JavaScript-rendered site' → Auto-switches to browser")
        print("   - 'Filtered to X URLs' → Check if scope is too restrictive")
        print("   - HTTP status codes (429/503) → Rate limiting issues")
        print("=" * 70)

        try:
            # ---- Phase 1: SITEMAP DISCOVERY ----
            # Try to find sitemap.xml via robots.txt and common paths
            self.storage.write_status(
                self.source_url, STATUS_RUNNING, PHASE_DISCOVERING,
                started_at=self.started_at,
            )
            print(f"\n[PHASE 1] Sitemap Discovery")
            print("-" * 40)
            print(f"  🔍 Checking robots.txt and common sitemap paths...")
            sm = SitemapDiscovery(self.source_url)
            entries = await sm.discover()
            sm_urls = [e.url for e in entries]
            print(f"  ✅ Found {len(sm_urls)} sitemap URLs")
            if len(sm_urls) == 0:
                print(f"  ⚠️  No sitemap found - will use BFS link crawling as fallback")
            else:
                print(f"  📄 Sample URLs from sitemap:")
                for url in sm_urls[:5]:
                    print(f"     - {url}")
                if len(sm_urls) > 5:
                    print(f"     ... and {len(sm_urls) - 5} more")

            # PDF/doc URLs discovered during BFS (empty if sitemap was found)
            bfs_pdfs: Set[str] = set()
            bfs_docs: Set[str] = set()

            # ---- Phase 1b: BFS LINK CRAWL FALLBACK ----
            # Only runs if sitemap discovery found nothing
            if len(sm_urls) == 0:
                print(f"\n[PHASE 1b] No sitemap found — falling back to BFS link crawl")
                print("-" * 40)
                print(f"  🕷️  Starting breadth-first search from seed URL...")
                print(f"  📊 Settings: max_depth={self.max_depth}, max_pages={self.max_pages}")

                # Force browser mode: launch browser before BFS
                if self.use_browser == "on":
                    print(f"  🌐 [BROWSER] --use-browser=on — launching browser for all phases")
                    print(f"     This will handle JavaScript-rendered content")
                    self._browser_fetcher = BrowserFetcher(BROWSER_CONCURRENCY)
                    await self._browser_fetcher.start()

                link_crawler = LinkCrawler(
                    source_url=self.source_url,
                    scope_type=self.scope_type if self.scope_type != "none" else "all",
                    max_pages=self.max_pages,
                    max_depth=self.max_depth,
                    concurrency=self.concurrency,
                    browser_fetcher=self._browser_fetcher,
                )
                sm_urls = await link_crawler.crawl()
                # Collect PDF/doc URLs found during BFS
                bfs_pdfs = link_crawler.discovered_pdfs
                bfs_docs = link_crawler.discovered_docs

                print(f"  ✅ BFS complete: found {len(sm_urls)} page URLs")
                
                # Auto-detect: if BFS found very few links, site is likely JS-rendered
                if (self.use_browser == "auto"
                        and len(sm_urls) <= JS_DETECTION_THRESHOLD
                        and not self._browser_fetcher):
                    print(f"\n[PHASE 1b+] 🚨 Detected JavaScript-rendered site!")
                    print(f"  ⚠️  Only {len(sm_urls)} links found (threshold: {JS_DETECTION_THRESHOLD})")
                    print(f"  🌐 Auto-launching headless browser to render JavaScript...")
                    print("-" * 40)
                    self._browser_fetcher = BrowserFetcher(BROWSER_CONCURRENCY)
                    await self._browser_fetcher.start()
                    print(f"  🔄 Retrying BFS with browser rendering...")
                    link_crawler2 = LinkCrawler(
                        source_url=self.source_url,
                        scope_type=self.scope_type if self.scope_type != "none" else "all",
                        max_pages=self.max_pages,
                        max_depth=MAX_DEPTH,
                        concurrency=self.concurrency,
                        browser_fetcher=self._browser_fetcher,
                    )
                    sm_urls = await link_crawler2.crawl()
                    bfs_pdfs |= link_crawler2.discovered_pdfs
                    bfs_docs |= link_crawler2.discovered_docs
                    print(f"  ✅ Browser BFS complete: found {len(sm_urls)} page URLs")

                if bfs_pdfs or bfs_docs:
                    print(f"  📎 BFS discovered: {len(bfs_pdfs)} PDFs, {len(bfs_docs)} docs")

            # Filter pages by scope (if not "all" and not "none")
            # This determines which pages will actually be scraped
            if self.scope_type not in ("all", "none"):
                print(f"\n  🔍 Applying scope filter: '{self.scope_type}'")
                page_filter = build_scope_regex(self.source_url, self.scope_type)
                print(f"     Regex pattern: {page_filter.pattern}")
                sm_urls_filtered = [u for u in sm_urls if page_filter.match(u)]
                print(f"  ✅ Filtered to {len(sm_urls_filtered)} URLs matching scope '{self.scope_type}'")
                if len(sm_urls) - len(sm_urls_filtered) > 0:
                    print(f"  ⚠️  Excluded {len(sm_urls) - len(sm_urls_filtered)} URLs outside scope")
                    print(f"     Sample excluded URLs:")
                    excluded = [u for u in sm_urls if not page_filter.match(u)][:3]
                    for url in excluded:
                        print(f"       - {url}")
            else:
                sm_urls_filtered = sm_urls
                print(f"  ℹ️  No scope filter applied (scope_type={self.scope_type})")

            # Cap to max_pages
            scrape_urls = sm_urls_filtered[:self.max_pages]
            if len(sm_urls_filtered) > self.max_pages:
                print(f"  ⚠️  Capped to {self.max_pages} pages (found {len(sm_urls_filtered)} total)")
            
            if self.scope_type == "none":
                print(f"  ℹ️  Markdown: SKIPPED (scope_type=none)")
                print(f"  📄 Pages available for document discovery: {len(sm_urls)}")
            else:
                print(f"  📝 Will scrape {len(scrape_urls)} pages to markdown")

            # ---- Phase 1.5: DOCUMENT DISCOVERY (PDF + docs) ----
            discovered_pdfs: Set[str] = set()
            discovered_docs: Set[str] = set()
            skip_pdf = self.pdf_scope == "none"
            skip_doc = self.doc_scope == "none"

            # Merge any PDFs/docs found during BFS link discovery
            if not skip_pdf and bfs_pdfs:
                discovered_pdfs.update(bfs_pdfs)
            if not skip_doc and bfs_docs:
                discovered_docs.update(bfs_docs)

            if skip_pdf and skip_doc:
                print(f"\n[PHASE 1.5] Document Discovery — SKIPPED (pdf_scope=none, doc_scope=none)")
                print("-" * 40)
            elif self._browser_fetcher:
                # When browser is active, skip page scanning — the phase 2 scraper
                # discovers more PDFs/docs during scraping. BFS-found docs are already merged above.
                print(f"\n[PHASE 1.5] Document Discovery — SKIPPED (browser mode: PDFs/docs found during BFS + scraping)")
                print("-" * 40)
                if discovered_pdfs or discovered_docs:
                    print(f"  BFS found: {len(discovered_pdfs)} PDFs, {len(discovered_docs)} docs (queued for download)")
                if self._browser_fetcher.cache_size:
                    print(f"  HTML cache: {self._browser_fetcher.cache_size} pages (reused in phase 2)")
            else:
                self.storage.write_status(
                    self.source_url, STATUS_RUNNING, PHASE_PDF_DISCOVERY,
                    started_at=self.started_at,
                )
                # Determine which file types to scan for
                file_types: Set[str] = set()
                if not skip_pdf:
                    file_types.add("pdf")
                if not skip_doc:
                    file_types.add("doc")

                # Use the broadest scope between pdf_scope and doc_scope
                discovery_scope = self.pdf_scope if not skip_pdf else self.doc_scope
                print(f"\n[PHASE 1.5] Document Discovery (lightweight HTTP scan)")
                print("-" * 40)
                if skip_pdf:
                    print(f"  PDFs: SKIPPED (pdf_scope=none)")
                if skip_doc:
                    print(f"  Docs: SKIPPED (doc_scope=none)")

                # Scan ALL sitemap URLs for documents
                doc_disc = PDFDiscovery(
                    self.source_url, sm_urls,
                    scope_type=discovery_scope,
                    file_types=file_types,
                    browser_fetcher=self._browser_fetcher,
                )
                disc_result = await doc_disc.discover()
                discovered_pdfs = disc_result.get("pdf", set())
                discovered_docs = disc_result.get("doc", set())

            # ---- Phase 2: SCRAPING + DOWNLOADS (in parallel) ----
            self.storage.write_status(
                self.source_url, STATUS_RUNNING, PHASE_SCRAPING,
                started_at=self.started_at,
            )

            scraper = None
            extra_pdfs: Set[str] = set()
            extra_docs: Set[str] = set()

            if self.scope_type == "none":
                # No markdown saved, but still scrape pages for PDF/doc link discovery
                print(f"\n[PHASE 2] Scraping (no markdown) + Downloads")
                print("-" * 40)
                print(f"  Markdown: SKIPPED (scope_type=none)")

                # Run scraper with save_markdown=False to discover additional PDF/doc links
                scraper = LightweightScraper(
                    urls=scrape_urls,
                    storage=self.storage,
                    concurrency=self.concurrency,
                    scope_name="all",
                    include_images=False,
                    save_markdown=False,
                    browser_fetcher=self._browser_fetcher,
                )

                parallel_tasks = [scraper.run()]
                if not skip_pdf and discovered_pdfs:
                    parallel_tasks.append(self._download_all_pdfs(discovered_pdfs))
                if not skip_doc and discovered_docs:
                    parallel_tasks.append(self._download_all_docs(discovered_docs))

                parts = [f"scanning {len(scrape_urls)} pages for links"]
                if not skip_pdf and discovered_pdfs:
                    parts.append(f"{len(discovered_pdfs)} PDFs")
                if not skip_doc and discovered_docs:
                    parts.append(f"{len(discovered_docs)} docs")
                print(f"  Launching: {' + '.join(parts)}")
                await asyncio.gather(*parallel_tasks)
            else:
                print(f"\n[PHASE 2] Scraping + Downloads (in parallel)")
                print("-" * 40)

                scraper = LightweightScraper(
                    urls=scrape_urls,
                    storage=self.storage,
                    concurrency=self.concurrency,
                    scope_name="all",
                    include_images=self.include_images,
                    browser_fetcher=self._browser_fetcher,
                )

                # Build parallel tasks
                parallel_tasks = [scraper.run()]
                if not skip_pdf and discovered_pdfs:
                    parallel_tasks.append(self._download_all_pdfs(discovered_pdfs))
                if not skip_doc and discovered_docs:
                    parallel_tasks.append(self._download_all_docs(discovered_docs))

                parts = [f"{len(scrape_urls)} pages"]
                if not skip_pdf:
                    parts.append(f"{len(discovered_pdfs)} PDFs")
                if not skip_doc:
                    parts.append(f"{len(discovered_docs)} docs")
                print(f"  Launching: {' + '.join(parts)}")
                await asyncio.gather(*parallel_tasks)

            # ---- Phase 2.5: EXTRA DOWNLOADS found during scraping ----
            if scraper is not None:
                if not skip_pdf:
                    extra_pdfs = scraper.discovered_pdfs - discovered_pdfs - self._downloaded_urls
                    if extra_pdfs:
                        print(f"\n[PHASE 2.5] Downloading {len(extra_pdfs)} additional PDFs found during scraping")
                        print("-" * 40)
                        await self._download_all_pdfs(extra_pdfs)

                if not skip_doc:
                    extra_docs = scraper.discovered_docs - discovered_docs - self._downloaded_doc_urls
                    if extra_docs:
                        print(f"\n[PHASE 2.5] Downloading {len(extra_docs)} additional docs found during scraping")
                        print("-" * 40)
                        await self._download_all_docs(extra_docs)

                # ---- Phase 2.6: IMAGE DOWNLOAD (if requested) ----
                if self.download_images and scraper.discovered_images:
                    print(f"\n[PHASE 2.6] Downloading {len(scraper.discovered_images)} images")
                    print("-" * 40)
                    await self._download_all_images(scraper.discovered_images)

            # Free browser HTML cache after scraping (no longer needed)
            if self._browser_fetcher:
                self._browser_fetcher.clear_cache()

            # ---- Phase 3: REPORTS ----
            self.storage.write_status(
                self.source_url, STATUS_RUNNING, PHASE_UPLOADING,
                started_at=self.started_at,
            )
            print(f"\n[PHASE 3] Reports & Manifest")
            print("-" * 40)

            scraper_results = scraper.results if scraper else []
            all_res = scraper_results + self._pdf_results + self._doc_results + self._image_results
            rows = [{
                "url": r.url, "scope": r.scope, "title": r.title,
                "summary": r.summary, "content_type": r.content_type,
                "word_count": r.word_count, "char_count": r.char_count,
                "price": r.price or "", "domain": r.domain,
                "crawled_at": r.crawled_at, "file_path": r.file_path,
            } for r in all_res]

            csv_path = self.storage.save_csv(rows, "crawl_report.csv")
            print(f"  CSV: {csv_path} ({len(rows)} rows)")

            self.storage.write_manifest(self.source_url)
            print(f"  Manifest: manifest.json ({len(self.storage._artifacts)} artifacts)")

            # Build summary
            completed_at = datetime.now(timezone.utc).isoformat()
            md_count = sum(1 for r in all_res if r.content_type == "markdown")
            pdf_count = sum(1 for r in all_res if r.content_type == "pdf")
            doc_count = sum(1 for r in all_res if r.content_type == "doc")
            image_count = sum(1 for r in all_res if r.content_type == "image")

            summary = {
                "jobId": self.job_id,
                "source_url": self.source_url,
                "page_scope": self.scope_type,
                "pdf_scope": self.pdf_scope,
                "doc_scope": self.doc_scope,
                "download_images": self.download_images,
                "use_browser": self.use_browser,
                "browser_activated": self._browser_fetcher is not None,
                "started_at": self.started_at,
                "completed_at": completed_at,
                "totals": {
                    "pages": len(all_res),
                    "markdown": md_count,
                    "pdfs": pdf_count,
                    "docs": doc_count,
                    "images": image_count,
                    "images_discovered": len(scraper.discovered_images) if scraper else 0,
                    "pdfs_discovered_phase1_5": len(discovered_pdfs),
                    "docs_discovered_phase1_5": len(discovered_docs),
                    "pdfs_discovered_during_scraping": len(scraper.discovered_pdfs) if scraper else 0,
                    "docs_discovered_during_scraping": len(scraper.discovered_docs) if scraper else 0,
                    "pdfs_extra_from_scraping": len(extra_pdfs),
                    "docs_extra_from_scraping": len(extra_docs),
                    "sitemap_urls": len(sm_urls),
                    "pages_scraped": len(scraper.visited) if scraper else 0,
                },
            }
            self.storage.save_text(
                "", "", "job_summary.json",
                json.dumps(summary, indent=2),
                content_type="application/json",
            )

            # ---- COMPLETED ----
            self.storage.write_status(
                self.source_url, STATUS_COMPLETED, PHASE_UPLOADING,
                started_at=self.started_at,
            )

            print("\n" + "=" * 70)
            print("  CRAWL COMPLETE")
            print("=" * 70)
            loc = f"s3://{S3_BUCKET}/jobs/{self.job_id}/" if USE_S3 else f"{self.output_dir}/{self.job_id}/"
            print(f"  Output:    {loc}")
            t = summary["totals"]
            print(f"  Markdown:  {t['markdown']} pages scraped")
            print(f"  PDFs:      {t['pdfs']} downloaded (of {t['pdfs_discovered_phase1_5']} discovered + {t['pdfs_extra_from_scraping']} from scraping)")
            print(f"  Docs:      {t['docs']} downloaded (of {t['docs_discovered_phase1_5']} discovered + {t['docs_extra_from_scraping']} from scraping)")
            print(f"  Images:    {t['images']} downloaded (of {t['images_discovered']} discovered)")
            print(f"  Total:     {t['pages']} artifacts")

            # Calculate duration
            start = datetime.fromisoformat(self.started_at)
            end = datetime.fromisoformat(completed_at)
            duration = (end - start).total_seconds()
            if self._browser_fetcher:
                print(f"  Browser:   activated (JS rendering)")
            print(f"  Duration:  {duration / 60:.1f} minutes")
            print("=" * 70)

            # Cleanup browser
            if self._browser_fetcher:
                await self._browser_fetcher.close()

            return summary

        except Exception as e:
            # Cleanup browser on failure
            if self._browser_fetcher:
                await self._browser_fetcher.close()
            self.storage.write_status(
                self.source_url, STATUS_FAILED, "ERROR",
                error=str(e), started_at=self.started_at,
            )
            print(f"\n  CRAWL FAILED: {e}")
            raise


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def parse_args():
    p = argparse.ArgumentParser(description="Lightweight web crawler")
    p.add_argument("--url", type=str, help="URL to crawl")
    p.add_argument("--config", type=str, help="YAML config file")
    p.add_argument("--job-id", type=str, default="")
    p.add_argument("--output", type=str, default="output")
    p.add_argument("--max-pages", type=int, default=500, help="Max pages to scrape")
    p.add_argument("--no-limit", action="store_true",
                    help="Scrape all sitemap pages (up to NO_LIMIT_MAX_PAGES, default 99999)")
    p.add_argument("--scope-type", type=str, default="all",
                    choices=["path", "host", "subdomains", "all", "none"],
                    help="Scope for page scraping ('none' to skip markdown, only download PDFs/docs)")
    p.add_argument("--pdf-scope", type=str, default="",
                    choices=["path", "host", "subdomains", "all", "none", ""],
                    help="Scope for PDF discovery (default: same as --scope-type, 'none' to skip PDFs)")
    p.add_argument("--doc-scope", type=str, default="",
                    choices=["path", "host", "subdomains", "all", "none", ""],
                    help="Scope for office doc discovery (default: same as --scope-type, 'none' to skip docs)")
    p.add_argument("--include-images", action="store_true", default=True,
                    help="Include image references inline in markdown (default: on)")
    p.add_argument("--no-images", action="store_true",
                    help="Exclude image references from markdown output")
    p.add_argument("--download-images", action="store_true",
                    help="Download images to S3/local storage (default: off)")
    p.add_argument("--use-browser", type=str, default="auto",
                    choices=["auto", "on", "off"],
                    help="Browser rendering: auto=detect JS sites, on=always, off=never (default: auto)")
    p.add_argument("--concurrency", type=int, default=0)
    return p.parse_args()


async def from_config(path: str, out: str, scope_type: str = "all", pdf_scope: str = "",
                      doc_scope: str = "", include_images: bool = True, download_images: bool = False,
                      use_browser: str = "auto"):
    with open(path) as f:
        cfg = yaml.safe_load(f)
    for job in cfg.get("crawl_jobs", []):
        c = CrawlOrchestrator(
            source_url=job["source_url"],
            job_id=job.get("name", ""),
            output_dir=out,
            max_pages=job.get("max_pages", 500),
            scope_type=job.get("scope_type", scope_type),
            pdf_scope=job.get("pdf_scope", pdf_scope),
            doc_scope=job.get("doc_scope", doc_scope),
            include_images=job.get("include_images", include_images),
            download_images=job.get("download_images", download_images),
            use_browser=job.get("use_browser", use_browser),
        )
        await c.run()


async def main():
    args = parse_args()

    url = args.url or SEED_URL
    job_id = args.job_id or JOB_ID
    cfg_path = args.config or os.getenv("CONFIG_PATH", "")
    scope_type = args.scope_type if args.scope_type != "all" else SCOPE_TYPE
    pdf_scope = args.pdf_scope or PDF_SCOPE  # Empty string = same as scope_type
    doc_scope = args.doc_scope or DOC_SCOPE  # Empty string = same as scope_type
    include_images = INCLUDE_IMAGES if not args.no_images else False
    download_images = args.download_images or DOWNLOAD_IMAGES
    use_browser = args.use_browser if args.use_browser != "auto" else USE_BROWSER
    no_limit = args.no_limit or os.getenv("NO_LIMIT", "false").lower() == "true"
    max_pages = NO_LIMIT_MAX_PAGES if no_limit else (args.max_pages if args.max_pages != 500 else MAX_PAGES)
    max_depth = NO_LIMIT_MAX_DEPTH if no_limit else MAX_DEPTH

    if url:
        await CrawlOrchestrator(
            source_url=url,
            job_id=job_id,
            output_dir=args.output,
            max_pages=max_pages,
            scope_type=scope_type,
            pdf_scope=pdf_scope,
            doc_scope=doc_scope,
            include_images=include_images,
            download_images=download_images,
            concurrency=args.concurrency,
            use_browser=use_browser,
            max_depth=max_depth,
        ).run()
    elif cfg_path and os.path.exists(cfg_path):
        await from_config(cfg_path, args.output, scope_type, pdf_scope, doc_scope, include_images, download_images, use_browser)
    elif os.path.exists("urls.yaml"):
        await from_config("urls.yaml", args.output, scope_type, pdf_scope, doc_scope, include_images, download_images, use_browser)
    else:
        print('Usage: python -m worker.main --url "https://example.com"')
        print('   or: SEED_URL="https://example.com" python -m worker.main')
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
