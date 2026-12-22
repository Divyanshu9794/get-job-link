export const GITHUB_REPO_OWNER = "Divyanshu9794";
export const GITHUB_REPO_NAME = "get-job-link";
export const GITHUB_TEST_WORKFLOW_FILE = "email-test-preview.yml";
export const GITHUB_DAILY_WORKFLOW_FILE = "daily-job-digest.yml";
export const GITHUB_WEEKLY_WORKFLOW_FILE = "weekly-job-digest.yml";
export const GITHUB_TEST_WORKFLOW_URL = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/actions/workflows/${GITHUB_TEST_WORKFLOW_FILE}`;
export const GITHUB_PAT_STORAGE_KEY = "gjl_admin_gh_actions_token";

export function getDigestWorkflowUrl(campaignType = "daily") {
  const file = campaignType === "weekly" ? GITHUB_WEEKLY_WORKFLOW_FILE : GITHUB_DAILY_WORKFLOW_FILE;
  return `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/actions/workflows/${file}`;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidRecipientEmail(email = "") {
  return EMAIL_REGEX.test(String(email || "").trim());
}

async function triggerGitHubWorkflow({
  token,
  workflowFile,
  inputs = {},
  ref = "main",
  fetchImpl = globalThis.fetch,
}) {
  const cleanToken = String(token || "")
    .trim()
    .replace(/^Bearer\s+/i, "")
    .replace(/\s+/g, "");
  if (!cleanToken) {
    throw new Error("GitHub Actions token is required to trigger the workflow from this UI.");
  }
  if (!/^[\x21-\x7E]+$/.test(cleanToken)) {
    throw new Error("GitHub token contains invalid characters. Clear and re-paste your fine-grained PAT cleanly.");
  }

  const endpoint = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/actions/workflows/${workflowFile}/dispatches`;
  const caller =
    fetchImpl === globalThis.fetch && typeof globalThis.fetch === "function"
      ? (...args) => globalThis.fetch(...args)
      : fetchImpl;

  let response;
  try {
    response = await caller(endpoint, {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${cleanToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref, inputs }),
    });
  } catch (networkErr) {
    const rawMsg = networkErr?.message || "Failed to reach api.github.com";
    throw new Error(
      `Browser blocked or could not reach api.github.com (${rawMsg}). Disable Brave Shields/ad-blocker for getjoblink.in or click "Open on GitHub" to run the workflow directly.`,
      { cause: networkErr }
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    let parsedMsg;
    try {
      parsedMsg = JSON.parse(errText)?.message || "";
    } catch {
      parsedMsg = errText;
    }

    if (response.status === 401 || response.status === 403) {
      throw new Error(
        `GitHub authentication failed (${response.status}). Ensure your fine-grained PAT has Actions: Read & write access on ${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}.`
      );
    }
    throw new Error(parsedMsg || `GitHub workflow dispatch failed (${response.status}).`);
  }

  return `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/actions/workflows/${workflowFile}`;
}

/**
 * Triggers the GitHub Actions Email Test & Preview workflow directly from the Admin UI
 * using an admin-supplied browser-local GitHub Personal Access Token (Actions: write).
 */
export async function dispatchEmailTestWorkflow({
  token,
  mode = "send-test-email",
  recipientEmail = "",
  campaignType = "daily",
  ref = "main",
  fetchImpl = globalThis.fetch,
} = {}) {
  const cleanEmail = String(recipientEmail || "").trim().toLowerCase();
  if (["send-test-email", "send-test-digest"].includes(mode) && !isValidRecipientEmail(cleanEmail)) {
    throw new Error("Enter a valid recipient email address.");
  }

  const validModes = new Set([
    "test-connection",
    "preview",
    "send-test-email",
    "send-test-digest",
    "sync-brevo-events",
  ]);
  if (!validModes.has(mode)) {
    throw new Error(`Unsupported workflow mode: ${mode}`);
  }

  const cleanCampaignType = campaignType === "weekly" ? "weekly" : "daily";
  const workflowUrl = await triggerGitHubWorkflow({
    token,
    workflowFile: GITHUB_TEST_WORKFLOW_FILE,
    inputs: {
      mode,
      recipient_email: cleanEmail,
      campaign_type: cleanCampaignType,
    },
    ref,
    fetchImpl,
  });

  return {
    ok: true,
    mode,
    recipientEmail: cleanEmail,
    campaignType: cleanCampaignType,
    workflowUrl,
    dispatchedAt: new Date().toISOString(),
  };
}

/**
 * Dispatches the Daily or Weekly Job Digest campaign workflow via GitHub Actions.
 */
export async function dispatchDigestCampaignWorkflow({
  token,
  campaignType = "daily",
  dryRun = false,
  ref = "main",
  fetchImpl = globalThis.fetch,
} = {}) {
  const cleanCampaignType = campaignType === "weekly" ? "weekly" : "daily";
  const workflowFile =
    cleanCampaignType === "weekly" ? GITHUB_WEEKLY_WORKFLOW_FILE : GITHUB_DAILY_WORKFLOW_FILE;

  const workflowUrl = await triggerGitHubWorkflow({
    token,
    workflowFile,
    inputs: {
      dry_run: Boolean(dryRun),
    },
    ref,
    fetchImpl,
  });

  return {
    ok: true,
    campaignType: cleanCampaignType,
    dryRun: Boolean(dryRun),
    workflowUrl,
    dispatchedAt: new Date().toISOString(),
  };
}
