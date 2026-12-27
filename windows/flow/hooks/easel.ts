// The hall's pictures inside Claude Code where the terminal is Windows Terminal. It shows sixels, but
// Claude Code sends pictures only by the kitty protocol, and what a mod draws goes through Claude
// Code. So a helper joins the same console and paints the sixels itself, over cells the mod has left
// for it.
//
// Nothing else on the screen may suffer from that, so the cells themselves say whose they are. The
// mod fills the hall's place with a letter nobody else uses and nobody sees (`BLANK`). The helper
// reads the screen, and paints a tile only where each of its cells holds that letter or what the
// helper itself left there. Whatever Claude Code writes over the hall, a notice, a question or the
// chat, is so never painted over; and once it has gone, `BLANK` stands there again, and says what to
// paint anew.
import type { EngineInterface } from 'claude-code'

import type { Plate } from './dojo/hall'
import { widthOf } from './dojo/page'
import type { Show } from './hall/show'

export const BLANK = '\u2800'
/** The pixels Windows Terminal counts to a cell for a sixel, whatever its font. */
export const SIXEL_CELL = { width: 10, height: 20 }

// Compiled by PowerShell 7 as the helper starts. Reads lines: `S number columns rows` a new
// scene, `T key x y columns rows sixel` a tile of it, `W` and the words that lie on it.
const SOURCE = String.raw`
using System; using System.Collections.Generic; using System.Diagnostics; using System.IO;
using System.Runtime.InteropServices; using System.Text; using System.Threading;
namespace Flow { public static class Easel {
  [StructLayout(LayoutKind.Sequential)] struct Spot { public short X, Y; }
  [StructLayout(LayoutKind.Sequential)] struct Rect { public short L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct Info { public Spot Size, Cursor; public ushort Look;
    public Rect Window; public Spot Most; }
  [StructLayout(LayoutKind.Sequential)] struct Cell { public ushort Letter, Look; }
  [DllImport("kernel32.dll")] static extern bool FreeConsole();
  [DllImport("kernel32.dll")] static extern bool AttachConsole(uint process);
  [DllImport("kernel32.dll")] static extern bool SetConsoleCtrlHandler(IntPtr handler, bool isAdded);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
  [DllImport("kernel32.dll")] static extern IntPtr GetConsoleWindow();
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr window, uint which);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,
    out uint process);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr window,
    StringBuilder name, int size);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateFileW(
    string name, uint access, uint share, IntPtr security, uint how, uint flags, IntPtr like);
  [DllImport("kernel32.dll")] static extern bool GetConsoleScreenBufferInfo(IntPtr screen,
    out Info info);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool ReadConsoleOutputW(
    IntPtr screen, [Out] Cell[] cells, Spot size, Spot from, ref Rect part);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool WriteConsoleW(
    IntPtr screen, string text, uint length, out uint written, IntPtr none);

  class Tile { public int X, Y, W, H; public string Art; public bool IsDue; }
  class Words { public int X, Y, W; public string Look, Text; }
  const char Blank = '\u2800', Any = '\0';
  // what is left beneath a picture: another space in each row, so that a screen that has moved is
  // noticed
  const string Marks = "\u00a0\u2002\u2003\u2004\u2005\u2006\u2007";
  static readonly object Lock = new object();
  static readonly AutoResetEvent News = new AutoResetEvent(false);
  static Dictionary<string, Tile> tiles = new Dictionary<string, Tile>();
  static List<Words> words = new List<Words>();
  static int scene, columns, rows, placed, left, top;
  static char[,] own;
  static bool isOver;

  // Sixels are shown by Windows Terminal from 1.22 on. A console it has taken over, as from the start
  // menu, has no word of it in its environment, but its window belongs to it all the same. And a console
  // with a window of its own that was opened from there has that word, and is none.
  static bool IsShown(bool isNamed) {
    uint owner;
    IntPtr console = GetConsoleWindow();
    StringBuilder kind = new StringBuilder(64);
    GetClassNameW(console, kind, kind.Capacity);
    if (kind.ToString() == "ConsoleWindowClass") return false;
    GetWindowThreadProcessId(GetAncestor(console, 3), out owner);
    try {
      Process terminal = Process.GetProcessById((int)owner);
      if (terminal.ProcessName != "WindowsTerminal") return isNamed;
      FileVersionInfo version = terminal.MainModule.FileVersionInfo;
      return version.FileMajorPart > 1 || version.FileMinorPart >= 22;
    } catch { return isNamed; }
  }

  public static void Run(TextReader from, int process, bool isNamed) {
    Stream said = Console.OpenStandardOutput();
    FreeConsole();
    if (!AttachConsole((uint)process) || !IsShown(isNamed)) return;
    SetConsoleCtrlHandler(IntPtr.Zero, true);
    byte[] ready = Encoding.ASCII.GetBytes("ready\n");
    said.Write(ready, 0, ready.Length); said.Flush();
    Process claude = Process.GetProcessById(process);
    Thread ear = new Thread(delegate() { try { Hear(from); } catch { } isOver = true; News.Set(); });
    ear.IsBackground = true; ear.Start();
    while (!isOver && !claude.HasExited) { News.WaitOne(columns > 0 ? 100 : 1000);
      if (columns > 0) lock (Lock) Paint(); }
  }

  static void Hear(TextReader from) {
    string line;
    while ((line = from.ReadLine()) != null) {
      if (line.Length == 0) continue;
      lock (Lock) {
        if (line[0] == 'S') {
          string[] p = line.Split(' ');
          scene = int.Parse(p[1]); columns = int.Parse(p[2]); rows = int.Parse(p[3]);
          tiles = new Dictionary<string, Tile>(); words = new List<Words>();
        } else if (line[0] == 'T') {
          string[] p = line.Split(new char[] { ' ' }, 7);
          tiles[p[1]] = new Tile { X = int.Parse(p[2]), Y = int.Parse(p[3]), W = int.Parse(p[4]),
            H = int.Parse(p[5]), Art = p[6], IsDue = true };
        } else if (line[0] == 'W') {
          foreach (Words old in words) Disturb(old);
          words = new List<Words>();
          foreach (string one in line.Split('\u001f')) {
            if (one == "W") continue;
            string[] p = one.Split(new char[] { ' ' }, 5);
            Words now = new Words { X = int.Parse(p[0]), Y = int.Parse(p[1]), W = int.Parse(p[2]),
              Look = p[3], Text = p[4] };
            words.Add(now); Disturb(now);
          }
        }
      }
      if (from.Peek() < 0 || line[0] != 'S') News.Set();
    }
  }
  static void Disturb(Words on) { foreach (Tile tile in tiles.Values) if (Lies(on,
    tile)) tile.IsDue = true; }
  static bool Lies(Words on, Tile tile) { return on.Y >= tile.Y && on.Y < tile.Y + tile.H &&
    on.X < tile.X + tile.W && on.X + on.W > tile.X; }

  static void Paint() {
    // the screen that is shown now: Claude Code may have changed to another
    IntPtr screen = CreateFileW("CONOUT$", 0xC0000000, 3, IntPtr.Zero, 3, 0, IntPtr.Zero);
    try {
      Info info;
      if (!GetConsoleScreenBufferInfo(screen, out info)) return;
      Rect part = info.Window;
      int wide = part.R - part.L + 1, high = part.B - part.T + 1;
      Cell[] seen = new Cell[wide * high];
      if (!ReadConsoleOutputW(screen, seen, new Spot { X = (short)wide, Y = (short)high },
        new Spot(), ref part)) return;
      if (placed != scene && !Find(seen, wide, high)) return;
      if (left + columns > wide || top + rows > high) return;
      StringBuilder art = new StringBuilder();
      List<Tile> drawn = new List<Tile>();
      foreach (Tile tile in tiles.Values) {
        bool isTorn = false, isTaken = false;
        for (int y = tile.Y; y < tile.Y + tile.H && !isTaken; y++) for (int x = tile.X; x < tile.X +
          tile.W; x++) {
          char letter = (char)seen[(top + y) * wide + left + x].Letter;
          if (letter == Blank) isTorn = true;
          else if (own[y, x] != Any && letter != own[y, x]) { isTaken = true; break; }
        }
        if (isTaken) { tile.IsDue = true; continue; }
        if (!tile.IsDue && !isTorn) continue;
        for (int y = tile.Y; y < tile.Y + tile.H; y++) {
          char mark = Marks[y % Marks.Length];
          Go(art, tile.X, y); art.Append("\u001b[0m").Append(mark, tile.W);
          for (int x = tile.X; x < tile.X + tile.W; x++) own[y, x] = mark;
        }
        Go(art, tile.X, tile.Y); art.Append(tile.Art);
        tile.IsDue = false; drawn.Add(tile);
      }
      if (drawn.Count == 0) return;
      foreach (Words on in words) {
        bool isDue = false, isWhole = true;
        foreach (Tile tile in tiles.Values) if (Lies(on, tile)) {
          if (drawn.Contains(tile)) isDue = true; if (tile.IsDue) isWhole = false; }
        if (!isDue || !isWhole) continue;
        Go(art, on.X, on.Y);
        art.Append("\u001b[0;").Append(on.Look).Append('m').Append(on.Text).Append("\u001b[0m");
        for (int x = on.X; x < on.X + on.W && x < columns; x++) own[on.Y,
          x] = on.Text.Length == on.W ? on.Text[x - on.X] : Any;
      }
      // the cursor and the colors are given back as they were
      string all = "\u001b7" + art + "\u001b8";
      uint written;
      WriteConsoleW(screen, all, (uint)all.Length, out written, IntPtr.Zero);
    } finally { CloseHandle(screen); }
  }
  static void Go(StringBuilder art, int x, int y) { art.Append("\u001b[").Append(top + y +
    1).Append(';').Append(left + x + 1).Append('H'); }

  // Where the place that was left for the hall is: a new scene has all of it filled anew.
  static bool Find(Cell[] seen, int wide, int high) {
    int l = wide, t = high, r = -1, b = -1;
    for (int y = 0; y < high; y++) for (int x = 0; x < wide; x++) if (seen[y * wide +
      x].Letter == Blank) {
      if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
    }
    if (r - l + 1 != columns || b - t + 1 != rows) return false;
    left = l; top = t; placed = scene; own = new char[rows, columns];
    // a mark that is still there is from a scene before, and may be painted over like the rest
    for (int y = 0; y < rows; y++) for (int x = 0; x < columns; x++) {
      char letter = (char)seen[(t + y) * wide + l + x].Letter;
      own[y, x] = Marks.IndexOf(letter) >= 0 ? letter : Blank;
    }
    foreach (Tile tile in tiles.Values) tile.IsDue = true;
    return true;
  }
} }`
const END = '//end'

