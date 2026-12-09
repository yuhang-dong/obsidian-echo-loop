#!/usr/bin/env node
// Runs Obsidian's community-review rules locally, so a submission does not have
// to bounce through the marketplace review to find them.
//
//   npm run review
//
// The rules are the ones behind the review's `obsidianmd/...` findings
// (`eslint-plugin-obsidianmd`). The toolchain cannot live in devDependencies:
// this plugin builds with TypeScript 7, which ships no JavaScript API, while
// typescript-eslint 8 needs TypeScript 5 or 6 — npm refuses the pair in one
// tree. So it is installed once into .tools/review with its own TypeScript.
//
// Only `obsidianmd/*` findings are treated as review blockers. The preset also
// turns on stricter typescript-eslint rules; those are reported as reference
// counts, because the marketplace scanner does not gate on them.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TOOL = path.join(ROOT, '.tools/review')

function pinnedObsidian() {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
  return String(pkg.devDependencies?.obsidian ?? '1.16.0').replace(/^[^0-9]*/, '')
}

/** Exact versions: the review result should not change under us. */
const DEPENDENCIES = {
  eslint: '9.39.5',
  'eslint-plugin-obsidianmd': '0.6.0',
  obsidian: pinnedObsidian(),
  typescript: '6.0.3',
  'typescript-eslint': '8.75.0',
}

const manifest = JSON.stringify(
  { name: 'echo-loop-review', private: true, type: 'module', dependencies: DEPENDENCIES },
  null,
  2,
)

const manifestPath = path.join(TOOL, 'package.json')
const installed = existsSync(path.join(TOOL, 'node_modules'))
const upToDate = installed && existsSync(manifestPath) && readFileSync(manifestPath, 'utf8') === manifest

if (!upToDate) {
  mkdirSync(TOOL, { recursive: true })
  writeFileSync(manifestPath, manifest)
  console.log('review: installing the review toolchain into .tools/review (once)…')
  execFileSync(
    'npm',
    ['install', '--no-audit', '--no-fund', '--cache', path.join(TOOL, '.npm-cache')],
    { cwd: TOOL, stdio: 'inherit' },
  )
}

copyFileSync(path.join(ROOT, 'scripts/review/eslint.config.mjs'), path.join(TOOL, 'eslint.config.mjs'))

const eslint = path.join(TOOL, 'node_modules/eslint/bin/eslint.js')
const args = ['--config', path.join(TOOL, 'eslint.config.mjs'), '.', '--format', 'json']

let report
try {
  report = execFileSync(process.execPath, [eslint, ...args], { cwd: ROOT, encoding: 'utf8' })
} catch (failure) {
  // ESLint exits 1 whenever it reports anything; its JSON stays on stdout.
  if (typeof failure.stdout !== 'string' || failure.stdout === '') throw failure
  report = failure.stdout
}

const findings = []
for (const file of JSON.parse(report)) {
  for (const message of file.messages) {
    findings.push({
      file: path.relative(ROOT, file.filePath),
      line: message.line ?? 0,
      severity: message.severity === 2 ? 'error' : 'warn',
      rule: message.ruleId ?? '(parse)',
      message: message.message,
    })
  }
}

const review = findings.filter((finding) => finding.rule.startsWith('obsidianmd/'))
const other = findings.length - review.length
const errors = review.filter((finding) => finding.severity === 'error')

for (const finding of errors) {
  console.log(`error  ${finding.rule}\n       ${finding.file}:${finding.line}\n       ${finding.message}`)
}
for (const finding of review.filter((item) => item.severity === 'warn')) {
  console.log(`warn   ${finding.rule}  ${finding.file}:${finding.line}`)
}

const warnings = review.length - errors.length
console.log(
  `\nreview: ${errors.length} error(s), ${warnings} warning(s) from obsidianmd rules` +
    (other === 0 ? '' : `; ${other} stricter rule hit(s) outside the review's rule set`),
)

process.exit(errors.length === 0 ? 0 : 1)
