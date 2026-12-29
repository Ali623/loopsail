import fs from 'node:fs';
import path from 'node:path';
import { argv } from './util.mjs';

// This is a convenience catalog, never a restriction on the project language.
export const conventions = [
  ['Node.js', ['package.json', '.mjs', '.cjs'], null],
  ['JavaScript', ['.js', '.jsx'], null],
  ['TypeScript', ['tsconfig.json', '.ts', '.tsx'], null],
  ['Python', ['pyproject.toml', 'requirements.txt', 'setup.py', '.py'], null],
  ['Go', ['go.mod'], 'go test ./...'],
  ['Rust', ['Cargo.toml'], 'cargo test'],
  ['Java / Maven', ['pom.xml'], 'mvn test'],
  ['JVM / Gradle', ['build.gradle', 'build.gradle.kts'], 'gradle test'],
  ['.NET', ['.csproj', '.sln', '.fsproj'], 'dotnet test'],
  ['Ruby', ['Gemfile'], null],
  ['PHP', ['composer.json'], null],
  ['Swift', ['Package.swift'], 'swift test'],
  ['Elixir', ['mix.exs'], 'mix test'],
  ['Dart', ['pubspec.yaml'], 'dart test'],
  ['C / C++', ['CMakeLists.txt', '.c', '.cpp'], null],
  ['Make', ['Makefile'], null],
  ['Web', ['index.html'], null],
];

const ignored = new Set(['.git', '.loopsail-kit', 'node_modules', 'vendor', 'dist', 'build', 'target', '.venv', 'venv']);

function projectFiles(root, maxDepth = 5, maxFiles = 5000) {
  const found = [];
  const visit = (dir, relative, depth) => {
    if (depth > maxDepth || found.length >= maxFiles) return;
    let entries;
    try { entries = fs.readdirSync(dir, {withFileTypes:true}); } catch { return; }
    for (const entry of entries) {
      if (found.length >= maxFiles) return;
      if (entry.isSymbolicLink()) continue;
      const name = relative ? relative + '/' + entry.name : entry.name;
      if (entry.isFile()) found.push(name);
      else if (entry.isDirectory() && !ignored.has(entry.name)) visit(path.join(dir, entry.name), name, depth + 1);
    }
  };
  visit(root, '', 0);
  return found;
}

export function detect(root) {
  const paths = projectFiles(root);
  const stack = [], suggestions = [], markersFound = [];
  const read = relative => {
    try {
      const file = path.join(root, ...relative.split('/'));
      const stat = fs.lstatSync(file);
      return stat.isFile() && stat.size <= 1024 * 1024 ? fs.readFileSync(file, 'utf8') : '';
    } catch { return ''; }
  };
  for (const [label, markers, defaultCheck] of conventions) {
    const matches = paths.filter(name => markers.some(marker => marker.startsWith('.') ? path.posix.basename(name).endsWith(marker) : path.posix.basename(name) === marker));
    if (!matches.length) continue;
    markersFound.push(...matches.slice(0, Math.max(0, 10 - markersFound.length)));
    stack.push(label);
    let command = defaultCheck;
    if (label === 'Node.js') {
      const packageFile = matches.find(name => path.posix.basename(name) === 'package.json');
      let pkg;
      try { pkg = JSON.parse(read(packageFile)); } catch { /* suggest no check */ }
      if (pkg?.scripts?.test && !String(pkg.scripts.test).includes('no test specified')) {
        const folder = path.posix.dirname(packageFile);
        const adjacent = name => paths.includes((folder === '.' ? '' : folder + '/') + name);
        command = adjacent('pnpm-lock.yaml') ? 'pnpm test' : adjacent('yarn.lock') ? 'yarn test' : 'npm test';
      }
    }
    if (label === 'Python') {
      const pyproject = matches.filter(name => path.posix.basename(name) === 'pyproject.toml').map(read).join('\n');
      const requirements = matches.filter(name => path.posix.basename(name) === 'requirements.txt').map(read).join('\n');
      if (/pytest/.test(pyproject + requirements)) command = 'python -m pytest';
      else if (paths.some(name => /(^|\/)tests(\/|$)/.test(name))) command = 'python -m unittest discover -s tests';
    }
    if (label === 'Make' && matches.some(name => /^test\s*:/m.test(read(name)))) command = 'make test';
    if (command) suggestions.push(argv(command));
  }
  return { stack, suggestions, markers:markersFound };
}

export function fileRole(name) {
  if (/(^|\/)(?:independent-tests|__tests__|tests?|specs?|checks?)(?:[.\/]|$)|(^|\/)(test_|spec_)|[._-](test|spec)\./i.test(name))
    return 'test';
  if (/^(docs?|examples)\/|\.(md|rst|txt|lock|json|ya?ml|toml)$/i.test(name)) return 'metadata';
  return 'implementation';
}
