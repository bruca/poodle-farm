#!/usr/bin/env node
const { spawn } = require("node:child_process");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const apiPort = process.env.POODLE_API_PORT || "3001";
const webPort = process.env.POODLE_WEB_PORT || "3000";
const viteBin = path.join(
  projectRoot,
  "node_modules",
  "vite",
  "bin",
  "vite.js",
);
const children = [];
let stopping = false;

function start(command, args, env) {
  const child = spawn(command, args, {
    cwd: projectRoot,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  children.push(child);
  return child;
}

function stop(signal = "SIGTERM") {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill(signal);
  }
}

const api = start(process.execPath, ["src/server/server.js"], {
  PORT: apiPort,
});
const client = start(
  process.execPath,
  [viteBin, "--host", "127.0.0.1", "--port", webPort],
  { POODLE_API_PORT: apiPort, POODLE_WEB_PORT: webPort },
);

for (const child of [api, client]) {
  child.on("exit", (code, signal) => {
    if (!stopping) {
      stop();
      process.exitCode = signal ? 1 : (code ?? 1);
    }
  });
}

process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop("SIGTERM"));
