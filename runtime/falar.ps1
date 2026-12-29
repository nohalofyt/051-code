﻿# falar.ps1 - le texto em voz alta.
# Vozes:
#   edge:*  -> vozes neurais do Microsoft Edge TTS via edge-tts (Python) + ffplay (natural, estilo Claude)
#   outro   -> vozes SAPI do Windows (System.Speech, offline: Maria / Zira)
# Fontes de texto: argumento direto, -Clipboard, -Arquivo, -Ultima (ultima resposta do
# assistente na sessao atual do Archive Code, buscada na API local do app).
[CmdletBinding()]
param(
  [Parameter(Position = 0)][string]$Texto,
  [switch]$Ultima,
  [switch]$Clipboard,
  [string]$Arquivo,
  [string]$Sessao,
  [string]$Voz = 'edge:en-US-AvaMultilingualNeural',
  [int]$Taxa = 0,
  [int]$Volume = 100,
  [int]$Limite = 20000,
  [switch]$Mostrar,
  [switch]$ListarVozes
)

$ErrorActionPreference = 'Stop'

$EdgeVoices = @(
  'en-US-AvaMultilingualNeural',   # feminina, conversacional, quente (mais parecida com a do Claude)
  'en-US-EmmaMultilingualNeural',  # feminina, clara, conversacional
  'en-US-AndrewMultilingualNeural',# masculina, quente
  'en-US-BrianMultilingualNeural', # masculina, casual
  'pt-BR-FranciscaNeural',         # feminina, pt-BR nativa
  'pt-BR-AntonioNeural'            # masculina, pt-BR nativa
)

function Get-UltimaResposta {
  param([string]$SessaoId)

  $candidatos = @()
  if ($env:XDG_STATE_HOME) { $candidatos += (Join-Path $env:XDG_STATE_HOME 'opencode\service-spikercode.json') }
  if ($env:APPDATA) { $candidatos += (Join-Path $env:APPDATA 'ai.051code.desktop\xdg\state\opencode\service-spikercode.json') }
  $estado = $candidatos | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $estado) { throw 'nao achei o service-spikercode.json do app' }

  $j = Get-Content $estado -Raw -Encoding UTF8 | ConvertFrom-Json
  $auth = 'Basic ' + [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes('opencode:' + $j.password))

  function Get-Json([string]$u) {
    $wc = New-Object System.Net.WebClient
    $wc.Encoding = [Text.Encoding]::UTF8
    $wc.Headers.Add('Authorization', $auth)
    ($wc.DownloadString($u) | ConvertFrom-Json).data
  }

  if (-not $SessaoId) { $SessaoId = $env:OPENCODE_SESSION_ID }
  if (-not $SessaoId) {
    $s = Get-Json "$($j.url)/api/session" | Sort-Object { $_.time.updated } -Descending | Select-Object -First 1
    if ($s) { $SessaoId = $s.id }
  }
  if (-not $SessaoId) { throw 'nenhuma sessao encontrada na API local' }

  $msgs = Get-Json "$($j.url)/api/session/$SessaoId/message?order=desc&limit=40"
  foreach ($m in $msgs) {
    if ($m.type -ne 'assistant') { continue }
    $partes = @($m.content | Where-Object { $_.type -eq 'text' -and $_.text } | ForEach-Object { $_.text })
    if ($partes.Count -gt 0) { return ($partes -join "`n") }
  }
  throw 'nenhuma resposta do assistente com texto nessa sessao'
}

