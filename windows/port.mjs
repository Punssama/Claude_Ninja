// The Windows part of the mod. Nothing of it lies in flow/, which is what Linux and macOS get: here are only
// the files that are new on Windows or other than there, and they are laid over a copy of flow/.
//
//   node windows/port.mjs merge <folder>   lays them over <folder>, a copy of flow/ (install.ps1 does this)
//   node windows/port.mjs check            says which of them no longer fit the flow/ of this repository
//   node windows/port.mjs update           writes down that they fit it, once the changes were taken over
//
// base.json holds what each file of flow/ was that has another version here. Where one has changed since, the
// two may not fit together any more: then nothing is laid over, and Windows gets the mod as Linux has it.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const own = join(here, 'flow'), base = join(here, 'base.json')
const [action, folder = ''] = process.argv.slice(2)

const files = readdirSync(own, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile())
  .map(entry => relative(own, join(entry.parentPath, entry.name)).split(sep).join('/')).sort()
/** The same whichever way git ends the lines; null where there is no such file. */
const sum = path => (!existsSync(path) ? null
  : createHash('sha256').update(readFileSync(path, 'utf8').replaceAll('\r\n', '\n')).digest('hex'))
const sums = of => Object.fromEntries(files.map(file => [file, sum(join(of, file))]))
const changed = of => {
  const known = JSON.parse(readFileSync(base, 'utf8')), now = sums(of)
  return files.filter(file => now[file] !== known[file])
}
const flow = join(here, '..', 'flow')

if (action === 'merge' && existsSync(join(folder, 'hooks'))) {
  const others = changed(folder)
  if (others.length > 0) {
    // not on stderr: the install goes on without it
    console.log(`! the Windows part does not fit this version yet and was left out: ${others.join(', ')}`)
    process.exit(3)
  }
  cpSync(own, folder, { recursive: true })
} else if (action === 'check') {
  const others = changed(flow)
  for (const file of others) console.error(`! flow/${file} has changed: take that over into windows/flow/${file}`)
  if (others.length > 0) process.exit(3)
  console.log(`the Windows part fits flow/ (${files.length} files)`)
} else if (action === 'update') {
  writeFileSync(base, `${JSON.stringify(sums(flow), null, 2)}\n`)
  console.log(`windows/base.json is of this flow/ now (${files.length} files)`)
} else {
  console.error('usage: node windows/port.mjs merge <a copy of flow/> | check | update')
  process.exit(1)
}
