// Read bounded lines before diagnostic truncation. No runner output controls execution.
const count = n => Number.isSafeInteger(n) && n >= 0;
const fields = ['tests', 'pass', 'fail', 'skipped', 'todo', 'cancelled'];

function caseSummary(report) {
  const cases = report.cases;
  if (!Array.isArray(cases) || !cases.length || cases.length > 100) throw Error();
  const ids = new Set(), criteria = new Set();
  let passed = 0, failed = 0;
  const rows = cases.map(({id,status,criteria:links}) => {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9._/-]{1,120}$/.test(id) || ids.has(id) ||
        !['passed','failed','skipped'].includes(status) || !Array.isArray(links) ||
        links.length > 30 || new Set(links).size !== links.length ||
        !links.every(n => count(n) && n >= 1 && n <= 30)) throw Error();
    ids.add(id);
    if (status === 'failed') failed++;
    if (status === 'passed') {
      passed++;
      for (const n of links) criteria.add(n);
    }
    return {id,status,criteria:links};
  });
  return [rows.length,passed,failed,rows.length-passed-failed,[...criteria],rows];
}

export function collectResults() {
  let partial = '', discard = false, node = null, failure = '';
  const summaries = [];

  function accept(format, total, passed, failed, skipped, criteria = [], cases) {
    if (![total, passed, failed, skipped].every(count) || total !== passed + failed + skipped ||
        !Array.isArray(criteria) || criteria.length > 30 ||
        !criteria.every(id => count(id) && id > 0 && id <= 30)) {
      failure = 'invalid test summary';
      return;
    }
    if (failed) failure ||= 'reported test failures';
    else if (!passed) failure ||= 'zero tests';
    if (summaries.length >= 100) failure ||= 'too many test summaries';
    else summaries.push({format, total, passed, failed, skipped, criteria, ...(cases ? {cases} : {})});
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
        if (r.version === 2) accept('v2',...caseSummary(r));
        else if ((r.version ?? 1) === 1 && !('cases' in r)) accept('v1', r.total, r.passed, r.failed, r.skipped, r.criteria);
        else failure = 'invalid test summary';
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
