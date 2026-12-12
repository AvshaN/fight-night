# The arena screen in its own window on this PC, with one double click.
#
#   powershell -ExecutionPolicy Bypass -File tools\arena.ps1 -Install          put a "Fight Night Arena" shortcut on the desktop
#   powershell -ExecutionPolicy Bypass -File tools\arena.ps1 -Install -Live    the same, for the published app
#   tools\arena.ps1                                                            what the shortcut runs: open the arena
#
# Without -Live it shows the copy of the app in this folder: it starts the local test server (tools\serve.py) if it
# is not running already, and stops it again when the window is closed. With -Live it opens the published app, which
# needs no server (use it once the arena has been released there).
# The window is a browser window without the browser around it (Edge, or Chrome where there is no Edge), full screen
# (-Window: an ordinary window), with a profile of its own: the crew code is asked for once, the first time.
# F11 leaves full screen, Alt+F4 closes the window.
param([switch]$Install, [switch]$Live, [switch]$Window, [int]$Port = 8765, [string]$Site = 'https://avshan.github.io/fight-night/')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

if ($Install) {
  $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Fight Night Arena.lnk'
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
  $s.TargetPath = Join-Path $PSHOME 'powershell.exe'
  $s.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{0}"{1}{2}' -f $PSCommandPath, $(if ($Live) { ' -Live' }), $(if ($Window) { ' -Window' })
  $s.WorkingDirectory = $root
  $s.IconLocation = Join-Path $root 'icons\app.ico'
  $s.WindowStyle = 7
  $s.Description = 'Fight Night Referee: the arena screen'
  $s.Save()
  "Shortcut made: $lnk"
  return
}

function Show-Problem($text) {
  Add-Type -AssemblyName System.Windows.Forms
  [void][System.Windows.Forms.MessageBox]::Show($text, 'Fight Night Arena')
}
function Test-Server {
  try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', $Port); $c.Close(); $true } catch { $false }
}

$url = if ($Live) { $Site.TrimEnd('/') + '/?arena' } else { "http://localhost:$Port/?arena" }
$server = $null
if (-not $Live -and -not (Test-Server)) {
  $py = Get-Command python, py -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $py) { Show-Problem 'Python is needed to show this copy of the app, and it was not found.'; return }
  $server = Start-Process -FilePath $py.Source -ArgumentList ('"{0}" {1}' -f (Join-Path $root 'tools\serve.py'), $Port) -WorkingDirectory $root -WindowStyle Hidden -PassThru
  for ($i = 0; $i -lt 60 -and -not (Test-Server); $i++) { Start-Sleep -Milliseconds 100 }
  if (-not (Test-Server)) { Show-Problem "The app's local server did not start (port $Port)."; return }
}

$browser = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
             "$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
             "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $browser) { Start-Process $url; return }   # neither Edge nor Chrome: a tab in whatever opens web pages here

$data = Join-Path $env:LOCALAPPDATA 'FightNightArena'
$flags = @("--app=$url", "--user-data-dir=`"$data`"", '--no-first-run', '--no-default-browser-check', $(if ($Window) { '--start-maximized' } else { '--start-fullscreen' }))
$shown = Start-Process -FilePath $browser -ArgumentList $flags -PassThru
$shown.WaitForExit()
if ($server -and -not $server.HasExited) { Stop-Process -Id $server.Id -Force }
