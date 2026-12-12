# Builds the fighters of the arena screen: fighters/hq/<name>.glb.
#
#   powershell -ExecutionPolicy Bypass -File tools\arena-fighters.ps1                 all four
#   powershell -ExecutionPolicy Bypass -File tools\arena-fighters.ps1 -Only kiko      one of them
#   ... -NoPack                                                                       measure and take the pictures only
#
# An arena fighter has the phone model's four moves (idle, win, lose, strike) and, for the sparring while a match is
# on, seven more strikes (spar1..spar7), four answers to a strike (hurt1 on the head, hurt2 on the body, block1,
# dodge1) and four steps (stepf1, stepf2 forward, stepb1, stepb2 back), with 2048-pixel textures. The phone models
# (fighters/<name>.glb) are not touched.
# At the end the fighters that were built get Tal's skin tone (tools\skin-tone.py, which says why); Tal is the measure.
# It needs Blender 4.5, Node (cd tools; npm install), Python with Pillow and numpy, and the owner's private folder
# (meshy\<name>\rigged.glb and the Mixamo moves in mixamo\), which is looked for next to this repository.
# For each strike it prints a HIT line: put hit, reach, side and up in fighters/fighters.js. Look at the pictures
# in <Work>\shots (every move, and the close ones of hands and back) before showing a fighter.
param(
  [string[]]$Only = @('avsha', 'kiko', 'idan', 'tal'),
  [string]$Private = (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'fight-night-private'),
  [string]$Blender = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe',
  [string]$Work = (Join-Path $env:TEMP 'fnr-arena'),   # a short path: Blender cannot open paths over 260 characters
  [switch]$NoPack
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path $Blender)) { $found = Get-Command blender -ErrorAction SilentlyContinue; if ($found) { $Blender = $found.Source } else { throw "Blender was not found at $Blender. Pass -Blender <path to blender.exe>." } }
if (-not (Test-Path (Join-Path $Private 'mixamo'))) { throw "The private folder was not found at $Private. Pass -Private <folder>." }
New-Item -ItemType Directory -Force (Join-Path $Work 'shots') | Out-Null

# Every strike: the Mixamo file, the seconds of it that are kept, and what else it needs.
$Moves = @{
  jab    = @{ f = 'jab.fbx' }
  cross  = @{ f = 'cross punch.fbx'; cut = '0.6-1.8' }
  hook   = @{ f = 'hook punch.fbx'; cut = '0.65-1.85' }
  upper  = @{ f = 'uppercut.fbx' }
  high   = @{ f = 'mma kick high.fbx'; cut = '0.2-1.6' }
  round  = @{ f = 'mma kick roundhouse.fbx'; cut = '0.2-1.45' }
  side   = @{ f = 'side kick.fbx'; cut = '0.15-1.45' }
  low    = @{ f = 'mma kick low.fbx' }
  spin   = @{ f = 'mma kick spinning back.fbx'; cut = '0.35-1.75'; more = '--travel-{0}=0.5 --side-{0}=0' }
  thrust = @{ f = 'thrust kick.fbx'; cut = '0.7-1.9' }
  bencao = @{ f = 'bencao.fbx' }
}
# What the one struck answers with, and the steps they walk with: the same for everybody. A step and the dodge keep
# their travel across the floor (the arena moves the fighter by exactly that, so the feet stay planted); the others
# are held on the spot.
$React = [ordered]@{
  hurt1  = @{ f = 'hit to head medium.fbx'; still = $true }
  hurt2  = @{ f = 'hit to body.fbx'; still = $true }
  block1 = @{ f = 'body block.fbx'; cut = '1.05-1.9'; still = $true }
  dodge1 = @{ f = 'dodging retreat.fbx'; cut = '0.15-1.6' }
  stepf1 = @{ f = 'step forward short.fbx' }
  stepf2 = @{ f = 'step forward medium.fbx' }
  stepb1 = @{ f = 'step backward short.fbx' }
  stepb2 = @{ f = 'step backward medium.fbx' }
}
# The fighters: the four moves and their options are those of the phone models (SETUP.md has the table).
$Fighters = @{
  avsha = @{ idle = 'Idle.fbx'; win = 'Victory.fbx'; lose = 'Knocked Out.fbx'; strike = 'hook punch.fbx'
             spar = 'jab', 'cross', 'upper', 'high', 'side', 'low', 'spin'
             opts = '--cut-win=1.0-4.4 --cut-lose=0.8-4.9 --travel-lose=0.2 --side-lose=0 --land-lose --retouch=0.104,0.012,1.372,0.035 --cut-strike=0.65-1.85' }
  kiko  = @{ idle = 'mma idle.fbx'; win = 'taunt threatening.fbx'; lose = 'fall sweep.fbx'; strike = 'mma kick roundhouse.fbx'
             spar = 'jab', 'cross', 'upper', 'hook', 'high', 'low', 'thrust'
             opts = '--cut-win=0.3-3.6 --cut-lose=0.5-2.5 --travel-lose=0.3 --side-lose=0 --land-lose --cut-strike=0.2-1.45' }
  idan  = @{ idle = 'bouncing fight idle.fbx'; win = 'cheering.fbx'; lose = 'standing react death backward.fbx'; strike = 'side kick.fbx'
             spar = 'jab', 'cross', 'hook', 'upper', 'round', 'low', 'spin'
             opts = '--cut-lose=0.7-3.6 --travel-lose=0.25 --side-lose=0 --land-lose --cut-strike=0.15-1.45' }
  tal   = @{ idle = 'ginga variation 1.fbx'; win = 'celebrate backflip.fbx'; lose = 'Flying Back Death.fbx'; strike = 'martelo 2.fbx'
             spar = 'jab', 'upper', 'high', 'round', 'bencao', 'low', 'spin'
             opts = '--travel-idle=0.3 --side-idle=0.35 --centre-idle --travel-lose=0 --side-lose=0 --land-lose' }
}

