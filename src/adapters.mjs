// Native managed adapters are reviewed code. Project data cannot add executables.
const adapters = new Map([
  ['claude', {
    args:['-p','--tools','','--output-format','text'],
    variables:['ANTHROPIC_API_KEY','CLAUDE_CODE_OAUTH_TOKEN']
  }],
  ['codex', {
    args:['exec','--ephemeral','--skip-git-repo-check','--sandbox','read-only','-'],
    variables:['OPENAI_API_KEY','CODEX_API_KEY']
  }]
]);

export function adapter(name) {
  return structuredClone(adapters.get(name));
}

export function managedLocation(exe) {
  return Boolean(exe && /^\/(usr|opt|bin)\//.test(exe));
}
