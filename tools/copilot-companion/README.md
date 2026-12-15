# Copilot companion

## Manual public-source comparison (Chrome on Windows)

The AI Settings dialog includes a separate, manually reviewed comparison. It does not fetch WikiTree
pages, profiles, family, DNA, or chat history; it does not edit anything. Select and paste the excerpts
yourself, identify both sources, and review the exact text before approving each send. This limited
path excludes WikiTree-provided data (including profiles, API data, and dumps) until their retention
requirements can be verified. Genie and Auto Bio remain blocked from using Copilot.

Use only public, non-sensitive material about deceased people. You must establish that both sources
permit transfer to GitHub Copilot and its model provider, including any retention or model training
applicable to your account. The checkboxes record your confirmation; they cannot independently
verify source rights or whether a person is living. Do not send credentials, private data, or
material whose permissions you cannot establish.

The manual path pins `gpt-6.1-terra`, for which GitHub documents an OpenAI zero-data-retention
agreement. This is not a guarantee about GitHub's own processing or account-level training
settings. Review [GitHub's model hosting](https://docs.github.com/en/copilot/reference/ai-models/model-hosting)
and your [Copilot policies](https://docs.github.com/en/copilot/how-tos/manage-your-account/manage-policies)
before using it. The SDK's remote session export is disabled and checked before sending, and the
local session is deleted afterward. A crash or forced termination may leave local session data.

### Setup

1. Install Node.js 22.12 or newer, sign in to a Copilot-enabled account using the Copilot CLI, and
   install the repository and companion dependencies with `npm ci` in each directory.
2. From the repository root, run `npm run build`. In Chrome, load the `dist` folder as an unpacked
   extension and copy its 32-letter ID from `chrome://extensions`.
3. From the repository root in PowerShell, run:

   ```powershell
   .\tools\copilot-companion\install-native-host.ps1 -ExtensionId "paste-your-extension-id-here"
   ```

   The installer copies the companion and its dependencies to your local application data and
   registers a native messaging host for this extension ID under your Windows user account. It
   refuses to overwrite an existing registration or installation.
4. Open **AI Settings**, expand **Compare public sources with Copilot**, enter the material and
   confirmations, choose **Review text**, then **Approve and send**. Chrome will ask for the optional
   native messaging permission on first use. Check the comparison before using it.

Chrome's native messaging registration restricts browser access to the named extension. Like the
Copilot CLI itself, it does not protect against a malicious program running as the same Windows
user. The installed companion is a copy; changing this checkout does not update that copy.

`node --test` in this directory runs companion tests without contacting Copilot.

## Synthetic demo

This Chrome pilot only sends the bundled fictional comparison in `fixture.json` to GitHub Copilot.
It cannot process Genie prompts or real profiles. Selecting Copilot in AI Settings deliberately
blocks ordinary Genie and Auto Bio AI requests rather than sending their contents elsewhere.
The model has no agent tools; no WikiTree account is accessed and nothing is edited.
Do not replace the fixture with real data. Before sending, the companion asks the SDK to turn off
remote session export and checks the session's sync status; it refuses to send if these checks fail.
It requests SDK session deletion after each comparison and reports failures. Deletion of any synced
copies and other provider retention have not been verified. This is not a production data-protection
guarantee.

## Setup on Windows

1. Install Node.js 22.12 or newer and sign in to a Copilot-enabled account using the Copilot CLI.
2. From the repository root, run `npm ci` and `npm run build`.
3. In Chrome, open `chrome://extensions`, enable Developer mode, select **Load unpacked** and
   choose the repository's `dist` folder. This creates a separate extension; it does not update
   an existing store installation. Copy the new extension's 32-letter ID.
4. In PowerShell, from the repository root, run:

   ```powershell
   cd tools\copilot-companion
   npm ci
   $env:WBE_EXTENSION_ID = "paste-your-extension-id-here"
   node server.mjs
   ```

5. In the new extension's options, open **AI Settings**, select **GitHub Copilot (synthetic demo
   only)**, then click **Allow local access and run synthetic demo** and grant the browser permission.
   The displayed fictional comparison is sent to GitHub Copilot and shown in AI Settings.
   Keep the companion terminal open while using the demo; Ctrl+C stops it.

`node --test` in this directory runs the companion tests without contacting Copilot.
The server binds to `127.0.0.1:8765`, allows only the configured extension origin and accepts
only an empty request body (`{}`). It never accepts caller-provided profiles or prompts.
The extension ID is an origin restriction, not a secret or protection against other local processes.
