# GetJobLink 2.0 — Database & Firestore Schema

**Database:** Cloud Firestore (`get-job-link`)  
**Storage:** Firebase Storage (`get-job-link.firebasestorage.app`)

---

## 1. Existing Firestore Collections (Preserved)

| Collection | Access Pattern | Purpose |
|---|---|---|
| `jobs/{jobId}` | Public read; Admin write | Published active/expired tech job listings |
| `users/{userId}` | Owner / Admin read & write | Candidate profile document |
| `users/{userId}/savedJobs/{jobId}` | Owner / Admin | Saved job bookmarks |
| `users/{userId}/atsHistory/{evalId}` | Owner / Admin | ATS evaluation logs |
| `users/{userId}/resumes/{resumeId}` | Owner / Admin | Resume metadata (actual files in Storage `/resumes/{uid}/`) |
| `users/{userId}/alerts/{alertId}` | Owner / Admin | Smart job alert rules |
| `users/{userId}/preferences/{prefId}` | Owner / Admin | Role/skill/location/work-mode preferences |
| `users/{userId}/passport/{passportId}` | Public if `isPublic == true`; Owner/Admin write | Candidate professional passport |
| `users/{userId}/projects/{projectId}` | Public read; Owner/Admin write | Project proof items |
| `users/{userId}/missions/{missionId}` | Owner / Admin | Career missions & streaks |
| `users/{userId}/jobFitAnalyses/{analysisId}` | Owner / Admin | Career Companion JobFit checks |
| `users/{userId}/skillRoadmaps/{skillId}` | Owner / Admin | Skill gap roadmap learning progress |
| `users/{userId}/applicationTracker/{appId}` | Owner / Admin | Candidate application pipeline |
| `public_passports/{passportHandle}` | Public read; Owner/Admin write | Vanity passport lookup index |
| `community_posts/{postId}` + `/comments` | Public read; Auth create/own | Community discussions & interview insights |
| `community_reports/{reportId}` | Auth create; Admin manage | Moderation queue |
| `job_collections/{collectionId}` | Public read; Admin write | Curated job bundles |
| `daily_drops/{dropDate}` | Public read; Admin write | Daily job drop archives |
| `company_follows/{followId}` | Auth own / Admin | Company watchlist follows |
| `hiring_radar_metadata/{docId}` | Public read; Admin write | Pre-aggregated Hiring Radar overview |
| `company_analytics/{companySlug}` | Public read; Admin write | Company hiring profiles |
| `newsletter_subscribers/{subscriberId}` | Public create/update; Admin read/delete | Digest & alert subscribers |
| `staging_jobs/{stagingJobId}` | Admin only | Auto-fetched staging review queue |
| `job_sources/{sourceId}` | Admin only | External job source configs |
| `job_fetch_logs/{logId}` | Admin only | Ingestion execution logs |
| `email_settings`, `email_delivery_logs`, `email_campaigns`, `email_daily_stats`, `email_suppressions`, `email_dispatches` | Admin only | Brevo email automation infrastructure |
| `reports/{reportId}`, `contacts/{contactId}` | Public create; Admin read/manage | Listing error reports & contact inquiries |
| `feedbacks/{feedbackId}` | Auth create; Owner/Admin read | Platform feedback |
| `user_page_views/{viewId}` | Public create; Admin read/manage | Page view logs |
| `site_page_analytics/{pageId}` | Public read/write; Admin delete | Aggregated page counters |

---

## 2. Schema Compatibility Notes

- No breaking collection renames or migrations are required for GetJobLink 2.0 Phase 1.
- Existing job documents are served via `sharedJobsService.js` + `public/data/jobs-snapshot.json` to minimize Firestore read costs on homepage visits.
- Storage path `/resumes/{userId}/{fileName}` enforces strict owner/admin isolation, 5MB limit, and PDF/DOC/DOCX content types.
