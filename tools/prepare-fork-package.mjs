import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
  statSync,
  mkdtempSync,
  rmdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync, spawnSync } from 'node:child_process'
import { createPackage } from '@electron/asar'

const root = fileURLToPath(new URL('..', import.meta.url))
const release = resolve(root, 'apps/shell/release')
const stage = join(release, 'catclude-stage')
const appSource = join(release, 'catclude-app-source')
const original = join(release, 'fork-input/IeumOffice-Setup-0.14.4.exe')
const sha = (file, algorithm = 'sha256', encoding = 'hex') =>
  createHash(algorithm).update(readFileSync(file)).digest(encoding)
const expected = readFileSync(join(release, 'fork-input/latest.yml'), 'utf8')
  .match(/^sha512: (.+)$/m)?.[1]
  .trim()
if (!expected || sha(original, 'sha512', 'base64') !== expected)
  throw new Error('Official input SHA-512 mismatch')
function discard(path) {
  const target = resolve(path)
  if (!target.startsWith(release + sep) || target === release)
    throw new Error('Refusing removal outside fork staging')
  rmSync(target, { recursive: true, force: true })
}
function copy(source, destination) {
  mkdirSync(resolve(destination, '..'), { recursive: true })
  if (statSync(source).isDirectory()) {
    const result = spawnSync(
      'C:/Windows/System32/robocopy.exe',
      [source, destination, '/E', '/XJ', '/NFL', '/NDL', '/NJH', '/NJS', '/R:1', '/W:1'],
      { encoding: 'utf8', windowsHide: true },
    )
    if (result.error || result.status === null || result.status > 7)
      throw result.error ?? new Error(`Copy failed: ${result.status}`)
  } else copyFileSync(source, destination)
}
console.log('Preparing isolated app source')
discard(appSource)
mkdirSync(appSource, { recursive: true })
const pkg = JSON.parse(readFileSync(join(root, 'apps/shell/package.json'), 'utf8'))
writeFileSync(
  join(appSource, 'package.json'),
  JSON.stringify(
    {
      name: 'catclude-office-mcp',
      productName: 'Catclude Office MCP',
      version: pkg.version,
      description: pkg.description,
      author: 'catclude',
      license: 'Apache-2.0',
      homepage: 'https://github.com/catclude/ieumoffice',
      main: 'out/main/index.js',
    },
    null,
    2,
  ),
)
copy(join(root, 'apps/shell/out'), join(appSource, 'out'))
console.log('Copied rebuilt shell')
discard(join(appSource, 'out/render-pages'))
const resources = join(stage, 'resources')
const moduleRoot = join(resources, 'modules')
for (const entry of readdirSync(moduleRoot, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue
  const app = join(root, 'apps', entry.name, 'out')
  console.log(`Replacing module ${entry.name}`)
  for (const part of ['renderer', 'preload']) {
    if (!existsSync(join(app, part))) throw new Error(`Missing rebuilt ${entry.name}/${part}`)
    discard(join(moduleRoot, entry.name, part))
    copy(join(app, part), join(moduleRoot, entry.name, part))
  }
  // Editor mains are bundled into the fork shell; never ship unused upstream AI implementations.
  discard(join(moduleRoot, entry.name, 'main'))
}
discard(join(resources, 'cli'))
console.log('Removed upstream CLI')
discard(join(resources, 'app.asar'))
await createPackage(appSource, join(resources, 'app.asar'))
console.log('Created fork app.asar')
for (const file of ['LICENSE', 'NOTICE', 'FORK-NOTICE.md'])
  copy(join(root, file), join(resources, file === 'FORK-NOTICE.md' ? file : `${file}.txt`))
writeFileSync(
  join(resources, 'app-update.yml'),
  'owner: catclude\nrepo: ieumoffice\nprovider: github\nupdaterCacheDirName: catclude-office-mcp-updater\n',
)
const oldExe = join(stage, 'IeumOffice.exe')
const forkExe = join(stage, 'Catclude Office MCP.exe')
if (existsSync(oldExe)) discard(oldExe)
copy(join(root, 'node_modules/electron/dist/electron.exe'), forkExe)
// The PE editor uses ANSI file paths; edit an ASCII scratch copy, then copy it back.
const editDir = mkdtempSync(join(tmpdir(), 'catclude-pe-'))
const editable = join(editDir, 'CatcludeOfficeMCP.exe')
const editIcon = join(editDir, 'document.ico')
copyFileSync(forkExe, editable)
copyFileSync(join(root, 'apps/shell/build/md.ico'), editIcon)
execFileSync(
  join(root, 'node_modules/electron-winstaller/vendor/rcedit.exe'),
  [
    editable,
    '--set-icon',
    editIcon,
    '--set-version-string',
    'ProductName',
    'Catclude Office MCP',
    '--set-version-string',
    'FileDescription',
    'Catclude Office MCP',
    '--set-version-string',
    'CompanyName',
    'catclude',
    '--set-version-string',
    'OriginalFilename',
    'Catclude Office MCP.exe',
    '--set-file-version',
    '0.14.4.1',
    '--set-product-version',
    '0.14.4.1',
    '--set-version-string',
    'ProductVersion',
    pkg.version,
  ],
  { windowsHide: true },
)
copyFileSync(editable, forkExe)
rmSync(editable)
rmSync(editIcon)
rmdirSync(editDir)
const native = Object.fromEntries(
  readdirSync(join(resources, 'native')).map((name) => [
    name,
    sha(join(resources, 'native', name)),
  ]),
)
function stripDevelopmentFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) stripDevelopmentFiles(path)
    else if (/\.(d\.ts|map)$/.test(entry.name)) discard(path)
  }
}
stripDevelopmentFiles(stage)
const report = {
  version: pkg.version,
  upstream: { tag: 'v0.14.4', installerSha256: sha(original), sha512Verified: true },
  native,
  appAsarSha256: sha(join(resources, 'app.asar')),
  cliBundled: false,
  builtInAi: false,
  signed: false,
}
writeFileSync(join(resources, 'FORK-BUILD.json'), JSON.stringify(report, null, 2) + '\n')
writeFileSync(join(release, 'fork-build.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
