# Gera o icone do 051 CODE a partir da arte oficial (art/051-vazamentos.png).
# Saida: overlay/assets/archive-256.png, overlay/assets/archive.ico (multi-tamanho, PNG
# comprimido), overlay/assets/linux/{32,64,128}.png, overlay/renderer/archive-icon.png,
# overlay/renderer/favicon-v3.svg e overlay/renderer/archive-wordmark.svg (PNG embutido).
param(
    [string]$Source = (Join-Path (Split-Path -Parent $PSScriptRoot) 'art\051-vazamentos.png'),
    [string]$OutDir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'overlay\assets'),
    [string]$RendererDir = (Join-Path (Split-Path -Parent $PSScriptRoot) 'overlay\renderer')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
if (-not (Test-Path -LiteralPath $Source)) { throw "arte de origem ausente: $Source" }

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

# Recorte quadrado da arte (cobre o quadro inteiro, ancorado no logo 051 Vazamentos).
$sourceImage = [System.Drawing.Image]::FromFile($Source)
$side = [Math]::Min($sourceImage.Width, $sourceImage.Height)
$sx = [int](($sourceImage.Width - $side) / 2)
$sy = [int](($sourceImage.Height - $side) / 2)

function New-ArchiveBitmap([int]$size) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)
    # Placa arredondada com a arte oficial preenchendo tudo
    $s = $size / 256.0
    $path = New-RoundRectPath ([single](4 * $s)) ([single](4 * $s)) ([single](248 * $s)) ([single](248 * $s)) (56 * $s)
    $g.SetClip($path)
    $g.DrawImage($sourceImage, (New-Object System.Drawing.RectangleF(0, 0, [single]$size, [single]$size)), (New-Object System.Drawing.RectangleF($sx, $sy, $side, $side)), [System.Drawing.GraphicsUnit]::Pixel)
    $g.ResetClip()
    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(110, 255, 255, 255), [single](3.0 * $s))
    $g.DrawPath($borderPen, $path)
    $borderPen.Dispose()
    $path.Dispose()
    $g.Dispose()
    return $bmp
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
New-Item -ItemType Directory -Force -Path $RendererDir | Out-Null

# PNG 256 (janela, taskbar, favicon)
$master = New-ArchiveBitmap 256
$master.Save((Join-Path $OutDir 'archive-256.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$master.Save((Join-Path $RendererDir 'archive-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)

# Linux (32/64/128)
$linuxDir = Join-Path $OutDir 'linux'
New-Item -ItemType Directory -Force -Path $linuxDir | Out-Null
foreach ($lsz in @(32, 64, 128)) {
    $lbmp = New-ArchiveBitmap $lsz
    $lbmp.Save((Join-Path $linuxDir ("{0}x{0}.png" -f $lsz)), [System.Drawing.Imaging.ImageFormat]::Png)
    $lbmp.Dispose()
}

# SVGs da marca carregam o PNG mestre embutido (sem fonte externa, sem glifo antigo)
$pngBytes = [System.IO.File]::ReadAllBytes((Join-Path $OutDir 'archive-256.png'))
$b64 = [Convert]::ToBase64String($pngBytes)
$svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="051 CODE"><image width="256" height="256" href="data:image/png;base64,' + $b64 + '"/></svg>'
[System.IO.File]::WriteAllText((Join-Path $RendererDir 'archive-wordmark.svg'), $svg, (New-Object System.Text.UTF8Encoding($false)))
[System.IO.File]::WriteAllText((Join-Path $RendererDir 'favicon-v3.svg'), $svg, (New-Object System.Text.UTF8Encoding($false)))

# Entradas do ICO: PNG comprimido por tamanho (suportado desde o Windows Vista)
$sizes = @(16, 24, 32, 48, 64, 128, 256)
$pngs = @()
foreach ($sz in $sizes) {
    $bmp = New-ArchiveBitmap $sz
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngs += ,@($sz, $ms.ToArray())
    $bmp.Dispose()
    $ms.Dispose()
}
$master.Dispose()
$sourceImage.Dispose()

$icoPath = Join-Path $OutDir 'archive.ico'
$fs = [System.IO.File]::Open($icoPath, [System.IO.FileMode]::Create)
$bw = New-Object System.IO.BinaryWriter($fs)
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]$pngs.Count)
$offset = 6 + 16 * $pngs.Count
foreach ($entry in $pngs) {
    $sz = [int]$entry[0]
    $bytes = [byte[]]$entry[1]
    $b = if ($sz -ge 256) { 0 } else { $sz }
    $bw.Write([byte]$b)
    $bw.Write([byte]$b)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]32)
    $bw.Write([uint32]$bytes.Length)
    $bw.Write([uint32]$offset)
    $offset += $bytes.Length
}
foreach ($entry in $pngs) { $bw.Write([byte[]]$entry[1]) }
$bw.Flush()
$bw.Close()
$fs.Close()

Write-Host ("archive.ico gerado: {0} ({1} bytes); PNG: {2}" -f $icoPath, (Get-Item $icoPath).Length, (Join-Path $OutDir 'archive-256.png'))
