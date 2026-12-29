<#
.SYNOPSIS
  Para o Microsoft Defender de apitar no 051 CODE instalado: adiciona a pasta de
  instalacao como exclusao do Defender (caminho, nao arquivo).

.DESCRIPTION
  O 051 CODE carrega milhares de skills em texto, incluindo referencias de
  pentest/engenharia reversa que o motor ML do Defender marca como falso positivo
  (Trojan:Win32/Wacatac.B!ml e afins) ao ler o payload. A exclusao de caminho e a
  forma oficial de silenciar isso numa maquina so; o instalador continua o mesmo
  para todo mundo (o payload do Setup ja exclui os arquivos bloqueados).

  Requer PowerShell como Administrador. Rode:
    powershell -ExecutionPolicy Bypass -File tools\defender-exclusion.ps1
  Para desfazer:
    powershell -ExecutionPolicy Bypass -File tools\defender-exclusion.ps1 -Remove

  Alternativa sem script: Configuracoes do Windows > Privacidade e seguranca >
  Seguranca do Windows > Protecao contra virus e ameacas > Configuracoes de
  protecao contra virus e ameacas > Exclus13oes (Add an exclusion > Folder) e
  escolha %LOCALAPPDATA%\Programs\051Code.
#>
[CmdletBinding()]
param(
  [string]$Install = '',
  [switch]$Remove
)

if (-not $Install) { $Install = Join-Path $env:LOCALAPPDATA 'Programs\051Code' }
if (-not (Test-Path $Install)) { throw "Pasta de instalacao nao encontrada: $Install" }

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  throw 'Rode este script como Administrador (botao direito no PowerShell > Executar como administrador), ou adicione a exclusao pela tela do Seguranca do Windows.'
}

if ($Remove) {
  Remove-MpPreference -ExclusionPath $Install -ErrorAction SilentlyContinue
  Write-Host "Exclusao removida: $Install"
} else {
  Add-MpPreference -ExclusionPath $Install
  Write-Host "Exclusao adicionada: $Install"
}

$current = (Get-MpPreference).ExclusionPath
Write-Host 'Exclusoes atuais contendo Archive:'
$current | Where-Object { $_ -match 'Archive' } | ForEach-Object { Write-Host "  $_" }
