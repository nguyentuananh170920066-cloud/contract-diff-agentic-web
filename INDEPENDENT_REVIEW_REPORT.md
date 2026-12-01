# ContractDiff — Independent Review Report

> **Reviewer role:** Harsh, independent product critic. This report is intentionally adversarial.
> **Date:** 2026-12-01
> **Live site:** https://contract-diff-agentic.pages.dev/
> **Spec reviewed:** MVP Profile 0.3 (18 Nov 2026)

---

## Executive Summary

ContractDiff is a **technically solid, niche-domain submission** with genuine differentiators: a deterministic offline diff engine with 12 labelled rules, a real `website_promote_candidate_to_baseline` irreversible-action flow with human-in-the-loop confirmation, and a working peer bridge that correctly partitions private `sly_data` context from bridge-exposed outputs. However, it has several **presentation and compliance gaps** that could cost it points with judges who skim dozens of submissions.

---

## Part 1: Technical Bugs & Edge Cases

### 🔴 BUG-001 — `links.json` placeholder content (MEDIUM)

**File:** `links.json`
**Issue:** The file contained a template placeholder `"<network_name>": {}` instead of the actual network name.
```json
{ "version": 1, "networks": { "<network_name>": {} } }
```
The spec (§3.3) requires `links.json` as a public peer-network link map. The placeholder value will confuse peer runtimes attempting to resolve named symbolic references.

**Status:** ✅ **Fixed** — updated to `"contract_diff": {}`.

---

### 🔴 BUG-002 — `bridge/action-bridge.html` redirects with HTTP 308 (MEDIUM)

**Live evidence:**
```
HTTP/2 308 → location: /bridge/action-bridge
```
Cloudflare Pages is redirecting `/bridge/action-bridge.html` → `/bridge/action-bridge` (trailing `.html` strip). The runtime loads this via `src="../runtime/action-bridge.js"` inside the HTML. If the redirect target is not served correctly as `text/html`, it may break framing by peer runtimes.

**Root cause:** Cloudflare Pages has an auto-trailing-slash redirect behavior. The `_headers` file covers `/bridge/*` for CORS but does not add `X-Frame-Options: ALLOWALL` or disable the redirect.

**Recommendation:** Add to `_headers`:
```
/bridge/action-bridge
  X-Frame-Options: ALLOWALL
  Content-Type: text/html
```
Or use `_redirects` to canonicalize the path. The `action-bridge.html` comment says "Do not block framing for this folder" — the 308 is not a frame block but peer runtimes that follow the redirect will work if Cloudflare serves the right content-type after redirect. Mark as watch-only unless broken in practice.

---

### 🟡 BUG-003 — `detectFormat()` ambiguity with hybrid specs (LOW)

**File:** `js/diff-engine.js` lines ~300-313

```js
static detectFormat(baseline, candidate) {
    const has = (key) => Boolean(baseline[key] || candidate[key]);
    if (has("openapi") || has("paths")) return "openapi";
    if (has("networks") || has("actions") || has("peer_policy") || has("allowed_peers")) return "agent-manifest";
    if (has("$schema") || has("properties") || has("required")) return "json-schema";
    return "generic-json";
}
```

**Edge case:** An OpenAPI spec that also has a `required` array at the top level (e.g., malformed spec) would correctly hit the `openapi` branch first. However, an `agent-manifest.json` that has an `actions` key AND an inadvertent `paths` key would be misclassified as `openapi`. This is unlikely in practice but could confuse a judge trying to paste a creative spec.

**More importantly:** If a user pastes a JSON Schema for an API request body (which commonly has `properties` but not `$schema`), `required` could match `json-schema` even when it's part of a larger object. No crash results but findings will be misleading.

**Recommendation:** Prioritize `openapi` by checking `openapi` key (version string like `"3.0.x"`) before checking `paths`.

---

### 🟡 BUG-004 — `run_diff` bridge action falls back to preset when BOTH args are omitted (LOW)

**File:** `bridge/bridge-actions.js`

```js
execute: (args = {}) => {
    const preset = ContractDiffEngine.PRESETS.openapi_payments;
    const b = args.baselineJson !== undefined ? args.baselineJson : preset.baseline;
    const c = args.candidateJson !== undefined ? args.candidateJson : preset.candidate;
```

A peer agent that calls `run_diff` with `{}` (no args) silently gets the OpenAPI Payments preset result. This is a reasonable default but is **not documented** in the action description. A judge's peer agent may be confused by getting payment API data when it expected an error or empty response.

**Recommendation:** Add `"When called with no arguments, returns a diff of the built-in OpenAPI Payments preset (openapi_payments) as a demonstration."` to the action description.

---

### 🟡 BUG-005 — `stateVersion` integer overflow not guarded (COSMETIC)

