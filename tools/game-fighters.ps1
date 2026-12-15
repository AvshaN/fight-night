# Builds the fighters in the trailer look (from version 5.0):
#   fighters/<name>.glb      for the phones: the four moves (idle, win, lose, strike), 1024-pixel textures
#   fighters/hq/<name>.glb   for the arena screen, which plays the fighting game: every move the game uses, 2048-pixel
#                            textures, and game/moves.json with when and where each strike lands
#
#   powershell -ExecutionPolicy Bypass -File tools\game-fighters.ps1                       all four, both kinds
#   ... -Only kiko            one of them          ... -Kind phone | arena                 one kind
#
# It needs Blender 4.5, Node (cd tools; npm install) and the owner's private folder next to this repository:
# meshy\<name>-trailer\rigged-final.glb (the body, its skin tone and eyes already set) and the Mixamo moves in mixamo\.
# For the phones' strike it prints a HIT line: put hit, reach, side and up in fighters/fighters.js.
param(
  [string[]]$Only = @('avsha', 'kiko', 'idan', 'tal'),
  [ValidateSet('both', 'phone', 'arena')][string]$Kind = 'both',
  [string]$Private = (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'fight-night-private'),
  [string]$Blender = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe',
  [string]$Work = (Join-Path $env:TEMP 'fnr-game')   # a short path: Blender cannot open paths over 260 characters
)
$repo = Split-Path -Parent $PSScriptRoot; $mx = Join-Path $Private 'mixamo'
if (-not (Test-Path $mx)) { throw "The private folder was not found at $Private. Pass -Private <folder>." }
New-Item -ItemType Directory -Force $Work | Out-Null

# the phones: stance, win, knockdown and strike, as the crew chose them (SETUP.md has the table)
$Phone = @{
  avsha = 'Idle.fbx', 'Victory.fbx', 'Knocked Out.fbx', 'hook punch.fbx', '--cut-win=1.0-4.4 --cut-lose=0.8-4.9 --travel-lose=0.2 --side-lose=0 --land-lose --cut-strike=0.65-1.85'
  kiko  = 'mma idle.fbx', 'taunt threatening.fbx', 'fall sweep.fbx', 'mma kick roundhouse.fbx', '--cut-win=0.3-3.6 --cut-lose=0.5-2.5 --travel-lose=0.3 --side-lose=0 --land-lose --cut-strike=0.2-1.45'
  idan  = 'bouncing fight idle.fbx', 'cheering.fbx', 'standing react death backward.fbx', 'side kick.fbx', '--cut-lose=0.7-3.6 --travel-lose=0.25 --side-lose=0 --land-lose --cut-strike=0.15-1.45'
  tal   = 'ginga variation 1.fbx', 'celebrate backflip.fbx', 'Flying Back Death.fbx', 'martelo 2.fbx', '--travel-idle=0.3 --side-idle=0.35 --centre-idle --travel-lose=0 --side-lose=0 --land-lose'
}
# the game: the moves everybody has, and each fighter's own (game/engine.js says which clip is which move)
$Shared = [ordered]@{ walkf = 'step forward short'; walkb = 'step backward short'; spar1 = 'jab'; spar3 = 'mma kick low'; hurt1 = 'hit to head medium'; hurt2 = 'hit to body'; block1 = 'body block'
  crouch = 'crouch idle'; dashf = 'step forward medium'; dashb = 'step backward medium'; jump = 'jump in place'; getup = 'getting up knocked down'; spar8 = 'leg sweep front'; spar9 = 'flying kick' }
