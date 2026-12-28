import {ensure} from './util.mjs';

// Extensions may add blockers, never remove them or authorize commands.
export function extendGate(result, report) {
  ensure(report?.version===1 && report.revision===result.revision,
    'Expected version 1 findings for the current source revision.');
  ensure(Array.isArray(report.findings) && report.findings.length<=500,
    'Expected up to 500 findings.');
  const blockers=[...result.blockers];
  for (const row of report.findings) {
    ensure(['block','review'].includes(row?.severity) &&
      typeof row.message==='string' && row.message.trim() && row.message.length<=500,
      'Each finding needs a severity of block or review and a short message.');
    if (row.severity==='block') blockers.push(row.message);
  }
  return {...result,passed:result.passed && !blockers.length,blockers,
    externalScope:'this invocation only',
    external:report.findings.map(({severity,message})=>({severity,message}))};
}
