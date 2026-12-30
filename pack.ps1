$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
  node build.mjs
  if ($LASTEXITCODE) { throw 'Build failed' }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $file = [IO.File]::Open("$PSScriptRoot/Arena-26.4.zip",[IO.FileMode]::Create)
  try {
    $zip = [IO.Compression.ZipArchive]::new($file,[IO.Compression.ZipArchiveMode]::Create)
    foreach ($path in Get-Content ./out/arena-list.txt) {
      [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,"$PSScriptRoot/out/arena/$path",$path) | Out-Null
    }
    $zip.Dispose()
  } finally { $file.Dispose() }
} finally { Pop-Location }
