import { readFileSync } from "node:fs";
import { CopilotClient } from "@github/copilot-sdk";
import { buildPrompt } from "./core.mjs";
import { compareWithSession } from "./session.mjs";

if (process.argv.length > 2) throw new Error("Only the bundled synthetic fixture is supported.");
const prompt = buildPrompt(JSON.parse(readFileSync(new URL("./fixture.json", import.meta.url), "utf8")));

const client = new CopilotClient();
try {
  await client.start();
  const reply = await compareWithSession(client, prompt);
  console.log(reply ?? "(no reply)");
} finally {
  await client.stop();
}
