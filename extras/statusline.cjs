// Claude Code status line: a full-width panel with three meters on top and details below.
//
// ╭─────────────────────────┬─────────────────────────┬─────────────────────────╮
// │ 5h  41% ━━●──── ↻ 2h29m │ ctx  34% ━━━●────────── │ wk  22% ━●───── ↻ 3d11h │
// ├─────────────────────────┴─────────────────────────┴─────────────────────────┤
// │ Opus 5.6   xhigh          ● Editing app.ts  1m 20s     49m   $5.48   23:17 │
// ╰─────────────────────────────────────────────────────────────────────────────╯
//
// Meters in reading order: 5-hour limit, context, weekly limit.
// Amber means "watch it", red means "nearly out"; only then does a meter add extra words.
// ↻ is the time until that limit resets.
//
// In a wide (full-screen) window a second panel opens on the right for the project: folder and
// git status. It folds away when the window gets smaller; the folder then joins the main panel.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

// Catppuccin Mocha. No "dim" attribute: it is unreadable on a transparent terminal.
const WHITE = [205, 214, 244], SOFT = [186, 194, 222], FAINT = [147, 153, 178]; // text, subtext1, overlay2
const TRACK = [88, 91, 112], FRAME = [105, 110, 150]; // surface2, lavender at half strength
const BLUE = [137, 180, 250], VIOLET = [203, 166, 247], GREEN = [166, 227, 161]; // blue, mauve, green
const CYAN = [116, 199, 236], PINK = [245, 194, 231], TEAL = [148, 226, 213];   // sapphire, pink, teal
const LAVENDER = [180, 190, 254], YELLOW = [249, 226, 175];
const AMBER = [250, 179, 135], RED = [243, 139, 168];                           // peach, red

const paint = ([r, g, b], s, bold) => `\x1b[${bold ? '1;' : ''}38;2;${r};${g};${b}m${s}\x1b[0m`;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// Icons need a Nerd Font (the terminal uses JetBrainsMono Nerd Font).
const ICON = {
  five: '\uf0e7',         // lightning (Chidori): the charge for five hours
  context: '\u{f0bc2}',   // scroll: fills up as the session is written
  week: '\u{f0edd}',      // campfire: burns for the week
  reset: '\u{f137f}',     // shuriken
  folder: '\ueee6 ',      // torii gate, wider than a column
  branch: '\u{f0405}',    // pine tree
  commit: '\u{f0d39}',    // seal stamp
  code: '\u{f00e3}',      // brush
  timer: '\u{f117e}',     // bowl of ramen
  day: '\u{f05a8}', night: '\u{f0594}',
};
const MODEL = {
  haiku: ['\uedf8 ', GREEN],      // frog, as in the best known haiku
  sonnet: ['\u{f0680}', BLUE],    // yin and yang: balance
  opus: ['\u{f0774}', VIOLET],    // ninja
  fable: ['\ueeb6 ', PINK],       // stage masks: stories
};
const EFFORT = {
  low: ['\u{f09fc}', FAINT],      // kunai
  medium: ['\u{f1841}', CYAN],    // bow
  high: ['\u{f04e5}', BLUE],      // katana
  xhigh: ['\u{f0787}', VIOLET],   // two katanas
  max: ['\uf06d', PINK],          // fire
};
const STATE = { ready: '\u{f117b}', run: '\u{f046e}', kick: '\u{f082c}', done: '\u{f08c9}', stopped: '\u{f059d}' }; // sits, runs, kicks, hits the target, is gone with the wind

const STOPS = [TEAL, CYAN, LAVENDER, VIOLET, PINK];
function gradient(t) {
  const x = Math.max(0, Math.min(1, t)) * (STOPS.length - 1), k = Math.min(Math.floor(x), STOPS.length - 2);
  return mix(STOPS[k], STOPS[k + 1], x - k);
}

