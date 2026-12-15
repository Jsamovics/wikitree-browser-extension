export async function compareWithSession(client, prompt) {
  const session = await client.createSession({
    availableTools: [],
    enableConfigDiscovery: false,
    skipCustomInstructions: true,
    onPermissionRequest: async () => ({ kind: "reject" }),
  });

  let reply;
  let sendError;
  let sendFailed = false;
  try {
    reply = await session.sendAndWait({ prompt }, 120000);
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
