export async function compareWithSession(client, prompt, { model } = {}) {
  const session = await client.createSession({
    ...(model ? { model, allowedModels: [model] } : {}),
    availableTools: [],
    enableConfigDiscovery: false,
    skipCustomInstructions: true,
    onPermissionRequest: async () => ({ kind: "reject" }),
  });

  let reply;
  let sendError;
  let sendFailed = false;
  try {
    const remote = await session.rpc.remote.enable({ mode: "off" });
    if (remote.started !== false || remote.remoteSteerable !== false) {
      throw new Error("Cannot verify that remote session export is disabled.");
    }
    if ((await session.rpc.visibility.get()).synced !== false) {
      throw new Error("Session has been synced or its sync status is unknown.");
    }
    reply = await session.sendAndWait({ prompt }, 120000);
    if ((await session.rpc.visibility.get()).synced !== false) {
      throw new Error("Session was synced or its sync status became unknown.");
    }
  } catch (error) {
    sendFailed = true;
    sendError = error;
  }

  try {
    await client.deleteSession(session.sessionId);
  } catch (error) {
    if (sendFailed) throw new AggregateError([sendError, error], "Comparison and session deletion failed.");
    throw error;
  }
  if (sendFailed) throw sendError;
  return reply?.data?.content;
}
