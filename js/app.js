import { ContractDiffEngine } from "./diff-engine.js";

/**
 * Interactive ContractDiff page controller.
 *
 * Exposes a deterministic state reader and operations shared between the manual
 * DOM controls and the Open Agentic Web assistant (via site-actions.js).
 */
export class ContractDiffPage {
  constructor() {
    this.stateVersion = 1;
    this.promotedCount = 0;
    this.presetId = "openapi_payments";
    this.baselineLabel = ContractDiffEngine.PRESETS.openapi_payments.baselineLabel;
    this.candidateLabel = ContractDiffEngine.PRESETS.openapi_payments.candidateLabel;
    this.baselineText = JSON.stringify(ContractDiffEngine.PRESETS.openapi_payments.baseline, null, 2);
    this.candidateText = JSON.stringify(ContractDiffEngine.PRESETS.openapi_payments.candidate, null, 2);
    // Held in page-local private memory (analogous to sly_data); never exported over the peer bridge.
    this.privateNotes = "Internal release gate: require SemVer MAJOR approval when riskScore >= 25.";
    this.promotionLog = [];
    this.lastAnalysis = ContractDiffEngine.analyze(this.baselineText, this.candidateText, {
      baselineLabel: this.baselineLabel,
      candidateLabel: this.candidateLabel,
    });
  }

  /**
   * Bind DOM elements when running in a browser or StubDocument test environment.
   */
  bindDom() {
    if (typeof document === "undefined") {
      return;
    }
    this.presetSelect = document.querySelector("#preset-select");
    this.baselineInput = document.querySelector("#baseline-input");
    this.candidateInput = document.querySelector("#candidate-input");
    this.peerUrlInput = document.querySelector("#peer-url-input");
    this.bumpBadge = document.querySelector("#semver-badge");
    this.riskValue = document.querySelector("#risk-score");
    this.summaryLine = document.querySelector("#diff-summary");
    this.findingsBody = document.querySelector("#findings-body");
    this.checklistEl = document.querySelector("#migration-checklist");
    this.statusBanner = document.querySelector("#page-status");
    this.promoteBtn = document.querySelector("#promote-btn");
    this.runBtn = document.querySelector("#run-diff-btn");
    this.fetchPeerBtn = document.querySelector("#fetch-peer-btn");
    this.exportBtn = document.querySelector("#export-md-btn");
    this.markdownOut = document.querySelector("#markdown-output");

    if (this.presetSelect && this.presetSelect.options && this.presetSelect.options.length === 0) {
      for (const preset of Object.values(ContractDiffEngine.PRESETS)) {
        const opt = new Option(preset.name, preset.id);
        this.presetSelect.appendChild(opt);
      }
      this.presetSelect.value = this.presetId;
    }

    if (this.baselineInput && !this.baselineInput.value) {
      this.baselineInput.value = this.baselineText;
    }
    if (this.candidateInput && !this.candidateInput.value) {
      this.candidateInput.value = this.candidateText;
    }

    this.presetSelect?.addEventListener?.("change", () => {
      this.loadPreset({ presetId: this.presetSelect.value });
    });
    this.runBtn?.addEventListener?.("click", () => {
      this.setSpecs({
        baselineJson: this.baselineInput?.value ?? this.baselineText,
        candidateJson: this.candidateInput?.value ?? this.candidateText,
        baselineLabel: this.baselineLabel,
        candidateLabel: this.candidateLabel,
      });
    });
    this.promoteBtn?.addEventListener?.("click", () => {
      const res = this.promoteCandidateToBaseline({
        expectedVersion: this.stateVersion,
        releaseNote: "Promoted from interactive UI",
      });
      if (!res.ok && this.statusBanner) {
        this.statusBanner.textContent = res.reason;
      }
    });
    this.exportBtn?.addEventListener?.("click", () => {
      if (this.markdownOut) {
        this.markdownOut.value = ContractDiffEngine.exportMarkdownReport(this.lastAnalysis);
      }
    });
    this.fetchPeerBtn?.addEventListener?.("click", () => {
      this.loadPeerManifestFromUrl();
    });

    this.render();
  }

