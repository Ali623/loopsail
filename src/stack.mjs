import fs from 'node:fs';
import path from 'node:path';
import { argv } from './util.mjs';

// This is a convenience catalog, never a restriction on the project language.
export const conventions = [
  ['Node.js', ['package.json'], null],
  ['TypeScript', ['tsconfig.json'], null],
  ['Python', ['pyproject.toml', 'requirements.txt', 'setup.py'], null],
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

export function detect(root) {
  const names = fs.readdirSync(root);
  const stack = [], suggestions = [], markersFound = [];
  const file = name => path.join(root, name);
  function read(name) {
    const stat = fs.lstatSync(file(name), { throwIfNoEntry: false });
    return stat?.isFile() && stat.size <= 1024 * 1024 ? fs.readFileSync(file(name), 'utf8') : '';
  }
  for (const [label, markers, defaultCheck] of conventions) {
    const matches=names.filter(name=>markers.some(marker=>marker.startsWith('.') ? name.endsWith(marker) : name===marker));
    if (!matches.length) continue;
    markersFound.push(...matches.slice(0,10));
    stack.push(label);
    let command = defaultCheck;
    if (label === 'Node.js') {
      let pkg;
      try { pkg = JSON.parse(read('package.json')); } catch { /* suggest no check */ }
      if (pkg?.scripts?.test && !String(pkg.scripts.test).includes('no test specified')) {
        command = names.includes('pnpm-lock.yaml') ? 'pnpm test' :
          names.includes('yarn.lock') ? 'yarn test' : 'npm test';
      }
    }
    if (label === 'Python') {
      if (/pytest/.test(read('pyproject.toml') + read('requirements.txt'))) command = 'python -m pytest';
      else if (names.includes('tests')) command = 'python -m unittest discover -s tests';
    }
    if (label === 'Make' && /^test\s*:/m.test(read('Makefile'))) command = 'make test';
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
