import { shouldInitializeFeature } from "../../core/options/options_storage";
import fixture from "../../../tools/copilot-companion/fixture.json";

shouldInitializeFeature("copilotPilot").then((enabled) => {
  if (!enabled) return;

  const button = document.createElement("button");
  button.textContent = "Copilot demo (synthetic)";
  button.style.cssText = "position:fixed;bottom:12px;right:12px;z-index:99999;padding:6px 10px;";
  const output = document.createElement("pre");
  output.style.cssText =
    "position:fixed;bottom:48px;right:12px;z-index:99999;max-width:480px;max-height:60vh;overflow:auto;" +
    "white-space:pre-wrap;background:#fff;color:#000;border:1px solid #888;padding:8px;display:none;";

  button.addEventListener("click", () => {
    output.style.display = "block";
    output.textContent = "Asking Copilot about synthetic example profiles…";
    chrome.runtime.sendMessage({ action: "copilotCompareSynthetic", data: fixture }, (response) => {
      output.textContent = response?.result || response?.error || chrome.runtime.lastError?.message || "No response";
    });
  });

  document.body.append(output, button);
});
