// The part of the installers that edits Claude Code's settings.json, the same on every system. What was
// there before is written down, so that uninstalling puts it back.
//
//   node settings.mjs install   <claude dir> [theme] [dashboard]
//   node settings.mjs uninstall <claude dir>
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [action, dir, ...wanted] = process.argv.slice(2)
if (!['install', 'uninstall'].includes(action) || !dir) {
  console.error('usage: node settings.mjs install|uninstall <claude dir> [theme] [dashboard]')
  process.exit(1)
}

const extras = fileURLToPath(new URL('../extras/', import.meta.url))
const file = join(dir, 'settings.json')
const kept = join(dir, 'claude-ninja')
const record = join(kept, 'before.json')
const script = join(dir, 'statusline.cjs')
const colors = join(dir, 'themes', 'samurai.json')
const THEME = 'custom:samurai'
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const backup = join(kept, 'backup', stamp)

function read(path) {
  if (!existsSync(path)) return {}
  const text = readFileSync(path, 'utf8').replace(/^﻿/, '')
  return text.trim() === '' ? {} : JSON.parse(text)
}
/** Written beside it first, so that a broken write leaves the old file whole. */
function write(path, value) {
  writeFileSync(`${path}.ninja-tmp`, `${JSON.stringify(value, null, 2)}\n`)
  renameSync(`${path}.ninja-tmp`, path)
}
function saveCopy(path, name) {
  if (!existsSync(path)) return
  mkdirSync(backup, { recursive: true })
  copyFileSync(path, join(backup, name))
}

let settings, before
try { settings = read(file); before = read(record) } catch (error) {
  console.error(`! ${file} (or ${record}) is not valid JSON, so it was left as it is: ${error.message}`)
  process.exit(2)
}
const was = JSON.stringify(settings)

/** A status line that runs the script this installer puts in place. */
const isOurs = line => {
  const command = typeof line?.command === 'string' ? line.command.replaceAll('\\', '/') : ''
  return command.includes(script.replaceAll('\\', '/')) || /(?:~|\$HOME|\$\{HOME\}|%USERPROFILE%)\/\.claude\/statusline\.cjs/.test(command)
}
// a dashboard of ours that was set up by hand is not something of the person's to go back to: its script goes
if (isOurs(before.statusLine)) before.statusLine = null
/** Our script knows how to draw itself again for another width; somebody else's of the same name does not. */
const isOurScript = path => existsSync(path) && readFileSync(path, 'utf8').includes("process.argv[2] === '--redraw'")

mkdirSync(kept, { recursive: true })

if (action === 'install') {
  if (wanted.includes('theme')) {
    mkdirSync(join(dir, 'themes'), { recursive: true })
    saveCopy(colors, 'samurai.json')
    copyFileSync(join(extras, 'samurai.json'), colors)
    if (settings.theme !== THEME) {
      if (!('theme' in before)) before.theme = settings.theme ?? null
      settings.theme = THEME
    }
    console.log('+ Samurai colors')
  }
  if (wanted.includes('dashboard')) {
    if (settings.statusLine && !isOurs(settings.statusLine)) console.log(`- dashboard left out: you already have a status line (${settings.statusLine.command ?? 'yours'})`)
    else if (existsSync(script) && !isOurScript(script)) console.log(`- dashboard left out: ${script} is another script of yours`)
    else {
      saveCopy(script, 'statusline.cjs')
      copyFileSync(join(extras, 'statusline.cjs'), script)
      if (!('statusLine' in before)) before.statusLine = null // none, or ours
      settings.statusLine = { type: 'command', command: `node "${script.replaceAll('\\', '/')}"`, refreshInterval: 2 }
      console.log('+ dashboard under the prompt')
    }
  }
} else {
  const restore = key => {
    if (before[key] === null || before[key] === undefined) delete settings[key]
    else settings[key] = before[key]
  }
  if (isOurs(settings.statusLine)) restore('statusLine')
  if (settings.theme === THEME) restore('theme')
  // our own files go to the backup, not away
  for (const [path, name, isMine] of [[script, 'statusline.cjs', isOurScript(script) && !isOurs(settings.statusLine)], [colors, 'samurai.json', existsSync(colors) && settings.theme !== THEME]]) {
    if (!isMine) continue
    saveCopy(path, name)
    rmSync(path)
  }
  console.log('+ settings.json put back as it was')
}

if (JSON.stringify(settings) !== was) {
  saveCopy(file, 'settings.json')
  write(file, settings)
}
if (action === 'install') write(record, before)
else rmSync(record, { force: true })
