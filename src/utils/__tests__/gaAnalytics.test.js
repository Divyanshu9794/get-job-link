import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { parseUtmParams, appendUtmParams } from "../gaAnalytics.js";

describe("GA4 & UTM Attribution Utilities", () => {
  it("parses LinkedIn UTM parameters from URL search string", () => {
    const parsed = parseUtmParams("?utm_source=linkedin&utm_medium=social&utm_campaign=daily_jobs");
    assert.deepEqual(parsed, {
      utm_source: "linkedin",
      utm_medium: "social",
      utm_campaign: "daily_jobs",
    });
  });

  it("returns null when no UTM parameters are present", () => {
    assert.equal(parseUtmParams(""), null);
    assert.equal(parseUtmParams("?page=2&sort=newest"), null);
  });

  it("appends UTM params cleanly without clobbering existing query params", () => {
    const result = appendUtmParams("https://getjoblink.in/job/abc123?ref=card", {
      source: "linkedin",
      medium: "social",
      campaign: "batch_india",
    });
    const url = new URL(result);
    assert.equal(url.pathname, "/job/abc123");
    assert.equal(url.searchParams.get("ref"), "card");
    assert.equal(url.searchParams.get("utm_source"), "linkedin");
    assert.equal(url.searchParams.get("utm_medium"), "social");
    assert.equal(url.searchParams.get("utm_campaign"), "batch_india");
  });

  it("preserves pre-existing UTM source when already provided", () => {
    const result = appendUtmParams("https://getjoblink.in/?utm_source=newsletter", {
      source: "linkedin",
    });
    const url = new URL(result);
    assert.equal(url.searchParams.get("utm_source"), "newsletter");
  });
});
