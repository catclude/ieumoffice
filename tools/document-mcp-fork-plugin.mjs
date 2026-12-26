import ts from 'typescript'

const DISABLED = 'Built-in AI execution is excluded from Catclude Office MCP'
const rules = new Map([
  [
    'claude-code-cli.ts',
    new Set(['streamClaudeCodeCli', 'chatClaudeCodeCli', 'listClaudeCodeModels']),
  ],
  ['agent-session/claude.ts', new Set(['startClaudeAgentSession'])],
  ['agent-session/codex.ts', new Set(['startCodexAgentSession'])],
  ['agent-session/antigravity.ts', new Set(['startAntigravityAgentSession'])],
  [
    'subscription/launch.ts',
    new Set([
      'launchSubscriptionLogin',
      'launchSubscriptionLogout',
      'launchSubscriptionInstall',
      'launchSubscriptionUpdate',
      'subscriptionInstallCommandLine',
      'subscriptionUpdateCommandLine',
    ]),
  ],
  ['subscription/locate.ts', new Set(['locateSubscriptionProgram', 'resolveSubscriptionProgram'])],
  ['subscription/process.ts', new Set(['spawnSubscriptionProgram'])],
])

/** Remove executable provider entry points before bundling, retaining shared protocol helpers. */
export function excludeBuiltInAi(source, id) {
  const path = id.replaceAll('\\', '/').split('?')[0]
  const marker = '/packages/ai-provider/src/'
  const index = path.indexOf(marker)
  if (index < 0) return null
  const names = rules.get(path.slice(index + marker.length))
  if (!names) return null
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const edits = []
  for (const node of file.statements) {
    if (!ts.isFunctionDeclaration(node) || !node.name || !names.has(node.name.text) || !node.body)
      continue
    const body =
      node.name.text === 'locateSubscriptionProgram'
        ? '{ return null }'
        : `{ throw new Error(${JSON.stringify(DISABLED)}) }`
    edits.push({ from: node.body.getStart(file), to: node.body.end, body })
  }
  if (edits.length !== names.size) throw new Error(`Fork AI exclusion no longer matches ${path}`)
  let code = source
  for (const edit of edits.sort((a, b) => b.from - a.from))
    code = code.slice(0, edit.from) + edit.body + code.slice(edit.to)
  return { code, map: null }
}

export function documentMcpForkPlugin() {
  return { name: 'catclude-document-mcp-only', enforce: 'pre', transform: excludeBuiltInAi }
}
