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
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'

const mode = process.argv[2] // 'before' | 'after' | undefined

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'test-tar-at-'))
const tarPath = path.join(os.tmpdir(), 'test-at.tar.gz')

fs.writeFileSync(path.join(tmpDir, '@test-file.js'), 'export default 1')
fs.writeFileSync(path.join(tmpDir, 'normal-file.js'), 'export default 2')

// ── Sub-process mode ─────────────────────────────────────────────────────────
// node-tar throws via uncaughtException, so we run each case in its own
// child process and check the exit code from the parent.

if (mode === 'before') {
  // WITHOUT fix — expect crash
  await tar.create(
    { cwd: tmpDir, file: tarPath, gzip: true },
    ['@test-file.js', 'normal-file.js'],
  )
  process.exit(0)
}

if (mode === 'after') {
  // WITH fix — expect success
  await tar.create(
    { cwd: tmpDir, file: tarPath, gzip: true },
    ['./@test-file.js', './normal-file.js'],
  )
  const entries = []
  await tar.list({ file: tarPath, onReadEntry: (e) => entries.push(e.path) })
  console.log('tarball entries:', entries)
  process.exit(0)
}

// ── Main process ─────────────────────────────────────────────────────────────
const scriptPath = fileURLToPath(import.meta.url)

console.log('tmpDir:', tmpDir)
console.log()

console.log('[ WITHOUT FIX ]')
console.log("files: [ '@test-file.js', 'normal-file.js' ]")
const before = spawnSync(process.execPath, [scriptPath, 'before'], { encoding: 'utf8' })
if (before.status !== 0) {
  const match = before.stderr.match(/\[Error:[^\]]+\]/)
  console.log('result: ENOENT ✓ (bug reproduced)')
  if (match) console.log('       ', match[0])
} else {
  console.log('result: OK (unexpected — bug not reproduced)')
}

console.log()

console.log('[ WITH FIX  — add ./ prefix ]')
console.log("files: [ './@test-file.js', './normal-file.js' ]")
const after = spawnSync(process.execPath, [scriptPath, 'after'], { encoding: 'utf8' })
if (after.status === 0) {
  console.log('result: OK ✓ (fix works)')
  if (after.stdout) console.log(after.stdout.trim())
} else {
  console.log('result: ERROR (unexpected)')
  console.log(after.stderr)
}

// Cleanup
fs.rmSync(tmpDir, { recursive: true })
try { fs.unlinkSync(tarPath) } catch {}