/**
 * The command of the helper for the console of this process; `isNamed` where the environment names
 * Windows Terminal. What it runs comes after it, as its first lines.
 */
export const helper = (pid: number, isNamed: boolean): string[] => [
  'pwsh', '-NoProfile', '-NonInteractive', '-Command', PRELUDE.concat(
    `[Flow.Easel]::Run($r, ${Math.trunc(pid)}, $${isNamed})`,
  ).join('; '),
]
const PRELUDE = [
  '$u = New-Object Text.UTF8Encoding $false',
  '$r = New-Object IO.StreamReader([Console]::OpenStandardInput(), $u)',
  '$s = New-Object Text.StringBuilder',
  `while (($l = $r.ReadLine()) -cne '${END}') { [void]$s.AppendLine($l) }`,
  'Add-Type -TypeDefinition $s.ToString()',
]

const rgb = (color: string): string =>
  [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)).join(';')
/** A scene as the helper is told of it: the size of its place, and every tile. */
export const sceneLines = (
  number: number, { size: { columns, rows }, tiles }: Pick<Show, 'size' | 'tiles'>,
): string =>
  `S ${number} ${columns} ${rows}\n${tileLines(tiles)}`
export const tileLines = (tiles: readonly Show['tiles'][number][]): string =>
  tiles.map(({ key, column, row, columns, rows, png }) =>
    `T ${key} ${column} ${row} ${columns} ${rows} ${png}\n`).join('')
