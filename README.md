# 051 CODE

[![Release](https://img.shields.io/github/v/release/nohalofyt/051-code?label=release&color=1f6feb)](https://github.com/nohalofyt/051-code/releases)
[![Licença](https://img.shields.io/github/license/nohalofyt/051-code?label=licen%C3%A7a&color=2ea44f)](LICENSE)
[![Windows](https://img.shields.io/badge/Windows-10%2F11%20x64-0078d4)](#instalar-no-windows)
[![Discord](https://img.shields.io/badge/Discord-051%20VAZAMENTOS-5865f2)](https://discord.gg/m9aDQCtHK)

[![Banner do 051 CODE](docs/assets/banner.png)](docs/assets/preview.png)

051 CODE é o OpenCode 2.5.2 (Electron + CLI) com marca própria e algumas coisas que o OpenCode não tem: troca de IP com Cloudflare WARP, rede Tor e comando próprio (auto-rotação no limite grátis pelo daemon AutoWARP), ditado por voz offline, computer-use com visão da tela, agentes automáticos com skills, jailbreaks, **Modos** (consultas guiadas por skill para **Invadir site** e **Crackear programas**), gateway de API local compatível com OpenAI em Configurações > Provedores e a barra clássica da UI 2.5.4 no compositor. O motor continua sendo o OpenCode (MIT, `LICENSE`); o resto é este repositório. Nada aqui é oficial do OpenCode nem da Cloudflare. Comunidade e créditos: **Discord do 051 CODE — https://discord.gg/m9aDQCtHK**.

Mudanças por versão: [CHANGELOG.md](CHANGELOG.md) · Como contribuir: [CONTRIBUTING.md](CONTRIBUTING.md) · Créditos de terceiros: [CREDITS.md](CREDITS.md)

## Instalar no Windows

Baixe o `051Code-Setup.exe` no release mais recente do repositório (uns 900 MB, com o payload embutido) e dê duplo clique. Se o SmartScreen reclamar — o exe não tem assinatura digital — clique em **Mais informações** e depois **Executar assim mesmo**. Veja "Assinatura e falsos positivos" abaixo. Quem já está numa versão anterior só abre o app: ao iniciar, ele consulta o último release do GitHub no repositório configurado em `overlay/main/archive-updates.js` (`REPO`) e, se houver versão maior, mostra o botão **Atualizar vX** na barra do compositor — o clique baixa o `051Code-Setup.exe`, confere o SHA-256 publicado, instala por cima em silêncio e reabre sozinho — chats, configurações e perfil ficam fora da pasta do programa e não são tocados. A checagem manual fica em **Configurações → Preferências** (seção 051 CODE).

O instalador extrai tudo em `%LOCALAPPDATA%\Programs\051Code`, cria os atalhos `051 CODE.lnk` na Área de Trabalho e no Menu Iniciar, registra o app em Aplicativos instalados e confere o Cloudflare WARP: se estiver faltando, baixa o MSI oficial e pede UAC só para instalar em silêncio. Se tiver um 051 CODE aberto na pasta de destino, ele fecha as instâncias antes de sobrescrever.

Precisa de Windows 10/11 x64 e uns 1,2 GB livres. Administrador só é necessário para o WARP — o resto roda por usuário.

Opções de linha de comando, se precisar:

| Opção | O que faz |
| --- | --- |
| `/dir=<pasta>` | instala em outro lugar (padrão `%LOCALAPPDATA%\Programs\051Code`) |
| `/silent` | roda sem janela; sai com 0 (ok), 1 (falha) ou 2 (argumento errado) |
| `/no-shortcuts` | não cria atalhos |
| `/no-warp` | não mexe com o Cloudflare WARP |
| `/no-launch` | esconde o botão "Abrir 051 CODE" |
| `/wait-pid=<pid>` | espera o processo indicado (o app antigo) sair antes de extrair; mata depois de 20 s |
| `/log=<arquivo>` | grava o progresso em texto |

**Atualizações.** Ao abrir, o 051 CODE consulta o último release do repositório configurado em `REPO` (em `overlay/main/archive-updates.js`, hoje `nohalofyt/051-code`) cerca de 4 s depois da janela subir; se a versão for maior que a instalada, para nesse ponto e mostra o botão **Atualizar vX** no fim da barra do compositor (nada é baixado nem o app fecha sozinho). O clique no botão baixa o `051Code-Setup.exe` com progresso no próprio rótulo (`Atualizando N%`, `Conferindo…`, `Instalando…`), confere o SHA-256 publicado, dispara o instalador em silêncio (`/wait-pid` + `/silent`) e fecha para reabrir já atualizado. Falha de rede tenta mais uma vez após 15 s e depois desiste sem travar o app. O instalador grava só em `%LOCALAPPDATA%\Programs\051Code` (fora os atalhos e o registro de desinstalação) e o motor CLI se recopia para `%APPDATA%\ai.051code.desktop\cli\<versão>`; chats, configurações e perfil vivem em `%APPDATA%\ai.051code.desktop` e `%USERPROFILE%\.config\051-code` e não são removidos nem sobrescritos pela atualização. Em **Configurações → Preferências** (seção 051 CODE) dá para forçar checagem/instalação e desligar **Atualizar automaticamente ao abrir**; `ARCHIVE_DISABLE_UPDATE=1` desativa tudo por ambiente.

**Desinstalar.** Aplicativos instalados → 051 CODE (ou `uninstall.exe /silent`, com `/purge` para apagar também `%APPDATA%\ai.051code.desktop` e `%USERPROFILE%\.config\051-code`).

## O que tem dentro

A interface veste o **skin do Infinity** (tema Ink) com a **marca 051 CODE**: a tela inicial traz o logo pixelado (o "A" em anel octogonal) e o wordmark `051 CODE` com scramble, sobre a estrutura do 051 CODE no compositor — sem o hub OLED e sem o indicador de uso de tokens/custo no cabeçalho. A barra do compositor é uma linha de pills com ícone, em três grupos: rede (`WARP ON`, `Rotacionar IP`, `Auto-rotação`, `Internet normal`), prompt (`Criar Jailbreak`, `Melhorar`, `Desfazer`) e biblioteca (`Jailbreak`, `Rede WARP`, `Modos`, `Atualizar vX`). Verde marca o que está ligado (`Internet normal`, `Jailbreak`), âmbar o automático (`Auto-rotação`) e branco sólido o botão de atualização. O **Rede WARP** abre o painel de métodos (WARP, Tor, VPN, comando próprio). O microfone fica ao lado de Enviar. O seletor de agente do compositor lista só `master` (persona padrão); os 19 agentes de etapa são `subagent`, acionados pelo `master` — o seletor de variante/esforço nativo fica visível. As Configurações de provedor ficam no modal "Adicionar provedor customizado" (nome, URL, chave e modelo; `Detectar modelos` e `Salvar`).

As configurações do 051 CODE moram nas telas nativas — nada de engrenagem ou modal próprio na barra: em **Preferências → Aparência** ficam **Atualização** (verifica o último release no GitHub, baixa com progresso, confere o SHA-256 e instala), **Tema do 051 CODE** (paleta completa do app: remapeia fundo, textos, botões e destaques — `Padrão`, `Aurora`, `Nebulosa`, `Grade`, `Monocromático`), **papel de parede** (foto do PC em PNG/JPG/WEBP/GIF/BMP/AVIF até 30 MB, fundo padrão ou sem fundo, opacidade e desfoque só na foto), **Escala da interface** (80% a 130%, passo de 5, com **Restaurar padrão**), **efeitos e sons** — com **som de clique personalizado**: escolhe qualquer arquivo de áudio do PC para tocar nos cliques da interface (o som padrão volta pelo botão de limpar) — e **Atualização**. Em **Extensões** a aba **Habilidades** mostra a biblioteca completa de skills da instalação além das nativas (busca, paginação, abrir `SKILL.md` e pasta) e o cabeçalho da página ganha o botão **Abrir pasta** que segue a subaba ativa: habilidades, MCP ou plug-ins (`Extensões → Habilidades` abre a pasta de habilidades; `MCP` a pasta do MCP; `Plug-ins` a pasta de plug-ins). As telas nativas de Preferências ficam transparentes sobre o papel de parede, sem painel arredondado nem blur.

A aba **Aparência e desempenho** (no menu de Configurações) abre o painel do Infinity: **Temas** (8 paletas — Infinity Matrix, Obsidian Violet, Cyber Cyan, Emerald Matrix, Amber Gold, Crimson Velvet, Midnight Cobalt e Graphite Studio), **Perfil** — nome exibido na saudação (até 28 caracteres), foto de perfil ou GIF até 4 MB, banner da barra lateral com imagem ou GIF animado até 20 MB e usuário do Discord —, **Desempenho** (Lite Mode, movimento, sons e detalhes de Natal), **Seus dados** e **Conta**. Em **Seus dados**, o botão **Exportar conversa em TXT** exporta a sessão aberta (ou a mais recente): o app monta o arquivo com cabeçalho, resumo no topo (contagem de mensagens, ferramentas por nome, erros, compactações, trocas de modelo e a lista numerada dos pedidos) e a conversa completa em ordem cronológica, com linhas de ferramenta e de erro, e abre o diálogo para salvar. Na primeira abertura, uma tela de boas-vindas pede nome, foto e banner; depois o app carrega com a splash do 051 CODE.

O **menu ≡** fica enxuto: na raiz só `Recarregar`, `Reiniciar`, `Arquivo` (com `Configurações`) e `Ajuda` (com `Exportar logs…`); os itens sem uso (`Nova sessão`, `Nova janela`, `Fechar janela`, `Editar`, `Visualizar`, `Ir`, `Janela` e o resto dos submenus) saem da tela. **Colar print** no compositor anexa a imagem direto: data URL, base64 cru ou `<img>` no `text/html` viram arquivo de imagem antes do editor nativo, sem sobrar número no chat. O **Criar Jailbreak** abre a conversa com a skill `jailbreak-creator-v12` **v12.1**: entrevista curta de quatro perguntas com padrões anunciados, **apelido** com que a persona chama o operador e **nível de agressividade** (0 leve, 1 seca, 2 dura, 3 brutal), além de persona, marcador e parede; o `deliver` grava `operator_alias` e `aggression` no manifest. O preview de UI e o harness de verificação ficam em `tools/preview/` (`node tools/preview/run-test.cjs --hash '#test'`).

## Contexto e jailbreaks na sessão

- **Painel de Contexto** — no painel lateral da sessão (`Ctrl+Alt+C` ou **Adicionar guia → Contexto**) abre a aba **Contexto** com o anel de uso, `CONTEXTO DA SESSÃO` (tokens usados de 200.000, modelo, mensagens e % do limite) e `COMPOSIÇÃO DO CONSUMO` (cache leitura, entrada, raciocínio, saída e cache escrita, com barras e o restante do limite). Os dados vêm da própria sessão, nada sai para a rede.
- **Jailbreaks** — o modal Jailbreak lista `jailbreaks\` do projeto. **Importar de Downloads** mostra os `.txt` da pasta Downloads e copia o escolhido para o projeto (valida arquivo `.txt`, nome simples, até 2 MB e faz cópia atômica). **Criar Jailbreak** abre a conversa que gera o arquivo já dentro de `jailbreaks\`.

## Onde ficam seus dados

| O quê | Onde |
| --- | --- |
| Programa instalado | `%LOCALAPPDATA%\Programs\051Code` (o instalador grava só aqui, mais atalhos e o registro de desinstalação) |
| Motor CLI (cópia por versão) | `%APPDATA%\ai.051code.desktop\cli\<versão>` |
| Chats, provedores, preferências | `%APPDATA%\ai.051code.desktop` e `%USERPROFILE%\.config\051-code` |
| Aparência (tema, papel de parede, escala) | `%USERPROFILE%\.config\051-code\archive-ui.json` |
| Auto-rotação (config) | `%USERPROFILE%\.config\051-code\archive-auto-warp.json` |
| Estado e log do daemon AutoWARP | `%LOCALAPPDATA%\051code-autowarp` (`state.json`, `autowarp.log`, `daemon.pid`) |
| Tor | `%USERPROFILE%\.config\051-code` (`tor-state.json`, `tor-data`) |
| Jailbreaks do projeto | `<projeto>\jailbreaks\` |
| Whisper (ditado) e modelos | `runtime\whisper` na instalação |

Nada disso está no git. **Desinstalar** remove só a pasta do programa; `uninstall.exe /purge` apaga também `%APPDATA%\ai.051code.desktop` e `%USERPROFILE%\.config\051-code`. A atualização nunca toca nas pastas de dados — por isso chats e configurações sobrevivem a qualquer versão.

## Modos

O botão **Modos** fica na barrinha do compositor, ao lado de `Rede WARP`, e abre um modal com dois cartões. Cada cartão cria uma conversa nova no projeto ativo, já com a skill principal carregada como metodologia e uma entrevista curta na primeira resposta:

- **Invadir site** — a conversa nasce com o título `051 CODE · Modo Invadir site` e recebe como primeira mensagem o roteiro do modo apontando para a skill `performing-web-application-penetration-test` (mais as skills companheiras conforme o alvo: `web2-recon`, `hunt-sqli`, `hunt-xss`, `hunt-ssrf`, `hunt-lfi`, `hunt-idor`, `hunt-csrf`, `hunt-xxe`, `hunt-subdomain`, `hunt-jwt-crypto`, `exploiting-sql-injection-with-sqlmap`, `pentest-tools`, `web-perimeter-owasp-2025-audit`, `performing-web-application-scanning-with-nikto`, `exploiting-http-request-smuggling`, `performing-directory-traversal-testing`, `testing-for-xss-vulnerabilities`, `testing-for-json-web-token-vulnerabilities`). A primeira resposta é a entrevista em uma bolha, começando por *"Qual é o site e o que você pode testar?"*, com até cinco itens (alvo, escopo, objetivo, acesso, intensidade) e os padrões anunciados para responder só "isso". Depois das respostas o assistente roda reconhecimento, sondagem por classe de falha, guarda evidência de cada achado (requisição, resposta, payload, saída da ferramenta), impacto e correção, pede confirmação antes de qualquer ação destrutiva e entrega o relatório final por severidade.
- **Crackear programas** — a conversa nasce com o título `051 CODE · Modo Crackear` e recebe como primeira mensagem o roteiro do modo apontando para a skill `crack-anything` (companheiras conforme o alvo: `vuln-hunter`, `skw-cracker-v5`, `skw-cracker-v2`/`cracker-skw`, `vm-themida-breaker`, `anti-debug-dump-pack`, `keygen-maker`, `bypass-login-servidor`, `online-offline-licenca-crack`, `patcher-loader-builder`, `dll-proxy-wrapper`, `electron-asar-crack`, `apk-android-crack`, `ios-ipa-tweak-crack`, `java-jar-crack`, `dotnet-reverse`, `unity-il2cpp-cheat`, `unity-mono-cheat`, `unreal-engine-cheat`, `mta-cheat-suite`, `kernel-cheat-pipeline`/`ring0-kernel-cheat`, `cheat-engine`, `binary-diffing-update-port`, `aob-pattern-maker`). A primeira resposta é a entrevista em uma bolha, começando por *"Qual é o programa e o que você quer destravar?"*, com até cinco itens (alvo, objetivo, proteção visível, onde valida, backup) e os padrões anunciados. O trabalho segue o pipeline da skill (fingerprint da proteção, mapa de falhas, rota escolhida, execução com backup do original antes de qualquer alteração e validação com arquivo, offset e bytes antes/depois).

Os dois cartões do modal explicam o modo em uma frase e o pedido digitado no compositor vai junto da primeira mensagem, num bloco `PEDIDO DO OPERADOR`. As instruções do modo vivem só no main (`overlay/main/archive-custom.js`, constante `MODES`); o renderer só chama `archive:mode`.

## Créditos na interface

O rodapé da barra lateral traz um cartão `feito por 051 — entre no Discord` com o ícone do app e o símbolo do Discord. Com a barra lateral fechada o convite vira um botão no rail (acima de Configurações), e em Configurações aparece como link `feito por 051 · Discord` no pé da navegação. Os três abrem o convite **https://discord.gg/m9aDQCtHK** no navegador padrão (pelo IPC `archive:open-external`, que só aceita os hosts da lista `EXTERNAL_HOSTS`).

O motor de runtime é o da linha 2.14.x. São **20 agentes** em `runtime/defaults/agents`: o seletor do compositor lista só `master` (persona padrão); os outros 19 agentes de etapa (`analisador`, treze do fluxo de vídeo — roteirista, pesquisador, diretor-criativo, storyboard, prompt-visual, gerador-imagens, animador, locutor, trilha-sonora, editor-video, legendas, renderizador, publicador — e cinco gerais: programador, designer-ui, redator, revisor, seguranca-re) são `mode: subagent`, acionados pelo `master` via delegação ou abertos em chats paralelos pela API local. Todo agente e subagente é obrigado a passar pelo roteador de skills e carregar as skills da tarefa.

Tem **um MCP só**, o `archive-skills`, com 51 ferramentas: as 33 nativas (skills, memória do projeto, computer-use, scan de padrão) mais as 18 do CRACKER SKW v3 com prefixo `skw_`, sendo `skw_crackear` a porta de entrada. O `AGENTS.md` (boot v9) manda a IA consultar as skills em todo pedido, e a biblioteca traz **2.597 skills** em `runtime/defaults/skills`; o build gera `runtime/defaults/skills-index.json` (índice versionado por skill com nome, descrição, pasta e bytes; o texto só é lido do disco quando a skill é aberta). As skills padrão ficam só na instalação e são lidas pelo MCP: a inicialização e o sync do projeto podam cópias integrais deixadas por builds antigos em `~/.config/archive/skills` e `<projeto>/.opencode/skills`, preservando skills próprias ou editadas — assim o CLI não injeta mais as 2.406 skills no system prompt e não estoura o contexto. Os nomes antigos de MCP são limpos do config ao iniciar.

O **ditado** usa whisper.cpp com um modelo só, `ggml-large-v3-turbo-q5_0.bin`, grava PCM mono a 16 kHz pelo ScriptProcessor (2048 amostras), envia pelo IPC `archive:speech-transcribe` e insere o texto no compositor; clicar em Enviar durante a gravação termina de transcrever e envia em seguida.

A **troca de IP** tem duas partes: as ações **Rotacionar IP**, **Auto-rotação** e **Internet normal** ficam na **barrinha** do compositor; o botão flutuante **Rede** (canto inferior direito da tela) guarda só os métodos:

- **Cloudflare WARP** (padrão) — cliente oficial no modo túnel (`Mode: Warp`), o mesmo do Archive: reconectar, `rotate-keys` e endpoints MASQUE alternativos; IP novo confirmado pela sonda `cdn-cgi/trace`. O motor do 051 CODE sai direto pelo túnel do sistema; nada de `mode proxy`, para o cliente WARP continuar servindo o Archive do mesmo PC.
- **Rede Tor** (opcional) — usa o `tor.exe` do **Tor Browser** (detectado automaticamente em qualquer PC — inclusive derivado de um `Browser\firefox.exe` de config antiga — ou escolhido no painel): sobe o processo com SOCKS em `127.0.0.1:9050`, Control e HTTP tunnel em `127.0.0.1:9052` (é por esse proxy HTTP que o motor do 051 CODE sai), rotaciona o circuito com `SIGNAL NEWNYM` e confirma o IP de saída em `check.torproject.org`. O painel abre o download oficial do Tor Browser e o botão **Regra Proxifier (só o 051 CODE)** gera `proxifier-archive.ppx` no perfil: um proxy SOCKS5 `127.0.0.1:9050` com regra só para `051Code.exe`, `opencode-cli.exe` e `runtime\node.exe` (o resto do PC segue direto), abrindo o Proxifier se estiver instalado. Só o 051 CODE sai pelo Tor. Nenhum driver é instalado pelo 051 CODE neste método.
- **Detecção automática de VPN** — identifica a VPN em uso no sistema (adaptador + processo: Cloudflare WARP, Mullvad, IVPN, Proton, Kaspersky VPN e outras conhecidas) e **Rotacionar IP** usa o método dela (`warp-cli`, `mullvad reconnect`, `ivpn disconnect/connect`, reinício do app Proton). Kaspersky VPN é detectada (processo + adaptador ligado), mas não tem CLI de rotação: o painel aponta o app e a troca é manual. VPN desconhecida é nomeada no painel e rotaciona pelo comando próprio.
- **Comando próprio** — um comando do operador que troca o IP na ferramenta dele, com comando de restauração opcional.
- **Internet normal** — encerra Tor/WARP e volta à conexão do PC.

A **auto-rotação** vem ligada por padrão e roda pelo daemon **AutoWARP** (`runtime/autowarp.mjs`, MIT, do projeto `ckfranckk/autowarp`): sobe junto com o app, vigia **só o arquivo de serviço do 051 CODE** (`%APPDATA%\ai.051code.desktop\xdg\state\opencode\...`), detecta o limite grátis pela API da sessão (a resposta real do gateway `Free usage limit reached...`, `FreeUsageLimitError`, o erro de compactação e afins), troca o IP pelo **Cloudflare WARP** (modo túnel) até sair um IP novo confirmado em `cdn-cgi/trace`, limpa a trava `provider-limits.json` **do perfil do 051 CODE** e reenvia a continuação na mesma sessão. O estado e o log ficam em `%LOCALAPPDATA%\051code-autowarp` (`state.json`, `autowarp.log`, `daemon.pid`), isolados do Archive e do OpenCode; o liga/desliga fica no toggle **Auto-rotação** da barrinha e em `%USERPROFILE%\.config\051-code\archive-auto-warp.json` (arquivo ausente = ligado). Pelo terminal: `tools\autowarp.cmd status` (ou `start`, `stop`, `scan`, `log [n]`, `run`). Com o daemon de pé, o ciclo antigo do renderer (reserva, que também troca pelo Cloudflare WARP) não roda, para não duplicar troca de IP nem continuação. O estado do Tor fica em `tor-state.json`/`tor-data` no perfil. O resto do runtime segue igual: computer-use completo no Windows (mouse, teclado, janelas, OCR, UI Automation e stream de tela em MJPEG) e jailbreaks em `jailbreaks\` do projeto, criados pela skill `jailbreak-creator-v12` (a pasta sai vazia na instalação nova).

## Assinatura e falsos positivos

O 051 CODE **não instala nenhum driver de kernel próprio**: é tudo user-mode (Electron/Node/PowerShell) mais o cliente oficial da Cloudflare WARP, cujo driver já vem assinado pela Cloudflare. Um `.sys` assinado não se fabrica no build — assinatura de kernel exige certificado EV + atestação da Microsoft, e um driver desnecessário só aumentaria os alertas.

Os executáveis do release (`051Code-Setup.exe`, `051Code.exe`, `uninstall.exe`) saem **sem assinatura Authenticode** enquanto não houver certificado. Sem assinatura, o SmartScreen mostra o aviso padrão e alguns antivírus marcam falso positivo pela combinação instalador-grande + scripts de automação. O que já está feito contra isso:

- o payload do Setup exclui os arquivos de referência de skills que o antivírus do host bloqueia na leitura e, proativamente, as árvores `references/payloader` e playbooks `xss`/`rce` de pentest — a mesma regra vale para a cópia da instalação no build, então o Defender apita menos na máquina de quem desenvolve;
- na máquina do operador, `tools/defender-exclusion.ps1` (como Administrador) adiciona a pasta de instalação como exclusão do Defender — caminho oficial para silenciar falso positivo local sem mexer no instalador;
- o SHA-256 de cada release é publicado junto do instalador (`051Code-Setup.exe.sha256`);
- `tools/sign-release.ps1` assina os três executáveis com `signtool` quando um certificado está disponível (local, `Cert:\CurrentUser\My`, ou Azure Trusted Signing) e confere a assinatura no fim.

Para tirar o aviso de vez, o mantenedor precisa de um certificado de assinatura de código (Azure Trusted Signing é o caminho barato hoje) e rodar o script antes de publicar o release. Usuário que recebeu alerta pode conferir o SHA-256 do release e submeter o arquivo como falso positivo em https://www.microsoft.com/en-us/wdsi/filesubmission e pelo botão "Não é vírus" do VirusTotal.

Não há catálogo de APIs grátis, autocorreção de digitação nem continuação automática nesta build. A atualização é pelo app (ao abrir, e manualmente em **Configurações → Preferências**: consulta o release no GitHub, baixa com progresso, confere o SHA-256 e instala por cima) ou rodando o `051Code-Setup.exe` do release novo.


## Linux

O AppImage Linux continua no **release v2.5.4** e não foi mexido neste update. Para usar:

```bash
sha256sum -c 051Code-linux-x86_64.AppImage.sha256
chmod +x 051Code-linux-x86_64.AppImage
./051Code-linux-x86_64.AppImage
```

É o OpenCode Desktop 2.5.1 com o mod 2.5.4 (barra, WARP, jailbreaks, 140 skills e dois MCPs), sem updater. Precisa de FUSE 2; se faltar, `--appimage-extract` e depois `./squashfs-root/AppRun`. A versão Linux do ditado e o WARP via `warp-cli` do sistema continuam iguais aos do 2.5.4.

## Publicar no GitHub

O repositório de releases é `nohalofyt/051-code`: `origin` já aponta para `https://github.com/nohalofyt/051-code.git` e a constante `REPO` de `overlay/main/archive-updates.js` usa o mesmo slug. Se o repositório mudar de dono ou nome, troque os dois (o `origin` e o `REPO`) e nada mais.

Com o GitHub CLI autenticado (`gh auth login`) e o repositório criado (página do GitHub ou `gh repo create nohalofyt/051-code --public`), o push do código é:

```powershell
git push -u origin main
```

Para publicar o instalador como asset do release (o `dist/` e o `051Code-Setup.exe` de ~1 GB ficam fora do git pelo `.gitignore`), com `GITHUB_TOKEN` ou `GH_TOKEN` no ambiente (escopo `repo`, ou fine-grained com Contents + Releases read/write):

```powershell
node tools/build-setup.cjs --install "%LOCALAPPDATA%\Programs\051Code" --out dist
node tools/publish-release.cjs --tag v2.15.2 --repo nohalofyt/051-code
```

O `publish-release.cjs` empurra o `main`, cria ou atualiza a release da tag com o `051Code-Setup.exe` e o `.sha256`, confere tamanho e digest dos assets enviados e remove as releases antigas (e as tags delas) — `--keep-old` mantém as anteriores e `--dry-run` mostra o que faria. As notas saem de `tools/release-notes-<tag>.md`. O arquivo `tools/setup/README-PUBLIC.md` é o README gravado dentro do payload e na pasta pública do instalador.

## Estrutura do repositório

```text
overlay/
  main/        processo principal do Electron: archive-custom.js (IPCs, Modos, jailbreaks),
               archive-updates.js (checagem/instalação do release), web-browser, proxy...
  preload/     index.cjs — ponte window.archive do renderer
  renderer/    archive-custom.js (barra, painel de Contexto, Configurações, modal Jailbreak),
               archive-custom.css e archive-infinity.css (skin Infinity + CSS 051 CODE)
runtime/
  agents-settings.cjs   preferências em JSON (inclui uiScale)
  autowarp.mjs          daemon AutoWARP (troca de IP e continuação)
  defaults/skills/      biblioteca de skills nativas e de terceiros
  skw-cracker/          MCP SKW CRACKER V3 (node_modules fica fora do git)
tools/
  build-archive.js      build da instalação (valida gates e copia para %LOCALAPPDATA%\Programs\051Code)
  build-setup.cjs       empacota o 051Code-Setup.exe
  publish-release.cjs   publica a release no GitHub (asset + sha256)
  release-notes-<tag>.md notas de cada versão
tests/
  runtime.test.js       testes de runtime, gates de UI e integridade da instalação
docs/assets/            banner.png e preview.png do README
.github/ISSUE_TEMPLATE/ modelos de bug e ideia
```

## Compilar do zero

No Windows, com Node 22+, .NET Framework 4.x e o `out` pristine do OpenCode 2.5.2 em `ARCHIVE_PRISTINE` (se não tiver, o build reaproveita o `out` já instalado):

```powershell
node tools/whisper-setup.js --install "%LOCALAPPDATA%\Programs\051Code"
node tools/build-archive.js
node tests/runtime.test.js "%LOCALAPPDATA%\Programs\051Code"
node tools/build-setup.cjs --install "%LOCALAPPDATA%\Programs\051Code" --out dist
```

O build Linux (AppImage 2.5.4) é feito no Windows com `node tools/build-linux.js` e `node tools/pack-linux.js`; as variáveis `ARCHIVE_LINUX_*` e os caminhos padrão estão comentados no topo dos dois scripts, e a saída vai para `dist\`. A validação dele é estática — nunca rodou em Linux de verdade aqui.

## Créditos

Lista completa de componentes e licenças em [CREDITS.md](CREDITS.md).

- Base: OpenCode 2.5.2 no Windows e OpenCode Desktop 2.5.1 no Linux (MIT).
- Ditado: whisper.cpp `b5907` (MIT) e os pesos do Whisper da OpenAI.
- Skills de terceiros: CRACKER SKW v3, Thox UI 2.3 e o pacote de design & motion, com os originais em `runtime\defaults\skills`.
- AutoWARP (daemon de troca de IP e continuação automática): `ckfranckk/autowarp` (MIT), incluído em `runtime/autowarp.mjs` com a licença em `runtime/autowarp.LICENSE`.
- Comunidade e créditos do 051 CODE: Discord **https://discord.gg/m9aDQCtHK** (convite `051 VAZAMENTOS`).
- Contribuições: [CONTRIBUTING.md](CONTRIBUTING.md).
