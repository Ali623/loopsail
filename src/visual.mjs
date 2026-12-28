import {comparisonText} from './comparison.mjs';
import {assessment} from './evidence.mjs';
import {progress} from './guide.mjs';
import {packet} from './context.mjs';
import {ensure} from './util.mjs';
const themes={
 professional:['#edf1f0','#ffffff','#172e31','#10695e','system-ui'],
 minimal:['#f6f3eb','#fffcf5','#28281f','#7a492e','Georgia,serif'],
 dark:['#151b26','#1d2636','#eff6ff','#62decd','system-ui'],
 creative:['#fae9db','#fffcf7','#391e44','#b54128','Georgia,serif'],
 reference:['#ededed','#fff','#282828','#555','system-ui']
};
export const escape=s=>String(s??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';');
function shell(theme,title,tag,body){
  ensure(Object.hasOwn(themes,theme),'Choose '+Object.keys(themes).join(', '));
  const [bg,paper,fg,accent,font]=themes[theme];
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>'+escape(title)+'</title><style>'+
  'body{background:'+bg+';color:'+fg+';font:16px/1.6 system-ui;margin:0}main{max-width:870px;margin:6vh auto;padding:5vw;overflow-wrap:anywhere}header{display:flex;justify-content:space-between;font-weight:650;color:'+accent+';border-bottom:1px solid;padding-bottom:1rem}h1{font:600 clamp(2.2rem,6vw,4.2rem)/1.08 '+font+';letter-spacing:-.04em}h2{font-size:1.16rem}section{background:'+paper+';border-radius:16px;padding:1.6rem;margin:1.2rem 0}article{display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:.9em 0;border-bottom:1px solid #87999b4d}b,em{color:'+accent+'}small{opacity:.82}em{font-style:normal;font-weight:bold}ul{padding-left:18px}</style><main><header><span>LoopSail</span><span>'+escape(tag)+'</span></header><h1>'+escape(title)+'</h1>'+body+'</main></html>';
}
export function preview(theme,title){
  return shell(theme,title,'Design sample / '+theme,'<p>This static preview shows typography, contrast and spacing with sample content. Review it before approving your plan.</p><section><h2>Today’s work</h2><article><span>Review the first screen</span><b>Ready</b></article><article><span>Test the mobile layout</span><b>In progress</b></article><article><span>Check keyboard navigation</span><b>Planned</b></article></section><small>Try another style with loopsail preview minimal, professional, dark, creative or reference. Reference uses neutral styling until a design is supplied.</small>');
}
export function dashboard(s,stale,report){
  const evidence=assessment(s,stale);
  return shell('professional',s.goal,'Saved report / '+(stale?'recheck needed':s.stage),
    '<section><h2>Next step</h2><p>'+escape(progress(s.stage))+'</p><code>'+escape(packet(s,stale).next)+'</code></section>'+
    '<p>'+escape(s.stack)+' · '+s.tasks.filter(t=>t.done).length+' of '+s.tasks.length+' tasks accepted · '+s.tasks.reduce((n,t)=>n+t.fixes,0)+' repairs</p>'+
    (s.blocker?'<b>Needs input · '+escape(s.blocker)+'</b>':'')+
    (s.policy?'<p>Workflow | '+escape(s.policy.kind)+' '+escape(s.policy.boundary??'')+'</p>':'')+
    s.tasks.map((t,i)=>'<section><article><strong>'+escape(t.title)+(t.criteria?' | Criteria '+escape(t.criteria.join(', ')):'')+'</strong><em>'+(t.done?'Accepted':s.index===i?'Current':'Waiting')+'</em></article><p>'+escape(t.acceptance)+'</p><small>'+escape(t.review||t.work)+'</small></section>').join('')+
    (report?'<section><h2>Baseline comparison</h2><pre>'+escape((report.stale?'Source changed since checks. ':'')+comparisonText(report.comparison))+'</pre></section>':'')+
    '<section><h2>Requirements</h2><b>'+escape(evidence.readiness)+'</b><ul>'+
    evidence.issues.map(i=>'<li>'+escape(i.reason)+' <code>'+escape(i.action)+'</code></li>').join('')+
    '</ul><ol>'+evidence.criteria.map(c=>'<li>'+escape(c.text)+'<br><small>'+
      (c.observations.map(o=>escape(o.task+' | '+o.detail)).join('<br>')||'No linked evidence')+
      '</small></li>').join('')+'</ol></section>'+
    '<section><h2>Evidence</h2>'+s.history.filter(e=>e.results||/failed|passed|accepted|fixed|paused/.test(e.type)).map(e=>'<article><div><b>'+escape(e.type)+'</b><br>'+escape(e.text)+'<br><small>'+escape(e.results?.map(x=>x.command+' ('+x.reason+')').join(', '))+'</small></div><small>'+escape(e.at.slice(11,19))+' UTC</small></article>').join('')+'</section><small>Local snapshot. Review for private information before sharing. Generated '+new Date().toISOString()+'</small>');
}