$running = foreach ($f in $Only) {
  $c = $Fighters[$f]; if (-not $c) { throw "No fighter named $f." }
  $clips = ('idle', 'win', 'lose', 'strike' | ForEach-Object { '"{0}={1}\mixamo\{2}"' -f $_, $Private, $c[$_] }) -join ' '
  $extra = ''
  $i = 0
  foreach ($k in $c.spar) {
    $i++; $n = "spar$i"; $m = $Moves[$k]
    $clips += ' "{0}={1}\mixamo\{2}"' -f $n, $Private, $m.f
    if ($m.cut) { $extra += " --cut-$n=$($m.cut)" }
    if ($m.more) { $extra += ' ' + ($m.more -f $n) }
  }
  foreach ($n in $React.Keys) {
    $m = $React[$n]
    $clips += ' "{0}={1}\mixamo\{2}"' -f $n, $Private, $m.f
    $extra += $(if ($m.still) { " --travel-$n=0 --side-$n=0" } else { " --side-$n=0" })
    if ($m.cut) { $extra += " --cut-$n=$($m.cut)" }
  }
  $a = '--background --python "{0}\tools\blender\mixamo_fighter.py" -- "{1}\meshy\{2}\rigged.glb" "{3}\{2}-raw.glb" {4} {5}{6} "--shots={3}\shots\{2}"' -f $repo, $Private, $f, $Work, $clips, $c.opts, $extra
  Start-Process -FilePath $Blender -ArgumentList $a -NoNewWindow -PassThru -RedirectStandardOutput "$Work\$f.log" -RedirectStandardError "$Work\$f.err"
}
$running | Wait-Process

foreach ($f in $Only) {
  "== $f =="
  Select-String -Path "$Work\$f.log" -Pattern '^HIT|^WROTE|Traceback|Error' | ForEach-Object { $_.Line -replace ' \(key \d+ of \d+\)', '' -replace ' \((\w+), metres[^;]*;.*$', ' ($1)' }
  if (-not $NoPack) {
    Push-Location (Join-Path $repo 'tools')
    node build-fighter.mjs "$Work\$f-raw.glb" "$repo\fighters\hq\$f.glb" "$Work\tmp-$f" --tex=2048 2>&1 | Select-String -Pattern '^wrote|rror' | ForEach-Object { $_.Line }
    Pop-Location
  }
}
# One skin tone for the crew, Tal's. A model that has it already is left alone.
$tone = @($Only | Where-Object { $_ -ne 'tal' } | ForEach-Object { "$repo\fighters\hq\$_.glb" })
if (-not $NoPack -and $tone) {
  if (Get-Command python -ErrorAction SilentlyContinue) { python -I "$repo\tools\skin-tone.py" @tone --like "$repo\fighters\hq\tal.glb" }
  else { "Python was not found, so the skin tone was not set: run tools\skin-tone.py on the new models (its first lines say how)." }
}
"Pictures of every move: $Work\shots"
