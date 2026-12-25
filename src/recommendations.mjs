import {actions} from './actions.mjs';

export function recommendations(valid,prefix) {
  return valid.map(action=>({
    action, command:prefix ? prefix+' '+action : 'Ask your assistant to '+actions[action].toLowerCase(),
    description:actions[action]
  }));
}
