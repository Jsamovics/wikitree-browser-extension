import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import protocol from "../../src/core/ai/copilot_manual_protocol.cjs";
import { encodeNativeMessage, handleNativeRequest, readNativeMessage } from "./native-host.mjs";

const { COPILOT_MANUAL_MODEL, manualPrompt } = protocol;
const request = {
  action: "comparePublic",
  sourceA: "Public source A",
  sourceB: "Public source B",
  materialA: "First excerpt",
  materialB: "Second excerpt",
  rightsConfirmed: true,
  privacyConfirmed: true,
  notWikiTreeData: true,
  retentionConfirmed: true,
};

test("sends only the reviewed text using the pinned model and a local-only session", async () => {
  const calls = [];
  const client = {
    async start() { calls.push("start"); },
    async stop() { calls.push("stop"); return []; },
    async createSession(options) {
      calls.push(options);
      return {
        sessionId: "test",
        rpc: {
          remote: { async enable() { return { started: false, remoteSteerable: false }; } },
          visibility: { async get() { return { synced: false }; } },
        },
        async sendAndWait({ prompt }) { calls.push(prompt); return { data: { content: "comparison" } }; },
      };
    },
    async deleteSession() { calls.push("delete"); },
  };
  assert.deepEqual(await handleNativeRequest(request, () => client), { result: "comparison" });
  assert.equal(calls[1].model, COPILOT_MANUAL_MODEL);
  assert.deepEqual(calls[1].allowedModels, [COPILOT_MANUAL_MODEL]);
  assert.deepEqual(calls[1].availableTools, []);
  assert.equal(calls[2], manualPrompt(request));
  assert.deepEqual(calls.slice(-2), ["delete", "stop"]);
});

test("refuses unconfirmed, empty, and oversized input before starting Copilot", async () => {
  for (const change of [
    { rightsConfirmed: false }, { privacyConfirmed: false }, { notWikiTreeData: false },
    { retentionConfirmed: false }, { materialA: "" }, { sourceB: " " },
    { materialA: "x".repeat(12001) },
    { materialA: "\u0000".repeat(12000), materialB: "\u0000".repeat(12000) },
  ]) {
    let started = false;
    await assert.rejects(handleNativeRequest({ ...request, ...change }, () => { started = true; }));
    assert.equal(started, false);
  }
});

test("decodes a fragmented native message with multibyte content", async () => {
  const frame = encodeNativeMessage({ text: "é" });
  const stream = new PassThrough();
  const pending = readNativeMessage(stream);
  stream.write(frame.subarray(0, 3));
  stream.end(frame.subarray(3));
  assert.deepEqual(await pending, { text: "é" });
});

test("rejects oversized, truncated, and malformed native messages", async () => {
  for (const frame of [
    Buffer.from([255, 255, 255, 127]),
    Buffer.from([5, 0, 0, 0, 123]),
    Buffer.from([2, 0, 0, 0, 255, 255]),
  ]) {
    const stream = new PassThrough();
    const pending = readNativeMessage(stream);
    stream.end(frame);
    await assert.rejects(pending);
  }
});

test("the native executable returns a framed error without starting Copilot for unapproved input", () => {
  const child = spawnSync(process.execPath, [fileURLToPath(new URL("./native-host.mjs", import.meta.url))], {
    input: encodeNativeMessage({ ...request, rightsConfirmed: false }),
    timeout: 10000,
  });
  assert.equal(child.status, 0, child.stderr.toString());
  const length = child.stdout.readUInt32LE(0);
  assert.equal(length, child.stdout.length - 4);
  assert.match(JSON.parse(child.stdout.subarray(4).toString()).error, /failed|safely/i);
});
