import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs'
import { resolve, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { extractFile, listPackage } from '@electron/asar'

const root = fileURLToPath(new URL('..', import.meta.url))
const stage = resolve(process.argv[2] ?? join(root, 'apps/shell/release/catclude-stage'))
const archivePath = join(stage, 'resources/app.asar')
const archive = listPackage(archivePath).map((name) => name.replaceAll('\\', '/'))
const targets = new Set([
  'streamClaudeCodeCli',
  'chatClaudeCodeCli',
  'listClaudeCodeModels',
  'startClaudeAgentSession',
  'startCodexAgentSession',
  'startAntigravityAgentSession',
  'launchSubscriptionLogin',
  'launchSubscriptionLogout',
  'launchSubscriptionInstall',
  'launchSubscriptionUpdate',
  'subscriptionInstallCommandLine',
  'subscriptionUpdateCommandLine',
  'spawnSubscriptionProgram',
  'resolveSubscriptionProgram',
  'locateSubscriptionProgram',
])
const checked = []
const violations = []
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
  )
}
for (const file of archive.filter((name) => /^\/out\/main\/.*\.js$/.test(name))) {
  const text = extractFile(archivePath, file.slice(1).replaceAll('/', sep)).toString('utf8')
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name && targets.has(node.name.text)) {
      const body = node.body?.statements
      const disabled =
        body?.length === 1 &&
        (ts.isThrowStatement(body[0]) ||
          (node.name.text === 'locateSubscriptionProgram' &&
            body[0].getText(tree) === 'return null;'))
      if (!disabled) violations.push(`Executable AI entry point: ${node.name.text}`)
      checked.push(node.name.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
}
for (const name of ['streamClaudeCodeCli', 'startClaudeAgentSession', 'spawnSubscriptionProgram']) {
  if (!checked.includes(name)) violations.push(`Expected exclusion proof missing: ${name}`)
}
for (const file of files(stage)) {
  const name = file.replaceAll('\\', '/')
  if (
    /\.(map|ts|tsx)$/.test(name) ||
    /\/(auth|ai-settings|app-settings|chatgpt-connection)\.json$/i.test(name) ||
    /claude[^/]*\.(exe|cmd|cjs)$/i.test(name)
  )
    violations.push(`Forbidden packaged file: ${name}`)
  if (
    /\.(js|cjs|mjs|json|txt|md|yml)$/.test(name) &&
    /C:[/\\]Users[/\\]catcl[/\\]/i.test(readFileSync(file, 'utf8'))
  )
    violations.push(`Local build path: ${name}`)
}
if (archive.some((name) => /\.(map|ts|tsx)$/.test(name)))
  violations.push('Source maps or source files in app.asar')
for (const file of archive.filter((name) => /\.(js|cjs|mjs|json|txt|md|yml)$/.test(name))) {
  const text = extractFile(archivePath, file.slice(1).replaceAll('/', sep)).toString('utf8')
  if (/C:[/\\]Users[/\\]catcl[/\\]/i.test(text))
    violations.push(`Local build path in app.asar: ${file}`)
}
if (existsSync(join(stage, 'resources/cli'))) violations.push('Upstream CLI was bundled')
if (!existsSync(join(stage, 'resources/FORK-NOTICE.md'))) violations.push('Fork notice missing')
if (violations.length) throw new Error(violations.join('\n'))
const report = {
  checkedFunctions: [...new Set(checked)].sort(),
  violations,
  cliBundled: false,
  profile: 'Catclude Office MCP',
  endpoint: 'http://127.0.0.1:3094/mcp',
}
writeFileSync(
  join(root, 'apps/shell/release/fork-verification.json'),
  JSON.stringify(report, null, 2) + '\n',
)
console.log(JSON.stringify(report, null, 2))
