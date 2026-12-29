# Créditos

O 051 CODE é construído sobre software de terceiros. Este arquivo lista o que está embutido e sob qual licença.

## Base

| Projeto | Uso | Licença |
| --- | --- | --- |
| OpenCode 2.5.2 (Electron + CLI, Windows) | motor do app, UI nativa | MIT |
| OpenCode Desktop 2.5.1 (Linux) | base do AppImage v2.5.4 | MIT |

A licença do OpenCode está em `LICENSE` na raiz do repositório.

## Componentes embutidos

| Projeto | Uso | Onde | Licença |
| --- | --- | --- | --- |
| whisper.cpp `b5907` | ditado por voz offline | `runtime/whisper` | MIT |
| Whisper `ggml-large-v3-turbo-q5_0.bin` | modelo do ditado (pesos da OpenAI) | `runtime/whisper` | pesos OpenAI |
| AutoWARP (`ckfranckk/autowarp`) | daemon de troca de IP e continuação no limite grátis | `runtime/autowarp.mjs`, licença em `runtime/autowarp.LICENSE` | MIT |
| Cloudflare WARP | túnel de rede via cliente oficial | instalado no PC | Cloudflare |
| Tor Browser (`tor.exe`) | rede Tor opcional via SOCKS/Control | instalado no PC | Tor Project |

## Skills e agentes

A biblioteca em `runtime/defaults/skills` e o MCP único `archive-skills` trazem skills originais e de terceiros, entre elas:

- **CRACKER SKW v3** (pacote com prefixo `skw_`)
- **Thox UI 2.3**
- pacote de design e motion (frontend-design, design-taste, unslop, impeccable, design-system, design-auditor, color-expert, motion-design, ui-animation, gsap, framer-motion, webgl-3d, canvas-design, animated-components)
- skills de pentest e engenharia reversa citadas nos Modos `Invadir site` e `Crackear programas`

Cada skill mantém o próprio `SKILL.md` e eventuais licenças na pasta de origem.

## Agradecimentos

- Comunidade do Discord **051 VAZAMENTOS** — https://discord.gg/m9aDQCtHK
- Projetos de referência open source da cena de cheats e RE que inspiraram os fluxos de Modos e jailbreaks.

Nada aqui é oficial do OpenCode, da Cloudflare, da OpenAI ou do Tor Project.