  /**
   * Fetch a CORS-enabled peer Open Agentic Web manifest into the candidate editor.
   */
  async loadPeerManifestFromUrl() {
    const url = (this.peerUrlInput?.value || "").trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      if (this.statusBanner) {
        this.statusBanner.textContent = "Enter a valid http(s) URL to a CORS-enabled agent-manifest.json.";
      }
      return { ok: false, reason: "Invalid URL." };
    }
    try {
      const res = await fetch(url, { mode: "cors" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const txt = await res.text();
      return this.setSpecs({
        baselineJson: this.baselineText,
        candidateJson: txt,
        baselineLabel: this.baselineLabel,
        candidateLabel: new URL(url).host + "/agent-manifest.json",
      });
    } catch (error) {
      const msg = `Could not fetch peer manifest (${error.message}). Ensure the peer sends Access-Control-Allow-Origin: *.`;
      if (this.statusBanner) {
        this.statusBanner.textContent = msg;
      }
      return { ok: false, reason: msg };
    }
  }

  /**
   * Render current diff results into DOM controls when present.
   */
  render() {
    if (this.baselineInput) {
      this.baselineInput.value = this.baselineText;
    }
    if (this.candidateInput) {
      this.candidateInput.value = this.candidateText;
    }
    if (this.presetSelect) {
      this.presetSelect.value = this.presetId;
    }
    if (!this.lastAnalysis || !this.lastAnalysis.ok) {
      return;
    }
    if (this.bumpBadge) {
      this.bumpBadge.textContent = `SemVer: ${this.lastAnalysis.recommendedBump}`;
      this.bumpBadge.dataset.bump = this.lastAnalysis.recommendedBump;
    }
    if (this.riskValue) {
      this.riskValue.textContent = `${this.lastAnalysis.riskScore}/100`;
    }
    if (this.summaryLine) {
      const s = this.lastAnalysis.summary;
      this.summaryLine.textContent = `${this.lastAnalysis.format} · ${s.breaking} breaking · ${s.warning} warnings · ${s.nonBreaking} non-breaking · ${s.patch} patch (state v${this.stateVersion})`;
    }
    if (this.findingsBody && typeof document.createElement === "function") {
      this.findingsBody.textContent = "";
      for (const f of this.lastAnalysis.findings) {
        const tr = document.createElement("tr");
        for (const text of [f.ruleId, f.severity, f.bump, f.path, f.message]) {
          const td = document.createElement("td");
          td.textContent = text;
          tr.appendChild(td);
        }
        this.findingsBody.appendChild(tr);
      }
    }
    if (this.checklistEl && typeof document.createElement === "function") {
      this.checklistEl.textContent = "";
      const items = this.lastAnalysis.migrationChecklist.length
        ? this.lastAnalysis.migrationChecklist
        : ["No breaking or warning items detected."];
      for (const line of items) {
        const li = document.createElement("li");
        li.textContent = line;
        this.checklistEl.appendChild(li);
      }
    }
    if (this.markdownOut) {
      this.markdownOut.value = ContractDiffEngine.exportMarkdownReport(this.lastAnalysis);
    }
  }

  /**
   * Read public page state (excludes privateNotes).
   */
  readState() {
    const presets = Object.values(ContractDiffEngine.PRESETS).map((p) => ({
      id: p.id,
      name: p.name,
      formatLabel: p.formatLabel,
    }));
    const siteFacts = {
      name: "ContractDiff",
      purpose: "Client-side OpenAPI 3.0, JSON Schema, and Open Agentic Web manifest breaking-change auditor.",
      supportedFormats: ["openapi", "agent-manifest", "json-schema", "generic-json"],
      cannotDo: [
        "Cannot deploy APIs, publish packages to npm/PyPI, or modify remote servers.",
        "Cannot access private authenticated endpoints that block browser CORS.",
        "Cannot guarantee runtime business logic compatibility beyond schema and manifest contracts.",
      ],
      ruleCount: ContractDiffEngine.RULES.length,
    };
    return {
      ok: true,
      stateVersion: this.stateVersion,
      promotedCount: this.promotedCount,
      activePresetId: this.presetId,
      baselineLabel: this.baselineLabel,
      candidateLabel: this.candidateLabel,
      presets: presets,
      lastAnalysis: this.lastAnalysis,
      promotionLog: this.promotionLog.slice(-5),
      siteFacts: siteFacts,
    };
  }

  /**
   * Load one of the built-in contract presets and re-run the diff.
   */
  loadPreset({ presetId }) {
    const preset = ContractDiffEngine.PRESETS[presetId];
    if (!preset) {
      return {
        ok: false,
        reason: `Unknown preset "${presetId}". Available presets: ${Object.keys(ContractDiffEngine.PRESETS).join(", ")}.`,
      };
    }
    this.presetId = preset.id;
    this.baselineLabel = preset.baselineLabel;
    this.candidateLabel = preset.candidateLabel;
    this.baselineText = JSON.stringify(preset.baseline, null, 2);
    this.candidateText = JSON.stringify(preset.candidate, null, 2);
    this.stateVersion += 1;
    this.lastAnalysis = ContractDiffEngine.analyze(this.baselineText, this.candidateText, {
      baselineLabel: this.baselineLabel,
      candidateLabel: this.candidateLabel,
    });
    if (this.statusBanner) {
      this.statusBanner.textContent = `Loaded preset "${preset.name}".`;
    }
    this.render();
    return {
      ok: true,
      presetId: this.presetId,
      stateVersion: this.stateVersion,
      analysis: this.lastAnalysis,
    };
  }

  /**
   * Validate and store custom baseline/candidate specs, then run diff.
   */
  setSpecs({ baselineJson, candidateJson, baselineLabel, candidateLabel }) {
    const analysis = ContractDiffEngine.analyze(baselineJson, candidateJson, {
      baselineLabel: baselineLabel || "custom-baseline.json",
      candidateLabel: candidateLabel || "custom-candidate.json",
    });
    if (!analysis.ok) {
      if (this.statusBanner) {
        this.statusBanner.textContent = analysis.reason;
      }
      return analysis;
    }
    this.presetId = "custom";
    this.baselineLabel = analysis.baselineLabel;
    this.candidateLabel = analysis.candidateLabel;
    this.baselineText = typeof baselineJson === "string" ? baselineJson : JSON.stringify(baselineJson, null, 2);
    this.candidateText = typeof candidateJson === "string" ? candidateJson : JSON.stringify(candidateJson, null, 2);
    this.stateVersion += 1;
    this.lastAnalysis = analysis;
    if (this.statusBanner) {
      this.statusBanner.textContent = `Diff updated (${analysis.recommendedBump}, risk ${analysis.riskScore}/100).`;
    }
    this.render();
    return {
      ok: true,
      stateVersion: this.stateVersion,
      analysis: this.lastAnalysis,
    };
  }

  /**
   * Run a read-only diff on provided specs or on the currently loaded editor specs.
   */
  runDiff({ baselineJson, candidateJson, baselineLabel, candidateLabel } = {}) {
    const b = baselineJson !== undefined ? baselineJson : this.baselineText;
    const c = candidateJson !== undefined ? candidateJson : this.candidateText;
    return ContractDiffEngine.analyze(b, c, {
      baselineLabel: baselineLabel || this.baselineLabel,
      candidateLabel: candidateLabel || this.candidateLabel,
    });
  }

  /**
   * Inspect a specific rule definition by ruleId.
   */
  inspectRule({ ruleId }) {
    return ContractDiffEngine.inspectRule(ruleId);
  }

  /**
   * Read-only preflight check before irreversible baseline promotion.
   */
  checkPromoteBaseline({ expectedVersion }) {
    if (typeof expectedVersion !== "number" || expectedVersion !== this.stateVersion) {
      return {
        ok: false,
        reason: `State version mismatch (expected ${this.stateVersion}, got ${expectedVersion}). Read state again before promoting.`,
      };
    }
    const candCheck = ContractDiffEngine.parseSpec(this.candidateText, "Candidate");
    if (!candCheck.ok) {
      return candCheck;
    }
    if (this.baselineText.trim() === this.candidateText.trim()) {
      return {
        ok: false,
        reason: "Baseline and candidate are already identical; nothing to promote.",
      };
    }
    return {
      ok: true,
      stateVersion: this.stateVersion,
      baselineLabel: this.baselineLabel,
      candidateLabel: this.candidateLabel,
      recommendedBump: this.lastAnalysis?.recommendedBump || "NONE",
      riskScore: this.lastAnalysis?.riskScore || 0,
    };
  }

  /**
   * Irreversible action: promote the current candidate spec to become the new baseline.
   */
  promoteCandidateToBaseline({ expectedVersion, releaseNote }) {
    const check = this.checkPromoteBaseline({ expectedVersion });
    if (!check.ok) {
      return check;
    }
    const previousLabel = this.baselineLabel;
    this.baselineText = this.candidateText;
    this.baselineLabel = this.candidateLabel;
    this.promotedCount += 1;
    this.stateVersion += 1;
    const entry = {
      promotionId: `PROMO-${this.promotedCount}`,
      previousBaseline: previousLabel,
      newBaseline: this.baselineLabel,
      recommendedBumpBeforePromote: check.recommendedBump,
      riskScoreBeforePromote: check.riskScore,
      releaseNote: String(releaseNote || "Baseline promoted").trim().slice(0, 140),
    };
    this.promotionLog.push(entry);
    this.lastAnalysis = ContractDiffEngine.analyze(this.baselineText, this.candidateText, {
      baselineLabel: this.baselineLabel,
      candidateLabel: this.candidateLabel,
    });
    if (this.statusBanner) {
      this.statusBanner.textContent = `Promoted ${this.baselineLabel} to baseline (${entry.promotionId}).`;
    }
    this.render();
    return {
      ok: true,
      stateVersion: this.stateVersion,
      promotedCount: this.promotedCount,
      promotion: entry,
      analysis: this.lastAnalysis,
    };
  }
}

export class App {
  static page = new ContractDiffPage();
}

if (typeof document !== "undefined") {
  App.page.bindDom();
}