// ---------- text helpers ----------
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|\p{Emoji_Presentation}/u;
const charWidth = ch => (/\p{M}/u.test(ch) ? 0 : WIDE.test(ch) ? 2 : 1);
const width = s => [...s.replace(/\x1b\[[0-9;]*m/g, '')].reduce((n, ch) => n + charWidth(ch), 0);
const clean = s => String(s ?? '').replace(/[\p{Cc}\p{Cf}]+/gu, ' ').trim();
const pad = n => ' '.repeat(Math.max(0, n));

function clip(s, max) {
  if (width(s) <= max) return s;
  let out = '', n = 0;
  for (const ch of s) {
    if (n + charWidth(ch) > max - 1) break;
    out += ch;
    n += charWidth(ch);
  }
  return max > 0 ? out.trimEnd() + '…' : '';
}

// 45s, 1m 20s, 4h36m, 2d7h
function span(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60);
  if (h >= 24) return `${Math.floor(h / 24)}d${h % 24}h`;
  if (h) return `${h}h${String(m % 60).padStart(2, '0')}m`;
  return m ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
}
function until(ms) {
  if (ms < 3600000) return `${Math.max(1, Math.ceil(ms / 60000))}m`;
  return span(ms);
}
// a forecast is only an estimate, so one unit is enough: 45m, 3h, 2d
const about = ms => (ms < 3600000 ? until(ms) : ms < 86400000 ? `${Math.round(ms / 3600000)}h` : `${Math.round(ms / 86400000)}d`);
const tokens = n => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

// ---------- what Claude is doing, read from the end of the transcript ----------
const base = p => path.win32.basename(String(p || ''));
function describe({ name, input = {} }) {
  if (/^(Edit|Write|NotebookEdit)$/.test(name)) return `Editing ${base(input.file_path || input.notebook_path)}`;
  if (name === 'Read') return `Reading ${base(input.file_path)}`;
  if (name === 'Grep' || name === 'Glob') return `Searching ${input.pattern || ''}`;
  if (name === 'WebSearch') return `Searching the web: ${input.query || ''}`;
  if (name === 'AskUserQuestion') return 'Waiting for your answer';
  return input.description || name.replace(/^mcp__.*__/, '').replace(/_/g, ' ');
}

function tail(file, bytes) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size, start = Math.max(0, size - bytes);
    const buf = Buffer.alloc(size - start);
    fs.readSync(fd, buf, 0, buf.length, start);
    return buf.toString('utf8').split('\n').slice(start ? 1 : 0);
  } finally { fs.closeSync(fd); }
}

function readActivity(file) {
  const st = { state: 'ready', start: 0, end: 0, running: new Map(), todos: null };
  let lines = [];
  try { lines = tail(file, 2 * 1024 * 1024); } catch {}
  for (const l of lines) {
    if (!/"type":"(user|assistant)"/.test(l)) continue;
    let e;
    try { e = JSON.parse(l); } catch { continue; }
    if (e.isSidechain || e.isMeta || e.isCompactSummary || !e.message) continue; // the summary of a compacted chat is no prompt
    const ts = Date.parse(e.timestamp) || 0;
    const blocks = Array.isArray(e.message.content) ? e.message.content : [{ type: 'text', text: String(e.message.content ?? '') }];

    if (e.type === 'assistant') {
      if (st.state !== 'working') { st.state = 'working'; st.start = ts; }
      for (const b of blocks) {
        if (b.type !== 'tool_use') continue;
        st.running.set(b.id, b);
        if (b.name === 'TodoWrite') st.todos = b.input?.todos;
      }
      if (e.message.stop_reason && !/^(tool_use|pause_turn)$/.test(e.message.stop_reason)) {
        st.state = 'done'; st.end = ts; st.running.clear();
      }
      continue;
    }
    const results = blocks.filter(b => b.type === 'tool_result');
    results.forEach(b => st.running.delete(b.tool_use_id));
    const said = blocks.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    if (said.startsWith('[Request interrupted')) { st.state = 'stopped'; st.running.clear(); continue; }
    // Local commands such as /model start with these tags and are not work.
    if (results.length || !said || /^<(local-command|command-name|command-message|bash-)/.test(said)) continue;
    st.state = 'working'; st.start = ts; st.running.clear();
  }
  return st;
}

