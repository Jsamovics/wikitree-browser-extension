# Copilot genealogy comparison pilot (local companion)

Read-only pilot: sends **synthetic** profile data to GitHub Copilot (via the official
`@github/copilot-sdk`) and prints a duplicate-candidate comparison.

- No WikiTree account access, no site edits, no live Geni/private data, no stored secrets.
- Copilot session has **no tools** (`availableTools: []`), config discovery off, and every permission request rejected.
- `core.mjs` refuses input not marked `"synthetic": true`, containing URLs/wikitree.com/geni.com, or over 4000 chars.
- A human must review the output and make/save any WikiTree change.

## Run

Requires Node >= 22.12 and a GitHub account with Copilot (sign in once with the `copilot` CLI, or set `COPILOT_CLI_PATH`).

```
cd tools/copilot-companion
npm install
node --test          # unit tests (no network)
node run.mjs         # live Copilot call on fixture.json
node run.mjs my.json # your own synthetic file
```

## Localhost endpoint

`node server.mjs` listens on `127.0.0.1:8765` (`PORT` to change). `POST /compare` with the synthetic JSON body;
only `chrome-extension://` / `moz-extension://` origins are accepted (others get 403), non-synthetic input gets 400.

Not yet wired into the browser extension UI; that would need a local HTTP endpoint and extension permissions.
