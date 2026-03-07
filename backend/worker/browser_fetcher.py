"""
Browser-based page fetcher using crawl4ai.

Provides JavaScript rendering for SPA sites that return empty HTML
with plain HTTP requests. Uses CrawlerRunConfig for proper page
rendering with networkidle waiting and auto-scrolling.

Key features:
  - Waits for networkidle (all async JS finished loading)
  - Auto-scrolls the page to trigger lazy-loaded content
  - Extracts links via crawl4ai's built-in extraction (captures JS-generated nav)
  - HTML cache: pages rendered once in BFS are reused in later phases (0s instead of 8s)
  - Semaphore-based concurrency control for browser tabs
"""

import asyncio
from typing import Dict, Optional, Set, Tuple


class BrowserFetcher:
    """Manages a shared headless browser for JS-rendered page fetching."""

    def __init__(self, concurrency: int = 3):
        self._sem = asyncio.Semaphore(concurrency)
        self._crawler = None
        self._run_config = None
        self._bfs_config = None
        # Cache: URL → rendered HTML. Populated during BFS, reused in phases 1.5/2.
        self._html_cache: Dict[str, str] = {}

    @property
    def cache_size(self) -> int:
        return len(self._html_cache)

    async def start(self):
        """Launch the headless browser via crawl4ai."""
        from crawl4ai import AsyncWebCrawler

        # Try new API (BrowserConfig) first, fall back to direct params
        try:
            from crawl4ai import BrowserConfig
            browser_config = BrowserConfig(headless=True, verbose=False)
            self._crawler = AsyncWebCrawler(config=browser_config)
        except (ImportError, TypeError):
            self._crawler = AsyncWebCrawler(headless=True, verbose=False)

        try:
            await self._crawler.__aenter__()
        except Exception as e:
            error_msg = str(e)
            if "Executable doesn't exist" in error_msg or "chromium" in error_msg.lower():
                print(f"  [BROWSER] ERROR: Chromium browser not installed")
                print(f"  [BROWSER] Please run: playwright install chromium")
                print(f"  [BROWSER] Falling back to HTTP-only mode")
                self._crawler = None
                return
            raise

        # Two configs: fast BFS (link discovery) and full scrape (content extraction)
        try:
            from crawl4ai import CrawlerRunConfig

            # Fast config for BFS link discovery: no scroll, short delay
            # Nav links are in sidebar/header — no need to scroll for lazy content
            self._bfs_config = CrawlerRunConfig(
                wait_until="networkidle",
                page_timeout=30000,
                delay_before_return_html=1.0,
                scan_full_page=False,
            )

            # Full config for content scraping: scroll + moderate delay
            self._run_config = CrawlerRunConfig(
                wait_until="networkidle",
                page_timeout=30000,
                delay_before_return_html=1.5,
                scan_full_page=True,
            )
        except (ImportError, TypeError):
            self._bfs_config = None
            self._run_config = None

        mode = "networkidle+dual-config" if self._run_config else "basic"
        print(f"  [BROWSER] Headless browser launched ({mode}, max {self._sem._value} concurrent tabs)")

    async def _run(self, url: str, use_bfs_config: bool = False):
        """Run crawl4ai on a URL and return the raw result object."""
        config = None
        if use_bfs_config and self._bfs_config:
            config = self._bfs_config
        elif self._run_config:
            config = self._run_config
        if config:
            return await self._crawler.arun(url=url, config=config)
        return await self._crawler.arun(url=url)

    def _normalize_key(self, url: str) -> str:
        """Normalize URL for cache lookup (lowercase, strip trailing slash)."""
        return url.lower().rstrip("/")

    async def fetch(self, url: str) -> Optional[str]:
        """Fetch a URL with full JavaScript rendering.

        Returns cached HTML if available, otherwise renders with browser.
        """
        if not self._crawler:
            return None
        
        # Validate URL - skip template syntax
        if "{{" in url or "}}" in url or "{%" in url or "%}" in url:
            print(f"  [BROWSER] Skipping invalid URL with template syntax: {url[:80]}")
            return None

        # Check cache first
        key = self._normalize_key(url)
        if key in self._html_cache:
            return self._html_cache[key]

        async with self._sem:
            try:
                result = await self._run(url)
                if result and result.html:
                    self._html_cache[key] = result.html
                    return result.html
                return None
            except Exception as e:
                print(f"  [BROWSER] Error {url[:60]}: {e}")
                return None

    async def fetch_with_links(self, url: str) -> Tuple[Optional[str], Set[str]]:
        """Fetch a URL and return (rendered_html, set_of_discovered_link_urls).

        Uses crawl4ai's built-in link extraction which captures JS-generated
        navigation that regex-based extraction misses.
        Uses fast BFS config (no scroll, short delay) since we only need links.
        Stores HTML in cache for reuse by later phases.
        """
        if not self._crawler:
            return (None, set())
        
        # Validate URL - skip template syntax
        if "{{" in url or "}}" in url or "{%" in url or "%}" in url:
            print(f"  [BROWSER] Skipping invalid URL with template syntax: {url[:80]}")
            return (None, set())

        async with self._sem:
            try:
                result = await self._run(url, use_bfs_config=True)
                html = result.html if result and result.html else None
                links: Set[str] = set()

                # Cache the HTML for reuse in phases 1.5/2
                if html:
                    key = self._normalize_key(url)
                    self._html_cache[key] = html

                # Extract links from crawl4ai's result.links
                if result and hasattr(result, "links") and result.links:
                    for link_type in ("internal", "external"):
                        for link_info in result.links.get(link_type, []):
                            href = ""
                            if isinstance(link_info, dict):
                                href = link_info.get("href", "")
                            elif isinstance(link_info, str):
                                href = link_info
                            # Filter out template syntax
                            if href and href.startswith("http") and "{{" not in href and "}}" not in href:
                                links.add(href.split("#")[0])

                if links:
                    print(f"  [BROWSER] {url[:60]} → {len(links)} links extracted")

                return (html, links)
            except Exception as e:
                print(f"  [BROWSER] Error {url[:60]}: {e}")
                return (None, set())

    def clear_cache(self):
        """Free cached HTML memory."""
        count = len(self._html_cache)
        self._html_cache.clear()
        if count:
            print(f"  [BROWSER] Cache cleared ({count} pages)")

    async def close(self):
        """Shutdown the browser and free cache."""
        self._html_cache.clear()
        if self._crawler:
            try:
                await self._crawler.__aexit__(None, None, None)
            except Exception:
                pass
            self._crawler = None
            print(f"  [BROWSER] Browser closed")
