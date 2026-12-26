# Claude Ninja, for bash and zsh.
#   claude --dojo   open Claude Code with the dojo docked beside its prompt box; without --dojo, claude is as ever
#   dojo            the training hall on its own, with every open Claude Code window in it; with a war on, you choose first
claude() {
  local -a args
  local dojo= literal= first a
  for a in "$@"; do
    if [[ -z $literal && $a == --dojo ]]; then dojo=1; continue; fi
    [[ $a == -- ]] && literal=1
    args+=("$a")
  done
  if [[ -z $dojo ]]; then command claude "$@"; return; fi
  # subcommands and the modes without a screen: --dojo is only taken off
  first=${args[@]:0:1}
  case $first in
    accept-program|agents|attach|auth|auto-mode|doctor|gateway|import|install|logs|mcp|plugin|plugins|purge|respawn|rm|setup-token|stop|kill|ultrareview|update|upgrade)
      command claude "${args[@]}"; return ;;
  esac
  for a in "${args[@]}"; do
    case $a in --) break ;; -p|--print|--bg|--background) command claude "${args[@]}"; return ;; esac
  done
  [[ -n $literal ]] || args+=(-- '/dojo prompt')
  # MSYS_NO_PATHCONV: Git Bash on Windows would take /dojo for a folder
  MSYS_NO_PATHCONV=1 FLOW_DOJO=1 command claude "${args[@]}"
}

dojo() { node --no-warnings "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills/flow/viewer/dojo.mjs" "$@"; }
