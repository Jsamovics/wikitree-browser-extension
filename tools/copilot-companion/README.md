# Copilot synthetic pilot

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
