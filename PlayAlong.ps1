# Starts the One More Strum server (hidden) and opens the app in its own window.
# The server stops right away when the One More Strum window is closed.
$ErrorActionPreference = 'Stop'
$dir  = $PSScriptRoot
$port = 8765
$url  = "http://localhost:$port/"
Add-Type -AssemblyName System.Windows.Forms
function Say($m) { [void][System.Windows.Forms.MessageBox]::Show($m, 'One More Strum') }
function IsUp {
  try { $r = Invoke-RestMethod -Uri "http://127.0.0.1:$port/api/ping" -TimeoutSec 1; return ($r.app -eq 'playalong') } catch { return $false }
}

if (-not (IsUp)) {
  # use the node.exe that comes with One More Strum (node\node.exe) first; fall back to Node.js installed on the PC
  $nodeExe = Join-Path $dir 'node\node.exe'
  if (-not (Test-Path -LiteralPath $nodeExe)) {
    $found = Get-Command node -ErrorAction SilentlyContinue
    if ($found) { $nodeExe = $found.Source } else { $nodeExe = $null }
  }
  if (-not $nodeExe) { Say "One More Strum needs Node.js, and I could not find it.`nThe One More Strum folder should contain node\node.exe. Put it back, or install Node.js from nodejs.org, then open One More Strum again."; exit 1 }
  Start-Process -FilePath $nodeExe -ArgumentList 'serve.js' -WorkingDirectory $dir -WindowStyle Hidden
  $ok = $false
  for ($i = 0; $i -lt 40; $i++) { Start-Sleep -Milliseconds 250; if (IsUp) { $ok = $true; break } }
  if (-not $ok) { Say "One More Strum could not start. Another program may be using port $port."; exit 1 }
}

# open it as an app window (no tabs or address bar), with its own browser profile so the microphone permission is remembered
$data = if ($env:PLAYALONG_DATA) { $env:PLAYALONG_DATA } else { Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'PlayAlong data' }
$prof = Join-Path $data 'browser-profile'
$cands = @(
  "$env:ProgramFiles (x86)\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$browser = $cands | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if ($browser) {
  Start-Process -FilePath $browser -ArgumentList @("--app=$url", "--user-data-dir=`"$prof`"", '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--window-size=1280,900')
} else {
  Start-Process $url
}
