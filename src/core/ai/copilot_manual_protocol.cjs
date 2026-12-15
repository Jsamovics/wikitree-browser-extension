const COPILOT_NATIVE_HOST = "com.wikitree.browser_extension.copilot";
const COPILOT_MANUAL_MODEL = "gpt-6.1-terra";
const COPILOT_MANUAL_LIMIT = 12000;
const COPILOT_NATIVE_LIMIT_BYTES = 65536;

function manualPrompt(request) {
  if (!request || request.action !== "comparePublic" ||
      request.rightsConfirmed !== true || request.privacyConfirmed !== true ||
      request.notWikiTreeData !== true || request.retentionConfirmed !== true) {
    throw new Error("Complete all source, privacy, and retention confirmations.");
  }
  for (const key of ["sourceA", "sourceB", "materialA", "materialB"]) {
    const value = request[key];
    if (typeof value !== "string" || !value.trim() || value.length > COPILOT_MANUAL_LIMIT) {
      throw new Error("Both sources and both excerpts are required and must be within the size limit.");
    }
  }
  if (request.sourceA.length > 1000 || request.sourceB.length > 1000) {
    throw new Error("Source descriptions must be at most 1,000 characters.");
  }
  if (new TextEncoder().encode(JSON.stringify(request)).length > COPILOT_NATIVE_LIMIT_BYTES) {
    throw new Error("The combined text is too large for the companion.");
  }
  return [
    "Compare these two public genealogy excerpts. Identify matching and conflicting facts and what a person should verify. Do not edit records.",
    "",
    "Source A:",
    request.sourceA,
    "Excerpt A:",
    request.materialA,
    "",
    "Source B:",
    request.sourceB,
    "Excerpt B:",
    request.materialB,
  ].join("\n");
}

module.exports = { COPILOT_NATIVE_HOST, COPILOT_MANUAL_MODEL, COPILOT_MANUAL_LIMIT, COPILOT_NATIVE_LIMIT_BYTES, manualPrompt };
