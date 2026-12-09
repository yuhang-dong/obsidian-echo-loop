// Config for `npm run review`. It is copied into .tools/review on first run
// because ESLint resolves plugins relative to the config file, and the Obsidian
// review plugin cannot share the plugin's own node_modules: the plugin builds
// with TypeScript 7 (native, no JS API) and typescript-eslint 8 needs 5 or 6.
import { defineConfig, globalIgnores } from 'eslint/config'
import obsidianmd from 'eslint-plugin-obsidianmd'

export default defineConfig([
  globalIgnores([
    '**/node_modules/**',
    '.tools',
    '.tmp',
    '.preview',
    '.release',
    '.smoke',
    'main.js',
    'styles.css',
    'esbuild.config.mjs',
    'version-bump.mjs',
    'scripts',
    'playground',
  ]),
  ...obsidianmd.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['eslint.config.*'],
        },
      },
    },
  },
])
