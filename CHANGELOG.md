# Changelog

Mudanças visíveis do 051 CODE. O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); as versões são as do instalador (`051Code-Setup.exe`).

## 2.15.3

### Rede — Tor
- **Tor Browser detectado com Desktop/Downloads no OneDrive:** o `runtime/tor.cjs` lê o `User Shell Folders` do registro (HKCU) e expande as variáveis, além de procurar em `%OneDrive%`/`%OneDriveConsumer%`/`%OneDriveCommercial%`, `%PUBLIC%\Desktop` e Program Files. Antes só olhava `%USERPROFILE%\Desktop`, que some quando o OneDrive redireciona a pasta — o painel dizia "Tor não encontrado neste PC" mesmo com o Tor Browser instalado.
- **Tor sobe de fato no Windows:** o log do Tor ia por `--Log notice file "…"` e o Tor 0.4.9 trata as aspas como parte do nome do arquivo (`Invalid argument`), encerrando antes de abrir as portas. Agora o stdout/stderr do `tor.exe` são redirecionados para `tor.log`. Verificado ao vivo: bootstrap em ~16 s, `HTTP_PROXY=http://127.0.0.1:9052` no `prepare()`, saída `IsTor: true` e rotação por NEWNYM com IP novo.

### Interface
- **Painel Rede sempre dentro da janela:** o painel escolhe abrir acima ou abaixo do botão Rede conforme o espaço livre, limita o `max-height` à altura disponível (com rolagem interna), usa `box-sizing: border-box` e largura `min(340px, 100vw - 16px)`; recalcula o encaixe em resize e quando o conteúdo muda de tamanho (`ResizeObserver`). Os botões de método quebram linha em vez de sair da borda.
- **Botões nativos da janela não cobrem o topo em janela estreita:** em largura < 768px a barra `Sessão | Alteração | Mais…` reserva a faixa direita dos controles nativos (138px divididos pela escala da interface). A barra mobile de Configurações (`Preferências ⌄`) reserva a mesma faixa, inclusive no corte por container (≤ 799px). Verificado com escala 100% e 125%.
- **AutoWARP 1.3.0 (`runtime/autowarp.mjs`):** quando o limite grátis volta, o daemon gira o WARP de novo e reenvia a continuação; a troca recente de outra sessão é reaproveitada; sessão que já voltou a rodar é ignorada.

### Interno
- Testes: `tests/runtime.test.js` cobre `torCandidates` com o User Shell Folders, as raízes do OneDrive e o registro vivo da máquina.

## 2.15.2

### Segurança
- **Gateway local (`127.0.0.1:4199`) com autenticação:** todo `/v1/*` exige `Authorization: Bearer archive-local` (401 `invalid_api_key` sem o header), o `Access-Control-Allow-Origin: *` saiu e o `Host` só é aceito em `127.0.0.1`/`localhost` na porta configurada (403 `forbidden_host`, fecha DNS rebinding). `/health` continua aberto. O site e o README mostram o header no `curl`.
- **Atualizador fail-closed:** o instalador só é baixado e executado quando o release publica um SHA-256 válido (o `digest` do asset ou o `.sha256`); a URL do asset precisa ser do próprio repositório (`https://github.com/nohalofyt/051-code/releases/download/...`) e o hash é reconferido em disco imediatamente antes do `spawn`.
- **Relay pessoal fora do build público:** o `archive-sync.js` (webhooks do Discord do operador) não é mais copiado para o payload nem para o instalador; o build falha se o arquivo ou um token de webhook aparecer em `archive-custom.js`, `archive-updates.js` ou no preload, e o `build-setup` recusa qualquer URL de webhook do Discord no payload. Uso local: `ARCHIVE_LOCAL_SYNC=1 node tools/build-archive.js`.
- `overlay/main/archive-sync.js` entrou no `.gitignore`.

### Ícone
- Ícone novo do app, do EXE e dos atalhos: placa preta arredondada com o wordmark **051** em blocos angulares (mesma marca da sidebar, sem o texto "Vazamentos" do ícone antigo), branco → cinza no gradiente vertical. Desenhado em vetor por tamanho (`tools/make-archive-icon.ps1`) e codificado por `tools/icon-encode.mjs` (filtro PNG adaptativo + deflate 9): o `archive.ico` (16/24/32/48/64/128/256, PNG embutido) caiu de 98,9 KB para 17,3 KB e o PNG de 256 px de 61,5 KB para 6,9 KB.

### Config remota (Discord)
- A cada 1 hora com o app aberto, o 051 CODE busca `remote.json` no repositório (`https://raw.githubusercontent.com/nohalofyt/051-code/main/remote.json`) e usa o campo `discord` como convite do botão **entre no Discord** da sidebar — dá para trocar o link sem lançar versão nova. Há um slot para um segundo repositório de reserva em `REMOTE_CONFIG_URLS`.
- Só aceita convite `discord.gg/…` ou `discord.com/invite/…`; se a rede falhar ou o arquivo vier inválido, prevalece o último link válido salvo em `archive-remote.json` (ou o padrão do código).

### Modos
- Novos modos em **Modos**, na barra do compositor: **Modo Demônio** (jailbreak de persona — responde xingando e explica qualquer assunto do jeito mais simples possível) e **Editar vídeos** (corte, junção, legenda, narração e exportação com FFmpeg ou pela produção completa de vídeo).
- O cartão do modo abre uma conversa nova no projeto ativo já com o modo carregado (`archive:mode` aceita `site`, `crack`, `demon` e `video`).

