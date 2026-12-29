// What the `dojo` command on its own is told, of the mod as Linux has it and as Windows does.
// `claude plugin test` cannot load it, for it reads files by itself. Run it with
//   node --test windows/feed.test.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const room = mkdtempSync(join(tmpdir(), 'flow-feed-'))
after(() => rmSync(room, { recursive: true, force: true }))
registerHooks({
  resolve(spec, context, next) {
    const file = spec.startsWith('.') ? new URL(`${spec}.ts`, context.parentURL) : null
    return next(file !== null && existsSync(file) ? file.href : spec, context)
  },
})

const config = join(room, 'config'), store = join(config, 'plugins', 'store')
mkdirSync(join(config, 'sessions'), { recursive: true })
mkdirSync(store, { recursive: true })
const session = {
  pid: process.pid, sessionId: 'one', cwd: '/work', startedAt: 5, kind: 'interactive',
}
writeFileSync(join(config, 'sessions', `${process.pid}.json`), JSON.stringify(session))
// the windows with the numbers 1 to 3 were closed before
const plates = { [`${process.pid} 5`]: { number: 4, at: Date.now() } }
writeFileSync(join(store, 'flow_test.json'), JSON.stringify({ plates }))
process.env.CLAUDE_CONFIG_DIR = config

const isTyped = Boolean(process.features.typescript)
for (const system of ['linux', 'windows']) {
  const title = `on ${system} the dojo command gives a session the number that the windows go by`
  test(title, { skip: !isTyped && 'this Node does not read TypeScript' }, async () => {
    const mod = join(room, system)
    cpSync(join(here, '..', 'flow'), mod, { recursive: true })
    if (system === 'windows') {
      const { status } = spawnSync(process.execPath, [join(here, 'port.mjs'), 'merge', mod])
      assert.equal(status, 0, 'the Windows part does not fit')
    }
    const { clans } = await import(pathToFileURL(join(mod, 'viewer', 'feed.ts')).href)
    assert.deepEqual((await clans(Date.now())).map(({ id, number }) => [id, number]), [['one', 4]])
  })
}
