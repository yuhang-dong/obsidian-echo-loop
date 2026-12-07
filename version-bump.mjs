import { readFileSync, writeFileSync } from 'node:fs'

const targetVersion = process.env.npm_package_version
if (targetVersion === undefined || targetVersion === '') {
  console.error('error: run this script through npm version')
  process.exit(1)
}

const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'))
const versions = JSON.parse(readFileSync('versions.json', 'utf8'))
const guidePath = 'docs/pilot/README.md'
const guide = readFileSync(guidePath, 'utf8')
const nextGuide = guide.replace(/版本 \*\*[^*]+\*\*/, `版本 **${targetVersion}**`)
if (nextGuide === guide) {
  console.error('error: could not update the pilot guide version')
  process.exit(1)
}

const { minAppVersion } = manifest
manifest.version = targetVersion
if (!(targetVersion in versions)) versions[targetVersion] = minAppVersion

writeFileSync('manifest.json', `${JSON.stringify(manifest, null, 2)}\n`)
writeFileSync('versions.json', `${JSON.stringify(versions, null, 2)}\n`)
writeFileSync(guidePath, nextGuide)
