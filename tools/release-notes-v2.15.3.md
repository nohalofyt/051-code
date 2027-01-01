## 051 CODE 2.15.3

Correções de rede e interface: detecção do Tor Browser com Desktop no OneDrive, painel Rede sempre dentro da janela e botões nativos da janela sem cobrir a navegação em janela estreita.

### Rede — Tor
- **Tor Browser detectado com Desktop/Downloads no OneDrive:** o `runtime/tor.cjs` lê o `User Shell Folders` do registro (HKCU) e expande as variáveis, além de procurar em `%OneDrive%`/`%OneDriveConsumer%`/`%OneDriveCommercial%`, `%PUBLIC%\Desktop` e Program Files. Antes só olhava `%USERPROFILE%\Desktop`, que some quando o OneDrive redireciona a pasta — o painel dizia "Tor não encontrado neste PC" mesmo com o Tor Browser instalado.

### Interface
- **Painel Rede sempre dentro da janela:** escolhe abrir acima ou abaixo do botão Rede conforme o espaço livre, limita o `max-height` à altura disponível (com rolagem interna), usa `box-sizing: border-box` e largura `min(340px, 100vw - 16px)`; recalcula o encaixe em resize e quando o conteúdo muda de tamanho (`ResizeObserver`). Os botões de método quebram linha em vez de sair da borda.
- **Botões nativos da janela não cobrem o topo em janela estreita:** em largura < 768px a barra `Sessão | Alteração | Mais…` reserva a faixa direita dos controles nativos (138px divididos pela escala da interface). A barra mobile de Configurações (`Preferências ⌄`) reserva a mesma faixa, inclusive no corte por container (≤ 799px). Verificado com escala 100% e 125%.
- **AutoWARP 1.3.0 (`runtime/autowarp.mjs`):** quando o limite grátis volta, o daemon gira o WARP de novo e reenvia a continuação; a troca recente de outra sessão é reaproveitada; sessão que já voltou a rodar é ignorada.

### Interno
- Testes: `tests/runtime.test.js` cobre `torCandidates` com o User Shell Folders, as raízes do OneDrive e o registro vivo da máquina (199 checks).

### Instalação
Baixe o `051Code-Setup.exe` abaixo e execute. O SHA-256 está em `051Code-Setup.exe.sha256` e no `digest` do asset no GitHub.
SHA-256: `be6a1fcb17043ced7fd705199898428c755f28bee79d3c2b0571e11e438d50a2` (988324352 bytes)
