import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';

export class Stop extends Error {}
export function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

export function string(value, label, max = 5000) {
  ensure(typeof value === 'string' && value.trim() && value.length <= max && !value.includes('\0'),
    label + ' must contain 1 to ' + max + ' characters.');
  return value.trim();
}

export function count(value, label, min, max) {
  const n = Number(value);
  ensure(Number.isSafeInteger(n) && n >= min && n <= max, label + ' must be ' + min + ' to ' + max + '.');
  return n;
}

// Parse a convenient command string or a JSON argv array. Never start a shell implicitly.
export function argv(command) {
  let parts = command;
  if (typeof command === 'string') {
    const input = string(command, 'Command', 4096);
    if (input.startsWith('[')) parts = JSON.parse(input);
    else {
      parts = [];
      let quote = '', token = '', present = false;
      for (const c of input) {
        if (quote) {
          if (c === quote) quote = '';
          else token += c;
        } else if (c === '"' || c === "'") {
          quote = c;
          present = true;
        } else if (/\s/.test(c)) {
          if (present) parts.push(token);
          present = false;
          token = '';
        } else {
          ensure(!'&|;<>'.includes(c), 'Use separate --check options or a script for shell operations.');
          token += c;
          present = true;
        }
      }
      ensure(!quote, 'Unclosed quote in command. Use a JSON argument array for complex arguments.');
      if (present) parts.push(token);
    }
  }
  ensure(Array.isArray(parts) && parts.length && parts.length <= 100 &&
    parts.every(x => typeof x === 'string' && !x.includes('\0') && x.length <= 4096),
    'A command must be a nonempty argument array.');
  string(parts[0], 'Executable');
  return parts;
}

export function display(args) {
  return args.map(s => /^[a-z0-9._:/@+-]+$/i.test(s) ? s : JSON.stringify(s)).join(' ');
}

export function atomic(filename, value) {
  const temp = path.join(path.dirname(filename), '.tmp-' + randomUUID());
  try {
    fs.writeFileSync(temp, value, { flag: 'wx', mode: 0o600 });
    fs.renameSync(temp, filename);
  } finally { fs.rmSync(temp, { force: true }); }
}

export function exists(file) {
  return fs.lstatSync(file, { throwIfNoEntry: false }) !== undefined;
}

export function digest(data) {
  return createHash('sha256').update(data).digest('hex');
}

const ignored = new Set(['.loopsail-kit', '.loopsail', '.edai', '.git', '.hg', '.svn', '.venv', 'venv', 'node_modules',
  'target', 'dist', 'build', 'out', 'bin-debug', '.gradle', '.next', '.nuxt', '.cache',
  '.aider.input.history', '.aider.chat.history.md', '.pytest_cache', '.mypy_cache', 'coverage', '__pycache__', '.tox', '.turbo', 'vendor']);

// Fingerprint ordinary project files without following symlinks or saving file contents.
// Generated caches are excluded. This detects drift, not deliberate tampering.
export function fingerprint(root, {strict=false,omit=[]}={}) {
  const hash = createHash('sha256');
  const buf = Buffer.alloc(65536);
  function walk(dir) {
    for (const name of fs.readdirSync(dir).sort()) {
      if (!strict && (ignored.has(name) || name === '.DS_Store' || name.endsWith('.pyc'))) continue;
      const f = path.join(dir, name);
      const stat = fs.lstatSync(f);
      if (stat.isDirectory()) { walk(f); continue; }
      ensure(!strict || stat.isFile(), 'Independent tests must contain regular files only.');
      if (!stat.isFile() && !stat.isSymbolicLink()) continue;
      const key = path.relative(root, f).split(path.sep).join('/');
      if (stat.isFile() && omit.includes(key)) continue;
      if (stat.isSymbolicLink()) {
        hash.update(JSON.stringify([key, 'link', fs.readlinkSync(f)]));
        continue;
      }
      const sub = createHash('sha256');
      const fd = fs.openSync(f, 'r');
      try {
        let n;
        while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) sub.update(buf.subarray(0, n));
      } finally { fs.closeSync(fd); }
      hash.update(JSON.stringify([key, 'file', stat.mode & 0o111, sub.digest('hex')]));
    }
  }
  walk(root);
  return hash.digest('hex');
}

export function cleanOutput(value) {
  return String(value).replace(/\u001b\[[0-9;]*[a-zA-Z]/g, '')
    .replace(/\b(token|secret|password|api[_-]?key)\b(\s*[:=]\s*|\s+)([^\s,]+)/gi, '$1$2[redacted]')
    .replace(/(Bearer\s+)[^\s]+/gi, '$1[redacted]')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(-3000);
}
