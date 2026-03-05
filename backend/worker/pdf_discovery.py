"""
Lightweight document discovery phase.

Scans all sitemap URLs (plus the seed URL) with simple aiohttp HTTP requests
(no headless browser) to extract PDF and office document links from HTML.
This is Phase 1.5 — runs after sitemap discovery but before scraping,
ensuring ALL document URLs are found.

Scope-aware: uses the same scope regex logic as the page crawl so that
subdomain documents are captured when scope_type includes "subdomains".
"""

import asyncio
import re
from typing import Dict, List, Optional, Set
from urllib.parse import urlparse, urljoin

import aiohttp

from .config import PDF_DISCOVERY_CONCURRENCY, DOC_EXTENSIONS
from .scopes import build_scope_regex


class PDFDiscovery:
    """Discovers PDF and office document URLs by scanning pages with lightweight HTTP requests."""

    def __init__(
        self,
        source_url: str,
        sitemap_urls: List[str],
        scope_type: str = "all",
        concurrency: int = 0,
        file_types: Set[str] = None,  # {"pdf"} and/or {"doc"} — which types to look for
        browser_fetcher=None,
    ):
        self.source_url = source_url
        self.sitemap_urls = sitemap_urls
        self.scope_type = scope_type
        self.concurrency = concurrency or PDF_DISCOVERY_CONCURRENCY
        self.file_types = file_types or {"pdf"}
        self.browser_fetcher = browser_fetcher

        # Build scope filter — use the broadest scope requested.
        # For "all" (path+host+subdomains), use "subdomains" to catch everything.
        # For a single scope, use that scope's regex.
        broadest = "subdomains" if scope_type == "all" else scope_type
        self._scope_filter = build_scope_regex(source_url, broadest)
        self._source_domain = urlparse(source_url).netloc.lower()

        # Build doc extensions regex pattern
        escaped = [re.escape(ext) for ext in DOC_EXTENSIONS]
        self._doc_ext_pattern = "|".join(escaped)  # e.g. "\.doc|\.docx|\.pptx|..."

    @staticmethod
    def _extract_pdf_links(html: str, base_url: str) -> Set[str]:
        """Extract PDF URLs from HTML using href, src, data-href, data-url attributes."""
        pdfs: Set[str] = set()

        # Standard href links ending in .pdf
        for m in re.findall(r'href=["\']([^"\'#]*\.pdf[^"\'#]*)', html, re.I):
            try:
                full = urljoin(base_url, m).split("#")[0]
                pdfs.add(full)
            except Exception:
                pass

        # PDF links in src, data-href, data-url attributes
        for m in re.findall(
            r'(?:src|data-href|data-url)=["\']([^"\'#]*\.pdf[^"\'#]*)',
            html,
            re.I,
        ):
            try:
                pdfs.add(urljoin(base_url, m).split("#")[0])
            except Exception:
                pass

        return pdfs

    def _extract_doc_links(self, html: str, base_url: str) -> Set[str]:
        """Extract office document URLs (.doc, .docx, .pptx, .xlsx, etc.) from HTML."""
        docs: Set[str] = set()
        pattern = rf'href=["\']([^"\'#]*(?:{self._doc_ext_pattern})[^"\'#]*)'
        for m in re.findall(pattern, html, re.I):
            try:
                full = urljoin(base_url, m).split("#")[0]
                docs.add(full)
            except Exception:
                pass
        pattern2 = rf'(?:src|data-href|data-url)=["\']([^"\'#]*(?:{self._doc_ext_pattern})[^"\'#]*)'
        for m in re.findall(pattern2, html, re.I):
            try:
                docs.add(urljoin(base_url, m).split("#")[0])
            except Exception:
                pass
        return docs

    async def _scan_page(
        self,
        session: aiohttp.ClientSession,
        url: str,
        sem: asyncio.Semaphore,
    ) -> Dict[str, Set[str]]:
        """Fetch a single page and extract document links, with retry on 429/503."""
        # Use browser fetcher for JS-rendered sites
        if self.browser_fetcher:
            async with sem:
                html = await self.browser_fetcher.fetch(url)
                if html:
                    result: Dict[str, Set[str]] = {}
                    if "pdf" in self.file_types:
                        result["pdf"] = self._extract_pdf_links(html, url)
                    if "doc" in self.file_types:
                        result["doc"] = self._extract_doc_links(html, url)
                    return result
                return {}

        for attempt in range(3):
            async with sem:
                try:
                    async with session.get(
                        url,
                        timeout=aiohttp.ClientTimeout(total=20),
                        ssl=False,
                    ) as resp:
                        if resp.status == 200:
                            html = await resp.text()
                            result: Dict[str, Set[str]] = {}
                            if "pdf" in self.file_types:
                                result["pdf"] = self._extract_pdf_links(html, url)
                            if "doc" in self.file_types:
                                result["doc"] = self._extract_doc_links(html, url)
                            return result
                        if resp.status in (429, 503) and attempt < 2:
                            await asyncio.sleep(2 ** (attempt + 1))
                            continue
                except Exception:
                    if attempt < 2:
                        await asyncio.sleep(1)
                        continue
            break
        return {}

    def _is_in_scope(self, url: str) -> bool:
        """Check if a PDF URL matches the configured scope (domain/subdomain aware)."""
        return bool(self._scope_filter.match(url))

    async def discover(self) -> Dict[str, Set[str]]:
        """Scan all sitemap URLs (+ seed) and return discovered document URLs in scope.

        Returns: {"pdf": set(...), "doc": set(...)} depending on file_types requested.
        """
        # Always include the seed URL even if sitemap is empty or doesn't list it
        urls = list(dict.fromkeys([self.source_url] + list(self.sitemap_urls)))
        if not urls:
            return {ft: set() for ft in self.file_types}

        types_label = " + ".join(sorted(self.file_types)).upper()
        print(f"  [DOC DISCOVERY] Scanning {len(urls)} pages for {types_label} links...")
        print(f"  [DOC DISCOVERY] Scope filter: {self._scope_filter.pattern}")
        sem = asyncio.Semaphore(self.concurrency)
        all_found: Dict[str, Set[str]] = {ft: set() for ft in self.file_types}
        succeeded_urls: Set[str] = set()

        async with aiohttp.ClientSession() as session:
            for i in range(0, len(urls), 100):
                batch = urls[i : i + 100]
                results = await asyncio.gather(
                    *(self._scan_page(session, u, sem) for u in batch),
                    return_exceptions=True,
                )
                for url, r in zip(batch, results):
                    if isinstance(r, dict):
                        for ft, found_urls in r.items():
                            if found_urls:
                                all_found[ft].update(found_urls)
                        succeeded_urls.add(url)
                counts = ", ".join(f"{len(all_found[ft])} {ft.upper()}s" for ft in sorted(all_found))
                print(
                    f"  [DOC DISCOVERY] Scanned {min(i + 100, len(urls))}/{len(urls)} "
                    f"pages... ({counts} so far)"
                )

            # Retry failed URLs with lower concurrency
            failed = [u for u in urls if u not in succeeded_urls]
            if failed:
                print(f"  [DOC DISCOVERY] Retrying {len(failed)} failed pages...")
                retry_sem = asyncio.Semaphore(10)
                for i in range(0, len(failed), 50):
                    batch = failed[i : i + 50]
                    results = await asyncio.gather(
                        *(self._scan_page(session, u, retry_sem) for u in batch),
                        return_exceptions=True,
                    )
                    for r in results:
                        if isinstance(r, dict):
                            for ft, found_urls in r.items():
                                if found_urls:
                                    all_found[ft].update(found_urls)

        # Filter using scope regex instead of exact domain match
        result: Dict[str, Set[str]] = {}
        for ft in self.file_types:
            in_scope = {u for u in all_found[ft] if self._is_in_scope(u)}
            out_of_scope = len(all_found[ft]) - len(in_scope)
            print(f"  [DOC DISCOVERY] {ft.upper()}: {len(in_scope)} in scope ({self.scope_type})")
            if out_of_scope:
                print(f"  [DOC DISCOVERY] {ft.upper()}: Skipped {out_of_scope} out-of-scope")
            result[ft] = in_scope

        return result
