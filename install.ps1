# Claude Ninja for Windows. Needs PowerShell 7 or newer (pwsh).
#
#   .\install.ps1              install, or update to this copy
#   .\install.ps1 -Uninstall   take it all out again and put your settings back
#
#   -NoDashboard   leave the status line alone
#   -NoTheme       leave the colors alone
#   -NoShell       no `dojo` command and no `claude --dojo`
param([switch]$Uninstall, [switch]$NoDashboard, [switch]$NoTheme, [switch]$NoShell)
$ErrorActionPreference = 'Stop'

# Windows PowerShell 5.1 reads this file too, and has to come as far as this to be told: keep it plain ASCII
if ($PSVersionTable.PSVersion.Major -lt 7) {
  Write-Host "Claude Ninja needs PowerShell 7 or newer; this is $($PSVersionTable.PSVersion)."
  Write-Host 'Install it with:   winget install Microsoft.PowerShell'
  Write-Host 'then run:          pwsh -ExecutionPolicy Bypass -File .\install.ps1'
  exit 1
}

$here = $PSScriptRoot
$claudeDir = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME '.claude' }
$skills = Join-Path $claudeDir 'skills'
$mod = Join-Path $skills 'flow'
$kept = Join-Path $claudeDir 'claude-ninja'
$backup = Join-Path (Join-Path $kept 'backup') (Get-Date -Format 'yyyyMMdd-HHmmss')
$begin = '# >>> flow dojo >>>'
$end = '# <<< flow dojo <<<'
$hasNode = [bool](Get-Command node -ErrorAction SilentlyContinue)
$isWindowsHere = $env:OS -eq 'Windows_NT'
$tested = [version]'2.1.358'

$profileFile = $PROFILE.CurrentUserAllHosts
# An older version of this script may have left its block in the profile of Windows PowerShell 5.1, which is
# no longer supported: it is only taken out there.
$oldProfile = if ($isWindowsHere) {
  Join-Path (Split-Path -Parent (Split-Path -Parent $profileFile)) 'WindowsPowerShell/profile.ps1'
}

# Whether a new window would read its profile. This script itself mostly runs with -ExecutionPolicy Bypass,
# which is handed on in the environment and says nothing of a new window: taken out while asking.
function Test-ProfilePolicy {
  if (-not $isWindowsHere) { return $true }
  $ours = $env:PSExecutionPolicyPreference
  $env:PSExecutionPolicyPreference = $null
  try { $policy = "$(& pwsh -NoProfile -Command Get-ExecutionPolicy)" } catch { $policy = '' }
  finally { $env:PSExecutionPolicyPreference = $ours }
  return $policy.Trim() -notin 'Restricted', 'AllSigned'
}

# A profile and the encoding it is in, to be written back as it was. Where no mark at its beginning tells
# the encoding, each byte stands for itself: our block is plain ASCII, and the rest is not ours to read.
function Read-Profile([string]$path) {
  [byte[]]$bytes = [IO.File]::ReadAllBytes($path)
  $mark = (@($bytes | Select-Object -First 3) | ForEach-Object { '{0:X2}' -f $_ }) -join ''
  $encoding = if ($mark -eq 'EFBBBF') { New-Object Text.UTF8Encoding $true }
  elseif ($mark -like 'FFFE*') { New-Object Text.UnicodeEncoding $false, $true }
  elseif ($mark -like 'FEFF*') { New-Object Text.UnicodeEncoding $true, $true }
  else { [Text.Encoding]::GetEncoding(28591) }
  $skip = $encoding.GetPreamble().Length
  return @{ Text = $encoding.GetString($bytes, $skip, $bytes.Length - $skip); Encoding = $encoding }
}

# Takes our block out of the PowerShell profile; leaves the file alone where the block has no end.
function Remove-Block([string]$path) {
  if (-not (Test-Path -LiteralPath $path)) { return $true }
  $was = Read-Profile $path
  if ($was.Text -cnotmatch "(?m)^$([regex]::Escape($begin))\r?$") { return $true }
  $block = "(?ms)^$([regex]::Escape($begin))\r?\n.*?^$([regex]::Escape($end))[ \t]*(\r?\n|\z)"
  if ($was.Text -cnotmatch $block) { Write-Warning "$path has '$begin' without its end: edit it by hand"; return $false }
  New-Item -ItemType Directory -Force $backup | Out-Null
  Copy-Item -LiteralPath $path (Join-Path $backup "$(Split-Path -Leaf (Split-Path -Parent $path))-profile.ps1")
  $rest = [regex]::Replace($was.Text, $block, '')
  # an empty profile is no use to anybody, and an error at every start where scripts are not allowed
  if ($rest.Trim() -eq '') { Remove-Item -LiteralPath $path }
  else { [IO.File]::WriteAllText($path, $rest, $was.Encoding) }
  return $true
}

