# Takes Claude Ninja out again and puts your settings back: the same as  .\install.ps1 -Uninstall
& (Join-Path $PSScriptRoot 'install.ps1') -Uninstall
exit $LASTEXITCODE
