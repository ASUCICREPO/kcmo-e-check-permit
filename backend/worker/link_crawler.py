"""
Lightweight BFS link crawler using aiohttp.

Fallback for sites with no sitemap: starts from the seed URL, fetches HTML,
extracts <a href> links, filters by scope, and repeats level by level.

Uses the same aiohttp + concurrency patterns as pdf_discovery.py and
lightweight_scraper.py — no headless browser.
"""

import asyncio
import re
from typing import List, Set
from urllib.parse import urlparse, urlunparse, urljoin

import aiohttp

from .config import SKIP_EXT, SKIP_URL_PATTERNS, DOC_EXTENSIONS
from .scopes import build_scope_regex

# Extensions that indicate downloadable documents (captured during BFS)
_PDF_EXT = {".pdf"}
_DOC_EXT = set(DOC_EXTENSIONS)


class LinkCrawler:
    """BFS link crawler using lightweight HTTP requests."""

    def __init__(
        self,
        source_url: str,
        scope_type: str = "all",
        max_pages: int = 500,
        max_depth: int = 3,
        concurrency: int = 20,
        browser_fetcher=None,
    ):
        # Normalize: ensure path ends with / without mangling query params
        _p = urlparse(source_url)
        self.source_url = urlunparse(_p._replace(path=_p.path.rstrip("/") + "/"))
        self.scope_type = scope_type
        self.max_pages = max_pages
        self.max_depth = max_depth
        self.concurrency = concurrency
        self.browser_fetcher = browser_fetcher

        # Collect PDF/doc URLs discovered during BFS (not followed, but saved for download)
        self.discovered_pdfs: Set[str] = set()
        self.discovered_docs: Set[str] = set()

        # Build scope filter
        broadest = "subdomains" if scope_type in ("all", "none") else scope_type
        self._scope_filter = build_scope_regex(source_url, broadest)
        self._skip_patterns = [re.compile(p) for p in SKIP_URL_PATTERNS]

    def _is_valid_url(self, url: str) -> bool:
        """Check if URL should be followed."""
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https"):
            return False
        # Filter out Angular/Vue template syntax
        if "{{" in url or "}}" in url or "{%" in url or "%}" in url:
            return False
        path_lower = parsed.path.lower()
        if any(path_lower.endswith(ext) for ext in SKIP_EXT):
            return False
        if any(p.search(url) for p in self._skip_patterns):
            return False
        if not self._scope_filter.match(url):
            return False
        return True

    @staticmethod
    def _extract_links(html: str, base_url: str) -> Set[str]:
        """Extract all <a href> links from HTML, resolve to absolute URLs."""
        links: Set[str] = set()
        for m in re.findall(r'<a[^>]+href=["\']([^"\'#]+)', html, re.I):
            try:
                full = urljoin(base_url, m).split("#")[0]
                links.add(full)
            except Exception:
                pass
        return links

    async def _fetch_page(
        self,
        session: aiohttp.ClientSession,
        url: str,
        sem: asyncio.Semaphore,
    ) -> tuple:
        """Fetch a page and return (url, links) or (url, None) on failure."""
        # Use browser fetcher for JS-rendered sites
        if self.browser_fetcher:
            async with sem:
                html, browser_links = await self.browser_fetcher.fetch_with_links(url)
                # Merge crawl4ai's extracted links with our regex extraction
                all_links = browser_links
                if html:
                    all_links |= self._extract_links(html, url)
                return (url, all_links)

        for attempt in range(3):
            async with sem:
                try:
                    async with session.get(
                        url,
                        timeout=aiohttp.ClientTimeout(total=20),
                        ssl=False,
                        allow_redirects=True,
                    ) as resp:
                        if resp.status == 200:
                            ct = resp.headers.get("content-type", "")
                            if "text/html" not in ct:
                                return (url, set())
                            html = await resp.text()
                            return (url, self._extract_links(html, url))
                        if resp.status in (429, 503) and attempt < 2:
                            await asyncio.sleep(2 ** (attempt + 1))
                            continue
                        return (url, set())
                except Exception:
                    if attempt < 2:
                        await asyncio.sleep(1)
                        continue
            break
        return (url, set())

    async def crawl(self) -> List[str]:
        """BFS crawl starting from source_url. Returns list of discovered page URLs."""
        discovered: List[str] = []
        visited: Set[str] = set()
        queue: List[str] = [self.source_url]

        print(f"  🕷️  [LINK CRAWLER] Starting BFS from {self.source_url}")
        print(f"  📊 [LINK CRAWLER] Config:")
        print(f"     - Scope: {self.scope_type}")
        print(f"     - Max pages: {self.max_pages}")
        print(f"     - Max depth: {self.max_depth}")
        print(f"     - Concurrency: {self.concurrency}")
        print(f"     - Browser: {'enabled' if self.browser_fetcher else 'disabled (HTTP only)'}")
        print(f"  🎯 [LINK CRAWLER] Scope regex: {self._scope_filter.pattern}")

        sem = asyncio.Semaphore(self.concurrency)

        async with aiohttp.ClientSession() as session:
            for depth in range(self.max_depth + 1):
                if not queue or len(discovered) >= self.max_pages:
                    if not queue:
                        print(f"  ℹ️  [LINK CRAWLER] Queue empty at depth {depth}")
                    if len(discovered) >= self.max_pages:
                        print(f"  ⚠️  [LINK CRAWLER] Max pages ({self.max_pages}) reached at depth {depth}")
                    break

                # Dedup and cap the batch
                batch = []
                for u in queue:
                    if u not in visited and len(discovered) + len(batch) < self.max_pages:
                        batch.append(u)
                        visited.add(u)
                if not batch:
                    print(f"  ℹ️  [LINK CRAWLER] No new URLs to process at depth {depth}")
                    break

                print(f"  🔄 [LINK CRAWLER] Depth {depth}: fetching {len(batch)} pages...")

                # Fetch in chunks of 100
                next_queue: Set[str] = set()
                for i in range(0, len(batch), 100):
                    chunk = batch[i:i + 100]
                    results = await asyncio.gather(
                        *(self._fetch_page(session, u, sem) for u in chunk),
                        return_exceptions=True,
                    )
                    for r in results:
                        if isinstance(r, tuple):
                            url, links = r
                            discovered.append(url)
                            if links:
                                for link in links:
                                    # Capture PDF/doc links (not followed, but saved for download)
                                    if link.startswith("http"):
                                        path_lower = urlparse(link).path.lower()
                                        if any(path_lower.endswith(ext) for ext in _PDF_EXT):
                                            self.discovered_pdfs.add(link)
                                            continue
                                        if any(path_lower.endswith(ext) for ext in _DOC_EXT):
                                            self.discovered_docs.add(link)
                                            continue
                                    if link not in visited and self._is_valid_url(link):
                                        next_queue.add(link)

                queue = list(next_queue)
                doc_info = ""
                if self.discovered_pdfs or self.discovered_docs:
                    doc_info = f", {len(self.discovered_pdfs)} PDFs, {len(self.discovered_docs)} docs found"
                print(f"  ✅ [LINK CRAWLER] Depth {depth}: {len(discovered)} URLs discovered, {len(queue)} in next queue{doc_info}")

        doc_info = ""
        if self.discovered_pdfs or self.discovered_docs:
            doc_info = f" + {len(self.discovered_pdfs)} PDFs + {len(self.discovered_docs)} docs"
        print(f"  🎉 [LINK CRAWLER] Complete: {len(discovered)} URLs discovered via BFS{doc_info}")
        
        # Show sample of discovered URLs
        if discovered:
            print(f"  📄 Sample discovered URLs:")
            for url in discovered[:5]:
                print(f"     - {url}")
            if len(discovered) > 5:
                print(f"     ... and {len(discovered) - 5} more")
        
        return discovered[:self.max_pages]
