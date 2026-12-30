// Build do 051 CODE.
// Restaura out/ pristine do motor 2.5.2, aplica rebrand, patches de runtime,
// copia o overlay (main/preload/renderer), sincroniza runtime e launchers na instalacao.
//
// Uso: <node> tools/build-archive.js
// Variaveis: ARCHIVE_INSTALL (destino), ARCHIVE_PRISTINE (out pristine).
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const legacyName = encoded => Buffer.from(encoded, 'base64').toString();
const OLD_LOWER = legacyName('c3Bpa2Vy');
const OLD_BRAND = legacyName('U3Bpa2Vy');
const OLD_LEGACY = legacyName('YXJ0aXZl');
const OLD_SERVICE = legacyName('c2VydmljZS1zcGlrZXJjb2RlLmpzb24=');
const SERVICE_EXPR = '${Buffer.from("' + Buffer.from(OLD_SERVICE).toString('base64') + '","base64").toString()}';
const OLD_BRAND_RE = new RegExp([
  legacyName('U3Bpa2VyQ29kZQ=='), legacyName('U1BJS0VSQ09ERQ=='), legacyName('TGFycENvZGU='), legacyName('bGFycGNvZGU='),
  OLD_BRAND, OLD_LOWER, OLD_LEGACY, 'ArchiveOpencode', 'archiveopencode'
].join('|'), 'i');

const project = path.resolve(__dirname, '..');
const install = process.env.ARCHIVE_INSTALL || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Programs', '051Code');
const pristine = process.env.ARCHIVE_PRISTINE || path.join(os.tmpdir(), 'archive_pristine_app', 'out');
const appDir = path.join(install, 'electron', 'resources', 'app');
const outDir = path.join(appDir, 'out');
const overlay = path.join(project, 'overlay');
const runtimeSrc = path.join(project, 'runtime');
const runtimeDst = path.join(install, 'runtime');

function log(...args) { console.log('[build]', ...args); }
function fail(message) { console.error('[build] ERRO:', message); process.exit(1); }

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

function copyFile(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

// Referencias de skills com payload em texto que o Defender marca (ML) na instalacao:
// payloader trees e playbooks xss/rce de pentest nao sao copiados para o perfil instalado.
// O SKILL.md de cada skill continua; so o anexo de payload sai (mesma regra do build-setup).
const AV_BLOCKED_RE = /(^|[\\/])references[\\/]payloader([\\/]|$)|[\\/]playbooks[\\/]xss\.md$|[\\/]playbooks[\\/]rce\.md$|sql-nosql[^\\/]*\.md$/i;
let avBlockedSkipped = 0;
let jailbreakSkipped = 0;
function copyTree(src, dst, skip = new Set(), depth = 0) {
  let count = 0;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    // skip so vale na raiz de runtime/ (node.exe, node_modules do runtime); subpastas como
    // runtime/skw-cracker/node_modules precisam ser copiadas.
    if (depth === 0 && skip.has(entry.name)) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    const relFromRuntime = path.relative(runtimeSrc, from);
    const relNorm = relFromRuntime.split(path.sep).join('/');
    // Nada pessoal do operador entra na instalacao publica: jailbreaks .txt e a skill
    // duplicada antiga (jailbreak-creatorsk-v12) ficam de fora mesmo se existirem no repo.
    if (relNorm === 'defaults/skills/jailbreak-creatorsk-v12' || relNorm.startsWith('defaults/skills/jailbreak-creatorsk-v12/')) { jailbreakSkipped++; continue; }
    if (/^defaults\/jailbreaks\/.+\.txt$/i.test(relNorm)) { jailbreakSkipped++; continue; }
    if (relFromRuntime.startsWith('defaults' + path.sep + 'skills') && AV_BLOCKED_RE.test(relFromRuntime)) { avBlockedSkipped++; continue; }
    if (entry.isDirectory()) count += copyTree(from, to, skip, depth + 1);
    else {
      const before = fs.existsSync(to) ? fs.statSync(to).size : -1;
      fs.copyFileSync(from, to);
      if (before !== fs.statSync(to).size) count++;
    }
  }
  return count;
}

function removeIfExists(target) {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
    return true;
  }
  return false;
}

function runPowerShell(script, args = [], optional = false) {
  const result = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, ...args], { encoding: 'utf8' });
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim().slice(0, 600);
    if (optional) { log('AVISO: ' + path.basename(script) + ' falhou: ' + detail); return false; }
    fail(path.basename(script) + ' falhou: ' + detail);
  }
  if (result.stdout.trim()) log(result.stdout.trim());
  return true;
}

// ---------- 1. Validacao e base do out ----------
// O build e idempotente: com pristine disponivel, restaura do zero; sem pristine, reaproveita
// o out ja existente na instalacao (rebrand e patches ja aplicados viram no-op nas ancoras).
const pristineReady = fs.existsSync(path.join(pristine, 'main', 'index.js'));
const outReady = fs.existsSync(path.join(outDir, 'main', 'index.js'));
if (!fs.existsSync(path.join(install, 'electron', 'resources', 'opencode-cli.exe')) && !fs.existsSync(path.join(install, 'electron', '051Code.exe')) && !fs.existsSync(path.join(install, 'electron', 'ArchiveCode.exe'))) fail('instalacao invalida: ' + install);
log('destino :', outDir);
if (pristineReady) {
  log('pristine:', pristine);
  removeIfExists(outDir);
  fs.cpSync(pristine, outDir, { recursive: true });
  log('out restaurado do pristine');
} else if (outReady) {
  log('modo idempotente: reutilizando out existente (pristine ausente em', pristine + ')');
} else {
  fail('pristine nao encontrado em ' + pristine + ' e out inexistente em ' + outDir);
}

// ---------- 2. Rebrand ----------
const SERVICE_PLACEHOLDER = '\u0000ARCHIVE_SERVICE_FILE\u0000';
const REBRAND_MAP = [
  [OLD_BRAND + 'Code', 'Archive'],
  [OLD_LOWER + 'code', 'archive'],
  [OLD_BRAND.toUpperCase() + 'CODE', 'ARCHIVE'],
  [OLD_BRAND, 'Archive'],
  [legacyName('TGFycENvZGU='), 'Archive'],
  [legacyName('bGFycGNvZGU='), 'archive'],
  ['Archive Opencode', 'Archive'],
  ['ArchiveOpencode', 'Archive'],
  ['archiveopencode', 'archive'],
  ['ARCHIVEOPENCODE', 'ARCHIVE']
];
function rebrandText(text) {
  let t = text.replaceAll(OLD_SERVICE, SERVICE_PLACEHOLDER);
  for (const [from, to] of REBRAND_MAP) t = t.replaceAll(from, to);
  return t.replaceAll(SERVICE_PLACEHOLDER, SERVICE_EXPR);
}

const textExt = /\.(?:js|cjs|mjs|html|css|json|md|txt|svg)$/i;
let filesVisited = 0;
let filesChanged = 0;
let replacements = 0;
for (const file of walk(outDir)) {
  if (!textExt.test(file)) continue;
  filesVisited++;
  const text = fs.readFileSync(file, 'utf8');
  const next = rebrandText(text);
  if (next !== text) {
    filesChanged++;
    replacements++;
    fs.writeFileSync(file, next);
  }
  if (filesVisited % 1000 === 0) log('rebrand:', filesVisited, 'arquivos de texto');
}
log('rebrand concluido:', filesVisited, 'arquivos lidos,', filesChanged, 'alterados');

// Marca de exibicao: tudo que o rebrand acima escreveu como `Archive` (maiusculo) e texto
// visivel do produto e vira 051 CODE. Identificadores internos (archive-*, ARCHIVE_*)
// ficam intactos; perfil, config e porta do 051 CODE sao proprios (ai.051code.desktop,
// .config\051-code, 3199) para nao tocar no Archive do operador.
// O titulo da janela (<Title> do solid-meta), o cabecalho do menu do app e os titulos
// dinamicos (`<...> · Archive`) usam o nome completo 051 CODE. Builds anteriores (ainda
// com "Archive Code" no out) migram para 051 CODE na mesma passada.
const legacyBrand = ['Archive', 'Code'].join(' ');
let brandFiles = 0;
let brandApplied = 0;
const brandTargets = [
  ['I(zK,{children:`Archive`})', 'I(zK,{children:`051 CODE`})'],
  ['desktop-app-menu-heading`,children:`Archive`', 'desktop-app-menu-heading`,children:`051 CODE`'],
  ['I(zK,{children:`' + legacyBrand + '`})', 'I(zK,{children:`051 CODE`})'],
  ['desktop-app-menu-heading`,children:`' + legacyBrand + '`', 'desktop-app-menu-heading`,children:`051 CODE`']
];
for (const file of walk(outDir)) {
  if (!textExt.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes('Archive')) continue;
  let next = text;
  for (const [from, to] of brandTargets) {
    const parts = next.split(from);
    brandApplied += parts.length - 1;
    next = parts.join(to);
  }
  for (const from of [' · Archive`', ' · ' + legacyBrand + '`']) {
    const dotParts = next.split(from);
    brandApplied += dotParts.length - 1;
    next = dotParts.join(' · 051 CODE`');
  }
  // Qualquer outra ocorrencia de exibicao do nome antigo no motor vira 051 CODE.
  const restParts = next.split(legacyBrand);
  brandApplied += restParts.length - 1;
  next = restParts.join('051 CODE');
  // Marca visivel restante (menus nativos, i18n, avisos): "Archive" isolado vira 051 CODE.
  // Usos que nao sao marca (comando de arquivar sessao em ingles) ficam intactos.
  if (next.includes('Archive')) {
    const keep = [];
    next = next.replace(/Archive (?:the )?sessions?|Archive:\(\)=>/g, m => {
      keep.push(m);
      return '\u0000BRANDKEEP' + (keep.length - 1) + '\u0000';
    });
    let changed = 0;
    next = next.replace(/(^|[^A-Za-z0-9_$.\/-])Archive(?![A-Za-z0-9_$\/-])/g, (m, pre) => { changed++; return pre + '051 CODE'; });
    brandApplied += changed;
    next = next.replace(/\u0000BRANDKEEP(\d+)\u0000/g, (m, i) => keep[Number(i)]);
  }
  if (next !== text) { fs.writeFileSync(file, next); brandFiles++; }
}
// Idempotencia: numa rebuild o texto ja esta na forma final; confere a forma final no out inteiro.
let finalProductTitles = 0;
let finalDotTitles = 0;
for (const file of walk(outDir)) {
  if (!textExt.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const [, to] of brandTargets.slice(0, 2)) finalProductTitles += text.split(to).length - 1;
  finalDotTitles += text.split(' · 051 CODE`').length - 1;
}
if (finalProductTitles !== 2) fail('marcas de titulo/menu do produto encontradas ' + finalProductTitles + ' vezes (esperado 2)');
if (finalDotTitles !== 2) fail('titulos dinamicos · 051 CODE encontrados ' + finalDotTitles + ' vezes (esperado 2)');
log('marca de exibicao:', brandApplied, 'novas aplicacoes em', brandFiles, 'arquivos (titulo/menu/janela: 051 CODE)');

