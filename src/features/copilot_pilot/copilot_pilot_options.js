import { isMainDomain } from "../../core/pageType.js";
import { registerFeature } from "../../core/options/options_registry";

registerFeature({
  name: "Copilot Genealogy Pilot (synthetic data)",
  id: "copilotPilot",
  description:
    "Pilot, read-only. Adds a button that sends built-in SYNTHETIC example profiles (never WikiTree page data) to a local Copilot companion (tools/copilot-companion) and shows its comparison. Does not edit WikiTree.",
  category: "Global",
  creators: [],
  contributors: [],
  defaultValue: false,
  pages: [isMainDomain],
});
