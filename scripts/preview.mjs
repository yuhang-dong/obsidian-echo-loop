#!/usr/bin/env node
// Renders playground/index.html with the real styles.css and Obsidian's button
// preflight, so visual changes can be reviewed without opening Obsidian.
//
//   npm run preview
//   npm run preview -- --theme dark --width 390 --height 1400
//   npm run preview -- --no-build --out .preview/practice.png
//
// Chrome headless clamps its window to 500px wide on macOS, so the page is
// mounted inside an iframe of exactly --width: the iframe viewport is what
// media queries see, independent of the outer window.
import { execFileSync, execSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)

function option(name, fallback) {
  const index = args.indexOf(name)
  return index === -1 ? fallback : (args[index + 1] ?? fallback)
}

const theme = option('--theme', 'light')
if (theme !== 'light' && theme !== 'dark') {
  console.error('error: --theme must be light or dark')
  process.exit(2)
}

const width = Number(option('--width', '900'))
const height = Number(option('--height', '1700'))
const out = path.resolve(ROOT, option('--out', `.preview/preview-${theme}.png`))
const only = option('--only', '')
const chrome =
  process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

if (!existsSync(chrome)) {
  console.error(`error: Chrome not found at ${chrome}; set CHROME=/path/to/chrome`)
  process.exit(1)
}

if (!args.includes('--no-build')) {
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' })
}

const framePath = path.join(ROOT, '.preview/frame.html')
const background = theme === 'dark' ? '#1e1e20' : '#ffffff'
const query = `theme=${theme}${only === '' ? '' : `&only=${encodeURIComponent(only)}`}`
const frame = `<!doctype html>
<html><head><meta charset="utf-8"><style>
html,body{margin:0;background:${background}}
iframe{display:block;width:${width}px;height:${height}px;border:0}
</style></head>
<body><iframe src="../playground/index.html?${query}"></iframe></body></html>`

mkdirSync(path.dirname(out), { recursive: true })
mkdirSync(path.join(ROOT, '.preview/chrome'), { recursive: true })
writeFileSync(framePath, frame)

execFileSync(
  chrome,
  [
    '--headless',
    '--no-sandbox',
    '--disable-gpu',
    '--hide-scrollbars',
    `--user-data-dir=${path.join(ROOT, '.preview/chrome')}`,
    `--window-size=${Math.max(width, 500)},${height}`,
    `--screenshot=${out}`,
    pathToFileURL(framePath).href,
  ],
  { stdio: 'ignore', timeout: 30_000 },
)

console.log(`preview → ${path.relative(ROOT, out)} (viewport ${width}×${height}, ${theme})`)
