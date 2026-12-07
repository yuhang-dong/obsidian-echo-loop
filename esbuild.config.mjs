import esbuild from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const production = process.argv[2] === 'production'
const vault = process.env.VAULT
const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'))
const target = vault === undefined ? null : path.join(vault, '.obsidian/plugins', manifest.id)
const FILES = ['manifest.json', 'main.js', 'styles.css']

/**
 * esbuild extracts the imported CSS into `main.css`; Obsidian only loads
 * `styles.css`, so every build also writes that name. With VAULT set the three
 * release files are copied into the vault and the `.hotreload` marker is
 * written for pjeby/hot-reload.
 */
/** Workers are embedded as strings and spawned from a Blob URL at runtime. */
async function bundleWorker(entry) {
  const result = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    target: ['es2022'],
    minify: production,
    logLevel: 'silent',
  })
  if (result.errors.length > 0) throw new Error(`worker build failed: ${entry}: ${result.errors[0].text}`)
  return result.outputFiles[0].text
}

const asrWorker = await bundleWorker('src/workers/asr.worker.ts')
const ttsWorker = await bundleWorker('src/workers/tts.worker.ts')

const afterBuild = {
  name: 'after-build',
  setup(build) {
    build.onEnd((result) => {
      if (result.errors.length > 0) return
      if (fs.existsSync('main.css')) fs.copyFileSync('main.css', 'styles.css')
      if (target === null) return
      fs.mkdirSync(target, { recursive: true })
      for (const file of FILES) fs.copyFileSync(file, path.join(target, file))
      fs.writeFileSync(path.join(target, '.hotreload'), '')
      console.log(`[deploy] ${target}`)
    })
  },
}

const context = await esbuild.context({
  entryPoints: ['src/main.ts'],
  bundle: true,
  external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*'],
  format: 'cjs',
  target: 'es2020',
  jsx: 'automatic',
  logLevel: 'info',
  sourcemap: production ? false : 'inline',
  minify: production,
  treeShaking: true,
  outfile: 'main.js',
  plugins: [afterBuild],
  define: {
    'process.env.NODE_ENV': JSON.stringify(production ? 'production' : 'development'),
    __ASR_WORKER__: JSON.stringify(asrWorker),
    __TTS_WORKER__: JSON.stringify(ttsWorker),
  },
})

if (production) {
  await context.rebuild()
  await context.dispose()
} else {
  await context.watch()
}
