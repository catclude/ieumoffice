import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
if (process.platform !== 'win32') throw new Error('This fork package is Windows x64 only')
for (const key of ['CSC_LINK', 'WIN_CSC_LINK', 'GENOFFICE_WIN_SIGN_MODE']) {
  if (process.env[key]) throw new Error(`Unsigned fork packaging requires ${key} to be unset`)
}
for (const script of ['prepare-fork-package.mjs', 'verify-fork-package.mjs']) {
  execFileSync(process.execPath, [join(root, 'tools', script)], {
    cwd: root,
    stdio: 'inherit',
    windowsHide: true,
  })
}
execFileSync(
  process.execPath,
  [
    join(root, 'node_modules/electron-builder/cli.js'),
    '--win',
    'nsis',
    '--x64',
    '--prepackaged',
    'release/catclude-stage',
    '--config',
    'electron-builder.fork.cjs',
    '--publish',
    'never',
  ],
  { cwd: join(root, 'apps/shell'), stdio: 'inherit', windowsHide: true },
)
const version = JSON.parse(readFileSync(join(root, 'apps/shell/package.json'), 'utf8')).version
const name = `Catclude-Office-MCP-Setup-${version}-x64.exe`
const file = join(root, 'apps/shell/release/catclude', name)
const hash = createHash('sha256').update(readFileSync(file)).digest('hex')
writeFileSync(join(root, 'apps/shell/release/catclude/SHA256SUMS.txt'), `${hash}  ${name}\n`)
console.log(`Installer SHA-256: ${hash}`)