**File:** `js/app.js`

`this.stateVersion` increments on every `loadPreset`, `setSpecs`, and `promoteCandidateToBaseline`. JavaScript integers are safe up to 2^53-1, so this is not a practical bug, but `expectedVersion` is validated as `typeof expectedVersion !== "number"` — a floating point like `1.5` will pass the type check but fail the equality check with an unhelpful message. Worth noting for judges reading the code.

---

### 🟢 NOT A BUG — `privateNotes` isolation is correct

The `readState()` method in `app.js` explicitly omits `privateNotes` and `promotionLog` from its return value. The bridge actions import only `ContractDiffEngine` (pure engine) and never reference `App.page`. This correctly enforces the sly_data boundary — a peer cannot read private notes through any bridge path.

---

### 🟢 NOT A BUG — `promote_candidate_to_baseline` concurrency race

The `checkPromoteBaseline` → stateVersion comparison is single-threaded (browser main thread). Race conditions are not possible in this single-tab architecture. The optimistic locking pattern is correct.

---

## Part 2: Differentiation Analysis

### "Why would judges choose ContractDiff over 100 other agentic web submissions?"

**Brutal honest answer:** Most submissions will be chatbots or note-taking apps wrapped in `agent-manifest.json`. ContractDiff has 3 hard-to-fake differentiators:

| Differentiator | Why It's Hard to Copy Quickly |
|---|---|
| **Domain-specific deterministic engine** (12 rules, SemVer classifier, risk score) | Requires real knowledge of OpenAPI/JSON Schema compatibility semantics — not just wrapping an LLM |
| **Irreversible action with human-in-the-loop guard** | Most submissions will only use `effect: "read"`. Implementing `effect: "irreversible"` correctly with `stateVersion` optimistic locking demonstrates spec depth |
| **Private context boundary demo** | The `privateNotes` / `sly_data` split across page vs bridge is exactly what spec §2.4 is about. Few submissions will have a *concrete* private field they deliberately exclude |

### Strongest USPs (in judge pitch order):

1. **"The only submission that audits the agentic web spec itself"** — ContractDiff can diff `agent-manifest.json` files using `CD-007` through `CD-009`. This is meta: the tool evaluates the very artifacts the judges are looking for.
2. **Zero-key offline operation** — judges can run it themselves without signing up for anything.
3. **8/8 automated tests** with real assertions (not just smoke tests).

### What competitors can easily copy:
- The UI polish (CSS/HTML)
- The CORS headers setup
- The basic `agent-manifest.json` structure

### What they cannot easily copy in time:
- The 783-line deterministic diff engine with 12 semantically-correct rules
- The `stateVersion` preflight + irreversible action guard pattern
- The bridge/page sly_data partition

---

### "Does the agent-manifest.json expose any real, useful agent capabilities or is it a hollow demo?"

**Before this audit:** Mostly real. The 6 `agentTools` are all implemented and tested. But the `sample_queries` list had only 4 queries, one of which was a **refusal test** (`"Can you deploy this new OpenAPI spec directly to our production API gateway?"`) — which is clever but wastes a slot. The `capabilities` block was entirely absent, making it harder for a peer runtime to understand what the agent can do without calling it.

**After improvements:** The `agent-manifest.json` now has:
- 8 `sample_queries` (including real rule-inspection and risk score queries)
- A `capabilities` block listing supported formats, rule IDs, SemVer bumps, offline capability, and BYOK providers
- Richer description mentioning "12 deterministic rules" and "zero API key required"

---

## Part 3: Submission Requirements Checklist

### Spec MVP Profile 0.3 Compliance

| Requirement (spec §3.3) | Status | Notes |
|---|---|---|
| `agent-manifest.json` at site root, CORS-enabled | ✅ | Live 200 + `Access-Control-Allow-Origin: *` |
| Network definition JSON (resolved HOCON) | ✅ | `contract_diff.network.json` live 200 |
| `links.json` peer-network link map | ⚠️ → ✅ | Had placeholder content; **fixed** |
| `.well-known/nsdeploy.json` (optional discovery) | ✅ | Live 200 |
| `.well-known/nsdeploy-agent.json` (optional) | ✅ | Live 200 |
| `.well-known/agent-manifest.json` (optional A2A compat) | ⚠️ → ✅ | Was missing; **created** |
| CORS on all public artifacts | ✅ | `_headers` covers `*.json`, `*.js`, `/.well-known/*`, `/bridge/*` |
| Browser-executable network | ✅ | Full runtime in `runtime/` |
| BYOK / pluggable inference | ✅ | Otari/OpenRouter/Ollama supported |
| Peer bridge with caller-origin scoping | ✅ | `callerOrigins: ["*"]` on 3 read-only actions |
| Irreversible action with human confirmation | ✅ | `promote_candidate_to_baseline` + dialog |
| Private context (sly_data) boundary | ✅ | `privateNotes` excluded from bridge |
| Consent mechanism for peer contact | ✅ | Runtime consent UI on peer fetch |

