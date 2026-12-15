// Pure helpers: guard that only explicitly synthetic data is sent, and build the prompt.

const MAX_CHARS = 4000;

export function assertSynthetic(data) {
  if (!data || data.synthetic !== true) {
    throw new Error("Refusing to send data: input must be marked \"synthetic\": true.");
  }
  const text = JSON.stringify(data);
  if (text.length > MAX_CHARS) throw new Error("Input too large for the pilot.");
  if (/wikitree\.com|geni\.com|https?:\/\//i.test(text)) {
    throw new Error("Refusing to send data containing URLs or WikiTree/Geni references.");
  }
}

export function buildPrompt(data) {
  assertSynthetic(data);
  const { profileA, profileB } = data;
  return [
    "You are a genealogy assistant. Compare the two SYNTHETIC profiles below and judge",
    "whether they could be the same person (duplicate candidates).",
    "You have no tools and no data beyond what is shown. Do not suggest editing anything on WikiTree;",
    "a human must review and save any change. Reply with: a verdict (likely same / unlikely / unclear),",
    "a bullet list of matching and conflicting facts, and a short list of questions for the human to research.",
    "",
    "Profile A: " + JSON.stringify(profileA),
    "Profile B: " + JSON.stringify(profileB),
  ].join("\n");
}
