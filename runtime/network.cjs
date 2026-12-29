const { initialize, resolvePaths, environment } = require('./paths.cjs');
const createSettings = require('./agents-settings.cjs');
const warpLib = require('./warp.cjs');
const torLib = require('./tor.cjs');
const vpnLib = require('./vpn.cjs');

const proxyKeys = ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy'];
const LOOPBACK = ['127.0.0.1', 'localhost', '::1'];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let warpController = null;
let torController = null;
let vpnController = null;
let configDir = '';
let torState = { ready: false, error: '' };
let warpTunnelState = { ready: false, error: '' };
let ipOptions = { ipMethod: 'warp', ipCommand: '', ipRestore: '', torPath: '', effort: 'auto' };

// Le a escolha de rede salva pelo overlay (archive-ui.json no config do Archive).
function readIpOptions() {
  if (!configDir) return ipOptions;
  try {
    const saved = createSettings(configDir).read();
    ipOptions = {
      ipMethod: saved.ipMethod,
      ipCommand: saved.ipCommand,
      ipRestore: saved.ipRestore,
      torPath: saved.torPath,
      effort: saved.effort,
      autoUpdate: saved.autoUpdate
    };
  } catch {}
  return ipOptions;
}

function warp() {
  if (!warpController) warpController = warpLib.createController({ ipOptions: { ...ipOptions } });
  return warpController;
}

function tor() {
  if (!torController) torController = torLib.createTorController({ settings: () => readIpOptions() });
  return torController;
}

// Sobe o Tor (ou adota um Tor externo ja em execucao com a mesma senha de controle) e
// registra a falha para o status/prepare mostrarem a causa em vez de um proxy morto.
async function startTor() {
  const controller = tor();
  try {
    await controller.start();
    torState = { ready: true, error: '' };
  } catch (error) {
    torState = { ready: false, error: error?.message || String(error) };
    throw error;
  }
  return controller;
}

function vpn() {
  if (!vpnController) vpnController = vpnLib.createVpnController({ warp: warp(), findWarpExe: () => warpLib.findWarpCli() });
  return vpnController;
}

// O motor do Archive (Bun) precisa do proxy HTTP em HTTP_PROXY/HTTPS_PROXY/ALL_PROXY;
// socks5h:// e recusado pelo Bun (UnsupportedProxyProtocol). O Tor expoe HTTP CONNECT
// em 127.0.0.1:9052 (HTTPTunnelPort). O metodo WARP nao usa proxy HTTP: sai pelo tunel do
// proprio cliente WARP, igual ao Archive.
function setProxyEnv(env, proxy) {
  for (const name of proxyKeys) env[name] = proxy;
  // O servico local (127.0.0.1:3199), o MCP e o sidecar nunca podem sair pelo proxy.
  for (const name of ['NO_PROXY', 'no_proxy']) {
    const current = String(env[name] || '').split(',').map(s => s.trim()).filter(Boolean);
    const merged = [...new Set([...current, ...LOOPBACK])];
    env[name] = merged.join(',');
  }
  return env;
}

function active(options) {
  const merged = options && typeof options === 'object' ? { ...readIpOptions(), ...options } : readIpOptions();
  if (merged.ipMethod === 'tor') return tor();
  if (merged.ipMethod === 'auto') return vpn();
  return warp();
}

function configure(profile, options = {}) {
  configDir = options.config || configDir;
  if (options.ipOptions) Object.assign(ipOptions, options.ipOptions);
  warpController = warpLib.createController({ profile, ipOptions: () => readIpOptions() });
  torController = torLib.createTorController({ profile, settings: () => readIpOptions() });
  vpnController = vpnLib.createVpnController({ warp: warpController, findWarpExe: () => warpLib.findWarpCli() });
  torState = { ready: false, error: '' };
  warpTunnelState = { ready: false, error: '' };
  return warpController;
}

function removeLegacyProxy(env) {
  for (const name of proxyKeys) {
    if (/^http:\/\/127\.0\.0\.1:17890\/?$/.test(env[name] || '')) delete env[name];
  }
  return env;
}

// O cliente Cloudflare WARP anuncia o modo no `warp-cli settings` ("Mode: WarpProxy on
// port <porta>"). O 051 CODE nao usa esse modo: ele e o Archive dividem o mesmo cliente e
// os dois falam pelo tunel (Mode: Warp). O parser fica para detectar e desfazer um
// WarpProxy deixado por builds antigas.
const WARP_PROXY_PATTERN = /Mode:\s*WarpProxy on port (\d+)\s*$/mi;

