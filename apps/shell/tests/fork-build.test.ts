import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import ts from 'typescript'
import { excludeBuiltInAi } from '../../../tools/document-mcp-fork-plugin.mjs'
import { normalizeAiFeatures, appChoiceFromSettings } from '@genoffice/electron-utils/app-choice'
import { PRODUCT_NAME, USER_DATA_DIR_NAME } from '@genoffice/i18n'

const require = createRequire(import.meta.url)

it('isolates Windows installation, file associations, profile and update feed', () => {
  const config = require('../electron-builder.fork.cjs')
  expect(config.productName).toBe(PRODUCT_NAME)
  expect(USER_DATA_DIR_NAME).toBe('Catclude Office MCP')
  expect(config.appId).toBe('io.github.catclude.office-mcp')
  expect(config.extraMetadata.name).toBe('catclude-office-mcp')
  expect(config.win.fileAssociations).toEqual([])
  expect(config.nsis.include).toBe('build/installer-fork.nsh')
  expect(config.nsis.allowElevation).toBe(false)
  expect(config.nsis.perMachine).toBe(false)
  expect(config.nsis.runAfterFinish).toBe(false)
  expect(config.publish).toBeNull()
  const hooks = readFileSync(resolve(import.meta.dirname, '../build/installer-fork.nsh'), 'utf8')
  expect(hooks.replace(/;[^\n]*/g, '')).not.toMatch(/WriteReg|DeleteReg|Exec|PATH|ShellNew/)
})

describe('document MCP fork AI exclusion', () => {
  const root = resolve(import.meta.dirname, '../../..')
  it.each([
    ['claude-code-cli.ts', 'streamClaudeCodeCli'],
    ['claude-code-cli.ts', 'chatClaudeCodeCli'],
    ['claude-code-cli.ts', 'listClaudeCodeModels'],
    ['agent-session/claude.ts', 'startClaudeAgentSession'],
    ['agent-session/codex.ts', 'startCodexAgentSession'],
    ['agent-session/antigravity.ts', 'startAntigravityAgentSession'],
    ['subscription/launch.ts', 'launchSubscriptionLogin'],
    ['subscription/launch.ts', 'launchSubscriptionInstall'],
    ['subscription/launch.ts', 'launchSubscriptionUpdate'],
    ['subscription/process.ts', 'spawnSubscriptionProgram'],
    ['subscription/locate.ts', 'resolveSubscriptionProgram'],
  ])('removes the executable %s %s entry point before bundling', (file, name) => {
    const path = resolve(root, 'packages/ai-provider/src', file)
    const transformed = excludeBuiltInAi(readFileSync(path, 'utf8'), path)!
    const parsed = ts.createSourceFile(path, transformed.code, ts.ScriptTarget.Latest, true)
    const entry = parsed.statements.find(
      (node) => ts.isFunctionDeclaration(node) && node.name?.text === name,
    ) as ts.FunctionDeclaration
    expect(entry.body!.statements).toHaveLength(1)
    expect(ts.isThrowStatement(entry.body!.statements[0]!)).toBe(true)
    expect(entry.body!.getText(parsed)).toContain('Built-in AI execution is excluded')
  })
  it('fails a build if an exclusion target changes', () => {
    expect(() =>
      excludeBuiltInAi('', `${root}/packages/ai-provider/src/subscription/launch.ts`),
    ).toThrow('no longer matches')
  })
  it('keeps AI off even if a renderer or profile asks to enable it', () => {
    expect(normalizeAiFeatures(true)).toBe(false)
    expect(appChoiceFromSettings({ aiFeatures: true }).aiFeatures).toBe(false)
  })
})
