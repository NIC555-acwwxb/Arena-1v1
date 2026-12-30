param([string]$MC=$env:MC_VERSION_DIR)
$ErrorActionPreference='Stop'
if (-not $MC) { throw 'Pass -MC with a Minecraft Java 26.4 version folder.' }
$MC=(Resolve-Path -LiteralPath $MC).Path
$id=Split-Path $MC -Leaf
$manifest=Get-Content -Raw -LiteralPath "$MC/$id.json" | ConvertFrom-Json
$libraries=foreach ($lib in $manifest.libraries) {
 if ($lib.downloads.artifact -and $lib.name -notmatch 'natives-') {
   $path=Join-Path "$MC/../../libraries" $lib.downloads.artifact.path
   if (Test-Path $path) {(Resolve-Path $path).Path}
 }
}
$root=$PSScriptRoot
$lab=New-Item -Force -ItemType Directory -Path "$root/lab/arena-$(Get-Date -Format yyyyMMdd-HHmmss-fff)"
$old=$env:CLASSPATH
$env:CLASSPATH="$($lab.FullName);$MC/$id.jar;" + ($libraries -join ';')
New-Item -ItemType Directory -Path "$lab/Test/datapacks" | Out-Null
Copy-Item "$root/Arena-26.4.zip" "$lab/Test/datapacks/"
Push-Location $lab
try {
 javac -encoding UTF-8 -d . "$root/ArenaTest.java"
 if($LASTEXITCODE){throw 'compile error'}
 java -Xmx2g -XX:ActiveProcessorCount=5 --enable-native-access=ALL-UNNAMED ArenaTest
 if($LASTEXITCODE){throw 'check failed'}
} finally { Pop-Location; $env:CLASSPATH=$old }
