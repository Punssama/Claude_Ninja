// How the session of a ninja that was carried out of the door is ended. A background session is stopped by
// `claude stop`, which keeps its talk. One in a window of its own is asked to end (TERM), and only once it is
// sure that the number is still its own: the numbers of processes are given out anew.
import { endingOn } from '../windows'
import type { Session } from './watch'

// $1 is the process, $2 when it began as Claude Code noted it; 3 where the number is somebody else's by now
export const END = [
  'pid=$1 began=$2',
  'if [ -n "$began" ] && [ -r "/proc/$pid/stat" ]; then',
  '  read -r line < "/proc/$pid/stat"; set -- ${line##*) }; [ "${20}" = "$began" ] || exit 3',
  'else',
  '  case "$(ps -o command= -p "$pid")" in *claude*) ;; *) exit 3 ;; esac',
  'fi',
  'kill -TERM "$pid"',
].join('\n')

/** The command that ends this session, or none where there is nothing sure to go by. */
export function stopping(
  { pid, isBackground, job, procStart }: Session, isWindows = false,
): string[] | null {
  if (isBackground && /^[A-Za-z0-9][\w-]*$/.test(job)) return ['claude', 'stop', job]
  if (!Number.isInteger(pid) || pid <= 1) return null
  if (isWindows) return endingOn(pid, procStart)
  return ['sh', '-c', END, 'sh', String(pid), /^\d+$/.test(procStart) ? procStart : '']
}
