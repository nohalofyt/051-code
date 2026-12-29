# Gera o fundo padrao (overlay/renderer/archive-bg.jpg) a partir da arte oficial 051.
# A arte quadrada fica inteira no centro (altura cheia 1656) e as laterais sao preenchidas
# com a propria arte ampliada, desfocada e escurecida, para cobrir telas 16:9 sem cortar o logo.
param(
    [string]$Source = (Join-Path (Split-Path -Parent $PSScriptRoot) 'art\051-vazamentos.png'),
    [string]$OutFile = (Join-Path (Split-Path -Parent $PSScriptRoot) 'overlay\renderer\archive-bg.jpg'),
    [int]$Width = 2944,
    [int]$Height = 1656
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
if (-not (Test-Path -LiteralPath $Source)) { throw "arte de origem ausente: $Source" }
$src = [System.Drawing.Image]::FromFile($Source)
$bmp = New-Object System.Drawing.Bitmap($Width, $Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias

# Fundo: arte cobrindo o quadro, desfocada e escurecida
$cover = [Math]::Max($Width / $src.Width, $Height / $src.Height)
$cw = [int]($src.Width * $cover)
$ch = [int]($src.Height * $cover)
$ox = [int](($Width - $cw) / 2)
$oy = [int](($Height - $ch) / 2)
$g.DrawImage($src, $ox, $oy, $cw, $ch)
$g.Dispose()

# Desfoque + escurecimento
$blur = New-Object System.Drawing.Bitmap($Width, $Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$bg = [System.Drawing.Graphics]::FromImage($blur)
$bg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$smallW = [Math]::Max(2, [int]($Width / 160))
$smallH = [Math]::Max(2, [int]($Height / 160))
$small = New-Object System.Drawing.Bitmap($smallW, $smallH)
$sg = [System.Drawing.Graphics]::FromImage($small)
$sg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$sg.DrawImage($bmp, 0, 0, $smallW, $smallH)
$sg.Dispose()
$bg.DrawImage($small, 0, 0, $Width, $Height)
$bg.Dispose()
$small.Dispose()
$bmp.Dispose()

$final = New-Object System.Drawing.Bitmap($Width, $Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$fg = [System.Drawing.Graphics]::FromImage($final)
$fg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$fg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$fg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$fg.DrawImage($blur, 0, 0)
# Escurece o fundo desfocado
$shade = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(190, 6, 6, 8))
$fg.FillRectangle($shade, 0, 0, $Width, $Height)
$shade.Dispose()

# Arte oficial inteira no centro (altura cheia)
$fw = [int]($src.Width * ($Height / $src.Height))
$fx = [int](($Width - $fw) / 2)
$fg.DrawImage($src, $fx, 0, $fw, $Height)

# Suaviza as emendas laterais
$feather = 150
$leftRect = New-Object System.Drawing.RectangleF($fx, 0, $feather, $Height)
$leftBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($leftRect, [System.Drawing.Color]::FromArgb(150, 8, 8, 10), [System.Drawing.Color]::FromArgb(0, 8, 8, 10), 0.0)
$fg.FillRectangle($leftBrush, $leftRect)
$leftBrush.Dispose()
$rightRect = New-Object System.Drawing.RectangleF(($fx + $fw - $feather), 0, $feather, $Height)
$rightBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rightRect, [System.Drawing.Color]::FromArgb(0, 8, 8, 10), [System.Drawing.Color]::FromArgb(150, 8, 8, 10), 0.0)
$fg.FillRectangle($rightBrush, $rightRect)
$rightBrush.Dispose()

$fg.Dispose()
$blur.Dispose()
$src.Dispose()

# JPEG q88 (equivalente ao fundo anterior)
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$enc = New-Object System.Drawing.Imaging.EncoderParameters(1)
$enc.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]88)
$final.Save($OutFile, $codec, $enc)
$final.Dispose()
Write-Host ("wallpaper gerado: {0} ({1}x{2}, {3} bytes)" -f $OutFile, $Width, $Height, (Get-Item $OutFile).Length)
