import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { buildToolTable, dispatchToolCall, runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { ContractDiffEngine } from "../js/diff-engine.js";
import { StubDocument } from "./stub_document.mjs";
import { StubOption } from "./stub_option.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const NETWORK_NAME = "contract_diff";
const BASE = "http://localhost:8080";
const CALL_BUDGET = 16000;

globalThis.document = StubDocument.fromHtml(
  await readFile(new URL("../index.html", import.meta.url), "utf8"),
  `${BASE}/`
);
globalThis.Option = StubOption;

const { App } = await import("../js/app.js");
const { registerActions } = await import("../site-actions.js");
const { registerActions: registerBridgeActions } = await import("../bridge/bridge-actions.js");
const { AssistantMount } = await import("../site.js");

async function loadBundle() {
  const config = JSON.parse(await readFile(new URL(`../${NETWORK_NAME}.network.json`, import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  return {
    config,
    manifest,
    network: new AgentNetwork(config, NETWORK_NAME),
  };
}

async function createPageRegistry() {
  const registry = new ActionRegistry();
  await registerActions({
    register: registry.register.bind(registry, { base: BASE, network: NETWORK_NAME }),
  });
  return registry;
}

async function createBridgeRegistry() {
  const registry = new ActionRegistry();
  await registerBridgeActions({
    register: registry.register.bind(registry, { base: BASE, network: NETWORK_NAME }),
  });
  return registry;
}

test("ContractDiffEngine detects OpenAPI breaking changes and SemVer MAJOR", () => {
  const p = ContractDiffEngine.PRESETS.openapi_payments;
  const res = ContractDiffEngine.analyze(p.baseline, p.candidate, {
    baselineLabel: p.baselineLabel,
    candidateLabel: p.candidateLabel,
  });
  assert.equal(res.ok, true);
  assert.equal(res.format, "openapi");
  assert.equal(res.recommendedBump, "MAJOR");
  assert.ok(res.summary.breaking >= 5);
  assert.ok(res.findings.some((f) => f.ruleId === "CD-001" && f.path.includes("/v1/refunds/{id}")));
  assert.ok(res.findings.some((f) => f.ruleId === "CD-002" && f.message.includes("idempotency_key")));
  assert.ok(res.findings.some((f) => f.ruleId === "CD-005" && f.message.includes("VND")));
  assert.ok(res.findings.some((f) => f.ruleId === "CD-004"));
  assert.ok(res.findings.some((f) => f.ruleId === "CD-006"));
});

test("ContractDiffEngine detects agent-manifest peer_policy widening and tool removal", () => {
  const p = ContractDiffEngine.PRESETS.agent_manifest_v03;
  const res = ContractDiffEngine.analyze(p.baseline, p.candidate);
  assert.equal(res.ok, true);
  assert.equal(res.format, "agent-manifest");
  assert.equal(res.recommendedBump, "MAJOR");
  assert.ok(res.findings.some((f) => f.ruleId === "CD-008" && f.path === "$.allowed_peers"));
  assert.ok(res.findings.some((f) => f.ruleId === "CD-007" && f.message.includes("quote_slip")));
  assert.ok(res.findings.some((f) => f.ruleId === "CD-009" && f.path === "$.deployment.direct_byok"));
});

test("ContractDiffEngine scores non-breaking JSON Schema additions as MINOR", () => {
  const p = ContractDiffEngine.PRESETS.json_schema_order;
  const res = ContractDiffEngine.analyze(p.baseline, p.candidate);
  assert.equal(res.ok, true);
  assert.equal(res.format, "json-schema");
  assert.equal(res.recommendedBump, "MINOR");
  assert.equal(res.summary.breaking, 0);
  assert.ok(res.summary.nonBreaking >= 3);
});

test("ContractDiffEngine refuses invalid or empty JSON cleanly", () => {
  assert.equal(ContractDiffEngine.analyze("", "{}").ok, false);
  assert.equal(ContractDiffEngine.analyze("{bad", "{}").ok, false);
  assert.equal(ContractDiffEngine.analyze("[]", "{}").ok, false);
  assert.equal(ContractDiffEngine.inspectRule("CD-999").ok, false);
  assert.equal(ContractDiffEngine.inspectRule("cd-001").ok, true);
});

test("ContractDiffEngine exports clean Markdown report", () => {
  const p = ContractDiffEngine.PRESETS.openapi_payments;
  const res = ContractDiffEngine.analyze(p.baseline, p.candidate);
  const md = ContractDiffEngine.exportMarkdownReport(res);
  assert.match(md, /# ContractDiff Compatibility Report/);
  assert.match(md, /CD-001/);
  assert.match(md, /## Migration Checklist/);
});

test("Agentic network passes runtime validateNetwork and stays under CALL_BUDGET", async () => {
  const loaded = await loadBundle();
  const validation = validateNetwork(loaded.network);
  assert.deepEqual(validation.errors, []);

  const registry = await createPageRegistry();
  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: registry,
    baseOrigin: BASE,
    displayOrigin: "localhost:8080",
    trace: new TraceBus(),
    isTop: true,
    frontMan: loaded.network.findFrontMan(),
    history: [],
    llm: new ScriptedModel([]),
    confirmWebsiteActions: async () => true,
  };
  const spec = loaded.network.getAgentSpec(ctx.frontMan);
  const table = await buildToolTable(ctx, spec, [], null);
  const budgetChars = JSON.stringify({ instructions: spec.instructions, tools: table.toolSchemas }).length;
  assert.ok(budgetChars < CALL_BUDGET, `Prompt+tools (${budgetChars}) exceeded ${CALL_BUDGET}`);
  assert.ok(table.toolByName.has("website_get_diff_state"));
  assert.ok(table.toolByName.has("website_promote_candidate_to_baseline"));
});

test("Scripted agent run loads preset, reads state, and guards irreversible baseline promotion", async () => {
  const loaded = await loadBundle();
  const registry = await createPageRegistry();
  const initialVersion = App.page.readState().stateVersion;

  const model = new ScriptedModel([
    {
      tool: "website_load_preset",
      arguments: { presetId: "agent_manifest_v03" },
    },
    {
      tool: "website_promote_candidate_to_baseline",
      arguments: { expectedVersion: initialVersion + 1, releaseNote: "Approved v0.3 manifest" },
    },
    {
      text: "Preset loaded and promoted after confirmation.",
    },
  ]);

  let confirmPrompted = false;
  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: registry,
    baseOrigin: BASE,
    displayOrigin: "localhost:8080",
    trace: new TraceBus(),
    isTop: true,
    frontMan: loaded.network.findFrontMan(),
    history: [],
    llm: model,
    confirmWebsiteActions: async (items) => {
      confirmPrompted = true;
      const preview = AssistantMount.dialogContent(items[0]);
      assert.equal(preview.title, "Promote candidate to baseline?");
      assert.equal(preview.refusal, undefined);
      assert.equal(preview.details["New baseline"], "agent-manifest-v0.3-draft.json");
      return true;
    },
  };

  const out = await runAgent(ctx, ctx.frontMan, "Load agent_manifest_v03 and promote it.");
  assert.equal(confirmPrompted, true);
  assert.match(out.text, /promoted/i);
  assert.equal(App.page.readState().promotedCount, 1);

  // Version mismatch refusal on checkPromoteBaseline
  const staleCheck = AssistantMount.reviewDetails("promote_candidate_to_baseline", { expectedVersion: 1 });
  assert.ok(staleCheck.refusal);
});

test("BridgeActions shares only read-only public actions and never leaks privateNotes", async () => {
  const bridgeRegistry = await createBridgeRegistry();
  const names = bridgeRegistry.catalog({ base: BASE, network: NETWORK_NAME }).map((a) => a.name);
  assert.deepEqual(names.sort(), ["get_diff_state", "inspect_rule", "run_diff"]);

  const loaded = await loadBundle();
  const model = new ScriptedModel([
    { tool: "website_get_diff_state", arguments: {} },
    { tool: "website_inspect_rule", arguments: { ruleId: "CD-008" } },
    { text: "Checked bridge state and rule CD-008." },
  ]);
  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: bridgeRegistry,
    baseOrigin: BASE,
    displayOrigin: "localhost:8080",
    trace: new TraceBus(),
    isTop: false,
    frontMan: loaded.network.findFrontMan(),
    history: [],
    llm: model,
  };

  const out = await runAgent(ctx, ctx.frontMan, "Check bridge capabilities and rule CD-008.");
  assert.match(out.text, /CD-008/);
  const toolResults = model.toolResults(2);
  assert.equal(toolResults[0].status, "succeeded");
  assert.equal(toolResults[0].result.ok, true);
  assert.equal(JSON.stringify(toolResults[0]).includes("Internal release gate"), false);
  assert.equal(toolResults[1].status, "succeeded");
  assert.equal(toolResults[1].result.ok, true);
  assert.equal(toolResults[1].result.rule.id, "CD-008");
});