### Devpost Submission Requirements

| Requirement | Status | Action Needed |
|---|---|---|
| Public GitHub repo with source | ⚠️ **MISSING** | User must push to GitHub |
| Live public URL (HTTP 200) | ✅ | https://contract-diff-agentic.pages.dev/ |
| Demo video (2 min) | ⚠️ **MISSING** | User must record — see `docs/DEMO_SCRIPT.md` |
| Devpost project page submitted | ⚠️ **MISSING** | User must register and submit on Devpost |
| Team registration (if team) | N/A | Solo submission OK |

---

## Part 4: Scoring Estimates (0–10 per criterion)

> Based on reading the Devpost challenge description and typical judging rubrics for agentic web challenges.

| Criterion | Score | Rationale |
|---|---|---|
| **Technical Implementation** | 8.5/10 | Real diff engine, 12 rules, working irreversible action, clean sly_data boundary. Loses 1.5 for placeholder `links.json`, missing `.well-known/agent-manifest.json`, and bridge 308 redirect |
| **Spec Conformance (MVP Profile 0.3)** | 8/10 | All required files present, CORS correct, peer bridge functional. Deducted for `links.json` placeholder and missing `capabilities` metadata in manifest |
| **Innovation / Differentiation** | 7.5/10 | Auditing the agentic web spec itself is clever. Deterministic engine is real. Loses points because "API diff tool" is a known category — not novel in concept, only in implementation |
| **Usefulness / Real-World Value** | 8/10 | Developers actually need contract compatibility checking. Zero-key operation is a strong UX win. Loses points because there's no "saved history" or shareable report URL |
| **Demo / Presentation** | 5/10 | No demo video yet. Devpost description draft is good but not submitted. This is the highest-risk criterion before deadline |
| **Code Quality & Tests** | 9/10 | 8/8 tests pass, clean ES module structure, good JSDoc comments, grounding rules in HOCON are robust |

**Estimated overall:** ~7.7/10 — competitive if demo video and Devpost submission are completed before deadline.

---

## Part 5: Files Improved in This Audit

| File | Change |
|---|---|
| `agent-manifest.json` | Expanded `sample_queries` from 4 → 8; added `capabilities` block; improved `description` |
| `.well-known/agent-manifest.json` | **Created** (copy of root manifest, was missing) |
| `links.json` | Fixed placeholder `<network_name>` → real `contract_diff` |
| `docs/DEMO_SCRIPT.md` | **Created** — 2-minute demo script with 3 segments, recording tips, and evidence table |

---

## Part 6: Remaining Blockers (User Action Required)

> ⚠️ These cannot be completed by the agent — they require human action before the **January 11, 2027** deadline.

1. **Push to public GitHub repo** — The site is live but the submission requires a public source repo. Run:
   ```bash
   cd /path/to/open-agentic-web-mvp
   git add agent-manifest.json .well-known/agent-manifest.json links.json docs/
   git commit -m "fix: add .well-known/agent-manifest.json, fix links.json placeholder, expand sample_queries and add capabilities"
   git push origin main
   ```
2. **Record a 2-minute demo video** — Use `docs/DEMO_SCRIPT.md` as the guide. Upload to YouTube (unlisted) or Loom.
3. **Submit on Devpost** — Go to https://cognizant-agenticweb.devpost.com/, click "Enter a Submission", provide:
   - Live URL: `https://contract-diff-agentic.pages.dev/`
   - GitHub repo URL
   - Demo video URL
   - Paste the draft description from `SUBMISSION_GUIDE.md`
4. **(Optional but recommended)** Open a PR to add one row to `cognizant-ai-labs/agentic-web` → `docs/agentic_websites.md` to get the site listed in the official registry.

---

## Appendix: Key Technical Quotes for Devpost Description

> "ContractDiff is the only Open Agentic Web submission that audits agentic web manifests themselves — `agent-manifest.json` files are first-class citizens in its 12-rule compatibility engine (CD-007 through CD-009 cover peer trust widening, sly_data boundary changes, and tool removals)."

> "The `website_promote_candidate_to_baseline` action is guarded by optimistic locking (`stateVersion` preflight) and a browser-rendered human-in-the-loop confirmation dialog — the agent can never skip the dialog or promote without explicit user approval."

> "The peer bridge (`bridge/bridge-actions.js`) exposes only 3 strictly read-only actions to any caller origin, while page-local `privateNotes` (analogous to `sly_data`) never cross the bridge boundary — a concrete, testable demonstration of the spec's private context rules."
