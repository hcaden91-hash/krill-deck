# Krill Deck's helper. Chrome starts it when the panel asks, and it stops when it's done.
# It does three things: ask Claude Code a question, put a new version of Krill Deck in place, and open Claude Code to sign in.
# Works on Windows PowerShell 5.1. Nothing may be printed: what goes out is read by Chrome.
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path; $root = Split-Path -Parent $here
$utf8 = New-Object System.Text.UTF8Encoding $false
$in = [Console]::OpenStandardInput(); $out = [Console]::OpenStandardOutput()
$windows = [Environment]::OSVersion.Platform -eq 'Win32NT'

function Read-Bytes([int]$n) {
  $b = New-Object byte[] $n; $at = 0
  while ($at -lt $n) { $r = $in.Read($b, $at, $n - $at); if ($r -le 0) { return $null }; $at += $r }
  return ,$b
}
function Send($o) {
  $b = $utf8.GetBytes((ConvertTo-Json $o -Compress -Depth 4))
  $out.Write([BitConverter]::GetBytes([int]$b.Length), 0, 4); $out.Write($b, 0, $b.Length); $out.Flush()
}

function Find-Claude {
  $h = [Environment]::GetFolderPath('UserProfile'); $places = @()
  if ($windows) { $names = @('claude.exe', 'claude.cmd') } else { $names = @('claude') }
  foreach ($d in ($env:PATH -split [IO.Path]::PathSeparator)) { if ($d) { $places += $d.Trim('"') } }
  $places += [IO.Path]::Combine($h, '.local', 'bin')
  if ($windows) { $places += "$env:APPDATA\npm"; $places += "$env:LOCALAPPDATA\Microsoft\WinGet\Links" }
  foreach ($p in $places) { foreach ($n in $names) { try { $f = [IO.Path]::Combine($p, $n); if ([IO.File]::Exists($f)) { return $f } } catch { } } }
  if ($windows) { # the copy that comes with the Claude desktop app, newest first
    foreach ($g in @("$env:APPDATA\Claude\claude-code\*\claude.exe", "$env:LOCALAPPDATA\Packages\Claude_*\LocalCache\Roaming\Claude\claude-code\*\claude.exe")) {
      $f = Get-ChildItem -Path $g -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
      if ($f) { return $f.FullName }
    }
  }
  return $null
}

