// Read bounded lines before diagnostic truncation. No runner output controls execution.
const count = n => Number.isSafeInteger(n) && n >= 0;
const fields = ['tests', 'pass', 'fail', 'skipped', 'todo', 'cancelled'];

export function collectResults() {
  let partial = '', discard = false, node = null, failure = '';
  const summaries = [];

  function accept(format, total, passed, failed, skipped, criteria = []) {
    if (![total, passed, failed, skipped].every(count) || total !== passed + failed + skipped ||
        !Array.isArray(criteria) || criteria.length > 30 ||
        !criteria.every(id => count(id) && id > 0 && id <= 30)) {
      failure = 'invalid test summary';
      return;
    }
    if (failed) failure = 'reported test failures';
    else if (!passed) failure ||= 'zero tests';
    if (summaries.length >= 100) failure ||= 'too many test summaries';
    else summaries.push({format, total, passed, failed, skipped, criteria});
  }

  function flush() {
    if (!node) return;
    const {tests, pass, fail = 0, skipped = 0, todo = 0, cancelled = 0} = node;
    if (tests === 0 || tests === skipped + todo || pass === 0) failure ||= 'zero tests';
    if (pass !== undefined && node.fail !== undefined) {
      accept('node', tests, pass, fail + cancelled, skipped + todo);
    }
    node = null;
  }

  function line(raw) {
    const text = raw.replace(/\x1b\[[0-9;]*m/g, '').trim();
    if (text.startsWith('LOOPSAIL_TESTS ')) {
      flush();
      try {
        const r = JSON.parse(text.slice('LOOPSAIL_TESTS '.length));
        accept('v1', r.total, r.passed, r.failed, r.skipped, r.criteria);
      } catch {
        failure = 'invalid test summary';
      }
      return;
    }
    const match = /^(?:#|\u2139)?\s*(\w+)\s+(\d+)$/.exec(text);
    if (match && fields.includes(match[1])) {
      if (match[1] === 'tests') {
        flush();
        node = {};
      }
      if (node) node[match[1]] = Number(match[2]);
    }
    if (/^(?:ran 0 tests?\b|no tests (?:ran|found)\b|0 tests? (?:ran|collected)\b)/i.test(text))
      failure ||= 'zero tests';
  }

  return {
    write(chunk) {
      const parts = chunk.split('\n');
      for (let i = 0; i < parts.length; i++) {
        if (partial.length + parts[i].length > 8192) {
          if ((partial + parts[i].slice(0, 20)).startsWith('LOOPSAIL_TESTS ')) failure = 'oversized test summary';
          discard = true;
        }
        if (!discard) partial += parts[i];
        if (i < parts.length - 1) {
          if (!discard) line(partial);
          partial = '';
          discard = false;
        }
      }
    },
    finish() {
      if (!discard && partial) line(partial);
      flush();
      return {failure, summaries};
    }
  };
}

export function readResults(text) {
  const stream = collectResults();
  stream.write(text);
  return stream.finish();
}
