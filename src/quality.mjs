import fs from 'node:fs';
import path from 'node:path';
import {inspectProject} from './inspection.mjs';
import {gitState} from './worktree.mjs';
import {inventory} from './guard.mjs';
import {detect,fileRole} from './stack.mjs';
import {applyFiles} from './guard.mjs';
export function scan(root,mode='rescue',fix=false,inspectionScopes,editScopes=[]){
  const tree=inventory(root),issues=[...tree.issues],seen=new Map(),files=[];
  let tests=0, implementationFiles=0;
  for(const f of tree.files){
    const src=fs.readFileSync(path.join(root,f.path),'utf8');
    const add=(rule,action,line,severity='review')=>issues.push({severity,path:f.path,line,rule,action});
    const role=fileRole(f.path);
    if(role==='test')tests++;
    if(role==='implementation' && src.trim())implementationFiles++;
    if(src.length>120&&seen.has(f.hash))add('duplicate file','Compare with '+seen.get(f.hash)+' before consolidating.');
    seen.set(f.hash,f.path);
    if(mode!=='audit'){
      const marker=/^<{7,}(?:[ \t]|$)/m.exec(src);
      if(marker)add('merge marker','Resolve merge conflicts before continuing.',src.slice(0,marker.index).split('\n').length,'block');
    }
    if(!/\.(py|m?js|ts|jsx|tsx|go|rs|rb|c|java|cpp|php|css|html|kt)$/i.test(f.path))continue;
    if(mode!=='audit'){
      src.split('\n').forEach((line,i)=>{
        if(/\b(?:FIXME|TODO)\b|throw new Error\(['"]not implemented/i.test(line))add('unfinished work','Link to a requirement or resolve the placeholder.',i+1);
        if(/\bcatch\s*(?:\([^)]*\))?\s*{\s*}|except(?:\s+\w+)?:\s*pass/.test(line))add('silent failure','Handle the error or explain why ignoring it is safe.',i+1);
        if(/\b(?:assert True|assert\((?:true|1)\)|expect\(true\)\.toBe\(true\))/.test(line))add('weak assertion','Test observable behavior.',i+1);
      });
      const adjusted=src.replace(/[ \t]+(?=\r?$)/gm,'');
      if(adjusted!==src){
        add('trailing whitespace','Review before applying. Whitespace can matter inside literals.');
        if(!editScopes.length || editScopes.some(scope=>{const selected=String(scope).replace(/\\/g,'/').replace(/^\.\//,'').replace(/\/+$/,'');return !selected || f.path===selected || f.path.startsWith(selected+'/')}))
          files.push({path:f.path,base:f.hash,content:adjusted});
      }
    }
  }
  if(mode==='rescue'&&!tests)issues.push({severity:'review',path:'.',rule:'no test files detected',action:'Record baseline behavior and add a test before changing it.'});
  if(mode==='rescue'){
    for(const f of tree.omitted.filter(x=>x.reason==='large or special'))issues.push({severity:'review',path:f.path,rule:'large file omitted',action:'Review this file manually before planning automatic repairs.'});
  }
  const output={mode,implementationFiles,revision:tree.revision,filesRead:tree.files.length,excluded:tree.omitted.length,stack:detect(root),issues:issues.sort((a,b)=>a.severity.localeCompare(b.severity)),proposed:files.map(f=>f.path)};
  if(inspectionScopes)output.inspection=inspectProject(root,inspectionScopes,{
    files:tree.files.map(f=>[f.path,f.hash]),git:gitState(root),excluded:tree.omitted.length
  });
  if(fix&&files.length)output.applied=applyFiles(root,{files},output.proposed,tree.revision);
  return output;
}
export function displayScan(doc){
  return [doc.mode+' | '+doc.filesRead+' text files | '+doc.excluded+' excluded | '+doc.issues.length+' findings',
    ...doc.issues.map((f,i)=>(i+1)+'. '+f.severity+' | '+f.path+(f.line?'#'+f.line:'')+' | '+f.rule+' | '+f.action),
    ...(doc.mode==='rescue'?['Recovery order: protect a baseline, resolve blockers, reproduce defects, repair one issue at a time, retest.','Suggested checks: '+(doc.stack.suggestions.map(c=>c.join(' ')).join(', ')||'choose a trusted check')]:[]),
    doc.applied?'Applied '+doc.applied.length+' edits.':doc.baseline?'Baseline: '+doc.baseline.filter(r=>r.passed).length+' of '+doc.baseline.length+' commands passed.':'Read-only inspection. Static hints have gaps.'].join('\n');
}