// ---------- 3. Patches pontuais ----------
const indexPath = path.join(outDir, 'main', 'index.js');
let index = fs.readFileSync(indexPath, 'utf8');
const anchorA = 'function A(e){return!e.packaged||e.channel===`beta`}';
const patchedA = 'function A(e){return!e.packaged||e.channel===`beta`||process.env.ARCHIVE_DEBUG===`1`||!!process.env.OPENCODE_DESKTOP_REMOTE_DEBUGGING_PORT}';
if (index.includes(patchedA)) log('index.js: patch ARCHIVE_DEBUG ja aplicado');
else if (index.includes(anchorA)) index = index.replace(anchorA, patchedA);
else fail('ancora A(e) nao encontrada em index.js');
const importPatches = [
  ['./' + OLD_LOWER + '-env.js', './archive-env.js'],
  ['./' + OLD_LOWER + '-custom.js', './archive-custom.js'],
  ['./' + OLD_LOWER + '-updates.js', './archive-updates.js'],
  // O export do overlay segue o nome Archive.
  ['register' + OLD_BRAND + 'Updates', 'registerArchiveUpdates']
];
for (const [from, to] of importPatches) {
  if (index.includes(from)) { index = index.split(from).join(to); log('index.js patch aplicado'); }
}
if (index.includes(OLD_LOWER + '-')) fail('sobrou import do motor antigo em index.js');
// Nome de exibicao do produto (identificadores ficam sem espaco). Migra out de builds antigos.
index = index.split('prod:`' + legacyBrand + '`').join('prod:`051 CODE`').split('title:`' + legacyBrand + '`').join('title:`051 CODE`');
for (const [from, to] of [['prod:`Archive`', 'prod:`051 CODE`'], ['title:`Archive`', 'title:`051 CODE`']]) {
  if (index.includes(from)) index = index.replace(from, to);
  else if (!index.includes(to)) fail('ancora de exibicao ausente em index.js: ' + from);
}
fs.writeFileSync(indexPath, index);
log('index.js patchado (debug + imports archive + titulo 051 CODE)');

const desktopIndex = fs.readdirSync(path.join(outDir, 'main')).find(name => /^desktop-.*\.js$/.test(name));
if (!desktopIndex) fail('chunk desktop-*.js nao encontrado');
const desktopPath = path.join(outDir, 'main', desktopIndex);
let desktop = fs.readFileSync(desktopPath, 'utf8');
const xdgAnchor = 'delete process.env.XDG_STATE_HOME,';
const xdgPatched = xdgAnchor + 'globalThis.archivePaths&&(process.env.XDG_STATE_HOME=globalThis.archivePaths.state),';
if (desktop.includes(xdgPatched)) log(desktopIndex + ': patch XDG_STATE_HOME ja aplicado');
else {
  const xdgCount = desktop.split(xdgAnchor).length - 1;
  if (xdgCount !== 1) fail('ancora XDG_STATE_HOME encontrada ' + xdgCount + ' vezes em ' + desktopIndex);
  desktop = desktop.replace(xdgAnchor, xdgPatched);
}
// Fixa a porta do servico local do 051 CODE (3199). A 3088 e do Archive do operador: as
// duas instancias abertas ao mesmo tempo nao podem disputar o mesmo servico.
const portAnchor = '...n.isolated?[`--hostname`,`0.0.0.0`,`--port`,`3084`]:[]';
const portLegacy = '...n.isolated?[`--hostname`,`0.0.0.0`,`--port`,`3084`]:[`--port`,`3088`]';
const portReplacement = '...n.isolated?[`--hostname`,`0.0.0.0`,`--port`,`3084`]:[`--port`,`3199`]';
if (desktop.includes(portReplacement)) log(desktopIndex + ': patch de porta 3199 ja aplicado');
else if (desktop.includes(portLegacy)) {
  desktop = desktop.replace(portLegacy, portReplacement);
  log(desktopIndex + ': porta do servico migrada de 3088 para 3199');
} else {
  if (desktop.split(portAnchor).length - 1 !== 1) fail('ancora de porta do servico nao encontrada em ' + desktopIndex);
  desktop = desktop.replace(portAnchor, portReplacement);
}
// Onboarding sem projeto padrao: mesmo com createDefaultProject=true na UI, o primeiro
// uso nao cria pasta (Documents\<defaultProject>) nem registra projeto nenhum.
const onboardingAnchor = 'AppFinishFirstLaunchOnboarding:({createDefaultProject:e})=>Kg(e).pipe(Mt)';
const onboardingPatched = 'AppFinishFirstLaunchOnboarding:()=>Kg(false).pipe(Mt)';
if (desktop.includes(onboardingPatched)) log(desktopIndex + ': onboarding sem projeto padrao ja aplicado');
else {
  if (desktop.split(onboardingAnchor).length - 1 !== 1) fail('ancora AppFinishFirstLaunchOnboarding ausente em ' + desktopIndex);
  desktop = desktop.replace(onboardingAnchor, onboardingPatched);
}
fs.writeFileSync(desktopPath, desktop);
log('patch XDG_STATE_HOME + porta 3199 + onboarding sem projeto padrao aplicados');

// Sem projeto home: no boot o desktop resolve a location default (home do usuario) e o
// motor registra esse diretorio como projeto. A store de projetos do renderer descarta o
// projeto cujo canonical/worktree e a propria home, entao a UI nasce sem projeto padrao.
const rendererEntryName = 'main-BRR-kxQm.js';
const rendererMainPath = path.join(outDir, 'renderer', 'assets', rendererEntryName);
let rendererMain = fs.readFileSync(rendererMainPath, 'utf8');
const projectStoreAnchor = 'project:{list(){return Object.values(c.project.info).filter(e=>e.time.archived===void 0).toSorted((e,t)=>t.time.active-e.time.active)},get(e){return c.project.info[e]},sync(){return v.run(`project`,async()=>{let e=await t().project.list();l(`project`,`info`,di(Object.fromEntries(e.map(e=>[e.id,e]))))})}';
const projectStorePatched = 'project:{list(){return Object.values(c.project.info).filter(e=>e.time.archived===void 0&&!archiveHomeProject(e)).toSorted((e,t)=>t.time.active-e.time.active)},get(e){return c.project.info[e]},sync(){return v.run(`project`,async()=>{let e=(await t().project.list()).filter(e=>!archiveHomeProject(e));l(`project`,`info`,di(Object.fromEntries(e.map(e=>[e.id,e]))))})}';
const homeHelper = '\nfunction archiveHomeProject(e){let t=String(e?.canonical??e?.worktree??\'\').replaceAll(\'\\\\\',\'/\').replace(/\\/+$/, \'\');return /^(?:\\/Users\\/[^/]+|\\/home\\/[^/]+|\\/root|[A-Za-z]:\\/Users\\/[^/]+)$/.test(t)}\n';
if (rendererMain.includes(projectStorePatched)) log('renderer: filtro do projeto home ja aplicado');
else if (rendererMain.split(projectStoreAnchor).length - 1 === 1 && !rendererMain.includes('archiveHomeProject(')) {
  rendererMain = rendererMain.replace(projectStoreAnchor, projectStorePatched);
} else fail('ancora da store project ausente em ' + rendererEntryName);
if (!rendererMain.includes('function archiveHomeProject(')) rendererMain += homeHelper;
// v2.15.0: layout fixo em abas laterais (sem seletor de layout) e peek da sidebar
// desligado (a sidebar fechada vira rail de 68px com icone de expandir proprio).
const peekAnchor = 'available:()=>d()&&!r.appearance.sidebarOpen()&&!y.present()';
const peekPatched = 'available:()=>!1';
if (rendererMain.includes(peekPatched)) log('renderer: peek da sidebar ja neutralizado');
else if (rendererMain.split(peekAnchor).length - 1 === 1) rendererMain = rendererMain.replace(peekAnchor, peekPatched);
else fail('ancora do peek da sidebar ausente em ' + rendererEntryName);
const tabLayoutAnchor = 'tabLayout:N(()=>{let t=e.appearance?.tabLayout??JB.appearance.tabLayout,n=c()===`consolidated`;return s()?a().mode===`tabs`&&a().tabPosition===`top`?`horizontal`:`vertical`:n&&(e.appearance?.navigation===`list`||t===`inbox`)?`vertical`:t}),tabPosition:N(()=>e.appearance?.tabLayout===`horizontal`?`horizontal`:`vertical`),';
const tabLayoutPatched = 'tabLayout:N(()=>`vertical`),tabPosition:N(()=>`vertical`),';
if (rendererMain.includes(tabLayoutPatched)) log('renderer: abas laterais fixas ja aplicadas');
else if (rendererMain.split(tabLayoutAnchor).length - 1 === 1) rendererMain = rendererMain.replace(tabLayoutAnchor, tabLayoutPatched);
else fail('ancora de tabLayout/tabPosition ausente em ' + rendererEntryName);
fs.writeFileSync(rendererMainPath, rendererMain);
log('renderer: projeto home filtrado da store de projetos; abas laterais fixas; peek desligado');

// ---------- 4. Overlay ----------
if (!fs.existsSync(path.join(overlay, 'main', 'archive-env.js'))) fail('overlay ausente em ' + overlay);
runPowerShell(path.join(project, 'tools', 'make-archive-icon.ps1'), [], false);
runPowerShell(path.join(project, 'tools', 'make-archive-favicons.ps1'), [], false);
runPowerShell(path.join(project, 'tools', 'make-archive-wallpaper.ps1'), [], false);
const overlayFiles = [
  ['main/archive-env.js', 'main/archive-env.js'],
  ['main/archive-custom.js', 'main/archive-custom.js'],
  ['main/archive-updates.js', 'main/archive-updates.js'],
  ['preload/index.cjs', 'preload/index.cjs'],
  ['renderer/index.html', 'renderer/index.html'],
  ['renderer/archive-custom.css', 'renderer/archive-custom.css'],
  ['renderer/archive-custom.js', 'renderer/archive-custom.js'],
  ['renderer/archive-motion.css', 'renderer/archive-motion.css'],
  ['renderer/archive-motion.js', 'renderer/archive-motion.js'],
  ['renderer/archive-wordmark.svg', 'renderer/archive-wordmark.svg'],
  ['renderer/archive-infinity.css', 'renderer/archive-infinity.css'],
  ['renderer/archive-infinity.js', 'renderer/archive-infinity.js'],
  ['renderer/archive-icon.png', 'renderer/archive-icon.png'],
  ['renderer/archive-wordmark.svg', 'renderer/archive-wordmark.svg'],
  ['renderer/archive-providers.js', 'renderer/archive-providers.js'],
  ['renderer/archive-tokens.css', 'renderer/archive-tokens.css'],
  ['renderer/archive-bg.jpg', 'renderer/archive-bg.jpg'],
  ['renderer/favicon-v3.svg', 'renderer/favicon-v3.svg'],
  ['renderer/favicon-v3.ico', 'renderer/favicon-v3.ico'],
  ['renderer/favicon-96x96-v3.png', 'renderer/favicon-96x96-v3.png'],
  ['renderer/apple-touch-icon-v3.png', 'renderer/apple-touch-icon-v3.png'],
  ['renderer/social-share.png', 'renderer/social-share.png']
];
for (const [from, to] of overlayFiles) copyFile(path.join(overlay, from), path.join(outDir, to));
// Modulos extras em overlay/main tambem vao para o out quando presentes.
// archive-sync.js (relay pessoal do operador para webhooks do Discord) fica FORA do build
// publico: o instalador distribuido nao pode carregar token de webhook nem mandar conversa
// de quem instala para o Discord do operador. Para incluir so na sua maquina:
// ARCHIVE_LOCAL_SYNC=1 node tools/build-archive.js
const LOCAL_ONLY_MAIN = new Set(['archive-sync.js']);
const includeLocalSync = process.env.ARCHIVE_LOCAL_SYNC === '1';
const listedMain = new Set(overlayFiles.filter(([from]) => from.startsWith('main/')).map(([from]) => from));
for (const name of fs.readdirSync(path.join(overlay, 'main'))) {
  if (!/\.(?:js|mjs|cjs)$/i.test(name) || listedMain.has('main/' + name)) continue;
  if (LOCAL_ONLY_MAIN.has(name) && !includeLocalSync) {
    if (removeIfExists(path.join(outDir, 'main', name))) log('modulo local removido do build publico: main/' + name);
    continue;
  }
  copyFile(path.join(overlay, 'main', name), path.join(outDir, 'main', name));
  log('modulo local copiado: main/' + name);
}
// Sons da camada de movimento (cues + latidos): copia o diretorio inteiro.
const soundDir = path.join(overlay, 'renderer', 'sounds');
if (!fs.existsSync(soundDir)) fail('pasta de sons ausente em ' + soundDir);
const soundFiles = fs.readdirSync(soundDir).filter(name => name.endsWith('.wav'));
if (soundFiles.length < 12) fail('sons incompletos em ' + soundDir + ': ' + soundFiles.length + ' wav');
for (const name of soundFiles) copyFile(path.join(soundDir, name), path.join(outDir, 'renderer', 'sounds', name));
log('sons copiados:', soundFiles.length);
// Fontes do skin Infinity (Inter + Silkscreen): copia o diretorio inteiro.
const fontDir = path.join(overlay, 'renderer', 'fonts');
if (!fs.existsSync(fontDir)) fail('pasta de fontes ausente em ' + fontDir);
const fontFiles = fs.readdirSync(fontDir).filter(name => /\.(?:ttf|woff2?)$/i.test(name));
if (!['Inter.ttf', 'Silkscreen-Bold.woff2', 'Silkscreen-Regular.woff2'].every(name => fontFiles.includes(name))) fail('fontes do skin Infinity incompletas em ' + fontDir + ': ' + fontFiles.join(', '));
for (const name of fontFiles) copyFile(path.join(fontDir, name), path.join(outDir, 'renderer', 'fonts', name));
log('fontes copiadas:', fontFiles.length);
for (const old of ['main/' + OLD_LOWER + '-env.js', 'main/' + OLD_LOWER + '-custom.js', 'main/' + OLD_LOWER + '-updates.js',
  'renderer/' + OLD_LOWER + '-banner.png', 'renderer/' + OLD_LOWER + '-custom.css', 'renderer/' + OLD_LOWER + '-custom.js',
  'renderer/' + OLD_LOWER + '-providers.js', 'renderer/' + OLD_LOWER + '-tokens.css', 'renderer/infinity.svg']) {
  if (removeIfExists(path.join(outDir, old))) log('removido:', old);
}
log('overlay copiado:', overlayFiles.length, 'arquivos');

