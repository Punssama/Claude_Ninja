#!/usr/bin/env bash
# Claude Ninja for Linux and macOS.
#
#   ./install.sh                 install, or update to this copy
#   ./install.sh --uninstall     take it all out again and put your settings back
#
#   --no-dashboard   leave the status line alone
#   --no-theme       leave the colors alone
#   --no-shell       no `dojo` command and no `claude --dojo`
set -eu

here=$(cd "$(dirname "$0")" && pwd)
claude_dir=${CLAUDE_CONFIG_DIR:-$HOME/.claude}
mod=$claude_dir/skills/flow
kept=$claude_dir/claude-ninja # our own files, and the backups
backup=$kept/backup/$(date +%Y%m%d-%H%M%S)
begin='# >>> flow dojo >>>'
end='# <<< flow dojo <<<'
tested=2.1.358

theme=1 dashboard=1 shell=1 uninstall=0
for arg in "$@"; do
  case $arg in
    --uninstall) uninstall=1 ;;
    --no-theme) theme=0 ;;
    --no-dashboard) dashboard=0 ;;
    --no-shell) shell=0 ;;
    -h | --help) sed -n '2,10s/^# \{0,1\}//p' "$0"; exit 0 ;;
    *) echo "unknown option: $arg (see --help)" >&2; exit 1 ;;
  esac
done

case $(uname -s) in
  MINGW* | MSYS* | CYGWIN*) echo "On Windows use install.ps1 (in PowerShell)." >&2; exit 1 ;;
esac

# The files a shell reads when it opens a terminal.
rc_files() {
  local zsh=${ZDOTDIR:-$HOME}/.zshrc bash=$HOME/.bashrc
  [ "$(uname -s)" = Darwin ] && bash=$HOME/.bash_profile
  if [ -f "$zsh" ] || [[ ${SHELL:-} == */zsh ]]; then echo "$zsh"; fi
  if [ -f "$bash" ] || [[ ${SHELL:-} == */bash ]]; then echo "$bash"; fi
}

# Takes our block out of a shell file; leaves the file alone where the block has no end.
take_block() {
  [ -f "$1" ] && grep -qxF "$begin" "$1" || return 0
  if ! grep -qxF "$end" "$1"; then echo "! $1 has '$begin' without its end: edit it by hand" >&2; return 1; fi
  mkdir -p "$backup"
  cp "$1" "$backup/$(basename "$1")"
  awk -v b="$begin" -v e="$end" '$0 == b { skip = 1 } !skip { print } $0 == e { skip = 0 }' "$1" >"$backup/rc.tmp"
  cat "$backup/rc.tmp" >"$1" # keeps the file's own permissions, and a link stays a link
  rm "$backup/rc.tmp"
}

if [ "$uninstall" = 1 ]; then
  while IFS= read -r rc; do take_block "$rc" && echo "+ shell: $rc cleaned"; done < <(rc_files)
  if command -v node >/dev/null 2>&1; then node "$here/scripts/settings.mjs" uninstall "$claude_dir"
  else echo "! no node: remove statusLine and theme from $claude_dir/settings.json by hand"; fi
  if [ -e "$mod" ]; then mkdir -p "$backup"; mv "$mod" "$backup/flow"; echo "+ mod removed"; fi
  rm -f "$kept/dojo.sh"
  if grep -qs 'skills/flow/viewer/dojo.mjs' "$HOME/.local/bin/dojo"; then rm -f "$HOME/.local/bin/dojo"; fi
  echo
  echo "Done. What was taken out is kept in $backup"
  exit 0
fi

echo "Installing Claude Ninja into $claude_dir"

if command -v claude >/dev/null 2>&1; then
  version=$(claude --version 2>/dev/null | awk '{ print $1 }')
  if ! awk -v have="$version" -v need="$tested" 'BEGIN { split(have, a, "."); split(need, b, "."); for (i = 1; i <= 3; i++) { if (a[i] + 0 > b[i] + 0) exit 0; if (a[i] + 0 < b[i] + 0) exit 1 } }'; then
    echo "! Claude Code $version is older than $tested, the one this was made with. Run: claude update"
  fi
else
  echo "! claude was not found on PATH: install Claude Code first (https://claude.com/claude-code)"
fi

# The mod: copied aside first and moved in whole, for an open session reloads it as its files change.
mkdir -p "$claude_dir/skills" "$kept"
rm -rf "$kept/staging"
cp -R "$here/flow" "$kept/staging"
if [ -e "$mod" ]; then mkdir -p "$backup"; mv "$mod" "$backup/flow"; fi
mv "$kept/staging" "$mod"
echo "+ mod: $mod"

if ! command -v node >/dev/null 2>&1; then
  echo "- no Node.js: the dashboard, the colors and the dojo command are left out."
  echo "  Install Node 22.15 or newer (https://nodejs.org) and run this again."
  exit 0
fi

wanted=()
[ "$theme" = 1 ] && wanted+=(theme)
[ "$dashboard" = 1 ] && wanted+=(dashboard)
node "$here/scripts/settings.mjs" install "$claude_dir" ${wanted[@]+"${wanted[@]}"} ||
  echo "! the colors and the dashboard were not set up: fix settings.json and run this again"

if [ "$shell" = 1 ]; then
  cp "$here/shell/dojo.sh" "$kept/dojo.sh"
  found=0
  while IFS= read -r rc; do
    take_block "$rc" || continue
    [ -f "$rc" ] && [ -n "$(tail -c1 "$rc")" ] && echo >>"$rc"
    printf '%s\n. "%s"\n%s\n' "$begin" "$kept/dojo.sh" "$end" >>"$rc"
    echo "+ shell: dojo and claude --dojo in $rc"
    found=1
  done < <(rc_files)
  [ "$found" = 1 ] || echo "- shell: no bash or zsh file found. Add this to yours:  . \"$kept/dojo.sh\""
  if ! node -e 'process.exit(require("node:module").registerHooks ? 0 : 1)'; then
    echo "! the dojo command needs Node 22.15 or newer; this is $(node --version)"
  elif ! node -e 'const m = require("node:module"); try { m.stripTypeScriptTypes("") } catch { require("typescript") }' >/dev/null 2>&1; then
    echo "! this Node cannot read TypeScript, which the dojo command needs: sudo apt install node-typescript, or use Node from nodejs.org"
  fi
fi

echo
echo "Done. Open a new terminal, start claude, and type /dojo"
[ "$dashboard" = 1 ] && echo "The dashboard's icons need a Nerd Font (https://www.nerdfonts.com)."
exit 0
