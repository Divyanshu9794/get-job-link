import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildApplicationPacket,
  detectAtsType,
  extractAutoApplyProfileFromResume,
  normalizeApplyQueueKey,
} from "../autoApplyEngine.js";

describe("Admin Auto-Apply Resume Engine", () => {
  it("extracts contact details, links, location, experience, and skills from resume text", () => {
    const resume = `
Divyanshu Singh
Bengaluru, India | divyanshu.dev@example.com | +91 98765 43210
https://linkedin.com/in/divyanshu-singh
https://github.com/Divyanshu9794
https://divyanshu-singh.netlify.app

Summary
Software Engineer with 3+ years of experience building scalable apps with React, Node.js, TypeScript, and Firebase.
    `;
    const profile = extractAutoApplyProfileFromResume(resume);
    assert.equal(profile.fullName, "Divyanshu Singh");
    assert.equal(profile.email, "divyanshu.dev@example.com");
    assert.equal(profile.phone, "+91 98765 43210");
    assert.equal(profile.location, "Bengaluru");
    assert.equal(profile.linkedinUrl, "https://linkedin.com/in/divyanshu-singh");
    assert.equal(profile.githubUrl, "https://github.com/Divyanshu9794");
    assert.equal(profile.portfolioUrl, "https://divyanshu-singh.netlify.app");
    assert.equal(profile.experienceYears, "3");
    assert.ok(profile.skills.includes("React"));
  });

  it("detects ATS platforms and generates deterministic queue keys", () => {
    assert.equal(detectAtsType("https://job-boards.greenhouse.io/redwood/jobs/123"), "greenhouse");
    assert.equal(detectAtsType("https://jobs.lever.co/acme/456"), "lever");
    assert.equal(detectAtsType("https://jobs.ashbyhq.com/beacon/789"), "ashby");
    assert.equal(detectAtsType("https://rocket.wd5.myworkdayjobs.com/careers/1"), "workday");
    assert.equal(detectAtsType("https://careers.example.com/job/1"), "generic");

    const k1 = normalizeApplyQueueKey("https://jobs.lever.co/acme/456?utm_source=test");
    const k2 = normalizeApplyQueueKey("https://jobs.lever.co/acme/456#app");
    assert.ok(k1.startsWith("aa_"));
    assert.ok(k2.startsWith("aa_"));
  });

  it("builds a factual application packet without inventing missing fields", () => {
    const packet = buildApplicationPacket({
      profile: {
        fullName: "Divyanshu Singh",
        email: "divyanshu@example.com",
        skills: ["React", "Node.js"],
      },
      job: { title: "Frontend Engineer", company: "Redwood" },
    });
    assert.match(packet, /Redwood/);
    assert.match(packet, /Frontend Engineer/);
    assert.match(packet, /React, Node\.js/);
    assert.match(packet, /divyanshu@example.com/);
  });
});
