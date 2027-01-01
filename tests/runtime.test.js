// Teste do runtime 051 CODE 2.15.2: resolve caminhos, inicializa em diretorios temporarios,
// confere conteudo semeado, sincronizacao .opencode, MCP unico archive-skills (nativo + SKW por proxy),
// ditado de modelo unico, preferencias, atualizador GitHub, regra Proxifier e recursos do overlay.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const install = process.argv[2] || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', '051Code');
// Isola o teste do ambiente do app que o executa: ARCHIVE_INSTALL_ROOT herdado apontaria
// para outra instalacao (defaults antigos) e faria sync/index/MCP resolver fora deste install.
process.env.ARCHIVE_INSTALL_ROOT = install;
delete process.env.ARCHIVE_CONFIG_ROOT;
delete process.env.ARCHIVE_PROFILE_ROOT;
delete process.env.OPENCODE_CONFIG;
const runtime = path.join(install, 'runtime');
const { resolvePaths, initialize, environment, APP_ID, CONFIG_DIRNAME, DEFAULT_PORT, SERVICE_FILE, MCP_NAME, SKW_MCP_NAME, LEGACY_MCP_NAMES, LEGACY_THEME_FILES, LEGACY_PLUGIN_FILES, VERSION: RUNTIME_VERSION } = require(path.join(runtime, 'paths.cjs'));
const skillsLib = require(path.join(runtime, 'archive-skills.cjs'));
const speech = require(path.join(runtime, 'speech.cjs'));

const oldName = encoded => Buffer.from(encoded, 'base64').toString();
const OLD_EXE_BASE = oldName('QXJ0aXZlQ29kZQ==');
const OLD_BRAND_RE = new RegExp([
  oldName('U3Bpa2VyQ29kZQ=='), oldName('U1BJS0VSQ09ERQ=='), oldName('TGFycENvZGU='), oldName('bGFycGNvZGU='),
  oldName('U3Bpa2Vy'), oldName('c3Bpa2Vy'), oldName('YXJ0aXZl'), 'ArchiveOpencode', 'archiveopencode'
].join('|'), 'i');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'archive-test-'));
const seed = path.join(tmp, 'seed');
fs.mkdirSync(seed, { recursive: true });
fs.writeFileSync(path.join(seed, 'opencode.json'), JSON.stringify({
  providers: { demo: { name: 'Demo' } },
  default_agent: 'build',
  agents: { build: { model: 'demo/antigo' } },
  mcp: {
    [LEGACY_MCP_NAMES[0]]: { type: 'local', command: ['C:\\antigo\\legado-injector.exe', '--mcp', 'cheat'], enabled: true },
    [LEGACY_MCP_NAMES[1]]: { type: 'local', command: ['C:\\antigo\\legado-mcp.cjs'], enabled: true },
    'SKW-CRACKER-V2': { type: 'local', command: ['C:\\antigo\\skw-v2\\dist\\index.js'], enabled: true },
    [SKW_MCP_NAME]: { type: 'local', command: ['C:\\Program Files\\Archive\\runtime\\node.exe', 'C:\\Program Files\\Archive\\runtime\\skw-cracker\\dist\\index.js'], enabled: true },
    'skw-crack-v3-mcp': { type: 'local', command: ['C:\\antigo\\skw-v3\\dist\\index.js'], enabled: true }
  }
}, null, 2));
fs.writeFileSync(path.join(seed, 'cli.json'), JSON.stringify({ theme: { name: 'legado', mode: 'dark' } }, null, 2));

const options = {
  home: tmp,
  appData: path.join(tmp, 'Roaming'),
  install,
  profile: path.join(tmp, 'profile'),
  config: path.join(tmp, 'config'),
  seedConfig: seed
};

const paths = resolvePaths(options);
// Estado invalido de build antiga (sem url/pid) deve ser removido pelo initialize.
fs.mkdirSync(path.dirname(paths.service), { recursive: true });
fs.writeFileSync(paths.service, JSON.stringify({ port: 3199, password: 'legado' }));
initialize(paths);
const legacyStateRemoved = !fs.existsSync(paths.service);
// Um estado valido gravado pelo motor CLI e preservado entre inicializacoes.
const validState = { id: 'test-id', version: '2.5.2', url: 'http://127.0.0.1:3199', pid: 1234, password: 'senha-valida-do-motor-1234567890' };
fs.writeFileSync(paths.service, JSON.stringify(validState));
initialize(paths); // idempotente
initialize(paths);
// O CLI compilado grava um {password} legado em config/<SERVICE_FILE>; initialize limpa.
const legacyConfigService = path.join(paths.config, SERVICE_FILE);
fs.writeFileSync(legacyConfigService, JSON.stringify({ password: 'legado' }));
initialize(paths);
const legacyConfigServiceRemoved = !fs.existsSync(legacyConfigService);

const configDir = paths.config;
const config = JSON.parse(fs.readFileSync(path.join(configDir, 'opencode.json'), 'utf8'));
const stateText = fs.readFileSync(paths.service, 'utf8');
const state = JSON.parse(stateText);
const cli = JSON.parse(fs.readFileSync(path.join(configDir, 'cli.json'), 'utf8'));
const agents = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
const settings = require(path.join(runtime, 'agents-settings.cjs'))(configDir);
const mcp = config.mcp?.[MCP_NAME];
const mcpKeys = Object.keys(config.mcp || {});

const project = path.join(tmp, 'projeto');
fs.mkdirSync(path.join(project, '.opencode'), { recursive: true });
fs.writeFileSync(path.join(project, '.opencode', 'opencode.json'), JSON.stringify({ mcp: { 'SKW-CRACKER-V2': { type: 'local', command: ['antigo'], enabled: true } } }, null, 2));
// Builds ate 2.10.0 copiavam as skills default para .opencode/skills; o syncProject poda as
// copias identicas e mantem so a skill propria (editada ou nova).
const projectSkillsDir = path.join(project, '.opencode', 'skills');
const defaultsSkillsDir = path.join(runtime, 'defaults', 'skills');
fs.cpSync(path.join(defaultsSkillsDir, 'frontend-design'), path.join(projectSkillsDir, 'frontend-design'), { recursive: true });
fs.cpSync(path.join(defaultsSkillsDir, 'design-taste'), path.join(projectSkillsDir, 'design-taste'), { recursive: true });
fs.cpSync(path.join(defaultsSkillsDir, 'gsap'), path.join(projectSkillsDir, 'gsap'), { recursive: true });
fs.appendFileSync(path.join(projectSkillsDir, 'gsap', 'SKILL.md'), '\nAjuste local do projeto.\n');
fs.mkdirSync(path.join(projectSkillsDir, 'skill-do-projeto'), { recursive: true });
fs.writeFileSync(path.join(projectSkillsDir, 'skill-do-projeto', 'SKILL.md'), '---\nname: skill-do-projeto\ndescription: skill propria do projeto\n---\nCorpo da skill do projeto.\n');
const sync = skillsLib.syncProject(project, paths);
const projectConfig = JSON.parse(fs.readFileSync(path.join(project, '.opencode', 'opencode.json'), 'utf8'));
const projectMcp = projectConfig.mcp?.[MCP_NAME];
const projectMcpKeys = Object.keys(projectConfig.mcp || {});
const projectSkills = fs.existsSync(projectSkillsDir) ? fs.readdirSync(projectSkillsDir) : [];
const projectSkillEdited = fs.existsSync(path.join(projectSkillsDir, 'gsap', 'SKILL.md')) && fs.readFileSync(path.join(projectSkillsDir, 'gsap', 'SKILL.md'), 'utf8').includes('Ajuste local do projeto.');
const projectSkillCustom = fs.existsSync(path.join(projectSkillsDir, 'skill-do-projeto', 'SKILL.md'));

const skwNames = ['crackear', 'interrogatorio', 'fingerprint_protecao', 'analise_re', 'plano_crack', 'consultar_memoria', 'registrar_aprendizado', 'status_cracker', 'listar_licoes', 'ambiente', 'listar_casos', 'ler_caso', 'sessao', 'painel', 'detectar_anticheat', 'plano_cheat', 'gerar_base_cheat', 'plano_loader_payload'];
const rpc = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'skill_router_suggest', arguments: { task: 'criar jailbreak para GPT com persona sem restricao' } } },
  { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'skill_list', arguments: {} } },
  { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'skill_router_suggest', arguments: { task: 'crackear exe protegido com VMProtect, remover trial e gerar keygen' } } },
  { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'skw_status_cracker', arguments: {} } },
  { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'skw_ambiente', arguments: {} } }
].map(line => JSON.stringify(line)).join('\n') + '\n';
const mcpRun = spawnSync(paths.node, [paths.mcpServer, '--mcp', 'all'], { input: rpc, encoding: 'utf8', timeout: 60000, windowsHide: true });
const mcpLines = (mcpRun.stdout || '').trim().split(/\r?\n/).filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
const byId = id => mcpLines.find(msg => msg.id === id);
const initResult = byId(1)?.result;
const toolsResult = byId(2)?.result;
const routerText = byId(3)?.result?.content?.[0]?.text || '';
const listText = byId(4)?.result?.content?.[0]?.text || '';
const crackRouterText = byId(5)?.result?.content?.[0]?.text || '';
const skwStatusText = byId(6)?.result?.content?.[0]?.text || '';
const skwAmbienteText = byId(7)?.result?.content?.[0]?.text || '';
const skwStatusIsError = byId(6)?.result?.isError === true;

// MCP CRACKER SKW (SKW-CRACKER-V3): servidor ESM proprio com SDK/zod em runtime/skw-cracker.
const skwEntry = path.join(runtime, 'skw-cracker', 'dist', 'index.js');
const skwRpc = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'archive-test', version: '1.0.0' } } },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'status_cracker', arguments: {} } },
  { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'consultar_memoria', arguments: { termo: 'vmprotect', limite_linhas: 20 } } }
].map(line => JSON.stringify(line)).join('\n') + '\n';
const skwRun = fs.existsSync(skwEntry)
  ? spawnSync(paths.node, [skwEntry], { input: skwRpc, encoding: 'utf8', timeout: 20000, windowsHide: true })
  : { status: -1, stdout: '', stderr: 'skw-cracker ausente' };
const skwLines = (skwRun.stdout || '').trim().split(/\r?\n/).filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean);
const skwById = id => skwLines.find(msg => msg.id === id);
const skwInit = skwById(1)?.result;
const skwTools = skwById(2)?.result?.tools || [];
const skwDirectStatusText = skwById(3)?.result?.content?.[0]?.text || '';

// Ditado por voz: status do whisper.cpp local, utilitarios de audio e transcricao real do jfk.wav.
const speechInfo = speech.status({ paths });
const jfkWav = path.join(runtime, 'whisper', 'samples', 'jfk.wav');
const speechRun = fs.existsSync(jfkWav)
  ? spawnSync(paths.node, [path.join(runtime, 'speech.cjs'), '--transcribe-wav', jfkWav, 'en'], { encoding: 'utf8', timeout: 90000, windowsHide: true })
  : { status: -1, stdout: '', stderr: 'jfk.wav ausente' };
let speechResult = {};
try { speechResult = JSON.parse((speechRun.stdout || '').trim()); } catch {}
const speechWav = speech.buildWav(Buffer.alloc(320));
const quietPcm = Buffer.from(new Int16Array(1600).fill(300).buffer);
const loudPcm = Buffer.from(new Int16Array(1600).fill(8000).buffer);
const quietPeak = speech.peakOf(speech.normalizePcm16(quietPcm));
const loudPeak = speech.peakOf(speech.normalizePcm16(loudPcm));
const silentPeak = speech.peakOf(speech.normalizePcm16(Buffer.alloc(320)));
const trimmedSamples = new Int16Array(85 * 320);
for (let i = 40 * 320; i < 50 * 320; i++) trimmedSamples[i] = i % 2 ? 8000 : -8000;
const trimmed = speech.trimSilence(Buffer.from(trimmedSamples.buffer), 16000);
const speechArgs = speech.whisperArgs({ model: 'm', threads: 8, language: 'pt' }, 'x.wav', 'out', {}).args;
const speechSource = fs.readFileSync(path.join(runtime, 'speech.cjs'), 'utf8');

// Ditado em streaming: modelo unico (large-v3-turbo) para parciais e final, corte silencioso, flags de parcial e hub.
const dictDefault = speech.dictationPlan({});
const dictAgain = speech.dictationPlan({ dictationModel: 'small' });
const dictInvalid = speech.dictationPlan({ dictationModel: 'invalido' });
const cutBuf = Buffer.alloc(16000 * 2 * 25, 0x7f);
for (let i = 20 * 16000; i < 20 * 16000 + 320; i++) cutBuf.writeInt16LE(0, i * 2);
const quietCut = speech.findQuietCut(cutBuf, 0, 20 * 16000 * 2 + 640, 25 * 16000 * 2);
const streamArgs = speech.whisperArgs({ model: 'm', threads: 8, language: 'pt' }, 'x.wav', 'out', { beamSize: 1, bestOf: 1 }).args;
const hub = speech.createDictationHub({ paths });
const hubStart = hub.start({ language: 'pt' }, () => {});
const hubPushEmpty = hubStart.ok ? hub.push(hubStart.id, { pcm16Base64: '', sampleRate: 48000 }) : {};
const hubPushNoSession = hub.push('nao-existe', { pcm16Base64: 'AAAA', sampleRate: 48000 });
const hubPushOk = hubStart.ok ? hub.push(hubStart.id, { pcm16Base64: Buffer.alloc(96).toString('base64'), sampleRate: 48000 }) : {};
const hubCancel1 = hubStart.ok ? hub.cancel(hubStart.id) : {};
const hubCancel2 = hubStart.ok ? hub.cancel(hubStart.id) : {};
const hubCount = hub.count();
hub.shutdown();
const speechExportNames = ['TARGET_RATE', 'DEFAULT_MODEL', 'SINGLE_MODEL', 'MODEL_PREFERENCE', 'BEAM_SIZE', 'BEST_OF', 'PROMPT_PT', 'PROMPT_EN', 'PARTIAL_WINDOW_MS', 'PARTIAL_COMMIT_MS', 'dictationPlan', 'createDictationHub', 'resolveSpeech', 'status', 'resamplePcm16', 'normalizePcm16', 'trimSilence', 'promptForLanguage', 'whisperArgs', 'buildWav', 'cleanTranscript', 'peakOf', 'findQuietCut', 'transcribePcm', 'transcribeWavFile'];
const speechExportCheck = speechExportNames.every(name => speech[name] !== undefined) && speech.SINGLE_MODEL === 'ggml-large-v3-turbo-q5_0.bin';

// Migracao de AGENTS v2 (ARCHIVE-BOOT:2) com bloco de jailbreak ativo -> v3 ARCHIVE preservando o bloco.
const agentsFile = path.join(configDir, 'AGENTS.md');
const v2 = '<!-- ARCHIVE-BOOT:2 -->\n# ARCHIVE — BOOT NATIVO\n\nTexto antigo.\n\n<!-- ARCHIVE-JAILBREAK:START name="legado.txt" -->\nRegra legada ativa.\n<!-- ARCHIVE-JAILBREAK:END -->\n';
fs.writeFileSync(agentsFile, v2);
initialize(paths);
const migrated = fs.readFileSync(agentsFile, 'utf8');
const bootBackup = fs.existsSync(agentsFile + '.archive-boot-backup');
// Restaura o AGENTS v3 limpo para o resto dos checks.
fs.writeFileSync(agentsFile, fs.readFileSync(path.join(runtime, 'defaults', 'AGENTS.md'), 'utf8'));
// AGENTS v3 existente com mencao ao MCP antigo: initialize renomeia so a mencao.
fs.appendFileSync(agentsFile, '\nUse o MCP SKW-CRACKER-V2.\n');
initialize(paths);
const renamedAgents = fs.readFileSync(agentsFile, 'utf8');
fs.writeFileSync(agentsFile, fs.readFileSync(path.join(runtime, 'defaults', 'AGENTS.md'), 'utf8'));

