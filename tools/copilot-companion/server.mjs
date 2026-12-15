import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { CopilotClient } from "@github/copilot-sdk";
import { buildPrompt } from "./core.mjs";

export function createCompanionServer(extensionId, compare) {
  if (!/^[a-p]{32}$/.test(extensionId || "")) {
    throw new Error("Set WBE_EXTENSION_ID to the 32-letter ID of your unpacked Chrome extension.");
  }
  const allowedOrigin = `chrome-extension://${extensionId}`;
  let busy = false;
  return createServer(async (req, res) => {
    const reply = (status, data) =>
      res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(data));
    if (req.headers.origin !== allowedOrigin) return reply(403, { error: "Origin not allowed." });
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Access-Control-Allow-Headers", "content-type");
    res.setHeader("Access-Control-Allow-Methods", "POST");
    if (req.method === "OPTIONS" && req.url === "/compare") return res.writeHead(204).end();
    if (req.method !== "POST" || req.url !== "/compare") return reply(404, { error: "Not found." });
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] || "")) {
      return reply(415, { error: "Expected application/json." });
    }
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 32) return reply(413, { error: "Request too large." });
    }
    if (body !== "{}") return reply(400, { error: "Only the built-in synthetic example is supported." });
    if (busy) return reply(429, { error: "A comparison is already running." });
    busy = true;
    try {
      const result = await compare();
      if (!result) throw new Error("Empty response");
      return reply(200, { result });
    } catch (error) {
      console.error("Copilot comparison failed; check the CLI authentication and connection.");
      return reply(502, { error: "Copilot comparison failed. Check the companion console, CLI sign-in and connection." });
    } finally {
      busy = false;
    }
  });
}

async function main() {
  const extensionId = process.env.WBE_EXTENSION_ID;
  const fixture = JSON.parse(await readFile(new URL("./fixture.json", import.meta.url), "utf8"));
  const client = new CopilotClient();
  const server = createCompanionServer(extensionId, async () => {
    const session = await client.createSession({
      availableTools: [],
      enableConfigDiscovery: false,
      skipCustomInstructions: true,
      onPermissionRequest: async () => ({ kind: "reject" }),
    });
    try {
      const reply = await session.sendAndWait({ prompt: buildPrompt(fixture) }, 120000);
      return reply?.data?.content;
    } finally {
      await session.disconnect();
    }
  });
  await client.start();
  server.on("error", async (error) => {
    console.error(`Companion could not listen: ${error.message}`);
    await client.stop();
    process.exitCode = 1;
  });
  server.listen(8765, "127.0.0.1", () => console.log("Copilot companion listening on 127.0.0.1:8765"));
  process.on("SIGINT", () => server.close(async () => { await client.stop(); }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(`Companion startup failed: ${error.message}`); process.exitCode = 1; });
}
