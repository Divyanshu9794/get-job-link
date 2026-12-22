const GA4_PROPERTY_ID = "543069695";
const GA4_MEASUREMENT_ID = "G-7LPCET02EM";

function resolveDateRange(dateRangeParam = "7days") {
  const normalized = String(dateRangeParam || "7days").toLowerCase();
  const currentYear = new Date().getFullYear();

  if (normalized === "today") {
    return { dateRange: "today", startDate: "today", endDate: "today" };
  }
  if (normalized === "30days") {
    return { dateRange: "30days", startDate: "30daysAgo", endDate: "today" };
  }
  if (normalized === "ytd") {
    return { dateRange: "ytd", startDate: `${currentYear}-01-01`, endDate: "today" };
  }
  return { dateRange: "7days", startDate: "7daysAgo", endDate: "today" };
}

async function runOptionalReport(client, request) {
  try {
    const [response] = await client.runReport(request);
    return { ok: true, response };
  } catch (err) {
    return { ok: false, error: err?.message || "GA4 report query failed" };
  }
}

function parseIntMetric(row, index) {
  return parseInt(row?.metricValues?.[index]?.value || "0", 10) || 0;
}

function parseFloatMetric(row, index) {
  const num = parseFloat(row?.metricValues?.[index]?.value || "0");
  return Number.isFinite(num) ? num : 0;
}

function eventFilter(eventName) {
  return {
    filter: {
      fieldName: "eventName",
      stringFilter: { matchType: "EXACT", value: eventName },
    },
  };
}

/**
 * Queries GA4 Data API for Overall, Acquisition, Job Performance, Product Engagement, and Retention metrics.
 * Custom-dimension queries degrade gracefully if dimensions are not yet registered in GA4 Admin.
 */
