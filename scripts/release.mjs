#!/usr/bin/env node
// Package the pilot build into .release/. Run `npm run release`, which checks,
// builds, then calls this script. Fails on version drift or a debug bundle.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const ROOT = process.cwd()
const FILES = ['manifest.json', 'main.js', 'styles.css']
const GUIDE = 'docs/pilot/README.md'
const LICENSE = 'LICENSE'
const MIN_APP_VERSION = [1, 7, 2] // workspace.revealLeaf

function fail(message) {
  console.error(`error: ${message}`)
  process.exit(1)
}

function atLeast(version, floor) {
  const parts = String(version).split('.').map((part) => Number.parseInt(part, 10))
  if (parts.some((part) => Number.isNaN(part))) return false
  for (let index = 0; index < floor.length; index += 1) {
    const value = parts[index] ?? 0
    if (value !== floor[index]) return value > floor[index]
  }
  return true
}

const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const manifest = JSON.parse(readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'))
const lock = JSON.parse(readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'))
const versions = JSON.parse(readFileSync(path.join(ROOT, 'versions.json'), 'utf8'))

if (pkg.version !== manifest.version) {
  fail(`package.json (${pkg.version}) and manifest.json (${manifest.version}) disagree`)
}
if (lock.version !== manifest.version || lock.packages?.['']?.version !== manifest.version) {
  fail('package-lock.json version is out of sync; run npm install --package-lock-only')
}
if (versions[manifest.version] !== manifest.minAppVersion) {
  fail(`versions.json has no ${manifest.version} -> ${manifest.minAppVersion} entry`)
}
if (!/^[a-z][a-z0-9-]*$/.test(manifest.id)) fail(`invalid plugin id: ${manifest.id}`)
if (manifest.id.includes('obsidian') || manifest.id.endsWith('plugin')) {
  fail(`plugin id violates Obsidian rules: ${manifest.id}`)
}
if (manifest.isDesktopOnly !== false) fail('isDesktopOnly must stay false for mobile')
if (typeof manifest.minAppVersion !== 'string' || manifest.minAppVersion === '') {
  fail('manifest.minAppVersion is missing')
}
if (!atLeast(manifest.minAppVersion, MIN_APP_VERSION)) {
  fail(`manifest.minAppVersion must be at least ${MIN_APP_VERSION.join('.')} for revealLeaf`)
}

for (const file of FILES) {
  const full = path.join(ROOT, file)
  if (!existsSync(full) || statSync(full).size === 0) {
    fail(`${file} is missing or empty; run npm run build first`)
  }
}
if (!existsSync(path.join(ROOT, LICENSE))) fail(`${LICENSE} is missing`)
if (!existsSync(path.join(ROOT, GUIDE))) fail(`${GUIDE} is missing`)
const guide = readFileSync(path.join(ROOT, GUIDE), 'utf8')
if (!guide.includes(`版本 **${manifest.version}**`)) {
  fail(`${GUIDE} does not name version ${manifest.version}`)
}

const bundle = readFileSync(path.join(ROOT, 'main.js'), 'utf8')
if (bundle.includes('sourceMappingURL=')) fail('main.js has a source map; package a production build')

const releaseRoot = path.join(ROOT, '.release')
const folder = `${manifest.id}-${manifest.version}`
const stage = path.join(releaseRoot, folder)
const zip = path.join(releaseRoot, `${folder}.zip`)

rmSync(stage, { recursive: true, force: true })
rmSync(zip, { force: true })
mkdirSync(stage, { recursive: true })
for (const file of FILES) copyFileSync(path.join(ROOT, file), path.join(stage, file))
copyFileSync(path.join(ROOT, LICENSE), path.join(stage, LICENSE))
copyFileSync(path.join(ROOT, GUIDE), path.join(stage, 'PILOT-README.md'))

try {
  execFileSync('zip', ['-q', '-X', zip, ...FILES, LICENSE, 'PILOT-README.md'], { cwd: stage })
} catch (error) {
  fail(`zip failed: ${error instanceof Error ? error.message : String(error)}`)
}

const copiedGuide = path.join(releaseRoot, 'PILOT-README.md')
copyFileSync(path.join(ROOT, GUIDE), copiedGuide)
const sha256 = createHash('sha256').update(readFileSync(zip)).digest('hex')
writeFileSync(path.join(releaseRoot, 'SHA256SUMS.txt'), `${sha256}  ${folder}.zip\n`)

const mb = (statSync(zip).size / 1024 / 1024).toFixed(1)
console.log(`Pilot build ready: ${manifest.version}`)
console.log(`  zip     .release/${folder}.zip (${mb} MB)`)
console.log(`  guide   .release/PILOT-README.md`)
console.log(`  sha256  ${sha256}`)
console.log(`  tag     ${manifest.version} (or v${manifest.version})`)
console.log(`\nInstall: unzip into <vault>/.obsidian/plugins/${manifest.id}/`)
