import { COPILOT_NATIVE_HOST, COPILOT_MANUAL_LIMIT, manualPrompt } from "./copilot_manual_protocol.cjs";

export function createCopilotManualPanel(browser = chrome) {
  const section = document.createElement("details");
  section.className = "copilot-manual";
  const heading = document.createElement("summary");
  heading.textContent = "Compare public sources with Copilot";
  const explanation = document.createElement("p");
  explanation.textContent =
    "Paste excerpts yourself. Nothing is gathered from WikiTree pages, your WikiTree account, family, DNA, or chat history. " +
    "This limited path excludes WikiTree-provided data while its retention requirements remain unverified. " +
    "GitHub Copilot and its model provider process the approved text along with SDK instructions and service metadata; " +
    "provider retention and account settings may apply.";
  section.append(heading, explanation);

  const fields = {};
  function addTextField(id, labelText, multiline, maxLength) {
    const label = document.createElement("label");
    label.htmlFor = `copilot-manual-${id}`;
    label.textContent = labelText;
    const input = document.createElement(multiline ? "textarea" : "input");
    input.id = label.htmlFor;
    input.maxLength = maxLength;
    if (multiline) input.rows = 5;
    else input.type = "text";
    fields[id] = input;
    section.append(label, input);
  }
  addTextField("sourceA", "Source A and its permissions", false, 1000);
  addTextField("materialA", "Public excerpt A", true, COPILOT_MANUAL_LIMIT);
  addTextField("sourceB", "Source B and its permissions", false, 1000);
  addTextField("materialB", "Public excerpt B", true, COPILOT_MANUAL_LIMIT);

  function addConfirmation(id, text) {
    const label = document.createElement("label");
    label.className = "copilot-manual-confirmation";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = `copilot-manual-${id}`;
    fields[id] = input;
    label.append(input, document.createTextNode(` ${text}`));
    section.append(label);
  }
  addConfirmation("rightsConfirmed", "I verified that both sources allow me to send this material to GitHub Copilot and its model provider.");
  addConfirmation("privacyConfirmed", "The material is public, non-sensitive, and contains no private or living-person information.");
  addConfirmation("notWikiTreeData", "This material is not WikiTree-provided data, including its profiles, API, or data dumps.");
  addConfirmation("retentionConfirmed", "I verified the source permissions allow any provider retention or training that may apply to my account.");

  const review = document.createElement("button");
  review.type = "button";
  review.className = "ai-settings-button";
  review.textContent = "Review text";
  const previewLabel = document.createElement("p");
  previewLabel.textContent = "Text to be sent to Copilot:";
  const preview = document.createElement("pre");
  preview.className = "copilot-manual-preview";
  const send = document.createElement("button");
  send.type = "button";
  send.className = "ai-settings-button";
  send.textContent = "Approve and send";
  send.disabled = true;
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const result = document.createElement("pre");
  result.className = "copilot-manual-preview";
  section.append(review, previewLabel, preview, send, status, result);

  let approvedRequest = null;
  let busy = false;
  const readRequest = () => ({
    action: "comparePublic",
    sourceA: fields.sourceA.value,
    sourceB: fields.sourceB.value,
    materialA: fields.materialA.value,
    materialB: fields.materialB.value,
    rightsConfirmed: fields.rightsConfirmed.checked,
    privacyConfirmed: fields.privacyConfirmed.checked,
    notWikiTreeData: fields.notWikiTreeData.checked,
    retentionConfirmed: fields.retentionConfirmed.checked,
  });
  const invalidate = () => {
    approvedRequest = null;
    preview.textContent = "";
    send.disabled = true;
  };
  Object.values(fields).forEach((field) => field.addEventListener("input", invalidate));

  review.addEventListener("click", () => {
    invalidate();
    result.textContent = "";
    try {
      const request = readRequest();
      preview.textContent = manualPrompt(request);
      approvedRequest = request;
      send.disabled = busy;
      status.textContent = "Review the complete text above before approving it.";
    } catch (error) {
      status.textContent = error.message;
    }
  });

  send.addEventListener("click", () => {
    if (busy || !approvedRequest) return;
    const request = approvedRequest;
    busy = true;
    send.disabled = true;
    review.disabled = true;
    const fail = (message) => {
      busy = false;
      review.disabled = false;
      invalidate();
      status.textContent = message;
    };
    status.textContent = "Requesting permission to use the local Copilot companion...";
    try {
      browser.permissions.request({ permissions: ["nativeMessaging"] }, (granted) => {
        const permissionError = browser.runtime.lastError;
        if (permissionError || !granted || JSON.stringify(readRequest()) !== JSON.stringify(request)) {
          fail(permissionError?.message || (!granted
            ? "Native messaging permission was not granted."
            : "The input changed. Review it again before sending."));
          return;
        }
        status.textContent = "Comparing the approved public excerpts...";
        try {
          browser.runtime.sendNativeMessage(COPILOT_NATIVE_HOST, request, (response) => {
            const error = browser.runtime.lastError;
            busy = false;
            review.disabled = false;
            invalidate();
            ["rightsConfirmed", "privacyConfirmed", "notWikiTreeData", "retentionConfirmed"].forEach((id) => {
              fields[id].checked = false;
            });
            if (error || response?.error || typeof response?.result !== "string") {
              status.textContent = error?.message || response?.error || "The companion returned no comparison.";
              return;
            }
            status.textContent = "Comparison complete. Verify all claims before using them.";
            result.textContent = response.result;
          });
        } catch (error) {
          fail(`Could not connect to the local companion: ${error.message}`);
        }
      });
    } catch (error) {
      fail(`Could not request native messaging permission: ${error.message}`);
    }
  });
  return section;
}