function parseWarpProxyPort(text) {
  const match = WARP_PROXY_PATTERN.exec(String(text || ''));
  if (!match) return 0;
  const port = Number(match[1]);
  return port >= 1024 && port <= 65535 ? port : 0;
}

async function warpConnectedNow() {
  try { return /Status update:\s*Connected\b/i.test(await warpLib.run(['status'])); } catch { return false; }
}

async function waitWarpConnected(want, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if ((await warpConnectedNow()) === want) return true;
    if (Date.now() >= deadline) return false;
    await delay(350);
  }
}

// Garante o WARP no modo tunel (Mode: Warp) e conectado. O trafego direto (motor do 051,
// sonda de IP e o Archive) passa pelo tunel do sistema; nada de `mode proxy`, que tira o
// trafego direto do tunel e quebra a rotacao do Archive. Se o cliente tiver ficado em
// modo proxy/DoH, volta para o tunel e reconecta.
async function ensureWarpTunnelMode(deps = {}) {
  const run = deps.run || (args => warpLib.run(args));
  const connected = deps.connected || warpConnectedNow;
  const waitConnected = deps.waitConnected || waitWarpConnected;
  let settings = '';
  try { settings = await run(['settings']); } catch {}
  const inProxy = parseWarpProxyPort(settings) > 0 || /Mode:\s*WarpProxy\b/im.test(settings);
  if (inProxy) {
    await run(['mode', 'warp']);
    try { await run(['disconnect']); } catch {}
    await waitConnected(false, 6000);
  }
  if (!(await connected())) {
    await run(['connect']);
    if (!(await waitConnected(true, 15000))) throw Error('O Cloudflare WARP não conectou.');
  }
  return true;
}

async function prepare(options = {}) {
  const paths = initialize(resolvePaths(options));
  configure(paths.profile, { config: paths.config });
  const env = removeLegacyProxy(environment(paths));
  const opts = readIpOptions();
  if (opts.ipMethod === 'tor') {
    // HTTP CONNECT local do Tor (HTTPTunnelPort): o fetch do Bun nao aceita socks5h://.
    // O Tor sobe (ou e adotado) antes de apontar o motor para 127.0.0.1:9052; se falhar,
    // o motor nasce direto em vez de preso a uma porta que ninguem escuta.
    try {
      await startTor();
      setProxyEnv(env, 'http://127.0.0.1:' + tor().ports.http);
    } catch (error) {
      torState = { ready: false, error: error?.message || String(error) };
    }
  } else if (opts.ipMethod === 'warp') {
    // WARP em modo tunel (o mesmo do Archive): o motor sai direto pelo tunel do sistema.
    // Limpa proxies herdados para o motor nao sair por Tor/outro proxy.
    for (const name of proxyKeys) delete env[name];
    try {
      await ensureWarpTunnelMode();
      warpTunnelState = { ready: true, error: '' };
    } catch (error) {
      warpTunnelState = { ready: false, error: error?.message || String(error) };
    }
  }
  return { paths, env, tor: { ready: torState.ready, error: torState.error }, warpTunnel: { ...warpTunnelState } };
}

async function status(overrides) {
  const merged = { ...readIpOptions(), ...(overrides && typeof overrides === 'object' ? overrides : {}) };
  const result = await active(merged).status();
  if (merged.ipMethod === 'tor' && torState.error && !torState.ready && !result.Connected) {
    return { ...result, Reason: 'start-failed', Message: torState.error };
  }
  if (merged.ipMethod === 'warp' && warpTunnelState.error && !warpTunnelState.ready && !result.Connected) {
    return { ...result, Reason: 'start-failed', Message: warpTunnelState.error };
  }
  return result;
}

function rotate(overrides) {
  return active({ ...readIpOptions(), ...(overrides || {}) }).rotate();
}

function useSystem(overrides) {
  return active(overrides).useSystem();
}

module.exports = {
  prepare,
  removeLegacyProxy,
  configure,
  readIpOptions,
  setProxyEnv,
  parseWarpProxyPort,
  ensureWarpTunnelMode,
  tor,
  startTor,
  status,
  rotate,
  useSystem
};