function Convert-ParaFala {
  param([string]$md)
  $t = $md
  $t = [regex]::Replace($t, '(?s)```.*?```', ' (trecho de codigo omitido) ')
  $t = [regex]::Replace($t, '`([^`]*)`', '$1')
  $t = [regex]::Replace($t, '!\[([^\]]*)\]\([^)]*\)', '$1')
  $t = [regex]::Replace($t, '\[([^\]]*)\]\([^)]*\)', '$1')
  $t = [regex]::Replace($t, '(?m)^\s{0,3}#{1,6}\s*', '')
  $t = [regex]::Replace($t, '(?m)^\s{0,3}>\s?', '')
  $t = [regex]::Replace($t, '(?m)^\s{0,3}[-*+\u2013\u2014]\s+', '')
  $t = [regex]::Replace($t, '(?m)^\s*\|?[\s:\-]*-{2,}[\s:|\-]*$', '')
  $t = [regex]::Replace($t, '\|', ', ')
  $t = [regex]::Replace($t, '\*\*|__', '')
  $t = [regex]::Replace($t, '(?<!\w)[*_]([^*_]+)[*_](?!\w)', '$1')
  $t = [regex]::Replace($t, 'https?://\S+', '')
  $t = [regex]::Replace($t, '<[^>\r\n]+>', '')
  $t = [regex]::Replace($t, '[\uD800-\uDFFF]', '')
  $t = [regex]::Replace($t, '[\u2190-\u2BFF\u2600-\u27BF\uFE0F\u200D\u2022]', '')
  $t = [regex]::Replace($t, '[ \t]+', ' ')
  $t = [regex]::Replace($t, '(\r?\n){2,}', "`n")
  $t = $t.Trim()
  if ($t.Length -gt $Limite) { $t = $t.Substring(0, $Limite).TrimEnd() + '. restante omitido.' }
  return $t
}

function Get-PythonEdge {
  # retorna @(exe, argumentos-prefixo) para rodar o modulo edge_tts
  $py = Get-Command py -ErrorAction SilentlyContinue
  if ($py) { return @($py.Source, '-3.15') }
  $dir = Join-Path $env:LOCALAPPDATA 'Python\pythoncore-3.15-64\python.exe'
  if (Test-Path $dir) { return @($dir) }
  $py = Get-Command python -ErrorAction SilentlyContinue
  if ($py) { return @($py.Source) }
  throw 'Python com edge-tts nao encontrado'
}

function Get-Ffplay {
  $c = Get-Command ffplay -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  $pk = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'
  $hit = Get-ChildItem $pk -Directory -Filter 'Gyan.FFmpeg*' -ErrorAction SilentlyContinue |
    ForEach-Object { Get-ChildItem $_.FullName -Recurse -Filter 'ffplay.exe' -ErrorAction SilentlyContinue } |
    Select-Object -First 1
  if ($hit) { return $hit.FullName }
  throw 'ffplay nao encontrado'
}

function Invoke-FalaEdge {
  param([string]$VozEdge, [string]$Fala)
  $py = Get-PythonEdge
  $ffplay = Get-Ffplay
  $base = Join-Path $env:TEMP ('falar-' + [guid]::NewGuid().ToString('N'))
  $txt = $base + '.txt'
  $mp3 = $base + '.mp3'
  # com ErrorActionPreference=Stop, stderr redirecionado de comando nativo vira erro terminante no PS 5.1
  $eapAnterior = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    [IO.File]::WriteAllText($txt, $Fala, (New-Object Text.UTF8Encoding($false)))
    $pct = [Math]::Max(-50, [Math]::Min(50, $Taxa * 10))
    $rate = if ($pct -ge 0) { "+$pct%" } else { "$pct%" }
    $pyArgs = @()
    if ($py.Count -gt 1) { $pyArgs = @($py[1..($py.Count - 1)]) }
    & $py[0] @pyArgs -m edge_tts --voice $VozEdge --rate $rate --file $txt --write-media $mp3 --no-progress 2>$null
    $synthExit = $LASTEXITCODE
    if ($synthExit -ne 0 -or -not (Test-Path $mp3) -or (Get-Item $mp3).Length -lt 500) {
      throw "edge-tts falhou (exit $synthExit)"
    }
    & $ffplay -nodisp -autoexit -hide_banner -loglevel quiet -volume ([Math]::Max(0, [Math]::Min(100, $Volume))) $mp3 2>$null | Out-Null
    $playExit = $LASTEXITCODE
    if ($playExit -ne 0) { throw "ffplay falhou (exit $playExit)" }
  } finally {
    $ErrorActionPreference = $eapAnterior
    Remove-Item $txt, $mp3 -Force -ErrorAction SilentlyContinue
  }
}

