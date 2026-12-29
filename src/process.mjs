import {collectResults, readResults} from './test-results.mjs';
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
    const out = collectResults(), err = collectResults();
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
      resolve({ stdout, stderr, reports:[out.finish(), err.finish()], passed: code === 0 && !failure,
        reason: failure || (signal ? 'signal ' + signal : 'exit ' + code), missingExecutable: failure === 'ENOENT',
        durationMs: Date.now() - start });
    }
    child.on('error', e => { failure = e.code || 'process error'; done(null, null); });
    child.on('close', done);
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      out.write(chunk);
      stdout = (stdout + chunk).slice(-2097152);
    });
    child.stderr.on('data', chunk => {
      err.write(chunk);
      stderr = (stderr + chunk).slice(-16384);
    });
  });
}

export async function checks(root, commands, seconds, log) {
  return runChecks(commands, cmd => execute(root, cmd, '', seconds), log);
}

export async function runChecks(commands, runCommand, log) {
  if (!commands.length) throw new Stop('Add a verification command with --check "your command", or use loopsail check --manual "what you verified" in guided mode.');
  const results = [];
  for (const cmd of commands) {
    const command = display(cmd);
    log('Checking ' + command);
    const run = await runCommand(cmd);
    const output = cleanOutput(run.stdout + '\n' + run.stderr);
    const reports = run.reports ?? [readResults(run.stdout), readResults(run.stderr)];
    const tests = reports.flatMap(r => r.summaries);
    const ids = tests.flatMap(t => t.cases?.map(c => c.id) ?? []);
    const failure = reports.find(r => r.failure)?.failure ||
      (new Set(ids).size !== ids.length ? 'duplicate test case ID' : '');
    const passed = run.passed && !failure;
    const invalid=reports.some(r=>r.failure && r.failure!=='reported test failures') || new Set(ids).size!==ids.length;
    results.push({ ...(invalid?{invalid:true}:{}), ...(run.missingExecutable?{missingExecutable:true}:{}), command, argv:[...cmd], tests, passed,
      reason:run.passed && failure ? failure : run.reason,
      durationMs:run.durationMs, output:passed ? '' : output });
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
