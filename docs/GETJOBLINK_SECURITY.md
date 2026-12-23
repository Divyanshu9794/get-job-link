# GetJobLink 2.0 — Security Audit & Recommendations

**Date:** 2026-12-23  
**Phase:** Phase 0 (Audit)

---

## 1. Strengths (Already Implemented)

- **Admin Authorization:** `firestore.rules` and `storage.rules` restrict admin writes to verified admin emails (`isAdmin()`). Cloud Functions verify Firebase Auth ID tokens (401/403).
- **Candidate Data Isolation:** `users/{userId}` and subcollections (`savedJobs`, `atsHistory`, `resumes`, `alerts`, `preferences`, `jobFitAnalyses`, `skillRoadmaps`, `applicationTracker`) enforce `isOwner(userId) || isAdmin()`.
- **Resume File Security:** Storage rules enforce owner/admin access, `< 5MB` size limit, and allowed document MIME types (`pdf`, `doc`, `docx`, `octet-stream`).
- **Analytics Privacy:** Consent Mode v2 denies analytics/ads storage by default until granted. Admin sessions and `/admin` routes are excluded from GA4 tracking. No PII/resume contents are sent to GA4.
- **Unsubscribe Security:** HMAC-signed unsubscribe tokens prevent unauthorized unsubscribes.

---

## 2. Findings & Hardening Backlog (Do Not Weaken Rules)

| Severity | Finding | Recommendation |
|---|---|---|
| **Medium** | `newsletter_subscribers/{subscriberId}` allows `create, update: if true` | Add schema validation (email string format, bounded payload size, prevent arbitrary status tampering) in a dedicated rule update with emulator tests before deploying |
| **Medium** | `site_page_analytics/{pageId}` allows `create, update: if true` | Restrict updates to increment-only numeric counters or move to server-side batched aggregation |
| **Low** | `functions/service-account.json` present locally | Ensure it remains strictly in `.gitignore` and is never committed or bundled into `dist/` |
| **Low** | `isAdmin()` uses hardcoded email checks in rules | Consider Firebase Custom Claims (`request.auth.token.admin == true`) in a future auth upgrade while maintaining backward compatibility |

*Note: No production security rules or Firebase deployments are performed without explicit user approval.*
