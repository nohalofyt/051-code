## 051 CODE 2.15.2

Correções de segurança e o pacote de novidades que estava em `Não lançado` no CHANGELOG.

### Segurança
- **Gateway local (`127.0.0.1:4199`) com autenticação:** todo `/v1/*` exige `Authorization: Bearer archive-local` — sem o header o gateway responde `401 invalid_api_key` e nem lê o corpo. O `Access-Control-Allow-Origin: *` saiu (página nenhuma na web lê ou dispara o gateway pelo navegador) e o `Host` só é aceito em `127.0.0.1`/`localhost` na porta configurada (`403 forbidden_host`, fecha DNS rebinding). `GET /health` continua aberto. O site e o README mostram o header no `curl`.
- **Atualizador fail-closed:** o `051Code-Setup.exe` só é baixado e executado quando o release publica um SHA-256 válido (o `digest` do asset ou o `051Code-Setup.exe.sha256`); a URL do asset precisa ser do próprio repositório (`https://github.com/nohalofyt/051-code/releases/download/...`); se não houver hash, a instalação é recusada; o hash é reconferido em disco imediatamente antes de executar (depois do download completo).
- **Relay pessoal fora do build público:** o `archive-sync.js` (webhooks do Discord do operador) não vai mais para o payload nem para o instalador; o build falha se o arquivo ou um token de webhook do Discord aparecer em `archive-custom.js`, `archive-updates.js` ou no preload, e o `build-setup` recusa qualquer URL de webhook do Discord no payload. Uso local: `ARCHIVE_LOCAL_SYNC=1 node tools/build-archive.js`.
- `overlay/main/archive-sync.js` entrou no `.gitignore`.

### Ícone e interface
- Ícone novo do app, do EXE e dos atalhos (placa preta arredondada com o wordmark **051** em blocos angulares; `archive.ico` com 16–256 px, 17,3 KB).
- Sidebar Infinity só com Programar (Área de trabalho, Projetos e histórico), rail de 68 px, barras do teto de consumo, quadradinho de copiar no código e pills do compositor.
- **Modos** ganhou **Modo Demônio** (persona que xinga e explica simples) e **Editar vídeos** (corte, junção, legenda, narração, exportação); o cartão abre a conversa já com o modo carregado.
- Barra do compositor rola arrastando com o mouse em linha única, com grupos rede / prompt / biblioteca.
- Pill do medidor de variante da sessão no lugar do antigo `max ⌄`.
- **Painel de Contexto** (Ctrl+Alt+C ou Adicionar guia → Contexto) com anel de uso, composição do consumo por tipo e limite da sessão.
- **Escala da interface** (80%–130%) e Restaurar padrão em Configurações → Aparência.

### Atualização
- **Atualizar vX** na barra: a checagem ao abrir só sinaliza a versão nova; o clique baixa com progresso no rótulo, confere o SHA-256 e instala em silêncio.
- Config remota do Discord: `remote.json` no repositório troca o convite do botão entre no Discord sem lançar versão nova (validado por regex de convite; último link válido fica salvo).

### Jailbreak
- **Importar de Downloads** no modal Jailbreak (só `.txt`, até 2 MB, nome validado, cópia atômica) e `Criar Jailbreak` salvando direto em `jailbreaks/` do projeto.

### Instalação
Baixe o `051Code-Setup.exe` abaixo e execute. O SHA-256 está em `051Code-Setup.exe.sha256` e no `digest` do asset no GitHub.
SHA-256: `f5bd0db41d41cf8c460aff3da73a9518f7d5d95f2042d414653541b9e85402f2` (988322304 bytes)