export const wordLine = (plates: readonly Plate[]): string => `${['W', ...plates.map(plate => {
  const { color, backgroundColor, isBold } = plate
  const look = `${isBold ? '1;' : ''}38;2;${rgb(color)};48;2;${rgb(backgroundColor)}`
  // nothing in the words may pass for a command
  const text = plate.text.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
  return `${plate.x} ${plate.y} ${widthOf(text)} ${look} ${text}`
})].join('\u001f')}\n`

type Child = Awaited<ReturnType<EngineInterface['process']['open']>>['token']
let child: Child | null = null
let state: 'none' | 'starting' | 'up' | 'broken' = 'none'
let calls = 0 // of the helper so far; the last is the one that counts
let waiting: ((isUp: boolean) => void)[] = [] // who wants to know what becomes of it
function settle(to: 'up' | 'broken'): void {
  state = to
  if (to === 'broken') child = null
  for (const done of waiting) done(to === 'up')
  waiting = []
}

/**
 * Whether pictures may be shown this way here: on Windows, unless another terminal says its name or
 * it has failed.
 */
export async function mayPaint($: EngineInterface): Promise<boolean> {
  if (state === 'broken' || (await $.env.get('OS')) !== 'Windows_NT') return false
  if ((await $.env.get('TERM_PROGRAM')) !== undefined) return false
  return (await $.env.get('KITTY_WINDOW_ID')) === undefined
}
/**
 * Whether the helper is there to be sent something; it is called where it is not. `onChange` hears of
 * either.
 */
