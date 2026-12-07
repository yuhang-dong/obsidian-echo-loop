import esbuild from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const production = process.argv[2] === 'production'
const vault = process.env.VAULT
const target = vault === undefined ? null : path.join(vault, '.obsidian/plugins/english-learning')
const FILES = ['manifest.json', 'main.js', 'styles.css']

/**
 * esbuild extracts the imported CSS into `main.css`; Obsidian only loads
 * `styles.css`, so every build also writes that name. With VAULT set the three
 * release files are copied into the vault and the `.hotreload` marker is
 * written for pjeby/hot-reload.
 */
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
  },
})

if (production) {
  await context.rebuild()
  await context.dispose()
} else {
  await context.watch()
}