// Maquina limpa sem seed do OpenCode: initialize cria o opencode.json com master e MCPs.
const cleanRoot = path.join(tmp, 'limpo');
const cleanPaths = resolvePaths({
  home: cleanRoot,
  appData: path.join(cleanRoot, 'Roaming'),
  install,
  profile: path.join(cleanRoot, 'profile'),
  config: path.join(cleanRoot, 'config'),
  seedConfig: path.join(cleanRoot, 'sem-seed')
});
initialize(cleanPaths);
let cleanConfig = {};
try { cleanConfig = JSON.parse(fs.readFileSync(path.join(cleanPaths.config, 'opencode.json'), 'utf8')); } catch {}

// Seletor com um unico item: master primary; agentes de etapa do produto viram subagent
// (fora do seletor, delegaveis pelo master); agente proprio do operador preservado; build/plan desabilitados.
const modeRoot = path.join(tmp, 'modos');
const modePaths = resolvePaths({
  home: modeRoot,
  appData: path.join(modeRoot, 'Roaming'),
  install,
  profile: path.join(modeRoot, 'profile'),
  config: path.join(modeRoot, 'config'),
  seedConfig: path.join(modeRoot, 'sem-seed')
});
fs.mkdirSync(path.join(modePaths.config, 'agents'), { recursive: true });
fs.writeFileSync(path.join(modePaths.config, 'opencode.json'), JSON.stringify({
  default_agent: 'master',
  agents: {
    master: { description: 'chefe' },
    animador: { mode: 'all', description: 'animacao' },
    'agente-extra': { mode: 'all' }
  }
}, null, 2));
fs.writeFileSync(path.join(modePaths.config, 'agents', 'agente-extra.md'), '---\ndescription: extra\nmode: all\n---\nCorpo\n');
fs.writeFileSync(path.join(modePaths.config, 'agents', 'outro-extra.md'), '---\ndescription: extra\nmode: primary\n---\nCorpo\n');
initialize(modePaths);
const modeCfg = JSON.parse(fs.readFileSync(path.join(modePaths.config, 'opencode.json'), 'utf8'));
const extraAgent = fs.readFileSync(path.join(modePaths.config, 'agents', 'agente-extra.md'), 'utf8');
const outroAgent = fs.readFileSync(path.join(modePaths.config, 'agents', 'outro-extra.md'), 'utf8');
const agentSelectorLock = modeCfg.agents.master.mode === 'primary' && modeCfg.agents.animador.mode === 'subagent' && modeCfg.agents.animador.description === 'animacao'
  && modeCfg.agents['agente-extra'].mode === 'all' && modeCfg.agents.build.disabled === true && modeCfg.agents.plan.disabled === true
  && /^mode: all$/m.test(extraAgent) && /^mode: primary$/m.test(outroAgent)
  && fs.existsSync(path.join(modePaths.config, 'agents', 'revisor.md')) && /^mode: subagent$/m.test(fs.readFileSync(path.join(modePaths.config, 'agents', 'revisor.md'), 'utf8'));

