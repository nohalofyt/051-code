<#
  Preview headless do skin do 051 CODE.
  Copia os assets que o overlay espera ao lado da pagina (sounds/ e wordmark) e abre o
  tools/preview/index.html no Edge headless, com screenshot ou dump do DOM.

  Uso:
    powershell -ExecutionPolicy Bypass -File tools\preview\shot.ps1 -Hash '#settings' -Out $env:TEMP\preview.png
    powershell -ExecutionPolicy Bypass -File tools\preview\shot.ps1 -Hash '#test' -DumpDom -Out $env:TEMP\dom.html
#>
param(
  [string]$Hash = '',
  [string]$Out = (Join-Path $env:TEMP 'archive-preview.png'),
  [int]$W = 1440,
  [int]$H = 900,
  [switch]$DumpDom,
  [int]$Budget = 4000
)
$ErrorActionPreference = 'Stop'
$preview = $PSScriptRoot
$renderer = Join-Path (Split-Path (Split-Path $preview -Parent) -Parent) 'overlay\renderer'
if (-not (Test-Path (Join-Path $renderer 'archive-custom.js'))) { throw "overlay/renderer nao encontrado em $renderer" }

Copy-Item (Join-Path $renderer 'archive-wordmark.svg') (Join-Path $preview 'archive-wordmark.svg') -Force
$srcSounds = Join-Path $renderer 'sounds'
$dstSounds = Join-Path $preview 'sounds'
if (-not (Test-Path $dstSounds)) { New-Item -ItemType Directory -Path $dstSounds | Out-Null }
Get-ChildItem $srcSounds -File | ForEach-Object { Copy-Item $_.FullName (Join-Path $dstSounds $_.Name) -Force }

$edgeCandidates = @(
  'C:\Program Files (x86)\Microsoft\EdgeCore\159.0.4402.78\msedge.exe'
) + @(Get-ChildItem 'C:\Program Files (x86)\Microsoft\EdgeCore' -Directory -ErrorAction SilentlyContinue | Sort-Object Name -Descending | ForEach-Object { Join-Path $_.FullName 'msedge.exe' }) + @(
  'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files\Microsoft\Edge\Application\msedge.exe'
)
$edge = $edgeCandidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $edge) { throw 'msedge.exe nao encontrado' }

$url = ([Uri](Join-Path $preview 'index.html')).AbsoluteUri + $Hash
$prof = Join-Path $env:TEMP 'opencode\edge-preview-profile'
if (Test-Path $Out) { Remove-Item $Out -Force }

$common = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', "--user-data-dir=$prof")

if ($DumpDom) {
  $dom = & $edge @common "--window-size=$W,$H" "--virtual-time-budget=$Budget" '--dump-dom' $url 2>$null
  [System.IO.File]::WriteAllText($Out, ($dom -join "`n"), [System.Text.UTF8Encoding]::new($false))
} else {
  $p = Start-Process -FilePath $edge -ArgumentList ($common + @("--window-size=$W,$H", "--virtual-time-budget=$Budget", "--screenshot=$Out", $url)) -PassThru -Wait -WindowStyle Hidden
  if (-not (Test-Path $Out)) { Write-Output "FAILED exit=$($p.ExitCode)" }
}

if (Test-Path $Out) { Write-Output "ok $((Get-Item $Out).Length) bytes -> $Out" } else { Write-Output "no output: $Out" }