async function fetchGa4AnalyticsReport({
  client,
  propertyId = GA4_PROPERTY_ID,
  dateRangeParam = "7days",
} = {}) {
  if (!client || typeof client.runReport !== "function") {
    throw new Error("BetaAnalyticsDataClient instance is required.");
  }

  const property = `properties/${propertyId}`;
  const { dateRange, startDate, endDate } = resolveDateRange(dateRangeParam);
  const dateRanges = [{ startDate, endDate }];

  const [
    summaryRes,
    eventsRes,
    trendsRes,
    pagesRes,
    topJobPagesRes,
    acquisitionRes,
    acquisitionApplyRes,
    retentionSplitRes,
    activeCohortRes,
    topAppliedDimRes,
    topViewedDimRes,
    topCompaniesDimRes,
    topLocationsDimRes,
    topCategoriesDimRes,
  ] = await Promise.all([
    // 1. Overall summary
    client.runReport({
      property,
      dateRanges,
      metrics: [
        { name: "totalUsers" },
        { name: "newUsers" },
        { name: "activeUsers" },
        { name: "sessions" },
        { name: "engagedSessions" },
        { name: "engagementRate" },
        { name: "screenPageViews" },
        { name: "averageSessionDuration" },
        { name: "eventCount" },
      ],
    }),
    // 2. Event counts & user reach
    client.runReport({
      property,
      dateRanges,
      dimensions: [{ name: "eventName" }],
      metrics: [{ name: "eventCount" }, { name: "totalUsers" }],
      limit: 100,
    }),
    // 3. Daily trends
    client.runReport({
      property,
      dateRanges,
      dimensions: [{ name: "date" }],
      metrics: [
        { name: "activeUsers" },
        { name: "newUsers" },
        { name: "sessions" },
        { name: "engagedSessions" },
        { name: "screenPageViews" },
      ],
      orderBys: [{ dimension: { dimensionName: "date" } }],
    }),
    // 4. Top pages
    client.runReport({
      property,
      dateRanges,
      dimensions: [{ name: "pagePath" }],
      metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 12,
    }),
    // 5. Most viewed job detail pages via pagePath
    client.runReport({
      property,
      dateRanges,
      dimensions: [{ name: "pagePath" }],
      metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
      dimensionFilter: {
        filter: {
          fieldName: "pagePath",
          stringFilter: { matchType: "CONTAINS", value: "/job/" },
        },
      },
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 15,
    }),
    // 6. Acquisition channels
    runOptionalReport(client, {
      property,
      dateRanges,
      dimensions: [{ name: "sessionDefaultChannelGroup" }],
      metrics: [
        { name: "sessions" },
        { name: "activeUsers" },
        { name: "engagedSessions" },
        { name: "engagementRate" },
      ],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 12,
    }),
    // 7. Source-wise Apply clicks
    runOptionalReport(client, {
      property,
      dateRanges,
      dimensions: [{ name: "sessionDefaultChannelGroup" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: eventFilter("click_apply"),
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 12,
    }),
    // 8. New vs Returning users
    runOptionalReport(client, {
      property,
      dateRanges,
      dimensions: [{ name: "newVsReturning" }],
      metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "engagedSessions" }],
    }),
    // 9. DAU / WAU / MAU cohort snapshot
    runOptionalReport(client, {
      property,
      dateRanges: [{ startDate: "yesterday", endDate: "yesterday" }],
      metrics: [
        { name: "active1DayUsers" },
        { name: "active7DayUsers" },
        { name: "active28DayUsers" },
      ],
    }),
    // 10. Top applied-to jobs (requires customEvent:job_id, job_title, company_name)
    runOptionalReport(client, {
      property,
      dateRanges,
      dimensions: [
        { name: "customEvent:job_id" },
        { name: "customEvent:job_title" },
        { name: "customEvent:company_name" },
      ],
      metrics: [{ name: "eventCount" }, { name: "totalUsers" }],
      dimensionFilter: eventFilter("click_apply"),
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 15,
    }),
    // 11. Top viewed jobs via view_job_detail custom dimensions (for apply-click rate)
    runOptionalReport(client, {
      property,
      dateRanges,
      dimensions: [
        { name: "customEvent:job_id" },
        { name: "customEvent:job_title" },
        { name: "customEvent:company_name" },
      ],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: eventFilter("view_job_detail"),
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 30,
    }),
    // 12. Top companies by Apply clicks
    runOptionalReport(client, {
      property,
      dateRanges,
      dimensions: [{ name: "customEvent:company_name" }],
      metrics: [{ name: "eventCount" }, { name: "totalUsers" }],
      dimensionFilter: eventFilter("click_apply"),
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 12,
    }),
    // 13. Top locations by Apply clicks
    runOptionalReport(client, {
      property,
      dateRanges,
      dimensions: [{ name: "customEvent:job_location" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: eventFilter("click_apply"),
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 12,
    }),
    // 14. Top categories by Apply clicks
    runOptionalReport(client, {
      property,
      dateRanges,
      dimensions: [{ name: "customEvent:job_category" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: eventFilter("click_apply"),
      orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
      limit: 12,
    }),
  ]);

  const summaryRow = summaryRes[0]?.rows?.[0];
  const totalUsers = parseIntMetric(summaryRow, 0);
  const newUsers = parseIntMetric(summaryRow, 1);
  const activeUsers = parseIntMetric(summaryRow, 2);
  const sessions = parseIntMetric(summaryRow, 3);
  const engagedSessions = parseIntMetric(summaryRow, 4);
  const engagementRate = parseFloatMetric(summaryRow, 5);
  const screenPageViews = parseIntMetric(summaryRow, 6);
  const averageSessionDurationSec = parseFloatMetric(summaryRow, 7);
  const eventCount = parseIntMetric(summaryRow, 8);

  const eventCounts = {};
  const eventUsers = {};
  (eventsRes[0]?.rows || []).forEach((row) => {
    const name = row.dimensionValues?.[0]?.value;
    if (!name) return;
    eventCounts[name] = parseIntMetric(row, 0);
    eventUsers[name] = parseIntMetric(row, 1);
  });

  const trends = (trendsRes[0]?.rows || []).map((row) => {
    const rawDate = row.dimensionValues?.[0]?.value || "";
    const formattedDate =
      rawDate.length === 8 ? rawDate.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3") : rawDate;
    return {
      date: formattedDate,
      activeUsers: parseIntMetric(row, 0),
      newUsers: parseIntMetric(row, 1),
      sessions: parseIntMetric(row, 2),
      engagedSessions: parseIntMetric(row, 3),
      pageViews: parseIntMetric(row, 4),
    };
  });

  const topPages = (pagesRes[0]?.rows || []).map((row) => ({
    pagePath: row.dimensionValues?.[0]?.value || "/",
    views: parseIntMetric(row, 0),
    users: parseIntMetric(row, 1),
  }));

  const topJobs = (topJobPagesRes[0]?.rows || []).map((row) => ({
    jobPath: row.dimensionValues?.[0]?.value || "",
    views: parseIntMetric(row, 0),
    users: parseIntMetric(row, 1),
  }));

  // Acquisition merge
  const applyByChannel = new Map();
  if (acquisitionApplyRes.ok) {
    (acquisitionApplyRes.response?.rows || []).forEach((row) => {
      const ch = row.dimensionValues?.[0]?.value || "Unassigned";
      applyByChannel.set(ch, parseIntMetric(row, 0));
    });
  }

  const acquisition = acquisitionRes.ok
    ? (acquisitionRes.response?.rows || []).map((row) => {
        const channel = row.dimensionValues?.[0]?.value || "Unassigned";
        return {
          channel,
          sessions: parseIntMetric(row, 0),
          users: parseIntMetric(row, 1),
          engagedSessions: parseIntMetric(row, 2),
          engagementRate: parseFloatMetric(row, 3),
          applyClicks: applyByChannel.get(channel) || 0,
        };
      })
    : [];

  // Retention
  const newVsReturning = retentionSplitRes.ok
    ? (retentionSplitRes.response?.rows || []).map((row) => ({
        segment: row.dimensionValues?.[0]?.value || "unknown",
        activeUsers: parseIntMetric(row, 0),
        sessions: parseIntMetric(row, 1),
        engagedSessions: parseIntMetric(row, 2),
      }))
    : [];

  const cohortRow = activeCohortRes.ok ? activeCohortRes.response?.rows?.[0] : null;
  const retentionCohorts = cohortRow
    ? {
        available: true,
        dau: parseIntMetric(cohortRow, 0),
        wau: parseIntMetric(cohortRow, 1),
        mau: parseIntMetric(cohortRow, 2),
      }
    : { available: false, dau: null, wau: null, mau: null };

  // Custom-dimension job performance
  const viewedByJobId = new Map();
  if (topViewedDimRes.ok) {
    (topViewedDimRes.response?.rows || []).forEach((row) => {
      const jobId = row.dimensionValues?.[0]?.value || "";
      if (jobId && jobId !== "(not set)") {
        viewedByJobId.set(jobId, parseIntMetric(row, 0));
      }
    });
  }

  const topAppliedJobs = topAppliedDimRes.ok
    ? (topAppliedDimRes.response?.rows || [])
        .map((row) => {
          const jobId = row.dimensionValues?.[0]?.value || "";
          const jobTitle = row.dimensionValues?.[1]?.value || "";
          const companyName = row.dimensionValues?.[2]?.value || "";
          const applyClicks = parseIntMetric(row, 0);
          const users = parseIntMetric(row, 1);
          const views = viewedByJobId.get(jobId) || 0;
          return {
            jobId,
            jobTitle,
            companyName,
            applyClicks,
            users,
            views,
            applyClickRate: views > 0 ? Number(((applyClicks / views) * 100).toFixed(1)) : null,
          };
        })
        .filter((item) => item.jobId && item.jobId !== "(not set)")
    : [];

  const topCompanies = topCompaniesDimRes.ok
    ? (topCompaniesDimRes.response?.rows || [])
        .map((row) => ({
          companyName: row.dimensionValues?.[0]?.value || "",
          applyClicks: parseIntMetric(row, 0),
          users: parseIntMetric(row, 1),
        }))
        .filter((item) => item.companyName && item.companyName !== "(not set)")
    : [];

  const topLocations = topLocationsDimRes.ok
    ? (topLocationsDimRes.response?.rows || [])
        .map((row) => ({
          location: row.dimensionValues?.[0]?.value || "",
          applyClicks: parseIntMetric(row, 0),
        }))
        .filter((item) => item.location && item.location !== "(not set)")
    : [];

  const topCategories = topCategoriesDimRes.ok
    ? (topCategoriesDimRes.response?.rows || [])
        .map((row) => ({
          category: row.dimensionValues?.[0]?.value || "",
          applyClicks: parseIntMetric(row, 0),
        }))
        .filter((item) => item.category && item.category !== "(not set)")
    : [];

  const customDimensionsAvailable =
    topAppliedDimRes.ok && topCompaniesDimRes.ok && topLocationsDimRes.ok && topCategoriesDimRes.ok;

  const jobDetailPageViews =
    eventCounts.view_job_detail ||
    topJobs.reduce((acc, item) => acc + (item.views || 0), 0);

  const applyButtonClicks = eventCounts.click_apply || 0;
  const resumeBuilderUsage =
    eventCounts.use_resume_builder ||
    topPages.find((p) => p.pagePath && (p.pagePath === "/resume" || p.pagePath.startsWith("/resume/")))?.views ||
    0;
  const atsCheckerUsage =
    eventCounts.use_ats_checker ||
    topPages.find(
      (p) =>
        p.pagePath &&
        (p.pagePath === "/ats-checker" ||
          p.pagePath.startsWith("/ats-checker/") ||
          p.pagePath === "/ats" ||
          p.pagePath.startsWith("/ats/"))
    )?.views ||
    0;
  const savedJobEngagement = eventCounts.save_job || 0;

  return {
    configured: true,
    propertyId,
    measurementId: GA4_MEASUREMENT_ID,
    dateRange,
    startDate,
    endDate,
    metrics: {
      totalUsers,
      newUsers,
      activeUsers,
      sessions,
      engagedSessions,
      engagementRate,
      totalPageViews: screenPageViews,
      averageSessionDurationSec,
      eventCount,
      jobDetailPageViews,
      applyButtonClicks,
      outboundClicks: eventCounts.click || 0,
      resumeBuilderUsage,
      atsCheckerUsage,
      savedJobEngagement,
    },
    productEngagement: {
      jobSearches: eventCounts.search_jobs || 0,
      searchResultsViews: eventCounts.view_search_results || 0,
      filterUsage: eventCounts.filter_jobs || 0,
      savedJobs: eventCounts.save_job || 0,
      removedSavedJobs: eventCounts.remove_saved_job || 0,
      resumeUploads: eventCounts.resume_upload || 0,
      resumeBuilderUsage: eventCounts.use_resume_builder || 0,
      atsCheckerUsage: eventCounts.use_ats_checker || 0,
      jobAlertSubscriptions:
        (eventCounts.subscribe_job_alerts || 0) + (eventCounts.create_job_alert || 0),
      shares: eventCounts.share || 0,
      returnToJob: eventCounts.return_to_job || 0,
      signUps: eventCounts.sign_up || 0,
      logins: eventCounts.login || 0,
    },
    events: eventCounts,
    eventUsers,
    trends,
    topPages,
    topJobs,
    acquisition,
    retention: {
      newVsReturning,
      cohorts: retentionCohorts,
    },
    jobPerformance: {
      customDimensionsAvailable,
      customDimensionError: customDimensionsAvailable
        ? null
        : topAppliedDimRes.error ||
          topCompaniesDimRes.error ||
          "Custom dimensions (job_id, job_title, company_name, job_location, job_category) are not registered in GA4 Admin yet.",
      topAppliedJobs,
      topCompanies,
      topLocations,
      topCategories,
    },
  };
}

module.exports = {
  GA4_PROPERTY_ID,
  GA4_MEASUREMENT_ID,
  resolveDateRange,
  fetchGa4AnalyticsReport,
};
