import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const apps = [
  'docs',
  'sheets',
  'slides',
  'pdf',
  'html',
  'mindmap',
  'epub',
  'diagram',
  'whiteboard',
  'image',
  'voice',
]
const entry = resolve(root, 'node_modules/electron-vite/bin/electron-vite.js')
let next = 0
async function worker() {
  while (next < apps.length) {
    const name = apps[next++]
    console.log(`Fork renderer build: ${name}`)
    await new Promise((resolveDone, reject) => {
      const child = spawn(process.execPath, [entry, 'build'], {
        cwd: resolve(root, 'apps', name),
        stdio: 'inherit',
        windowsHide: true,
      })
      child.on('error', reject)
      child.on('exit', (code) =>
        code === 0 ? resolveDone() : reject(new Error(`${name} build exited ${code}`)),
      )
    })
  }
}
await Promise.all([worker(), worker()])
