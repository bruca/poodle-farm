#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    if (current.startsWith('--')) {
      const key = current.slice(2);
      const value = argv[index + 1] && !argv[index + 1].startsWith('--') ? argv[index + 1] : '';
      args[key] = value;
      if (value !== '' && argv[index + 1] && !argv[index + 1].startsWith('--')) {
        index += 1;
      }
    }
  }
  return args;
}

function splitLabels(labelsValue) {
  if (!labelsValue) {
    return [];
  }

  return labelsValue
    .split(',')
    .map((label) => label.trim())
    .filter(Boolean);
}

function resolveAgent(labels, title, body) {
  const normalizedLabels = labels.map((label) => label.toLowerCase());
  const labelMap = {
    content: 'content',
    gameplay: 'gameplay',
    frontend: 'frontend',
    backend: 'backend',
    qa: 'qa',
    devops: 'devops',
  };

  for (const [label, agent] of Object.entries(labelMap)) {
    if (normalizedLabels.includes(label)) {
      return agent;
    }
  }

  const text = `${title} ${body}`.toLowerCase();
  if (/content|story|animal|hybrid|poodle/i.test(text)) {
    return 'content';
  }

  if (/market|sell|feed|breed|harvest|money|logic|gameplay/i.test(text)) {
    return 'gameplay';
  }

  if (/ui|button|screen|theme|style|design|layout|mobile|desktop|responsive/i.test(text)) {
    return 'frontend';
  }

  if (/server|api|route|save|load|persist|backend/i.test(text)) {
    return 'backend';
  }

  if (/test|bug|qa|verify|fail/i.test(text)) {
    return 'qa';
  }

  if (/deploy|workflow|ci|cd|github|action/i.test(text)) {
    return 'devops';
  }

  return 'gameplay';
}

function buildPrompt(agent, title, body) {
  const focus = {
    content: 'Create or update poodle farm content such as animals, hybrids, or story flavor.',
    gameplay: 'Implement or refine core farm gameplay mechanics such as breeding, feeding, harvesting, or market logic.',
    frontend: 'Improve the UI and interactions for the game in the browser, keeping it mobile-friendly and responsive.',
    backend: 'Adjust the server-side API or game state handling for the farm prototype.',
    qa: 'Add or improve tests and verify the issue against the current behavior.',
    devops: 'Update automation, CI, or repository workflows to support the requested change safely.',
  };

  return `You are the ${agent} agent for the Poodle Farm project.\n\nIssue title: ${title}\nIssue details: ${body}\n\nYour job: ${focus[agent] || focus.gameplay}\n\nKeep the change small, focused, and compatible with the existing project structure. Return a short implementation summary and list the files you would change.`;
}

async function callChatGPT(prompt, agent) {
  const apiKey = process.env.OPENAI_API_KEY || process.env.CHATGPT_API_KEY;
  if (!apiKey) {
    return null;
  }

  const baseUrl = (process.env.OPENAI_BASE_URL || process.env.OPENAI_API_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = process.env.OPENAI_MODEL || 'gpt-5.6';
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: `You are a focused ${agent} agent for the Poodle Farm project. Keep responses concise and practical.`,
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`ChatGPT request failed with status ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || null;
}

function applyAgentChange(agent, title) {
  const targets = {
    content: 'src/content/animals.js',
    gameplay: 'src/game/farmLogic.js',
    frontend: 'public/app.js',
    backend: 'src/server/server.js',
    qa: 'test/basic.test.js',
    devops: '.github/workflows/issue-to-pr.yml',
  };

  const target = targets[agent] || 'docs/agent-notes/fallback.md';
  const targetFile = path.join(process.cwd(), target);
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });

  if (!fs.existsSync(targetFile)) {
    fs.writeFileSync(targetFile, '', 'utf8');
  }

  const marker = `// ${agent.toUpperCase()} AGENT NOTE`;
  const line = `${marker}: ${title}`;
  const fileContent = fs.readFileSync(targetFile, 'utf8');
  if (fileContent.includes(line)) {
    return `No change needed in ${target}`;
  }

  const updatedContent = fileContent.endsWith('\n') ? `${fileContent}${line}\n` : `${fileContent}\n${line}\n`;
  fs.writeFileSync(targetFile, updatedContent, 'utf8');
  return `Updated ${target} with a ${agent} note`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const issueNumber = args.issue || 'unknown';
  const title = args.title || 'Untitled issue';
  const body = args.body || 'No details provided.';
  const labels = splitLabels(args.labels || '');
  const agent = resolveAgent(labels, title, body);
  const outputDir = path.join(process.cwd(), 'docs', 'agent-notes');
  fs.mkdirSync(outputDir, { recursive: true });

  const outputPath = path.join(outputDir, `issue-${issueNumber}.md`);
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'task';
  let aiSummary = '';

  try {
    const prompt = buildPrompt(agent, title, body);
    const response = await callChatGPT(prompt, agent);
    if (response) {
      aiSummary = `\n\n## AI agent summary\n${response}`;
    }
  } catch (error) {
    aiSummary = `\n\n## AI agent summary\nUnable to contact ChatGPT: ${error.message}`;
  }

  const changeSummary = applyAgentChange(agent, title);
  const content = `# Issue ${issueNumber}

## Summary
${title}

## Labels
${labels.length > 0 ? labels.join(', ') : 'none'}

## Assigned agent
${agent}

## Details
${body}

## Suggested implementation
- Map the issue to the current farm gameplay loop.
- Add or adjust a small feature that fits the poodle farm theme.
- Keep changes modular and testable.${aiSummary}

## Automation result
${changeSummary}

## Notes
- Generated from GitHub issue automation.
- Suggested branch name: issue-${issueNumber}
- Suggested slug: ${slug}
`;

  fs.writeFileSync(outputPath, content, 'utf8');
  console.log(`Created ${outputPath}`);
  console.log(`Assigned agent: ${agent}`);
  console.log(changeSummary);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  parseArgs,
  splitLabels,
  resolveAgent,
  buildPrompt,
  applyAgentChange,
};
