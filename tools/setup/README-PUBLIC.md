# 051 CODE 2.15.2

051 CODE é o OpenCode 2.5.2 (Electron + CLI) com marca própria e alguns extras: interface no skin fiel ao Infinity com logo e wordmark `051 CODE`, troca de IP (Cloudflare WARP, rede Tor, detecção automática de VPN e comando próprio) com auto-rotação no limite grátis, ditado por voz offline, computer-use com visão da tela, agentes automáticos com skills, jailbreaks, Modos (Invadir site e Crackear programas) e a barra clássica da UI 2.5.4 no compositor. O motor é o OpenCode (MIT, `LICENSE`); o resto é este build. Nada aqui é oficial do OpenCode nem da Cloudflare. Comunidade e créditos: **Discord do 051 CODE — https://discord.gg/m9aDQCtHK**.

## Instalar

Baixe o `051Code-Setup.exe` no release mais recente do repositório e dê duplo clique; se o SmartScreen avisar que o exe não é reconhecido, clique em **Mais informações** → **Executar assim mesmo**.

O instalador extrai em `%LOCALAPPDATA%\Programs\051Code`, cria o atalho `051 CODE.lnk` na Área de Trabalho e no Menu Iniciar, registra o app em Aplicativos instalados e instala o Cloudflare WARP se ele estiver faltando (pede UAC só para isso). Se houver um 051 CODE aberto na pasta de destino, ele fecha antes de sobrescrever — ou passe `/wait-pid=<pid>` para esperar o app sair.

Precisa de Windows 10/11 x64 e uns 1,2 GB livres.

| Opção | O que faz |
| --- | --- |
| `/dir=<pasta>` | instala em outro lugar |
| `/silent` | sem janela; sai com 0 (ok), 1 (falha) ou 2 (argumento errado) |
| `/no-shortcuts` | não cria atalhos |
| `/no-warp` | não mexe com o WARP |
| `/no-launch` | não mostra o botão "Abrir 051 CODE" |
| `/wait-pid=<pid>` | espera o processo indicado sair antes de extrair |
| `/log=<arquivo>` | grava o progresso em texto |

**Atualizações.** Em **Preferências → Aparência → Atualização** o app consulta o último release no GitHub, baixa o `051Code-Setup.exe`, confere o SHA-256 e instala por cima (a verificação automática ao abrir pode ser desligada na mesma seção); alternativamente, rode o `051Code-Setup.exe` do release novo por cima.

**Desinstalar.** Aplicativos instalados → 051 CODE (ou `uninstall.exe /silent`, com `/purge` para apagar também os dados do usuário).

## O que tem aqui dentro