// Checklist, when the session keeps one: the on-disk task store, else the last TodoWrite.
function checklist(sessionId, todos) {
  try {
    const dir = path.join(os.homedir(), '.claude', 'tasks', path.basename(String(sessionId || '-')));
    const list = fs.readdirSync(dir).filter(f => f.endsWith('.json'))
      .map(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
      .filter(t => t.status !== 'deleted');
    if (list.length) return list;
  } catch {}
  return Array.isArray(todos) ? todos : [];
}

function activity(data, max) {
  const st = readActivity(data.transcript_path);
  const list = checklist(data.session_id, st.todos);
  const done = list.filter(t => t.status === 'completed').length;
  const step = list.find(t => t.status === 'in_progress');
  const count = list.length && done < list.length ? `${done}/${list.length}` : '';

  let color = SOFT, icon = STATE.ready, label = 'Ready', time = '';
  if (st.state === 'working') {
    const tool = [...st.running.values()].pop();
    [color, icon] = Math.floor(Date.now() / 2000) % 2 ? [CYAN, STATE.run] : [BLUE, STATE.kick]; // moves with each refresh
    label = step ? step.activeForm || step.subject || step.content : tool ? describe(tool) : 'Thinking';
    if (st.start) time = span(Date.now() - st.start);
  } else if (st.state === 'done') {
    [color, icon, label] = [GREEN, STATE.done, 'Done'];
    if (st.start) time = `in ${span(st.end - st.start)}`;
  } else if (st.state === 'stopped') {
    [color, icon, label] = [AMBER, STATE.stopped, 'Stopped'];
  }
  // the checklist as a small bar, where there is room for it
  const steps = 6, filled = Math.round((done / list.length) * steps);
  const bar = count && max >= 44 ? `${paint(VIOLET, '━'.repeat(filled))}${paint(TRACK, '─'.repeat(steps - filled))} ` : '';
  const extra = [count && bar + paint(VIOLET, count, true), time && paint(FAINT, time)].filter(Boolean).join('  ');
  label = clean(label);
  const fixed = 2 + (extra ? width(extra) + 2 : 0);
  const head = paint(color, icon) + ' '; // not bold: Windows Terminal would color half of it white
  // when space is short the task's name matters more than its timer
  if (max < fixed + 4 || (max < 26 && width(label) > max - fixed)) return head + paint(SOFT, clip(label, max - 2));
  return head + paint(SOFT, clip(label, max - fixed)) + (extra ? `  ${extra}` : '');
}

// ---------- git, cached for 10s ----------
// `full` also reads changed line counts and the last commit, for the side panel.
function git(cwd, full) {
  if (!cwd) return null;
  const key = require('crypto').createHash('md5').update(cwd).digest('hex').slice(0, 12);
  const cache = path.join(os.tmpdir(), `claude-statusline-${key}${full ? '-full' : ''}.json`);
  try {
    if (Date.now() - fs.statSync(cache).mtimeMs < 10000) return JSON.parse(fs.readFileSync(cache, 'utf8'));
  } catch {}
  const run = (...args) => execFileSync('git', ['--no-optional-locks', ...args],
    { cwd, timeout: 1500, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  let info = null;
  try {
    const out = run('status', '--porcelain=v2', '--branch', '--show-stash').split('\n');
    const field = k => (out.find(l => l.startsWith(`# ${k} `)) || '').slice(k.length + 3);
    const count = re => out.filter(l => re.test(l)).length;
    const [, ahead, behind] = field('branch.ab').match(/\+(\d+) -(\d+)/) || [];
    info = {
      branch: field('branch.head') === '(detached)' ? field('branch.oid').slice(0, 7) : field('branch.head'),
      dirty: count(/^[12u?] /),
      staged: count(/^[12] [^.]/),
      changed: count(/^[12] .[^.]/),
      fresh: count(/^\? /),
      conflicts: count(/^u /),
      stash: Number(field('stash')) || 0,
      ahead: Number(ahead) || 0,
      behind: Number(behind) || 0,
    };
  } catch {}
  if (info && full) {
    // Both fail harmlessly in a repository without commits.
    try {
      const stat = run('diff', 'HEAD', '--shortstat', '--no-ext-diff', '--no-textconv');
      info.added = Number(stat.match(/(\d+) insertion/)?.[1]) || 0;
      info.removed = Number(stat.match(/(\d+) deletion/)?.[1]) || 0;
    } catch {}
    try { info.committed = Number(run('log', '-1', '--format=%ct')) * 1000; } catch {}
  }
  try { fs.writeFileSync(cache, JSON.stringify(info)); } catch {}
  return info;
}
const syncMarks = repo => (repo.ahead ? ` ↑${repo.ahead}` : '') + (repo.behind ? ` ↓${repo.behind}` : '');
function pullRequest(data) {
  const color = { approved: GREEN, changes_requested: RED }[data.pr?.review_state] || SOFT;
  return data.pr?.number ? paint(color, `#${data.pr.number}`) : '';
}
const plusMinus = (added, removed) => `${paint(GREEN, `+${added || 0}`)} ${paint(RED, `−${removed || 0}`)}`;

const folderName = (cwd, max) => `${paint(BLUE, ICON.folder)} ${paint(SOFT, clip(clean(base(cwd)), max))}`;

// Session time, cost and clock; folder and git join them while the side panel is folded.
// Richest version first, each with the room it must leave for the task.
function places(data, sideOpen) {
  const now = new Date();
  const time = `${paint(PINK, ICON.timer)} ${paint(SOFT, until(Math.max(60000, data.cost?.total_duration_ms || 0)))}`;
  const cost = paint(GREEN, `$${(data.cost?.total_cost_usd || 0).toFixed(2)}`);
  const clock = `${paint(LAVENDER, now.getHours() >= 6 && now.getHours() < 18 ? ICON.day : ICON.night)} ${paint(SOFT, `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)}`;
  const join = (...parts) => parts.filter(Boolean).join('  ');
  const basic = [[join(time, cost, clock), 16], [clock, 0]];
  if (sideOpen) return basic;

  const cwd = data.workspace?.current_dir || data.cwd;
  const repo = git(cwd);
  const plain = [join(time, cost, folderName(cwd, 12), clock), 16];
  if (!repo) return [[join(time, cost, folderName(cwd, 20), clock), 26], plain, ...basic];
  const dirty = repo.dirty ? paint(YELLOW, `±${repo.dirty}`) : '';
  const branch = n => paint(VIOLET, `${ICON.branch} ${clip(clean(repo.branch), n)}`) + (dirty && ` ${dirty}`);
  return [
    [join(time, cost, folderName(cwd, 20), branch(32) + paint(SOFT, syncMarks(repo)), pullRequest(data), clock), 26],
    [join(time, cost, folderName(cwd, 20), branch(14), clock), 26],
    [join(time, cost, folderName(cwd, 12), dirty, clock), 20],
    plain,
    ...basic,
  ];
}

// ---------- meters ----------
function limit(label, icon, tint, window, hours) {
  const pct = window?.used_percentage;
  if (typeof pct !== 'number') return { label, icon, tint, pct: null };
  const left = window.resets_at ? window.resets_at * 1000 - Date.now() : 0;
  if (left <= 0) return { label, icon, tint, pct };
  // At the current pace, does it run out before it resets?
  const total = hours * 3600000, elapsed = total - left;
  const full = ((100 - pct) * elapsed) / pct;
  const warn = pct < 100 && pct >= 20 && elapsed > total * 0.1 && full < left;
  return { label, icon, tint, pct, warn, extra: warn ? `out in ${about(full)}` : '', reset: until(left) };
}

// A slider: bright line up to the knob, thin track after it.
function slider(pct, w, alert) {
  const n = Math.round((Math.max(0, Math.min(100, pct ?? 0)) / 100) * (w - 1));
  const color = i => alert || gradient(i / (w * 0.75)); // reaches pink about where amber takes over
  let line = '';
  for (let i = 0; i < n; i++) line += paint(color(i), '━');
  return line + (pct === null ? paint(TRACK, '─') : paint(color(n), '●')) + paint(TRACK, '─'.repeat(w - 1 - n));
}

const DIVIDER = ` ${paint(FRAME, '│')} `;
// One meter filling a column; the slider takes whatever the text leaves over.
function meter(m, col) {
  const alert = m.pct >= 90 ? RED : m.pct >= 70 || m.warn ? AMBER : null;
  const value = m.pct === null ? '–' : `${Math.round(m.pct)}%`;
  // narrow columns give up the reset icon first, then the label; the timer itself stays
  const label = col < 18 ? '' : `${paint(SOFT, m.label)} `;
  const text = `${paint(alert || m.tint, m.icon)} ${label}${paint(alert || WHITE, value.padStart(3), true)}`;
  const reset = m.reset ? `${col < 24 ? '' : ` ${paint(alert || m.tint, ICON.reset)}`} ${paint(alert || SOFT, m.reset)}` : '';
  const free = col - width(text) - 1 - width(reset);
  // the reset timer always shows; extra words only on alert, if a readable slider still fits
  const extra = alert && m.extra && free - width(m.extra) - 1 >= 5 ? ` ${paint(alert, m.extra)}` : '';
  const bar = free - width(extra);
  const cell = text + (bar >= 3 ? ' ' + slider(m.pct, bar, alert) : '') + extra + reset;
  return cell + pad(col - width(cell));
}

// ---------- side panel, for wide windows ----------
const border = (left, line, right) => paint(FRAME, left + line + right);
const boxed = line => `${paint(FRAME, '│')} ${line} ${paint(FRAME, '│')}`;

function sidePanel(data, outer) {
  const w = outer - 4;
  const split = (left, right) => left + pad(w - width(left) - width(right)) + right;
  const cwd = data.workspace?.current_dir || data.cwd;
  const folder = folderName(cwd, 20);
  const repo = git(cwd, true);
  let top, bottom;
  if (repo) {
    const right = [pullRequest(data), (repo.added || repo.removed) && plusMinus(repo.added, repo.removed)].filter(Boolean).join('  ');
    const sync = syncMarks(repo);
    const branch = clip(clean(repo.branch), w - width(folder) - 3 - 2 - width(sync) - (right ? width(right) + 2 : 0));
    top = split(`${folder}   ${paint(VIOLET, ICON.branch)} ${paint(WHITE, branch, true)}${paint(PINK, sync)}`, right);

    const age = Date.now() - repo.committed;
    const last = repo.committed ? `${paint(LAVENDER, ICON.commit)} ${paint(SOFT, age < 60000 ? 'just now' : `${about(age)} ago`)}` : '';
    const states = [
      [repo.conflicts, 'conflict', RED], [repo.staged, 'staged', GREEN], [repo.changed, 'changed', YELLOW],
      [repo.fresh, 'new', CYAN], [repo.stash, 'stashed', FAINT],
    ].filter(([n]) => n).map(([n, word, color]) => `${paint(color, String(n), true)} ${paint(SOFT, word)}`);
    let left = states.shift() || `${paint(GREEN, '✓', true)} ${paint(SOFT, 'clean')}`;
    for (const state of states) {
      if (width(left) + 2 + width(state) + 2 + width(last) <= w) left += `  ${state}`;
    }
    bottom = split(left, last);
  } else {
    const { total_lines_added: added, total_lines_removed: removed } = data.cost || {};
    top = split(folder, paint(FAINT, 'no git here'));
    bottom = split(`${paint(BLUE, ICON.code)} ${plusMinus(added, removed)} ${paint(SOFT, 'lines')}`, paint(FAINT, 'this session'));
  }
  const rule = '─'.repeat(w + 2);
  return [border('╭', rule, '╮'), boxed(top), border('├', rule, '┤'), boxed(bottom), border('╰', rule, '╯')];
}

// ---------- layout ----------
const SIDE_MIN = 54, SIDE_MAX = 70, MAIN_MIN = 88, MAIN_MAX = 148, BETWEEN = 2;
function render(data) {
  // COLUMNS is the terminal width; Claude Code truncates lines within 4 columns of it.
  const screen = Math.max(44, (Number(process.env.COLUMNS) || 100) - 4);
  const sideOpen = screen >= MAIN_MIN + BETWEEN + SIDE_MIN;
  // Capped, so the last number doesn't drift too far away on a huge window.
  const space = Math.min(MAIN_MAX, sideOpen ? screen - BETWEEN - SIDE_MIN : screen) - 4; // 4 for the side borders
  const col = Math.floor((space - 2 * width(DIVIDER)) / 3);
  const total = col * 3 + 2 * width(DIVIDER);

  const ctx = data.context_window || {};
  const used = ctx.total_input_tokens ? tokens(ctx.total_input_tokens) : '';
  const numbers = [
    limit('5h', ICON.five, VIOLET, data.rate_limits?.five_hour, 5),
    { label: 'ctx', icon: ICON.context, tint: BLUE, extra: used, pct: ctx.used_percentage ?? 0 },
    limit('wk', ICON.week, TEAL, data.rate_limits?.seven_day, 168),
  ].map(m => meter(m, col)).join(DIVIDER);

  const name = clean(data.model?.display_name || 'Claude');
  const family = Object.keys(MODEL).find(k => `${data.model?.id} ${name}`.toLowerCase().includes(k));
  const [modelIcon, modelColor] = MODEL[family] || [ICON.reset, VIOLET];
  let who = `${paint(modelColor, modelIcon)} ${paint(SOFT, name)}`;
  if (data.effort?.level) {
    const [icon, color] = EFFORT[data.effort.level] || EFFORT.max;
    who += `   ${paint(color, icon)} ${paint(SOFT, clean(data.effort.level))}`;
  }
  // The task starts under the second column; folder and clock sit on the right edge.
  who += pad(Math.max(3, col + width(DIVIDER) - width(who)));
  const room = total - width(who);
  const [where] = places(data, sideOpen).find(([p, task]) => width(p) + 3 + task <= room) || [''];
  const slot = room - width(where) - 3;
  const task = slot < 12 ? '' : activity(data, slot);
  const details = who + task + pad(room - width(task) - width(where)) + where;

  const rule = joint => Array(3).fill('─'.repeat(col + 2)).join(joint);
  const main = [border('╭', rule('┬'), '╮'), boxed(numbers), border('├', rule('┴'), '┤'), boxed(details), border('╰', rule('─'), '╯')];
  if (!sideOpen) return main.join('\n');
  const side = sidePanel(data, Math.min(SIDE_MAX, screen - BETWEEN - (total + 4)));
  return main.map((line, i) => line + pad(BETWEEN) + side[i]).join('\n');
}

// ---------- drawing again at once when the window changes ----------
// Claude Code asks for a new drawing only about a second after a resize. So the output ends with an
// unseen color code that says which width it was drawn for, and the last data is kept: a mod that
// sees another width runs `statusline.cjs --redraw <session>` and has the right drawing right away.
const COLUMNS = Number(process.env.COLUMNS) || 0;
const STAMP = `\x1b[38;2;0;${(COLUMNS >> 8) & 255};${COLUMNS & 255}m\x1b[0m`;
const kept = session => path.join(os.tmpdir(), `claude-statusline-last-${path.basename(String(session || 'none'))}.json`);

function keep(session, input) {
  const file = kept(session);
  try {
    if (!fs.existsSync(file)) {
      // a new session: throw out what sessions of earlier days left here
      for (const name of fs.readdirSync(os.tmpdir()).filter(n => n.startsWith('claude-statusline-'))) {
        const old = path.join(os.tmpdir(), name);
        if (Date.now() - fs.statSync(old).mtimeMs > 2 * 86400000) fs.unlinkSync(old);
      }
    }
    // written aside and moved into place, so it is never read half done
    fs.writeFileSync(`${file}.new`, input);
    fs.renameSync(`${file}.new`, file);
  } catch {}
}

const show = data => console.log(render(data) + STAMP);

if (process.argv[2] === '--redraw') {
  try { show(JSON.parse(fs.readFileSync(kept(process.argv[3]), 'utf8'))); } catch { process.exitCode = 1; }
} else {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', d => (input += d));
  process.stdin.on('end', () => {
    let data = {};
    try { data = JSON.parse(input); } catch {}
    show(data);
    if (data.session_id) keep(data.session_id, input);
  });
}
