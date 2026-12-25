import {planningInstructions, aiderPlanning} from './planning.mjs';

// Each client supplies the model. Project commands carry instructions only.
const description='Start or resume LoopSail in this chat through planning, explicit owner approval, implementation, checks and review.';
const markdown='---\ndescription: '+description+'\n---\n'+planningInstructions+'\n';
const skill=markdown.replace('---\n','---\nname: loopsail-start\n');
const slash='/loopsail-start';

export const assistantCommands = {
  claude:{file:'.claude/skills/loopsail-start/SKILL.md', invoke:slash, body:skill},
  codex:{file:'.agents/skills/loopsail-start/SKILL.md', invoke:'$loopsail-start', body:skill},
  copilot:{file:'.github/skills/loopsail-start/SKILL.md', invoke:slash, body:skill},
  gemini:{
    file:'.gemini/commands/loopsail-start.toml', invoke:slash,
    body:'description = '+JSON.stringify(description)+'\nprompt = '+JSON.stringify(planningInstructions)+'\n'
  },
  opencode:{file:'.opencode/commands/loopsail-start.md', invoke:slash, body:markdown},
  aider:{
    file:'.aider.loopsail-start', invoke:'/load .aider.loopsail-start',
    body:'/chat-mode ask\n/ask '+aiderPlanning+'\n'
  }
};
