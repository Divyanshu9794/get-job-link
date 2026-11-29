import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { getPageMeta, PAGE_REGISTRY } from "../pageUsageTracker.js";

describe("Page Usage Tracking & Registry Engine", () => {
  it("resolves For You feed path correctly", () => {
    const meta = getPageMeta("/for-you");
    assert.equal(meta.key, "for-you");
    assert.equal(meta.name, "Personalized For You Feed");
    assert.equal(meta.category, "Core Discovery");
  });

  it("resolves Resume Builder and ATS Checker paths accurately", () => {
    const resume = getPageMeta("/resume");
    assert.equal(resume.key, "resume");
    assert.equal(resume.name, "Resume Builder");

    const ats = getPageMeta("/ats-checker");
    assert.equal(ats.key, "ats-checker");
    assert.equal(ats.name, "ATS Score Evaluator");
  });

  it("resolves Passport and Opportunity Map paths accurately", () => {
    const passport = getPageMeta("/passport");
    assert.equal(passport.key, "passport");
    assert.equal(passport.name, "Job Seeker Passport");

    const passportUser = getPageMeta("/passport/user-1234");
    assert.equal(passportUser.key, "passport");

    const map = getPageMeta("/opportunity-map");
    assert.equal(map.key, "opportunity-map");
    assert.equal(map.name, "Opportunity Map");
  });

  it("resolves Hiring Radar and Job Drops accurately", () => {
    const radar = getPageMeta("/hiring-radar");
    assert.equal(radar.key, "hiring-radar");

    const drops = getPageMeta("/job-drops");
    assert.equal(drops.key, "job-drops");
  });

  it("handles trailing slashes and query params cleanly", () => {
    const meta = getPageMeta("/for-you/?utm_source=email");
    assert.equal(meta.key, "for-you");
    assert.equal(meta.path, "/for-you");
  });

  it("includes all essential app pages in registry", () => {
    assert.ok(PAGE_REGISTRY.length >= 20);
    const keys = PAGE_REGISTRY.map((p) => p.key);
    assert.ok(keys.includes("for-you"));
    assert.ok(keys.includes("resume"));
    assert.ok(keys.includes("ats-checker"));
    assert.ok(keys.includes("passport"));
    assert.ok(keys.includes("community"));
  });
});