function Invoke-FalaSapi {
  param([string]$NomeVoz, [string]$Fala)
  Add-Type -AssemblyName System.Speech
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $vozes = @($s.GetInstalledVoices() | Where-Object { $_.Enabled })
  $pick = $vozes | Where-Object { $_.VoiceInfo.Name -eq $NomeVoz } | Select-Object -First 1
  if (-not $pick) { $pick = $vozes | Where-Object { $_.VoiceInfo.Culture.Name -eq 'pt-BR' } | Select-Object -First 1 }
  if (-not $pick) { $pick = $vozes | Select-Object -First 1 }
  if ($pick) { $s.SelectVoice($pick.VoiceInfo.Name) }
  $s.Rate = [Math]::Max(-10, [Math]::Min(10, $Taxa))
  $s.Volume = [Math]::Max(0, [Math]::Min(100, $Volume))
  $s.SetOutputToDefaultAudioDevice()
  $s.Speak($Fala)
  $s.Dispose()
}

if ($ListarVozes) {
  Write-Host '-- edge (neurais, internet) --'
  $EdgeVoices | ForEach-Object { Write-Host "  edge:$_" }
  try {
    $py = Get-PythonEdge
    $pyArgs = @()
    if ($py.Count -gt 1) { $pyArgs = @($py[1..($py.Count - 1)]) }
    & $py[0] @pyArgs -m edge_tts -l 2>$null | Select-String -Pattern '^(pt-BR|pt-PT)|Multilingual' | ForEach-Object { Write-Host ('  ' + $_.Line.Trim()) }
  } catch { Write-Host ('  (nao deu pra listar as do edge: ' + $_.Exception.Message + ')') }
  Write-Host '-- SAPI (offline) --'
  Add-Type -AssemblyName System.Speech
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $s.GetInstalledVoices() | ForEach-Object { Write-Host ('  ' + $_.VoiceInfo.Name + ' (' + $_.VoiceInfo.Culture.Name + ')') }
  $s.Dispose()
  exit 0
}

if ($Ultima) {
  $bruto = Get-UltimaResposta -SessaoId $Sessao
} elseif ($Clipboard) {
  $bruto = Get-Clipboard -Raw
} elseif ($Arquivo) {
  if (-not (Test-Path $Arquivo)) { Write-Error "arquivo nao encontrado: $Arquivo"; exit 2 }
  $bruto = Get-Content $Arquivo -Raw -Encoding UTF8
} elseif ($Texto) {
  $bruto = $Texto
} else {
  Write-Error 'uso: falar.ps1 "texto" | -Ultima | -Clipboard | -Arquivo caminho | -ListarVozes'
  exit 2
}

if (-not $bruto) { Write-Error 'texto vazio'; exit 2 }
$fala = if ($Mostrar) { $bruto } else { Convert-ParaFala $bruto }
if (-not $fala) { Write-Error 'nada para falar depois de limpar o texto'; exit 2 }
if ($Mostrar) { Write-Output $fala; exit 0 }

if ($Voz -match '^(edge:)?(.+Neural)$') {
  $edgeVoice = $Matches[2]
  try {
    Invoke-FalaEdge -VozEdge $edgeVoice -Fala $fala
    exit 0
  } catch {
    Write-Warning ("voz edge falhou (" + $_.Exception.Message + "); caindo para a voz SAPI offline")
  }
}

Invoke-FalaSapi -NomeVoz ($Voz -replace '^edge:', '') -Fala $fala
