# Claude Ninja, for PowerShell.
#   claude --dojo   open Claude Code with the dojo docked beside its prompt box; without --dojo, claude is as ever
#   dojo            the training hall on its own (needs a terminal that shows kitty pictures)
function claude {
  $real = (Get-Command claude -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
  if (-not $real) { Write-Error 'claude was not found on PATH'; return }
  # Changed in place and never built anew: 1.10 or 007 without quotes is a number to a function, and only
  # the very object that came in still knows how it was typed
  $rest = [Collections.ArrayList]::new($args)
  # Read,Edit without quotes is one word to a program, but a list to a function: made one word again
  # (and a word that came in as it is would lose its -k: of -k:v on the way out)
  for ($i = 0; $i -lt $rest.Count; $i++) {
    if ($rest[$i] -is [array]) { $rest[$i] = $rest[$i] -join ',' } elseif ($rest[$i] -is [string]) { $rest[$i] = "$($rest[$i])" }
  }
  # PowerShell keeps the first bare -- of a function's words for itself, and `claude mcp add x -- npx -y y`
  # means something else without it: looked up in the line that was typed, and put back where it stood
  $typed = (Get-PSCallStack)[1].Position
  if ($typed -and $typed.Text -match '(^|\s)--(?![\w-])') {
    $name = $MyInvocation.InvocationName
    $tree = [Management.Automation.Language.Parser]::ParseInput($typed.Text, [ref]$null, [ref]$null)
    $calls = @($tree.FindAll({ param($n) $n -is [Management.Automation.Language.CommandAst] -and $n.GetCommandName() -eq $name }, $true))
    if ($calls.Count -gt 1) {
      $calls = @($calls | Where-Object { $_.Extent.StartLineNumber -eq 1 -and $typed.StartColumnNumber + $_.Extent.StartOffset -eq $MyInvocation.OffsetInLine })
    }
    if ($calls.Count -eq 1) {
      $before = 0; $after = 0; $isPast = $false; $isSplatBefore = $false; $isSplatAfter = $false
      foreach ($word in @($calls[0].CommandElements | Select-Object -Skip 1)) {
        if (-not $isPast -and $word.Extent.Text -ceq '--') { $isPast = $true; continue }
        $isSplat = $word -is [Management.Automation.Language.VariableExpressionAst] -and $word.Splatted
        $n = if ($word -is [Management.Automation.Language.CommandParameterAst] -and $word.Argument) { 2 } else { 1 } # -a:b comes as two
        if ($isPast) { $after += $n; if ($isSplat) { $isSplatAfter = $true } }
        else { $before += $n; if ($isSplat) { $isSplatBefore = $true } }
      }
      # a list that was splatted in may be of any length: counted from the other end then
      $at = if (-not $isPast) { -1 } elseif (-not $isSplatBefore) { $before } elseif (-not $isSplatAfter) { $rest.Count - $after } else { -1 }
      if ($at -ge 0 -and $at -le $rest.Count) { $rest.Insert($at, '--') }
    }
  }
  $isDojo = $false; $isLiteral = $false
  for ($i = 0; $i -lt $rest.Count -and -not $isLiteral; $i++) {
    if ("$($rest[$i])" -ceq '--dojo') { $isDojo = $true; $rest.RemoveAt($i); $i-- }
    elseif ("$($rest[$i])" -ceq '--') { $isLiteral = $true }
  }
  # subcommands and the modes without a screen: --dojo is only taken off
  $others = 'accept-program', 'agents', 'attach', 'auth', 'auto-mode', 'doctor', 'gateway', 'import', 'install', 'logs', 'mcp', 'plugin', 'plugins', 'purge', 'respawn', 'rm', 'setup-token', 'stop', 'kill', 'ultrareview', 'update', 'upgrade'
  if ($rest.Count -gt 0 -and $others -ccontains "$($rest[0])") { $isDojo = $false }
  foreach ($a in $rest) {
    if ("$a" -ceq '--') { break }
    if ('-p', '--print', '--bg', '--background' -ccontains "$a") { $isDojo = $false }
  }
  if ($isDojo) {
    if (-not $isLiteral) { $rest.AddRange(@('--', '/dojo prompt')) }
    $env:FLOW_DOJO = '1'
  }
  # what is piped in reaches a function as $input, and the program only if it is handed on
  try { if ($MyInvocation.ExpectingInput) { $input | & $real @rest } else { & $real @rest } }
  finally { if ($isDojo) { Remove-Item Env:FLOW_DOJO -ErrorAction SilentlyContinue } }
}

function dojo {
  $dir = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
  & node --no-warnings (Join-Path $dir 'skills/flow/viewer/dojo.mjs') @args
}
