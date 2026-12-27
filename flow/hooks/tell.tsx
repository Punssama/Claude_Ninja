// Words from this window to Claude in another: `/tell 2 run the tests`. They go the way Claude Code sends
// messages between sessions, so the other Claude reads them as another session's, within its own permissions.
import type { On } from 'claude-code'

import { nameOf } from './hall/clans'
import { openNow } from './hall/guests'

export const TELL = { name: 'tell', argumentHint: '<window number> <message>', description: 'Send a message to Claude in another window, by the number its ninja wears in the dojo', immediate: true } as const

export function tell(on: On): void {
  on('command.run', { command: 'tell' }, async ($, e) => {
    const say = (text: string) => ({ text, isTextDisplayOnly: true as const })
    // it speaks for the person, so only what they typed themselves is carried
    if (e.origin?.kind !== 'composer' && e.origin?.kind !== 'bridge') return say('/tell is for you to type.')
    const { own, sessions, numbers } = await openNow($)
    const open = () => [...sessions]
      .sort((a, b) => (numbers.get(a.id) ?? 0) - (numbers.get(b.id) ?? 0))
      .map(s => `  ${numbers.get(s.id)}  ${nameOf(s)}${s.id === own ? '  (this window)' : ''}`)
      .join('\n')
    const asked = /^\s*(\d{1,2})\s+([\s\S]*\S)\s*$/.exec(e.args)
    if (asked === null) return say(`Open windows:\n${open()}\nSend with /tell <number> <message>.`)
    const [, digits = '', message = ''] = asked
    const to = sessions.find(s => numbers.get(s.id) === Number(digits))
    if (to === undefined) return say(`There is no window ${digits}. Open windows:\n${open()}`)
    if (to.id === own) return say(`${digits} is this window: just type it.`)
    if (message.startsWith('/')) return say('A command only runs in the window it is typed in: /tell carries words to its Claude.')
    const sent = await $.session.send({ to: { sessionId: to.id }, text: message }).catch((error: unknown) => ({ isDelivered: false as const, reason: String(error) }))
    const words = message.replace(/\s+/g, ' ')
    const quoted = words.length > 60 ? `${words.slice(0, 59)}…` : words
    return say(sent.isDelivered ? `Sent to ${digits} ${nameOf(to)}: “${quoted}”. It answers there, and may write back to you here.` : `Not sent to ${digits} ${nameOf(to)}: ${sent.reason}`)
  })
}
