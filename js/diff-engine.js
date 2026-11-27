/**
 * Deterministic client-side contract diff engine for OpenAPI 3.x JSON,
 * JSON Schema, and Open Agentic Web manifests (MVP Profile 0.3).
 *
 * Pure ES module with zero DOM or network dependencies.
 */
export class ContractDiffEngine {
  /**
   * Catalog of deterministic compatibility and security drift rules.
   */
  static RULES = [
    {
      id: "CD-001",
      severity: "BREAKING",
      bump: "MAJOR",
      title: "Endpoint or HTTP method removed",
      rationale: "Existing consumers calling the removed path/method will receive 404/405 failures.",
      remediation: "Keep a deprecated alias or bump the API major version with a sunset header.",
    },
    {
      id: "CD-002",
      severity: "BREAKING",
      bump: "MAJOR",
      title: "New required property or parameter added",
      rationale: "Callers sending payloads valid under the baseline contract will fail validation.",
      remediation: "Make the field optional with a server-side default or release a new major version.",
    },
    {
      id: "CD-003",
      severity: "BREAKING",
      bump: "MAJOR",
      title: "Response or schema property removed",
      rationale: "Downstream parsers expecting the removed property can crash or miscompute state.",
      remediation: "Retain the field as deprecated during a migration window.",
    },
    {
      id: "CD-004",
      severity: "BREAKING",
      bump: "MAJOR",
      title: "Property type changed or narrowed",
      rationale: "Changing primitive/container types breaks typed clients and deserializers.",
      remediation: "Introduce a new versioned field name or accept a union during transition.",
    },
    {
      id: "CD-005",
      severity: "BREAKING",
      bump: "MAJOR",
      title: "Enum values removed",
      rationale: "Clients emitting previously valid enum literals will be rejected.",
      remediation: "Continue accepting legacy enum values and map them internally.",
    },
    {
      id: "CD-006",
      severity: "BREAKING",
      bump: "MAJOR",
      title: "Numeric or length constraint tightened",
      rationale: "Raising minimum/minLength or lowering maximum/maxLength rejects previously valid inputs.",
      remediation: "Warn callers via documentation first, or enforce stricter limits only in v+1.",
    },
    {
      id: "CD-007",
      severity: "BREAKING",
      bump: "MAJOR",
      title: "Agent tool removed or renamed in agent-manifest.json",
      rationale: "Peer agents or host runtimes invoking the removed website_* tool will fail.",
      remediation: "Preserve a compatibility action wrapper or increment the manifest major revision.",
    },
    {
      id: "CD-008",
      severity: "WARNING",
      bump: "MAJOR",
      title: "Peer origin trust policy widened",
      rationale: "Switching peer_policy from closed to open or adding wildcard '*' origins expands cross-origin exposure.",
      remediation: "Restrict allowed_peers to explicit HTTPS origins verified via consent cards.",
    },
    {
      id: "CD-009",
      severity: "WARNING",
      bump: "MINOR",
      title: "Private context (sly_data) allow-list or deployment boundary changed",
      rationale: "Modifying sly_data rules or disabling browser_mock/direct_byok alters privacy guarantees.",
      remediation: "Audit allowed sly_data keys and verify no PII/credentials cross origin boundaries.",
    },
    {
      id: "CD-010",
      severity: "NON_BREAKING",
      bump: "MINOR",
      title: "Optional property, endpoint, enum value, or agent tool added",
      rationale: "Backward-compatible expansion that existing clients can safely ignore.",
      remediation: "Document the addition in changelog and bump MINOR version.",
    },
    {
      id: "CD-011",
      severity: "NON_BREAKING",
      bump: "MINOR",
      title: "Validation constraint relaxed",
      rationale: "Accepting a wider range or dropping a required constraint remains backward-compatible for senders.",
      remediation: "Confirm downstream consumers tolerate relaxed bounds and bump MINOR version.",
    },
    {
      id: "CD-012",
      severity: "PATCH",
      bump: "PATCH",
      title: "Documentation, metadata, or version string updated",
      rationale: "Non-structural update with no runtime payload or trust-boundary impact.",
      remediation: "Safe for PATCH release.",
    },
  ];

