/** @jest-environment jsdom */
jest.mock("./features/image_zoom/image_zoom_options", () => {});
jest.mock("./features/table_filters/table_filters_options", () => {});
jest.mock("./core/common", () => ({
  WBE: { version: "test", name: "WBE" },
  isWikiTreeUrl: () => false,
  showAlert: jest.fn(),
  wrapBackupData: jest.fn(),
  getBackupLink: jest.fn(),
  recordBackupMade: jest.fn(),
}));
jest.mock("./core/navigatorDetect", () => ({
  navigatorDetect: { browser: { Blink: true, name: "Chrome" }, os: { name: "Windows" } },
}));
jest.mock("./core/options/options_storage", () => ({
  getFeatureOptions: () => Promise.resolve({}),
  shouldInitializeFeature: () => Promise.resolve(false),
}));
jest.mock("./upload", () => ({}));

test("AI settings renders the Copilot pilot and requests local access", () => {
  document.body.innerHTML = '<h1><span id="h1Text"></span><span id="openSettings"></span></h1><div id="features"></div>';
  const listener = { addListener: jest.fn() };
  const get = jest.fn((keys, callback) => callback?.({}));
  global.chrome = {
    runtime: { id: "a".repeat(32), getURL: (path) => path, onMessage: listener },
    permissions: { request: jest.fn(), contains: jest.fn((_, callback) => callback(false)), onAdded: listener, onRemoved: listener },
    storage: { sync: { get, set: jest.fn() }, local: { get, set: jest.fn() }, onChanged: listener },
    tabs: { query: jest.fn((_, callback) => callback([])) },
  };
  require("./options");
  const dialog = document.getElementById("aiSettingsDialog");
  expect(dialog).not.toBeNull();
  dialog.showModal = jest.fn();
  document.querySelector("#chat .ai-settings-button").click();
  expect(dialog.showModal).toHaveBeenCalled();
  expect(dialog.textContent).toContain("only the bundled fictional comparison");
  expect(dialog.textContent).toContain("Compare public sources with Copilot");
  const button = [...dialog.querySelectorAll("button")].find((item) => item.textContent.includes("run synthetic demo"));
  expect(button).toBeDefined();
  button.click();
  expect(chrome.permissions.request).toHaveBeenCalledWith(
    { origins: ["http://127.0.0.1/*"] }, expect.any(Function)
  );
});
