# Security Review

## Finding

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | `slzb-v3/features/voting/voting.js` | 194, 216-220 | The anonymous client creates and submits `voter_token`; because the client controls this value, changing it can bypass the intended one-vote-per-device uniqueness rule. | 9/10 |

**Impact:** The token is not publicly readable after the PROD-003 changes, but anonymous voters can choose a different token when submitting a vote. This weakens per-device duplicate prevention; it does not establish a person-level voting identity.

**Recommendation:** Treat the existing per-device limit as a best-effort control, or separately approve a server-verifiable voter identity design. No voting architecture change was made as part of this review.