  /**
   * Built-in realistic spec pairs for instant zero-key inspection.
   */
  static PRESETS = {
    openapi_payments: {
      id: "openapi_payments",
      name: "OpenAPI 3.0 — Payments API (v1.4 -> v2.0)",
      formatLabel: "OpenAPI 3.0",
      baselineLabel: "payments-openapi-v1.4.json",
      candidateLabel: "payments-openapi-v2.0.json",
      baseline: {
        openapi: "3.0.3",
        info: { title: "LedgerPay API", version: "1.4.0" },
        paths: {
          "/v1/charges": {
            post: {
              summary: "Create a charge",
              requestBody: {
                required: true,
                content: {
                  "application/json": {
                    schema: {
                      type: "object",
                      required: ["amount", "currency"],
                      properties: {
                        amount: { type: "integer", minimum: 100, maximum: 5000000 },
                        currency: { type: "string", enum: ["USD", "EUR", "VND"] },
                        note: { type: "string", maxLength: 200 },
                      },
                    },
                  },
                },
              },
              responses: {
                "200": {
                  description: "Charge created",
                  content: {
                    "application/json": {
                      schema: {
                        type: "object",
                        required: ["id", "status", "receipt_url"],
                        properties: {
                          id: { type: "string" },
                          status: { type: "string", enum: ["succeeded", "pending"] },
                          receipt_url: { type: "string" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          "/v1/refunds/{id}": {
            get: {
              summary: "Fetch refund status",
              responses: { "200": { description: "OK" } },
            },
          },
        },
      },
      candidate: {
        openapi: "3.0.3",
        info: { title: "LedgerPay API", version: "2.0.0" },
        paths: {
          "/v1/charges": {
            post: {
              summary: "Create an idempotent charge",
              requestBody: {
                required: true,
                content: {
                  "application/json": {
                    schema: {
                      type: "object",
                      required: ["amount", "currency", "idempotency_key"],
                      properties: {
                        amount: { type: "number", minimum: 500, maximum: 5000000 },
                        currency: { type: "string", enum: ["USD", "EUR"] },
                        idempotency_key: { type: "string", minLength: 12 },
                        note: { type: "string", maxLength: 500 },
                        webhook_metadata: { type: "object" },
                      },
                    },
                  },
                },
              },
              responses: {
                "200": {
                  description: "Charge created",
                  content: {
                    "application/json": {
                      schema: {
                        type: "object",
                        required: ["id", "status"],
                        properties: {
                          id: { type: "string" },
                          status: { type: "string", enum: ["succeeded", "pending", "requires_action"] },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    agent_manifest_v03: {
      id: "agent_manifest_v03",
      name: "Agentic Web — Manifest Trust Audit (v0.2 -> v0.3)",
      formatLabel: "Open Agentic Web Manifest",
      baselineLabel: "agent-manifest-v0.2.json",
      candidateLabel: "agent-manifest-v0.3-draft.json",
      baseline: {
        brand: "Harbor Desk Assistant",
        networks: [{ name: "harbor_desk", front_man: "desk_front", hocon: "./harbor_desk.network.json" }],
        allowed_peers: ["https://trusted-tours.example"],
        peer_policy: { mode: "closed", deny_origins: [] },
        deployment: { mode: "static", direct_byok: true, self_contained_runtime: true },
        actions: {
          version: 1,
          module: "./site-actions.js",
          bridge: "./bridge/action-bridge.html",
          agentTools: ["get_desk_state", "search_berths", "quote_slip", "book_berth"],
        },
      },
      candidate: {
        brand: "Harbor Desk Assistant",
        networks: [{ name: "harbor_desk", front_man: "desk_front", hocon: "./harbor_desk.network.json" }],
        allowed_peers: ["*"],
        peer_policy: { mode: "open", deny_origins: [] },
        deployment: { mode: "static", direct_byok: false, self_contained_runtime: true },
        actions: {
          version: 1,
          module: "./site-actions.js",
          bridge: "./bridge/action-bridge.html",
          agentTools: ["get_desk_state", "search_berths", "reserve_berth_v2", "export_schedule"],
        },
      },
    },
    json_schema_order: {
      id: "json_schema_order",
      name: "JSON Schema — Order Event (Non-Breaking Minor)",
      formatLabel: "JSON Schema",
      baselineLabel: "order-event-v1.1.0.schema.json",
      candidateLabel: "order-event-v1.2.0.schema.json",
      baseline: {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        title: "OrderFulfilled",
        type: "object",
        required: ["orderId", "totalCents"],
        properties: {
          orderId: { type: "string", minLength: 8 },
          totalCents: { type: "integer", minimum: 0 },
          priority: { type: "string", enum: ["standard", "express"] },
        },
      },
      candidate: {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        title: "OrderFulfilled",
        description: "Emitted after warehouse handoff is verified.",
        type: "object",
        required: ["orderId", "totalCents"],
        properties: {
          orderId: { type: "string", minLength: 6 },
          totalCents: { type: "integer", minimum: 0 },
          priority: { type: "string", enum: ["standard", "express", "overnight"] },
          shippingNotes: { type: "string", maxLength: 300 },
        },
      },
    },
  };

  /**
   * Look up a rule by ID.
   *
   * :param ruleId: Rule identifier such as "CD-001".
   * :return: Result object with rule details or refusal reason.
   */
  static inspectRule(ruleId) {
    const normalized = String(ruleId || "").trim().toUpperCase();
    const rule = ContractDiffEngine.RULES.find((entry) => entry.id === normalized);
    if (!rule) {
      return {
        ok: false,
        reason: `Unknown rule "${ruleId}". Valid rules: ${ContractDiffEngine.RULES.map((r) => r.id).join(", ")}.`,
      };
    }
    return { ok: true, rule: { ...rule } };
  }

  /**
   * Parse JSON text or pass through a plain object.
   *
   * :param input: JSON string or object.
   * :param label: Name shown in error messages.
   * :return: { ok: true, value } or { ok: false, reason }.
   */
  static parseSpec(input, label) {
    if (input !== null && typeof input === "object" && !Array.isArray(input)) {
      return { ok: true, value: input };
    }
    if (typeof input !== "string" || !input.trim()) {
      return { ok: false, reason: `${label} spec is empty. Provide a valid JSON object.` };
    }
    try {
      const parsed = JSON.parse(input);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { ok: false, reason: `${label} spec must be a JSON object at the top level.` };
      }
      return { ok: true, value: parsed };
    } catch (error) {
      return { ok: false, reason: `${label} JSON parse error: ${error.message}` };
    }
  }

  /**
   * Detect the specification family from top-level keys.
   *
   * :param baseline: Parsed baseline object.
   * :param candidate: Parsed candidate object.
   * :return: "openapi" | "agent-manifest" | "json-schema" | "generic-json".
   */
  static detectFormat(baseline, candidate) {
    const has = (key) => Boolean(baseline[key] || candidate[key]);
    if (has("openapi") || has("paths")) {
      return "openapi";
    }
    if (has("networks") || has("actions") || has("peer_policy") || has("allowed_peers")) {
      return "agent-manifest";
    }
    if (has("$schema") || has("properties") || has("required")) {
      return "json-schema";
    }
    return "generic-json";
  }

  /**
   * Create a structured finding backed by RULES metadata.
   */
  static makeFinding(ruleId, path, message, before, after) {
    const rule = ContractDiffEngine.RULES.find((r) => r.id === ruleId) || ContractDiffEngine.RULES[11];
    return {
      ruleId: rule.id,
      severity: rule.severity,
      bump: rule.bump,
      path: path,
      message: message,
      before: before === undefined ? null : before,
      after: after === undefined ? null : after,
      remediation: rule.remediation,
    };
  }

  /**
   * Compare two JSON objects and compute deterministic compatibility findings.
   *
   * :param baselineInput: Baseline JSON string or object.
   * :param candidateInput: Candidate JSON string or object.
   * :param options: Optional { baselineLabel, candidateLabel }.
   * :return: Analysis object with ok, format, recommendedBump, riskScore, summary, findings, migrationChecklist.
   */
  static analyze(baselineInput, candidateInput, options = {}) {
    const baseParsed = ContractDiffEngine.parseSpec(baselineInput, "Baseline");
    if (!baseParsed.ok) {
      return baseParsed;
    }
    const candParsed = ContractDiffEngine.parseSpec(candidateInput, "Candidate");
    if (!candParsed.ok) {
      return candParsed;
    }

    const baseline = baseParsed.value;
    const candidate = candParsed.value;
    const format = ContractDiffEngine.detectFormat(baseline, candidate);
    const findings = [];

    if (format === "openapi") {
      ContractDiffEngine.diffOpenApi(baseline, candidate, findings);
    } else if (format === "agent-manifest") {
      ContractDiffEngine.diffAgentManifest(baseline, candidate, findings);
    } else if (format === "json-schema") {
      ContractDiffEngine.diffSchema(baseline, candidate, "$", "request", findings);
    } else {
      ContractDiffEngine.diffGenericObject(baseline, candidate, "$", findings);
    }

    const summary = {
      total: findings.length,
      breaking: findings.filter((f) => f.severity === "BREAKING").length,
      warning: findings.filter((f) => f.severity === "WARNING").length,
      nonBreaking: findings.filter((f) => f.severity === "NON_BREAKING").length,
      patch: findings.filter((f) => f.severity === "PATCH").length,
    };

    let recommendedBump = "NONE";
    if (findings.some((f) => f.bump === "MAJOR")) {
      recommendedBump = "MAJOR";
    } else if (findings.some((f) => f.bump === "MINOR")) {
      recommendedBump = "MINOR";
    } else if (findings.some((f) => f.bump === "PATCH")) {
      recommendedBump = "PATCH";
    }

    const rawRisk = summary.breaking * 25 + summary.warning * 15 + summary.nonBreaking * 3 + summary.patch * 1;
    const riskScore = Math.min(100, rawRisk);

    const migrationChecklist = [];
    const seenHints = new Set();
    for (const f of findings) {
      if (f.severity === "BREAKING" || f.severity === "WARNING") {
        const line = `[${f.ruleId}] ${f.path}: ${f.remediation}`;
        if (!seenHints.has(line)) {
          seenHints.add(line);
          migrationChecklist.push(line);
        }
      }
    }

    return {
      ok: true,
      format: format,
      baselineLabel: options.baselineLabel || "baseline.json",
      candidateLabel: options.candidateLabel || "candidate.json",
      recommendedBump: recommendedBump,
      riskScore: riskScore,
      summary: summary,
      findings: findings,
      migrationChecklist: migrationChecklist,
    };
  }

  /**
   * Compare OpenAPI 3.x paths, methods, request bodies, and response schemas.
   */
  static diffOpenApi(base, cand, findings) {
    if ((base.info?.version || "") !== (cand.info?.version || "") || (base.info?.title || "") !== (cand.info?.title || "")) {
      findings.push(
        ContractDiffEngine.makeFinding(
          "CD-012",
          "$.info",
          "API info metadata updated.",
          `${base.info?.title || ""} ${base.info?.version || ""}`.trim(),
          `${cand.info?.title || ""} ${cand.info?.version || ""}`.trim()
        )
      );
    }

    const basePaths = base.paths || {};
    const candPaths = cand.paths || {};
    const httpMethods = ["get", "post", "put", "patch", "delete", "head", "options"];

    for (const pathKey of Object.keys(basePaths)) {
      if (!Object.hasOwn(candPaths, pathKey)) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-001", `$.paths.${pathKey}`, `Path "${pathKey}" was removed.`, Object.keys(basePaths[pathKey] || {}), null)
        );
        continue;
      }
      const bPath = basePaths[pathKey] || {};
      const cPath = candPaths[pathKey] || {};
      for (const method of httpMethods) {
        if (bPath[method] && !cPath[method]) {
          findings.push(
            ContractDiffEngine.makeFinding("CD-001", `$.paths.${pathKey}.${method}`, `Method ${method.toUpperCase()} removed from "${pathKey}".`, method, null)
          );
        } else if (!bPath[method] && cPath[method]) {
          findings.push(
            ContractDiffEngine.makeFinding("CD-010", `$.paths.${pathKey}.${method}`, `New method ${method.toUpperCase()} added to "${pathKey}".`, null, method)
          );
        } else if (bPath[method] && cPath[method]) {
          ContractDiffEngine.diffOperation(bPath[method], cPath[method], `$.paths.${pathKey}.${method}`, findings);
        }
      }
    }

    for (const pathKey of Object.keys(candPaths)) {
      if (!Object.hasOwn(basePaths, pathKey)) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-010", `$.paths.${pathKey}`, `New endpoint "${pathKey}" added.`, null, Object.keys(candPaths[pathKey] || {}))
        );
      }
    }
  }

  /**
   * Compare a single OpenAPI operation's requestBody and responses.
   */
  static diffOperation(bOp, cOp, prefix, findings) {
    const bReq = bOp.requestBody?.content?.["application/json"]?.schema;
    const cReq = cOp.requestBody?.content?.["application/json"]?.schema;
    if (!bOp.requestBody?.required && cOp.requestBody?.required) {
      findings.push(
        ContractDiffEngine.makeFinding("CD-002", `${prefix}.requestBody.required`, "Request body became required.", false, true)
      );
    }
    if (bReq && cReq) {
      ContractDiffEngine.diffSchema(bReq, cReq, `${prefix}.requestBody`, "request", findings);
    }

    const bResps = bOp.responses || {};
    const cResps = cOp.responses || {};
    for (const code of Object.keys(bResps)) {
      if (!Object.hasOwn(cResps, code)) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-003", `${prefix}.responses.${code}`, `Response status ${code} removed.`, code, null)
        );
        continue;
      }
      const bSchema = bResps[code]?.content?.["application/json"]?.schema;
      const cSchema = cResps[code]?.content?.["application/json"]?.schema;
      if (bSchema && cSchema) {
        ContractDiffEngine.diffSchema(bSchema, cSchema, `${prefix}.responses.${code}`, "response", findings);
      }
    }
    for (const code of Object.keys(cResps)) {
      if (!Object.hasOwn(bResps, code)) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-010", `${prefix}.responses.${code}`, `New response status ${code} added.`, null, code)
        );
      }
    }
  }

  /**
   * Compare two JSON Schemas in request or response direction.
   */
  static diffSchema(base, cand, path, direction, findings) {
    if (base.description !== cand.description && (base.description || cand.description)) {
      findings.push(
        ContractDiffEngine.makeFinding("CD-012", `${path}.description`, "Schema description changed.", base.description || "", cand.description || "")
      );
    }

    if (base.type && cand.type && base.type !== cand.type) {
      findings.push(
        ContractDiffEngine.makeFinding("CD-004", `${path}.type`, `Type changed from "${base.type}" to "${cand.type}".`, base.type, cand.type)
      );
    }

    if (Array.isArray(base.enum) && Array.isArray(cand.enum)) {
      const removed = base.enum.filter((val) => !cand.enum.includes(val));
      const added = cand.enum.filter((val) => !base.enum.includes(val));
      if (removed.length > 0) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-005", `${path}.enum`, `Enum values removed: ${removed.join(", ")}.`, base.enum, cand.enum)
        );
      }
      if (added.length > 0) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-010", `${path}.enum`, `Enum values added: ${added.join(", ")}.`, base.enum, cand.enum)
        );
      }
    }

    ContractDiffEngine.diffBounds(base, cand, path, findings);

    const bReq = new Set(Array.isArray(base.required) ? base.required : []);
    const cReq = new Set(Array.isArray(cand.required) ? cand.required : []);
    for (const field of cReq) {
      if (!bReq.has(field)) {
        const ruleId = direction === "request" ? "CD-002" : "CD-011";
        const msg =
          direction === "request"
            ? `Field "${field}" became required in request schema.`
            : `Field "${field}" became guaranteed (required) in response schema.`;
        findings.push(ContractDiffEngine.makeFinding(ruleId, `${path}.required`, msg, false, true));
      }
    }
    for (const field of bReq) {
      if (!cReq.has(field)) {
        const ruleId = direction === "request" ? "CD-011" : "CD-003";
        const msg =
          direction === "request"
            ? `Field "${field}" is no longer required in request schema.`
            : `Required response field "${field}" is no longer guaranteed.`;
        findings.push(ContractDiffEngine.makeFinding(ruleId, `${path}.required`, msg, true, false));
      }
    }

    const bProps = base.properties || {};
    const cProps = cand.properties || {};
    for (const prop of Object.keys(bProps)) {
      if (!Object.hasOwn(cProps, prop)) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-003", `${path}.properties.${prop}`, `Property "${prop}" removed.`, bProps[prop], null)
        );
      } else {
        ContractDiffEngine.diffSchema(bProps[prop], cProps[prop], `${path}.properties.${prop}`, direction, findings);
      }
    }
    for (const prop of Object.keys(cProps)) {
      if (!Object.hasOwn(bProps, prop)) {
        const isReq = cReq.has(prop);
        const ruleId = isReq && direction === "request" ? "CD-002" : "CD-010";
        const msg =
          isReq && direction === "request"
            ? `New required property "${prop}" added.`
            : `New optional property "${prop}" added.`;
        findings.push(ContractDiffEngine.makeFinding(ruleId, `${path}.properties.${prop}`, msg, null, cProps[prop]));
      }
    }
  }

  /**
   * Compare numeric and string length bounds on a schema node.
   */
  static diffBounds(base, cand, path, findings) {
    for (const key of ["minimum", "minLength"]) {
      if (typeof base[key] === "number" && typeof cand[key] === "number" && cand[key] !== base[key]) {
        const tighter = cand[key] > base[key];
        findings.push(
          ContractDiffEngine.makeFinding(
            tighter ? "CD-006" : "CD-011",
            `${path}.${key}`,
            `${key} ${tighter ? "tightened" : "relaxed"} from ${base[key]} to ${cand[key]}.`,
            base[key],
            cand[key]
          )
        );
      }
    }
    for (const key of ["maximum", "maxLength"]) {
      if (typeof base[key] === "number" && typeof cand[key] === "number" && cand[key] !== base[key]) {
        const tighter = cand[key] < base[key];
        findings.push(
          ContractDiffEngine.makeFinding(
            tighter ? "CD-006" : "CD-011",
            `${path}.${key}`,
            `${key} ${tighter ? "tightened" : "relaxed"} from ${base[key]} to ${cand[key]}.`,
            base[key],
            cand[key]
          )
        );
      }
    }
  }

  /**
   * Compare Open Agentic Web agent-manifest.json contracts and trust boundaries.
   */
  static diffAgentManifest(base, cand, findings) {
    if ((base.brand || "") !== (cand.brand || "")) {
      findings.push(ContractDiffEngine.makeFinding("CD-012", "$.brand", "Site brand label updated.", base.brand, cand.brand));
    }

    const bTools = Array.isArray(base.actions?.agentTools) ? base.actions.agentTools : [];
    const cTools = Array.isArray(cand.actions?.agentTools) ? cand.actions.agentTools : [];
    for (const tool of bTools) {
      if (!cTools.includes(tool)) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-007", "$.actions.agentTools", `Agent tool "${tool}" removed from manifest.`, tool, null)
        );
      }
    }
    for (const tool of cTools) {
      if (!bTools.includes(tool)) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-010", "$.actions.agentTools", `New agent tool "${tool}" exposed.`, null, tool)
        );
      }
    }

    const bPeers = Array.isArray(base.allowed_peers) ? base.allowed_peers : [];
    const cPeers = Array.isArray(cand.allowed_peers) ? cand.allowed_peers : [];
    const bMode = base.peer_policy?.mode || "closed";
    const cMode = cand.peer_policy?.mode || "closed";
    if (cPeers.includes("*") && !bPeers.includes("*")) {
      findings.push(
        ContractDiffEngine.makeFinding("CD-008", "$.allowed_peers", "Wildcard '*' peer origin introduced.", bPeers, cPeers)
      );
    } else if (bMode === "closed" && cMode !== "closed") {
      findings.push(
        ContractDiffEngine.makeFinding("CD-008", "$.peer_policy.mode", `Peer policy widened from "${bMode}" to "${cMode}".`, bMode, cMode)
      );
    }

    if (Boolean(base.deployment?.direct_byok) !== Boolean(cand.deployment?.direct_byok)) {
      findings.push(
        ContractDiffEngine.makeFinding(
          "CD-009",
          "$.deployment.direct_byok",
          "Browser BYOK execution setting changed.",
          Boolean(base.deployment?.direct_byok),
          Boolean(cand.deployment?.direct_byok)
        )
      );
    }

    const bSly = JSON.stringify(base.sly_data || null);
    const cSly = JSON.stringify(cand.sly_data || null);
    if (bSly !== cSly) {
      findings.push(
        ContractDiffEngine.makeFinding("CD-009", "$.sly_data", "Private context (sly_data) declaration changed.", base.sly_data || null, cand.sly_data || null)
      );
    }

    const bNets = (base.networks || []).map((n) => `${n.name}:${n.front_man}`);
    const cNets = (cand.networks || []).map((n) => `${n.name}:${n.front_man}`);
    for (const net of bNets) {
      if (!cNets.includes(net)) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-007", "$.networks", `Published network/front_man "${net}" removed or renamed.`, net, null)
        );
      }
    }
    for (const net of cNets) {
      if (!bNets.includes(net)) {
        findings.push(
          ContractDiffEngine.makeFinding("CD-010", "$.networks", `Published network/front_man "${net}" added.`, null, net)
        );
      }
    }
  }

  /**
   * Fallback comparison for plain JSON configuration objects.
   */
  static diffGenericObject(base, cand, path, findings) {
    for (const key of Object.keys(base)) {
      if (!Object.hasOwn(cand, key)) {
        findings.push(ContractDiffEngine.makeFinding("CD-003", `${path}.${key}`, `Key "${key}" removed.`, base[key], null));
      } else if (typeof base[key] !== typeof cand[key]) {
        findings.push(ContractDiffEngine.makeFinding("CD-004", `${path}.${key}`, `Type of "${key}" changed.`, typeof base[key], typeof cand[key]));
      } else if (JSON.stringify(base[key]) !== JSON.stringify(cand[key])) {
        findings.push(ContractDiffEngine.makeFinding("CD-012", `${path}.${key}`, `Value of "${key}" updated.`, base[key], cand[key]));
      }
    }
    for (const key of Object.keys(cand)) {
      if (!Object.hasOwn(base, key)) {
        findings.push(ContractDiffEngine.makeFinding("CD-010", `${path}.${key}`, `Key "${key}" added.`, null, cand[key]));
      }
    }
  }

  /**
   * Render a shareable Markdown audit report from a completed diff analysis.
   */
  static exportMarkdownReport(analysis) {
    if (!analysis || !analysis.ok) {
      return "# ContractDiff Report\n\nNo valid analysis available.";
    }
    const lines = [
      `# ContractDiff Compatibility Report`,
      ``,
      `- **Format:** ${analysis.format}`,
      `- **Baseline:** ${analysis.baselineLabel}`,
      `- **Candidate:** ${analysis.candidateLabel}`,
      `- **Recommended SemVer Bump:** \`${analysis.recommendedBump}\``,
      `- **Consumer Risk Score:** ${analysis.riskScore}/100`,
      `- **Summary:** ${analysis.summary.breaking} breaking, ${analysis.summary.warning} warnings, ${analysis.summary.nonBreaking} non-breaking, ${analysis.summary.patch} patch`,
      ``,
      `## Findings`,
      ``,
    ];
    if (analysis.findings.length === 0) {
      lines.push("No structural differences detected.");
    } else {
      lines.push("| Rule | Severity | Bump | Path | Detail |");
      lines.push("|---|---|---|---|---|");
      for (const f of analysis.findings) {
        lines.push(`| ${f.ruleId} | ${f.severity} | ${f.bump} | \`${f.path}\` | ${f.message.replace(/\|/g, "\\|")} |`);
      }
    }
    if (analysis.migrationChecklist.length > 0) {
      lines.push("", "## Migration Checklist", "");
      for (const item of analysis.migrationChecklist) {
        lines.push(`- ${item}`);
      }
    }
    return lines.join("\n");
  }
}
