import { createServer } from "node:http";
import { CopilotClient } from "@github/copilot-sdk";
import { buildPrompt } from "./core.mjs";

const PORT = Number(process.env.PORT || 8765);
const ALLOWED_ORIGIN = /^(chrome|moz)-extension:\/\//;

const client = new CopilotClient();
await client.start();

async function compare(data) {
  const prompt = buildPrompt(data); // throws unless synthetic
  const session = await client.createSession({
    availableTools: [],
    enableConfigDiscovery: false,
    skipCustomInstructions: true,
    onPermissionRequest: async () => ({ kind: "reject" }),
  });
  try {
    const reply = await session.sendAndWait({ prompt }, 120000);
    return reply?.data?.content ?? "";
  } finally {
    await session.disconnect?.();
  }
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  const ok = ALLOWED_ORIGIN.test(origin);
  if (ok) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "content-type");
  }
  if (req.method === "OPTIONS") return res.writeHead(ok ? 204 : 403).end();
  if (req.method !== "POST" || req.url !== "/compare" || !ok) return res.writeHead(403).end();
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 8000) return res.writeHead(413).end();
  }
  try {
    const result = await compare(JSON.parse(body));
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ result }));
  } catch (e) {
    res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ error: e.message }));
  }
});

server.listen(PORT, "127.0.0.1", () => console.log(`Companion listening on http://127.0.0.1:${PORT}/compare`));
process.on("SIGINT", async () => {
  server.close();
  await client.stop();
  process.exit(0);
});
