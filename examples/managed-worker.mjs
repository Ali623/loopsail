// Disposable Linux example for the read-only managed protocol.
import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync(0,'utf8'));
const send=value=>console.log(JSON.stringify(value));
const {project,source,role}=data;
const code=source.find(f=>f.path==='double.mjs');
if(project.stage==='brief')send({summary:'Double a number.',criteria:['double(5) gives 10']});
else if(project.stage==='plan')send({design:'A pure function with a real assertion.',tasks:[{title:'Double',acceptance:'Works for 5 and 0'}]});
else if(project.stage==='review'){
  const ok=source.find(f=>f.path==='checks.mjs')?.content.includes('double(0)');
  send({verdict:ok?'pass':'changes',summary:ok?role+' verified the implementation and assertions.':'Check zero as well.'});
}else{
  const verified=project.feedback?.kind==='review';
  const files=[
    ['double.mjs','export const double = n => n * '+(code?'2':'3')+';\n'],
    ['checks.mjs',"import assert from 'node:assert/strict';\nimport {double} from './double.mjs';\nassert.equal(double(5),10);\n"+(verified?'assert.equal(double(0),0);\n':'')]
  ];
  send({summary:verified?'Added zero case.':code?'Fixed multiplier.':'Created first draft.',
    files:files.map(([path,content])=>({path,content,base:source.find(f=>f.path===path)?.hash??null}))});
}
