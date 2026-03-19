/**
 * Reproduction script for node-tar '@' filename stripping bug.
 *
 * node-tar treats entries starting with '@' as GNU tar archive-include
 * directives, stripping the '@' and attempting to stat the remaining
 * filename — which doesn't exist.
 *
 * Run with: node reproduce-tar-at-bug.mjs
 */

import * as tar from 'tar'
import fs from 'fs'
import os from 'os'
import path from 'path'

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'test-tar-at-'))
const tarPath = path.join(os.tmpdir(), 'test-at.tar.gz')

fs.writeFileSync(path.join(tmpDir, '@test-file.js'), 'export default 1')
fs.writeFileSync(path.join(tmpDir, 'normal-file.js'), 'export default 2')

console.log('tmpDir:', tmpDir)
console.log()

// ── Without fix ──────────────────────────────────────────────────────────────
console.log('[ WITHOUT FIX ]')
try {
  await tar.create(
    { cwd: tmpDir, file: tarPath, gzip: true },
    ['@test-file.js', 'normal-file.js'],
  )
} catch (err) {
  console.log('ENOENT:', err.message)
}

console.log()

// ── With fix ─────────────────────────────────────────────────────────────────
console.log('[ WITH FIX ]')
await tar.create(
  { cwd: tmpDir, file: tarPath, gzip: true },
  ['./@test-file.js', './normal-file.js'],
)
console.log('OK')