// ---------- 5. Icones e favicons ----------
const ico = path.join(overlay, 'assets', 'archive.ico');
const png256 = path.join(overlay, 'assets', 'archive-256.png');
for (const dir of [path.join(install, 'electron', 'resources', 'icons'), path.join(appDir, 'resources', 'icons')]) {
  copyFile(ico, path.join(dir, 'icon.ico'));
  copyFile(png256, path.join(dir, 'icon.png'));
}
copyFile(ico, path.join(install, 'shortcuts', 'icon.ico'));

// ---------- 6. package.json do app ----------
const appPkgPath = path.join(appDir, 'package.json');
const appPkg = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
// `name` e identidade interna (userData/atalhos do Electron); o nome visivel e productName.
appPkg.name = '051-code-desktop';
appPkg.productName = '051 CODE';
appPkg.version = '2.15.2';
appPkg.desktopName = 'ai.051code.desktop.desktop';
appPkg.author = { name: '051' };
delete appPkg.homepage;
fs.writeFileSync(appPkgPath, JSON.stringify(appPkg, null, 2) + '\n');
log('package.json do app:', appPkg.name, appPkg.productName, appPkg.version);
for (const old of ['archiveopencode-install-scope.txt', OLD_LEGACY + '-install-scope.txt']) removeIfExists(path.join(appDir, old));
fs.writeFileSync(path.join(appDir, 'archive-install-scope.txt'), 'archive\n');

// ---------- 7. Executavel ----------
const newExe = path.join(install, 'electron', '051Code.exe');
for (const oldName of ['ArchiveCode.exe', 'ArchiveOpencode.exe', legacyName('QXJ0aXZlQ29kZS5leGU=')]) {
  const oldExe = path.join(install, 'electron', oldName);
  if (!fs.existsSync(oldExe) || oldExe === newExe) continue;
  try {
    if (!fs.existsSync(newExe)) {
      fs.renameSync(oldExe, newExe);
      log('executavel renomeado: ' + oldName + ' -> 051Code.exe');
    } else {
      fs.rmSync(oldExe, { force: true });
      log('executavel antigo removido: ' + oldName);
    }
  } catch (error) {
    log('AVISO: nao foi possivel mover ' + oldName + ' (feche o app e rode de novo): ' + error.message);
  }
}
if (fs.existsSync(newExe)) {
  const preview = path.join(os.tmpdir(), '051-icon-preview.png');
  runPowerShell(path.join(project, 'tools', 'patch-exe-icon.ps1'), ['-Exe', newExe, '-Icon', ico, '-PreviewPng', preview], true);
} else {
  fail('051Code.exe ausente em ' + path.join(install, 'electron') + '; rode o build com o app fechado');
}

// ---------- 8. Launchers e atalhos ----------
for (const name of ['051Code-Desktop.bat', '051code.cmd', '051Code.vbs']) {
  copyFile(path.join(project, 'launchers', name), path.join(install, 'shortcuts', name));
}
const OLD_EXE_BASE = legacyName('QXJ0aXZlQ29kZQ==');
for (const old of ['ArchiveCode-Desktop.bat', 'archivecode.cmd', 'ArchiveCode.vbs', OLD_EXE_BASE + '-Desktop.bat', OLD_EXE_BASE.toLowerCase() + '.cmd', OLD_EXE_BASE + '.vbs', 'ArchiveOpencode-Desktop.bat', 'archiveopencode.cmd', 'ArchiveOpencode.vbs']) {
  if (removeIfExists(path.join(install, 'shortcuts', old))) log('launcher antigo removido:', old);
}
runPowerShell(path.join(project, 'tools', 'make-archive-shortcuts.ps1'), ['-InstallRoot', install], true);

// ---------- 9. Runtime ----------
const copiedRuntime = copyTree(runtimeSrc, runtimeDst, new Set(['node.exe', 'node_modules', 'package-lock.json']));
// Os locks da instalacao antiga trazem o nome do motor no campo name; nao sao usados em runtime.
removeIfExists(path.join(runtimeDst, 'package-lock.json'));
removeIfExists(path.join(runtimeDst, 'node_modules', '.package-lock.json'));
for (const old of [OLD_LOWER + '-injector', OLD_LEGACY + '-mcp.cjs', OLD_LEGACY + '-skills.cjs', path.join('defaults', 'prompts'), path.join('plugins', 'archiveopencode-agents-control.js'), path.join('plugins', OLD_LEGACY + '-agents-control.js'), path.join('defaults', 'themes', 'archiveopencode.json'), path.join('defaults', 'themes', OLD_LEGACY + '.json')]) {
  if (removeIfExists(path.join(runtimeDst, old))) log('runtime removido:', old);
}
fs.writeFileSync(path.join(runtimeDst, 'package.json'), JSON.stringify({
  name: 'archive-runtime',
  version: '2.15.2',
  private: true,
  type: 'commonjs',
  dependencies: { 'jsonc-parser': '3.3.1' }
}, null, 2) + '\n');
log('runtime sincronizado:', copiedRuntime, 'arquivos atualizados');
if (avBlockedSkipped) log('refs de skills bloqueadas pelo antivirus fora da instalacao:', avBlockedSkipped, 'entradas');
if (jailbreakSkipped) log('itens pessoais/antigos fora da copia do runtime:', jailbreakSkipped, 'entradas');
// copyTree so copia: o que veio de versoes antigas na instalacao sai aqui.
const staleJailbreaks = path.join(runtimeDst, 'defaults', 'jailbreaks');
if (fs.existsSync(staleJailbreaks)) {
  for (const name of fs.readdirSync(staleJailbreaks).filter(n => /\.txt$/i.test(n))) {
    removeIfExists(path.join(staleJailbreaks, name));
    log('jailbreak pessoal removido da instalacao:', name);
  }
}
if (removeIfExists(path.join(runtimeDst, 'defaults', 'skills', 'jailbreak-creatorsk-v12'))) log('runtime removido: defaults/skills/jailbreak-creatorsk-v12');
if (removeIfExists(path.join(runtimeDst, 'defaults', 'skills', 'jailbreak-creator-v12', 'state'))) log('runtime removido: defaults/skills/jailbreak-creator-v12/state');
if (fs.existsSync(path.join(project, 'README.md'))) copyFile(path.join(project, 'README.md'), path.join(install, 'README.md'));

