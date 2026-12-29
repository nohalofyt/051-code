# Como contribuir com o 051 CODE

O 051 CODE é o OpenCode 2.5.2 (Electron + CLI) com a camada 051 CODE por cima. O que é do OpenCode fica como está; o que é deste repositório mora em `overlay/`, `runtime/`, `tools/` e `tests/`.

## Antes de abrir uma issue

- Reproduza na última release (`051Code-Setup.exe` em [Releases](https://github.com/nohalofyt/051-code/releases)).
- Rode os testes na instalação:

```powershell
node tests/runtime.test.js "%LOCALAPPDATA%\Programs\051Code"
```

- Tire chaves de API, tokens e dados pessoais de logs e prints. O 051 CODE não pede sua chave em issue nenhuma.

## Fluxo de código

1. Trabalhe em um branch a partir de `main`.
2. Edite em `overlay/` (main, preload, renderer), `runtime/` (agentes, skills, settings) ou `tools/` (build). Nunca edite `C:\Users\<você>\AppData\Local\Programs\051Code`: o build sobrescreve essa pasta.
3. Valide:

```powershell
node --check overlay/renderer/archive-custom.js
node tools/build-archive.js
node tests/runtime.test.js "%LOCALAPPDATA%\Programs\051Code"
```

4. Se mudar rótulos, mantenha **português do Brasil**. Nomes internos (`archive-*`, IPCs `archive:*`) seguem em inglês.
5. Abra o PR descrevendo o que mudou, o que foi testado e como conferir.

## Regras do projeto

- **Interface em português.** Botões, tooltips, toasts e Configurações. Código e comentários podem ficar como estão.
- **Nada de marca de terceiros.** Não copie nome, logo ou prefixo de CSS de outros launchers.
- **Não quebre os gates do build.** `tools/build-archive.js` e `tests/runtime.test.js` travam nomes de métodos, rótulos e IPCs esperados; se precisar mudar um, mude o teste junto e explique no PR.
- **O instalador não vai para o git.** `dist/` e `051Code-Setup.exe` são assets de release (`.gitignore`).
- **Dependências de runtime não vão para o git.** `runtime/skw-cracker/node_modules/` é instalado no build.
- **Sem dados do operador no repositório.** `jailbreaks/`, perfis, estado e logs ficam fora do commit.

## Segurança e uso

O 051 CODE inclui ferramentas de segurança ofensiva e offline (skills de crack, pentest, engenharia reversa) e um MCP local. Use apenas em sistemas e arquivos que você tem direito de testar ou modificar. Vulnerabilidades no próprio 051 CODE: descreva o impacto no PR ou no Discord, sem incluir exploits contra terceiros.
