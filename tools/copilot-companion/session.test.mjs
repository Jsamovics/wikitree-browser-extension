import test from "node:test";
import assert from "node:assert/strict";
import { compareWithSession } from "./session.mjs";

function fakeClient({ sendError, deleteError } = {}) {
  const calls = [];
  return {
    calls,
    async createSession(options) {
      calls.push(["create", options]);
      return {
        sessionId: "test-session",
        async sendAndWait(message, timeout) {
          calls.push(["send", message, timeout]);
          if (sendError) throw sendError;
          return { data: { content: "result" } };
        },
      };
    },
    async deleteSession(id) {
      calls.push(["delete", id]);
      if (deleteError) throw deleteError;
    },
  };
}

test("deletes the session before returning the comparison", async () => {
  const client = fakeClient();
  assert.equal(await compareWithSession(client, "example"), "result");
  assert.deepEqual(client.calls.map(([name]) => name), ["create", "send", "delete"]);
  assert.equal(client.calls[2][1], "test-session");
  assert.deepEqual(client.calls[0][1].availableTools, []);
  assert.deepEqual(await client.calls[0][1].onPermissionRequest(), { kind: "reject" });
});

test("deletes the session even when the comparison fails", async () => {
  const sendError = new Error("send failed");
  const client = fakeClient({ sendError });
  await assert.rejects(compareWithSession(client, "example"), (error) => error === sendError);
  assert.equal(client.calls[2][0], "delete");
});

test("does not return a comparison when deletion fails", async () => {
  const deleteError = new Error("delete failed");
  await assert.rejects(compareWithSession(fakeClient({ deleteError }), "example"), (error) => error === deleteError);
});

test("reports both comparison and deletion failures", async () => {
  const sendError = new Error("send failed");
  const deleteError = new Error("delete failed");
  await assert.rejects(compareWithSession(fakeClient({ sendError, deleteError }), "example"), (error) =>
    error instanceof AggregateError && error.errors[0] === sendError && error.errors[1] === deleteError
  );
});
