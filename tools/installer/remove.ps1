# Takes out what Install.bat put in: Krill Deck's own folder and its two registry entries. Nothing else.
$name = 'com.krilldeck.host'; $root = Join-Path $env:LOCALAPPDATA 'KrillDeck'
foreach ($b in 'Google\Chrome', 'Microsoft\Edge') { Remove-Item -Path "HKCU:\Software\$b\NativeMessagingHosts\$name" -Force -ErrorAction SilentlyContinue }
foreach ($d in 'panel', 'host') { $p = Join-Path $root $d; if (Test-Path -LiteralPath $p) { Remove-Item -LiteralPath $p -Recurse -Force } }
Write-Host 'Krill Deck is removed. In chrome://extensions, press Remove on it too.'