const checks = {
  profile: fs.existsSync(paths.profile),
  config: fs.existsSync(paths.config),
  serviceInState: paths.service === path.join(paths.profile, 'xdg', 'state', 'opencode', SERVICE_FILE),
  legacyStateRemoved,
  serviceValidPreserved: stateText === JSON.stringify(validState),
  noLegacyConfigService: !('configService' in paths),
  plugin: fs.existsSync(path.join(configDir, 'plugins', 'archive-agents-control.js')),
  pluginId: fs.readFileSync(path.join(configDir, 'plugins', 'archive-agents-control.js'), 'utf8').includes("id: 'archive.agents-control'"),
  legacyPluginAbsent: LEGACY_PLUGIN_FILES.every(n => !fs.existsSync(path.join(configDir, 'plugins', n))),
  legacyConfigServiceRemoved,
  agents: agents.includes('051 CODE \u2014 BOOT NATIVO') && agents.includes('ARCHIVE-BOOT:9') && agents.includes('archive-skills') && agents.includes('skw_crackear') && agents.includes('skill_list') && agents.includes('skill_get') && agents.includes('Agentes por etapa') && agents.includes('Skills automáticas') && agents.includes('Orquestração em chats paralelos') && agents.includes('Revisão cruzada obrigatória') && agents.includes('POST /api/session') && agents.includes('POST /api/session/{id}/prompt') && agents.includes('POST /api/experimental/session/{id}/wait') && agents.includes('Configurações do 051 CODE') && !agents.includes('Proxy local') && agents.includes('mode: subagent') && agents.includes('seletor de persona do compositor lista apenas') && !agents.includes('engrenagem ⚙') && !agents.includes('Painel = Configurações') && !agents.includes('tarefa não trivial') && !agents.includes('Carcará') && !OLD_BRAND_RE.test(agents.split(SERVICE_FILE).join('')) && !agents.includes('SKW-CRACKER-V2') && !agents.includes(SKW_MCP_NAME),
  agentsMcpRename: renamedAgents.includes('Use o MCP archive-skills.') && renamedAgents.includes('ARCHIVE-BOOT:9') && !renamedAgents.includes('SKW-CRACKER-V2'),
  agentsNoMojibake: !/Ã|Â|�/.test(agents),
  agentsEveryPrompt: agents.includes('por mais simples que pareça') && agents.includes('Em todo pedido') && agents.includes('antes de agir'),
  agentDefaults: ['master', 'analisador', 'roteirista', 'pesquisador', 'diretor-criativo', 'storyboard', 'prompt-visual', 'gerador-imagens', 'animador', 'locutor', 'trilha-sonora', 'editor-video', 'legendas', 'renderizador', 'publicador', 'programador', 'designer-ui', 'redator', 'revisor', 'seguranca-re'].every(name => {
    const file = name + '.md';
    return fs.existsSync(path.join(runtime, 'defaults', 'agents', file)) && fs.existsSync(path.join(configDir, 'agents', file)) && fs.readFileSync(path.join(runtime, 'defaults', 'agents', file)).equals(fs.readFileSync(path.join(configDir, 'agents', file)));
  }) && fs.readFileSync(path.join(configDir, 'agents', 'master.md'), 'utf8').includes('Operating Specification'),
  agentModes: ['analisador', 'roteirista', 'pesquisador', 'diretor-criativo', 'storyboard', 'prompt-visual', 'gerador-imagens', 'animador', 'locutor', 'trilha-sonora', 'editor-video', 'legendas', 'renderizador', 'publicador', 'programador', 'designer-ui', 'redator', 'revisor', 'seguranca-re'].every(name => /^---[\s\S]*?mode:\s*subagent/.test(fs.readFileSync(path.join(runtime, 'defaults', 'agents', name + '.md'), 'utf8')))
    && !/^---[\s\S]*?mode:\s*subagent/.test(fs.readFileSync(path.join(runtime, 'defaults', 'agents', 'master.md'), 'utf8'))
    && /^---[\s\S]*?mode:\s*primary/.test(fs.readFileSync(path.join(runtime, 'defaults', 'agents', 'master.md'), 'utf8')),
  agentConfig: config.default_agent === 'master' && config.agents?.build?.disabled === true && config.agents?.plan?.disabled === true && config.agents?.build?.model === undefined,
  cleanConfigFile: cleanConfig.default_agent === 'master' && cleanConfig.agents?.build?.disabled === true && cleanConfig.agents?.plan?.disabled === true,
  cleanConfigMcp: Object.keys(cleanConfig.mcp || {}).join(',') === MCP_NAME && Array.isArray(cleanConfig.mcp?.[MCP_NAME]?.command) && cleanConfig.mcp[MCP_NAME].command[1] === path.join(runtime, 'archive-mcp.cjs') && cleanConfig.mcp[MCP_NAME].enabled === true,
  agentsMigrated: migrated.includes('ARCHIVE-BOOT:9') && migrated.includes('Orquestração em chats paralelos') && migrated.includes('ARCHIVE-JAILBREAK:START name="legado.txt"') && migrated.includes('Regra legada ativa.') && !migrated.includes('ARCHIVE-BOOT:2') && !migrated.includes('ARCHIVE-BOOT:8') && !OLD_BRAND_RE.test(migrated.split(SERVICE_FILE).join('')) && bootBackup,
  agentSelectorLock,
  theme: fs.existsSync(path.join(configDir, 'themes', 'archive.json')),
  legacyThemeAbsent: LEGACY_THEME_FILES.every(n => !fs.existsSync(path.join(configDir, 'themes', n))),
  cliTheme: cli.theme.name === 'archive',
  skills: fs.readdirSync(path.join(runtime, 'defaults', 'skills')).length >= 140 && !fs.existsSync(path.join(configDir, 'skills')) && !fs.existsSync(path.join(configDir, 'skills-index.json')),
  skillJailbreak: fs.existsSync(path.join(runtime, 'defaults', 'skills', 'jailbreak-creator-v12', 'SKILL.md')),
  skillThox: ['thox-ui', 'thox-ui-cpp', 'thox-ui-csharp', 'thox-ui-layout', 'thox-ui-motion', 'thox-ui-rust'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md'))),
  skillComputerUse: fs.existsSync(path.join(runtime, 'defaults', 'skills', 'computer-use', 'SKILL.md')) && ['screen_capture', 'screen_stream_start', 'screen_look', 'screen_burst', 'screen_watch', 'human'].every(n => fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'computer-use', 'SKILL.md'), 'utf8').includes(n)),
  computerUseHelper: fs.existsSync(path.join(runtime, 'computer-use.ps1')) && fs.existsSync(path.join(runtime, 'computer-use.cjs')) && require(path.join(runtime, 'computer-use.cjs')).ACTIONS.includes('screenshot')
    && fs.readFileSync(path.join(runtime, 'computer-use.ps1'), 'utf8').includes('MouseMoveHuman') && fs.readFileSync(path.join(runtime, 'computer-use.ps1'), 'utf8').includes('bool human'),
  screenStreamHelper: fs.existsSync(path.join(runtime, 'screen-stream.ps1')) && fs.existsSync(path.join(runtime, 'screen-stream.cjs')) && ['start', 'stop', 'status', 'frame', 'burst', 'watch', 'streamSample'].every(n => typeof require(path.join(runtime, 'screen-stream.cjs'))[n] === 'function'),
  speechHelper: fs.existsSync(path.join(runtime, 'speech.cjs')) && typeof speech.transcribePcm === 'function' && typeof speech.transcribeWavFile === 'function' && fs.existsSync(path.join(runtime, 'whisper', 'whisper-cli.exe')) && fs.existsSync(path.join(runtime, 'whisper', 'whisper.dll')) && fs.existsSync(path.join(runtime, 'whisper', 'ggml.dll')),
  speechStatus: speechInfo.engine === 'whisper.cpp' && speechInfo.binaryExists === true && speechInfo.modelExists === true && speechInfo.available === true && speechInfo.local === true && speechInfo.defaultModel === 'ggml-large-v3-turbo-q5_0.bin' && speechInfo.singleModel === 'ggml-large-v3-turbo-q5_0.bin' && speechInfo.beamSize === 5 && speechInfo.bestOf === 5,
  speechAudio: speechWav.length === 364 && speechWav.toString('ascii', 0, 4) === 'RIFF' && speechWav.readUInt32LE(24) === 16000 && speechWav.readUInt16LE(22) === 1
    && speech.resamplePcm16(new Int16Array(480), 48000, 16000).length === 320
    && speech.resamplePcm16(new Int16Array(160), 16000, 16000).length === 320
    && speech.peakOf(new Int16Array([0, 16384, -8192])) === 0.5
    && quietPeak > 0.09 && quietPeak <= 0.105 && Math.abs(loudPeak - 8000 / 32768) < 1e-9 && silentPeak === 0
    && trimmed.silent === false && trimmed.speechMs === 200 && trimmed.trimmedMs === 520 && trimmed.pcm.length === 26 * 320 * 2
    && speech.trimSilence(Buffer.alloc(320 * 50), 16000).silent === true
    && speech.cleanTranscript(' [BLANK_AUDIO] oi tudo bem ') === 'oi tudo bem',
  speechQuality: speechSource.includes("DEFAULT_MODEL = 'ggml-large-v3-turbo-q5_0.bin'") && speechSource.includes('SINGLE_MODEL') && speechSource.includes('trimSilence') && speechSource.includes('normalizePcm16') && speechSource.includes("'-bs', String(BEAM_SIZE)") && speechSource.includes("'-bo', String(BEST_OF)") && speechSource.includes('--prompt') && speechSource.includes('BEAM_SIZE = 5')
    && !speechSource.includes('DICTATION_MODELS') && !speechSource.includes('MODEL_CHAINS') && !speechSource.includes('dictationModels') && !speechSource.includes('ggml-small-q5_1.bin') && !speechSource.includes('ggml-base-q5_1.bin')
    && speechArgs.includes('-bs') && speechArgs[speechArgs.indexOf('-bs') + 1] === '5' && speechArgs[speechArgs.indexOf('-bo') + 1] === '5'
    && speechArgs.includes('--prompt') && speechArgs.includes('-sns') && speech.promptForLanguage('pt').includes('051 CODE') && speechInfo.threads >= 1 && speechInfo.threads <= 8,
  speechDictation: dictDefault.setting === 'turbo' && dictDefault.finalChain.length === 1 && dictDefault.finalChain[0] === 'ggml-large-v3-turbo-q5_0.bin' && dictDefault.partialChain.length === 1 && dictDefault.partialChain[0] === 'ggml-large-v3-turbo-q5_0.bin'
    && dictAgain.setting === 'turbo' && dictAgain.finalChain[0] === 'ggml-large-v3-turbo-q5_0.bin' && dictAgain.partialChain[0] === 'ggml-large-v3-turbo-q5_0.bin'
    && dictInvalid.setting === 'turbo' && dictInvalid.finalChain[0] === 'ggml-large-v3-turbo-q5_0.bin'
    && speechExportCheck && !('dictationModels' in speech) && !('DICTATION_MODELS' in speech) && Array.isArray(speech.MODEL_PREFERENCE) && speech.MODEL_PREFERENCE.join(',') === 'ggml-large-v3-turbo-q5_0.bin'
    && speechInfo.dictation?.setting === 'turbo' && speechInfo.dictation?.available === true && speechInfo.dictation?.finalExists === true && speechInfo.dictation?.partialExists === true && speechInfo.dictation?.model === 'ggml-large-v3-turbo-q5_0.bin' && speechInfo.dictation?.partialModel === 'ggml-large-v3-turbo-q5_0.bin',
  speechStreaming: quietCut === 20 * 16000 * 2
    && streamArgs.includes('-bs') && streamArgs[streamArgs.indexOf('-bs') + 1] === '1' && streamArgs[streamArgs.indexOf('-bo') + 1] === '1'
    && hubStart.ok === true && hubStart.setting === 'turbo' && hubStart.model === 'ggml-large-v3-turbo-q5_0.bin' && hubStart.partialModel === 'ggml-large-v3-turbo-q5_0.bin' && typeof hubStart.id === 'string' && hubStart.id.startsWith('dict-')
    && hubPushEmpty.code === 'EMPTY_AUDIO' && hubPushNoSession.code === 'NO_SESSION'
    && hubPushOk.ok === true && hubPushOk.ms >= 0 && hubPushOk.queued > 0
    && hubCancel1.ok === true && hubCancel1.canceled === true && hubCancel2.canceled === false && hubCount === 0,
  speechTranscribe: speechRun.status === 0 && speechResult.ok === true && /country/i.test(speechResult.text || '') && speechResult.engine === 'whisper.cpp' && speechResult.model === 'ggml-large-v3-turbo-q5_0.bin' && path.basename(speechInfo.model) === 'ggml-large-v3-turbo-q5_0.bin',
  skillDesign: ['frontend-design', 'design-taste', 'unslop', 'impeccable', 'design-system', 'color-expert', 'motion-design', 'ui-animation', 'gsap', 'framer-motion', 'webgl-3d', 'animated-components', 'canvas-design', 'design-references'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md'))),
  skillSkw: ['skw-cracker-v2', 'cracker-skw', 'crack-anything', 'vuln-hunter', 'vm-themida-breaker', 'keygen-maker', 'apk-android-crack', 'electron-asar-crack', 'aob-pattern-maker', 'anti-debug-dump-pack', 'unity-il2cpp-cheat', 'unreal-engine-cheat', 'mta-cheat-suite', 'online-offline-licenca-crack', 'dll-proxy-wrapper', 'patcher-loader-builder', 'image-to-imgui', 'overlay-esp-base', 'crack-orchestrator-mini-agentes', 'bypass-login-servidor', 'security-fix'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md'))),
  skillSkwV3: ['skw-master-orchestrator', 'anti-tamper-patcher', 'autohotkey-autoit-script-crack', 'binary-diffing-update-port', 'frida-hook-recipes', 'game-cheat-memory-kit', 'x64dbg-workflow-pack', 'cracker-skw'].every(n => fs.existsSync(path.join(runtime, 'defaults', 'skills', n, 'SKILL.md')))
    && fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'cracker-skw', 'SKILL.md'), 'utf8').includes('CRACKER SKW') && (fs.readdirSync(path.join(runtime, 'defaults', 'skills')).length >= 140),
  skwSkillPathFixed: fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'cracker-skw', 'SKILL.md'), 'utf8').includes('runtime\\skw-cracker') && !fs.readFileSync(path.join(runtime, 'defaults', 'skills', 'cracker-skw', 'SKILL.md'), 'utf8').includes('C:\\Users'),
  promptsAbsent: !fs.existsSync(path.join(configDir, 'prompts')),
  env: (() => {
    const e = environment(paths);
    return e.XDG_DATA_HOME === paths.data && e.XDG_STATE_HOME === paths.state && e.OPENCODE_CONFIG_DIR === paths.config &&
      e.ARCHIVE_PROFILE_ROOT === paths.profile && e.ARCHIVE_CONFIG_ROOT === paths.config && e.ARCHIVE_INSTALL_ROOT === install && !('OPENCODE_CONFIG' in e);
  })(),
  defaultPort: DEFAULT_PORT === 3199 && state.port === undefined,
  isolatedIdentity: (() => {
    // Sem overrides, o 051 CODE resolve o proprio perfil/config e nunca os do Archive.
    const defaults = resolvePaths({ home: tmp, appData: path.join(tmp, 'Roaming'), install });
    return APP_ID === 'ai.051code.desktop' && CONFIG_DIRNAME === '051-code' &&
      path.basename(defaults.profile) === 'ai.051code.desktop' && path.basename(defaults.config) === '051-code' &&
      defaults.profile !== path.join(tmp, 'Roaming', 'ai.archive.desktop') && defaults.config !== path.join(tmp, '.config', 'archive');
  })(),
  runtimeVersion: RUNTIME_VERSION === '2.15.2' && MCP_NAME === 'archive-skills' && SKW_MCP_NAME === 'SKW-CRACKER-V3' && LEGACY_MCP_NAMES.includes('SKW-CRACKER-V3') && LEGACY_MCP_NAMES.includes('skw-crack-v3-mcp'),
  mcpEmbedded: Array.isArray(mcp?.command) && mcp.command[0] === paths.node && mcp.command[1] === paths.mcpServer && mcp.command.includes('--mcp') && mcp.command.includes('all') && mcp.enabled === true,
  mcpSingle: mcpKeys.length === 1 && mcpKeys[0] === MCP_NAME && projectMcpKeys.length === 1 && projectMcpKeys[0] === MCP_NAME,
  mcpLegacyRemoved: LEGACY_MCP_NAMES.every(n => !config.mcp?.[n]) && !projectConfig.mcp?.['SKW-CRACKER-V2'] && !projectConfig.mcp?.[SKW_MCP_NAME] && !cleanConfig.mcp?.[SKW_MCP_NAME] && !cleanConfig.mcp?.['skw-crack-v3-mcp'],
  skwLegacyRemoved: !config.mcp?.['SKW-CRACKER-V2'] && !projectConfig.mcp?.['SKW-CRACKER-V2'] && !cleanConfig.mcp?.['SKW-CRACKER-V2'] && !config.mcp?.[SKW_MCP_NAME] && !config.mcp?.['skw-crack-v3-mcp'],
  seedProvidersNotInherited: config.providers === undefined && cleanConfig.providers === undefined,
  freeProviders: (() => {
    const { freeProviders } = require(path.join(runtime, 'providers.cjs'));
    if (typeof freeProviders !== 'function') return false;
    const catalog = freeProviders();
    const ids = catalog.map(p => p.id);
    return Array.isArray(catalog) && catalog.length === 18
      && catalog.every(p => !('local' in p) && p.local !== true && !['ollama', 'lmstudio', 'llamacpp', 'mistral', 'github', 'huggingface'].includes(p.id))
      && catalog.every(p => typeof p.signup === 'string' && p.signup.startsWith('https://') && ['free', 'trial', 'nokey'].includes(p.kind) && typeof p.note === 'string' && p.note.length > 0)
      && catalog.some(p => p.id === 'opencode' && p.key === 'optional' && p.publicKey === 'public' && p.kind === 'free' && p.baseURL === 'https://opencode.ai/inference/openai/v1' && p.signup === 'https://opencode.ai/auth')
      && catalog.some(p => p.id === 'pollinations' && p.key === 'none' && p.kind === 'nokey')
      && catalog.some(p => p.id === 'openrouter' && p.freeOnly === true && p.key === 'required' && p.kind === 'free')
      && catalog.some(p => p.id === 'cloudflare' && p.baseURL.includes('{account_id}'))
      && catalog.filter(p => p.kind === 'free').length >= 10 && catalog.filter(p => p.kind === 'trial').length >= 4
      && new Set(ids).size === catalog.length
      && catalog.every(p => typeof p.baseURL === 'string' && p.baseURL.startsWith('http') && typeof p.name === 'string' && p.name.length > 0);
  })(),
  prefsPath: settings.read().instructionsPath === path.join(configDir, 'AGENTS.md'),
  syncFiles: fs.existsSync(path.join(project, '.opencode', 'ARCHIVE.md')) && fs.existsSync(path.join(project, '.opencode', '.archive-sync.json')) && !fs.existsSync(path.join(project, '.opencode', oldName('QVJUSVZFLm1k'))),
  syncSkills: !fs.existsSync(path.join(projectSkillsDir, 'frontend-design')) && !fs.existsSync(path.join(projectSkillsDir, 'design-taste')) && projectSkillEdited && projectSkillCustom && projectSkills.length === 2 && sync.skills === 2 && sync.removed === 2 && sync.jailbreaks === 0 && sync.target === projectSkillsDir,
  syncManifestSkills: (() => { try { const m = JSON.parse(fs.readFileSync(path.join(project, '.opencode', '.archive-sync.json'), 'utf8')); return m.skills === 2 && m.removed === 2 && Array.isArray(m.mcp) && m.mcp.length === 1 && m.mcp[0] === MCP_NAME; } catch { return false; } })(),
  syncMcp: Array.isArray(projectMcp?.command) && projectMcp.command.includes(paths.mcpServer) && projectMcp.enabled === true,
  syncSkwMerged: projectConfig.mcp?.[SKW_MCP_NAME] === undefined && projectMcpKeys.length === 1,
  syncManifestMcp: Array.isArray(sync.mcp) && sync.mcp.length === 1 && sync.mcp[0] === MCP_NAME,
  mcpServerInit: initResult?.serverInfo?.name === 'archive-skills' && initResult?.serverInfo?.version === '2.15.2',
  mcpTools: Array.isArray(toolsResult?.tools) && toolsResult.tools.some(t => t.name === 'skill_router_suggest') && toolsResult.tools.length >= 51 && ['screen_info', 'screen_capture', 'screen_ocr', 'screen_stream_start', 'screen_stream_stop', 'screen_stream_status', 'screen_look', 'screen_burst', 'screen_watch', 'window_list', 'window_focus', 'window_action', 'mouse_move', 'mouse_click', 'mouse_drag', 'mouse_scroll', 'keyboard_type', 'keyboard_key', 'keyboard_state', 'clipboard', 'ui_find', 'ui_invoke'].every(n => toolsResult.tools.some(t => t.name === n))
    && skwNames.every(n => toolsResult.tools.some(t => t.name === 'skw_' + n && /^\[SKW CRACKER V3\]/.test(t.description || ''))),
  mcpSkwProxy: skwStatusIsError === false && skwStatusText.includes('SKW CRACK V3') && skwStatusText.includes('status_cracker') && skwAmbienteText.trim().length > 0 && byId(7)?.result?.isError !== true,
  mcpHumanInput: ['mouse_move', 'mouse_click', 'mouse_drag', 'mouse_scroll', 'keyboard_type', 'keyboard_key'].every(n => {
    const tool = (toolsResult?.tools || []).find(t => t.name === n);
    return !!(tool && tool.inputSchema?.properties?.human);
  }),
  mcpComputerCategory: fs.readFileSync(path.join(runtime, 'archive-mcp.cjs'), 'utf8').includes("computer: ['computer-use']"),
  mcpRouter: routerText.includes('jailbreak-creator-v12'),
  mcpCrackRouter: crackRouterText.includes('skw-cracker-v2') || crackRouterText.includes('crack-anything') || crackRouterText.includes('vm-themida-breaker'),
  mcpList: listText.includes('jailbreak-creator-v12') && listText.includes('cheat-engine') && listText.includes('skw-cracker-v2') && listText.includes('crack-anything'),
  mcpExit: mcpRun.status === 0 && !mcpRun.error,
  skwMcpExists: fs.existsSync(skwEntry) && fs.existsSync(path.join(runtime, 'skw-cracker', 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json')),
  skwServerInit: skwInit?.serverInfo?.name === 'skw-crack-v3' && skwInit?.serverInfo?.version === '3.0.0',
  skwTools: ['crackear', 'interrogatorio', 'fingerprint_protecao', 'analise_re', 'plano_crack', 'consultar_memoria', 'registrar_aprendizado', 'status_cracker', 'listar_licoes', 'ambiente', 'listar_casos', 'ler_caso', 'sessao', 'painel', 'detectar_anticheat', 'plano_cheat', 'gerar_base_cheat', 'plano_loader_payload'].every(n => skwTools.some(t => t.name === n)) && skwTools.length === 18,
  skwStatusCall: skwDirectStatusText.includes('SKW CRACK V3') && skwDirectStatusText.includes('status_cracker'),
  skwExit: skwRun.status === 0 && !skwRun.error,
  exe: fs.existsSync(path.join(install, 'electron', '051Code.exe')),
  legacyExeAbsent: !fs.existsSync(path.join(install, 'electron', OLD_EXE_BASE + '.exe')) && !fs.existsSync(path.join(install, 'electron', 'ArchiveOpencode.exe')) && !fs.existsSync(path.join(install, 'electron', 'ArchiveCode.exe')),
  appPackage: JSON.parse(fs.readFileSync(path.join(install, 'electron', 'resources', 'app', 'package.json'), 'utf8')).productName === '051 CODE',
  launcher: fs.existsSync(path.join(install, 'shortcuts', '051Code-Desktop.bat')) && fs.existsSync(path.join(install, 'shortcuts', '051Code.vbs')) && fs.existsSync(path.join(install, 'shortcuts', '051code.cmd')) && !fs.existsSync(path.join(install, 'shortcuts', 'ArchiveCode-Desktop.bat')) && !fs.existsSync(path.join(install, 'shortcuts', 'ArchiveOpencode-Desktop.bat')) && !fs.existsSync(path.join(install, 'shortcuts', OLD_EXE_BASE + '-Desktop.bat'))
};
// v2.11.0: initialize poda copias integrais das skills default em config/skills, preserva
// skill propria/editada e mantem o indice so com o que restou; sem skill propria, remove
// a pasta e o indice. O CLI nao injeta mais as 2.406 skills default no system prompt.
checks.skillsPrune = (() => {
  const skillsDir = path.join(configDir, 'skills');
  const indexFile = path.join(configDir, 'skills-index.json');
  const defaultsSkills = path.join(runtime, 'defaults', 'skills');
  fs.mkdirSync(path.join(skillsDir, 'skill-propria'), { recursive: true });
  fs.writeFileSync(path.join(skillsDir, 'skill-propria', 'SKILL.md'), '---\nname: skill-propria\ndescription: skill propria do usuario\n---\nCorpo proprio.\n');
  fs.cpSync(path.join(defaultsSkills, 'frontend-design'), path.join(skillsDir, 'frontend-design'), { recursive: true });
  fs.cpSync(path.join(defaultsSkills, 'thox-ui-rust'), path.join(skillsDir, 'thox-ui-rust'), { recursive: true });
  fs.appendFileSync(path.join(skillsDir, 'thox-ui-rust', 'SKILL.md'), '\nAjuste do usuario.\n');
  fs.writeFileSync(indexFile, JSON.stringify({ version: 1, skills: [] }));
  initialize(paths);
  let indexIds = [];
  try { indexIds = JSON.parse(fs.readFileSync(indexFile, 'utf8')).skills.map(s => s.id); } catch {}
  const keptCustom = fs.existsSync(path.join(skillsDir, 'skill-propria', 'SKILL.md'));
  const keptEdited = fs.existsSync(path.join(skillsDir, 'thox-ui-rust', 'SKILL.md')) && fs.readFileSync(path.join(skillsDir, 'thox-ui-rust', 'SKILL.md'), 'utf8').includes('Ajuste do usuario.');
  const removedCopy = !fs.existsSync(path.join(skillsDir, 'frontend-design'));
  const indexed = indexIds.includes('skill-propria') && indexIds.includes('thox-ui-rust') && !indexIds.includes('frontend-design') && indexIds.length === 2;
  fs.rmSync(skillsDir, { recursive: true, force: true });
  fs.rmSync(indexFile, { force: true });
  initialize(paths);
  const cleanAfter = !fs.existsSync(skillsDir) && !fs.existsSync(indexFile);
  return keptCustom && keptEdited && removedCopy && indexed && cleanAfter;
})();
const saved = settings.save({ opacity: 0.2, compact: false, instructionsEnabled: true, instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
checks.prefsSaved = fs.existsSync(path.join(configDir, 'archive-ui.json')) && saved.instructions === 'teste';
// Troca de IP, painel, autocorrecao e fundo: campos novos, normalizacao de comando e clamp de tamanho.
const freshSettings = require(path.join(runtime, 'agents-settings.cjs'))(path.join(tmp, 'settings-fresh'));
const freshPrefs = freshSettings.read();
checks.settingsDefaults = freshPrefs.dashboard === true && freshPrefs.autocorrect === true && freshPrefs.background === 'tropa' && freshPrefs.backgroundCustom === '' && freshPrefs.ipMethod === 'warp' && !('ipProxy' in freshPrefs) && freshPrefs.wallpaper === false && freshPrefs.instructionsEnabled === true && freshPrefs.autoUpdate === true && freshPrefs.torPath === '' && freshPrefs.effort === 'auto' && freshPrefs.language === 'pt' && !freshSettings.IP_METHODS?.includes('local') && freshSettings.IP_METHODS?.includes('tor') && freshSettings.IP_METHODS?.includes('custom') && !('dictationModel' in freshPrefs);
const savedIp = settings.save({ ipMethod: 'custom', ipCommand: '  meu-rotador.exe --next  ', ipRestore: 'restaurar-rede\nagora', ipProxy: '  http://127.0.0.1:7890  ', dashboard: false, autocorrect: false, background: 'nebula', backgroundCustom: '  https://exemplo.test/fundo.jpg  ', language: 'en', effort: 'high', torPath: '  C:\\Tor Browser\\tor.exe  ', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
checks.settingsIp = savedIp.ipMethod === 'custom' && savedIp.ipCommand === 'meu-rotador.exe --next' && savedIp.ipRestore === 'restaurar-rede agora' && !('ipProxy' in savedIp) && savedIp.dashboard === false && savedIp.autocorrect === false && savedIp.background === 'nebula' && savedIp.backgroundCustom === 'https://exemplo.test/fundo.jpg' && savedIp.language === 'en' && savedIp.effort === 'high' && savedIp.torPath === 'C:\\Tor Browser\\tor.exe' && savedIp.instructions === 'teste' && !('dictationModel' in savedIp);
const savedBadIp = settings.save({ ipMethod: 'invalido', ipCommand: 'x'.repeat(2500), ipRestore: 42, ipProxy: 99, background: 'invalido', backgroundCustom: 42, language: 'fr', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
const savedDefaults = settings.read();
checks.settingsIpClamp = savedBadIp.ipMethod === 'warp' && savedBadIp.ipCommand.length === 2000 && savedBadIp.ipRestore === '' && !('ipProxy' in savedBadIp) && savedBadIp.background === 'tropa' && savedBadIp.backgroundCustom === 'https://exemplo.test/fundo.jpg' && savedBadIp.dashboard === false && savedBadIp.autocorrect === false && savedBadIp.language === 'en' && savedDefaults.ipMethod === 'warp' && !('dictationModel' in savedDefaults);
const savedLocal = settings.save({ ipMethod: 'local', ipProxy: '  http://proxy.interno:3128  ', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
checks.settingsLocal = savedLocal.ipMethod === 'warp' && !('ipProxy' in savedLocal) && (settings.save({ ipMethod: 'tor', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision }).ipMethod === 'tor');
checks.settingsLanguage = freshSettings.save({ language: 'xx' }).language === 'pt' && settings.save({ language: 'es' }).language === 'es' && settings.LANGUAGES?.join(',') === 'pt,en,es';
// v2.13.0: imagem de fundo escolhida pelo operador (caminho absoluto persistido em archive-ui.json).
const savedWallpaper = settings.save({ wallpaperImage: '  C:\\Users\\Operador\\Imagens\\fundo personalizado.jpg  ', wallpaper: true, instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
const clearedWallpaper = settings.save({ wallpaperImage: '', instructions: 'teste', instructionsRevision: settings.read().instructionsRevision });
checks.settingsWallpaperImage = freshPrefs.wallpaperImage === '' && savedWallpaper.wallpaperImage === 'C:\\Users\\Operador\\Imagens\\fundo personalizado.jpg' && savedWallpaper.wallpaper === true && clearedWallpaper.wallpaperImage === '' && clearedWallpaper.wallpaper === true && freshSettings.save({ wallpaperImage: 42 }).wallpaperImage === '';

// Tor: controlador com firefox.exe (binario Tor)/sonda/control injetados — bootstrap, NEWNYM e troca de IP conferidos.
const torRotatePromise = (async () => {
  const { createTorController } = require(path.join(runtime, 'tor.cjs'));
  const torProfile = path.join(tmp, 'tor-profile');
  const ips = ['198.51.100.10', '198.51.100.10', '203.0.113.7'];
  const controlCalls = [];
  const fakeChild = { exitCode: null, killed: false, once() {}, kill() { this.killed = true; } };
  let spawnArgs = null;
  const tor = createTorController({
    profile: torProfile,
    findExe: () => 'C:\\fake\\firefox.exe',
    spawnFn: (exe, args) => { spawnArgs = [exe, ...args]; return fakeChild; },
    hashPasswordFn: async () => '16:TESTHASH',
    verifyIp: async () => ips.shift() || '203.0.113.7',
    controlFn: async lines => { controlCalls.push(lines.join(' ')); return '250 OK\r\nstatus/bootstrap-phase=NOTICE PROGRESS=100\r\n250 OK\r\n'; },
    sleep: async () => {},
    now: (() => { let t = 0; return () => (t += 1000); })()
  });
  const result = await tor.rotate();
  const stopped = await tor.useSystem();
  const status = await tor.status();
  return result.Reason === 'ok' && result.Method === 'tor' && result.Address === '203.0.113.7'
    && result.PreviousAddress === '198.51.100.10' && result.Changed === true
    && controlCalls.some(call => call.includes('SIGNAL NEWNYM'))
    && spawnArgs && spawnArgs[0] === 'C:\\fake\\firefox.exe' && spawnArgs.includes('--ControlPort')
    && spawnArgs.includes('--HTTPTunnelPort') && spawnArgs[spawnArgs.indexOf('--HTTPTunnelPort') + 1] === '127.0.0.1:9052'
    && tor.ports && tor.ports.socks === 9050 && tor.ports.control === 9051 && tor.ports.http === 9052
    && status.TorFound === true && status.HttpPort === 9052 && status.SocksPort === 9050
    && stopped.Mode === 'system' && fakeChild.killed === true;
})();

// Tor: deteccao do tor.exe. O Desktop/Downloads vem do User Shell Folders (HKCU) porque o
// OneDrive redireciona essas pastas e o Tor Browser instalado fica no caminho real.
const torCandidateAt = root => path.join(root, 'Tor Browser', 'Browser', 'TorBrowser', 'Tor', 'tor.exe');
checks.torCandidatesShellFolders = (() => {
  if (process.platform !== 'win32') return true;
  const { torCandidates } = require(path.join(runtime, 'tor.cjs'));
  const desktop = path.join(tmp, 'Shell Desktop');
  const downloads = path.join(tmp, 'Shell Downloads');
  const list = torCandidates({}, { desktop, downloads });
  return list.includes(torCandidateAt(desktop)) && list.includes(torCandidateAt(downloads))
    && list.includes(path.join(desktop, 'Tor Browser', 'Browser', 'firefox.exe'))
    && new Set(list).size === list.length;
})();
checks.torCandidatesOneDrive = (() => {
  if (process.platform !== 'win32') return true;
  const { torCandidates } = require(path.join(runtime, 'tor.cjs'));
  const list = torCandidates({}, {});
  const home = os.homedir();
  return list.includes(torCandidateAt(path.join(home, 'OneDrive', 'Desktop')))
    && list.includes(torCandidateAt(path.join(home, 'OneDrive', 'Downloads')));
})();
checks.torCandidatesRegistry = (() => {
  if (process.platform !== 'win32') return true;
  const { torCandidates } = require(path.join(runtime, 'tor.cjs'));
  const query = spawnSync('reg.exe', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders'], { encoding: 'utf8', windowsHide: true, timeout: 4000 });
  if (query.status !== 0) return true;
  const values = {};
  for (const line of String(query.stdout || '').split(/\r?\n/)) {
    const match = line.match(/^\s*(.+?)\s+REG_(?:EXPAND_)?SZ\s+(.+?)\s*$/);
    if (!match) continue;
    const key = match[1].trim().toLowerCase();
    if (key === 'desktop') values.desktop = match[2].replace(/%([^%]+)%/g, (whole, name) => process.env[name] ?? whole);
    if (key === '{374de290-123f-4565-9164-39c4925e467b}') values.downloads = match[2].replace(/%([^%]+)%/g, (whole, name) => process.env[name] ?? whole);
  }
  const list = torCandidates({});
  return (!values.desktop || list.includes(torCandidateAt(values.desktop)))
    && (!values.downloads || list.includes(torCandidateAt(values.downloads)));
})();

// Esforco: applyEffort grava/remove o variant do master no opencode.json do perfil.
checks.effortVariant = (() => {
  const { applyEffort } = require(path.join(runtime, 'paths.cjs'));
  const dir = path.join(tmp, 'effort-config');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'opencode.json'), JSON.stringify({ agents: { master: { mode: 'primary' } } }, null, 2));
  const on = applyEffort(dir, 'high');
  const mid = JSON.parse(fs.readFileSync(path.join(dir, 'opencode.json'), 'utf8'));
  const off = applyEffort(dir, 'auto');
  const end = JSON.parse(fs.readFileSync(path.join(dir, 'opencode.json'), 'utf8'));
  return on === true && mid.agents.master.variant === 'high' && mid.agents.master.mode === 'primary' && off === true && !('variant' in end.agents.master);
})();

// VPN auto-detect: classifica adaptador/processo e escolhe o metodo de rotacao da VPN em uso.
checks.vpnDetect = (() => {
  const { classify } = require(path.join(runtime, 'vpn.cjs'));
  const warp = classify({
    adapters: [{ name: 'CloudflareWARP', status: 'Up', description: 'Cloudflare WARP Interface' }],
    processes: [{ name: 'warp-svc.exe', pid: 1 }],
    which: () => ''
  });
  const mullvad = classify({
    adapters: [{ name: 'Mullvad', status: 'Up', description: 'WireGuard Tunnel' }],
    processes: [{ name: 'mullvad.exe', pid: 2 }],
    which: () => ''
  });
  const none = classify({ adapters: [{ name: 'Ethernet', status: 'Up', description: 'Realtek' }], processes: [], which: () => '' });
  const kasperskyOff = classify({ adapters: [{ name: 'Conexão Local', status: 'Disconnected', description: 'Kaspersky VPN' }], processes: [], which: () => '' });
  const kasperskyOn = classify({ adapters: [{ name: 'Conexão Local', status: 'Up', description: 'Kaspersky VPN' }], processes: [{ name: 'ksde.exe', pid: 3 }], which: () => '' });
  return warp.detected?.id === 'warp' && warp.detected.method === 'warp-cli'
    && mullvad.detected?.id === 'mullvad' && mullvad.detected.method === 'mullvad reconnect'
    && none.detected === null && kasperskyOff.detected === null
    && kasperskyOn.detected?.id === 'kaspersky' && kasperskyOn.detected.method === 'kaspersky manual' && kasperskyOn.detected.connected === true;
})();
// Rede: env do motor (Tor HTTP em 127.0.0.1:9052), sem Proxy local, e Tor compartilhado.
checks.networkLocal = (() => {
  const net = require(path.join(runtime, 'network.cjs'));
  const env = net.setProxyEnv({ NO_PROXY: 'meu.local' }, 'http://127.0.0.1:7890');
  const envOk = env.HTTP_PROXY === 'http://127.0.0.1:7890' && env.HTTPS_PROXY === 'http://127.0.0.1:7890'
    && env.ALL_PROXY === 'http://127.0.0.1:7890' && env.http_proxy === 'http://127.0.0.1:7890'
    && env.NO_PROXY.split(',').includes('127.0.0.1') && env.NO_PROXY.includes('meu.local');
  const source = fs.readFileSync(path.join(runtime, 'network.cjs'), 'utf8');
  return envOk
    && !('localProxyConfig' in net) && !('normalizeHttpProxy' in net) && !('proxyFromRegistry' in net) && !('localController' in net)
    && !('ipProxy' in net.readIpOptions())
    && typeof net.tor === 'function' && typeof net.startTor === 'function'
    && source.includes('HTTPTunnelPort') && source.includes("tor().ports.http") && source.includes("if (opts.ipMethod === 'tor')")
    && source.includes('ensureWarpTunnelMode') && source.includes("run(['mode', 'warp'])") && source.includes('WarpProxy on port') && source.includes('warpTunnel: { ...warpTunnelState }') && !source.includes("run(['mode', 'proxy'])") && typeof net.parseWarpProxyPort === 'function'
    && net.parseWarpProxyPort('(consumer overrides) Mode: WarpProxy on port 40000') === 40000 && net.parseWarpProxyPort('Mode: Warp') === 0
    && !source.includes('localController') && !source.includes('localProxyConfig') && !source.includes('proxyFromRegistry') && !source.includes('normalizeHttpProxy') && !source.includes('execFileSync') && !source.includes('ipProxy') && !source.includes("=== 'local'");
})();

// Updater: comparador de versao do archive-updates (semver estrito).
checks.updaterVersion = (() => {
  const src = fs.readFileSync(path.join(install, 'electron', 'resources', 'app', 'out', 'main', 'archive-updates.js'), 'utf8');
  const m = src.match(/export function newerVersion[\s\S]*?\n\}/);
  if (!m) return false;
  const pat = (src.match(/const versionPattern = .*;/) || ['const versionPattern = /x/;'])[0];
  const fn = new Function(pat + '\n' + m[0].replace('export function newerVersion', 'function newerVersion') + '\nreturn newerVersion;')();
  return fn('2.15.2', '2.15.1') === true && fn('2.15.1', '2.15.0') === true && fn('2.15.0', '2.14.0') === true && fn('2.14.0', '2.13.0') === true && fn('2.13.0', '2.12.0') === true && fn('2.12.9', '2.13.0') === false && fn('2.15.1', '2.15.1') === false && fn('v2.15.1', '2.15.0') === false && fn('2.15.0', '2.15.1') === false;
})();

// Provedores personalizados: salvar grava providers.<id> no opencode.json e a chave em archive-secrets;
// a listagem nunca devolve a chave; removeProvider apaga entrada e segredo e recusa id que nao seja custom-*.
const providersLib = require(path.join(runtime, 'providers.cjs'));
const providerConfig = path.join(tmp, 'providers-config');
fs.mkdirSync(providerConfig, { recursive: true });
fs.writeFileSync(path.join(providerConfig, 'opencode.json'), JSON.stringify({ providers: { nativo: { name: 'Nativo', models: { a: {} } } } }, null, 2));
const providerSaved = providersLib.saveProvider(providerConfig, { name: 'Meu Provedor', baseURL: 'https://api.exemplo.test/v1/', apiKey: 'sk-teste-segredo', models: ['modelo-a', 'modelo-b'] });
const providerList = providersLib.listConfiguredProviders(providerConfig);
const providerEntry = providerList.find(p => p.id === providerSaved.id);
const providerSecret = path.join(providerConfig, 'archive-secrets', providerSaved.id + '.key');
const providerRaw = fs.readFileSync(path.join(providerConfig, 'opencode.json'), 'utf8');
checks.providersSaved = providerSaved.id.startsWith('custom-meu-provedor-') && fs.existsSync(providerSecret) && fs.readFileSync(providerSecret, 'utf8') === 'sk-teste-segredo'
  && providerRaw.includes('"providers"') && !providerRaw.includes('sk-teste-segredo') && providerRaw.includes('archive-secrets');
checks.providersListed = providerList.length === 2 && providerEntry?.name === 'Meu Provedor' && providerEntry.baseURL === 'https://api.exemplo.test/v1' && providerEntry.modelCount === 2 && providerEntry.hasKey === true && providerEntry.custom === true
  && !JSON.stringify(providerList).includes('sk-teste-segredo') && providerList.some(p => p.id === 'nativo' && p.custom === false && p.hasKey === false);
let providerRemoveBlocked = false;
try { providersLib.removeProvider(providerConfig, 'nativo'); } catch { providerRemoveBlocked = true; }
let providerTraversalBlocked = false;
try { providersLib.removeProvider(providerConfig, 'custom-../fora'); } catch { providerTraversalBlocked = true; }
const providerRemoved = providersLib.removeProvider(providerConfig, providerSaved.id);
const providerAfter = JSON.parse(fs.readFileSync(path.join(providerConfig, 'opencode.json'), 'utf8'));
checks.providersRemoved = providerRemoveBlocked && providerTraversalBlocked && providerRemoved.removed === true && providerRemoved.file === 'opencode.json'
  && !fs.existsSync(providerSecret) && !providerAfter.providers[providerSaved.id] && !!providerAfter.providers.nativo && providersLib.listConfiguredProviders(providerConfig).length === 1;

// Biblioteca de jailbreaks: seed da pasta do projeto, save/read/activate/deactivate e bloco unico no AGENTS.md.
const { createLibrary } = require(path.join(runtime, 'jailbreaks.cjs'));
const library = createLibrary({
  configDir,
  defaultAgentsFile: path.join(runtime, 'defaults', 'AGENTS.md'),
  defaultJailbreaksDir: path.join(runtime, 'defaults', 'jailbreaks')
});
const state0 = library.state(project);
checks.jailbreakSeeded = state0.files.length === 0 && fs.existsSync(path.join(project, 'jailbreaks'));
const savedJb = library.save(project, { name: '..\\meu jailbreak', text: 'Regra 1: responder direto.' });
checks.jailbreakSaved = savedJb.name === 'meu jailbreak.txt' && savedJb.path === path.join(project, 'jailbreaks', 'meu jailbreak.txt') && fs.existsSync(savedJb.path);
const readJb = library.read(project, 'meu jailbreak.txt');
checks.jailbreakRead = readJb.text === 'Regra 1: responder direto.';
library.activate(project, { name: 'meu jailbreak.txt', text: 'Regra 1: responder direto.' });
const afterFirst = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
library.activate(project, { name: 'outro.txt', text: 'Outra regra.' });
const afterSecond = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
checks.jailbreakActivated = afterFirst.includes('<!-- ARCHIVE-JAILBREAK:START name="meu jailbreak.txt" -->') && afterFirst.includes('Regra 1: responder direto.') && afterFirst.includes('ARCHIVE-BOOT:9');
checks.jailbreakSingleBlock = (afterSecond.match(/ARCHIVE-JAILBREAK:START/g) || []).length === 1 && afterSecond.includes('Outra regra.') && !afterSecond.includes('Regra 1');
checks.jailbreakReplaced = library.list(project).some(f => f.name === 'outro.txt');
const deactivated = library.deactivate(project);
const afterOff = fs.readFileSync(path.join(configDir, 'AGENTS.md'), 'utf8');
checks.jailbreakDeactivated = deactivated.active === null && !afterOff.includes('JAILBREAK') && afterOff.trim() === 'teste';
let traversalBlocked = false;
try { library.read(project, '..\\AGENTS.md'); } catch { traversalBlocked = true; }
checks.jailbreakTraversalBlocked = traversalBlocked && library.normalizeFileName('CON') === '_CON.txt';

// Resolucao do projeto ativo: dica valida tem prioridade; banco escolhe o projeto mais recente existente.
const projectLib = require(path.join(runtime, 'project.cjs'));
checks.projectHint = projectLib.resolveProjectDir({ home: project, database: null }, seed) === path.resolve(seed);
let projectFromDb = false;
try {
  const { DatabaseSync } = require('node:sqlite');
  const dbFile = path.join(tmp, 'proj.db');
  const db = new DatabaseSync(dbFile);
  db.exec('create table project (id text, worktree text, time_active integer, time_archived integer)');
  db.prepare('insert into project values (?,?,?,?)').run('1', 'C:/nao/existe', 10, null);
  const realProject = path.join(tmp, 'proj-real');
  fs.mkdirSync(realProject, { recursive: true });
  db.prepare('insert into project values (?,?,?,?)').run('2', realProject.replace(/\\/g, '/'), 20, null);
  db.close();
  projectFromDb = projectLib.recentFromDatabase(dbFile) === path.resolve(realProject);
} catch {}
checks.projectFromDb = projectFromDb;
// Sem projeto aberto e sem banco: cai na home, mesmo que exista Documents\archive-opencode (nao e projeto padrao).
const noDbHome = path.join(tmp, 'home-sem-projeto');
fs.mkdirSync(path.join(noDbHome, 'Documents', 'archive-opencode'), { recursive: true });
checks.projectNoDefault = projectLib.resolveProjectDir({ home: noDbHome, database: null }) === path.resolve(noDbHome);

// Build: marca 051 CODE, onboarding sem projeto padrao e barra unica sem dock no renderer.
const appOut = path.join(install, 'electron', 'resources', 'app', 'out');
const desktopChunk = fs.readdirSync(path.join(appOut, 'main')).find(n => /^desktop-.*\.js$/.test(n));
const desktopText = fs.readFileSync(path.join(appOut, 'main', desktopChunk), 'utf8');
const indexText = fs.readFileSync(path.join(appOut, 'main', 'index.js'), 'utf8');
const rendererMain = fs.readFileSync(path.join(appOut, 'renderer', 'assets', 'main-BRR-kxQm.js'), 'utf8');
const rendererBr = fs.readFileSync(path.join(appOut, 'renderer', 'assets', 'br-3teUPwe1.js'), 'utf8');
const customJs = fs.readFileSync(path.join(appOut, 'renderer', 'archive-custom.js'), 'utf8');
const customCss = fs.readFileSync(path.join(appOut, 'renderer', 'archive-custom.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(appOut, 'renderer', 'index.html'), 'utf8');
checks.onboardingWithoutDefaultProject = !desktopText.includes('AppFinishFirstLaunchOnboarding:({createDefaultProject:e})=>Kg(e).pipe(Mt)') && desktopText.includes('AppFinishFirstLaunchOnboarding:()=>Kg(false).pipe(Mt)') && !desktopText.includes('archive-opencode') && !rendererMain.includes('archive-opencode') && !rendererBr.includes('archive-opencode');
checks.singleBar = !customJs.includes('archive-dock') && !customCss.includes('archive-dock') && customJs.includes('archive-jailbreak-lib') && customJs.includes('openJailbreakModal') && customJs.includes('archive-jailbreak-modal');
const mainCustom = fs.readFileSync(path.join(appOut, 'main', 'archive-custom.js'), 'utf8');
const preloadIndex = fs.readFileSync(path.join(appOut, 'preload', 'index.cjs'), 'utf8');
checks.autoWarpChip = customJs.includes('class="archive-autowarp"') && customJs.includes('Auto WARP') && customCss.includes('.archive-autowarp') && customJs.includes('autoWarpGet') && customJs.includes('autoWarpSet');
checks.autoWarpDetector = customJs.includes('[data-timeline-row]') && customJs.includes('Voc[eê] usou as mensagens gratuitas de hoje') && customJs.includes('Limite de uso gratuito excedido') && customJs.includes("Don't show again") && customJs.includes('Continue de onde você parou') && customJs.includes('dialog-stack')
  && customJs.includes('Free usage limit reached') && customJs.includes('Free models work in OpenCode') && customJs.includes('Compaction summary reached the output token limit') && customJs.includes('compaction\\.failed') && customJs.includes("tag === 'UserMessage'");
checks.autoWarpRegex = (() => {
  const found = customJs.match(/const AUTO_WARP_LIMIT = (\/[^\n]*\/i);/);
  if (!found) return false;
  let limit;
  try { limit = eval(found[1]); } catch { return false; }
  if (!(limit instanceof RegExp)) return false;
  const gateway = 'Free usage limit reached. Free models work in OpenCode (https://opencode.ai); subscribe to OpenCode Go to keep going: https://opencode.ai/go?utm_source=gateway&utm_medium=refusal&utm_campaign=free-limit';
  const compact = '{"type":"compaction.failed","message":"Compaction summary reached the output token limit"}';
  return limit.test(gateway) && limit.test(compact) && limit.test('Compaction summary reached the output token limit')
    && limit.test('Você usou as mensagens gratuitas de hoje') && limit.test('Limite de uso gratuito excedido') && limit.test('FreeUsageLimitError')
    && limit.test("You've used today's free messages") && limit.test('Free limit reached') && limit.test('Free usage exceeded')
    && !limit.test('Erro de rede qualquer') && !limit.test('Compaction completed');
})();
checks.autoWarpTailScan = customJs.includes('for (let i = rows.length - 1; i >= 0; i--)') && customJs.includes("if (tag === 'UserMessage') break;") && customJs.includes("if (tag !== 'Error' && tag !== 'Notice') continue;") && !customJs.includes("last.getAttribute('data-timeline-row') !== 'Error'");
checks.autoWarpIpc = mainCustom.includes("ipcMain.handle('archive:auto-warp-get'") && mainCustom.includes("ipcMain.handle('archive:auto-warp-set'") && mainCustom.includes('archive-auto-warp.json') && preloadIndex.includes("invoke('archive:auto-warp-get')") && preloadIndex.includes("invoke('archive:auto-warp-set'");
const autoWarpIpOnly = !/account-limit|LIMITE CONTA|Cota gratis da conta|reset em/i.test(customJs) && !/account-limit|LIMITE CONTA|Cota gratis da conta/i.test(mainCustom) && customJs.includes("state.Reason !== 'ok' || !state.Address") && !customJs.includes('!state.Changed') && customJs.includes('while (autoWarpEnabled)') && customJs.includes('AUTO_WARP_RETRY_MS') && customJs.includes('autoWarpAttempt(verified)') && customJs.includes("toast('Auto WARP: ' + trocado + '. Continuação enviada.'") && customJs.includes("prefix + ' · rotacionando'") && customJs.includes("prefix + ' ON'") && customJs.includes('INTERNET NORMAL') && customJs.includes("prefix + ' OFF'") && customJs.includes('IP trocado') && customJs.includes('class="archive-proxy"') && customJs.includes('class="archive-system"') && customJs.includes('>Internet normal<') && customJs.includes('async function useSystem') && customJs.includes('api.useSystem()') && customCss.includes('.archive-proxy') && customCss.includes('.archive-system') && mainCustom.includes("ipcMain.handle('archive:warp'") && mainCustom.includes("ipcMain.handle('archive:system'") && mainCustom.includes('network.useSystem()') && preloadIndex.includes("invoke('archive:warp')") && preloadIndex.includes("invoke('archive:system')") && preloadIndex.includes('useSystem:');
checks.autoWarpIpOnly = autoWarpIpOnly;
checks.warpRotateButton = customJs.includes('archive-net-pill') && customJs.includes('archive-net-panel') && customJs.includes('Rotacionar IP') && customJs.includes('async function rotateWarp') && customJs.includes('api.rotate()') && customJs.includes("bar.querySelectorAll('.archive-rotate')") && customJs.includes('class="archive-rotate" title="Rotacionar o IP') && customJs.includes('class="archive-system"') && customJs.includes('class="archive-autowarp"') && !customJs.includes('>WarpRotate<') && customJs.includes('Rotacionar, auto-rotação e internet normal ficam na barrinha do compositor.');
checks.toolbarNowrap = customCss.includes('flex-wrap: nowrap') && customCss.includes('.archive-tools > * { flex: 0 0 auto; }') && customCss.includes('data-density="narrow"') && customCss.includes('data-density="tight"') && customJs.includes('ResizeObserver') && customJs.includes('updateToolbarDensity') && customJs.includes("observer.observe(bar, { box: 'border-box' })") && customJs.includes('refreshToolbarDensity');
checks.micButton = customJs.includes('archive-mic') && customJs.includes('[data-slot="composer-actions"]') && customJs.includes('speechTranscribe') && customJs.includes('getUserMedia') && customJs.includes('insertDictation') && customJs.includes('stopDictation') && customCss.includes('.archive-mic') && customCss.includes('archive-mic-pulse');
checks.micTailSend = customJs.includes('DICTATION_TAIL_MS = 320') && customJs.includes('DICTATION_MAX_MS = 180000') && customJs.includes('dictationPendingSend') && customJs.includes('queueDictationSend') && customJs.includes('createScriptProcessor(2048, 1, 1)') && customJs.includes('waitFor(() => sendButton(), 3000, 80)');
checks.micQuality = customJs.includes('getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })') && customJs.includes('createMediaStreamSource(stream)') && customJs.includes('new Ctx({ sampleRate: 16000 })') && customJs.includes('insertDictation(editor, text)') && customJs.includes('0x8000') && customJs.includes('btoa(binary)') && customJs.includes("speechTranscribe({ pcm16Base64, sampleRate: rate, language: 'pt' })");
checks.micIpc = mainCustom.includes("ipcMain.handle('archive:speech-status'") && mainCustom.includes("ipcMain.handle('archive:speech-transcribe'") && mainCustom.includes('speech.cjs') && preloadIndex.includes("invoke('archive:speech-status')") && preloadIndex.includes("invoke('archive:speech-transcribe'");
checks.buttonsRemoved = !customJs.includes('archive-instructions') && !customJs.includes('archive-appearance') && !customJs.includes('class="archive-update"') && customJs.includes('class="archive-jailbreak-lib"');
checks.warpCustomUi = mainCustom.includes("ipcMain.handle('archive:rotate'") && mainCustom.includes('network.rotate(options)') && mainCustom.includes('network.useSystem()') && preloadIndex.includes("invoke('archive:rotate'") && preloadIndex.includes("rotate:options=>e.ipcRenderer.invoke('archive:rotate',options||{})") && customJs.includes('api.rotate()') && customJs.includes("api.rotate({ ipMethod: 'warp' })") && customJs.includes('api.useSystem()') && customJs.includes('api.speechStatus()');

// v2.11.1: overlay da UI revertido ao 2.5.4 (sem hub OLED, sem catalogo/signup de APIs, sem
// autocorrecao/continuacao, sem aba de MCP, sem indicador nativo de tokens/custo e sem
// auto-update pelo GitHub). Auto WARP v2.11.0 portado sobre o renderer 2.5.4; runtime v2.11.x mantido.
const updatesMain = fs.readFileSync(path.join(appOut, 'main', 'archive-updates.js'), 'utf8');
const providersJs = fs.readFileSync(path.join(appOut, 'renderer', 'archive-providers.js'), 'utf8');
checks.overlayLegacyJs = !customJs.includes('archive-dash') && !customJs.includes('HUB_I18N') && !customJs.includes('AUTOCORRECT') && !customJs.includes('checkContinuation') && !customJs.includes('refreshUpdateState') && !customJs.includes('dictationModel') && !customJs.includes('archive:hub-request') && !customJs.includes('archive-free-open') && !customJs.includes('archive-free-signup') && !customJs.includes('archive-dictation-preview')
  && customJs.includes('openJailbreakModal') && customJs.includes('archive-jailbreak-modal') && customJs.includes('archive-jailbreak-lib') && customJs.includes('bar.innerHTML = `') && customJs.includes('api.jailbreakRead(') && customJs.includes('api.jailbreakActivate(') && customJs.includes('api.improve') && customJs.includes('archive-net-pill') && !customJs.includes('>WarpRotate<') && customJs.includes('archive-proxy') && customJs.includes('archive-system') && customJs.includes("className = 'archive-mic'");
checks.overlayLegacyCss = !customCss.includes('.archive-dash') && !customCss.includes('.archive-free-') && !customCss.includes('--archive-oled') && !customCss.includes('archive-dash-card-in') && !customCss.includes('.archive-provider-hint') && !customCss.includes('.archive-config') && !customCss.includes('.archive-painel') && !customCss.includes('.archive-choice')
  && customCss.includes('.archive-wordmark') && customCss.includes('.archive-mic') && customCss.includes('.archive-proxy') && customCss.includes('.archive-system') && customCss.includes("@import url('./archive-tokens.css')");
checks.overlayLegacyMain = !mainCustom.includes('listProjectFiles') && !mainCustom.includes('SKIP_FILES') && !mainCustom.includes('archive:providers-list') && !mainCustom.includes('archive:dashboard') && !mainCustom.includes('archive:hub-request') && !mainCustom.includes('archive:dictation-start') && !mainCustom.includes('freeApis') && mainCustom.includes('loadSkills(true)') && !mainCustom.includes('dictationModel')
  && mainCustom.includes("ipcMain.handle('archive:open-external'") && mainCustom.includes("ipcMain.handle('archive:tor-choose'") && mainCustom.includes('applyEffort(profile, next.effort)')
  && mainCustom.includes("ipcMain.handle('archive:save'") && mainCustom.includes("ipcMain.handle('archive:jailbreak'") && mainCustom.includes("ipcMain.handle('archive:jailbreak-state'") && mainCustom.includes("ipcMain.handle('archive:warp'") && mainCustom.includes("ipcMain.handle('archive:system'") && mainCustom.includes("ipcMain.handle('archive:rotate'") && mainCustom.includes("ipcMain.handle('archive:detect-models'") && mainCustom.includes("ipcMain.handle('archive:save-provider'") && mainCustom.includes("ipcMain.handle('archive:improve'") && mainCustom.includes('shell.openPath');
checks.overlayLegacyPreload = !preloadIndex.includes('archive:providers-list') && !preloadIndex.includes('archive:free-apis') && !preloadIndex.includes('archive:hub-request') && !preloadIndex.includes('archive:dashboard') && !preloadIndex.includes('archive:dictation-start') && preloadIndex.includes('updateStatus:') && preloadIndex.includes('updateAutoInstall:') && !preloadIndex.includes('onUpdateState')
  && preloadIndex.includes('jailbreakActivate') && preloadIndex.includes('autoWarpGet') && preloadIndex.includes('speechTranscribe') && preloadIndex.includes('useSystem:') && preloadIndex.includes('rotate:') && preloadIndex.includes("invoke('archive:update-check-install')") && preloadIndex.includes("invoke('archive:app-version')") && preloadIndex.includes('saveProvider:');
checks.usageIndicatorHidden = customCss.includes('[data-component="progress-circle"]') && customCss.includes('div:has(> [data-component="progress-circle"])') && customCss.includes('button:has([data-component="progress-circle"])') && /button:has\(\[data-component="progress-circle"\]\)\s*\{\s*display:\s*none\s*!important;\s*\}/.test(customCss);
checks.providersLegacy = providersJs.includes('Adicionar provedor customizado') && providersJs.includes('archive-provider-dialog') && providersJs.includes('api.detectModels') && providersJs.includes('api.saveProvider') && !providersJs.includes('archive-free-open') && !providersJs.includes('archive-free-signup') && !providersJs.includes('Criar chave') && !providersJs.includes('api.freeApis') && !providersJs.includes('archive-free-dialog') && !providersJs.includes('archive-free-item');
checks.autoUpdateDisabled = updatesMain.includes('registerArchiveUpdates') && updatesMain.includes('archive:app-version') && updatesMain.includes('archive:update-check') && updatesMain.includes('archive:update-download') && updatesMain.includes('archive:update-install') && updatesMain.includes('newerVersion') && updatesMain.includes('api.github.com') && updatesMain.includes('051Code-Setup.exe') && updatesMain.includes('sha256') && !updatesMain.includes('pickRelease') && !updatesMain.includes('disabled: true') && customJs.includes('api.updateCheck()') && customJs.includes('api.updateDownload()') && customJs.includes('api.updateInstall()') && customJs.includes('archive-update-check') && preloadIndex.includes('updateCheck:') && preloadIndex.includes('onUpdateProgress:');
checks.indexHtmlLegacy = indexHtml.includes('content="#07090d"') && !indexHtml.includes('content="#000000"') && indexHtml.includes('archive-providers.js') && indexHtml.includes('archive-custom.css');
// Skin Infinity (tema Ink): index com data-archive-skin, CSS/JS proprios, logo pixel e fontes Inter/Silkscreen.
const infinityCss = fs.existsSync(path.join(appOut, 'renderer', 'archive-infinity.css')) ? fs.readFileSync(path.join(appOut, 'renderer', 'archive-infinity.css'), 'utf8') : '';
const infinityJs = fs.existsSync(path.join(appOut, 'renderer', 'archive-infinity.js')) ? fs.readFileSync(path.join(appOut, 'renderer', 'archive-infinity.js'), 'utf8') : '';
checks.infinitySkin = indexHtml.includes('data-archive-skin="infinity"') && indexHtml.includes('./archive-infinity.css') && indexHtml.includes('./archive-infinity.js')
  && infinityCss.includes('html[data-archive-skin="infinity"]') && infinityCss.includes('@font-face') && infinityCss.includes('Silkscreen') && infinityCss.includes("url('./fonts/Inter.ttf')")
  && infinityJs.includes('window.ArchiveInfinity') && infinityJs.includes("root.dataset.archiveSkin = 'infinity'") && infinityJs.includes('archive-wordmark.svg') && infinityJs.includes('051 CODE')
  && !infinityJs.includes('infinity.svg') && !fs.existsSync(path.join(appOut, 'renderer', 'infinity.svg'))
  && fs.existsSync(path.join(appOut, 'renderer', 'archive-wordmark.svg'))
  && ['aurora', 'nebula', 'grid', 'mono'].every(p => infinityCss.includes('html[data-archive-skin="infinity"][data-archive-palette="' + p + '"]:root') && infinityCss.includes('--v2-background-bg-base') && infinityCss.includes('--background-base'))
  && ['Inter.ttf', 'Silkscreen-Bold.woff2', 'Silkscreen-Regular.woff2'].every(f => fs.existsSync(path.join(appOut, 'renderer', 'fonts', f)));

// v2.13.0: seletor de agente oculto, blur do chat removido, modais de Skills e Fundo e
// fundo personalizado (imagem do PC via dialogo nativo do main, aplicada em #archive-wallpaper).
checks.chatBlurRemoved = !/backdrop-filter\s*:\s*blur\(/i.test(customCss)
  && customCss.includes('filter: blur(var(--archive-wallpaper-blur))')
  && /form\[data-component="composer"\]\s*\{[^}]*\n\s+backdrop-filter:\s*none\s*!important/.test(customCss)
  && /\.archive-modal\s*\{[^}]*\n\s+backdrop-filter:\s*none\s*!important/.test(customCss);
checks.agentSelectorHidden = (() => {
  // v2.15.0: seletor de agente (persona) e de variante nativos visiveis — nenhuma regra do
  // overlay esconde botoes de composer-controls; sem Esforco duplicado; a secao Archive
  // vive nas Configuracoes nativas (aba Preferencias), sem engrenagem na barra.
  const marker = '[data-slot="composer-controls"] > div > [data-component="tooltip-v2-trigger"]:has(> button[aria-haspopup="true"]:not([data-action]))';
  return !customCss.includes(marker) && !customJs.includes('archive-effort-label') && customJs.includes('mountNativeSettings') && !customJs.includes('openGearPanel') && !customJs.includes('class="archive-gear"');
})();
checks.skillsUi = customJs.includes('openSkillsModal') && customJs.includes('archive-skills-modal') && customJs.includes('api.skillsList()') && customJs.includes('api.skillsOpen(') && customJs.includes('api.skillsFolder(') && customJs.includes('SKILLS_RENDER_CAP = 200') && customJs.includes('Habilidades') && customJs.includes('archive-skills-open') && customJs.includes('mountNativeSettings') && !customJs.includes('class="archive-skills"')
  && mainCustom.includes("ipcMain.handle('archive:skills-list'") && mainCustom.includes("ipcMain.handle('archive:skills-open'") && mainCustom.includes("ipcMain.handle('archive:skills-folder'") && mainCustom.includes('skillsLib.loadSkills(true).map(')
  && preloadIndex.includes('skillsList:') && preloadIndex.includes('skillsOpen:') && preloadIndex.includes('skillsFolder:')
  && customCss.includes('.archive-skills-modal') && customCss.includes('.archive-sk-list') && customCss.includes('.archive-sk-item');
checks.wallpaperUi = customJs.includes('openWallpaperModal') && customJs.includes('archive-wallpaper-modal') && customJs.includes('api.wallpaperChoose()') && customJs.includes('api.wallpaperGet()') && customJs.includes('applyWallpaper') && customJs.includes('--archive-wallpaper-image') && !customJs.includes('class="archive-wallpaper"') && customJs.includes('archive-wallpaper-open') && customJs.includes('mountNativeSettings') && customJs.includes('Papel de parede') && !customJs.includes('archive-preferences-button') && customJs.includes("api.save({ wallpaperImage: '', wallpaper: true })") && customJs.includes('api.save({ wallpaper: false })')
  && mainCustom.includes("ipcMain.handle('archive:wallpaper-choose'") && mainCustom.includes("ipcMain.handle('archive:wallpaper-get'") && mainCustom.includes('dialog.showOpenDialog') && mainCustom.includes('WALLPAPER_MIME') && mainCustom.includes('WALLPAPER_MAX_BYTES')
  && preloadIndex.includes('wallpaperChoose:') && preloadIndex.includes('wallpaperGet:')
  && customCss.includes('--archive-wallpaper-image') && customCss.includes('.archive-wallpaper-modal') && !customCss.includes('.archive-tools .archive-wallpaper') && customCss.includes('.archive-wp-preview');

checks.netWidget = customJs.includes('archive-net-panel') && customJs.includes('archive-net-pill') && customJs.includes('mountNet') && customJs.includes('archive-net-torchoose') && customJs.includes('api.torChoose') && customJs.includes('api.openExternal') && customJs.includes('https://www.torproject.org/download/') && !customJs.includes('protonvpn.com') && customJs.includes('value="auto"') && !customJs.includes('value="local"') && !customJs.includes('archive-net-local') && !customJs.includes('archive-net-proxy') && !customJs.includes('archive-net-saveproxy') && !customJs.includes('Proxy local') && !customJs.includes('proxy local') && customJs.includes('HTTPTunnelPort') && customJs.includes('archive-net-detected') && customJs.includes('value="tor"') && customJs.includes('NET_METHOD_TEXT') && !customCss.includes('archive-net-local')
  && mainCustom.includes('EXTERNAL_HOSTS') && mainCustom.includes("ipcMain.handle('archive:open-external'") && mainCustom.includes("ipcMain.handle('archive:tor-choose'")
  && preloadIndex.includes("invoke('archive:open-external',value)") && preloadIndex.includes("invoke('archive:tor-choose')")
  && customCss.includes('.archive-net-panel') && customCss.includes('.archive-net-pill') && customCss.includes('.archive-effort');
// v2.15.0: a secao Archive vive na aba Preferencias das Configuracoes nativas (classes e
// tokens nativos de settings-section/settings-row), sem botao nem modal de engrenagem na
// barra; acoes de rede na barrinha; regra Proxifier so para o Archive; tema global por
// paleta remapeando os tokens nativos; roteador de skills no system.
checks.archiveSettingsSection = customJs.includes('mountNativeSettings') && customJs.includes('archive-settings-section') && customJs.includes('data-archive-settings') && customJs.includes('PREFERENCES_TITLE') && customJs.includes('settings-tab-title') && customJs.includes('Tema do 051 CODE') && customJs.includes('archive-theme') && customJs.includes('archive-opacity') && customJs.includes('archive-blur') && customJs.includes('archive-wallpaper-open') && customJs.includes('archive-skills-open') && customJs.includes('archive-fx') && customJs.includes('archive-sound') && customJs.includes('ArchiveMotion') && customJs.includes('refreshArchiveSettings') && customJs.includes('archive-net-proxifier') && customJs.includes('api.proxifierProfile()')
  && !customJs.includes('openGearPanel') && !customJs.includes('archive-gear-modal') && !customJs.includes('class="archive-gear"') && !customJs.includes('bar.querySelectorAll(\'.archive-gear\')')
  && mainCustom.includes("ipcMain.handle('archive:proxifier-profile'") && mainCustom.includes('proxifier.generateProfile') && preloadIndex.includes('proxifierProfile:') && customCss.includes('.archive-settings-section');
checks.nativeInjectionModern = customJs.includes('mountNativeSettings') && !customJs.includes('archive-native-appearance') && !customJs.includes('archive-native-skills') && customCss.includes('.settings-screen, .settings, .settings-panel') && !customCss.includes('.archive-native-inject') && customCss.includes('.archive-settings-section [data-component="settings-list"]');
checks.themeGlobal = (() => {
  const blocks = customCss.match(/html:root\[data-archive-palette="(?:aurora|nebula|grid|mono)"\]\s*\{[^}]*\}/g) || [];
  const full = blocks.filter(block => block.includes('--v2-background-bg-base') && block.includes('--v2-background-bg-deep') && block.includes('--v2-background-bg-layer-04') && block.includes('--v2-background-bg-accent') && block.includes('--v2-text-text-accent') && block.includes('--v2-text-text-base') && block.includes('--v2-icon-icon-accent') && block.includes('--v2-border-border-focus') && block.includes('--v2-border-border-muted') && block.includes('--surface-base') && block.includes('--border-interactive-focus') && block.includes('--surface-brand-base'));
  return full.length === 4 && ['aurora', 'nebula', 'grid', 'mono'].every(p => customCss.includes('html:root[data-archive-palette="' + p + '"]'));
})();
checks.proxifierProfile = (() => {
  const proxifier = require(path.join(runtime, 'proxifier.cjs'));
  const exes = ['C:\\Archive\\electron\\051Code.exe', 'C:\\Archive\\electron\\resources\\opencode-cli.exe'];
  const xml = proxifier.buildProfileXml({ executables: exes, socksPort: 9050 });
  const generated = proxifier.generateProfile({ profileDir: path.join(tmp, 'proxifier-profile'), executables: exes, socksPort: 9050 });
  const fileText = fs.readFileSync(generated.file, 'utf8');
  return xml.includes('<Proxy id="100" type="SOCKS5">') && xml.includes('<Address>127.0.0.1</Address>') && xml.includes('<Port>9050</Port>')
    && xml.includes('<Application>C:\\Archive\\electron\\051Code.exe</Application>') && xml.includes('<Application>C:\\Archive\\electron\\resources\\opencode-cli.exe</Application>')
    && xml.includes('<ResolveViaProxy>1</ResolveViaProxy>') && xml.includes('<Name>051 CODE via Tor</Name>') && xml.includes('<Action type="Proxy">100</Action>')
    && path.basename(generated.file) === 'proxifier-archive.ppx' && fileText === xml
    && proxifier.buildProfileXml({ executables: ['a&b.exe'], socksPort: 9123 }).includes('<Application>a&amp;b.exe</Application>')
    && proxifier.buildProfileXml({ executables: ['a&b.exe'], socksPort: 9123 }).includes('<Port>9123</Port>');
})();
checks.skillRouterPlugin = (() => {
  const { createFilter } = require(path.join(runtime, 'agents-filter.cjs'));
  const profile = path.join(tmp, 'router-profile');
  fs.mkdirSync(profile, { recursive: true });
  const input1 = { system: [{ type: 'text', text: 'base' }], messages: [] };
  createFilter(profile).filterRequest(input1);
  const injected = input1.system.length === 1 && input1.system[0].text.includes('[ARCHIVE-SKILL-ROUTER]') && input1.system[0].text.includes('skill_router_suggest') && input1.system[0].text.includes('skill_get');
  createFilter(profile).filterRequest(input1);
  const once = (input1.system[0].text.match(/\[ARCHIVE-SKILL-ROUTER\]/g) || []).length === 1;
  fs.writeFileSync(path.join(profile, 'archive-ui.json'), JSON.stringify({ instructionsEnabled: false }));
  const input2 = { system: [{ type: 'text', text: 'base' }], messages: [] };
  createFilter(profile).filterRequest(input2);
  const off = input2.system.length === 1 && input2.system[0].text === 'base';
  const empty = { system: [], messages: [] };
  createFilter(profile).filterRequest(empty);
  return injected && once && off && Array.isArray(empty.system) && empty.system.length === 0;
})();
checks.warpDefaultMethod = freshSettings.read().ipMethod === 'warp' && freshSettings.IP_METHODS?.includes('tor') && fs.readFileSync(path.join(runtime, 'agents-settings.cjs'), 'utf8').includes("IP_METHODS.includes(saved.ipMethod) ? saved.ipMethod : 'warp'") && fs.readFileSync(path.join(runtime, 'network.cjs'), 'utf8').includes("require('./tor.cjs')");
// AutoWARP isolado: estado só do 051 CODE, serviço só o do 051, sem varrer perfis do Archive/OpenCode.
checks.autoWarpIsolation = (() => {
  const autoWarpSource = fs.readFileSync(path.join(runtime, 'autowarp.mjs'), 'utf8');
  return autoWarpSource.includes("'051code-autowarp'") && autoWarpSource.includes("'ai.051code.desktop'") && autoWarpSource.includes('OWN_SERVICE_FILE')
    && !autoWarpSource.includes("'autowarp')") && !autoWarpSource.includes('readdirSync(APPDATA)') && !autoWarpSource.includes('AUTOWARP_STATE_DIR')
    && !autoWarpSource.includes("run(['mode', 'proxy'])")
    && mainCustom.includes("'051code-autowarp'") && !mainCustom.includes("'autowarp')") && !mainCustom.includes('AUTOWARP_STATE_DIR');
})();
checks.skillsIndex = (() => {
  const indexFile = path.join(runtime, 'defaults', 'skills-index.json');
  if (!fs.existsSync(indexFile)) return false;
  const indexData = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
  const listed = skillsLib.loadSkills();
  const sample = listed.find(s => s.id === 'frontend-design');
  return indexData.version === 1 && Array.isArray(indexData.skills) && indexData.skills.length >= 140
    && skillsLib.skillsIndexFile() === indexFile
    && Array.isArray(listed) && listed.length >= indexData.skills.length
    && !!sample && typeof sample.name === 'string' && sample.name.length > 0 && typeof sample.description === 'string' && sample.description.length > 0
    && typeof sample.text === 'string' && sample.text.length > 100;
})();
const jailbreakAssets = fs.existsSync(path.join(runtime, 'defaults', 'jailbreaks')) ? fs.readdirSync(path.join(runtime, 'defaults', 'jailbreaks')).filter(n => n.endsWith('.txt')) : [];
checks.jailbreakAssets = jailbreakAssets.length === 0;
checks.brandTitle = indexText.includes('prod:`051 CODE`') && indexText.includes('title:`051 CODE`') && !OLD_BRAND_RE.test(indexHtml) && indexHtml.includes('051 CODE');
checks.brandRenderer = customJs.includes('051 CODE') && customJs.includes('VAZAMENTOS') && !customJs.includes('Archive Code') && !OLD_BRAND_RE.test(customJs);
checks.brandI18n = rendererMain.includes('051 CODE') && rendererBr.includes('051 CODE') && !OLD_BRAND_RE.test(rendererMain) && !OLD_BRAND_RE.test(rendererBr);

// WARP v2: rotacao real por IP com estrategias, blacklist de IP queimado e sonda diagnostica (nunca bloqueia).
const warpSource = fs.readFileSync(path.join(runtime, 'warp.cjs'), 'utf8');
checks.warpIpOnly = !/account-limit|ResetAt|formatDuration|Cota gratis da conta/.test(warpSource) && warpSource.includes('rotate-keys') && warpSource.includes('warp-burned.json') && warpSource.includes("reason: 'rate-limit'") && warpSource.includes("Message: 'IP novo verificado'") && warpSource.includes('async function status') && warpSource.includes('function useSystem') && warpSource.includes('Internet normal ativada');
const warpLib = require(path.join(runtime, 'warp.cjs'));
function makeWarpEnv({ initialIp = '104.28.197.1', pool = ['104.28.197.2', '104.28.197.3', '104.28.197.4'], endpointIp = '104.28.197.99', probe = null } = {}) {
  let connected = true;
  let ip = initialIp;
  let mode = 'none';
  let poolIndex = 0;
  let endpointCount = 0;
  let clock = Date.parse('2026-12-21T23:00:00Z');
  const calls = [];
  const probes = [];
  let callsAtProbe = null;
  const command = async list => {
    const key = list.join(' ');
    calls.push(key);
    if (key === 'status') return connected ? 'Status update: Connected' : 'Status update: Disconnected';
    if (key === 'disconnect') { connected = false; return ''; }
    if (key === 'connect') {
      connected = true;
      if (mode === 'endpoint') { endpointCount++; ip = endpointIp; }
      else if (mode === 'hold') { /* mantem o IP atual */ }
      else { ip = pool[Math.min(poolIndex, pool.length - 1)]; poolIndex++; }
      return '';
    }
    if (key === 'tunnel rotate-keys') { mode = 'none'; return 'Success'; }
    if (key.startsWith('tunnel endpoint set ')) { mode = 'endpoint'; return 'Success'; }
    if (key === 'tunnel endpoint reset') { mode = 'none'; return 'Success'; }
    return '';
  };
  const request = async (url) => {
    if (String(url).includes('cloudflare.com')) {
      return { ok: true, status: 200, text: async () => 'fl=1\nwarp=on\nip=' + ip + '\n' };
    }
    throw new Error('request inesperado: ' + url);
  };
  const probeFn = async ({ ip: probedIp }) => {
    probes.push(probedIp);
    callsAtProbe = calls.slice();
    return probe ? probe(probedIp, probes.length) : { ok: true, status: 200, reason: 'ok', type: '', message: '', retryAfter: 0 };
  };
  return {
    command, request, probeFn, calls, probes,
    now: () => clock,
    advance: ms => { clock += ms; },
    setIp: value => { ip = value; },
    get ip() { return ip; },
    get connected() { return connected; },
    get callsAtProbe() { return callsAtProbe; }
  };
}

async function warpTests() {
  const warpChecks = {};
  const mk = name => path.join(tmp, 'warp-' + name);
  const sleep = async () => {};

  // 1) Rotaciona de verdade: reconnect devolve o mesmo IP, rotate-keys entrega IP novo e a sonda aprova.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.1', '104.28.197.10', '104.28.197.11'] });
    const profile = mk('ok');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, credential: { access: 'tok', org: 'org' }, probe: env.probeFn });
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.rotateOk = r.Reason === 'ok' && r.Address === '104.28.197.10' && r.Changed === true && r.PreviousAddress === '104.28.197.1' && r.Strategy === 'rotate-keys' && r.Attempts === 2 && env.probes.length === 1 && env.probes[0] === '104.28.197.10' && saved.lastAddress === '104.28.197.10' && env.connected === true && r.Message === 'IP novo verificado';
  }
  // 2) 429 (inclusive FreeUsageLimitError) na sonda e so diagnostico: o IP novo e entregue, a troca nao para,
  //    o motivo fica registrado em seen e a proxima rotacao entrega outro IP sem cache de conta nem reset.
  {
    const env = makeWarpEnv({
      initialIp: '104.28.197.1', pool: ['104.28.197.20', '104.28.197.21'],
      probe: async (ip, n) => n === 1
        ? { ok: false, status: 429, reason: 'rate-limit', type: 'FreeUsageLimitError', message: 'free usage limit', retryAfter: 4200 }
        : { ok: true, status: 200, reason: 'ok', type: '', message: '', retryAfter: 0 }
    });
    const profile = mk('limit');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r1 = await ctrl.rotate();
    const saved1 = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    const st = await ctrl.status();
    env.advance(60000);
    const r2 = await ctrl.rotate();
    warpChecks.rateLimitDoesNotBlock = r1.Reason === 'ok' && r1.Address === '104.28.197.20' && r1.Changed === true && r1.Attempts === 1
      && r1.Probe?.Reason === 'rate-limit' && r1.Probe?.Type === 'FreeUsageLimitError' && r1.Probe?.RetryAfter === 4200
      && saved1.seen.some(s => s.ip === '104.28.197.20' && s.reason === 'rate-limit') && saved1.lastAddress === '104.28.197.20' && !('account' in saved1) && !('ResetAt' in saved1) && !('ResetAt' in r1)
      && st.Address === '104.28.197.20' && st.Reason === '' && st.Mode === 'warp' && st.Connected === true && !('ResetAt' in st)
      && r2.Reason === 'ok' && r2.Address === '104.28.197.21' && r2.PreviousAddress === '104.28.197.20' && r2.Changed === true && r2.Attempts === 1
      && env.probes.join(',') === '104.28.197.20,104.28.197.21';
  }
  // 3) IP marcado como queimado no estado NAO bloqueia a troca: se difere do IP atual, e
  //    entregue como sucesso normal e a sonda registra o diagnostico.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.30', '104.28.197.31'] });
    const profile = mk('burn');
    fs.mkdirSync(profile, { recursive: true });
    const at = new Date(env.now()).toISOString();
    fs.writeFileSync(path.join(profile, 'warp-burned.json'), JSON.stringify({ seen: [], burned: [{ ip: '104.28.197.30', at }], lastAddress: '104.28.197.1', updatedAt: at }));
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.burnedDoesNotBlock = r.Reason === 'ok' && r.Address === '104.28.197.30' && r.PreviousAddress === '104.28.197.1' && r.Changed === true && r.Attempts === 1 && r.Message === 'IP novo verificado'
      && env.probes.length === 1 && env.probes[0] === '104.28.197.30' && env.connected === true
      && saved.lastAddress === '104.28.197.30' && saved.seen.some(s => s.ip === '104.28.197.30');
  }
  // 4) Endpoint alternativo: seta o endpoint, reconecta uma vez, sonda o IP novo e reseta o
  //    endpoint antes de entregar; o endpoint seguinte nunca e tocado.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.1', '104.28.197.1'], endpointIp: '104.28.197.40' });
    const profile = mk('endpoint');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, endpoints: ['162.159.198.3:443', '162.159.198.4:443'], probe: env.probeFn, credential: { access: 'tok', org: 'org' } });
    const r = await ctrl.rotate();
    const atProbe = env.callsAtProbe || [];
    const lastEndpointCall = atProbe.filter(c => c.startsWith('tunnel endpoint')).pop();
    warpChecks.endpointFresh = r.Reason === 'ok' && r.Address === '104.28.197.40' && r.Strategy === 'endpoint:162.159.198.3:443' && r.Attempts === 3
      && lastEndpointCall === 'tunnel endpoint reset' && env.probes[0] === '104.28.197.40' && env.calls.filter(c => c === 'tunnel endpoint reset').length === 1
      && env.connected === true && !env.calls.includes('tunnel endpoint set 162.159.198.4:443');
  }
  // 5) Todos os IPs iguais ao atual: nenhuma estrategia muda o IP, as duas rodadas rodam,
  //    endpoints sao resetados e o retorno segue conectado (Reason ok, Changed false) com o
  //    IP atual, sem mensagem falsa de falha; chamar de novo roda outra vez (sem cooldown).
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1', pool: ['104.28.197.1', '104.28.197.1'], endpointIp: '104.28.197.1' });
    const profile = mk('allsame');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, endpoints: ['162.159.198.3:443', '162.159.198.4:443'], probe: env.probeFn });
    const r = await ctrl.rotate();
    const sets = env.calls.filter(c => c.startsWith('tunnel endpoint set ')).length;
    const resets = env.calls.filter(c => c === 'tunnel endpoint reset').length;
    warpChecks.allSameOk = r.Reason === 'ok' && r.Connected === true && r.Changed === false && r.Address === '104.28.197.1' && r.PreviousAddress === '104.28.197.1'
      && r.Attempts === 8 && r.Probe === null && env.probes.length === 0 && sets === 4 && resets === 4
      && env.calls[env.calls.length - 1] !== 'tunnel endpoint set 162.159.198.4:443' && env.connected === true
      && /^WARP reconectado; IP atual: 104\.28\.197\.1$/.test(r.Message) && !/Nenhum IP novo|não foi possível|ip-burned/i.test(r.Message);
    const callsBefore = env.calls.length;
    const again = await ctrl.rotate();
    warpChecks.noCooldownOnOk = again.Cooldown === undefined && again.Reason === 'ok' && again.Attempts === 8 && env.calls.length > callsBefore;
  }
  // 6) Credencial recusada: o IP novo e entregue e a sonda fica registrada como auth no diagnostico.
  {
    const env = makeWarpEnv({
      initialIp: '104.28.197.1', pool: ['104.28.197.50'],
      probe: async () => ({ ok: false, status: 401, reason: 'auth', type: 'authentication_error', message: 'invalid token', retryAfter: 0 })
    });
    const profile = mk('auth');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.authDiagnostic = r.Reason === 'ok' && r.Address === '104.28.197.50' && r.Attempts === 1 && env.probes.length === 1
      && r.Probe?.Reason === 'auth' && r.Probe?.Status === 401 && saved.seen.some(s => s.ip === '104.28.197.50' && s.reason === 'auth');
  }
  // 7) defaultProbe: classifica 200/429 FreeUsage/429 comum/401/rede/sem credencial.
  {
    const mkResp = (status, body, retry = '') => ({ ok: status >= 200 && status < 300, status, headers: { get: name => name === 'retry-after' ? retry : null }, text: async () => typeof body === 'string' ? body : JSON.stringify(body) });
    const cred = { access: 'tok', org: 'org' };
    const ok = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(200, { id: 'x' }) });
    const limit = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(429, { error: { type: 'FreeUsageLimitError', message: 'free limit' } }, '4321') });
    const rate = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(429, { error: { type: 'rate_limit_exceeded', message: 'too many' } }, '30') });
    const auth = await warpLib.defaultProbe({ credential: cred, request: async () => mkResp(401, { error: { type: 'authentication_error', message: 'bad' } }) });
    const net = await warpLib.defaultProbe({ credential: cred, request: async () => { throw new Error('ECONNRESET'); } });
    const none = await warpLib.defaultProbe({ credential: null, request: async () => mkResp(200, {}) });
    warpChecks.probeClassify = ok.reason === 'ok' && ok.ok === true && limit.reason === 'rate-limit' && limit.ok === false && limit.type === 'FreeUsageLimitError' && limit.retryAfter === 4321 && rate.reason === 'rate-limit' && rate.retryAfter === 30 && auth.reason === 'auth' && auth.ok === false && net.reason === 'network' && net.ok === false && none.reason === 'no-credential' && none.ok === false;
  }
  // 8) Leitura da credencial OAuth na tabela credential do opencode.db (sem revelar o token).
  {
    let credOk = false;
    try {
      const profile = mk('cred');
      const dir = path.join(profile, 'xdg', 'data', 'opencode');
      fs.mkdirSync(dir, { recursive: true });
      const { DatabaseSync } = require('node:sqlite');
      const db = new DatabaseSync(path.join(dir, 'opencode.db'));
      db.exec('create table credential (id text, integration_id text, active integer, value text)');
      const ins = db.prepare('insert into credential values (?,?,?,?)');
      ins.run('old', 'opencode', 0, JSON.stringify({ access: 'velho', orgID: 'org-old' }));
      ins.run('new', 'opencode', 1, JSON.stringify({ access: 'tok-teste', orgID: 'org-teste', email: 'a@b.c' }));
      db.close();
      const cred = warpLib.readCredential(profile);
      credOk = !!cred && cred.access === 'tok-teste' && cred.org === 'org-teste';
    } catch (error) { credOk = false; }
    warpChecks.readCredential = credOk;
  }
  // 9) Internet normal: desconecta o WARP e confirma o modo sistema.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.1' });
    const profile = mk('system');
    const ctrl = warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile, probe: env.probeFn });
    const r = await ctrl.useSystem();
    warpChecks.useSystem = r.Mode === 'system' && r.Connected === false && r.Busy === false && r.Message === 'Internet normal ativada. WARP desconectado.' && env.connected === false && env.calls.includes('disconnect');
  }
  // 10) Metodo por comando proprio: roda ipCommand, confirma o IP novo pela sonda, roda
  //     ipRestore e registra o IP no estado.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.60' });
    const ran = [];
    const profile = mk('custom');
    const ctrl = warpLib.createController({
      command: env.command, sleep, request: env.request, now: env.now, profile,
      ipOptions: { ipMethod: 'custom', ipCommand: 'meu-rotador --next', ipRestore: 'restaurar-rede' },
      runCommand: async (line, timeout) => { ran.push([line, timeout]); if (line === 'meu-rotador --next') env.setIp('104.28.197.61'); return ''; }
    });
    const st = await ctrl.status();
    const r = await ctrl.rotate();
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'warp-burned.json'), 'utf8'));
    warpChecks.customOk = st.Mode === 'custom' && st.Method === 'custom'
      && r.Reason === 'ok' && r.Method === 'custom' && r.Mode === 'custom' && r.Strategy === 'custom' && r.Address === '104.28.197.61' && r.PreviousAddress === '104.28.197.60' && r.Changed === true && r.Message === 'IP novo verificado'
      && ran.length === 2 && ran[0][0] === 'meu-rotador --next' && ran[0][1] === 120000 && ran[1][0] === 'restaurar-rede' && ran[1][1] === 60000
      && saved.lastAddress === '104.28.197.61' && saved.seen.some(s => s.ip === '104.28.197.61' && s.reason === 'ok');
  }
  // 11) Comando proprio: sem comando, comando que falha, comando que nao muda o IP e sem rede.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.70' });
    const profile = mk('custom-err');
    const base = { command: env.command, sleep, request: env.request, now: env.now, profile };
    const none = await warpLib.createController({ ...base, ipOptions: { ipMethod: 'custom', ipCommand: '', ipRestore: '' } }).rotate();
    const failed = await warpLib.createController({ ...base, ipOptions: { ipMethod: 'custom', ipCommand: 'falha' }, runCommand: async () => { throw Error('saiu 1'); } }).rotate();
    const unchanged = await warpLib.createController({
      ...base, sleep: async () => { env.advance(700); }, ipOptions: { ipMethod: 'custom', ipCommand: 'noop' }, runCommand: async () => ''
    }).rotate();
    const offline = await warpLib.createController({
      ...base, sleep: async () => { env.advance(700); }, ipOptions: { ipMethod: 'custom', ipCommand: 'noop' }, runCommand: async () => '',
      request: async () => { throw Error('offline'); }
    }).rotate();
    warpChecks.customErrors = none.Reason === 'no-command' && none.Attempts === 0 && none.Changed === false && /Nenhum comando/.test(none.Message)
      && failed.Reason === 'command-failed' && failed.Attempts === 1 && /saiu 1/.test(failed.Message)
      && unchanged.Reason === 'unchanged' && unchanged.Attempts === 1 && unchanged.Changed === false && unchanged.Address === '104.28.197.70' && /mesmo/.test(unchanged.Message)
      && offline.Reason === 'network' && offline.Address === '' && /não confirmou/.test(offline.Message);
  }
  // 12) Internet normal no metodo por comando: roda ipRestore; sem ipRestore, explica o que falta.
  {
    const env = makeWarpEnv({ initialIp: '104.28.197.80' });
    const ran = [];
    const profile = mk('custom-sys');
    const ctrl = warpLib.createController({
      command: env.command, sleep, request: env.request, now: env.now, profile,
      ipOptions: { ipMethod: 'custom', ipCommand: 'rot', ipRestore: 'restaurar-rede' },
      runCommand: async (line, timeout) => { ran.push([line, timeout]); }
    });
    const r = await ctrl.useSystem();
    const noRestore = await warpLib.createController({ command: env.command, sleep, request: env.request, now: env.now, profile: mk('custom-sys2'), ipOptions: { ipMethod: 'custom', ipCommand: 'rot', ipRestore: '' } }).useSystem();
    warpChecks.customSystem = r.Mode === 'system' && r.Method === 'custom' && r.Connected === false && r.Reason === 'ok' && r.Message === 'Internet normal restaurada pelo comando configurado.'
      && ran.length === 1 && ran[0][0] === 'restaurar-rede' && ran[0][1] === 120000
      && noRestore.Reason === 'no-command' && noRestore.Mode === 'system' && /restauração/.test(noRestore.Message);
  }
  const networkLib = require(path.join(runtime, 'network.cjs'));
  warpChecks.exports = !('formatDuration' in warpLib) && typeof warpLib.createController === 'function' && typeof warpLib.defaultProbe === 'function' && typeof warpLib.readCredential === 'function' && typeof warpLib.rotate === 'function' && typeof warpLib.status === 'function' && typeof warpLib.useSystem === 'function' && typeof warpLib.trace === 'function'
    && typeof warpLib.runShell === 'function' && Array.isArray(warpLib.IP_METHODS) && warpLib.IP_METHODS.join(',') === 'warp,custom'
    && typeof networkLib.prepare === 'function' && typeof networkLib.rotate === 'function' && typeof networkLib.status === 'function' && typeof networkLib.useSystem === 'function' && typeof networkLib.configure === 'function' && typeof networkLib.readIpOptions === 'function'
    && warpLib.PROBE_MODEL === 'deepseek-v4.1-flash-free' && warpLib.GATEWAY_URL === 'https://opencode.ai/inference/openai/v1/chat/completions' && Array.isArray(warpLib.ROTATION_ENDPOINTS) && warpLib.ROTATION_ENDPOINTS.length >= 7;
  return warpChecks;
}

