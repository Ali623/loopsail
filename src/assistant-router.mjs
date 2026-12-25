import {actions,available} from './actions.mjs';
import {ensure} from './util.mjs';

// Resolve only a fixed action name. Never execute a caller-supplied command.
export function route(s,stale,action='status') {
  const valid=available(s,stale);
  const recommended=valid[0];
  ensure(valid.includes(action),'Action unavailable at '+(s?.stage??'start')+'. Try '+recommended+' or help.');
  return {
    action, description:actions[action], recommended, valid,
    revision:s?.history.length??0, stage:s?.stage??'new',
    readOnly:['next','status','help','report'].includes(action)
  };
}
