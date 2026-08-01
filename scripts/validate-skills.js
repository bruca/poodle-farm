#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const YAML = require("yaml");

const skillsRoot = path.resolve(__dirname, "..", ".agents", "skills");
const skillDirectories = fs
  .readdirSync(skillsRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

if (skillDirectories.length === 0) throw new Error("No project skills found.");

for (const directory of skillDirectories) {
  if (!/^[a-z0-9-]+$/.test(directory))
    throw new Error(`Invalid skill directory: ${directory}`);
  const skillPath = path.join(skillsRoot, directory, "SKILL.md");
  const agentPath = path.join(skillsRoot, directory, "agents", "openai.yaml");
  if (!fs.existsSync(skillPath) || !fs.existsSync(agentPath)) {
    throw new Error(
      `${directory} must include SKILL.md and agents/openai.yaml.`,
    );
  }

  const skill = fs.readFileSync(skillPath, "utf8");
  const frontmatter = skill.match(/^---\n([\s\S]+?)\n---\n/);
  if (!frontmatter)
    throw new Error(`${directory}/SKILL.md has no YAML frontmatter.`);
  const metadata = YAML.parse(frontmatter[1]);
  if (metadata.name !== directory)
    throw new Error(`${directory} has a mismatched skill name.`);
  if (!metadata.description || metadata.description.includes("TODO")) {
    throw new Error(`${directory} needs a complete description.`);
  }
  if (Object.keys(metadata).sort().join(",") !== "description,name") {
    throw new Error(
      `${directory} frontmatter may contain only name and description.`,
    );
  }

  const agent = YAML.parse(fs.readFileSync(agentPath, "utf8"));
  const interfaceData = agent?.interface;
  if (!interfaceData?.display_name || !interfaceData?.short_description) {
    throw new Error(`${directory} has incomplete agent UI metadata.`);
  }
  if (!interfaceData.default_prompt?.includes(`$${directory}`)) {
    throw new Error(`${directory} default prompt must mention $${directory}.`);
  }
}

console.log(`Validated ${skillDirectories.length} project skills.`);
