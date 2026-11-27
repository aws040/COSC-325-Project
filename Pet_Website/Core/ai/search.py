"""Free web search via DuckDuckGo (ddgs library).

Fetches short snippets and URLs so the AI assistant can ground its answers in
real-world information and cite its sources.  No API key is required.
"""
from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from typing import Optional
from urllib.parse import urlparse

log = logging.getLogger(__name__)

MAX_RESULTS = 5          # how many search results to fetch
MAX_SNIPPET_CHARS = 600  # truncate long snippets

# Fetch a larger pool so we can re-rank by domain trust and still return MAX_RESULTS
_SEARCH_POOL_SIZE = 15


@dataclass(frozen=True)
class SearchResult:
    """One hit from a web search."""
    title: str
    url: str
    snippet: str


def _is_trusted_domain(url: str) -> bool:
    """Check whether the domain of *url* is in the trusted domains list."""
    from ..config import settings

    parsed = urlparse(url)
    domain = parsed.hostname or ""
    if not domain:
        return False
    domain = domain.lower()
    for trusted in settings.trusted_search_domains:
        # Match exact domain or suffix (e.g., ".edu" matches "mit.edu")
        if trusted.startswith("."):
            if domain.endswith(trusted):
                return True
        else:
            if domain == trusted or domain.endswith("." + trusted):
                return True
    return False


def _rank_results_by_trust(results: list[SearchResult]) -> list[SearchResult]:
    """Re-rank *results* so trusted-domain hits appear first.

    Preserves the original relative order within each trust group (stable sort).
    """
    return sorted(results, key=lambda r: not _is_trusted_domain(r.url))


def search(query: str, max_results: int = MAX_RESULTS) -> list[SearchResult]:
    """Return a list of search results for *query*.

    Results are re-ranked so that trusted veterinary and educational domains
    appear first.  Returns an empty list when the search fails or the library
    is unavailable, so the assistant can still answer from its own knowledge.
    """
    try:
        from ddgs import DDGS
    except ImportError:
        log.warning("ddgs library not installed — web search disabled")
        return []

    if not query or len(query.strip()) < 3:
        return []

    results: list[SearchResult] = []
    try:
        ddgs = DDGS()
        # Fetch a larger pool so we can re-rank and still return max_results
        pool_size = _SEARCH_POOL_SIZE
        for hit in ddgs.text(query, max_results=pool_size, backend="api"):
            url = hit.get("href", "")
            if not url:
                continue
            title = hit.get("title", "") or "Untitled"
            snippet = hit.get("body", "") or ""
            if len(snippet) > MAX_SNIPPET_CHARS:
                snippet = snippet[: MAX_SNIPPET_CHARS - 1].rstrip() + "…"
            results.append(SearchResult(title=title, url=url, snippet=snippet))
    except Exception:
        log.exception("Search failed for query: %s", query)
        return []

    # Re-rank: trusted domains first, then take the top max_results
    results = _rank_results_by_trust(results)[:max_results]

    log.info("Search returned %d results for: %s", len(results), query)
    return results


def format_search_context(results: list[SearchResult]) -> Optional[str]:
    """Turn search results into a text block the AI can read.

    Returns `None` when there are no results (so the prompt stays clean).
    """
    if not results:
        return None

    lines = [
        "<search_results>",
        "The following web search results may help answer the question. "
        "Use them to support your answer and cite the URLs you reference.",
        "",
    ]
    for i, r in enumerate(results, 1):
        lines.append(f"[{i}] {r.title}")
        lines.append(f"    URL: {r.url}")
        snippet = r.snippet
        if len(snippet) > MAX_SNIPPET_CHARS:
            snippet = snippet[: MAX_SNIPPET_CHARS - 1].rstrip() + "…"
        lines.append(f"    Snippet: {snippet}")
        lines.append("")
    lines.append("</search_results>")
    return "\n".join(lines)


def should_search(question: str, pet_context: str) -> bool:
    """Decide whether a web search is useful for this question.

    Skip the search when the question can be answered entirely from the pet's
    own profile data (e.g., "What is my pet's weight?").
    Uses regex patterns to match a wider variety of question phrasings.
    """
    lower = question.lower().strip().rstrip("?.!")

    # Patterns that match questions about the user's own pet's profile data.
    # Each pattern uses flexible matching to catch variations in phrasing.
    # Group 1: possessive forms (my pet's, my dog's, my cat's, etc.)
    # Group 2: profile fields (weight, name, age, breed, allergies, etc.)
    profile_only_regexes = [
        # "What is my pet's weight?", "How much does my dog weigh?", "Tell me my cat's name"
        re.compile(
            r"(?:what\s+(?:is|are|was|were)|how\s+(?:old|much|many))\s+"
            r"(?:.*?\s+)?my\s+(?:pet|dog|cat|bird|rabbit|hamster|guinea\s+pig|reptile|lizard|snake|turtle|fish)(?:['’]s)?\s+"
            r"(?:name|weight|age|breed|color|gender|sex|birthday|birth\s+date|species|)"
            r"(?:\s+(?:is|are|was|were|do|does|did|has|have|had|weigh|old|called|named|)?)"
        ),
        # "My pet's weight", "What's my dog's breed?", "My cat's allergies"
        re.compile(
            r"(?:what['’]?\s+|how\s+old\s+)?my\s+"
            r"(?:pet|dog|cat|bird|rabbit|hamster|guinea\s+pig|reptile|lizard|snake|turtle|fish)(?:['’]s)?\s+"
            r"(?:name|weight|age|breed|color|gender|sex|birthday|birth\s+date|species|)"
        ),
        # "What are my pet's allergies?", "What medications is my dog on?"
        re.compile(
            r"what\s+(?:is|are|was|were)\s+(?:.*?\s+)?my\s+"
            r"(?:pet|dog|cat|bird|rabbit|hamster|guinea\s+pig|reptile|lizard|snake|turtle|fish)(?:['’]s)?\s+"
            r"(?:allerg(?:y|ies)|medic(?:ation|ations)|diet|food|health\s+history|vaccin(?:ation|es)|)"
        ),
        # "My pet's allergies", "My dog's medications", "My cat's diet"
        re.compile(
            r"my\s+(?:pet|dog|cat|bird|rabbit|hamster|guinea\s+pig|reptile|lizard|snake|turtle|fish)(?:['’]s)?\s+"
            r"(?:allerg(?:y|ies)|medic(?:ation|ations)|diet|food|health\s+history|vaccin(?:ation|es)|)"
        ),
        # "How old is my pet?", "How much does my dog weigh?"
        re.compile(
            r"how\s+old\s+(?:is|was|are|were)\s+(?:.*?\s+)?my\s+(?:pet|dog|cat|bird|rabbit|hamster|)"
        ),
        re.compile(
            r"how\s+much\s+(?:does|do|did|is|was)\s+(?:.*?\s+)?my\s+(?:pet|dog|cat|bird|rabbit|hamster|)\s+weigh"
        ),
        # "Tell me about my pet's...", "Show me my dog's..."
        re.compile(
            r"(?:tell\s+me|show\s+me|list|what\s+(?:is|are))\s+(?:.*?\s+)?my\s+"
            r"(?:pet|dog|cat|bird|rabbit|hamster|guinea\s+pig|reptile|lizard|snake|turtle|fish|)\s+"
            r"(?:allerg(?:y|ies)|medic(?:ation|ations)|diet|health\s+history|vaccin(?:ation|es)|)"
        ),
    ]

    for pattern in profile_only_regexes:
        if pattern.search(lower):
            return False
    return True