$Own = @{
  avsha = [ordered]@{ idle = 'Idle'; spar2 = 'hook punch'; spar4 = 'mma kick high'; lose = 'Knocked Out'; win = 'Victory'; spar5 = 'uppercut'; spar6 = 'mma kick spinning back'; spar7 = 'cross punch'; spar10 = 'punch combo' }
  kiko  = [ordered]@{ idle = 'mma idle'; spar2 = 'uppercut'; spar4 = 'mma kick roundhouse'; lose = 'fall sweep'; win = 'taunt threatening'; spar5 = 'thrust kick'; spar6 = 'hook punch'; spar7 = 'hurricane kick'; spar10 = 'elbow uppercut combo' }
  idan  = [ordered]@{ idle = 'bouncing fight idle'; spar2 = 'cross punch'; spar4 = 'side kick'; lose = 'standing react death backward'; win = 'cheering'; spar5 = 'flying knee punch combo'; spar6 = 'mma kick roundhouse'; spar7 = 'headbutt'; spar10 = 'illegal knee muay thai' }
  tal   = [ordered]@{ idle = 'fighting idle'; spar2 = 'elbow cross'; spar4 = 'martelo 2'; lose = 'Flying Back Death'; win = 'celebrate backflip'; spar5 = 'martelo do chau sem mao'; spar6 = 'bencao'; spar7 = 'side kick'; spar10 = 'armada' }
}
$Cuts = @{ avsha = '--cut-win=1.0-4.4', '--cut-lose=0.8-4.9'; kiko = '--cut-win=0.3-3.6', '--cut-lose=0.5-2.5'; idan = , '--cut-lose=0.7-3.6'; tal = @() }

function Invoke-Build([string]$Name, [string]$Tag, [string[]]$Clips, [string[]]$Options, [string]$Out, [int]$Tex) {
  $rig = "$Work\$Name-rig.glb"; Copy-Item "$Private\meshy\$Name-trailer\rigged-final.glb" $rig -Force
  & $Blender --background --python "$repo\tools\blender\mixamo_fighter.py" -- $rig "$Work\$Name-$Tag.glb" @Clips @Options *> "$Work\$Name-$Tag.log"
  Push-Location "$repo\tools"; node build-fighter.mjs "$Work\$Name-$Tag.glb" $Out "$Work\tmp-$Name-$Tag" "--tex=$Tex" *> "$Work\$Name-$Tag.pack.log"; Pop-Location
  "$Name $Tag $([math]::Round((Get-Item $Out).Length / 1MB, 2)) MB"
  Select-String -Path "$Work\$Name-$Tag.log" -Pattern '^HIT|Traceback|Error' | ForEach-Object { '  ' + $_.Line }
}
$moves = @{}; if (Test-Path "$repo\game\moves.json") { (Get-Content "$repo\game\moves.json" -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $moves[$_.Name] = $_.Value } }
foreach ($n in $Only) {
  if ($Kind -ne 'arena') { $p = $Phone[$n]; Invoke-Build $n 'phone' @("idle=$mx\$($p[0])", "win=$mx\$($p[1])", "lose=$mx\$($p[2])", "strike=$mx\$($p[3])") ($p[4] -split ' ') "$repo\fighters\$n.glb" 1024 }
  if ($Kind -ne 'phone') {
    $clips = @(); foreach ($set in $Own[$n], $Shared) { foreach ($k in $set.Keys) { $clips += "$k=$mx\$($set[$k]).fbx" } }
    $lines = Invoke-Build $n 'arena' $clips ($Cuts[$n] + '--travel-lose=0.2', '--side-lose=0', '--land-lose') "$repo\fighters\hq\$n.glb" 2048; $lines[0]; $m = [ordered]@{}
    foreach ($l in $lines) { if ($l -match 'HIT (\w+): hit ([\d.]+).*?reach ([\d.-]+), side ([\d.-]+), up ([\d.-]+) \((\w+)') { $m[$Matches[1]] = [ordered]@{ hit = [double]$Matches[2]; reach = [double]$Matches[3]; side = [double]$Matches[4]; up = [double]$Matches[5]; bone = $Matches[6] } } }
    if ($m.Count) { $moves[$n] = $m }
  }
}
if ($Kind -ne 'phone') { [IO.File]::WriteAllText("$repo\game\moves.json", ($moves | ConvertTo-Json -Depth 5)) }
