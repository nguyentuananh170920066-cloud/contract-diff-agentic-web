# Submission Guide — Open Agentic Web Challenge ($10,000 Cash)

- **Hackathon:** Open Agentic Web Challenge (Cognizant AI Lab × Mozilla × MIT NANDA × AWS × UT Austin)
- **URL:** https://cognizant-agenticweb.devpost.com/
- **Deadline:** January 11, 2027 (8:00 AM PT)
- **Prize Pool:** $10,000 cash ($5,000 1st / $3,000 2nd / $2,000 3rd) + Mozilla Otari credits
- **Project Folder:** `AI-BUSINESS/opportunities/bounties/open-agentic-web-mvp/`

## Verified Local Evidence (2026-11-27)
- `build_network.mjs --check`: Passed with 0 errors and 0 warnings (`OK: these files are up to date`).
- `node --test "tests/contract_diff.test.mjs"`: **8/8 tests passed (0 failed, 0 skipped)**.
- `check_partner.mjs`: Passed (`OK: http://127.0.0.1:18080/contract_diff can be called from other sites`, all 7 endpoints HTTP 200 with `Access-Control-Allow-Origin: *`).

## Human Steps to Deploy & Submit (0 VND)
1. **Create a public GitHub repo** (e.g., `contract-diff-agentic-web`) and push the contents of `open-agentic-web-mvp/` (including `runtime/`, `bridge/`, `.well-known/`, `_headers`, and `tests/`).
   ```bash
   git init -b main
   git add .
   git commit -m "feat: add ContractDiff Open Agentic Web MVP Profile 0.3 site"
   git remote add origin https://github.com/<YOUR_USER>/contract-diff-agentic-web.git
   git push -u origin main
   ```
2. **Deploy free static site (0 VND) on Cloudflare Pages (recommended because `_headers` automatically sets CORS) or GitHub Pages:**
   - In Cloudflare Pages → **Create application → Connect to Git** → Build command: *(leave empty)*, Build output directory: `.` → Deploy.
   - Verify live URLs return HTTP 200 + `Access-Control-Allow-Origin: *`:
     - `https://<your-site>.pages.dev/agent-manifest.json`
     - `https://<your-site>.pages.dev/contract_diff.network.json`
     - `https://<your-site>.pages.dev/bridge/action-bridge.html`
3. **(Optional) Open PR to list in `cognizant-ai-labs/agentic-web` `docs/agentic_websites.md`:**
   - Fork `https://github.com/cognizant-ai-labs/agentic-web` and add one row to `docs/agentic_websites.md` pointing to `https://<your-site>.pages.dev/contract_diff.network.json`.
4. **Submit on Devpost (`https://cognizant-agenticweb.devpost.com/`):**
   - Click **Join Hackathon** → **Enter a Submission**.
   - Provide your live public URL (`https://<your-site>.pages.dev/`), GitHub repository URL, short demo video (2 min recording testing a preset + BYOK chat or deterministic workbench + peer bridge verification), and Devpost description summarizing ContractDiff's MVP Profile 0.3 conformance.

## Draft Devpost Description (Copy-Paste Ready)
> **ContractDiff — OpenAPI, JSON Schema & Agentic Manifest Compatibility Guard**
>
> ContractDiff is a zero-server, 100% browser-side Open Agentic Web site (MVP Profile 0.3) that audits OpenAPI 3.0 specs, JSON Schemas, and `agent-manifest.json` files for breaking changes (`CD-001`–`CD-012`), calculates SemVer bumps (`MAJOR`/`MINOR`/`PATCH`) and consumer risk scores, and generates migration checklists.
>
> - **Conforming Public Network (`contract_diff.network.json`):** Exposes 6 `website_*` actions including an irreversible `promote_candidate_to_baseline` flow guarded by a `stateVersion` preflight check and human-in-the-loop confirmation dialog.
> - **Cross-Site Peer Action Bridge (`bridge/bridge-actions.js`):** Shares 3 strictly read-only actions (`get_diff_state`, `run_diff`, `inspect_rule`) over CORS with any peer Open Agentic Web site while keeping local release-gate notes private (`sly_data` boundary).
> - **Zero-Key Deterministic Mode + BYOK:** Works immediately offline with zero API keys, and connects to any OpenAI-compatible/Otari/OpenRouter/Ollama router via the embedded browser runtime.
