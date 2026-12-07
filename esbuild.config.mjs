import esbuild from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const vault = process.env.VAULT
const target = vault === undefined ? null : path.join(vault, '.obsidian/plugins/english-learning')
const FILES = ['manifest.json', 'main.js', 'styles.css']

/**
 * With VAULT set, every successful build is copied into that vault and the
 * `.hotreload` marker is written, so pjeby/hot-reload reloads the plugin.
 */
const deployToVault = {
  name: 'deploy-to-vault',
  setup(build) {
    build.onEnd((result) => {
      if (target === null || result.errors.length > 0) return
      fs.mkdirSync(target, { recursive: true })
      for (const file of FILES) fs.copyFileSync(file, path.join(target, file))
      fs.writeFileSync(path.join(target, '.hotreload'), '')
      console.log(`[deploy] ${target}`)
    })
  },
}

const production = process.argv[2] === 'production'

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
  plugins: [deployToVault],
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
