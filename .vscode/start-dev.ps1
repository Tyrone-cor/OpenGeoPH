$ErrorActionPreference = 'Stop'

$projectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
Set-Location -LiteralPath $projectRoot

$projectNode = Join-Path $projectRoot '.tooling\lts\node_modules\node\bin'
$projectPnpm = Join-Path $projectRoot '.tooling\node_modules\.bin'
$env:Path = "$projectNode;$projectPnpm;$env:Path"

$node = Get-Command node.exe -ErrorAction SilentlyContinue
if (-not $node) {
    throw 'Install Node.js 26 LTS and reopen VS Code.'
}

$nodeVersion = [version](& $node.Source -p 'process.versions.node')
if ($nodeVersion.Major -lt 26 -and ($nodeVersion.Major -ne 24 -or $nodeVersion.Minor -lt 15)) {
    throw "OpenGeoPH requires Node.js 26 LTS or Node.js 24.15+. Found $nodeVersion at $($node.Source)."
}

$pnpm = Get-Command pnpm.cmd,pnpm.exe -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $pnpm) {
    throw 'Install pnpm 12.26.0 and reopen VS Code.'
}

# The Astro proxy can identify a running OpenGeoPH preview on the usual ports.
$preview = $null
try {
    $preview = Invoke-RestMethod -Uri 'http://localhost:4321/api/v1' -TimeoutSec 2
} catch {
    Write-Verbose 'No OpenGeoPH preview responded on port 4321.'
}

if ($preview.data.name -eq 'OpenGeoPH') {
    Write-Host 'OpenGeoPH is already running at http://localhost:4321/.'
    exit 0
}

Write-Host "Starting OpenGeoPH with Node.js $nodeVersion from $($node.Source)."
& $pnpm.Source dev
exit $LASTEXITCODE
