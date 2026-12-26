import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import init, { HwpDocument } from '@rhwp/core'

const root = fileURLToPath(new URL('..', import.meta.url))
const dir = mkdtempSync(join(tmpdir(), 'catclude-orca-mcp-'))
const markdown = join(dir, 'orca-verification.md')
writeFileSync(markdown, '# Orca MCP seed MD\n\nPreserved **bold** paragraph.\n')
await init({ module_or_path: readFileSync(join(root, 'vendor/rhwp-core/rhwp_bg.wasm')) })
const paths = [markdown]
for (const format of ['hwp', 'hwpx']) {
  const doc = HwpDocument.createEmpty()
  doc.createBlankDocument()
  doc.insertText(0, 0, 0, `Orca MCP seed ${format.toUpperCase()}`)
  doc.splitParagraph(0, 0, doc.getParagraphLength(0, 0))
  doc.insertText(0, 1, 0, 'Preserved paragraph.')
  const path = join(dir, `orca-verification.${format}`)
  writeFileSync(path, format === 'hwp' ? doc.exportHwp() : doc.exportHwpx())
  doc.free()
  paths.push(path)
}
writeFileSync(
  join(tmpdir(), 'catclude-orca-mcp-documents.json'),
  JSON.stringify({ dir, paths }, null, 2),
)
console.log(JSON.stringify({ dir, paths }, null, 2))