function Ask-Claude([string]$text) {
  $exe = Find-Claude; if (-not $exe) { Send @{ done = $true; error = 'missing' }; return }
  $line = '-p --model sonnet --effort low --tools "" --strict-mcp-config --setting-sources "" --no-session-persistence --disable-slash-commands --output-format stream-json --verbose --include-partial-messages --system-prompt "You answer trivia prompts. Reply only with the JSON lines asked for."'
  $i = New-Object Diagnostics.ProcessStartInfo
  if ($exe -like '*.cmd') { $i.FileName = $env:ComSpec; $i.Arguments = '/d /s /c ""' + $exe + '" ' + $line + '"' } else { $i.FileName = $exe; $i.Arguments = $line }
  $i.UseShellExecute = $false; $i.CreateNoWindow = $true; $i.RedirectStandardInput = $true; $i.RedirectStandardOutput = $true; $i.RedirectStandardError = $true
  $i.StandardOutputEncoding = $utf8; $i.WorkingDirectory = [IO.Path]::GetTempPath()
  foreach ($k in 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDECODE') { [void]$i.EnvironmentVariables.Remove($k) } # your own plan, never a paid key
  $p = [Diagnostics.Process]::Start($i)
  $err = $p.StandardError.ReadToEndAsync()
  $b = $utf8.GetBytes($text); $p.StandardInput.BaseStream.Write($b, 0, $b.Length); $p.StandardInput.BaseStream.Flush(); $p.StandardInput.Close()
  $all = ''; $bad = ''; $sent = 0
  while ($null -ne ($l = $p.StandardOutput.ReadLine())) {
    if ($l.Length -lt 2 -or $l[0] -ne '{') { continue }
    try { $m = ConvertFrom-Json $l } catch { continue }
    if ($m.type -eq 'stream_event' -and $m.event.delta.type -eq 'text_delta') { $all += $m.event.delta.text }
    if ($m.type -eq 'result') { if ($m.is_error) { $bad = [string]$m.result; if (-not $bad) { $bad = 'error' } } elseif (-not $all) { $all = [string]$m.result } ; break }
    $whole = $all.LastIndexOf('}') + 1 # every answer is one {...}: pass each on as soon as it's whole
    if ($whole -gt $sent) { $sent = $whole; Send @{ text = $all.Substring(0, $whole) } }
  }
  if (-not $bad -and -not $all) { if ($p.WaitForExit(2000)) { $bad = [string]$err.Result }; if (-not $bad) { $bad = 'nothing came back' } }
  try { if (-not $p.HasExited -and -not $p.WaitForExit(1500)) { $p.Kill() } } catch { }
  $why = ''
  if ($bad) { if ($bad -match 'log ?in|logged|auth|401|api key') { $why = 'login' } elseif ($bad -match 'limit|credit|quota|429') { $why = 'limit' } else { $why = 'other' } }
  Send @{ done = $true; text = $all; error = $why }
}

function Get-Sha([byte[]]$b) { $s = [Security.Cryptography.SHA256]::Create(); try { return ([BitConverter]::ToString($s.ComputeHash($b)) -replace '-', '').ToLower() } finally { $s.Dispose() } }

# New files are all downloaded and checked first. Only then do they replace the old ones, the version last.
function Update-Deck {
  $mine = (ConvertFrom-Json ([IO.File]::ReadAllText([IO.Path]::Combine($root, 'panel', 'manifest.json'), $utf8))).version
  $claude = [bool](Find-Claude); $src = [IO.Path]::Combine($here, 'source.txt')
  if (-not [IO.File]::Exists($src)) { return @{ version = $mine; claude = $claude; error = 'no source' } }
  $base = [IO.File]::ReadAllText($src).Trim().TrimEnd('/')
  if ($base -notmatch '^https://raw\.githubusercontent\.com/[\w.-]+/[\w.-]+/[\w.-]+$' -and -not ($env:KRILL_TEST -and $base -like 'http://127.0.0.1:*')) { return @{ version = $mine; claude = $claude; error = 'source' } }
  try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }
  $web = New-Object Net.WebClient
  try {
    $list = ConvertFrom-Json ($utf8.GetString($web.DownloadData("$base/version.json?t=" + [DateTime]::UtcNow.Ticks)))
    if ([version]$list.version -le [version]$mine) { return @{ version = $mine; claude = $claude } }
    $got = @()
    foreach ($f in $list.files.PSObject.Properties) {
      if ($f.Name -notmatch '^(panel|host)/[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)+$' -or $f.Name -like '*/source.txt' -or $f.Name -like '*/notes.json') { throw "a file it doesn't expect: $($f.Name)" }
      $to = [IO.Path]::Combine($root, ($f.Name -replace '/', [string][IO.Path]::DirectorySeparatorChar))
      if ([IO.File]::Exists($to) -and (Get-Sha ([IO.File]::ReadAllBytes($to))) -eq $f.Value) { continue }
      $b = $web.DownloadData("$base/$($f.Name)?v=" + $list.version)
      if ((Get-Sha $b) -ne $f.Value) { throw 'a file came in damaged, or is still on its way' }
      $got += New-Object PSObject -Property @{ To = $to; Bytes = $b; Last = ($f.Name -eq 'panel/manifest.json') }
    }
    $got = @($got | Sort-Object -Property Last)
    foreach ($g in $got) { [IO.File]::WriteAllBytes($g.To + '.new', $g.Bytes) }
    foreach ($g in $got) { [IO.File]::Copy($g.To + '.new', $g.To, $true); [IO.File]::Delete($g.To + '.new') }
    return @{ version = [string]$list.version; claude = $claude; updated = $true }
  } catch { $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }; return @{ version = $mine; claude = $claude; error = $e.Message } } finally { $web.Dispose() }
}

function Open-Claude {
  $exe = Find-Claude
  if ($windows) { if ($exe) { [void](Start-Process -FilePath $env:ComSpec -ArgumentList ('/k ""' + $exe + '""') -WorkingDirectory ([Environment]::GetFolderPath('UserProfile'))) } else { [void](Start-Process 'https://claude.com/product/claude-code') } }
  return @{ claude = [bool]$exe }
}

try {
  $n = Read-Bytes 4; if ($null -eq $n) { exit 0 }
  $len = [BitConverter]::ToInt32($n, 0); if ($len -lt 2 -or $len -gt 200000) { exit 1 }
  $m = ConvertFrom-Json ($utf8.GetString((Read-Bytes $len)))
  switch ($m.do) {
    'ask' { Ask-Claude ([string]$m.text) }
    'update' { Send (Update-Deck) }
    'signin' { Send (Open-Claude) }
    default { Send @{ error = 'what?' } }
  }
} catch { try { Send @{ done = $true; error = 'other'; detail = [string]$_.Exception.Message } } catch { } }
