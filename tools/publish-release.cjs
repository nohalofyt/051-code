#!/usr/bin/env node
// Publica a release do 051 CODE no GitHub.
//   1. Empurra o main local (fast-forward) por git push com o token.
//   2. Cria (ou atualiza) a release da tag com 051Code-Setup.exe e o .sha256.
//   3. Confere tamanho e digest sha256 dos assets enviados.
//   4. Apaga as releases antigas e as tags delas (--keep-old desliga isso).
//
// Uso: node tools/publish-release.cjs [--tag v2.15.3] [--repo owner/name]
//        [--notes tools/release-notes-<tag>.md] [--dist dist] [--keep-old] [--dry-run]
// Token: GITHUB_TOKEN ou GH_TOKEN. Clássico: escopo repo.
// Fine-grained: Contents read/write + Releases read/write.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const project = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const flag = name => {
  const i = args.indexOf(name);
  if (i < 0) return null;
  const value = args[i + 1];
  return value && !value.startsWith('--') ? value : true;
};

const tag = String(typeof flag('--tag') === 'string' ? flag('--tag') : 'v2.15.3');
const repo = String(typeof flag('--repo') === 'string' ? flag('--repo') : (process.env.ARCHIVE_RELEASE_REPO || '')).trim();
if (!repo) { console.error('ERRO: informe --repo dono/repositorio (ou ARCHIVE_RELEASE_REPO) do GitHub que recebe a release.'); process.exit(1); }
const distDir = path.resolve(typeof flag('--dist') === 'string' ? flag('--dist') : path.join(project, 'dist'));
const notesFile = typeof flag('--notes') === 'string' ? path.resolve(flag('--notes')) : path.join(project, 'tools', 'release-notes-' + tag + '.md');
const keepOld = flag('--keep-old') !== null;
const dryRun = flag('--dry-run') !== null;
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

const API = 'https://api.github.com';
const UPLOADS = 'https://uploads.github.com';
const UA = '051-code-publish-release';
const VERSION = tag.replace(/^v/, '');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function log(...parts) {
  console.log('[release]', ...parts);
}

function fail(message) {
  console.error('[release] ERRO:', message);
  process.exit(1);
}

function git(...params) {
  const result = spawnSync('git', ['-C', project, ...params], { encoding: 'utf8', timeout: 120000 });
  if (result.error) fail('git ' + params.join(' ') + ': ' + result.error.message);
  return { status: result.status, stdout: (result.stdout || '').trim(), stderr: (result.stderr || '').trim() };
}

async function api(method, route, body, opts = {}) {
  const headers = {
    'User-Agent': UA,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(API + route, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(opts.timeout || 60000),
  });
  const text = await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = { message: text.slice(0, 300) }; }
  }
  if (!response.ok) {
    const message = (data && data.message) || response.statusText || 'HTTP ' + response.status;
    throw new HttpError(response.status, method + ' ' + route + ' -> HTTP ' + response.status + ': ' + message);
  }
  return data;
}

async function listReleases() {
  const all = [];
  for (let page = 1; page < 50; page++) {
    const batch = await api('GET', '/repos/' + repo + '/releases?per_page=100&page=' + page);
    if (!Array.isArray(batch)) fail('resposta inesperada de /releases: ' + JSON.stringify(batch).slice(0, 200));
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

// Push precisa ser git de verdade: a API de refs recusa sha que o remoto ainda nao tem.
// O token vai por env (GIT_CONFIG_*), fora da linha de comando e dos logs.
function pushMain() {
  const auth = Buffer.from('x-access-token:' + token).toString('base64');
  const result = spawnSync('git', ['-C', project, 'push', '--porcelain', 'origin', 'refs/heads/main:refs/heads/main'], {
    encoding: 'utf8',
    timeout: 300000,
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      GIT_ASKPASS: '',
      GIT_CONFIG_COUNT: '2',
      GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
      GIT_CONFIG_VALUE_0: 'AUTHORIZATION: Basic ' + auth,
      GIT_CONFIG_KEY_1: 'credential.helper',
      GIT_CONFIG_VALUE_1: '',
    },
  });
  if (result.error) fail('git push: ' + result.error.message);
  if (result.status !== 0) {
    const detail = ((result.stderr || '') + '\n' + (result.stdout || '')).replace(/Authorization: Basic \S+/gi, 'Authorization: Basic ***').trim().slice(0, 700);
    fail('git push falhou (exit ' + result.status + '): ' + detail);
  }
  const line = ((result.stdout || '').trim().split(/\r?\n/).pop() || 'refs/heads/main atualizado');
  log('git push main ok:', line.slice(0, 160));
}

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(file);
    stream.on('error', reject);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

function uploadAsset(releaseId, filePath, name) {
  const size = fs.statSync(filePath).size;
  const url = UPLOADS + '/repos/' + repo + '/releases/' + releaseId + '/assets?name=' + encodeURIComponent(name);
  return new Promise((resolve, reject) => {
    const request = https.request(url, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'User-Agent': UA,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(size),
      },
    }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let data = null;
        try { data = JSON.parse(text); } catch { data = { message: text.slice(0, 300) }; }
        if (response.statusCode >= 200 && response.statusCode < 300) resolve(data);
        else reject(new HttpError(response.statusCode, 'upload ' + name + ' -> HTTP ' + response.statusCode + ': ' + ((data && data.message) || '')));
      });
    });
    request.setTimeout(30 * 60 * 1000, () => request.destroy(new Error('upload de ' + name + ' sem progresso por 30 min')));
    request.on('error', reject);
    let sent = 0;
    let lastPct = -1;
    const stream = fs.createReadStream(filePath);
    stream.on('data', chunk => {
      sent += chunk.length;
      const pct = Math.floor((sent / size) * 100);
      if (pct >= lastPct + 10) {
        lastPct = pct;
        log('upload ' + name + ': ' + pct + '% (' + (sent / 1048576).toFixed(0) + ' / ' + (size / 1048576).toFixed(0) + ' MB)');
      }
    });
    stream.on('error', error => request.destroy(error));
    stream.pipe(request);
  });
}

