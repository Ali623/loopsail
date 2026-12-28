import {assessment} from './evidence.mjs';
import {actions,available,runWindow} from './actions.mjs';
import {recommendations} from './recommendations.mjs';
import {ensure} from './util.mjs';

// Resolve only a fixed action name. Never execute a caller-supplied command.
export function route(s,stale,action='status',prefix,from) {
  const pendingBaseline=s?.arrival && !s.baseline;
  const valid=pendingBaseline ? ['status','next','help','report'] : available(s,stale);
  const issues=s?.tasks ? assessment(s,stale).issues : [];
  if(pendingBaseline)issues.push({code:'baseline-needed',reason:'The owner must review the starting point.',action:'loopsail baseline'});
  if (s?.stage==='ready' && !stale && !s.blocker && issues.some(i=>!i.advisory)) {
    valid.splice(valid.indexOf('report'),1);
    valid.unshift('report');
  }
  const recommended=valid[0];
  const suggestions=recommendations(valid,prefix);
  const batch=['story','auto'].includes(action);
  ensure(from===undefined || (batch && s && /^\d+$/.test(from) && Number(from)<=s.history.length),
    'Use --from with the starting revision of story or auto.');
  const window=batch && s ? runWindow(s,action,Number(from??s.history.length)) : undefined;
  const why=batch && !s?.checks.length ? ' Configure trusted automated checks first.' : '';
  ensure((from!==undefined && window?.stopped) || valid.includes(action),
    'Action unavailable at '+(s?.stage??'start')+'.'+why+' Try '+suggestions[0].command+'.');
  return {
    issues,
    window, action, description:actions[action], recommended, valid, suggestions,
    revision:s?.history.length??0, stage:s?.stage??'new',
    readOnly:['next','status','help','report'].includes(action)
  };
}
