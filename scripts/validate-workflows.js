#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const YAML = require("yaml");

const workflowRoot = path.resolve(__dirname, "..", ".github", "workflows");
const workflowFiles = fs
  .readdirSync(workflowRoot)
  .filter((file) => /\.ya?ml$/.test(file))
  .sort();

if (workflowFiles.length === 0)
  throw new Error("No GitHub Actions workflows found.");

for (const file of workflowFiles) {
  const source = fs.readFileSync(path.join(workflowRoot, file), "utf8");
  const workflow = YAML.parse(source);
  if (!workflow?.name || !workflow?.on || !workflow?.jobs) {
    throw new Error(`${file} must define name, on, and jobs.`);
  }
  if (!workflow.permissions)
    throw new Error(`${file} must declare top-level permissions.`);
  for (const [jobName, job] of Object.entries(workflow.jobs)) {
    if (!job["timeout-minutes"])
      throw new Error(`${file}:${jobName} needs timeout-minutes.`);

    const usesCodeql = job.steps?.some((step) =>
      step.uses?.startsWith("github/codeql-action/"),
    );
    const usesConfigurePages = job.steps?.some((step) =>
      step.uses?.startsWith("actions/configure-pages@"),
    );
    if (usesConfigurePages) {
      const permissions = job.permissions ?? workflow.permissions;
      if (permissions?.contents !== "read" || permissions?.pages !== "read") {
        throw new Error(
          `${file}:${jobName} must grant contents: read and pages: read to configure Pages.`,
        );
      }
    }
    if (usesCodeql) {
      if (job.if !== "vars.POODLE_CODEQL_ENABLED == 'true'") {
        throw new Error(
          `${file}:${jobName} must require POODLE_CODEQL_ENABLED before running CodeQL.`,
        );
      }
      const permissions = job.permissions ?? workflow.permissions;
      const requiredPermissions = {
        actions: "read",
        contents: "read",
        "security-events": "write",
      };
      for (const [permission, access] of Object.entries(requiredPermissions)) {
        if (permissions?.[permission] !== access) {
          throw new Error(
            `${file}:${jobName} must grant ${permission}: ${access} for CodeQL.`,
          );
        }
      }
    }
  }
  if (/\bnpm install\b/.test(source))
    throw new Error(`${file} must use npm ci.`);
  if (/\|\|\s*true/.test(source))
    throw new Error(`${file} must not hide command failures.`);
  if (
    /run:\s*[|>-][\s\S]*\$\{\{\s*github\.event\.issue\.(?:title|body)/m.test(
      source,
    )
  ) {
    throw new Error(
      `${file} interpolates untrusted issue text into shell source.`,
    );
  }
}

console.log(`Validated ${workflowFiles.length} GitHub Actions workflows.`);
