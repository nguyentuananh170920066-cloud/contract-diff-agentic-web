# ContractDiff — Open Agentic Web Compatibility Auditor (MVP Profile 0.3)

**ContractDiff** is a 100% client-side OpenAPI 3.0, JSON Schema, and `agent-manifest.json` breaking-change auditor and peer-callable Open Agentic Web site built for the **Open Agentic Web Challenge** (`https://cognizant-agenticweb.devpost.com/`).

## Features
- **Deterministic Offline Engine (`js/diff-engine.js`):** 12 compatibility and trust rules (`CD-001`–`CD-012`), SemVer bump classifier (`MAJOR` / `MINOR` / `PATCH`), consumer risk score (`0–100`), migration checklist, and Markdown report export — runs with zero backend and zero API keys.
- **Peer CORS Manifest Loader:** Paste any CORS-enabled Open Agentic Web site's `agent-manifest.json` URL to diff it against your baseline.
- **Open Agentic Web MVP Profile 0.3:**
  - `agent-manifest.json` + `.well-known/nsdeploy.json` + `.well-known/nsdeploy-agent.json` + `agent-mcp.json`
  - `contract_diff.hocon` → compiled to `contract_diff.network.json`
  - `site-actions.js` exposing `website_get_diff_state`, `website_load_preset`, `website_set_specs`, `website_run_diff`, `website_inspect_rule`, and `website_promote_candidate_to_baseline` (irreversible, guarded by read-only `stateVersion` preflight check + custom confirmation dialog in `site.js`)
  - `bridge/bridge-actions.js` sharing 3 strictly read-only public actions (`get_diff_state`, `run_diff`, `inspect_rule`) with `callerOrigins: ["*"]` and zero access to page-local `privateNotes`
  - `_headers` configured for Cloudflare Pages CORS (`Access-Control-Allow-Origin: *`)

## Run & Test Locally

```bash
# Validate network & manifest conformance
node ../_ref-agentic-web/skills/agentify-website/scripts/build_network.mjs contract_diff.hocon --manifest agent-manifest.json --check

# Run automated unit & runtime integration tests
node --test "tests/*.test.mjs"

# Serve locally with CORS headers
node ../_ref-agentic-web/skills/agentify-website/scripts/serve_site.mjs . --port 8080
```