### Variante da sessão
- O seletor de variante do modelo (antigo `max ⌄` / `default` escondido até o hover) virou um pill com o medidor de segmentos (lime nos níveis abaixo, bolinha branca no atual) e o nome da variante em português à direita (`Padrão`, `Baixo`, `Médio`, `Alto`, `Máximo`). O clique abre o mesmo menu nativo; os níveis são lidos do próprio menu de cada modelo.

### Barra do compositor
- A barra rola na horizontal arrastando com o mouse quando o conteúdo passa da largura (cursor `grab`/`grabbing`, clique curto continua clicando).
- Barra redesenhada em uma linha, com grupos: rede (`WARP ON`, `Rotacionar IP`, `Auto-rotação`, `Internet normal`), prompt (`Criar Jailbreak`, `Melhorar`, `Desfazer`) e biblioteca (`Jailbreak`, `Rede WARP`, `Modos`, `Atualizar vX`).
- Todos os botões viraram pills com ícone SVG de 13 px e rótulo; verde = ligado (`Internet normal`, `Jailbreak`), âmbar = automático (`Auto-rotação`), branco discreto = `Criar Jailbreak`, branco sólido = `Atualizar vX`.
- O pill de rede dentro da barra virou o botão `Rede WARP`, que abre o mesmo painel de métodos (WARP, Tor, VPN, comando próprio).
- Densidades `wide`/`narrow`/`tight` da barra preservadas: em `tight` os separadores somem, os ícones encolhem e, com o pill `Atualizar` visível, o chip `WARP ON` sai e o rótulo vira `Atualizar` para caber sem rolagem.

### Atualização
- **Atualizar vX** na barra: a checagem ao abrir não baixa nem fecha mais o app sozinho. Ela para quando encontra versão nova e mostra o botão `Atualizar vX`; o clique baixa o `051Code-Setup.exe` com progresso no próprio rótulo (`Atualizando N%`, `Conferindo…`, `Instalando…`), confere o SHA-256 e instala em silêncio.
- `Atualizar automaticamente ao abrir` continua desligável em **Configurações → Preferências**; o botão de checagem manual segue lá.

### Jailbreak
- **Importar de Downloads** no modal Jailbreak: lista os `.txt` de `Downloads` e copia o escolhido para `jailbreaks/` do projeto (validação de nome, extensão, 2 MB e cópia atômica).
- `Criar Jailbreak` agora manda salvar o arquivo direto em `jailbreaks/` do projeto, não em `Downloads`.

### Painel de Contexto
- Nova aba **Contexto** no painel lateral da sessão (`Ctrl+Alt+C` ou **Adicionar guia → Contexto**), com:
  - anel de uso + `CONTEXTO DA SESSÃO` (tokens usados / limite, modelo, número de mensagens, % do limite);
  - `COMPOSIÇÃO DO CONSUMO` com barras por tipo: cache leitura, entrada, raciocínio, saída e cache escrita, além do restante do limite.
- Item **Contexto** injetado no menu "Adicionar guia" com a mesma estrutura nativa (`menu-v2-item`) e o anel de progresso da sessão.
- Campo de endereço do navegador com placeholder `Pesquisar ou digitar endereço`.

### Aparência
- **Escala da interface** em Configurações → Aparência: controle de 80% a 130% (passo de 5) que aplica zoom no app em tempo real e salva em `archive-ui.json`.
- Botão **Restaurar padrão** volta papel de parede, opacidade, desfoque e escala ao padrão.

### Repositório
- Kit público: `CONTRIBUTING.md`, `CREDITS.md`, `CHANGELOG.md`, issue templates em `.github/ISSUE_TEMPLATE/`, banner e preview em `docs/assets/`.
- `.gitignore` passa a excluir `runtime/skw-cracker/node_modules/` (dependências de runtime instaladas no build).

## 2.15.1

Primeiro release público: OpenCode 2.5.2 com marca própria, skin Infinity, troca de IP (WARP/Tor/VPN), ditado offline, computer-use, MCP com skills e agentes.

### Modos
- Botão **Modos** na barra com dois cartões:
  - **Invadir site** — abre conversa nova com a skill `performing-web-application-penetration-test` e entrevista curta; entrega relatório por severidade.
  - **Crackear programas** — abre conversa nova com a skill `crack-anything` e entrevista curta; backup do original antes de qualquer alteração.

### Interface
- Skin Infinity com a marca 051 CODE, wordmark com scramble na tela inicial.
- Tela de Configurações no visual Infinity, rail de 68 px com a barra lateral fechada.
- Aparência e desempenho: 8 temas, papel de parede, foto de perfil, banner animado, sons e som de clique personalizado, exportação em TXT.
- Splash `051 CODE — Preparando o workspace` e menu ≡ enxuto.

### Rede e runtime
- Cloudflare WARP (modo túnel), rede Tor via `tor.exe`, detecção automática de VPN e comando próprio; auto-rotação no limite grátis pelo daemon AutoWARP.
- Gateway local OpenAI-compatível em `127.0.0.1:4199` (configurável).
- MCP único `archive-skills` (51 ferramentas: 33 nativas + 18 `skw_`) e 2.597 skills indexadas.
- 20 agentes (`master` + 19 de etapa), ditado offline com `whisper.cpp` e computer-use completo.
