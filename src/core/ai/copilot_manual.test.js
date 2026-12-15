/** @jest-environment jsdom */
import { createCopilotManualPanel } from "./copilot_manual";
import { COPILOT_NATIVE_HOST, manualPrompt } from "./copilot_manual_protocol.cjs";
import { TextEncoder } from "util";

global.TextEncoder = TextEncoder;

function setup() {
  const browser = {
    runtime: { sendNativeMessage: jest.fn(), lastError: undefined },
    permissions: { request: jest.fn() },
  };
  const panel = createCopilotManualPanel(browser);
  document.body.append(panel);
  const field = (name) => panel.querySelector(`#copilot-manual-${name}`);
  const button = (text) => [...panel.querySelectorAll("button")].find((item) => item.textContent === text);
  for (const [name, value] of Object.entries({
    sourceA: "Public source A", sourceB: "Public source B", materialA: "First excerpt", materialB: "Second excerpt",
  })) field(name).value = value;
  for (const name of ["rightsConfirmed", "privacyConfirmed", "notWikiTreeData", "retentionConfirmed"]) {
    field(name).checked = true;
  }
  return { browser, panel, field, button };
}

afterEach(() => { document.body.innerHTML = ""; });

test("requires review and sends exactly the displayed input after explicit approval", () => {
  const { browser, panel, button } = setup();
  const send = button("Approve and send");
  expect(send.disabled).toBe(true);
  button("Review text").click();
  expect(browser.permissions.request).not.toHaveBeenCalled();
  const preview = panel.querySelector(".copilot-manual-preview").textContent;
  send.click();
  expect(browser.permissions.request).toHaveBeenCalledWith(
    { permissions: ["nativeMessaging"] }, expect.any(Function)
  );
  expect(browser.runtime.sendNativeMessage).not.toHaveBeenCalled();
  browser.permissions.request.mock.calls[0][1](true);
  const [host, request, callback] = browser.runtime.sendNativeMessage.mock.calls[0];
  expect(host).toBe(COPILOT_NATIVE_HOST);
  expect(manualPrompt(request)).toBe(preview);
  callback({ result: "<b>Untrusted result</b>" });
  expect(panel.querySelectorAll(".copilot-manual-preview")[1].textContent).toBe("<b>Untrusted result</b>");
  expect(panel.querySelector("b")).toBeNull();
  expect(send.disabled).toBe(true);
});

test("does not send when input changes while the permission prompt is open", () => {
  const { browser, field, button } = setup();
  button("Review text").click();
  button("Approve and send").click();
  field("materialA").value = "Changed excerpt";
  field("materialA").dispatchEvent(new Event("input"));
  browser.permissions.request.mock.calls[0][1](true);
  expect(browser.runtime.sendNativeMessage).not.toHaveBeenCalled();
  expect(button("Approve and send").disabled).toBe(true);
});

test("requires every source and privacy confirmation", () => {
  const { browser, field, button, panel } = setup();
  field("notWikiTreeData").checked = false;
  button("Review text").click();
  expect(button("Approve and send").disabled).toBe(true);
  expect(panel.querySelector('[role="status"]').textContent).toMatch(/confirmations/i);
  expect(browser.permissions.request).not.toHaveBeenCalled();
});

test("recovers when native messaging permission cannot be requested", () => {
  const { browser, button, panel } = setup();
  browser.permissions.request.mockImplementation(() => { throw new Error("Permission unavailable"); });
  button("Review text").click();
  button("Approve and send").click();
  expect(panel.querySelector('[role="status"]').textContent).toContain("Permission unavailable");
  expect(button("Review text").disabled).toBe(false);
  expect(button("Approve and send").disabled).toBe(true);
  expect(browser.runtime.sendNativeMessage).not.toHaveBeenCalled();
});
