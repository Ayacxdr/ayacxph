param(
    [Parameter(Mandatory)][string]$Destination
)

$ErrorActionPreference = 'Stop'
$source = Split-Path -Parent $PSScriptRoot
$outputPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
if (Test-Path -LiteralPath $outputPath) {
    throw "Elige un directorio nuevo para el artefacto: $outputPath"
}

$domain = (Get-Content -Raw -LiteralPath (Join-Path $source 'CNAME')).Trim()
if ($domain -ne 'ayacxph.com') { throw "Dominio inesperado: $domain" }

$site = Join-Path $source 'dist'
if (!(Test-Path -LiteralPath (Join-Path $site 'index.html') -PathType Leaf)) {
    throw 'Falta la portada en dist'
}
New-Item -ItemType Directory -Path $outputPath | Out-Null
Get-ChildItem -LiteralPath $site -Force | Copy-Item -Destination $outputPath -Recurse -Force
foreach ($file in @('CNAME', 'robots.txt', 'servicios.html', 'CREDITS.md', 'asset-manifest.json')) {
    Copy-Item -LiteralPath (Join-Path $source $file) -Destination $outputPath
}

$manifest = Get-Content -Raw -LiteralPath (Join-Path $outputPath 'asset-manifest.json') | ConvertFrom-Json
if (!$manifest.files -or $manifest.files.Count -ne $manifest.count) { throw 'Manifiesto incompleto' }
foreach ($photo in $manifest.files) {
    $hash = Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $outputPath $photo.path)
    if ($hash.Hash -ne $photo.sha256) { throw "JPEG distinto al original: $($photo.path)" }
}
Write-Output "Artefacto listo en $outputPath con $($manifest.files.Count) originales verificados."