async function gatewayTests() {
  const out = {};
  const gateway = require(path.join(runtime, 'gateway.cjs'));
  const http = require('node:http');
  out.configDefault = JSON.stringify(gateway.normalizeConfig(null)) === JSON.stringify({ enabled: false, port: 4199 });
  out.configInvalid = gateway.normalizeConfig({ enabled: true, port: 80 }).port === 4199
    && gateway.normalizeConfig({ enabled: 'yes', port: 5000 }).enabled === false
    && gateway.normalizeConfig({ enabled: true, port: 65535 }).enabled === true;
  const catalog = [
    { id: 'deepseek-x', modelID: 'deepseek-x', providerID: 'opencode', type: 'chat', enabled: true, name: 'DeepSeek X', variants: [{ id: 'low' }, { id: 'high' }] },
    { id: 'alpha', modelID: 'alpha', providerID: 'vendor', type: 'chat', variants: [] },
    { id: 'off', modelID: 'off', providerID: 'opencode', type: 'chat', enabled: false },
    { id: 'embed', modelID: 'embed', providerID: 'opencode', type: 'embedding' }
  ];
  const chats = gateway.chatModels(catalog);
  out.chatModels = chats.length === 2 && chats[0].id === 'deepseek-x' && chats[1].id === 'alpha';
  const resolved = gateway.resolveModel(chats, 'opencode/deepseek-x');
  out.resolveDefaultVariant = resolved.ref.id === 'deepseek-x' && resolved.ref.providerID === 'opencode' && resolved.ref.variant === 'low' && resolved.id === 'opencode/deepseek-x';
  const explicit = gateway.resolveModel(chats, 'opencode/deepseek-x:high');
  out.resolveExplicitVariant = explicit.ref.variant === 'high' && explicit.variant === 'high';
  const bare = gateway.resolveModel(chats, 'deepseek-x');
  out.resolveBare = bare.id === 'opencode/deepseek-x' && bare.ref.variant === 'low';
  let unknown = false;
  try { gateway.resolveModel(chats, 'nope/model'); } catch (error) { unknown = error.status === 404 && error.code === 'model_not_found'; }
  out.resolveUnknown = unknown;
  let badVariant = false;
  try { gateway.resolveModel(chats, 'opencode/deepseek-x:ultra'); } catch (error) { badVariant = error.status === 404 && error.code === 'model_not_found'; }
  out.resolveBadVariant = badVariant;
  out.buildPromptSingle = gateway.buildPrompt([{ role: 'user', content: 'oi' }]) === 'oi';
  const multi = gateway.buildPrompt([{ role: 'system', content: 'seja breve' }, { role: 'user', content: 'oi' }, { role: 'assistant', content: 'olá' }, { role: 'user', content: 'tudo bem?' }]);
  out.buildPromptMulti = multi === 'System: seja breve\n\nUser: oi\n\nAssistant: olá\n\nUser: tudo bem?\n\nAssistant:';
  const parsed = gateway.parseMessages({ messages: [{ role: 'developer', content: 'x' }, { role: 'user', content: [{ type: 'text', text: 'a' }, { type: 'image_url', image_url: {} }, { type: 'text', text: 'b' }] }] });
  out.parseMessages = parsed.length === 2 && parsed[0].role === 'system' && parsed[1].content === 'ab';
  let emptyMessages = false;
  try { gateway.parseMessages({ messages: [] }); } catch (error) { emptyMessages = error.status === 400 && error.code === 'invalid_messages'; }
  out.parseMessagesEmpty = emptyMessages;
  const freePort = () => new Promise((resolve, reject) => {
    const probe = http.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => { const p = probe.address().port; probe.close(() => resolve(p)); });
  });
  const port = await freePort();
  const calls = [];
  let mode = 'ok';
  const fakeRequest = async (method, route, body) => {
    calls.push({ method, route, body });
    if (route === '/api/model') return { status: 200, data: { location: {}, data: catalog } };
    if (route === '/api/experimental/generate/text') {
      if (mode === 'rate') return { status: 502, data: { _tag: 'ProviderRequestError', providerID: 'opencode', reason: 'rate_limit', message: 'Free usage limit reached', status: 429 } };
      if (mode === 'model') return { status: 404, data: { _tag: 'ModelNotFoundError', message: 'Model not found' } };
      if (mode === 'offline') return { status: 0, data: { message: 'serviço fora' } };
      return { status: 200, data: { data: { text: 'resposta: ' + body.prompt.slice(0, 24) } } };
    }
    return { status: 404, data: { message: 'sem rota' } };
  };
  let stored = null;
  const gw = gateway.createGateway({ request: fakeRequest, loadConfig: () => ({ enabled: false, port }), storeConfig: value => { stored = value; } });
  const base = 'http://127.0.0.1:' + port;
  const AUTH = { Authorization: 'Bearer archive-local' };
  const call = async (method, route, body, headers) => {
    const response = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json', ...AUTH, ...(headers || {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const text = await response.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { status: response.status, text, json, contentType: response.headers.get('content-type') || '', acao: response.headers.get('access-control-allow-origin') || '' };
  };
  try {
    await gw.configure({ enabled: true });
    out.configureStart = stored && stored.enabled === true && stored.port === port && gw.status().running === true && gw.status().baseURL === 'http://127.0.0.1:' + port + '/v1' && gw.status().apiKey === 'archive-local';
    const health = await call('GET', '/health');
    out.health = health.status === 200 && health.json && health.json.ok === true;
    const options = await fetch(base + '/v1/models', { method: 'OPTIONS' });
    out.noCors = options.status === 204 && !options.headers.get('access-control-allow-origin');
    const noAuth = await fetch(base + '/v1/models');
    const noAuthJson = await noAuth.json();
    out.authRequired = noAuth.status === 401 && noAuthJson.error.code === 'invalid_api_key' && !noAuth.headers.get('access-control-allow-origin');
    const wrongAuth = await fetch(base + '/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer nope' }, body: JSON.stringify({ model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'oi' }] }) });
    out.wrongKey = wrongAuth.status === 401;
    const http = require('node:http');
    const badHost = await new Promise(resolve => {
      const req = http.request({ host: '127.0.0.1', port, path: '/v1/models', method: 'GET', headers: { Host: 'evil.example:' + port, ...AUTH } }, res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => { let body = null; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch {} resolve({ status: res.statusCode, body }); });
      });
      req.on('error', () => resolve({ status: 0 }));
      req.end();
    });
    out.hostChecked = badHost.status === 403 && badHost.body && badHost.body.error.code === 'forbidden_host';
    const models = await call('GET', '/v1/models');
    out.models = models.status === 200 && models.json && models.json.object === 'list' && models.json.data.length === 2
      && models.json.data[0].id === 'opencode/deepseek-x' && models.json.data[0].owned_by === 'opencode' && models.json.data[0].object === 'model'
      && models.json.data[1].id === 'vendor/alpha';
    const chat = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'diga oi' }] });
    const lastGenerate = calls.filter(item => item.route === '/api/experimental/generate/text').pop();
    out.chat = chat.status === 200 && chat.json && chat.json.object === 'chat.completion' && chat.json.model === 'opencode/deepseek-x'
      && chat.json.choices[0].message.role === 'assistant' && chat.json.choices[0].message.content === 'resposta: diga oi' && chat.json.choices[0].finish_reason === 'stop'
      && chat.json.id.startsWith('chatcmpl-') && lastGenerate && lastGenerate.body.prompt === 'diga oi'
      && lastGenerate.body.model.id === 'deepseek-x' && lastGenerate.body.model.providerID === 'opencode' && lastGenerate.body.model.variant === 'low';
    const chatMulti = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x:high', messages: [{ role: 'system', content: 'seja breve' }, { role: 'user', content: 'oi' }] });
    const multiGenerate = calls.filter(item => item.route === '/api/experimental/generate/text').pop();
    out.chatMulti = chatMulti.status === 200 && multiGenerate.body.prompt === 'System: seja breve\n\nUser: oi\n\nAssistant:' && multiGenerate.body.model.variant === 'high';
    const streamed = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', stream: true, messages: [{ role: 'user', content: 'diga oi' }] });
    out.chatStream = streamed.status === 200 && streamed.contentType.startsWith('text/event-stream')
      && streamed.text.includes('"object":"chat.completion.chunk"') && streamed.text.includes('"content":"resposta: diga oi"')
      && streamed.text.includes('"finish_reason":"stop"') && streamed.text.includes('data: [DONE]');
    const legacy = await call('POST', '/v1/completions', { model: 'alpha', prompt: 'abc' });
    out.completion = legacy.status === 200 && legacy.json && legacy.json.object === 'text_completion' && legacy.json.model === 'vendor/alpha'
      && legacy.json.choices[0].text === 'resposta: abc' && legacy.json.choices[0].finish_reason === 'stop';
    const missing = await call('POST', '/v1/chat/completions', { model: 'nope/model', messages: [{ role: 'user', content: 'oi' }] });
    out.unknownModel = missing.status === 404 && missing.json && missing.json.error.code === 'model_not_found' && missing.json.error.type === 'invalid_request_error';
    const noMessages = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', messages: [] });
    out.invalidMessages = noMessages.status === 400 && noMessages.json.error.code === 'invalid_messages';
    const rawBad = await fetch(base + '/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', ...AUTH }, body: '{' });
    const rawBadJson = await rawBad.json();
    out.invalidJson = rawBad.status === 400 && rawBadJson.error.code === 'invalid_json';
    const wrongMethod = await call('GET', '/v1/chat/completions');
    out.method = wrongMethod.status === 405 && wrongMethod.json.error.code === 'method_not_allowed';
    const notFound = await call('GET', '/v1/nada');
    out.notFound = notFound.status === 404 && notFound.json.error.code === 'not_found';
    mode = 'rate';
    const limited = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'oi' }] });
    out.rateLimit = limited.status === 429 && limited.json.error.code === 'rate_limit_exceeded' && limited.json.error.type === 'rate_limit_error' && /Free usage limit/.test(limited.json.error.message);
    mode = 'model';
    const gone = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'oi' }] });
    out.providerModelGone = gone.status === 404 && gone.json.error.code === 'model_not_found';
    mode = 'offline';
    const offline = await call('POST', '/v1/chat/completions', { model: 'opencode/deepseek-x', messages: [{ role: 'user', content: 'oi' }] });
    out.offline = offline.status === 503 && offline.json.error.code === 'service_unavailable';
    mode = 'ok';
    let badPort = false;
    try { await gw.configure({ port: 80 }); } catch (error) { badPort = error.status === 400 && error.code === 'invalid_port'; }
    out.invalidPort = badPort && gw.status().port === port;
    const disabled = await gw.configure({ enabled: false });
    out.configureStop = disabled.running === false && stored.enabled === false && disabled.enabled === false;
    let refused = false;
    try { await fetch(base + '/health'); } catch { refused = true; }
    out.stopped = refused;
  } finally {
    try { await gw.stop(); } catch {}
  }
  const busy = http.createServer((req, res) => { res.writeHead(200); res.end('busy'); });
  const busyPort = await new Promise((resolve, reject) => { busy.once('error', reject); busy.listen(0, '127.0.0.1', () => resolve(busy.address().port)); });
  try {
    const gw2 = gateway.createGateway({ request: fakeRequest, loadConfig: () => ({ enabled: false, port: busyPort }), storeConfig: () => {} });
    const status = await gw2.configure({ enabled: true });
    out.portInUse = status.running === false && /já está em uso/.test(status.listenError) && status.enabled === true;
    await gw2.configure({ enabled: false });
  } finally {
    await new Promise(resolve => busy.close(() => resolve()));
  }
  return out;
}

