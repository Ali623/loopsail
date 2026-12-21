// An intentionally deterministic CLI driver for demonstrations. Only use in a fresh demo directory.
// No API calls. The builder makes a mistake, repairs it, then addresses a review request.
import fs from 'node:fs';
const spec = JSON.parse(fs.readFileSync(0, 'utf8'));
const lang = process.argv[2] || 'js';
const write = (filename, text) => fs.writeFileSync(filename, text + '\n');
const send = data => console.log(JSON.stringify(data));
const tasks = [
  { title: 'Build slug()', acceptance: 'Convert ASCII letters to lowercase and spaces to hyphens. Include the empty string case.' },
  { title: 'Document usage', acceptance: 'Give a short example in README.md.' },
];

function implement(fixed, edgeCase) {
  if (lang === 'js') {
    write('slug.mjs', 'export function slug(s) { return s.toLowerCase().replaceAll(" ", "' + (fixed ? '-' : '_') + '"); }');
    write('test.mjs', "import assert from 'node:assert/strict';\nimport { slug } from './slug.mjs';\n" +
      "assert.equal(slug('Hello World'), 'hello-world');" + (edgeCase ? "\nassert.equal(slug(''), '');" : ''));
  } else if (lang === 'python') {
    write('slug.py', 'def slug(text):\n    return text.lower().replace(" ", "' + (fixed ? '-' : '_') + '")');
    write('test_slug.py', 'from slug import slug\nassert slug("Hello World") == "hello-world"' +
      (edgeCase ? '\nassert slug("") == ""' : ''));
  } else if (lang === 'c') {
    write('slug.h', "#include <ctype.h>\nstatic void slug(char *s) {\n" +
      "  for (; *s; ++s) *s = *s == ' ' ? '" + (fixed ? '-' : '_') + "' : (char)tolower((unsigned char)*s);\n}");
    write('test.c', '#include <string.h>\n#include "slug.h"\nint main(void) {\n' +
      '  char text[] = "Hello World"; slug(text); if (strcmp(text, "hello-world")) return 1;\n' +
      (edgeCase ? '  char empty[] = ""; slug(empty); if (strcmp(empty, "")) return 1;\n' : '') + '  return 0;\n}');
  } else throw new Error('Unsupported demo language');
}

switch (spec.stage) {
  case 'brief':
    send({ summary: spec.goal, criteria: tasks.map(t => t.acceptance) });
    break;
  case 'plan':
    send({ design: 'Use standard language features and a local test.', tasks });
    break;
  case 'build':
  case 'fix':
    if (spec.taskNumber === 1) {
      implement(spec.stage === 'fix', spec.feedback?.kind === 'review');
      send({ summary: spec.stage === 'fix' ? 'Addressed ' + spec.feedback.kind + ' feedback.' : 'Added slug and its basic test.' });
    } else {
      write('README.md', '# Slug helper\n\nThe slug of "Hello World" is "hello-world".');
      send({ summary: 'Added a usage example.' });
    }
    break;
  case 'review': {
    const file = { js: 'test.mjs', python: 'test_slug.py', c: 'test.c' }[lang];
    const text = fs.readFileSync(file, 'utf8');
    const covered = text.includes("slug('')") || text.includes('slug("")') || text.includes('slug(empty)');
    const second = spec.taskNumber === 2;
    const valid = second ? fs.readFileSync('README.md', 'utf8').includes('hello-world') : covered;
    send(valid ? { verdict: 'pass', summary: second ? 'Documented the expected slug.' : 'Both tests are present.' }
      : { verdict: 'changes', summary: second ? 'Add an example.' : 'Add an explicit empty-string test.' });
    break;
  }
  default: throw new Error('Unexpected stage ' + spec.stage);
}
