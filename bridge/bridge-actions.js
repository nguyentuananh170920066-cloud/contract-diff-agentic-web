import { ContractDiffEngine } from "../js/diff-engine.js";

/**
 * Strictly read-only actions shared with any Open Agentic Web peer site via
 * the action bridge. Never reads page-local privateNotes or mutates workbench state.
 */
class BridgeActions {
  // All three bridge actions are pure/public (built-in presets, rule catalog, or caller-supplied specs).
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.getStateAction());
    actions.register(BridgeActions.runDiffAction());
    actions.register(BridgeActions.inspectRuleAction());
  }

  static getStateAction() {
    return {
      name: "get_diff_state",
      description: "Read ContractDiff's supported contract formats, built-in preset summaries, rule count, and site limits. Returns only public metadata.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => ({
        ok: true,
        supportedFormats: ["openapi", "agent-manifest", "json-schema", "generic-json"],
        presets: Object.values(ContractDiffEngine.PRESETS).map((p) => ({
          id: p.id,
          name: p.name,
          formatLabel: p.formatLabel,
        })),
        ruleIds: ContractDiffEngine.RULES.map((r) => r.id),
      }),
    };
  }

  static runDiffAction() {
    return {
      name: "run_diff",
      description: "Compare a baselineJson and candidateJson contract (OpenAPI 3.0, JSON Schema, or agent-manifest.json) and return deterministic findings, SemVer bump, and riskScore.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {
          baselineJson: {
            type: "string",
            description: "Baseline JSON specification string. Defaults to the built-in OpenAPI preset if omitted.",
          },
          candidateJson: {
            type: "string",
            description: "Candidate JSON specification string. Defaults to the built-in OpenAPI preset if omitted.",
          },
          baselineLabel: {
            type: "string",
            description: "Optional baseline label.",
          },
          candidateLabel: {
            type: "string",
            description: "Optional candidate label.",
          },
        },
        additionalProperties: false,
      },
      execute: (args = {}) => {
        const preset = ContractDiffEngine.PRESETS.openapi_payments;
        const b = args.baselineJson !== undefined ? args.baselineJson : preset.baseline;
        const c = args.candidateJson !== undefined ? args.candidateJson : preset.candidate;
        return ContractDiffEngine.analyze(b, c, {
          baselineLabel: args.baselineLabel || preset.baselineLabel,
          candidateLabel: args.candidateLabel || preset.candidateLabel,
        });
      },
    };
  }

  static inspectRuleAction() {
    return {
      name: "inspect_rule",
      description: "Look up a deterministic ContractDiff rule (CD-001..CD-012) by ruleId.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {
          ruleId: {
            type: "string",
            description: "Rule identifier such as CD-001.",
          },
        },
        required: ["ruleId"],
        additionalProperties: false,
      },
      execute: (args) => ContractDiffEngine.inspectRule(args?.ruleId),
    };
  }
}

export function registerActions(actions) {
  BridgeActions.registerActions(actions);
}
