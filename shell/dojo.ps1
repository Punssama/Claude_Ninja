# Claude Ninja, for PowerShell.
#   claude --dojo   open Claude Code with the dojo docked beside its prompt box; without --dojo, claude is as ever
#   dojo            the training hall on its own (needs a terminal that shows kitty pictures)
function claude {
  $real = (Get-Command claude -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
  if (-not $real) { Write-Error 'claude was not found on PATH'; return }
  $rest = @(); $isDojo = $false; $isLiteral = $false
  foreach ($a in $args) {
    if (-not $isLiteral -and "$a" -ceq '--dojo') { $isDojo = $true; continue }
    if ("$a" -ceq '--') { $isLiteral = $true }
    $rest += $a
  }
  if (-not $isDojo) { & $real @args; return }
  # subcommands and the modes without a screen: --dojo is only taken off
  $others = 'accept-program', 'agents', 'attach', 'auth', 'auto-mode', 'doctor', 'gateway', 'import', 'install', 'logs', 'mcp', 'plugin', 'plugins', 'purge', 'respawn', 'rm', 'setup-token', 'stop', 'kill', 'ultrareview', 'update', 'upgrade'
  if ($rest.Count -gt 0 -and $others -ccontains "$($rest[0])") { & $real @rest; return }
  foreach ($a in $rest) {
    if ("$a" -ceq '--') { break }
    if ('-p', '--print', '--bg', '--background' -ccontains "$a") { & $real @rest; return }
  }
  if (-not $isLiteral) { $rest += '--', '/dojo prompt' }
  $env:FLOW_DOJO = '1'
  try { & $real @rest } finally { Remove-Item Env:FLOW_DOJO -ErrorAction SilentlyContinue }
}

function dojo {
  $dir = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
  & node --no-warnings (Join-Path $dir 'skills/flow/viewer/dojo.mjs') @args
}
