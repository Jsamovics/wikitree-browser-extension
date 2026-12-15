import test from "node:test";
import assert from "node:assert/strict";
import { compareWithSession } from "./session.mjs";

function fakeClient({ sendError, deleteError, remoteResult = { started: false, remoteSteerable: false }, remoteError, syncStatuses = [false, false] } = {}) {
  const calls = [];
  return {
    calls,
    async createSession(options) {
      calls.push(["create", options]);
      return {
        sessionId: "test-session",
        rpc: {
          remote: {
            async enable(options) {
              calls.push(["remote", options]);
              if (remoteError) throw remoteError;
              return remoteResult;
            },
          },
          visibility: {
            async get() {
              calls.push(["visibility"]);
              return { synced: syncStatuses.shift() };
            },
          },
        },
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
  assert.deepEqual(client.calls.map(([name]) => name), ["create", "remote", "visibility", "send", "visibility", "delete"]);
  assert.deepEqual(client.calls[1][1], { mode: "off" });
  assert.equal(client.calls.at(-1)[1], "test-session");
  assert.deepEqual(client.calls[0][1].availableTools, []);
  assert.deepEqual(await client.calls[0][1].onPermissionRequest(), { kind: "reject" });
});

test("deletes the session even when the comparison fails", async () => {
  const sendError = new Error("send failed");
  const client = fakeClient({ sendError });
  await assert.rejects(compareWithSession(client, "example"), (error) => error === sendError);
  assert.equal(client.calls.at(-1)[0], "delete");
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

test("never sends if disabling remote export fails or is unconfirmed", async () => {
  for (const options of [
    { remoteError: new Error("unsupported") },
    { remoteResult: { started: true, remoteSteerable: false } },
    { remoteResult: { remoteSteerable: false } },
    { syncStatuses: [true] },
    { syncStatuses: [undefined] },
  ]) {
    const client = fakeClient(options);
    await assert.rejects(compareWithSession(client, "example"));
    assert.equal(client.calls.some(([name]) => name === "send"), false);
    assert.equal(client.calls.at(-1)[0], "delete");
  }
});

test("does not return a comparison when sync status changes after sending", async () => {
  const client = fakeClient({ syncStatuses: [false, true] });
  await assert.rejects(compareWithSession(client, "example"), /Session was synced/);
  assert.equal(client.calls.at(-1)[0], "delete");
});
