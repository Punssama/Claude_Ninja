# Claude Ninja for Windows (Windows PowerShell 5.1 or PowerShell 7).
#
#   .\install.ps1              install, or update to this copy
#   .\install.ps1 -Uninstall   take it all out again and put your settings back
#
#   -NoDashboard   leave the status line alone
#   -NoTheme       leave the colors alone
#   -NoShell       no `dojo` command and no `claude --dojo`
param([switch]$Uninstall, [switch]$NoDashboard, [switch]$NoTheme, [switch]$NoShell)
$ErrorActionPreference = 'Stop'

$here = $PSScriptRoot
$claudeDir = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
$skills = Join-Path $claudeDir 'skills'
$mod = Join-Path $skills 'flow'
$kept = Join-Path $claudeDir 'claude-ninja'
$backup = Join-Path (Join-Path $kept 'backup') (Get-Date -Format 'yyyyMMdd-HHmmss')
$begin = '# >>> flow dojo >>>'
$end = '# <<< flow dojo <<<'
$hasNode = [bool](Get-Command node -ErrorAction SilentlyContinue)
$profileFile = $PROFILE.CurrentUserAllHosts

# Takes our block out of the PowerShell profile; leaves the file alone where the block has no end.
function Remove-Block([string]$path) {
  if (-not (Test-Path $path)) { return $true }
  $lines = @(Get-Content -LiteralPath $path -Encoding UTF8)
  if ($lines -cnotcontains $begin) { return $true }
  if ($lines -cnotcontains $end) { Write-Warning "$path has '$begin' without its end: edit it by hand"; return $false }
  New-Item -ItemType Directory -Force $backup | Out-Null
  Copy-Item -LiteralPath $path (Join-Path $backup 'profile.ps1')
  $isIn = $false
  $rest = foreach ($line in $lines) {
    if ($line -ceq $begin) { $isIn = $true }
    if (-not $isIn) { $line }
    if ($line -ceq $end) { $isIn = $false }
  }
  Set-Content -LiteralPath $path -Value @($rest) -Encoding UTF8
  return $true
}

function Invoke-Settings([string[]]$options) {
  & node (Join-Path $here 'scripts/settings.mjs') @options
  if ($LASTEXITCODE -ne 0) { throw 'settings.json was not changed (see above)' }
}

if ($Uninstall) {
  if (Remove-Block $profileFile) { Write-Host "+ shell: $profileFile cleaned" }
  if ($hasNode) { Invoke-Settings @('uninstall', $claudeDir) }
  else { Write-Warning "no node: remove statusLine and theme from $claudeDir\settings.json by hand" }
  if (Test-Path $mod) {
    New-Item -ItemType Directory -Force $backup | Out-Null
    Move-Item -LiteralPath $mod (Join-Path $backup 'flow')
    Write-Host '+ mod removed'
  }
  Remove-Item -LiteralPath (Join-Path $kept 'dojo.ps1') -ErrorAction SilentlyContinue
  Write-Host "`nDone. What was taken out is kept in $backup"
  return
}

Write-Host "Installing Claude Ninja into $claudeDir"
if (-not (Get-Command claude -ErrorAction SilentlyContinue)) {
  Write-Warning 'claude was not found on PATH: install Claude Code first (https://claude.com/claude-code)'
}

# The mod: copied aside first and moved in whole, for an open session reloads it as its files change.
New-Item -ItemType Directory -Force $skills, $kept | Out-Null
$staging = Join-Path $kept 'staging'
if (Test-Path $staging) { Remove-Item -Recurse -Force -LiteralPath $staging }
Copy-Item -Recurse -LiteralPath (Join-Path $here 'flow') $staging
if (Test-Path $mod) {
  New-Item -ItemType Directory -Force $backup | Out-Null
  Move-Item -LiteralPath $mod (Join-Path $backup 'flow')
}
Move-Item -LiteralPath $staging $mod
Write-Host "+ mod: $mod"

if (-not $hasNode) {
  Write-Host '- no Node.js: the dashboard, the colors and the dojo command are left out.'
  Write-Host '  Install Node 22.15 or newer (https://nodejs.org) and run this again.'
  return
}

$options = @('install', $claudeDir)
if (-not $NoTheme) { $options += 'theme' }
if (-not $NoDashboard) { $options += 'dashboard' }
try { Invoke-Settings $options }
catch { Write-Warning 'the colors and the dashboard were not set up: fix settings.json and run this again' }

if (-not $NoShell) {
  Copy-Item -Force -LiteralPath (Join-Path $here 'shell/dojo.ps1') (Join-Path $kept 'dojo.ps1')
  if (Remove-Block $profileFile) {
    New-Item -ItemType Directory -Force (Split-Path -Parent $profileFile) | Out-Null
    $line = '. "{0}"' -f (Join-Path $kept 'dojo.ps1')
    Add-Content -LiteralPath $profileFile -Value @($begin, $line, $end) -Encoding UTF8
    Write-Host "+ shell: dojo and claude --dojo in $profileFile"
  }
  if ($env:OS -eq 'Windows_NT' -and (Get-ExecutionPolicy) -in 'Restricted', 'AllSigned') {
    Write-Warning 'PowerShell will not read your profile yet. Run once:  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned'
  }
}

Write-Host "`nDone. Open a new terminal, start claude, and type /dojo"
if (-not $NoDashboard) { Write-Host "The dashboard's icons need a Nerd Font (https://www.nerdfonts.com)." }
