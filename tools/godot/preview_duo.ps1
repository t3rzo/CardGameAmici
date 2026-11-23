param([ValidateSet('ugo','cesarini')][string]$Actor = 'ugo')
$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$godot = Join-Path $projectRoot '.tools/godot/windows/Godot_v4.7.2-stable_win64.exe'
if ($env:GODOT_BIN) { $godot = $env:GODOT_BIN }
if (-not (Test-Path -LiteralPath $godot)) { throw 'Imposta GODOT_BIN al percorso di Godot 4.7.2.' }
$env:APPDATA = Join-Path $projectRoot '.tools/profile'
New-Item -ItemType Directory -Force -Path $env:APPDATA | Out-Null
& $godot --headless --path (Join-Path $projectRoot 'godot') --editor --import --quit
& $godot --path (Join-Path $projectRoot 'godot') --resolution 1280x800 res://review/duo.tscn -- "--actor=$Actor"
