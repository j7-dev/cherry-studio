export const CHERRY_CLAW_AGENT_ID = 'cherry-claw-default'

const BUILTIN_AGENT_IDS = new Set([CHERRY_CLAW_AGENT_ID])

export function isBuiltinAgentId(id: string): boolean {
  return BUILTIN_AGENT_IDS.has(id)
}
