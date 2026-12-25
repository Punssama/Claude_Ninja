// Which scene goes with what Claude is doing. A command is only looked at for its first words; nothing
// of it is kept.
import type { Beat, Busy } from '../types'

export type { Beat }

const TOOLS: Record<string, Busy> = {
  Read: 'read', NotebookRead: 'read', Skill: 'read', TaskOutput: 'read', BashOutput: 'read', ReadMcpResourceTool: 'read',
  Grep: 'search', Glob: 'search', LS: 'search', LSP: 'search', ToolSearch: 'search', Monitor: 'search', ListMcpResourcesTool: 'search',
  Edit: 'cut', Write: 'cut', MultiEdit: 'cut', NotebookEdit: 'cut',
  WebFetch: 'crane', WebSearch: 'crane', SendMessage: 'crane', PushNotification: 'crane',
  Agent: 'fan', Task: 'fan', Workflow: 'fan',
}
const COMMANDS: readonly (readonly [RegExp, Busy])[] = [
  [/^git\s+(?:(?:-[cC]\s+\S+|-\S+)\s+)*(?:commit|push|tag|merge)\b/, 'stamp'],
  [/^(?:curl|wget|gh|ssh|scp|rsync|ping|dig)\b/, 'crane'],
  [/^(?:rg|grep|egrep|fgrep|find|fd|ls|tree|which|locate|du|git\s+(?:(?:-[cC]\s+\S+|-\S+)\s+)*(?:status|log|diff|show|branch|blame|grep))\b/, 'search'],
  [/^(?:cat|bat|head|tail|less|more|jq|wc|sed\s+-n)\b/, 'read'],
]
/** What comes before the command that matters: a change of folder, or a variable. */
const LEAD = /^\s*(?:(?:cd|export|source|\.)\s+[^;&|\n]*(?:&&|;|\n)\s*|[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|[^\s;&|]*)\s*(?:;|&&|\n)?\s*|sudo\s+|time\s+)+/

export function busyWith(tool: string, command?: unknown): Busy {
  if (tool === 'Bash' || tool === 'PowerShell') {
    const text = typeof command === 'string' ? command.slice(0, 2000).replace(LEAD, '') : ''
    return COMMANDS.find(([pattern]) => pattern.test(text))?.[1] ?? 'seal'
  }
  return TOOLS[tool] ?? (tool.startsWith('mcp__') ? 'crane' : 'seal')
}

const TESTS = /\b(?:vitest|jest|pytest|mocha|playwright\s+test|cypress\s+run|cargo\s+(?:nextest|test)|go\s+test|(?:npm|pnpm|yarn|bun|deno|dotnet|swift|mvn|gradlew?|make|mix|rake|claude\s+plugin)\s+(?:run\s+)?(?:test|check)\b|node\s+--test|ctest|rspec|phpunit|tox)/
/** Whether a command runs tests, so that its end is worth a cheer. */
export const isTest = (command: unknown): boolean => typeof command === 'string' && TESTS.test(command.slice(0, 4000))
