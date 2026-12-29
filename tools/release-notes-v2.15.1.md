## 051 CODE 2.15.1

### Configurações
- Tela de Configurações no visual do Infinity ao vivo (cascade gb-mac + studio): rail arredondado, itens de uma linha, grupos Aplicativo / Conexões e projetos / Sistema, busca nativa, switches com resposta ao clique e layout responsivo para janela estreita (<= 799px).
- Botão de Configurações da sidebar/rail sempre abre a tela, inclusive pelo atalho e pela rota `/settings`.

### Gateway de API local (Configurações > Provedores)
- Servidor OpenAI-compatível em `127.0.0.1`, porta `4199` (configurável), chave `archive-local`:
  - `GET /v1/models` lista os 25 modelos de chat habilitados (`providerID/modelID`)
  - `POST /v1/chat/completions` e `POST /v1/completions`, JSON ou SSE (`stream: true`)
  - variante no modelo: `providerID/modelID:low`, `:high`, `:max`
  - erros no formato OpenAI: `404 model_not_found`, `429 rate_limit_exceeded`, `503 service_unavailable`, `400 invalid_request`
- Toggle em Provedores com status Online/Parado, contagem e lista de modelos copiáveis, porta editável, Base URL e API Key com botão copiar.
- Config em `~/.config/archive/archive-gateway.json`; sobe no boot quando habilitado e desce ao fechar o app.

### Rede e interface
- WARP em modo proxy HTTP (WarpProxy), como no Infinity; AutoWARP (`ckfranckk/autowarp`) como motor padrão da auto-rotação.
- Barra do compositor em uma linha (nowrap), Novo chat real, Marketplace e Suporte fora da lateral.

### Instalação
Baixe o `051Code-Setup.exe` abaixo e execute. O SHA-256 está em `051Code-Setup.exe.sha256` e no `digest` do asset no GitHub.
SHA-256: `9de16f89730cc7a8bd7164388055fdd39300ec01f420549a8b55f5ca963133d1` (988062208 bytes)
