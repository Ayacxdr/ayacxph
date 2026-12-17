param(
    [Parameter(Mandatory)][string]$Destination,
    [ValidatePattern('^[0-9a-f]{40}$')][string]$Revision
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
Get-ChildItem -LiteralPath $site -Force |
    Where-Object { !$Revision -or $_.Name -notin @('originales', 'vistas') } |
    Copy-Item -Destination $outputPath -Recurse -Force
foreach ($file in @('CNAME', 'robots.txt', 'servicios.html', 'CREDITS.md', 'asset-manifest.json')) {
    Copy-Item -LiteralPath (Join-Path $source $file) -Destination $outputPath
}

$manifest = Get-Content -Raw -LiteralPath (Join-Path $outputPath 'asset-manifest.json') | ConvertFrom-Json
if (!$manifest.files -or $manifest.files.Count -ne $manifest.count) { throw 'Manifiesto incompleto' }
$originals = [Collections.Hashtable]::new([StringComparer]::Ordinal)
foreach ($photo in $manifest.files) {
    $assetRoot = $outputPath
    if ($Revision -and $photo.path.StartsWith('originales/', [StringComparison]::Ordinal)) {
        # GitHub Raw returns application/octet-stream for these larger JPEGs.
        # Serve them from Pages so that Ver original opens an image in its own tab.
        if ($photo.bytes -ge 10MB) {
            $destinationFile = Join-Path $outputPath $photo.path
            [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($destinationFile)) | Out-Null
            Copy-Item -LiteralPath (Join-Path $site $photo.path) -Destination $destinationFile
            $url = "./$($photo.path)"
        } else {
            $assetRoot = $site
            $encodedPath = ($photo.path.Split('/') | ForEach-Object { [uri]::EscapeDataString($_) }) -join '/'
            $url = "https://raw.githubusercontent.com/Ayacxdr/ayacxph/$Revision/dist/$encodedPath"
        }
        $photo | Add-Member -NotePropertyName url -NotePropertyValue $url
    }
    $file = Get-Item -LiteralPath (Join-Path $assetRoot $photo.path)
    $hash = Get-FileHash -Algorithm SHA256 -LiteralPath $file.FullName
    if ($hash.Hash -ne $photo.sha256 -or $file.Length -ne $photo.bytes) { throw "Archivo distinto al original: $($photo.path)" }
    $originals.Add("./$($photo.path)", $photo)
}

$script = Get-Content -Raw -Encoding utf8 -LiteralPath (Join-Path $outputPath 'config.js')
$assignment = 'window.AYACX_CONFIG = '
$start = $script.IndexOf($assignment, [StringComparison]::Ordinal)
if ($start -lt 0) { throw 'No se encontrÃ³ el catÃ¡logo de la galerÃ­a' }
$catalog = $script.Substring($start + $assignment.Length).Trim().TrimEnd(';') | ConvertFrom-Json
$tracked = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
if ($Revision) {
    git -C $source ls-tree -r --name-only $Revision -- dist/vistas | ForEach-Object { [void]$tracked.Add($_) }
    if ($LASTEXITCODE -ne 0) { throw "No se pudo consultar la revisiÃ³n $Revision" }
}
$homePath = Join-Path $outputPath 'index.html'
$html = [IO.File]::ReadAllText($homePath)
foreach ($photo in $catalog.photos | Where-Object { $_.demo -eq $false }) {
    $entry = $originals[$photo.originalSrc]
    if (!$entry -or $entry.dimensions[0] -ne $photo.width -or $entry.dimensions[1] -ne $photo.height) {
        throw "Ruta o dimensiones del original incorrectas para $($photo.id)"
    }
    $originals.Remove($photo.originalSrc)
    if ($entry.url) {
        if ($photo.src -eq $photo.originalSrc) { $photo.src = $entry.url }
        $html = $html.Replace('href="' + $photo.originalSrc + '"', 'href="' + $entry.url + '"')
        $photo.originalSrc = $entry.url
    }
    $localSet = $photo.srcset
    $index = 0
    $published = foreach ($candidate in $localSet -split ',\s*') {
        if ($candidate -cnotmatch '^\./(vistas/v\d+-[a-f0-9]{20}/(\d+)\.webp) \2w$') { throw "Vista incorrecta: $candidate" }
        $path = $Matches[1]
        $width = $Matches[2]
        $file = Get-Item -LiteralPath (Join-Path $site $path)
        $url = "./$path"
        if ($Revision) {
            # All small strip frames stay on the same origin, even at high density.
            $stripFrame = $photo.id -in $catalog.highlights -and [int]$width -le 720
            if (!$stripFrame -and $index -gt 0 -and $file.Length -lt 10MB -and $tracked.Contains("dist/$path")) {
                $url = "https://raw.githubusercontent.com/Ayacxdr/ayacxph/$Revision/dist/$path"
            } else {
                $destinationFile = Join-Path $outputPath $path
                [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($destinationFile)) | Out-Null
                Copy-Item -LiteralPath $file.FullName -Destination $destinationFile
            }
        }
        "$url ${width}w"
        $index++
    }
    $photo.srcset = $published -join ', '
    $html = $html.Replace($localSet, $photo.srcset)
}
if ($originals.Count) { throw 'Hay originales del manifiesto sin fotografÃ­a asociada' }
if ($Revision) {
    $html = $html -replace 'config\.js\?v=[^"]+', "config.js?v=$Revision"
    [IO.File]::WriteAllText($homePath, $html)
    $prefix = $script.Substring(0, $start + $assignment.Length)
    $json = ConvertTo-Json -InputObject $catalog -Depth 12
    [IO.File]::WriteAllText((Join-Path $outputPath 'config.js'), "$prefix$json;`n")
    $json = ConvertTo-Json -InputObject $manifest -Depth 12
    [IO.File]::WriteAllText((Join-Path $outputPath 'asset-manifest.json'), "$json`n")
}
if ($Revision) {
    $bytes = (Get-ChildItem -LiteralPath $outputPath -Recurse -Force -File | Measure-Object -Property Length -Sum).Sum
    if ($bytes -ge 1000000000) { throw "El artefacto excede el tamaÃ±o de GitHub Pages: $bytes bytes" }
    Write-Output "$bytes bytes para GitHub Pages."
}
Write-Output "Artefacto listo en $outputPath con $($manifest.files.Count) originales verificados."
