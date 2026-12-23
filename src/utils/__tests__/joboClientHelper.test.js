import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isJoboPayload, isJoboRecord, normalizeJoboPayload } from "../joboClientHelper.js";

const NOW_ISO = "2026-12-23T10:00:00.000Z";

describe("Jobo (connect.jobo.world) JSON Normalizer", () => {
  it("detects Jobo schema payloads accurately", () => {
    const sample = {
      jobs: [
        {
          id: "abc",
          title: "Software Engineer - Applied AI",
          company: { name: "Redwood Software", logo_url: "https://example.com/logo.png" },
          apply_url: "https://job-boards.greenhouse.io/redwoodsoftware/jobs/4467205009",
          locations: [{ location: "Hyderabad, India", country: "India" }],
        },
      ],
    };
    assert.equal(isJoboRecord(sample.jobs[0]), true);
    assert.equal(isJoboPayload(sample), true);
    assert.equal(isJoboPayload({ jobs: [{ title: "Dev", companyName: "Acme" }] }), false);
  });

  it("normalizes India Greenhouse job with skills, logo, and direct ATS link", () => {
    const res = normalizeJoboPayload(
      {
        jobs: [
          {
            id: "b89b112c",
            title: "Software Engineer - Applied AI",
            company: {
              name: "Redwood Software",
              website: "https://www.redwood.com",
              logo_url: "https://images.jobo.world/logos/redwoodsoftware.jpg",
            },
            apply_url: "https://job-boards.greenhouse.io/redwoodsoftware/jobs/4467205009",
            listing_url: "https://job-boards.greenhouse.io/redwoodsoftware/jobs/4467205009",
            locations: [{ location: "Hyderabad, Telangana, India", country: "India" }],
            workplace_type: "On-site",
            employment_type: "Full-time",
            experience_level: "Mid Level",
            source: "greenhouse",
            date_posted: "2026-11-09T10:38:05Z",
            compensation: { min: null, max: null, currency: null, period: null },
            qualifications: {
              must_have: {
                skills: [
                  { name: "Python", type: "hard" },
                  { name: "Java", type: "hard" },
                ],
              },
            },
          },
        ],
      },
      NOW_ISO
    );

    assert.equal(res.totalFetched, 1);
    assert.equal(res.validCandidates.length, 1);
    assert.equal(res.rejectedSamples.length, 0);
    const job = res.validCandidates[0];
    assert.equal(job.company, "Redwood Software");
    assert.equal(job.category, "india");
    assert.equal(job.salary, "");
    assert.deepEqual(job.skills, ["Python", "Java"]);
    assert.equal(job.experience, "2 - 5 Years");
    assert.equal(job.externalId, "jobo_b89b112c");
    assert.equal(job.url, job.applyUrl);
    assert.equal(job.applicationUrl, job.applyUrl);
    assert.equal(job.companyLogo, "https://images.jobo.world/logos/redwoodsoftware.jpg");
  });

  it("classifies Remote roles, formats USD/EUR compensation, and rejects stale/expired records", () => {
    const res = normalizeJoboPayload(
      {
        jobs: [
          {
            id: "rem-1",
            title: "Lead Software Engineer - US (Remote)",
            company: { name: "Beacon Software" },
            apply_url: "https://jobs.ashbyhq.com/beaconholdings/85bd7418/application",
            locations: [{ location: "Remote (US)", country: "United States" }],
            workplace_type: "Remote",
            employment_type: "Full-time",
            experience_level: "Lead",
            date_posted: "2026-10-17T19:22:04Z",
            compensation: { min: 175000, max: 340000, currency: "USD", period: "yearly" },
          },
          {
            id: "stale-2018",
            title: "Software Engineer",
            company: { name: "Allocate Software" },
            apply_url: "https://fs-8610.my.salesforce-sites.com/recruit/fRecruit__ApplyJob?vacancyNo=VN278",
            locations: [{ location: "United Kingdom", country: "United Kingdom" }],
            date_posted: "2018-01-10T00:00:00Z",
          },
          {
            id: "exp-1",
            title: "Backend Engineer",
            company: { name: "Expired Corp" },
            apply_url: "https://jobs.lever.co/expired/123",
            locations: [{ location: "Bengaluru, India", country: "India" }],
            date_posted: "2026-12-01T00:00:00Z",
            valid_through: "2026-12-10T00:00:00Z",
          },
        ],
      },
      NOW_ISO
    );

    assert.equal(res.validCandidates.length, 1);
    assert.equal(res.validCandidates[0].category, "remote");
    assert.equal(res.validCandidates[0].salary, "$175,000 - $340,000 / yearly");
    assert.equal(res.rejectedSamples.length, 2);
    assert.equal(res.rejectedSamples[0].reason, "stale_posting");
    assert.equal(res.rejectedSamples[1].reason, "expired_valid_through");
  });
});