# Puts our block at the end of the profile, on lines of its own.
function Add-Block([string]$path) {
  # by $HOME where it can be: the profile may be read on other machines too, where that is another folder
  $script = Join-Path $kept 'dojo.ps1'
  if ($script.StartsWith("$HOME", [StringComparison]::OrdinalIgnoreCase)) { $script = '$HOME' + $script.Substring("$HOME".Length) }
  # a profile in OneDrive is read on the person's other machines too, which may have no ninja
  $lines = $begin, ('if (Test-Path "{0}") {{ . "{0}" }}' -f $script), $end, ''
  $was = if (Test-Path -LiteralPath $path) { Read-Profile $path } else { @{ Text = ''; Encoding = New-Object Text.UTF8Encoding $true } }
  $text = $was.Text
  if ($text -ne '' -and -not $text.EndsWith("`n")) { $text += [Environment]::NewLine }
  New-Item -ItemType Directory -Force (Split-Path -Parent $path) | Out-Null
  [IO.File]::WriteAllText($path, $text + ($lines -join [Environment]::NewLine), $was.Encoding)
}

function Invoke-Settings([string[]]$options) {
  & node (Join-Path $here 'scripts/settings.mjs') @options
  if ($LASTEXITCODE -ne 0) { throw 'settings.json was not changed (see above)' }
}

if ($Uninstall) {
  foreach ($file in @($profileFile, $oldProfile) | Where-Object { $_ -and (Test-Path -LiteralPath $_) }) {
    if (Remove-Block $file) { Write-Host "+ shell: $file cleaned" }
  }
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
else {
  $version = $null
  try { if ("$(& claude --version)" -match '\d+\.\d+\.\d+') { $version = [version]$Matches[0] } } catch { }
  if ($version -and $version -lt $tested) {
    Write-Warning "Claude Code $version is older than $tested, the one this was made with. Run: claude update"
  }
}

# The mod: copied aside first and moved in whole, for an open session reloads it as its files change.
New-Item -ItemType Directory -Force $skills, $kept | Out-Null
$staging = Join-Path $kept 'staging'
if (Test-Path $staging) { Remove-Item -Recurse -Force -LiteralPath $staging }
Copy-Item -Recurse -LiteralPath (Join-Path $here 'flow') $staging
# what is other on Windows is laid over the copy; without it the mod runs as on Linux, with less of it working
$isPorted = $false
if ($isWindowsHere -and $hasNode) {
  & node (Join-Path $here 'windows/port.mjs') merge $staging
  $isPorted = $LASTEXITCODE -eq 0
}
if (Test-Path $mod) {
  New-Item -ItemType Directory -Force $backup | Out-Null
  Move-Item -LiteralPath $mod (Join-Path $backup 'flow')
}
Move-Item -LiteralPath $staging $mod
Write-Host "+ mod: $mod"
if ($isPorted) { Write-Host '+ the parts for Windows' }

if (-not $hasNode) {
  Write-Host '- no Node.js: the parts for Windows, the dashboard, the colors and the dojo command are left out.'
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
  # out of a downloaded zip it is marked as from the internet, and a profile may not run it then
  if ($isWindowsHere) { Unblock-File -LiteralPath (Join-Path $kept 'dojo.ps1') }
  if ($oldProfile) { Remove-Block $oldProfile | Out-Null }
  if (-not (Remove-Block $profileFile)) { } # said there what is wrong with it
  elseif (Test-ProfilePolicy) {
    Add-Block $profileFile
    Write-Host "+ shell: dojo and claude --dojo in $profileFile"
  }
  else {
    # a profile that may not run is an error in red at every start: none is written
    Write-Warning 'PowerShell does not run scripts on this machine, so dojo and claude --dojo were left out. To have them, run:  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned  and then this script again.'
  }
  & node -e "process.exit(require('node:module').registerHooks ? 0 : 1)"
  if ($LASTEXITCODE -ne 0) { Write-Warning "the dojo command needs Node 22.15 or newer; this is $(& node --version)" }
}

Write-Host "`nDone. Open a new terminal, start claude, and type /dojo"
if (-not $NoDashboard) { Write-Host "The dashboard's icons need a Nerd Font (https://www.nerdfonts.com)." }
if ($isWindowsHere) {
  Write-Host @'

On Windows these parts do not work yet (the rest does its work without them):
  - going to a session that has a window of its own: from /plist, by /go or by a click on a notification
  - in /dojo war: another Claude process called by the general, and a git worktree for each soldier
    (keep "One shared folder")
'@
}