async function uploadWithRetry(releaseId, filePath, name) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await uploadAsset(releaseId, filePath, name);
    } catch (error) {
      if (attempt === 2) throw error;
      log('upload ' + name + ' falhou (' + error.message + '); tentando de novo');
    }
  }
}

async function main() {
  const headResult = git('rev-parse', 'refs/heads/main');
  if (headResult.status !== 0) fail('nao achei refs/heads/main no repositorio local');
  const head = headResult.stdout;
  const dirty = git('status', '--porcelain').stdout;
  log('repositorio:', project);
  log('HEAD de main:', head);
  if (dirty) log('AVISO: working tree com mudancas nao commitadas (nao entram no push):', dirty.split(/\r?\n/).slice(0, 6).join(' | '));

  const exePath = path.join(distDir, '051Code-Setup.exe');
  const shaPath = exePath + '.sha256';
  if (!fs.existsSync(exePath)) fail('instalador ausente: ' + exePath + ' (rode tools/build-setup.cjs e tools/finalize-setup.cjs antes)');
  if (!fs.existsSync(shaPath)) fail('arquivo de hash ausente: ' + shaPath);
  const declaredSha = (fs.readFileSync(shaPath, 'utf8').trim().split(/\s+/)[0] || '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(declaredSha)) fail('sha256 invalido em ' + shaPath + ': ' + declaredSha.slice(0, 80));
  const exeBytes = fs.statSync(exePath).size;
  log('conferindo sha256 do instalador local (' + (exeBytes / 1048576).toFixed(1) + ' MB)...');
  const actualSha = await sha256File(exePath);
  if (actualSha !== declaredSha) fail('sha256 do exe (' + actualSha + ') difere do .sha256 (' + declaredSha + ')');
  log('asset local: 051Code-Setup.exe ' + exeBytes + ' bytes sha256 ' + declaredSha);
  log('asset local: 051Code-Setup.exe.sha256 ' + fs.statSync(shaPath).size + ' bytes');

  let body;
  if (fs.existsSync(notesFile)) body = fs.readFileSync(notesFile, 'utf8').trim();
  else body = '## 051 CODE ' + VERSION + '\n\nInstalador em `051Code-Setup.exe`; SHA-256 em `051Code-Setup.exe.sha256`.\n\nSHA-256: `' + declaredSha + '` (' + exeBytes + ' bytes)';
  if (!body) fail('notas da release vazias: ' + notesFile);

  const releasesBefore = await listReleases();
  const existing = releasesBefore.find(release => release.tag_name === tag) || null;
  const oldReleases = releasesBefore.filter(release => release.tag_name !== tag);
  const remoteRef = await api('GET', '/repos/' + repo + '/git/ref/heads/main');
  const remoteSha = remoteRef && remoteRef.object ? remoteRef.object.sha : '';

  log('release ' + tag + ': ' + (existing ? 'ja existe (id ' + existing.id + '), sera atualizada' : 'sera criada'));
  log('releases antigas que serao apagadas: ' + oldReleases.length + (oldReleases.length ? ' -> ' + oldReleases.map(r => r.tag_name).join(', ') : ''));

  if (dryRun) {
    log('--- DRY RUN (nada e alterado) ---');
    log('main remoto:', remoteSha || '(sem leitura)', '| local:', head, remoteSha === head ? '(igual)' : '(sera empurrado se for fast-forward)');
    for (const release of releasesBefore) {
      log((release.tag_name === tag ? 'MANTER  ' : 'APAGAR  ') + release.tag_name + '  id=' + release.id + '  assets=' + (release.assets || []).map(a => a.name + '(' + a.size + ')').join(','));
    }
    return;
  }

  if (!token) fail('sem token: defina GITHUB_TOKEN ou GH_TOKEN (escopo repo; fine-grained: Contents + Releases read/write)');

  const me = await api('GET', '/user');
  log('token de:', me && me.login);
  const repoInfo = await api('GET', '/repos/' + repo);
  const canPush = repoInfo && repoInfo.permissions ? repoInfo.permissions.push : null;
  if (canPush === false) fail('o token nao tem permissao de push em ' + repo);

  // 1. main (fast-forward)
  if (remoteSha !== head) {
    const fetched = git('fetch', 'origin', 'main');
    if (fetched.status !== 0) log('git fetch origin main falhou (seguindo com o que existe local):', fetched.stderr.slice(0, 200));
    const ancestor = git('merge-base', '--is-ancestor', remoteSha, head);
    if (ancestor.status !== 0) fail('main remoto (' + remoteSha + ') tem commits fora do main local (' + head + '); faca merge/rebase antes de publicar');
    log('empurrando main: ' + remoteSha + ' -> ' + head);
    pushMain();
    const after = await api('GET', '/repos/' + repo + '/git/ref/heads/main');
    const afterSha = after && after.object ? after.object.sha : '';
    if (afterSha !== head) fail('o main remoto nao foi para ' + head + ' (esta em ' + (afterSha || '?') + ')');
    git('fetch', 'origin', 'main');
  } else {
    log('main remoto ja esta em ' + head);
  }

  // 2. release
  let remoteTagSha = '';
  try {
    const tagRef = await api('GET', '/repos/' + repo + '/git/ref/tags/' + encodeURIComponent(tag));
    if (tagRef && tagRef.object) {
      if (tagRef.object.type === 'commit') remoteTagSha = tagRef.object.sha;
      else if (tagRef.object.type === 'tag') {
        const tagObj = await api('GET', '/repos/' + repo + '/git/tags/' + tagRef.object.sha);
        remoteTagSha = tagObj && tagObj.object ? tagObj.object.sha : '';
      }
    }
  } catch (error) {
    if (!(error instanceof HttpError && error.status === 404)) throw error;
  }
  if (remoteTagSha && remoteTagSha !== head) fail('tag remota ' + tag + ' ja existe apontando para ' + remoteTagSha + ', diferente de ' + head);
  let release;
  if (existing) {
    release = await api('PATCH', '/repos/' + repo + '/releases/' + existing.id, { name: tag, body, draft: false, prerelease: false });
    log('release atualizada: id', release.id);
  } else {
    release = await api('POST', '/repos/' + repo + '/releases', { tag_name: tag, target_commitish: head, name: tag, body, draft: false, prerelease: false });
    log('release criada: id', release.id, 'tag', release.tag_name);
  }
  if (!release || !release.id) fail('release sem id na resposta');
  if (release.tag_name !== tag) fail('tag da release divergente: ' + release.tag_name);

  // 3. assets
  const assets = [
    { file: exePath, name: '051Code-Setup.exe', size: exeBytes, sha: declaredSha },
    { file: shaPath, name: '051Code-Setup.exe.sha256', size: fs.statSync(shaPath).size, sha: null },
  ];
  const currentAssets = await api('GET', '/repos/' + repo + '/releases/' + release.id + '/assets?per_page=100');
  for (const asset of assets) {
    const sameName = (currentAssets || []).filter(item => item.name === asset.name);
    for (const item of sameName) {
      await api('DELETE', '/repos/' + repo + '/releases/assets/' + item.id);
      log('asset anterior removido:', item.name, 'id', item.id);
    }
  }
  for (const asset of assets) {
    log('enviando ' + asset.name + ' (' + asset.size + ' bytes)...');
    const started = Date.now();
    const uploaded = await uploadWithRetry(release.id, asset.file, asset.name);
    if (!uploaded || uploaded.size !== asset.size) fail('asset ' + asset.name + ' com tamanho errado apos upload: ' + (uploaded && uploaded.size) + ' != ' + asset.size);
    if (asset.sha && uploaded.digest && uploaded.digest !== 'sha256:' + asset.sha) fail('digest do asset ' + asset.name + ' divergente: ' + uploaded.digest);
    log('asset ' + asset.name + ' enviado: ' + uploaded.size + ' bytes' + (uploaded.digest ? ' digest ' + uploaded.digest : '') + ' em ' + ((Date.now() - started) / 1000).toFixed(0) + 's');
  }

  // 4. apaga as antigas
  if (!keepOld) {
    const releasesNow = await listReleases();
    const toDelete = releasesNow.filter(item => item.tag_name !== tag);
    for (const item of toDelete) {
      await api('DELETE', '/repos/' + repo + '/releases/' + item.id);
      log('release apagada:', item.tag_name, '(id ' + item.id + ')');
      try {
        await api('DELETE', '/repos/' + repo + '/git/refs/tags/' + encodeURIComponent(item.tag_name));
        log('tag apagada:', item.tag_name);
      } catch (error) {
        if (error instanceof HttpError && (error.status === 404 || error.status === 422)) log('tag ' + item.tag_name + ' ja nao existia');
        else throw error;
      }
    }
    const remaining = await listReleases();
    if (remaining.length !== 1 || remaining[0].tag_name !== tag) {
      fail('estado final inesperado nas releases: ' + remaining.map(item => item.tag_name).join(', '));
    }
  }

  const finalList = await listReleases();
  log('OK — release', tag + ':', release.html_url);
  log('releases no repositorio agora:', finalList.map(item => item.tag_name).join(', ') || '(nenhuma)');
}

main().catch(error => {
  fail(error && error.message ? error.message : String(error));
});
