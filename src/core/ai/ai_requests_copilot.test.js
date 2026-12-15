const { handleChatWithAIRequest, setAiFetch } = require("./ai_requests");

test("Copilot rejects Genie prompts without sending them to any service", async () => {
  const fetchMock = jest.fn();
  setAiFetch(fetchMock);
  const respond = jest.fn();
  await handleChatWithAIRequest(
    { provider: "copilot", key: "copilot-synthetic-only", prompt: "private profile text" },
    respond
  );
  expect(fetchMock).not.toHaveBeenCalled();
  expect(respond).toHaveBeenCalledWith(
    expect.objectContaining({ success: false, error: expect.stringMatching(/restricted to the synthetic demo/) })
  );
});