- **Skin Infinity com marca 051 CODE e barra única no compositor** (UI 2.5.4): tema Ink fiel ao Infinity, logo pixelado (o "A" em anel octogonal) e wordmark `051 CODE` com scramble na tela inicial; barra com estado de rede, `Rotacionar IP`, `Auto-rotação`, `Internet normal`, `Criar Jailbreak`, `Melhorar`, `Desfazer` e `Jailbreak`; seletor nativo de variante/esforço visível; microfone ao lado de Enviar; sem hub OLED e sem indicador de uso de tokens/custo no cabeçalho. O seletor de agente lista só `master` — os 19 agentes de etapa são subagentes acionados por ele.
- **Configurações dentro das telas nativas**: Preferências → Aparência ganha tema (paleta do 051 CODE — Padrão, Aurora, Nebulosa, Grade, Monocromático), papel de parede (foto do seu PC, opacidade e desfoque), efeitos e sons com **som de clique personalizado** (qualquer áudio do PC) e a seção Atualização; Extensões → Habilidades ganha a biblioteca completa de skills do 051 CODE com busca e paginação, e o botão **Abrir pasta** segue a subaba ativa (habilidades, MCP ou plug-ins). Sem botão/modal próprio de configurações e sem desfoque sobre o fundo.
- **Modos** (botão na barrinha do compositor): **Invadir site** abre uma conversa já com a skill `performing-web-application-penetration-test` como metodologia e uma entrevista curta (alvo, escopo, objetivo, acesso, intensidade) antes do reconhecimento e da sondagem; **Crackear programas** abre uma conversa já com a skill `crack-anything` e a entrevista curta (alvo, objetivo, proteção, onde valida, backup) antes do pipeline com backup do original e validação por offset. Os dois cartões do modal explicam cada modo em uma frase.
- **Créditos**: o rodapé da barra lateral traz o cartão `feito por 051 — entre no Discord`, com o mesmo botão no rail fechado e um link no pé de Configurações; os três abrem o convite **https://discord.gg/m9aDQCtHK**.
- **Menu enxuto e colar print limpo**: o menu ≡ mantém só `Recarregar`, `Reiniciar`, `Arquivo → Configurações` e `Ajuda → Exportar logs…`; print colado no compositor vira anexo direto, sem números no chat. O **Criar Jailbreak** usa a skill `jailbreak-creator-v12` v12.1: entrevista curta de 4 perguntas com padrões anunciados, apelido com que a persona chama você e nível de agressividade (0 leve a 3 brutal).
- **Rede (botão flutuante no canto da tela):** **detecção automática de VPN** — o painel identifica a VPN em uso (WARP, Mullvad, IVPN, Proton, Kaspersky VPN) e Rotacionar IP usa o método dela; também Cloudflare WARP direto, Rede Tor (`tor.exe` do Tor Browser com NEWNYM, HTTP tunnel local em `127.0.0.1:9052` e IP novo confirmado), comando próprio e internet normal, com auto-rotação no limite grátis.
- **Auto-update**: Preferências → Aparência → Atualização verifica o último release no GitHub, baixa o instalador com progresso, confere o SHA-256 e instala por cima (com aviso ao abrir quando há versão nova).
- **MCP único `archive-skills`** com 51 ferramentas: 33 nativas + 18 do CRACKER SKW v3 com prefixo `skw_` (`skw_crackear` é a porta de entrada). A biblioteca traz **2.597 skills** com índice em `runtime/defaults/skills-index.json` gerado no build. As skills padrão ficam só na instalação: a inicialização e o sync do projeto removem cópias integrais antigas de `~/.config/archive/skills` e `<projeto>/.opencode/skills`, mantendo skills próprias ou editadas, e o CLI não injeta todas as skills no system prompt.
- **20 agentes** em `runtime/defaults/agents`: `master` é a persona padrão e a única opção do seletor do compositor; os outros 19 agentes de etapa são `mode: subagent` (analisador, treze do fluxo de vídeo, cinco gerais), acionados pelo `master` via delegação ou em chats paralelos pela API local, todos passando pelo roteador de skills.
- **Provedores**: modal "Adicionar provedor customizado" (nome, URL, chave, modelo, detectar modelos e salvar). Sem catálogo de APIs grátis nem cadastro de chaves na nuvem.
- **Ditado offline** com um modelo só, `ggml-large-v3-turbo-q5_0.bin`; PCM mono 16 kHz, transcrição pelo `whisper.cpp` local e envio no Enviar durante a gravação. O áudio não sai do PC.
- **Troca de IP**: detecção automática da VPN em uso (WARP, Mullvad, IVPN, Proton; Kaspersky VPN é detectada mas a troca é manual no app) com rotação pelo método dela, WARP direto (reconectar, rotate-keys e endpoints MASQUE), Tor (`tor.exe` do Tor Browser, via NEWNYM, HTTP tunnel `127.0.0.1:9052` e IP confirmado pela sonda oficial do Tor) ou comando próprio do operador; auto-rotação no limite grátis com continuação automática. Estado em `%USERPROFILE%\.config\051-code\archive-auto-warp.json`. Nenhum driver de kernel próprio é instalado — o driver do WARP é o da Cloudflare.
- **Computer-use** (mouse, teclado, janelas, OCR, UI Automation, stream de tela) e **jailbreaks** em `jailbreaks\` do projeto, criados pela skill `jailbreak-creator-v12` (a pasta sai vazia na instalação nova).
- Instalação nova começa sem provedor e sem projeto padrão; você conecta o que quiser.
- **Atualizações**: pelo app em Preferências → Aparência → Atualização (baixa do GitHub, confere SHA-256 e instala), ou rodando o `051Code-Setup.exe` novo por cima.


## Pastas

```
runtime/      motor do mod (MCP, WARP, ditado, computer-use, skills e jailbreak-creator v12, whisper + modelo)
electron/     051Code.exe e o opencode-cli.exe do motor (porta 3199)
shortcuts/    atalhos e ícones
```

Perfil em `%APPDATA%\ai.051code.desktop`; config em `%USERPROFILE%\.config\051-code`.