export function isPainting($: EngineInterface, pid: number, onChange: () => void): boolean {
  if (state === 'none') {
    state = 'starting'
    const own = (calls += 1)
    begin($, pid, own, onChange).catch(() => {
      if (own !== calls) return // it was sent away: what was still being read of it is no failure
      settle('broken')
      onChange()
    })
  }
  return state === 'up'
}
async function begin(
  $: EngineInterface, pid: number, own: number, onChange: () => void,
): Promise<void> {
  const { token } = await $.process.open({
    argv: helper(pid, (await $.env.get('WT_SESSION')) !== undefined),
  })
  if (own !== calls) { // it was sent away before it had begun
    await $.process.close({ token })
    return
  }
  child = token
  await $.process.send({ token, text: `${SOURCE}\n${END}\n` })
  for (;;) {
    const piece = await $.process.read({ token })
    if (own !== calls) return // it was sent away
    if ('exit' in piece) { settle('broken'); onChange(); return }
    if ('text' in piece && piece.stream === 'stdout' && piece.text.includes('ready')) {
      settle('up')
      onChange()
    }
  }
}
/** Whether this is Windows Terminal, with pictures: the helper is asked. */
export async function isInTerminal($: EngineInterface, pid: number): Promise<boolean> {
  if (!(await mayPaint($))) return false
  if (state === 'up') return true
  return new Promise(done => {
    waiting.push(done)
    isPainting($, pid, () => {})
  })
}
export async function send($: EngineInterface, text: string): Promise<void> {
  if (child !== null && state === 'up') await $.process.send({ token: child, text })
}
/** Nobody looks any more. One that is still starting goes too, unless somebody waits for its word. */
export async function dismiss($: EngineInterface): Promise<void> {
  const token = child
  if (state !== 'up' && (state !== 'starting' || waiting.length > 0)) return
  calls += 1
  child = null
  state = 'none'
  if (token !== null) await $.process.close({ token })
}
/** As if it had never been called, for tests. */
export function forget(): void { calls += 1; child = null; state = 'none'; waiting = [] }
