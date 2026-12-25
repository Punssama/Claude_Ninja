// The `dojo` command: the training hall on its own, outside Claude Code. It draws with the mod's own hall,
// which is TypeScript. Node takes the types off as it loads it; a Node built without that (some Linux
// distributions) has it compiled by the TypeScript of the system instead. What that compiles is kept
// under ~/.cache/flow-dojo, so only a changed file costs time again.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import * as nodeModule from 'node:module'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const { createRequire, registerHooks, stripTypeScriptTypes } = nodeModule
if (typeof registerHooks !== 'function') {
  console.error(`dojo needs Node.js 22.15 or newer; this is ${process.version}`)
  process.exit(1)
}
// Node says once that taking types off is new: nothing the person can do anything about
process.removeAllListeners('warning')

const CACHE = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'flow-dojo')
let ts
function transpiled(source) {
  const file = join(CACHE, `${createHash('sha256').update(source).digest('hex')}.js`)
  try { return readFileSync(file, 'utf8') } catch { /* not compiled yet */ }
  ts ??= createRequire(import.meta.url)('typescript')
  const made = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
  try { mkdirSync(CACHE, { recursive: true }); writeFileSync(file, made) } catch { /* it is only a cache */ }
  return made
}
function compiled(source) {
  try { if (stripTypeScriptTypes) return stripTypeScriptTypes(source) } catch (error) { if (error?.code !== 'ERR_NO_TYPESCRIPT') throw error }
  return transpiled(source)
}
registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith('.') && !/\.[cm]?[jt]s$/.test(spec)) {
      const file = new URL(`${spec}.ts`, context.parentURL)
      if (existsSync(file)) return next(file.href, context)
    }
    return next(spec, context)
  },
  load(url, context, next) {
    if (!url.endsWith('.ts')) return next(url, context)
    return { format: 'module', source: compiled(readFileSync(fileURLToPath(url), 'utf8')), shortCircuit: true }
  },
})
// Claude Code's runtime has this; Node 22 does not yet
Uint8Array.prototype.toBase64 ??= function () { return Buffer.from(this.buffer, this.byteOffset, this.byteLength).toString('base64') }

try {
  await import('./main.ts')
} catch (error) {
  if (error?.code === 'MODULE_NOT_FOUND' && String(error.message).includes("'typescript'")) console.error('This Node cannot read TypeScript by itself. Install it: sudo apt install node-typescript (or npm install -g typescript and set NODE_PATH), or use Node from nodejs.org')
  else console.error(error)
  process.exit(1)
}
