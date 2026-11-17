"""Free web search via DuckDuckGo (ddgs library).

Fetches short snippets and URLs so the AI assistant can ground its answers in
real-world information and cite its sources.  No API key is required.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Optional

log = logging.getLogger(__name__)

MAX_RESULTS = 5          # how many search results to fetch
MAX_SNIPPET_CHARS = 600  # truncate long snippets


@dataclass(frozen=True)
class SearchResult:
    """One hit from a web search."""
    title: str
    url: str
    snippet: str


def search(query: str, max_results: int = MAX_RESULTS) -> list[SearchResult]:
    """Return a list of search results for *query*.

    Returns an empty list when the search fails or the library is unavailable,
    so the assistant can still answer from its own knowledge.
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
        for hit in ddgs.text(query, max_results=max_results, backend="api"):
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
    """
    # Keywords that suggest the answer is in the pet profile, not the web.
    # Match only when the question is specifically about the user's own pet data.
    lower = question.lower().strip().rstrip("?.!")
    profile_only_patterns = (
        "what is my pet's weight",
        "what's my pet's weight",
        "my pet's weight",
        "what is my pet's name",
        "what's my pet's name",
        "my pet's name",
        "what is my pet's age",
        "what's my pet's age",
        "my pet's age",
        "how old is my pet",
        "what is my pet's breed",
        "what's my pet's breed",
        "my pet's breed",
        "what are my pet's allergies",
        "what's my pet's allergies",
        "my pet's allergies",
        "what is my pet's medication",
        "what's my pet's medication",
        "my pet's medication",
        "what is my pet's diet",
        "what's my pet's diet",
        "my pet's diet",
        "what is my pet's health history",
        "what's my pet's health history",
        "my pet's health history",
        "what is my pet's birthday",
        "what's my pet's birthday",
        "my pet's birthday",
    )
    for pattern in profile_only_patterns:
        if lower == pattern or lower.startswith(pattern + " "):
            return False
    return True
