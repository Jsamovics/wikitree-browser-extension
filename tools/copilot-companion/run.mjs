import { readFileSync } from "node:fs";
import { CopilotClient } from "@github/copilot-sdk";
import { buildPrompt } from "./core.mjs";

if (process.argv.length > 2) throw new Error("Only the bundled synthetic fixture is supported.");
const prompt = buildPrompt(JSON.parse(readFileSync(new URL("./fixture.json", import.meta.url), "utf8")));

const client = new CopilotClient();
try {
  await client.start();
  const session = await client.createSession({
    availableTools: [], // no tools at all
    enableConfigDiscovery: false,
    skipCustomInstructions: true,
    onPermissionRequest: async () => ({ kind: "reject" }), // deny everything
  });
  const reply = await session.sendAndWait({ prompt }, 120000);
  console.log(reply?.data?.content ?? "(no reply)");
  await session.disconnect();
} finally {
  await client.stop();
}
