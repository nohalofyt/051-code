# Gera o icone do 051 CODE: placa preta arredondada com o wordmark "051" em blocos
# angulares (os mesmos glifos da marca, medidos em grade de 256 px, sem o texto
# "Vazamentos" que existia no icone antigo). Desenha em vetor por tamanho para ficar
# nitido de 16 a 512. Cada tamanho sai como BGRA cru e o tools/icon-encode.mjs monta
# os PNGs otimizados (filtro adaptativo + deflate 9) e o archive.ico multi-tamanho.
# Saida: overlay/assets/archive.ico, archive-256.png, linux/{32,64,128}.png,
# overlay/renderer/{archive-icon.png, favicon-96x96-v3.png, apple-touch-icon-v3.png,
# social-share.png, favicon-v3.ico, favicon-v3.svg, archive-wordmark.svg}.
param(
    [string]$OutDir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'overlay\assets'),
    [string]$RendererDir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'overlay\renderer')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$project = Split-Path -Parent $PSScriptRoot
$sizes = @(16, 24, 32, 48, 64, 96, 128, 180, 256, 512)

function New-RoundRectPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

# Glifos do wordmark "051" em coordenadas de 256 px. Sao poligonos retos com cantos
# cortados a 45 graus; o "0" tem contra-forma (preenchimento alternado).
$GLYPHS = @(
    # 0: canto superior esquerdo cortado; canto inferior direito cortado; miolo retangular
    @(
        @(@(11, 79), @(31, 58), @(93, 58), @(93, 179), @(75, 197), @(11, 197)),
        @(@(40, 83), @(64, 83), @(64, 168), @(40, 168))
    ),
    # 5: barra superior, haste esquerda, barra do meio com corte diagonal, haste direita,
    # barra inferior com canto esquerdo cortado
    @(
        , @(@(107, 58), @(178, 58), @(178, 84), @(135, 84), @(135, 110), @(162, 110), @(182, 130), @(182, 197), @(125, 197), @(107, 179), @(107, 171), @(154, 171), @(154, 137), @(107, 137))
    ),
    # 1: haste cheia com bandeira diagonal no topo esquerdo
    @(
        , @(@(217, 57), @(246, 57), @(246, 197), @(217, 197), @(217, 94), @(196, 94), @(196, 76))
    )
)

function New-WordmarkPath([single]$scale) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.FillMode = [System.Drawing.Drawing2D.FillMode]::Alternate
    foreach ($glyph in $GLYPHS) {
        foreach ($poly in $glyph) {
            $pts = New-Object 'System.Drawing.PointF[]' $poly.Count
            for ($i = 0; $i -lt $poly.Count; $i++) {
                $p = $poly[$i]
                $pts[$i] = [System.Drawing.PointF]::new([single]($p[0] * $scale), [single]($p[1] * $scale))
            }
            $path.AddPolygon($pts)
        }
    }
    return $path
}

function New-IconBitmap([int]$size) {
    $s = $size / 256.0
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    $inset = 4 * $s
    $plate = New-RoundRectPath $inset $inset ($size - 2 * $inset) ($size - 2 * $inset) (56 * $s)

    # Placa escura com leve gradiente vertical (topo grafite, base quase preta).
    $c1 = [System.Drawing.Color]::FromArgb(255, 24, 27, 29)
    $c2 = [System.Drawing.Color]::FromArgb(255, 6, 7, 8)
    $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush((New-Object System.Drawing.PointF 0, 0), (New-Object System.Drawing.PointF 0, $size), $c1, $c2)
    $g.FillPath($grad, $plate)
    $grad.Dispose()

    # Wordmark "051" branco com gradiente vertical (branco no topo, cinza claro na base).
    $mark = New-WordmarkPath $s
    $w1 = [System.Drawing.Color]::FromArgb(255, 255, 255, 255)
    $w2 = [System.Drawing.Color]::FromArgb(255, 168, 172, 176)
    $ink = New-Object System.Drawing.Drawing2D.LinearGradientBrush((New-Object System.Drawing.PointF 0, (57 * $s)), (New-Object System.Drawing.PointF 0, (197 * $s)), $w1, $w2)
    $g.FillPath($ink, $mark)
    $ink.Dispose(); $mark.Dispose()

    # Aro claro fino, igual ao resto da familia de icones.
    $border = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(64, 255, 255, 255), [single][Math]::Max(1.0, 2.2 * $s))
    $g.DrawPath($border, $plate)
    $border.Dispose(); $plate.Dispose(); $g.Dispose()
    return $bmp
}

function Save-BgraRaw([System.Drawing.Bitmap]$bmp, [string]$file) {
    $rect = New-Object System.Drawing.Rectangle 0, 0, $bmp.Width, $bmp.Height
    $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadOnly, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
        $len = $data.Stride * $bmp.Height
        $buf = New-Object byte[] $len
        [Runtime.InteropServices.Marshal]::Copy($data.Scan0, $buf, 0, $len)
    } finally {
        $bmp.UnlockBits($data)
    }
    [System.IO.File]::WriteAllBytes($file, $buf)
}

$rawDir = Join-Path ([System.IO.Path]::GetTempPath()) '051-icon-raw'
if (Test-Path $rawDir) { Remove-Item $rawDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $rawDir | Out-Null
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
New-Item -ItemType Directory -Force -Path $RendererDir | Out-Null

foreach ($sz in $sizes) {
    $bmp = New-IconBitmap $sz
    Save-BgraRaw $bmp (Join-Path $rawDir ("{0}.bgra" -f $sz))
    $bmp.Dispose()
}

& node (Join-Path $PSScriptRoot 'icon-encode.mjs') $rawDir $project
if ($LASTEXITCODE -ne 0) { throw "icon-encode.mjs falhou (exit $LASTEXITCODE)" }
Remove-Item $rawDir -Recurse -Force -ErrorAction SilentlyContinue

# SVGs da marca carregam o PNG mestre otimizado embutido (sem fonte externa).
$pngBytes = [System.IO.File]::ReadAllBytes((Join-Path $OutDir 'archive-256.png'))
$b64 = [Convert]::ToBase64String($pngBytes)
$svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="051 CODE"><image width="256" height="256" href="data:image/png;base64,' + $b64 + '"/></svg>'
$utf8 = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $RendererDir 'archive-wordmark.svg'), $svg, $utf8)
[System.IO.File]::WriteAllText((Join-Path $RendererDir 'favicon-v3.svg'), $svg, $utf8)

Write-Host ("icone 051 gerado: archive.ico {0} bytes; archive-256.png {1} bytes" -f (Get-Item (Join-Path $OutDir 'archive.ico')).Length, (Get-Item (Join-Path $OutDir 'archive-256.png')).Length)
