---
name: "falar-em-voz"
description: "Fala em voz alta no 051 CODE: botao de alto-falante le a ultima resposta (clique de novo interrompe), botao de modo de voz (orb) liga/desliga um ciclo explicito de escutar -> enviar -> falar a resposta, e falar.ps1 le um texto avulso. Nada roda em segundo plano quando o modo de voz esta desligado."
---

# Falar em voz alta e modo de voz

A voz do 051 CODE pode ser usada de duas formas, sempre por acao explicita do operador:

1. **Botao de alto-falante** (ao lado do microfone): le a ultima resposta do assistente da conversa aberta. Enquanto fala, o icone pulsa; clique de novo interrompe.
2. **Botao de modo de voz (orb)** (ao lado do microfone): liga um ciclo continuo **somente enquanto o botao/overlay estiver ativo** — escuta o microfone com transcricao ao vivo (whisper.cpp local), detecta o fim da fala por silencio (ou clique no orb), envia o prompt, espera a resposta nova do assistente, fala a resposta em voz alta e volta a escutar. Clicar no orb durante a fala interrompe e volta a escutar; `Esc` ou "Encerrar" desliga o microfone e mata a fala na hora.

Fora do modo de voz ligado nada escuta o microfone e nada fala sozinho: sem loop, sem daemon e sem leitura automatica de respostas em segundo plano.

## Fala avulsa (via shell)

```powershell
$f = "C:\Users\marco\051-code\runtime\falar.ps1"   # ou C:\Users\marco\.config\archive\tools\falar.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $f -Ultima          # ultima resposta da conversa ativa
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $f -Texto "texto"   # texto avulso
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $f -Clipboard       # o que esta na area de transferencia
powershell.exe -NoProfile -ExecutionPolicy Bypass -File $f -ListarVozes     # vozes edge e SAPI
```

`falar.ps1` aceita: `-Texto`, `-Ultima`, `-Clipboard`, `-Arquivo <caminho>`, `-Sessao <ses_id>`, `-Voz`, `-Taxa` (ex.: `+10%`), `-Volume`, `-Limite`, `-Mostrar`, `-ListarVozes`.
Voz padrao: `edge:en-US-AvaMultilingualNeural` (alternativas: `edge:pt-BR-FranciscaNeural`, `edge:pt-BR-AntonioNeural`, `edge:en-US-EmmaMultilingualNeural`, `edge:en-US-AndrewMultilingualNeural`, `edge:en-US-BrianMultilingualNeural`, SAPI `Maria`/`Zira`).

## Regras

- **Nunca** inicie loop de voz, daemon ou leitura automatica de respostas por conta propria (shell/script). O unico ciclo continuo e o **modo de voz explicito** que o operador liga e desliga pelo botao no compositor do app.
- `voz-modo.ps1 -Ligar` continua bloqueado e nao inicia nada; nao insista nem contorne.
- Se o operador pedir "le isso" / "fala isso": `falar.ps1 -Texto "..."` (uma vez). Se pedir "fala a ultima resposta": `-Ultima`.
- Se o operador pedir "para de falar": no app, clique no botao de alto-falante/Interromper (envia `archive:speak {stop:true}`). Via shell, matar os processos `ffplay.exe` e `powershell.exe` que rodem `falar.ps1` resolve.
- `falar.ps1` e `voz-modo.ps1` precisam ficar em UTF-8 **com BOM** (PS 5.1).
