# Cria os atalhos do 051 CODE (Desktop e Menu Iniciar) e remove atalhos antigos do proprio app.
param(
    [string]$InstallRoot = (Join-Path (Join-Path $env:LOCALAPPDATA 'Programs') '051Code')
)
$ErrorActionPreference = 'Stop'
$wscript = Join-Path $env:WINDIR 'System32\wscript.exe'
$vbs = Join-Path $InstallRoot 'shortcuts\051Code.vbs'
$icon = Join-Path $InstallRoot 'shortcuts\icon.ico'
$exe = Join-Path $InstallRoot 'electron\051Code.exe'

$desktop = [Environment]::GetFolderPath('Desktop')
$startMenu = [Environment]::GetFolderPath('Programs')

$shell = New-Object -ComObject WScript.Shell

function New-ArchiveShortcut([string]$Path) {
    $lnk = $shell.CreateShortcut($Path)
    $lnk.TargetPath = $wscript
    $lnk.Arguments = '"' + $vbs + '"'
    $lnk.WorkingDirectory = $InstallRoot
    $lnk.IconLocation = $icon + ',0'
    $lnk.Description = '051 CODE'
    $lnk.WindowStyle = 1
    $lnk.Save()
}

$targets = @(
    (Join-Path $desktop '051 CODE.lnk'),
    (Join-Path $startMenu '051 CODE.lnk')
)
foreach ($t in $targets) { New-ArchiveShortcut $t }

# Remove atalhos antigos deste app (nao toca em outros apps). Nomes de builds anteriores
# ficam em base64 para nao reintroduzir a marca velha no codigo-fonte.
$oldBrand = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('QXJ0aXZl'))
$old = @(
    (Join-Path $desktop ($oldBrand + ' Code.lnk')),
    (Join-Path $startMenu ($oldBrand + ' Code.lnk')),
    (Join-Path $desktop ($oldBrand + ' Opencode.lnk')),
    (Join-Path $startMenu ($oldBrand + ' Opencode.lnk')),
    (Join-Path $desktop 'Archive Code.lnk'),
    (Join-Path $startMenu 'Archive Code.lnk'),
    (Join-Path $desktop 'Archive Opencode.lnk'),
    (Join-Path $startMenu 'Archive Opencode.lnk'),
    (Join-Path $desktop 'ArchiveOpencode.lnk'),
    (Join-Path $startMenu 'ArchiveOpencode.lnk')
)
foreach ($o in $old) {
    if (Test-Path -LiteralPath $o) {
        try { Remove-Item -LiteralPath $o -Force -ErrorAction Stop } catch { Write-Host ('aviso: nao removido ' + $o + ': ' + $_.Exception.Message) }
    }
}

Write-Host ('atalhos criados: ' + ($targets -join ' | '))
Write-Host ('exe: ' + $exe + ' existe=' + (Test-Path -LiteralPath $exe))
