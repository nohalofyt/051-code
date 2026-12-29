## 051 CODE 2.15.1

Primeiro release público do 051 CODE: OpenCode 2.5.2 (Electron + CLI) com marca própria, skin Infinity, troca de IP (WARP/Tor/VPN), ditado offline, computer-use, MCP com skills e agentes.

### Modos
- Botão **Modos** na barrinha do compositor, ao lado de `Rede WARP`, com dois cartões:
  - **Invadir site** — abre uma conversa nova já com a skill `performing-web-application-penetration-test` como metodologia e a entrevista curta (alvo, escopo, objetivo, acesso, intensidade); depois das respostas roda reconhecimento, sondagem por classe de falha e entrega o relatório por severidade com evidência e correção.
  - **Crackear programas** — abre uma conversa nova já com a skill `crack-anything` e a entrevista curta (alvo, objetivo, proteção visível, onde valida, backup); segue o pipeline da skill com backup do original antes de qualquer alteração e validação por arquivo, offset e bytes antes/depois.
- A conversa nasce no projeto ativo com o título `051 CODE · Modo Invadir site` ou `051 CODE · Modo Crackear`.

### Créditos
- Cartão `feito por 051 — entre no Discord` no rodapé da barra lateral, botão no rail fechado e link `feito por 051 · Discord` no pé de Configurações — os três abrem o convite **https://discord.gg/m9aDQCtHK**.

### Interface
- Skin Infinity com a marca 051 CODE: logo pixelado, wordmark com scramble na tela inicial, barra única no compositor (estado de rede, `Rotacionar IP`, `Auto-rotação`, `Internet normal`, `Criar Jailbreak`, `Melhorar`, `Desfazer`, `Jailbreak`, `Rede WARP`, `Modos`) e sem indicador de uso de tokens/custo no cabeçalho.
- Tela de Configurações no visual do Infinity ao vivo: rail arredondado, itens de uma linha, grupos Aplicativo / Conexões e projetos / Sistema, busca nativa, switches com resposta ao clique e layout responsivo.
- Janela principal só aparece depois da primeira pintura do renderer (splash `051 CODE — Preparando o workspace`): fim da tela preta no boot.
- Abas laterais fixas; sidebar fechada vira rail de 68px com ícones de expandir, navegação, Discord e Configurações.
- Aparência e desempenho: 8 temas do Infinity, papel de parede, foto de perfil e banner animado, sons e som de clique personalizado, nome exibido, exportação de conversa em TXT.
- Menu ≡ enxuto (`Recarregar`, `Reiniciar`, `Arquivo → Configurações`, `Ajuda → Exportar logs…`) e colar print virando anexo direto.

### Rede e gateway
- Cloudflare WARP (modo túnel), rede Tor via `tor.exe` do Tor Browser com NEWNYM, detecção automática de VPN (Mullvad, IVPN, Proton, Kaspersky, etc.) e comando próprio; auto-rotação no limite grátis pelo daemon AutoWARP (`ckfranckk/autowarp`, MIT).
- Gateway de API local OpenAI-compatível em `127.0.0.1:4199` (configurável), com `GET /v1/models`, `POST /v1/chat/completions` e `POST /v1/completions` (JSON ou SSE) e toggle em Configurações → Provedores.

### Runtime
- MCP único `archive-skills` com 51 ferramentas (33 nativas + 18 do CRACKER SKW v3 com prefixo `skw_`) e 2.597 skills indexadas em `runtime/defaults/skills-index.json`.
- 20 agentes: `master` no seletor do compositor e 19 agentes de etapa como subagentes.
- Ditado offline com `whisper.cpp` e modelo `ggml-large-v3-turbo-q5_0.bin`; computer-use completo (mouse, teclado, janelas, OCR, UI Automation, stream de tela).
- `Criar Jailbreak` abre a conversa com a skill `jailbreak-creator-v12` (v12.1).

### Instalação
Baixe o `051Code-Setup.exe` abaixo e execute. O SHA-256 está em `051Code-Setup.exe.sha256` e no `digest` do asset no GitHub.
SHA-256: `a2cc24167a642ee543e1ac4af8e3300f643db94487a9d5e131db32c74fd7a299` (989353472 bytes)
