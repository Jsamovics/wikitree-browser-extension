import { CopilotClient } from "@github/copilot-sdk";
import { pathToFileURL } from "node:url";
import protocol from "../../src/core/ai/copilot_manual_protocol.cjs";
import { compareWithSession } from "./session.mjs";

const { COPILOT_MANUAL_MODEL, COPILOT_NATIVE_LIMIT_BYTES, manualPrompt } = protocol;
const MAX_RESPONSE_BYTES = 1024 * 1024;

export async function handleNativeRequest(request, createClient = () => new CopilotClient()) {
  const prompt = manualPrompt(request);
  const client = createClient();
  let result;
  let operationError;
  let operationFailed = false;
  try {
    await client.start();
    result = await compareWithSession(client, prompt, { model: COPILOT_MANUAL_MODEL });
    if (!result) throw new Error("Copilot returned an empty response.");
  } catch (error) {
    operationFailed = true;
    operationError = error;
  }
  const shutdownErrors = await client.stop();
  if (operationFailed && shutdownErrors.length) {
    throw new AggregateError([operationError, ...shutdownErrors], "Comparison and companion shutdown failed.");
  }
  if (operationFailed) throw operationError;
  if (shutdownErrors.length) throw new AggregateError(shutdownErrors, "Companion shutdown failed.");
  return { result };
}

export function readNativeMessage(input) {
  return new Promise((resolve, reject) => {
    let buffered = Buffer.alloc(0);
    let expected;
    const cleanup = () => {
      input.off("data", onData);
      input.off("end", onEnd);
      input.off("error", onError);
      input.pause();
    };
    const onError = (error) => { cleanup(); reject(error); };
    const onEnd = () => { cleanup(); reject(new Error("Incomplete native message.")); };
    const onData = (chunk) => {
      if (buffered.length + chunk.length > COPILOT_NATIVE_LIMIT_BYTES + 4) {
        cleanup();
        reject(new Error("Native message size is invalid."));
        return;
      }
      buffered = Buffer.concat([buffered, chunk]);
      if (expected === undefined && buffered.length >= 4) {
        expected = buffered.readUInt32LE(0);
        if (!expected || expected > COPILOT_NATIVE_LIMIT_BYTES) {
          cleanup();
          reject(new Error("Native message size is invalid."));
          return;
        }
      }
      if (expected !== undefined && buffered.length >= expected + 4) {
        cleanup();
        if (buffered.length !== expected + 4) {
          reject(new Error("Expected exactly one native message."));
          return;
        }
        try {
          const text = new TextDecoder("utf-8", { fatal: true }).decode(buffered.subarray(4));
          resolve(JSON.parse(text));
        } catch {
          reject(new Error("Native message is not valid UTF-8 JSON."));
        }
      }
    };
    input.on("data", onData);
    input.on("end", onEnd);
    input.on("error", onError);
  });
}

export function encodeNativeMessage(message) {
  const payload = Buffer.from(JSON.stringify(message), "utf8");
  if (payload.length > MAX_RESPONSE_BYTES) throw new Error("Native response is too large.");
  const header = Buffer.alloc(4);
  header.writeUInt32LE(payload.length, 0);
  return Buffer.concat([header, payload]);
}

async function main() {
  let response;
  try {
    response = await handleNativeRequest(await readNativeMessage(process.stdin));
  } catch {
    response = { error: "The comparison failed or could not be safely completed. Check the companion setup and your source confirmations. Session data may remain if cleanup failed." };
  }
  let encoded;
  try {
    encoded = encodeNativeMessage(response);
  } catch {
    encoded = encodeNativeMessage({ error: "The companion response was too large." });
  }
  await new Promise((resolve, reject) => process.stdout.write(encoded, (error) => error ? reject(error) : resolve()));
  process.stdin.destroy();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
