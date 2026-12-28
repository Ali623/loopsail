// Copy to your project as reporter.mjs. Use unique, stable names like "R1 sum.positive".
export default async function* reporter(events) {
  const cases = [];
  for await (const {type,data} of events) {
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    const match = /^R([1-9]\d?) ([a-zA-Z0-9._/-]{1,120})$/.exec(data.name);
    if (!match) continue;
    const status = data.skip || data.todo ? 'skipped' : type === 'test:pass' ? 'passed' : 'failed';
    cases.push({id:match[2],status,criteria:[Number(match[1])]});
    if (cases.length > 100) throw Error('Split the suite into smaller commands.');
  }
  const line = 'LOOPSAIL_TESTS '+JSON.stringify({version:2,cases});
  if (line.length > 8192) throw Error('Split the suite into smaller commands.');
  yield line+'\n';
}
