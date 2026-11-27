import { App } from "./js/app.js";
import { ContractDiffEngine } from "./js/diff-engine.js";

/**
 * Registers ContractDiff's page operations as Open Agentic Web website_* tools.
 */
class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getStateAction());
    actions.register(SiteActions.loadPresetAction());
    actions.register(SiteActions.setSpecsAction());
    actions.register(SiteActions.runDiffAction());
    actions.register(SiteActions.inspectRuleAction());
    actions.register(SiteActions.promoteBaselineAction());
  }

  static getStateAction() {
    return {
      name: "get_diff_state",
      description: "Read the active preset, loaded baseline/candidate labels, current stateVersion, last diff summary, findings, and site capabilities/limits.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.readState(),
    };
  }

  static loadPresetAction() {
    return {
      name: "load_preset",
      description: "Load one of the built-in contract comparison presets and immediately compute its compatibility diff.",
      effect: "write",
      inputSchema: {
        type: "object",
        properties: {
          presetId: {
            type: "string",
            enum: Object.keys(ContractDiffEngine.PRESETS),
            description: "Preset identifier to load into the workbench.",
          },
        },
        required: ["presetId"],
        additionalProperties: false,
      },
      execute: (args) => App.page.loadPreset(args),
    };
  }

  static setSpecsAction() {
    return {
      name: "set_specs",
      description: "Replace the baseline and candidate JSON contracts in the workbench and run a full compatibility diff.",
      effect: "write",
      inputSchema: {
        type: "object",
        properties: {
          baselineJson: {
            type: "string",
            description: "Baseline JSON specification string.",
          },
          candidateJson: {
            type: "string",
            description: "Candidate JSON specification string.",
          },
          baselineLabel: {
            type: "string",
            description: "Optional display label for baseline.",
          },
          candidateLabel: {
            type: "string",
            description: "Optional display label for candidate.",
          },
        },
        required: ["baselineJson", "candidateJson"],
        additionalProperties: false,
      },
      execute: (args) => App.page.setSpecs(args),
    };
  }

  static runDiffAction() {
    return {
      name: "run_diff",
      description: "Run a read-only compatibility diff on supplied baselineJson and candidateJson strings, or on the currently loaded workbench specs if omitted.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          baselineJson: {
            type: "string",
            description: "Optional baseline JSON contract string.",
          },
          candidateJson: {
            type: "string",
            description: "Optional candidate JSON contract string.",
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
      execute: (args) => App.page.runDiff(args || {}),
    };
  }

  static inspectRuleAction() {
    return {
      name: "inspect_rule",
      description: "Inspect a deterministic compatibility rule (CD-001 through CD-012) including severity, SemVer bump, rationale, and remediation.",
      effect: "read",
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
      execute: (args) => App.page.inspectRule(args),
    };
  }

  static promoteBaselineAction() {
    return {
      name: "promote_candidate_to_baseline",
      description: "Promote the current candidate contract to replace the baseline contract. Requires the current stateVersion from website_get_diff_state and asks the visitor to confirm first.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        properties: {
          expectedVersion: {
            type: "integer",
            minimum: 1,
            description: "Current stateVersion read from website_get_diff_state.",
          },
          releaseNote: {
            type: "string",
            description: "Short note explaining why the candidate is being promoted.",
          },
        },
        required: ["expectedVersion"],
        additionalProperties: false,
      },
      execute: (args) => App.page.promoteCandidateToBaseline(args),
    };
  }
}

export function registerActions(actions) {
  SiteActions.registerActions(actions);
}
