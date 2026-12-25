import {actions,available} from './actions.mjs';
import {recommendations} from './recommendations.mjs';
import {ensure} from './util.mjs';

// Resolve only a fixed action name. Never execute a caller-supplied command.
export function route(s,stale,action='status',prefix) {
  const valid=available(s,stale);
  const recommended=valid[0];
  const suggestions=recommendations(valid,prefix);
  ensure(valid.includes(action),'Action unavailable at '+(s?.stage??'start')+'. Try '+suggestions[0].command+'.');
  return {
    action, description:actions[action], recommended, valid, suggestions,
    revision:s?.history.length??0, stage:s?.stage??'new',
    readOnly:['next','status','help','report'].includes(action)
  };
}