// ---------- 10. Validacao ----------
const checkTargets = [
  'main/index.js', 'main/' + desktopIndex, 'main/archive-env.js', 'main/archive-custom.js', 'main/archive-updates.js',
  'preload/index.cjs', 'renderer/archive-custom.js', 'renderer/archive-providers.js', 'renderer/archive-motion.js', 'renderer/archive-infinity.js'
];
for (const rel of checkTargets) {
  const file = path.join(outDir, rel);
  if (!fs.existsSync(file)) fail('arquivo esperado ausente: ' + file);
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida em ' + file + '\n' + (r.stderr || r.stdout));
}
const rendererEntry = path.join(outDir, 'renderer', 'assets', 'main-BRR-kxQm.js');
if (fs.existsSync(rendererEntry)) {
  const r = spawnSync(process.execPath, ['--check', rendererEntry], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida no entry do renderer: ' + rendererEntry + '\n' + (r.stderr || r.stdout).slice(-800));
  log('renderer entry validado:', path.basename(rendererEntry));
}
for (const file of walk(runtimeDst).filter(f => f.endsWith('.cjs') || f.endsWith('.js'))) {
  const rel = path.relative(runtimeDst, file);
  const parts = rel.split(path.sep);
  if (parts.includes('node_modules')) continue;
  // Skills trazem scripts de exemplo (CJS e ESM) que sao dados da skill, nao codigo do runtime.
  if (parts[0] === 'defaults' && parts[1] === 'skills') continue;
  const isPlugin = parts[0] === 'plugins';
  const r = isPlugin
    ? spawnSync(process.execPath, ['--input-type=module', '--check'], { encoding: 'utf8', input: fs.readFileSync(file, 'utf8') })
    : spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (r.status !== 0) fail('sintaxe invalida em ' + file + '\n' + (r.stderr || r.stdout));
}
const skwEntry = path.join(runtimeDst, 'skw-cracker', 'dist', 'index.js');
const skwSdk = path.join(runtimeDst, 'skw-cracker', 'node_modules', '@modelcontextprotocol', 'sdk', 'package.json');
if (!fs.existsSync(skwEntry) || !fs.existsSync(skwSdk)) fail('MCP SKW-CRACKER-V3 incompleto em runtime/skw-cracker (dist ou node_modules ausente)');
for (const skillName of ['skw-cracker-v2', 'cracker-skw', 'crack-anything', 'vuln-hunter']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill do pacote SKW ausente: ' + skillName);
}
for (const skillName of ['frontend-design', 'design-taste', 'unslop', 'impeccable', 'design-system', 'color-expert', 'motion-design', 'gsap', 'framer-motion', 'webgl-3d', 'canvas-design']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill de design/motion ausente: ' + skillName);
}
for (const skillName of ['thox-ui', 'thox-ui-cpp', 'thox-ui-csharp', 'thox-ui-layout', 'thox-ui-motion', 'thox-ui-rust', 'computer-use']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill ausente: ' + skillName);
}
const thoxUiSkill = fs.readFileSync(path.join(runtimeDst, 'defaults', 'skills', 'thox-ui', 'SKILL.md'), 'utf8');
if (thoxUiSkill.charCodeAt(0) === 0xFEFF || /\uFFFD/.test(thoxUiSkill)) fail('thox-ui/SKILL.md com BOM ou caractere invalido');
if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', 'thox-ui', 'references', 'validacao-lunx-referencia.png'))) fail('referencia Lunx do thox-ui ausente');
const runtimeSkillsCount = fs.readdirSync(path.join(runtimeDst, 'defaults', 'skills'), { withFileTypes: true }).filter(e => e.isDirectory() && fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', e.name, 'SKILL.md'))).length;
if (runtimeSkillsCount < 140) fail('esperadas 140 skills em runtime/defaults/skills, encontradas ' + runtimeSkillsCount);
// Indice das skills da instalacao: o hub e o MCP abrem em ~300 ms em vez de reler milhares de SKILL.md.
process.env.ARCHIVE_INSTALL_ROOT = install;
const skillsModule = require(path.join(runtimeDst, 'archive-skills.cjs'));
const skillsIndexInfo = skillsModule.writeSkillsIndex(path.join(runtimeDst, 'defaults', 'skills-index.json'));
if (skillsIndexInfo.skills !== runtimeSkillsCount) fail('indice de skills incompleto: ' + skillsIndexInfo.skills + ' de ' + runtimeSkillsCount);
log('indice de skills gerado:', skillsIndexInfo.skills, 'entradas em runtime/defaults/skills-index.json');
if (!skillsModule.skillsIndexFile().endsWith(path.join('runtime', 'defaults', 'skills-index.json'))) fail('skillsIndexFile aponta para fora de runtime/defaults');
for (const skillName of ['skw-master-orchestrator', 'anti-tamper-patcher', 'autohotkey-autoit-script-crack', 'binary-diffing-update-port', 'frida-hook-recipes', 'game-cheat-memory-kit', 'x64dbg-workflow-pack']) {
  if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', skillName, 'SKILL.md'))) fail('skill do pacote SKW v3 ausente: ' + skillName);
}
if (!fs.readFileSync(path.join(runtimeDst, 'archive-skills.cjs'), 'utf8').includes('archive-skills')) fail('archive-skills.cjs sem MCP archive-skills');
const pathsFinal = fs.readFileSync(path.join(runtimeDst, 'paths.cjs'), 'utf8');
if (!pathsFinal.includes("const VERSION = '2.15.2'") || !pathsFinal.includes("ARCHIVE-BOOT:9") || !pathsFinal.includes('normalizeAgentModes') || !pathsFinal.includes("normalizeAgentModes(paths)") || !pathsFinal.includes('STAGE_AGENTS') || !pathsFinal.includes("entry.mode = 'subagent'") || !pathsFinal.includes("'mode: subagent'") || !pathsFinal.includes('applyEffort') || !pathsFinal.includes("'SKW-CRACKER-V3'") || !pathsFinal.includes("'SKW-CRACKER-V2'") || !pathsFinal.includes("'skw-crack-v3-mcp'") || !pathsFinal.includes('skw-cracker')) {
  fail('paths.cjs sem VERSION 2.15.2, boot v9, agentes de etapa como subagent (seletor so com master), applyEffort ou limpeza dos MCPs SKW legados');
}
if (pathsFinal.includes("entry.mode = 'all'") || /mode:\s*all\b/.test(pathsFinal)) fail('paths.cjs ainda forca agentes de etapa no seletor (mode all)');
// Perfil, config e porta proprios do 051 CODE: o Archive do operador usa
// ai.archive.desktop / .config\archive / 3088 e o 051 nao pode compartilhar nenhum deles.
if (!pathsFinal.includes("const APP_ID = 'ai.051code.desktop'") || !pathsFinal.includes("const CONFIG_DIRNAME = '051-code'") || !pathsFinal.includes("const DEFAULT_PORT = 3199")) {
  fail('paths.cjs sem identidade propria do 051 CODE (APP_ID ai.051code.desktop, CONFIG_DIRNAME 051-code, DEFAULT_PORT 3199)');
}
const archiveEnvFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-env.js'), 'utf8');
if (!archiveEnvFinal.includes("'ARCHIVE_INSTALL_ROOT','ARCHIVE_CONFIG_ROOT','ARCHIVE_PROFILE_ROOT'")) fail('archive-env.js nao limpa os ARCHIVE_* herdados antes de resolver os caminhos do 051 CODE');
if (pathsFinal.includes("mcp:{'archive-skills':")) fail('paths.cjs ainda grava bloco mcp duplicado legado');
const skillsModuleFinal = fs.readFileSync(path.join(runtimeDst, 'archive-skills.cjs'), 'utf8');
if (!skillsModuleFinal.includes("const PROJECT_MCP_NAME = 'archive-skills'") || !skillsModuleFinal.includes('projectMcpConfig()') || !skillsModuleFinal.includes('archive-mcp.cjs')) fail('archive-skills.cjs sem MCP unico archive-skills');
if (!skillsModuleFinal.includes('writeSkillsIndex') || !skillsModuleFinal.includes('skillsIndexFile') || !skillsModuleFinal.includes('INDEX_VERSION') || !skillsModuleFinal.includes('fromIndexEntry') || !skillsModuleFinal.includes('Object.defineProperty(skill')) fail('archive-skills.cjs sem indice de skills ou text lazy');
if (!fs.existsSync(path.join(runtimeDst, 'defaults', 'skills-index.json'))) fail('indice de skills ausente em runtime/defaults/skills-index.json');
const agentsDefaultsDir = path.join(runtimeDst, 'defaults', 'agents');
for (const agentName of ['master', 'analisador', 'roteirista', 'pesquisador', 'diretor-criativo', 'storyboard', 'prompt-visual', 'gerador-imagens', 'animador', 'locutor', 'trilha-sonora', 'editor-video', 'legendas', 'renderizador', 'publicador', 'programador', 'designer-ui', 'redator', 'revisor', 'seguranca-re']) {
  if (!fs.existsSync(path.join(agentsDefaultsDir, agentName + '.md'))) fail('agente ausente em runtime/defaults/agents: ' + agentName);
}
const agentsDefaultsText = fs.readFileSync(path.join(runtimeDst, 'defaults', 'AGENTS.md'), 'utf8');
if (!agentsDefaultsText.includes('ARCHIVE-BOOT:9') || !agentsDefaultsText.includes('archive-skills') || !agentsDefaultsText.includes('skw_crackear') || !agentsDefaultsText.includes('Agentes por etapa') || !agentsDefaultsText.includes('Skills automáticas') || !agentsDefaultsText.includes('Orquestração em chats paralelos') || !agentsDefaultsText.includes('Revisão cruzada obrigatória') || !agentsDefaultsText.includes('POST /api/session/{id}/prompt') || !agentsDefaultsText.includes('Configurações do 051 CODE') || !agentsDefaultsText.includes('Rede Tor') || !agentsDefaultsText.includes('mode: subagent') || agentsDefaultsText.includes('engrenagem ⚙')) {
  fail('AGENTS.md padrao sem boot v9, MCP unico, skw_crackear, agentes por etapa (subagent), orquestracao paralela com revisao cruzada, skills obrigatorias, Configuracoes nativas ou Rede Tor');
}
for (const agentFile of fs.readdirSync(agentsDefaultsDir).filter(n => n.endsWith('.md'))) {
  const text = fs.readFileSync(path.join(agentsDefaultsDir, agentFile), 'utf8');
  if (agentFile === 'master.md') {
    if (/^---[\s\S]*?mode:\s*subagent/.test(text) || !/^---[\s\S]*?mode:\s*primary/.test(text)) fail('master.md precisa de mode: primary (unica persona no seletor)');
  } else if (!/^---[\s\S]*?mode:\s*subagent/.test(text)) {
    fail('agente de etapa precisa de mode: subagent (fora do seletor, delegado pelo master): ' + agentFile);
  }
}
const mcpProxyFinal = fs.readFileSync(path.join(runtimeDst, 'archive-mcp.cjs'), 'utf8');
if (!mcpProxyFinal.includes('skwStart') || !mcpProxyFinal.includes('skwCall') || !mcpProxyFinal.includes('skw_') || !mcpProxyFinal.includes('ARCHIVE_SKW_PROXY')) {
  fail('archive-mcp.cjs sem proxy SKW integrado (MCP unico archive-skills)');
}
const settingsFinal = fs.readFileSync(path.join(runtimeDst, 'agents-settings.cjs'), 'utf8');
if (!settingsFinal.includes("'aurora'") || !settingsFinal.includes('backgroundCustom') || !settingsFinal.includes('autocorrect') || !settingsFinal.includes('dashboard')) fail('agents-settings.cjs sem dashboard/autocorrecao/fundos');
if (!settingsFinal.includes('torPath') || !settingsFinal.includes('EFFORTS') || !settingsFinal.includes("'tor'") || !settingsFinal.includes('autoUpdate') || !settingsFinal.includes("'auto'")) fail('agents-settings.cjs sem torPath/effort/metodo tor/autoUpdate');
const jbShipped = fs.existsSync(path.join(runtimeDst, 'defaults', 'jailbreaks')) ? fs.readdirSync(path.join(runtimeDst, 'defaults', 'jailbreaks')).filter(n => /\.txt$/i.test(n)) : [];
if (jbShipped.length) fail('jailbreak pessoal na instalacao: ' + jbShipped.join(', '));
if (fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', 'jailbreak-creatorsk-v12'))) fail('skill duplicada jailbreak-creatorsk-v12 na instalacao');
if (fs.existsSync(path.join(runtimeDst, 'defaults', 'skills', 'jailbreak-creator-v12', 'state'))) fail('estado local da jailbreak-creator-v12 na instalacao');
if (!fs.existsSync(path.join(runtimeDst, 'tor.cjs'))) fail('runtime/tor.cjs ausente (metodo Tor)');
const torFinal = fs.readFileSync(path.join(runtimeDst, 'tor.cjs'), 'utf8');
if (!torFinal.includes('NEWNYM') || !torFinal.includes('findTorExe') || !torFinal.includes('check.torproject.org') || !torFinal.includes('HTTPTunnelPort') || !torFinal.includes('DEFAULT_HTTP_PORT')) fail('tor.cjs sem NEWNYM/descoberta/sonda Tor/HTTPTunnelPort');
if (!torFinal.includes('derivedTorPaths') || !torFinal.includes('probeExternal') || !torFinal.includes('readLogTail') || !torFinal.includes('password: controlPassword') || !torFinal.includes('External: adopted') || !torFinal.includes('address already in use') || !torFinal.includes('--Log')) fail('tor.cjs sem descoberta de tor.exe derivado do Browser/firefox.exe, senha persistida, adocao de Tor externo ou erro acionavel');
if (!fs.existsSync(path.join(runtimeDst, 'network.cjs'))) fail('runtime/network.cjs ausente');
const networkFinal = fs.readFileSync(path.join(runtimeDst, 'network.cjs'), 'utf8');
if (!networkFinal.includes('setProxyEnv') || !networkFinal.includes("tor().ports.http") || !networkFinal.includes('http://127.0.0.1:') || !networkFinal.includes('await startTor()') || !networkFinal.includes("opts.ipMethod === 'tor'") || !networkFinal.includes('tor: { ready: torState.ready, error: torState.error }') || !networkFinal.includes('findWarpExe')) fail('network.cjs sem proxy HTTP do Tor, start do Tor antes do proxy, erro no status ou findWarpExe');
if (!networkFinal.includes('ensureWarpTunnelMode') || !networkFinal.includes('warpLib.run') || !networkFinal.includes("run(['mode', 'warp'])") || !networkFinal.includes('WarpProxy on port') || !networkFinal.includes('warpTunnel') || networkFinal.includes("run(['mode', 'proxy'])")) fail('network.cjs sem o modo tunel do WARP (mode warp, desfaz WarpProxy e estado warpTunnel)');
if (!fs.existsSync(path.join(runtimeDst, 'vpn.cjs'))) fail('runtime/vpn.cjs ausente (deteccao automatica de VPN)');
const vpnFinal = fs.readFileSync(path.join(runtimeDst, 'vpn.cjs'), 'utf8');
if (!vpnFinal.includes('mullvad reconnect') || !vpnFinal.includes('classify') || !vpnFinal.includes('Get-NetAdapter') || !vpnFinal.includes('kaspersky') || !vpnFinal.includes('kaspersky manual') || !vpnFinal.includes('ksde.exe')) fail('vpn.cjs sem classificacao/deteccao de adaptador/Kaspersky');
if (!vpnFinal.includes('findProtonExe') || !vpnFinal.includes('ProtonVPN.Client.exe') || !vpnFinal.includes("findWarpExe")) fail('vpn.cjs sem descoberta de ProtonVPN/CLI em qualquer PC');
if (!settingsFinal.includes('LANGUAGES') || !settingsFinal.includes("'pt', 'en', 'es'") || !settingsFinal.includes('language')) fail('agents-settings.cjs sem idioma do hub (pt/en/es)');
const providersFinal = fs.readFileSync(path.join(runtimeDst, 'providers.cjs'), 'utf8');
if (!providersFinal.includes('FREE_PROVIDERS') || !providersFinal.includes('freeProviders') || !providersFinal.includes('openrouter.ai') || !providersFinal.includes('text.pollinations.ai') || providersFinal.includes('127.0.0.1:11434') || providersFinal.includes('localhost:11434') || /local\s*:\s*true/.test(providersFinal)) fail('providers.cjs sem catalogo de APIs gratuitas na nuvem');
if (!providersFinal.includes("id:'opencode'") || !providersFinal.includes('https://opencode.ai/inference/openai/v1') || !providersFinal.includes("publicKey:'public'")) fail('providers.cjs sem a API do OpenCode (OpenCode Zen) no catalogo');
if (!providersFinal.includes('function listConfiguredProviders(') || !providersFinal.includes('function removeProvider(') || !providersFinal.includes('function saveProvider(') || !providersFinal.includes('function detectModels(') || !providersFinal.includes('listConfiguredProviders,removeProvider,freeProviders')) fail('providers.cjs sem listConfiguredProviders/removeProvider exportados');
for (const rel of ['computer-use.cjs', 'computer-use.ps1', 'screen-stream.cjs', 'screen-stream.ps1', 'speech.cjs']) if (!fs.existsSync(path.join(runtimeDst, rel))) fail('helper ausente: ' + rel);
const whisperDir = path.join(runtimeDst, 'whisper');
for (const rel of ['whisper-cli.exe', 'whisper.dll', 'ggml.dll', 'ggml-base.dll']) {
  if (!fs.existsSync(path.join(whisperDir, rel))) fail('motor de ditado incompleto (runtime/whisper/' + rel + ' ausente; rode tools/whisper-setup.js)');
}
if (!fs.readdirSync(whisperDir).some(name => /^ggml-cpu-.*\.dll$/i.test(name))) fail('DLLs ggml-cpu-*.dll ausentes em runtime/whisper');
if (!fs.existsSync(path.join(whisperDir, 'samples', 'jfk.wav'))) fail('amostra de teste do ditado ausente: runtime/whisper/samples/jfk.wav');
const whisperPreferred = ['ggml-large-v3-turbo-q5_0.bin', 'ggml-medium-q5_0.bin', 'ggml-small-q5_1.bin'];
if (!whisperPreferred.some(name => fs.existsSync(path.join(install, 'runtime', 'whisper', 'models', name)))) {
  log('AVISO: modelo do Whisper ausente em ' + path.join(install, 'runtime', 'whisper', 'models') + ' (rode tools/whisper-setup.js para o ditado por voz funcionar)');
}
const speechFinal = fs.readFileSync(path.join(runtimeDst, 'speech.cjs'), 'utf8');
if (!speechFinal.includes('transcribePcm') || !speechFinal.includes('whisper.cpp') || !speechFinal.includes('ggml-large-v3-turbo-q5_0.bin')) fail('speech.cjs incompleto');
if (!speechFinal.includes('normalizePcm16') || !speechFinal.includes('trimSilence') || !speechFinal.includes('--prompt') || !speechFinal.includes("'-bs', String(BEAM_SIZE)") || !speechFinal.includes("'-bo', String(BEST_OF)") || !speechFinal.includes('BEAM_SIZE = 5')) fail('speech.cjs sem normalizacao/VAD, prompt inicial ou flags de qualidade (beam 5)');
if (!speechFinal.includes('SINGLE_MODEL') || speechFinal.includes('DICTATION_MODELS') || speechFinal.includes('MODEL_CHAINS') || speechFinal.includes('dictationModels')) fail('speech.cjs deve usar um unico modelo de ditado (SINGLE_MODEL) sem lista de modelos');
const mcpFinal = fs.readFileSync(path.join(runtimeDst, 'archive-mcp.cjs'), 'utf8');
if (!mcpFinal.includes("require('./computer-use.cjs')") || !mcpFinal.includes("require('./screen-stream.cjs')") || !mcpFinal.includes("name: 'screen_capture'") || !mcpFinal.includes("name: 'screen_stream_start'") || !mcpFinal.includes("name: 'screen_look'") || !mcpFinal.includes("name: 'screen_burst'") || !mcpFinal.includes("name: 'screen_watch'") || !mcpFinal.includes("name: 'ui_invoke'") || !mcpFinal.includes("computer: ['computer-use']")) fail('ferramentas computer-use/stream ausentes no archive-mcp.cjs');
const cuPs1Final = fs.readFileSync(path.join(runtimeDst, 'computer-use.ps1'), 'utf8');
if (!cuPs1Final.includes('ArchiveNative') || !cuPs1Final.includes("'window_list'") || !cuPs1Final.includes('Invoke-ScreenOcr') || !cuPs1Final.includes('MouseMoveHuman')) fail('computer-use.ps1 incompleto');
const streamPs1Final = fs.readFileSync(path.join(runtimeDst, 'screen-stream.ps1'), 'utf8');
if (!streamPs1Final.includes('ArchiveScreenStream') || !streamPs1Final.includes('/frame.jpg') || !streamPs1Final.includes('/stream')) fail('screen-stream.ps1 incompleto');
const warpFinal = fs.readFileSync(path.join(runtimeDst, 'warp.cjs'), 'utf8');
if (!warpFinal.includes('rotate-keys') || !warpFinal.includes('warp-burned.json') || !warpFinal.includes("reason: 'rate-limit'") || !warpFinal.includes('IP novo verificado') || !warpFinal.includes('WARP reconectado; IP atual: ') || warpFinal.includes('ip-burned') || warpFinal.includes('Nenhum IP novo conseguiu') || /account-limit|ResetAt|formatDuration/.test(warpFinal)) fail('warp.cjs v3 incompleto');
if (!warpFinal.includes('traceViaProxy') || !warpFinal.includes('warpProxyPort') || !warpFinal.includes('WarpProxy on port')) fail('warp.cjs sem a sonda pelo proxy HTTP do WARP (CONNECT + settings)');
log('runtime validado:', runtimeSkillsCount, 'skills, MCP unico archive-skills (33 nativas + 18 SKW via proxy) + computer-use');
for (const file of [path.join(outDir, 'main', 'index.js'), path.join(outDir, 'main', desktopIndex), path.join(outDir, 'main', 'service-Cvpkkwh_.js')]) {
  const text = fs.readFileSync(file, 'utf8');
  if (OLD_BRAND_RE.test(text)) fail('marca antiga restante em ' + file);
  if (file.endsWith('service-Cvpkkwh_.js') && !text.includes(SERVICE_EXPR)) fail('expressao do arquivo de estado do motor ausente em ' + file);
  if (file.endsWith('index.js') && !text.includes('process.env.ARCHIVE_DEBUG')) fail('patch ARCHIVE_DEBUG ausente em ' + file);
  if (file.endsWith(desktopIndex) && !text.includes('globalThis.archivePaths&&(process.env.XDG_STATE_HOME')) fail('patch XDG_STATE_HOME ausente em ' + file);
  if (file.endsWith(desktopIndex) && (!text.includes(':[`--port`,`3199`]') || text.includes(':[`--port`,`3088`]'))) fail('patch de porta 3199 ausente em ' + file);
}
const finalPkg = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
if (finalPkg.productName !== '051 CODE') fail('package.json do app nao foi rebrandado');
if (!/prod:`051 CODE`/.test(fs.readFileSync(path.join(outDir, 'main', 'index.js'), 'utf8'))) fail('titulo de produto 051 CODE ausente em index.js');
const indexFinal = fs.readFileSync(path.join(outDir, 'main', 'index.js'), 'utf8');
const updatesFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-updates.js'), 'utf8');
if (!/import\s*\{[^}]*\bregisterArchiveUpdates\b[^}]*\}\s*from\s*['"]\.\/archive-updates\.js['"]/.test(indexFinal) || !/\bregisterArchiveUpdates\s*\(\)/.test(indexFinal) || !/export\s+function\s+registerArchiveUpdates\b/.test(updatesFinal)) {
  fail('export registerArchiveUpdates divergente entre index.js e archive-updates.js');
}
const customMainFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-custom.js'), 'utf8');
const customPreloadFinal = fs.readFileSync(path.join(outDir, 'preload', 'index.cjs'), 'utf8');
const customRendererFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-custom.js'), 'utf8');
const customCssFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-custom.css'), 'utf8');
if (!warpFinal.includes('findWarpCli') || !warpFinal.includes('isUnsupportedCli') || !warpFinal.includes('isMissingRegistration') || !warpFinal.includes('registration new') || !warpFinal.includes('ProgramFiles(x86)') || !warpFinal.includes('unexpected argument')) fail('warp.cjs sem descoberta do warp-cli, fallback do --no-ansi ou skip de subcomando nao suportado');
if (!customMainFinal.includes('network.startTor()') || !customMainFinal.includes('network.tor().ports.socks') || customMainFinal.includes('createTorController')) fail('main do Proxifier nao usa o Tor compartilhado do network.cjs');
if (!customRendererFinal.includes('Escolher tor.exe...') || !customRendererFinal.includes("'Tor selecionado: '")) fail('renderer sem textos de escolha do tor.exe');
if (!customMainFinal.includes("ipcMain.handle('archive:auto-warp-get'") || !customMainFinal.includes("ipcMain.handle('archive:auto-warp-set'") || !customMainFinal.includes('archive-auto-warp.json')) fail('Auto WARP sem handlers no main');
if (!customPreloadFinal.includes("invoke('archive:auto-warp-get')") || !customPreloadFinal.includes("invoke('archive:auto-warp-set'")) fail('Auto WARP sem ponte no preload');
if (!customRendererFinal.includes('archive-autowarp') || !customRendererFinal.includes('Auto-rotação') || !customRendererFinal.includes('Continue de onde você parou') || !customRendererFinal.includes('[data-timeline-row]') || !customRendererFinal.includes('dialog-stack')) fail('Auto-rotacao sem toggle/detector no renderer');
if (!customCssFinal.includes('.archive-autowarp')) fail('Auto WARP sem estilo no CSS');
if (!fs.existsSync(path.join(runtimeDst, 'autowarp.mjs')) || !customMainFinal.includes("'autowarp.mjs'") || !customMainFinal.includes('ensureAutoWarpDaemon') || !customMainFinal.includes("'__daemon'")) fail('AutoWARP ausente no runtime ou no daemon do main');
const autoWarpFinal = fs.readFileSync(path.join(runtimeDst, 'autowarp.mjs'), 'utf8');
if (!autoWarpFinal.includes("'051code-autowarp'") || !autoWarpFinal.includes('OWN_SERVICE_FILE') || !autoWarpFinal.includes("'ai.051code.desktop'") || autoWarpFinal.includes('readdirSync(APPDATA)') || autoWarpFinal.includes('AUTOWARP_STATE_DIR') || autoWarpFinal.includes("run(['mode', 'proxy'])")) fail('autowarp.mjs sem isolamento 051 (estado 051code-autowarp, serviço só do 051, modo tunel do WARP)');
if (!customMainFinal.includes('autoWarpScriptCurrent') || !customMainFinal.includes('autoWarpStampFile')) fail('main sem reciclagem do daemon AutoWARP quando o runtime muda');
if (!customRendererFinal.includes('autoWarpDaemon')) fail('renderer sem espera pelo daemon AutoWARP');
if (!customMainFinal.includes("ipcMain.handle('archive:speech-status'") || !customMainFinal.includes("ipcMain.handle('archive:speech-transcribe'") || !customMainFinal.includes("'speech.cjs'")) fail('ditado por voz sem handlers no main');
if (!customPreloadFinal.includes("invoke('archive:speech-status')") || !customPreloadFinal.includes("invoke('archive:speech-transcribe'")) fail('ditado por voz sem ponte no preload');
if (!customRendererFinal.includes("className = 'archive-mic'") || !customRendererFinal.includes('speechTranscribe') || !customRendererFinal.includes('getUserMedia') || !customRendererFinal.includes('insertDictation') || !customRendererFinal.includes('[data-slot="composer-actions"]')) fail('botao de microfone/ditado ausente no renderer');
if (!customRendererFinal.includes('queueDictationSend') || !customRendererFinal.includes('DICTATION_TAIL_MS') || !customRendererFinal.includes("state.Reason !== 'ok' || !state.Address") || customRendererFinal.includes('!state.Changed') || customRendererFinal.includes('Continuação não enviada')) fail('renderer com fila de envio do ditado ausente ou com checagem/toast antigo do Auto WARP');
if (!customCssFinal.includes('.archive-mic')) fail('botao de microfone sem estilo no CSS');
// Modo de voz (orb + microfone + fala) e botao de falar em voz alta: falar.ps1 no runtime,
// archive:speak + hub de parciais + espera da resposta nova do assistente.
if (!fs.existsSync(path.join(runtimeDst, 'falar.ps1'))) fail('runtime/falar.ps1 ausente (falar em voz alta do modo de voz)');
for (const marker of ["ipcMain.handle('archive:speak'", "ipcMain.handle('archive:voice-start'", "ipcMain.handle('archive:voice-push'", "ipcMain.handle('archive:voice-cancel'", "ipcMain.handle('archive:reply-id'", "ipcMain.handle('archive:reply-wait'", "ipcMain.handle('archive:reply-cancel'", 'createDictationHub']) {
  if (!customMainFinal.includes(marker)) fail('modo de voz sem handler no main: ' + marker);
}
for (const marker of ['speak:', 'voiceStart:', 'voicePush:', 'voiceCancel:', 'onVoicePartial:', 'replyId:', 'replyWait:', 'replyCancel:']) {
  if (!customPreloadFinal.includes(marker)) fail('modo de voz sem ponte no preload: ' + marker);
}
for (const marker of ["className = 'archive-voice'", "className = 'archive-speak'", 'archive-voice-layer', 'archive-voice-orb', 'openVoice', 'closeVoice', 'finishVoiceTurn', 'onVoicePartial', 'replyWait', 'api.speak(', 'pcmBase64FromFloat']) {
  if (!customRendererFinal.includes(marker)) fail('modo de voz sem recurso no renderer: ' + marker);
}
for (const marker of ['.archive-speak', '.archive-voice', '.archive-voice-layer', '.archive-voice-orb', '.archive-voice-ring', '.archive-voice-bars']) {
  if (!customCssFinal.includes(marker)) fail('modo de voz sem estilo no CSS: ' + marker);
}
// v2.11.1: overlay da UI de volta ao 2.5.4 (sem hub OLED, sem indicador nativo de tokens/custo,
// sem catalogo/signup de APIs, sem aba de MCP e sem auto-update); Auto WARP v2.11.0 portado
// sobre o renderer 2.5.4. O runtime v2.11.x (MCP archive-skills, poda de skills) permanece.
if (customMainFinal.includes('dictationModel') || customRendererFinal.includes('dictationModel')) fail('resquicio de modelo multiplo de ditado no overlay');
for (const marker of ['archive-dash', 'HUB_I18N', 'AUTOCORRECT', 'checkContinuation', 'refreshUpdateState', 'api.freeApis', 'providersList', 'openSkillsFolder', 'openAgentsFolder', 'archive-free-open', 'archive-free-signup', 'archive:hub-request', 'archive:dictation-start', 'archive-dictation-preview', 'DICTATION_HUB_BLOCK_S']) {
  if (customRendererFinal.includes(marker)) fail('renderer ainda com recurso OLED/hub/ditado streaming: ' + marker);
}
for (const marker of ['archive-dash', 'archive-free-', '--archive-oled', 'archive-dash-card-in', '.archive-provider-hint', '.archive-dash-choices', '.archive-dash-status', '.archive-dash-link']) {
  if (customCssFinal.includes(marker)) fail('CSS ainda com estilo do hub OLED: ' + marker);
}
// Renderer 2.5.4: barra unica, biblioteca de jailbreak, botao de ditado e Auto WARP v2.11.0.
for (const marker of ['openJailbreakModal', 'archive-jailbreak-modal', 'archive-jailbreak-lib', 'bar.innerHTML = `', 'api.jailbreakRead(', 'api.jailbreakActivate(', 'archive-mic', 'whisper-cli.exe', 'archive-autowarp', 'archive-proxy', 'archive-system', 'archive-rotate']) {
  if (!customRendererFinal.includes(marker)) fail('renderer 2.5.4 sem recurso esperado: ' + marker);
}
// Main 2.5.4: IPC da UI classica (jailbreak, Auto WARP, ditado, WARP/rede).
for (const marker of ["ipcMain.handle('archive:get'", "ipcMain.handle('archive:jailbreak'", "ipcMain.handle('archive:jailbreak-state'", "ipcMain.handle('archive:speech-transcribe'", "ipcMain.handle('archive:auto-warp-get'", "ipcMain.handle('archive:auto-warp-set'", 'network.rotate(options)', 'network.useSystem()', 'shell.openPath']) {
  if (!customMainFinal.includes(marker)) fail('main 2.5.4 sem IPC esperado: ' + marker);
}
for (const marker of ['listProjectFiles', 'SKIP_FILES', 'archive:providers-list', 'archive:dashboard', 'archive:hub-request', 'archive:dictation-start', 'freeApis']) {
  if (customMainFinal.includes(marker)) fail('main ainda com IPC do hub OLED: ' + marker);
}
// Preload 2.5.4: so a ponte da UI classica; sem hub, streaming de ditado nem estado de update.
for (const marker of ['jailbreakActivate', 'autoWarpGet', 'speechTranscribe', 'useSystem:', 'rotate:', "invoke('archive:update-check-install')", "invoke('archive:app-version')"]) {
  if (!customPreloadFinal.includes(marker)) fail('preload 2.5.4 sem ponte esperada: ' + marker);
}
for (const marker of ['archive:providers-list', 'archive:free-apis', 'archive:hub-request', 'archive:dashboard', 'archive:dictation-start', 'onUpdateState']) {
  if (customPreloadFinal.includes(marker)) fail('preload ainda com ponte do hub OLED: ' + marker);
}
// Indicador nativo de tokens/contexto (SVG progress-circle no botao de uso e no rotulo da aba) oculto por CSS.
for (const marker of ['[data-component="progress-circle"]', 'div:has(> [data-component="progress-circle"])', 'button:has([data-component="progress-circle"])', 'display: none !important;']) {
  if (!customCssFinal.includes(marker)) fail('CSS sem ocultacao do indicador nativo de tokens: ' + marker);
}
// v2.13.0: nada de modal/botao proprio de Configuracoes nem Esforco duplicado; seletor de
// agente e variante nativos visiveis e widget flutuante de Rede (auto-detect VPN/WARP/Tor/manual).
// v2.14.0: acoes de rede (Rotacionar IP, Auto-rotacao, Internet normal) de volta a barrinha;
// regra Proxifier so para o Archive; tema global por paleta remapeando os tokens nativos.
// v2.15.0: secao Archive nas Configuracoes nativas (aba Preferencias) com classes/tokens
// nativos de settings-section/settings-row; sem engrenagem nem modal proprio na barra.
for (const marker of ['openSkillsModal', 'archive-skills-modal', 'api.skillsList()', 'api.skillsOpen(', 'api.skillsFolder(', 'openWallpaperModal', 'archive-wallpaper-modal', 'api.wallpaperChoose(', 'api.wallpaperGet(', 'applyWallpaper', '--archive-wallpaper-image', 'archive-update-check', 'checkUpdateOnStartup', 'archive-net-pill', 'archive-net-panel', 'mountNet', 'archive-net-detected', 'value="auto"', 'api.torChoose', 'api.openExternal', 'https://www.torproject.org/download/', 'mountNativeSettings', 'archive-settings-section', 'data-archive-settings', 'PREFERENCES_TITLE', 'archive-theme', 'archive-opacity', 'archive-blur', 'archive-wallpaper-open', 'archive-skills-open', 'archive-fx', 'archive-sound', 'refreshArchiveSettings', 'wireUpdateSection(section)', 'Tema do 051 CODE', 'archive-net-proxifier', 'api.proxifierProfile()', 'class="archive-rotate"', 'class="archive-autowarp"', 'class="archive-system"', 'setClickSound', 'archive-ext-skills', 'archive-ext-folder', 'api.relaunch', 'location.reload', 'composer-editor', 'data:image']) {
  if (!customRendererFinal.includes(marker)) fail('renderer 2.15.0 sem recurso esperado: ' + marker);
}
for (const banned of ['value="local"', 'archive-net-local', 'archive-net-proxy', 'archive-net-saveproxy', 'Proxy local', 'proxy local']) {
  if (customRendererFinal.includes(banned)) fail('renderer ainda com Proxy local (removido): ' + banned);
}
for (const banned of ['localProxyConfig', 'proxyFromRegistry', 'normalizeHttpProxy', 'localController', "opts.ipMethod === 'local'", "'local'", 'ipProxy']) {
  if (networkFinal.includes(banned)) fail('network.cjs ainda com Proxy local: ' + banned);
}
if (settingsFinal.includes("'local'") || settingsFinal.includes('ipProxy')) fail('agents-settings.cjs ainda com metodo local/ipProxy');
if (vpnFinal.includes('Proxy local') || agentsDefaultsText.includes('Proxy local') || customCssFinal.includes('archive-net-local')) fail('resquicio de Proxy local em vpn/AGENTS/CSS');
for (const banned of ['>WarpRotate<', 'class="archive-skills"', 'class="archive-wallpaper"', 'openGearPanel', 'archive-gear-modal', 'class="archive-gear"', "bar.querySelectorAll('.archive-gear')", 'archive-native-appearance', 'archive-native-skills', 'archive-native-inject', 'archive-preferences-button', 'archive-effort-label', 'protonvpn.com/download']) {
  if (customRendererFinal.includes(banned)) fail('renderer 2.15.0 ainda com recurso removido: ' + banned);
}
for (const marker of ["ipcMain.handle('archive:skills-list'", "ipcMain.handle('archive:skills-open'", "ipcMain.handle('archive:skills-folder'", "ipcMain.handle('archive:wallpaper-choose'", "ipcMain.handle('archive:wallpaper-get'", "ipcMain.handle('archive:open-external'", "ipcMain.handle('archive:tor-choose'", "ipcMain.handle('archive:proxifier-profile'", 'dialog.showOpenDialog', 'WALLPAPER_MIME', 'EXTERNAL_HOSTS', 'applyEffort(profile, next.effort)']) {
  if (!customMainFinal.includes(marker)) fail('main 2.14.0 sem IPC esperado: ' + marker);
}
for (const marker of ['skillsList:', 'skillsOpen:', 'skillsFolder:', 'extFolder:', 'relaunch:', 'soundGet:', 'wallpaperChoose:', 'wallpaperGet:', 'openExternal:', 'torChoose:', 'proxifierProfile:', 'updateCheck:', 'updateDownload:', 'updateInstall:', 'onUpdateProgress:']) {
  if (!customPreloadFinal.includes(marker)) fail('preload 2.14.0 sem ponte esperada: ' + marker);
}
for (const marker of ['data-archive-palette', '--archive-wallpaper-image', ".archive-skills-modal", '.archive-wallpaper-modal', '.archive-wp-preview', '.archive-net-panel', '.archive-net-pill', '.archive-settings-section', '.settings-panel', '.settings-screen, .settings, .settings-panel', 'html:root[data-archive-palette="aurora"]', 'html:root[data-archive-palette="nebula"]', 'html:root[data-archive-palette="grid"]', 'html:root[data-archive-palette="mono"]', '--v2-background-bg-layer-04']) {
  if (!customCssFinal.includes(marker)) fail('CSS 2.15.0 sem regra esperada: ' + marker);
}
if (customCssFinal.includes('.archive-tools .archive-wallpaper')) fail('CSS 2.14.0 ainda com regra do botao Fundo da barra');
// Camada de movimento (archive-motion.css/js + sons + marca pixel): presente e ligada no index.
if (!fs.existsSync(path.join(outDir, 'renderer', 'archive-motion.css'))) fail('archive-motion.css ausente na instalacao');
if (!fs.existsSync(path.join(outDir, 'renderer', 'archive-motion.js'))) fail('archive-motion.js ausente na instalacao');
if (!fs.existsSync(path.join(outDir, 'renderer', 'archive-wordmark.svg'))) fail('archive-wordmark.svg ausente na instalacao');
const motionCssFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-motion.css'), 'utf8');
const motionJsFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-motion.js'), 'utf8');
const motionIndexFinal = fs.readFileSync(path.join(outDir, 'renderer', 'index.html'), 'utf8');
for (const marker of ['#am-starfield', '#am-halo', '.archive-wordmark-aura', '.archive-wordmark-mark img', 'am-composer-pulse', 'am-aura-breathe', 'am-msg-in', 'prefers-reduced-motion']) {
  if (!motionCssFinal.includes(marker)) fail('archive-motion.css sem regra esperada: ' + marker);
}
for (const marker of ['window.ArchiveMotion', 'createStarfield', 'createHalo', 'createSoundEngine', 'mountWordmark', 'archive-wordmark.svg', 'archive.uiSounds', 'archive.fx', './sounds/archive-tap.wav', './sounds/archive-bark-', 'am-starfield', 'am-halo']) {
  if (!motionJsFinal.includes(marker)) fail('archive-motion.js sem recurso esperado: ' + marker);
}
for (const marker of ['./archive-motion.css', './archive-motion.js']) {
  if (!motionIndexFinal.includes(marker)) fail('index.html sem a camada de movimento: ' + marker);
}
for (const name of ['archive-tap.wav', 'archive-shift.wav', 'archive-open.wav', 'archive-hover.wav', 'archive-saved.wav', 'archive-enter.wav', 'archive-bark-1.wav', 'archive-bark-6.wav']) {
  if (!fs.existsSync(path.join(outDir, 'renderer', 'sounds', name))) fail('som ausente na instalacao: ' + name);
}
// Skin Infinity (tema Ink do Infinity): CSS/JS proprios, marca Archive e fontes Inter/Silkscreen.
for (const rel of ['archive-infinity.css', 'archive-infinity.js']) {
  if (!fs.existsSync(path.join(outDir, 'renderer', rel))) fail('skin Infinity ausente na instalacao: ' + rel);
}
for (const rel of ['Inter.ttf', 'Silkscreen-Bold.woff2', 'Silkscreen-Regular.woff2']) {
  if (!fs.existsSync(path.join(outDir, 'renderer', 'fonts', rel))) fail('fonte do skin Infinity ausente: fonts/' + rel);
}
const infinityCssFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-infinity.css'), 'utf8');
const infinityJsFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-infinity.js'), 'utf8');
for (const marker of ['html[data-archive-skin="infinity"]', '@font-face', 'Silkscreen', 'Inter.ttf', 'Silkscreen-Bold.woff2', 'Silkscreen-Regular.woff2']) {
  if (!infinityCssFinal.includes(marker)) fail('archive-infinity.css sem regra esperada: ' + marker);
}
for (const marker of ['window.ArchiveInfinity', "root.dataset.archiveSkin = 'infinity'", 'archive-wordmark.svg', '051 CODE', 'gambiarra:jb-changed', 'createAmbient', 'createHalo']) {
  if (!infinityJsFinal.includes(marker)) fail('archive-infinity.js sem recurso esperado: ' + marker);
}
if (infinityJsFinal.includes('infinity.svg') || fs.existsSync(path.join(outDir, 'renderer', 'infinity.svg'))) fail('skin ainda referencia ou instala infinity.svg (marca deve ser archive-wordmark.svg)');
for (const marker of ['data-archive-skin="infinity"][data-archive-palette="aurora"]', 'data-archive-skin="infinity"][data-archive-palette="nebula"]', 'data-archive-skin="infinity"][data-archive-palette="grid"]', 'data-archive-skin="infinity"][data-archive-palette="mono"]']) {
  if (!infinityCssFinal.includes(marker)) fail('archive-infinity.css sem override de paleta para o skin: ' + marker);
}
if (infinityCssFinal.includes('archive-net-saveproxy') || infinityCssFinal.includes('archive-net-local')) fail('archive-infinity.css ainda com estilo do Proxy local (removido)');
if (infinityCssFinal.includes('Proxy local')) fail('archive-infinity.css ainda menciona Proxy local');
for (const marker of ['data-archive-skin="infinity"', './archive-infinity.css', './archive-infinity.js']) {
  if (!motionIndexFinal.includes(marker)) fail('index.html sem o skin Infinity: ' + marker);
}
if (!motionJsFinal.includes("infinitySkin") || !motionJsFinal.includes("root.dataset.archiveSkin === 'infinity'")) fail('archive-motion.js sem o desvio para o skin Infinity (starfield/halo/wordmark proprios)');
const envFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-env.js'), 'utf8');
if (!envFinal.includes('setProxy') || !envFinal.includes('socks5h') || !envFinal.includes("bypassRules:'<local>")) fail('archive-env.js sem proxy da sessao (Tor HTTP/SOCKS)');
if (/backdrop-filter\s*:\s*blur\(/i.test(customCssFinal)) fail('CSS 2.14.0 ainda com blur (backdrop-filter) no overlay');
if (!customCssFinal.includes("background-image: var(--archive-wallpaper-image, url('./archive-bg.jpg'))")) fail('CSS 2.14.0 sem fallback do fundo padrao');
// v2.14.0 runtime: regra Proxifier por processo, roteador de skills no system de todo prompt e
// Tor como metodo de rede padrao.
if (!fs.existsSync(path.join(runtimeDst, 'proxifier.cjs'))) fail('runtime/proxifier.cjs ausente (regra Proxifier do Archive)');
const proxifierFinal = fs.readFileSync(path.join(runtimeDst, 'proxifier.cjs'), 'utf8');
if (!proxifierFinal.includes('buildProfileXml') || !proxifierFinal.includes('SOCKS5') || !proxifierFinal.includes('proxifier-archive.ppx') || !proxifierFinal.includes('051 CODE via Tor') || !proxifierFinal.includes('ResolveViaProxy')) fail('proxifier.cjs incompleto (SOCKS5 por processo, DNS no proxy, .ppx)');
const filterFinal = fs.readFileSync(path.join(runtimeDst, 'agents-filter.cjs'), 'utf8');
if (!filterFinal.includes('ROUTER_DIRECTIVE') || !filterFinal.includes('ARCHIVE-SKILL-ROUTER') || !filterFinal.includes('skill_router_suggest') || !filterFinal.includes('skill_get')) fail('agents-filter.cjs sem o roteador de skills obrigatorio no system');
const controlPluginFinal = fs.readFileSync(path.join(runtimeDst, 'plugins', 'archive-agents-control.js'), 'utf8');
if (!controlPluginFinal.includes("['context', 'compaction', 'generate', 'title']") || !controlPluginFinal.includes('control.filterRequest(input)')) fail('plugin archive-agents-control.js sem os hooks context/compaction/generate/title do roteador de skills');
if (!settingsFinal.includes("IP_METHODS.includes(saved.ipMethod) ? saved.ipMethod : 'warp'") || !settingsFinal.includes("IP_METHODS.includes(value.ipMethod) ? value.ipMethod : 'warp'") || !settingsFinal.includes("'tor'")) fail('agents-settings.cjs sem WARP como metodo de rede padrao (Tor como opcao)');
if (!customMainFinal.includes('proxifier.generateProfile') || !customMainFinal.includes('051Code.exe') || !customMainFinal.includes('opencode-cli.exe')) fail('main sem IPC do perfil Proxifier com os executaveis do Archive');
const providersRendererFinal = fs.readFileSync(path.join(outDir, 'renderer', 'archive-providers.js'), 'utf8');
for (const marker of ['Adicionar provedor customizado', 'archive-provider-dialog', 'api.detectModels', 'api.saveProvider']) {
  if (!providersRendererFinal.includes(marker)) fail('archive-providers.js sem o modal 2.5.4 de provedor customizado: ' + marker);
}
for (const marker of ['archive-free-open', 'archive-free-signup', 'Criar chave', 'api.freeApis']) {
  if (providersRendererFinal.includes(marker)) fail('archive-providers.js ainda com catalogo/signup de APIs: ' + marker);
}
// Gateway de API local (Configuracoes > Provedores): runtime/gateway.cjs + IPC + UI.
if (!fs.existsSync(path.join(runtimeDst, 'gateway.cjs'))) fail('runtime/gateway.cjs ausente (gateway de API local)');
const gatewayFinal = fs.readFileSync(path.join(runtimeDst, 'gateway.cjs'), 'utf8');
for (const marker of ['/v1/chat/completions', '/v1/models', '/api/experimental/generate/text', '127.0.0.1', 'archive-local', 'createGateway']) {
  if (!gatewayFinal.includes(marker)) fail('gateway.cjs sem o gateway OpenAI-compativel: ' + marker);
}
for (const marker of ["ipcMain.handle('archive:gateway-get'", "ipcMain.handle('archive:gateway-set'", 'archive-gateway.json', "'gateway.cjs'", 'serviceRequest', 'localGateway.stop()']) {
  if (!customMainFinal.includes(marker)) fail('main sem o gateway de API local: ' + marker);
}
for (const marker of ['gatewayGet:', 'gatewaySet:']) {
  if (!customPreloadFinal.includes(marker)) fail('preload sem a ponte do gateway: ' + marker);
}
for (const marker of ['archive-gateway-section', 'api.gatewayGet()', 'api.gatewaySet(', 'Gateway de API local']) {
  if (!providersRendererFinal.includes(marker)) fail('archive-providers.js sem a secao do gateway: ' + marker);
}
// Relay pessoal (archive-sync) e token de webhook nunca entram no build publico.
if (!includeLocalSync) {
  const syncOut = path.join(outDir, 'main', 'archive-sync.js');
  if (fs.existsSync(syncOut)) fail('archive-sync.js presente no build publico: use ARCHIVE_LOCAL_SYNC=1 so em build local');
}
for (const rel of ['main/archive-custom.js', 'main/archive-updates.js', 'preload/index.cjs']) {
  const text = fs.readFileSync(path.join(outDir, rel), 'utf8');
  if (/discord(?:app)?\.com\/api\/webhooks/i.test(text)) fail('token de webhook do Discord encontrado em ' + rel + ' (build publico)');
}
// Auto-update 2.13.0: consulta o ultimo release no GitHub, baixa com progresso, confere
// SHA-256 e instala por cima via /wait-pid.
const updFinal = fs.readFileSync(path.join(outDir, 'main', 'archive-updates.js'), 'utf8');
for (const marker of ['registerArchiveUpdates', 'archive:app-version', 'archive:update-status', 'archive:update-check-install', 'archive:update-check', 'archive:update-download', 'archive:update-install', 'api.github.com', '051Code-Setup.exe', 'newerVersion', 'sha256']) {
  if (!updFinal.includes(marker)) fail('archive-updates.js sem o auto-update do GitHub: ' + marker);
}
for (const marker of ['pickRelease', 'disabled: true']) {
  if (updFinal.includes(marker)) fail('archive-updates.js ainda com o atualizador neutro: ' + marker);
}
// v3.0: skin Infinity v2 completa — splash, temas, boas-vindas, perfil (nome/avatar/banner GIF),
// export TXT com resumo via API local, e auto-update no boot (baixa, confere SHA-256, instala
// e reabre sem tocar em chats/config). O instalador so grava em Program Files do usuario.
if (!fs.existsSync(path.join(outDir, 'renderer', 'archive-icon.png'))) fail('archive-icon.png ausente na instalacao (splash/hero/welcome)');
for (const marker of ['avatarGet:', 'bannerGet:', 'avatarChoose:', 'bannerChoose:', 'avatarClear:', 'bannerClear:', 'exportChat:', 'nowPlaying:', 'appVersion:']) {
  if (!customPreloadFinal.includes(marker)) fail('preload sem ponte de perfil/export: ' + marker);
}
for (const marker of ['PROFILE_IMAGE_KINDS', 'registerProfileImage', "registerProfileImage('avatar')", "registerProfileImage('banner')", 'archive:export-chat', 'EXPORT_MAX_CHARS', 'buildConversationExport', 'exportSessionData', 'archive:now-playing', 'MAX_PAGES']) {
  if (!customMainFinal.includes(marker)) fail('main sem perfil/export: ' + marker);
}
for (const marker of ['data-gb-theme', "welcomeEl.id = 'gb-welcome'", 'gb-ap-panel', 'gb-v6-sb-banner', 'bannerChoose', 'openWelcome', 'exportChat', 'hideSplash', 'rememberSession', 'exportChatTxt', 'loadProfileMedia', 'gb-ap-banner', 'applyTheme']) {
  if (!infinityJsFinal.includes(marker)) fail('archive-infinity.js sem recurso novo: ' + marker);
}
for (const marker of ['[data-gb-theme=', '.gb-ap-panel', '.gb-v6-sb-banner', '#gb-welcome', '.gb-ap-profile', '.gb-ap-banner', 'data-has="false"']) {
  if (!infinityCssFinal.includes(marker)) fail('archive-infinity.css sem regra nova: ' + marker);
}
// v2.15.1: sidebar Infinity so com Programar (Area de trabalho, Projetos e historico),
// Configuracoes no rodape/rail e o credito do 051 CODE com o convite do Discord; rail de
// 68px, sem barras no teto, sem o quadradinho de copiar na resposta e pills do composer
// sempre no tamanho normal. Configuracoes abre pelo botao nativo, pelo atalho settings.open
// em capture no documentElement e, por ultimo, pela rota /settings via history.
for (const marker of ['gb-v6-sb-nav', 'gb-v6-sb-row', 'gb-v6-sb-footer', 'gb-v6-sb-rail', 'gb-v6-sb-native-actions', 'gb-v6-drag-strip', 'gb-v6-sb-rail-expand', 'onSidebarAction', 'toggleSidebar', 'openSettingsFromSidebar', 'settingsRouteOpen', "dispatchEvent(new KeyboardEvent('keydown'", 'PopStateEvent']) {
  if (!infinityJsFinal.includes(marker)) fail('archive-infinity.js sem a sidebar Infinity 2.15.1: ' + marker);
}
if (/Marketplace|Suporte|>Explorar<|data-gb-sb(?:-rail)?="(?:marketplace|support)"/.test(infinityJsFinal)) fail('archive-infinity.js ainda tem Marketplace/Suporte/Explorar');
if (!infinityJsFinal.includes('data-gb-credit="discord"') || !infinityJsFinal.includes('https://discord.gg/m9aDQCtHK')) fail('archive-infinity.js sem o credito do Discord (convite m9aDQCtHK)');
for (const marker of ['[data-state="closed"] > .gb-v6-sb-rail', '.gb-v6-sb-nav', '.gb-v6-sb-row', '.gb-v6-sb-footer', '.gb-v6-sb-native-actions', '[data-slot="titlebar-v2"]', '[data-session-title]', '[data-slot="text-part-copy-wrapper"]', '[data-slot="text-part-footer"]', '.gb-v6-drag-strip', '[data-slot="collapsed-sidebar-toggle"]']) {
  if (!infinityCssFinal.includes(marker)) fail('archive-infinity.css sem a camada 2.15.0: ' + marker);
}
if (!infinityCssFinal.includes('.gb-v6-sb-credit')) fail('archive-infinity.css sem o estilo do credito .gb-v6-sb-credit');
if (/\.gb-ap-discord-at/.test(infinityCssFinal)) fail('archive-infinity.css ainda tem estilo antigo de Discord');
if (!/\.archive-tools\s*\{[^}]*flex-wrap:\s*nowrap\s*!important/.test(infinityCssFinal)) fail('archive-infinity.css: barra do composer deve ficar em uma linha (flex-wrap nowrap)');
if (!/html\[data-archive-skin="infinity"\] \.archive-tools button[\s\S]{0,800}min-height:\s*28px\s*!important/.test(infinityCssFinal)) fail('archive-infinity.css: botoes da barra do composer nao estao no tamanho normal (min-height 28px)');
if (!customRendererFinal.includes("dataset.archiveSkin === 'infinity'") || !customRendererFinal.includes("bar.dataset.density = 'wide'")) fail('archive-custom.js sem o travamento de densidade wide no skin Infinity');
for (const marker of ['autoUpdate', 'autoUpdateEnabled', 'startAutoUpdate', 'archive:update-progress', 'auto-check', 'auto-found', 'installing', 'runAutoUpdate', 'auto-error']) {
  if (!updFinal.includes(marker)) fail('archive-updates.js sem atualizacao automatica no boot: ' + marker);
}
if (!customRendererFinal.includes("phase === 'auto-found'") || !customRendererFinal.includes("phase === 'installing'")) fail('renderer sem aviso de atualizacao automatica');
const indexHtmlFinal = fs.readFileSync(path.join(outDir, 'renderer', 'index.html'), 'utf8');
if (!indexHtmlFinal.includes('content="#07090d"') || indexHtmlFinal.includes('content="#000000"')) fail('renderer/index.html ainda com o fundo OLED preto puro');
if (!indexHtmlFinal.includes('archive-splash') || !indexHtmlFinal.includes('./archive-icon.png')) fail('renderer/index.html sem splash/icone do Archive');
// v2.11.0: sem copia de skills default para config/skills nem .opencode/skills; Auto WARP
// cobre "Free usage limit reached" e o erro de compactacao em linhas Error/Notice da cauda.
if (!pathsFinal.includes('pruneDefaultSkills') || !pathsFinal.includes("path.join(defaults, 'skills')") || pathsFinal.includes("'agents', 'skills'")) fail('paths.cjs ainda copia skills default para a config');
if (!skillsModuleFinal.includes('pruneDefaultSkills') || !skillsModuleFinal.includes('sameSkillTree') || !skillsModuleFinal.includes("const pruned = pruneDefaultSkills(defaultsSkills, target)")) fail('archive-skills.cjs sem poda das copias default de skills');
for (const marker of ['Free usage limit reached', 'Free models work in OpenCode', 'usage limit reached', 'Compaction summary reached the output token limit', 'compaction\\.failed', 'for (let i = rows.length - 1; i >= 0; i--)', "if (tag === 'UserMessage') break;", "if (tag !== 'Error' && tag !== 'Notice') continue;", 'limite grátis detectado na timeline']) {
  if (!customRendererFinal.includes(marker)) fail('renderer sem detector do Auto WARP v2.11.0: ' + marker);
}
if (customRendererFinal.includes("last.getAttribute('data-timeline-row') !== 'Error'") || customRendererFinal.includes('limite grátis detectado na última linha')) fail('renderer ainda olha so a ultima linha no Auto WARP');
for (const marker of ['new Set(AUTO_WARP_DISMISS', 'runAutoWarpCycle(key)']) {
  if (!customRendererFinal.includes(marker)) fail('renderer sem ciclo do Auto WARP: ' + marker);
}
const finalPkgCheck = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
if (finalPkgCheck.version !== '2.15.2') fail('package.json do app com versao ' + finalPkgCheck.version + ' (esperado 2.15.2)');
const runtimePkgCheck = JSON.parse(fs.readFileSync(path.join(runtimeDst, 'package.json'), 'utf8'));
if (runtimePkgCheck.version !== '2.15.2') fail('runtime/package.json com versao ' + runtimePkgCheck.version + ' (esperado 2.15.2)');
const rendererFinal = fs.readFileSync(rendererEntry, 'utf8');
if (!rendererFinal.includes('archiveHomeProject(e)') || !rendererFinal.includes('function archiveHomeProject(')) fail('filtro do projeto home ausente na store project do renderer');
if (!rendererFinal.includes('tabLayout:N(()=>`vertical`),tabPosition:N(()=>`vertical`),')) fail('renderer sem as abas laterais fixas (patch tabLayout/tabPosition ausente)');
if (!rendererFinal.includes('available:()=>!1,open:r.appearance.sidebarOpen')) fail('renderer sem o peek da sidebar neutralizado');
if (!rendererFinal.includes('I(zK,{children:`051 CODE`})')) fail('titulo da janela (solid-meta) sem 051 CODE no renderer');
if (!rendererFinal.includes('desktop-app-menu-heading`,children:`051 CODE`')) fail('cabecalho do menu do app sem 051 CODE no renderer');
if (/I\(zK,\{children:`Archive`\}\)/.test(rendererFinal)) fail('titulo da janela ainda esta apenas Archive no renderer');
for (const file of walk(path.join(outDir, 'renderer'))) {
  if (!/\.js$/.test(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes(' · Archive`')) fail('titulo dinamico ainda termina apenas em Archive: ' + path.basename(file));
}
const exeDir = path.join(install, 'electron');
if (!fs.existsSync(path.join(exeDir, '051Code.exe'))) fail('051Code.exe ausente');
for (const old of [legacyName('QXJ0aXZlQ29kZS5leGU='), 'ArchiveOpencode.exe', 'ArchiveCode.exe']) if (fs.existsSync(path.join(exeDir, old))) fail('executavel antigo ainda presente: ' + old);
for (const rel of ['main/index.js', 'main/' + desktopIndex, 'renderer/index.html', 'renderer/archive-custom.js', 'renderer/archive-tokens.css', 'renderer/' + 'assets/main-BRR-kxQm.js']) {
  const text = fs.readFileSync(path.join(outDir, rel), 'utf8');
  if (OLD_BRAND_RE.test(text)) fail('marca antiga restante em ' + rel);
}
// Nenhum dado pessoal do operador na arvore instalada (out + runtime): mesmo criterio do
// build-setup, com o slug publico do repositorio permitido. Case-sensitive.
const personalRe = /C:\\Users\\vulgo|ArChivE|aguiarjj|yakult|Gambiarra|CARCARA_JB|\[carcara\]|spiker\.txt/;
const scanExt = /\.(?:cjs|js|mjs|ps1|json|md|txt|html|css|cs|svg|bat|cmd|vbs)$/i;
const personalHits = [];
const scanTree = rootDir => {
  for (const file of walk(rootDir)) {
    if (!scanExt.test(file)) continue;
    const rel = path.relative(rootDir, file).split(path.sep).join('/');
    if (/node_modules/i.test(rel)) continue;
    let size = 0;
    try { size = fs.statSync(file).size; } catch { continue; }
    if (size > 4 * 1024 * 1024) continue;
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    const m = text.match(personalRe);
    if (m) personalHits.push(rel + ' :: ' + m[0]);
  }
};
scanTree(outDir);
scanTree(runtimeDst);
if (personalHits.length) fail('dado pessoal na instalacao: ' + personalHits.slice(0, 5).join(' | '));
log('validacao OK');
log('build concluido em', install);
