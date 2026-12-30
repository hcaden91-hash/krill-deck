# Puts Krill Deck in its own folder and tells Chrome and Edge about its helper. Only for you: it needs no administrator.
param([string]$Root = '', [switch]$NoWindows)
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$from = Split-Path -Parent $MyInvocation.MyCommand.Path; $id = 'feloiocdbjekbiglbdeeabbkfmlbppjm'; $name = 'com.krilldeck.host'
if (-not $Root) { $Root = [IO.Path]::Combine($env:LOCALAPPDATA, 'KrillDeck') }
$panel = [IO.Path]::Combine($Root, 'panel'); $hostDir = [IO.Path]::Combine($Root, 'host')
foreach ($d in 'panel', 'host') {
  $to = [IO.Path]::Combine($Root, $d); [void][IO.Directory]::CreateDirectory($to)
  foreach ($f in Get-ChildItem -LiteralPath ([IO.Path]::Combine($from, $d)) -File) { $t = [IO.Path]::Combine($to, $f.Name); Copy-Item -LiteralPath $f.FullName -Destination $t -Force; if (-not $NoWindows) { Unblock-File -LiteralPath $t } }
}
$json = [IO.Path]::Combine($hostDir, "$name.json")
$run = [IO.Path]::Combine($hostDir, $(if ($NoWindows) { 'host.sh' } else { 'host.bat' }))
$text = ConvertTo-Json @{ name = $name; description = 'Krill Deck helper'; path = $run; type = 'stdio'; allowed_origins = @("chrome-extension://$id/") }
[IO.File]::WriteAllText($json, $text, (New-Object System.Text.UTF8Encoding $false))
if ($NoWindows) { exit 0 }
foreach ($b in 'Google\Chrome', 'Microsoft\Edge') { $k = "HKCU:\Software\$b\NativeMessagingHosts\$name"; [void](New-Item -Path $k -Force); Set-Item -Path $k -Value $json }
Set-Clipboard -Value $panel
Write-Host ''
Write-Host '  Krill Deck is in place. Now add it to Chrome (only this once):' -ForegroundColor Green
Write-Host ''
Write-Host '   1. In Chrome, open  chrome://extensions'
Write-Host '   2. If an older Krill Deck is there, press Remove on it.'
Write-Host '   3. Turn on Developer mode, at the top right, and leave it on.'
Write-Host '   4. Press Load unpacked, click the folder name box, press Ctrl+V, then Select Folder.'
Write-Host "      (the folder is already copied: $panel)"
Write-Host ''
Write-Host '  After that it updates by itself. You can delete the folder you unzipped.'
Write-Host ''
