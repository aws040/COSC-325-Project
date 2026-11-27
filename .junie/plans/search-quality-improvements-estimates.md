---
sessionId: session-261118-185607-13er
---

# Estimates Summary

### 3 Improvements — Time and Complexity Estimates

| # | Improvement | Time | Complexity | Files Modified |
|---|---|---|---|---|
| 1 | Domain Allowlisting | 2–3 hours | Low | `search.py`, `config.py` |
| 2 | Fuzzy `should_search()` | 1–2 hours | Low | `search.py` |
| 3 | Prompt Tuning | 30min–1hour | Very Low | `prompts.py` |

**Total estimated time:** 3.5–6 hours

### Implementation Order
1. **Prompt Tuning** — quickest win, no risk
2. **Fuzzy `should_search()`** — low effort, immediate benefit
3. **Domain Allowlisting** — moderate effort, good risk reduction

Excluded: Semantic Relevance (too complex) and Content Safety Filter (too much work for timeline).

# Delivery Steps

### * Step 1: Await user decision on which improvements to implement
Waiting for the user to review the estimates and decide which of the 5 improvements to proceed with, and in what order.