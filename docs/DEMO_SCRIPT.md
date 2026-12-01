# ContractDiff — 2-Minute Demo Script

> **Goal:** Show judges a live walkthrough of ContractDiff's three unique value pillars in under 2 minutes.

---

## Segment 1 — Zero-Key Deterministic Workbench (0:00–0:40)

**Screen:** Open `https://contract-diff-agentic.pages.dev/` in a fresh browser tab.

1. **Point to the header badge:** "ContractDiff runs 100% in your browser — no server, no API key required."
2. The preset `OpenAPI 3.0 — Payments API (v1.4 → v2.0)` is pre-loaded. Click **Run Diff**.
3. The findings table instantly shows **SemVer MAJOR**, **Risk Score 83/100**, and 8+ findings including:
   - `CD-001` — `/v1/refunds/{id}` endpoint removed
   - `CD-002` — `idempotency_key` became required
   - `CD-005` — `VND` enum value removed
4. Click **Export Markdown** to show a downloadable audit report.
5. **Narrate:** "12 deterministic rules (CD-001 through CD-012) fire instantly — no LLM needed."

---

## Segment 2 — AI Assistant Chat (0:40–1:20)

**Prerequisite:** Have an OpenRouter or Otari API key ready. Enter it in the AI model settings panel.

1. In the chat box, type:
   > "Load the agent_manifest_v03 preset and explain why peer_policy and allowed_peers triggered warnings."
2. The assistant calls `website_load_preset` → `website_get_diff_state`, then replies with a Markdown table showing `CD-008` (wildcard peer origin) and `CD-009` (direct_byok changed).
3. Type:
   > "What SemVer bump is recommended and why?"
4. Assistant responds with `MAJOR` and quotes the exact rule IDs without hallucinating.
5. **Narrate:** "The agent uses only the 6 `website_*` tools — it cannot invent facts, cannot deploy to servers, and cannot access your private notes."

---

## Segment 3 — Peer Bridge & Promote Flow (1:20–2:00)

1. In **Peer Manifest URL**, paste:
   `https://contract-diff-agentic.pages.dev/agent-manifest.json`
   Click **Load Peer Manifest** to show cross-site CORS loading works.
2. Switch back to the OpenAPI preset. In chat, type:
   > "Promote the current candidate to baseline with release note 'v2.0 approved after audit'."
3. The assistant calls `website_get_diff_state` (gets current `stateVersion`), then calls `website_promote_candidate_to_baseline` with the exact version token.
4. The browser shows a **human-in-the-loop confirmation dialog** ("Promote candidate to baseline?").
5. Click **Promote candidate** — the workbench updates, state version increments.
6. **Narrate:** "Irreversible actions always require human confirmation — agents can never skip the dialog."

---

## Recording Tips

- Record at 1080p, screen + mic audio
- Use a browser with the DevTools closed
- Keep the entire demo under 2:00
- End on the findings table or the promotion confirmation dialog for visual impact

---

## Key Claims to Make in Devpost Description

| Claim | Evidence |
|---|---|
| Zero-key offline operation | Workbench runs before entering any API key |
| 8/8 automated tests pass | `node --test tests/contract_diff.test.mjs` |
| MVP Profile 0.3 conformance | `build_network.mjs --check` passes 0 errors |
| CORS-enabled on all endpoints | `_headers` file + live 200 responses |
| Human-in-the-loop for irreversible actions | `website_promote_candidate_to_baseline` dialog |
| Private context boundary | `privateNotes` never crosses peer bridge |
