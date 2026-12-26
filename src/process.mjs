import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { argv, cleanOutput, display, ensure, Stop } from './util.mjs';
import { prompt } from './context.mjs';

export function driver(custom) {
  ensure(custom, 'Provide a trusted --driver command or use loopsail run for managed execution.');
  const command = argv(custom);
  return { label: 'custom: ' + path.basename(command[0]), command };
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

function emptySuite(output) {
  if (/(?:\b0 tests? (?:ran|collected)|\btests 0\b|Ran 0 tests|no tests ran|^no tests found)/im.test(output)) return true;
  const total = output.match(/^[#\u2139\s]*tests\s+(\d+)\s*$/im);
  const skipped = output.match(/^[#\u2139\s]*skipped\s+(\d+)\s*$/im);
  return Boolean(total && skipped && Number(total[1]) === Number(skipped[1]));
}

export async function checks(root, commands, seconds, log) {
  return runChecks(commands, cmd => execute(root, cmd, '', seconds), log);
}

export async function runChecks(commands, runCommand, log, {rejectEmpty = true} = {}) {
  if (!commands.length) throw new Stop('Add a verification command with --check "your command", or use loopsail check --manual "what you verified" in guided mode.');
  const results = [];
  for (const cmd of commands) {
    const command = display(cmd);
    log('Checking ' + command);
    const run = await runCommand(cmd);
    const output = cleanOutput(run.stdout + '\n' + run.stderr);
    const empty = rejectEmpty && run.passed && (emptySuite(cleanOutput(run.stdout)) || emptySuite(cleanOutput(run.stderr)));
    const passed = run.passed && !empty;
    results.push({ command, passed, reason: empty ? 'zero tests' : run.reason,
      durationMs: run.durationMs, output: passed ? '' : output });
    if (!passed) break;
  }
  return results;
}

export async function ask(root, agent, packet, seconds) {
  const inline = agent.command.includes('{prompt}');
  const text = inline ? prompt(packet) : '';
  const args = agent.command.map(a => a === '{prompt}' ? text : a);
  const input = inline ? '' : JSON.stringify(packet) + '\n';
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
