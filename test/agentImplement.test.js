const test = require("node:test");
const assert = require("node:assert/strict");
const {
  callOpenAI,
  extractResponseText,
  isContextFile,
  parseArgs,
  resolveAgent,
  splitLabels,
  validateAgentResult,
  validatePatch,
} = require("../scripts/agent-implement");

test("agent arguments and labels are parsed predictably", () => {
  assert.deepEqual(
    parseArgs(["--issue", "12", "--flag", "--title", "Fix feed"]),
    {
      issue: "12",
      flag: "",
      title: "Fix feed",
    },
  );
  assert.deepEqual(splitLabels("agent-approved, backend, "), [
    "agent-approved",
    "backend",
  ]);
});

test("agent routing prefers exact labels and recognizes security work", () => {
  assert.equal(resolveAgent(["frontend"], "API bug", ""), "frontend");
  assert.equal(resolveAgent([], "Prevent shell injection", ""), "security");
  assert.equal(resolveAgent([], "Balance breeding costs", ""), "gameplay");
});

test("repository context excludes generated, secret, and oversized sources", () => {
  assert.equal(isContextFile("src/game/farmLogic.js"), true);
  assert.equal(isContextFile(".github/workflows/ci.yml"), true);
  assert.equal(isContextFile("package-lock.json"), false);
  assert.equal(isContextFile(".git/config"), false);
  assert.equal(isContextFile("dist/server.js"), false);
});

test("response text is extracted from both supported response shapes", () => {
  assert.equal(extractResponseText({ output_text: "direct" }), "direct");
  assert.equal(
    extractResponseText({
      output: [
        { type: "message", content: [{ type: "output_text", text: "nested" }] },
      ],
    }),
    "nested",
  );
});

test("OpenAI generation uses the Responses API and structured output", async (t) => {
  const originalFetch = globalThis.fetch;
  let request;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      async json() {
        return {
          output_text: JSON.stringify({
            summary: "Update documentation",
            patch:
              "diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-old\n+new\n",
            tests: ["npm test"],
          }),
        };
      },
    };
  };

  const result = await callOpenAI("prompt", "qa", {
    apiKey: "test-key",
    baseUrl: "https://example.test/v1/",
    effort: "low",
    model: "test-model",
  });
  const body = JSON.parse(request.options.body);

  assert.equal(request.url, "https://example.test/v1/responses");
  assert.equal(request.options.headers.Authorization, "Bearer test-key");
  assert.equal(body.model, "test-model");
  assert.equal(body.reasoning.effort, "low");
  assert.equal(body.text.format.type, "json_schema");
  assert.equal(result.summary, "Update documentation");
});

test("generated patches accept repository paths and reject unsafe paths", () => {
  const patch =
    "diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-old\n+new\n";
  assert.deepEqual(validatePatch(patch), ["README.md"]);
  assert.deepEqual(
    validateAgentResult({ summary: "Update docs", patch, tests: ["npm test"] })
      .files,
    ["README.md"],
  );

  assert.throws(
    () => validatePatch("diff --git a/.env b/.env\n--- a/.env\n+++ b/.env\n"),
    /unsafe path/,
  );
  assert.throws(
    () =>
      validatePatch(
        "diff --git a/..\/outside b/..\/outside\n--- a/x\n+++ b/x\n",
      ),
    /unsafe path/,
  );
  assert.throws(
    () =>
      validatePatch(
        "diff --git a/link b/link\nnew file mode 120000\n--- /dev/null\n+++ b/link\n",
      ),
    /symbolic links/,
  );
});
