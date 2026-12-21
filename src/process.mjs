import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { argv, cleanOutput, display, ensure, Stop } from './util.mjs';
import { prompt } from './context.mjs';

// Each call is a fresh process. None of these templates suppress tool approvals.
export const adapters = {
  claude: ['claude', '-p', '{prompt}', '--output-format', 'text'],
  codex: ['codex', 'exec', '--sandbox', 'workspace-write', '-'],
  gemini: ['gemini', '-p', '{prompt}'],
  opencode: ['opencode', 'run', '{prompt}'],
  aider: ['aider', '--no-auto-commits', '--message', '{prompt}'],
};

export function driver(name, custom) {
  ensure(!(name && custom), 'Choose either a named agent or a custom driver.');
  if (custom) {
    const command = argv(custom);
    return { label: 'custom: ' + path.basename(command[0]), command, custom: true };
  }
  ensure(Object.hasOwn(adapters, name), 'Choose --agent ' + Object.keys(adapters).join('|') + ' or --driver "command".');
  return { label: name, command: adapters[name], custom: false };
}

function nativeCommand(command) {
  if (process.platform !== 'win32') return command;
  // Avoid a command-shell hop for npm on Windows.
  if (command[0] === 'npm') {
    const cli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
    if (fs.existsSync(cli)) return [process.execPath, cli, ...command.slice(1)];
  }
  return command;
}

export function execute(root, raw, input, seconds, env = process.env) {
  const [file, ...args] = nativeCommand(raw);
  return new Promise((resolve) => {
    let stdout = '', stderr = '', failure = '', ended = false;
    const start = Date.now();
    const child = spawn(file, args, { env, cwd: root, shell: false, windowsHide: true,
      detached: process.platform !== 'win32', stdio: ['pipe', 'pipe', 'pipe'] });
    function stop(why) {
      if (failure || ended) return;
      failure = why;
      try {
        if (process.platform !== 'win32' && child.pid) process.kill(-child.pid, 'SIGKILL');
        else child.kill('SIGKILL');
      } catch { /* already stopped */ }
    }
    const timer = setTimeout(() => stop('timeout after ' + seconds + 's'), seconds * 1000);
    function done(code, signal) {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      resolve({ stdout, stderr, passed: code === 0 && !failure,
        reason: failure || (signal ? 'signal ' + signal : 'exit ' + code),
        durationMs: Date.now() - start });
    }
    child.on('error', e => { failure = e.code || 'process error'; done(null, null); });
    child.on('close', done);
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      stdout = (stdout + chunk).slice(-2097152);
    });
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-16384); });
  });
}

export async function checks(root, commands, seconds, log) {
  if (!commands.length) throw new Stop('Add a verification command with --check "your command", or use loopsail check --manual "what you verified" in guided mode.');
  const results = [];
  for (const cmd of commands) {
    const command = display(cmd);
    log('Checking ' + command);
    const run = await execute(root, cmd, '', seconds);
    const output = run.passed ? '' : cleanOutput(run.stdout + '\n' + run.stderr);
    results.push({ command, passed: run.passed, reason: run.reason, durationMs: run.durationMs, output });
    if (!run.passed) break;
  }
  return results;
}

export async function ask(root, agent, packet, seconds) {
  const text = prompt(packet);
  const inline = agent.command.includes('{prompt}');
  const args = agent.command.map(a => a === '{prompt}' ? text : a);
  const input = inline ? '' : (agent.custom ? JSON.stringify(packet) : text) + '\n';
  const run = await execute(root, args, input, seconds);
  if (!run.passed) throw new Stop(agent.label + ' stopped (' + run.reason + '). ' + cleanOutput(run.stderr));
  return parseResponse(run.stdout);
}

export function parseResponse(raw) {
  const text = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  try {
    const obj = JSON.parse(fenced ? fenced[1] : text);
    ensure(obj && typeof obj === 'object' && !Array.isArray(obj), 'Expected an object.');
    return obj;
  } catch {
    throw new Stop('The agent must return one JSON object. State did not advance. Check any working-tree edits and use loopsail next.');
  }
}
