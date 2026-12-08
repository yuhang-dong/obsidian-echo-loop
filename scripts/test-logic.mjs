#!/usr/bin/env node
// Bundles every src/**/*.test.ts with esbuild (the same resolver as the plugin)
// and runs it with Node's built-in test runner.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import esbuild from 'esbuild'

const SRC = path.resolve('src')
const OUT = path.resolve('.tmp/tests')

function walk(dir) {
  const files = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...walk(full))
    else if (entry.name.endsWith('.test.ts')) files.push(full)
  }
  return files
}

const tests = walk(SRC)
if (tests.length === 0) {
  console.error('error: no src/**/*.test.ts files found')
  process.exit(1)
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

for (const file of tests) {
  const outfile = path.join(OUT, file.slice(SRC.length + 1).replace(/[\\/]/g, '-').replace(/\.ts$/, '.mjs'))
  await esbuild.build({
    entryPoints: [file],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    outfile,
    external: ['node:*'],
    // AI SDK (via @vercel/oidc) uses CommonJS `require` for Node builtins in
    // its Node entry; give the ESM bundle a real `require` instead of failing.
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module'\nconst require = __createRequire(import.meta.url)",
    },
    logLevel: 'silent',
  })
  execFileSync(process.execPath, [outfile], { stdio: 'inherit' })
}

console.log(`logic tests passed (${tests.length} files)`)