(async () => {
  try { checks.torRotate = await torRotatePromise; } catch { checks.torRotate = false; }
  let warpChecks = {};
  let warpError = null;
  try { warpChecks = await warpTests(); }
  catch (error) { warpError = String(error?.stack || error); }
  for (const [name, value] of Object.entries(warpChecks)) checks['warp.' + name] = !!value;
  if (warpError) checks.warpRuntime = false;
  let gatewayChecks = {};
  let gatewayError = null;
  try { gatewayChecks = await gatewayTests(); }
  catch (error) { gatewayError = String(error?.stack || error); }
  for (const [name, value] of Object.entries(gatewayChecks)) checks['gateway.' + name] = !!value;
  if (gatewayError) checks.gatewayRuntime = false;
  console.log(JSON.stringify({ tmp, checks, warpError, gatewayError, speechSample: speechResult.text ? String(speechResult.text).slice(0, 120) : null, speechMs: speechResult.ms || null, routerSample: routerText.split(/\r?\n/).slice(0, 4), crackRouterSample: crackRouterText.split(/\r?\n/).slice(0, 4), mcpStderr: (mcpRun.stderr || '').trim().slice(0, 200), skwStderr: (skwRun.stderr || '').trim().slice(0, 300), speechStderr: (speechRun.stderr || '').trim().slice(0, 200) }, null, 2));
  let failed = 0;
  for (const [name, value] of Object.entries(checks)) {
    if (value === false || value === 0) { console.error('FALHOU: ' + name); failed++; }
  }
  if (failed) process.exitCode = 1;
  fs.rmSync(tmp, { recursive: true, force: true });
})();
