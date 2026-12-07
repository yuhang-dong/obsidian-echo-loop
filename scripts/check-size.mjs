#!/usr/bin/env node
// Enforces AGENTS.md §4: one concept per file, 200-line target, 300-line ceiling.
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const ROOT = path.resolve('src')
const TARGET = 200
const LIMIT = 300
const EXTENSIONS = new Set(['.ts', '.tsx', '.css'])

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...walk(full))
    else if (EXTENSIONS.has(path.extname(entry.name))) files.push(full)
  }
  return files
}

const offenders = []
const warnings = []

for (const file of walk(ROOT)) {
  const lines = fs.readFileSync(file, 'utf8').split('\n').length
  const relative = path.relative(process.cwd(), file)
  if (lines > LIMIT) offenders.push({ relative, lines })
  else if (lines > TARGET) warnings.push({ relative, lines })
}

for (const { relative, lines } of warnings) {
  console.warn(`warn  ${relative}: ${lines} lines (target ${TARGET})`)
}

if (offenders.length > 0) {
  for (const { relative, lines } of offenders) {
    console.error(`error ${relative}: ${lines} lines (limit ${LIMIT}) — split it or justify in the file header`)
  }
  process.exit(1)
}

console.log(`file size ok: every source file is ≤ ${LIMIT} lines`)
