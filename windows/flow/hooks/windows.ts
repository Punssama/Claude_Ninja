// What is asked of Windows in its own words, where Linux and macOS have `ps`, `kill` and /proc.
// Nothing here touches the engine, so that it can be tried by itself on any system.

/** Every process and its memory. It comes with Windows, and answers in a fifth of a second. */
export const TASKS = ['tasklist', '/FO', 'CSV', '/NH'] as const

/** The processes that may be a Claude, and the memory each holds in KB, out of what TASKS says. */
export function tasksIn(out: string): Map<number, number> {
  const found = new Map<number, number>()
  for (const line of out.split('\n')) {
    const parts = [...line.matchAll(/"([^"]*)"/g)].map(m => m[1] ?? '')
    const [name = '', pid = '', , , memory = ''] = parts
    if (!/^(?:claude|node|bun)\b.*\.exe$/i.test(name) || !/^\d+$/.test(pid)) continue
    // "312,456 K", "312.456 K": as the country has it
    found.set(Number(pid), Number(memory.replace(/\D/g, '')))
  }
  return found
}

/**
 * The command that opens a background session: a tab in the window of Windows Terminal that was used
 * last. The words of Linux for it need more than the `sh` that Git may have brought along, and say that
 * all is well where nothing was opened.
 */
export const attachingOn = (job: string, cwd: string): string[] | null =>
  /^[A-Za-z0-9][\w-]*$/.test(job)
    // to Windows Terminal a semicolon is the end of a command
    ? ['wt.exe', '-w', '0', 'new-tab', '-d', cwd.replaceAll(';', '\\;'), 'claude', 'attach', job]
    : null

const TERMINAL = 'Microsoft.WindowsTerminal_8wekyb3d8bbwe!App' // whose notifications these are
const NOTIFIER = [
  // the words come as the program's input, in no language that they could be a part of
  '$u = New-Object Text.UTF8Encoding $false',
  '$d = (New-Object IO.StreamReader([Console]::OpenStandardInput(), $u)).ReadToEnd() | ConvertFrom-Json',
  '$m = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications,'
    + ' ContentType = WindowsRuntime]',
]
/** Only the PowerShell that comes with Windows reaches its notifications. It is given a `Toast`. */
const inWindows = (...lines: string[]): string[] => [
  'powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',
  ["$ErrorActionPreference = 'Stop'", ...NOTIFIER, ...lines].join('; '),
]
/** One notification for each `tag`: a later one takes its place. */
export type Toast = { tag: string; title: string; body: string }
export const TOASTING = inWindows(
  '$x = $m::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)',
  "$t = $x.GetElementsByTagName('text')",
  '[void]$t.Item(0).AppendChild($x.CreateTextNode($d.title))',
  '[void]$t.Item(1).AppendChild($x.CreateTextNode($d.body))',
  '$n = New-Object Windows.UI.Notifications.ToastNotification $x',
  "$n.Tag = $d.tag; $n.Group = 'ninja'",
  `$m::CreateToastNotifier('${TERMINAL}').Show($n)`,
)
export const UNTOASTING = inWindows(`$m::History.Remove($d.tag, 'ninja', '${TERMINAL}')`)

const CONSOLE = [
  'bool FreeConsole()', 'bool AttachConsole(uint p)', 'bool SetConsoleCtrlHandler(IntPtr h, bool on)',
  'bool GenerateConsoleCtrlEvent(uint e, uint g)',
].map(call => `[DllImport(~kernel32.dll~)] public static extern ${call};`).join(' ')

/**
 * The command that ends this process: 3 where the number is somebody else's by now. Windows has no
 * TERM. What Claude Code hears instead is Ctrl+C from its own console, upon which it tidies up as it
 * does for /exit; only if it is still there after that is it ended by force. `began` is as Claude
 * Code notes it: the FILETIME of its start.
 */
export function endingOn(pid: number, began: string): string[] {
  const isSame = /^\d+$/.test(began)
    ? `$p.StartTime.ToFileTimeUtc() -eq ${began}` : "$p.ProcessName -eq 'claude'"
  return ['pwsh', '-NoProfile', '-NonInteractive', '-Command', [
    `$p = Get-Process -Id ${pid} -ErrorAction SilentlyContinue`,
    `if (-not $p -or -not (${isSame})) { exit 3 }`,
    // no double quotes in here: they would have to survive two ways of quoting
    `$c = '${CONSOLE}'.Replace('~', [string][char]34)`,
    'Add-Type -Namespace Flow -Name Con -MemberDefinition $c',
    '[void][Flow.Con]::FreeConsole()',
    `if ([Flow.Con]::AttachConsole(${pid})) {`
      + ' [void][Flow.Con]::SetConsoleCtrlHandler([IntPtr]::Zero, $true);'
      + ' [void][Flow.Con]::GenerateConsoleCtrlEvent(0, 0); [void]$p.WaitForExit(4000) }',
    `if (-not $p.HasExited) { Stop-Process -Id ${pid} -Force -ErrorAction Stop }`,
    'exit 0',
  ].join('; ')]
}
