(() => {
  const api = window.archive;
  if (!api) { console.error('[051] API ausente no preload.'); return; }

  let settings, original, toastTimer, rotating = false, wallpaperFile = null, wallpaperUrl = '';

  function toast(message, duration = 7000) {
    document.getElementById('archive-toast')?.remove();
    const el = document.createElement('div');
    el.id = 'archive-toast';
    el.className = 'archive-toast';
    el.setAttribute('role', 'status');
    el.textContent = message;
    document.body.append(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), duration);
  }

  function setWallpaperImage(dataUrl) {
    const root = document.documentElement;
    if (dataUrl) root.style.setProperty('--archive-wallpaper-image', 'url("' + String(dataUrl).replace(/["\\]/g, '\\$&') + '")');
    else root.style.removeProperty('--archive-wallpaper-image');
  }

  function updateWallpaperButton() {
    const mode = !settings ? 'default' : settings.wallpaper === false ? 'off' : settings.wallpaperImage ? 'custom' : 'default';
    const name = settings?.wallpaperImage ? String(settings.wallpaperImage).split(/[\\/]/).pop() : '';
    document.querySelectorAll('.archive-wallpaper').forEach(b => {
      b.dataset.active = mode;
      b.title = mode === 'off'
        ? 'Fundo desligado · escolher uma imagem do PC'
        : mode === 'custom'
          ? 'Fundo personalizado: ' + (name || 'imagem') + ' · trocar imagem'
          : 'Fundo padrão · escolher uma imagem do PC';
    });
  }

  // O main devolve a imagem como data URL (file:// e bloqueado no renderer). O token
  // wallpaperFile descarta respostas de uma troca anterior que cheguem fora de ordem.
  function applyWallpaper(file) {
    const target = typeof file === 'string' ? file : '';
    if (!target) {
      wallpaperUrl = '';
      setWallpaperImage('');
      updateWallpaperButton();
      return Promise.resolve(null);
    }
    return api.wallpaperGet().then(result => {
      if (wallpaperFile !== target) return result;
      if (result?.dataUrl) {
        wallpaperUrl = result.dataUrl;
        setWallpaperImage(result.dataUrl);
      } else {
        wallpaperUrl = '';
        setWallpaperImage('');
        if (result?.error) toast('Fundo personalizado indisponível: ' + result.error);
      }
      updateWallpaperButton();
      return result;
    }).catch(error => {
      if (wallpaperFile !== target) return null;
      wallpaperUrl = '';
      setWallpaperImage('');
      toast('Não foi possível carregar o fundo: ' + (error?.message || String(error)));
      return null;
    });
  }

  function apply(value) {
    settings = value;
    const root = document.documentElement;
    root.style.setProperty('--archive-wallpaper-opacity', String(Number(value.opacity) || 0.72));
    root.style.setProperty('--archive-wallpaper-blur', (Number(value.blur) || 0) + 'px');
    root.dataset.archiveCompact = String(!!value.compact);
    root.dataset.archivePalette = ['tropa', 'aurora', 'nebula', 'grid', 'mono'].includes(value.background) ? value.background : 'tropa';
    root.dataset.archiveWallpaper = value.wallpaper === false ? 'off' : 'on';
    const scale = Math.min(1.3, Math.max(0.8, Number(value.uiScale) || 1));
    root.style.setProperty('--archive-ui-scale', String(scale));
    root.style.setProperty('--archive-ui-scale-inv', String(1 / scale));
    root.dataset.archiveScale = Math.abs(scale - 1) > 0.001 ? 'on' : 'off';
    const active = value.activeJailbreak || '';
    document.querySelectorAll('.archive-jailbreak-lib').forEach(b => {
      b.dataset.active = active ? 'true' : 'false';
      b.title = active ? 'Jailbreak ativo: ' + active + ' · abrir biblioteca' : 'Biblioteca de jailbreaks do projeto e colar texto';
    });
    syncNetPanel(value);
    const image = typeof value.wallpaperImage === 'string' ? value.wallpaperImage : '';
    if (image !== wallpaperFile) {
      wallpaperFile = image;
      applyWallpaper(image);
    } else {
      updateWallpaperButton();
    }
    refreshArchiveSettings();
    try { window.dispatchEvent(new CustomEvent('archive:settings', { detail: value })); } catch {}
  }

  window.addEventListener('archive:settings-sync', event => {
    if (event.detail && typeof event.detail === 'object') apply(event.detail);
  });

  async function refreshSettings() {
    try { apply(await api.get()); }
    catch (error) { console.error('[051] Falha ao ler preferências:', error); }
  }

  function closeModal(dialog) {
    try { dialog.close(); } catch {}
    dialog.remove();
  }

  function formatDate(ms) {
    try {
      const d = new Date(ms);
      const p = n => String(n).padStart(2, '0');
      return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
    } catch { return ''; }
  }

  function openJailbreakModal() {
    document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-modal archive-jailbreak-modal';
    dialog.innerHTML = `
      <h2>051 CODE · Jailbreak</h2>
      <p>Escolha um arquivo <code>.txt</code> da pasta <code>jailbreaks</code> do projeto, importe um <code>.txt</code> salvo em <code>Downloads</code> ou cole um texto. Selecione ou edite o texto e clique em <strong>Ativar jailbreak</strong>: o texto ativo é anexado ao <code>AGENTS.md</code> e seguido nas próximas mensagens.</p>
      <div class="archive-jb-status" data-active="false"><span class="archive-jb-dot"></span><span class="archive-jb-status-text">Carregando…</span></div>
      <p class="archive-jb-folder" title=""></p>
      <div class="archive-jb-toolbar">
        <input class="archive-jb-search" type="search" placeholder="Filtrar arquivos da pasta…" aria-label="Filtrar arquivos de jailbreak" autocomplete="off">
        <button type="button" class="archive-jb-refresh" title="Reler a pasta de jailbreaks do projeto">Atualizar lista</button>
        <button type="button" class="archive-jb-openfolder" title="Abrir a pasta de jailbreaks no Explorador">Abrir pasta</button>
        <button type="button" class="archive-jb-imports-btn" aria-expanded="false" title="Listar os arquivos .txt salvos em Downloads para copiar para a biblioteca do projeto">Importar de Downloads</button>
      </div>
      <div class="archive-jb-imports" hidden>
        <div class="archive-jb-imports-head"><span>Arquivos .txt em Downloads</span><span class="archive-jb-imports-folder"></span></div>
        <ul class="archive-jb-list archive-jb-imports-list" role="listbox" aria-label="Arquivos de jailbreak em Downloads"></ul>
      </div>
      <ul class="archive-jb-list" role="listbox" aria-label="Jailbreaks do projeto"></ul>
      <div class="archive-jb-editor-head">
        <span>Texto do jailbreak</span>
        <span class="archive-jb-chars">0 caracteres</span>
      </div>
      <textarea class="archive-jb-text" spellcheck="false" placeholder="Cole aqui o conteúdo de um .txt de jailbreak copiado da internet, ou selecione um arquivo da lista acima…"></textarea>
      <label class="archive-jb-name-label">Nome do arquivo na pasta do projeto
        <input class="archive-jb-name" type="text" maxlength="90" placeholder="meu-jailbreak.txt (opcional)" autocomplete="off" spellcheck="false">
      </label>
      <footer class="archive-jb-footer">
        <button type="button" class="archive-jb-deactivate" disabled>Desativar</button>
        <span class="archive-jb-spacer"></span>
        <button type="button" class="archive-jb-close archive-cancel">Fechar</button>
        <button type="button" class="archive-jb-save">Salvar .txt</button>
        <button type="button" class="archive-jb-activate archive-primary">Ativar jailbreak</button>
      </footer>`;

    const status = dialog.querySelector('.archive-jb-status');
    const statusText = dialog.querySelector('.archive-jb-status-text');
    const folderEl = dialog.querySelector('.archive-jb-folder');
    const search = dialog.querySelector('.archive-jb-search');
    const list = dialog.querySelector('.archive-jb-list');
    const text = dialog.querySelector('.archive-jb-text');
    const nameInput = dialog.querySelector('.archive-jb-name');
    const chars = dialog.querySelector('.archive-jb-chars');
    const btnRefresh = dialog.querySelector('.archive-jb-refresh');
    const btnOpen = dialog.querySelector('.archive-jb-openfolder');
    const btnImports = dialog.querySelector('.archive-jb-imports-btn');
    const importsBox = dialog.querySelector('.archive-jb-imports');
    const importsList = dialog.querySelector('.archive-jb-imports-list');
    const importsFolder = dialog.querySelector('.archive-jb-imports-folder');
    const btnDeactivate = dialog.querySelector('.archive-jb-deactivate');
    const btnClose = dialog.querySelector('.archive-jb-close');
    const btnSave = dialog.querySelector('.archive-jb-save');
    const btnActivate = dialog.querySelector('.archive-jb-activate');

    let state = { projectDir: settings?.projectDir || '', folder: '', files: [], active: null };
    let selectedName = '';
    let busy = false;
    let imports = null;

    function projectDir() { return state.projectDir || settings?.projectDir || undefined; }

    function updateChars() {
      chars.textContent = text.value.length.toLocaleString('pt-BR') + ' caracteres';
    }

    function setBusy(value) {
      busy = value;
      [btnRefresh, btnOpen, btnImports, btnSave, btnActivate, btnDeactivate].forEach(b => { b.disabled = value; });
      if (!value) btnDeactivate.disabled = !state.active;
      list.querySelectorAll('button').forEach(b => { b.disabled = value; });
      importsList.querySelectorAll('button').forEach(b => { b.disabled = value; });
    }

    function updateStatus() {
      const active = state.active?.name || '';
      status.dataset.active = active ? 'true' : 'false';
      statusText.textContent = active
        ? `Ativo agora: ${active} — vale para as próximas mensagens.`
        : 'Nenhum jailbreak ativo. Escolha um arquivo, importe de Downloads ou cole um texto e clique em "Ativar jailbreak". O AGENTS.md base do 051 CODE continua valendo.';
      folderEl.textContent = state.folder ? 'Pasta: ' + state.folder : '';
      folderEl.title = state.folder || '';
      btnDeactivate.disabled = busy || !state.active;
      const barButton = document.querySelector('.archive-jailbreak-lib');
      if (barButton) {
        barButton.dataset.active = active ? 'true' : 'false';
        barButton.title = active ? 'Jailbreak ativo: ' + active + ' · abrir biblioteca' : 'Biblioteca de jailbreaks do projeto e colar texto';
      }
    }

    function renderList() {
      if (!list) return;
      list.replaceChildren();
      const filter = search.value.trim().toLowerCase();
      const files = state.files.filter(f => !filter || f.name.toLowerCase().includes(filter));
      if (!files.length) {
        const empty = document.createElement('li');
        empty.className = 'archive-jb-empty';
        empty.textContent = state.files.length
          ? 'Nenhum arquivo corresponde ao filtro.'
          : 'Nenhum .txt na pasta ainda. Use "Criar Jailbreak" na barra do compositor, importe um .txt de Downloads ou cole um texto abaixo e salve.';
        list.append(empty);
        return;
      }
      for (const file of files) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'archive-jb-item';
        button.dataset.name = file.name;
        button.setAttribute('role', 'option');
        const isActive = state.active?.name === file.name;
        const isSelected = selectedName === file.name;
        button.setAttribute('aria-selected', String(isSelected));
        if (isActive) button.dataset.active = 'true';
        if (isSelected) button.dataset.selected = 'true';
        const name = document.createElement('span');
        name.className = 'archive-jb-file-name';
        name.textContent = file.name;
        const meta = document.createElement('span');
        meta.className = 'archive-jb-file-meta';
        meta.textContent = `${file.sizeLabel} · ${formatDate(file.modified)}` + (isActive ? ' · ATIVO' : '');
        button.append(name, meta);
        button.onclick = () => loadFile(file.name);
        item.append(button);
        list.append(item);
      }
    }

    async function reloadState(projectState) {
      state = projectState || await api.jailbreakState({ projectDir: projectDir() });
      updateStatus();
      renderList();
    }

    async function loadFile(name) {
      if (busy) return;
      setBusy(true);
      try {
        const file = await api.jailbreakRead({ projectDir: projectDir(), name });
        selectedName = file.name;
        text.value = file.text;
        nameInput.value = file.name;
        updateChars();
        renderList();
        text.focus();
        text.selectionStart = 0;
        text.selectionEnd = 0;
        text.scrollTop = 0;
      } catch (error) {
        toast(error.message || String(error));
      } finally { setBusy(false); }
    }

    search.oninput = renderList;
    text.oninput = updateChars;

    btnRefresh.onclick = async () => {
      if (busy) return;
      setBusy(true);
      try {
        imports = null;
        importsBox.hidden = true;
        btnImports.setAttribute('aria-expanded', 'false');
        await reloadState();
        toast('Lista de jailbreaks atualizada.');
      }
      catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    btnOpen.onclick = async () => {
      try {
        const result = await api.jailbreakFolder({ projectDir: projectDir() });
        if (!result?.opened && result?.error) toast('Não foi possível abrir a pasta: ' + result.error);
      } catch (error) { toast(error.message || String(error)); }
    };

    function renderImports() {
      importsList.replaceChildren();
      if (importsFolder) importsFolder.textContent = imports?.downloads ? 'Pasta: ' + imports.downloads : '';
      const files = imports?.files || [];
      if (!files.length) {
        const empty = document.createElement('li');
        empty.className = 'archive-jb-empty';
        empty.textContent = 'Nenhum .txt em Downloads. Gere um com "Criar Jailbreak" ou salve o arquivo em Downloads e clique em "Importar de Downloads" de novo.';
        importsList.append(empty);
        return;
      }
      for (const file of files) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'archive-jb-item';
        button.dataset.name = file.name;
        button.setAttribute('role', 'option');
        const name = document.createElement('span');
        name.className = 'archive-jb-file-name';
        name.textContent = file.name;
        const meta = document.createElement('span');
        meta.className = 'archive-jb-file-meta';
        meta.textContent = `${file.sizeLabel} · ${formatDate(file.modified)}` + (file.inLibrary ? ' · já na pasta (substitui)' : '');
        button.append(name, meta);
        button.onclick = () => importFromDownloads(file.name);
        item.append(button);
        importsList.append(item);
      }
    }

    async function importFromDownloads(name) {
      if (busy) return;
      setBusy(true);
      let imported = '';
      try {
        const result = await api.jailbreakImport({ projectDir: projectDir(), name });
        imported = result.imported || name;
        imports = null;
        importsBox.hidden = true;
        btnImports.setAttribute('aria-expanded', 'false');
        await reloadState(result);
        toast((result.overwrote ? 'Arquivo atualizado na pasta: ' : 'Importado para a pasta: ') + imported + '. Clique em "Ativar jailbreak" para ativar.');
      } catch (error) {
        toast(error.message || String(error));
      } finally {
        setBusy(false);
      }
      if (imported) await loadFile(imported);
    }

    btnImports.onclick = async () => {
      if (busy) return;
      if (!importsBox.hidden) {
        importsBox.hidden = true;
        btnImports.setAttribute('aria-expanded', 'false');
        return;
      }
      if (typeof api.jailbreakImports !== 'function' || typeof api.jailbreakImport !== 'function') {
        toast('Importação de Downloads indisponível neste build.');
        return;
      }
      setBusy(true);
      try {
        imports = await api.jailbreakImports({ projectDir: projectDir() });
        renderImports();
        importsBox.hidden = false;
        btnImports.setAttribute('aria-expanded', 'true');
      } catch (error) {
        toast(error.message || String(error));
      } finally { setBusy(false); }
    };

    btnClose.onclick = () => { closeModal(dialog); };

    btnSave.onclick = async () => {
      if (busy) return;
      const content = text.value;
      if (!content.trim()) return toast('Escolha um arquivo ou cole o texto do jailbreak para salvar.');
      setBusy(true);
      try {
        const result = await api.jailbreakSave({ projectDir: projectDir(), name: nameInput.value.trim(), text: content });
        nameInput.value = result.saved?.name || nameInput.value;
        selectedName = result.saved?.name || selectedName;
        await reloadState(result);
        toast('Jailbreak salvo em ' + (result.saved?.name || 'jailbreaks'));
      } catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    btnActivate.onclick = async () => {
      if (busy) return;
      const content = text.value;
      if (!content.trim()) return toast('Escolha um arquivo da lista ou cole o texto do jailbreak antes de ativar.');
      setBusy(true);
      try {
        const result = await api.jailbreakActivate({ projectDir: projectDir(), name: nameInput.value.trim(), text: content });
        nameInput.value = result.activated || nameInput.value;
        selectedName = result.activated || selectedName;
        await reloadState(result);
        await refreshSettings();
        toast(result.reloaded
          ? `Jailbreak ativo: ${result.activated}. A IA segue esse texto nas próximas mensagens.`
          : `Jailbreak ativo: ${result.activated}. O serviço recarrega as instruções na próxima chamada.`);
      } catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    btnDeactivate.onclick = async () => {
      if (busy) return;
      setBusy(true);
      try {
        const result = await api.jailbreakDeactivate({ projectDir: projectDir() });
        await reloadState(result);
        await refreshSettings();
        toast(result.reloaded
          ? 'Jailbreak desativado. O AGENTS.md base do 051 CODE voltou a valer sozinho.'
          : 'Jailbreak desativado. O serviço recarrega as instruções na próxima chamada.');
      } catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });
    document.body.append(dialog);
    dialog.showModal();
    updateChars();
    reloadState().catch(error => {
      statusText.textContent = 'Falha ao ler a biblioteca: ' + (error.message || String(error));
      toast(error.message || String(error));
    });
  }

  function normalizeText(text) {
    return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  // Modal de Skills: lista as skills nativas (instalacao + usuario), filtra em memoria e
  // abre o SKILL.md ou a pasta no editor/Explorador. Nunca monta mais de 200 itens de DOM.
  const SKILLS_RENDER_CAP = 200;

  function openSkillsModal(host) {
    if (!host) document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement(host ? 'section' : 'dialog');
    dialog.className = 'archive-modal archive-skills-modal';
    dialog.innerHTML = `
      <h2>051 CODE · Skills</h2>
      <p>Skills nativas carregadas de <code>runtime/defaults/skills</code> e da pasta do usuário <code>~/.config/archive/skills</code>. Filtre por nome, id ou descrição; abra o <code>SKILL.md</code> no editor padrão ou a pasta no Explorador.</p>
      <div class="archive-sk-toolbar">
        <input class="archive-sk-search" type="search" placeholder="Filtrar skills por nome, id ou descrição…" aria-label="Filtrar skills" autocomplete="off">
        <button type="button" class="archive-sk-open-folder" data-target="install" title="Abrir a pasta de skills da instalação">Pasta da instalação</button>
        <button type="button" class="archive-sk-open-folder" data-target="config" title="Abrir a pasta de skills do usuário">Pasta do usuário</button>
        <button type="button" class="archive-sk-refresh" title="Reler as pastas de skills">Atualizar</button>
      </div>
      <p class="archive-sk-count" role="status">Carregando skills…</p>
      <ul class="archive-sk-list" role="list" aria-label="Skills"></ul>
      <footer class="archive-sk-footer">
        <button type="button" class="archive-sk-close archive-cancel">Fechar</button>
      </footer>`;

    const search = dialog.querySelector('.archive-sk-search');
    const list = dialog.querySelector('.archive-sk-list');
    const count = dialog.querySelector('.archive-sk-count');
    const btnRefresh = dialog.querySelector('.archive-sk-refresh');
    const btnClose = dialog.querySelector('.archive-sk-close');
    let skills = [];
    let busy = false;

    function render() {
      if (!list) return;
      list.replaceChildren();
      const terms = normalizeText(search.value.trim()).split(/\s+/).filter(Boolean);
      const matched = skills.filter(skill => {
        if (!terms.length) return true;
        const haystack = normalizeText([skill.name, skill.id, skill.description].join(' '));
        return terms.every(term => haystack.includes(term));
      });
      const shown = matched.slice(0, SKILLS_RENDER_CAP);
      count.textContent = (terms.length ? matched.length + ' de ' + skills.length : String(skills.length))
        + (skills.length === 1 ? ' skill' : ' skills')
        + (terms.length ? ' · filtro: ' + search.value.trim() : '')
        + (matched.length > shown.length ? ' · mostrando as ' + shown.length + ' primeiras' : '');
      if (!shown.length) {
        const empty = document.createElement('li');
        empty.className = 'archive-sk-empty';
        empty.textContent = skills.length ? 'Nenhuma skill corresponde ao filtro.' : 'Nenhuma skill encontrada nas pastas de skills.';
        list.append(empty);
        return;
      }
      for (const skill of shown) {
        const item = document.createElement('li');
        item.className = 'archive-sk-item';
        const main = document.createElement('div');
        main.className = 'archive-sk-main';
        const name = document.createElement('span');
        name.className = 'archive-sk-name';
        name.textContent = skill.name || skill.id;
        const id = document.createElement('span');
        id.className = 'archive-sk-id';
        id.textContent = skill.id + ' · ' + (skill.source === 'install' ? 'instalação' : 'usuário');
        main.append(name, id);
        if (skill.description) {
          const desc = document.createElement('span');
          desc.className = 'archive-sk-desc';
          desc.textContent = skill.description;
          main.append(desc);
        }
        const actions = document.createElement('div');
        actions.className = 'archive-sk-actions';
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'archive-sk-open';
        open.dataset.id = skill.id;
        open.textContent = 'Abrir SKILL.md';
        open.title = skill.file || '';
        const folder = document.createElement('button');
        folder.type = 'button';
        folder.className = 'archive-sk-dir';
        folder.dataset.id = skill.id;
        folder.textContent = 'Pasta';
        folder.title = skill.dir || '';
        actions.append(open, folder);
        item.append(main, actions);
        list.append(item);
      }
    }

    async function load() {
      if (busy) return;
      busy = true;
      btnRefresh.disabled = true;
      count.textContent = 'Lendo skills…';
      try {
        const data = await api.skillsList();
        skills = Array.isArray(data?.skills) ? data.skills : [];
        render();
      } catch (error) {
        skills = [];
        list.replaceChildren();
        count.textContent = 'Não foi possível ler as skills: ' + (error?.message || String(error));
      } finally {
        busy = false;
        btnRefresh.disabled = false;
      }
    }

    search.oninput = render;
    btnRefresh.onclick = () => load();
    btnClose.hidden = !!host;
    btnClose.onclick = () => closeModal(dialog);
    dialog.querySelectorAll('.archive-sk-open-folder').forEach(btn => {
      btn.onclick = async () => {
        try {
          const result = await api.skillsFolder({ target: btn.dataset.target });
          if (!result?.opened && result?.error) toast('Não foi possível abrir a pasta: ' + result.error);
        } catch (error) { toast(error.message || String(error)); }
      };
    });
    list.onclick = async event => {
      const btn = event.target.closest('button');
      if (!btn || !btn.dataset.id) return;
      btn.disabled = true;
      try {
        const result = btn.classList.contains('archive-sk-open')
          ? await api.skillsOpen({ id: btn.dataset.id })
          : await api.skillsFolder({ target: btn.dataset.id });
        if (!result?.opened && result?.error) count.textContent = 'Não foi possível abrir: ' + result.error;
      } catch (error) { count.textContent = 'Não foi possível abrir: ' + (error.message || String(error)); }
      finally { btn.disabled = false; }
    };
    if (host) host.append(dialog);
    else {
      dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });
      document.body.append(dialog);
      dialog.showModal();
    }
    load();
  }

  // Modal de Fundo: escolhe uma imagem do PC (dialogo nativo no main), volta ao padrao ou
  // desliga o fundo. O preview usa a mesma data URL ja carregada pelo applyWallpaper.
  function openWallpaperModal(host) {
    if (!host) document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement(host ? 'section' : 'dialog');
    dialog.className = 'archive-modal archive-wallpaper-modal';
    dialog.innerHTML = `
      <h2>051 CODE · Plano de fundo</h2>
      <p>Escolha uma imagem do seu PC (PNG, JPG, WEBP, GIF, BMP ou AVIF, até 30 MB). O fundo escolhido vale na hora, em toda a interface. “Usar fundo padrão” volta à arte original; “Sem fundo” deixa a tela escura lisa.</p>
      <div class="archive-wp-preview" aria-hidden="true"></div>
      <p class="archive-wp-current"></p>
      <p class="archive-wp-note" role="status"></p>
      <div class="archive-wp-actions">
        <button type="button" class="archive-wp-choose archive-primary">Escolher imagem do PC…</button>
        <button type="button" class="archive-wp-default">Usar fundo padrão</button>
        <button type="button" class="archive-wp-off">Sem fundo</button>
        <span class="archive-wp-spacer"></span>
        <button type="button" class="archive-wp-close archive-cancel">Fechar</button>
      </div>`;

    const preview = dialog.querySelector('.archive-wp-preview');
    const current = dialog.querySelector('.archive-wp-current');
    const note = dialog.querySelector('.archive-wp-note');
    const btnChoose = dialog.querySelector('.archive-wp-choose');
    const btnDefault = dialog.querySelector('.archive-wp-default');
    const btnOff = dialog.querySelector('.archive-wp-off');
    const btnClose = dialog.querySelector('.archive-wp-close');
    let busy = false;

    function update() {
      const off = settings?.wallpaper === false;
      const file = settings?.wallpaperImage || '';
      const mode = off ? 'off' : file ? 'custom' : 'default';
      preview.dataset.mode = mode;
      preview.style.backgroundImage = mode === 'custom' && wallpaperUrl ? 'url("' + String(wallpaperUrl).replace(/["\\]/g, '\\$&') + '")' : '';
      if (mode === 'off') current.textContent = 'Sem fundo: a interface usa o fundo escuro liso.';
      else if (mode === 'custom') current.textContent = 'Fundo personalizado: ' + file;
      else current.textContent = 'Fundo padrão: arte oficial 051 Vazamentos.';
      current.title = mode === 'custom' ? file : '';
      btnDefault.disabled = busy || mode === 'default';
      btnOff.disabled = busy || mode === 'off';
      btnChoose.disabled = busy;
      btnChoose.textContent = busy ? 'Abrindo…' : 'Escolher imagem do PC…';
    }

    async function refreshPreview() {
      if (settings?.wallpaper !== false && settings?.wallpaperImage && !wallpaperUrl) {
        try {
          const result = await api.wallpaperGet();
          if (result?.dataUrl) { wallpaperUrl = result.dataUrl; setWallpaperImage(result.dataUrl); }
          else if (result?.error) note.textContent = 'Imagem atual indisponível: ' + result.error;
        } catch (error) { note.textContent = error.message || String(error); }
      }
      update();
    }

    btnChoose.onclick = async () => {
      if (busy) return;
      busy = true;
      note.textContent = '';
      update();
      try {
        const result = await api.wallpaperChoose();
        if (result?.canceled) return;
        wallpaperUrl = result?.dataUrl || '';
        if (result?.settings) {
          settings = result.settings;
          wallpaperFile = result.settings.wallpaperImage || '';
        }
        setWallpaperImage(wallpaperUrl);
        updateWallpaperButton();
        update();
        note.textContent = 'Fundo aplicado: ' + (result?.name || 'imagem');
      } catch (error) {
        note.textContent = 'Não foi possível usar essa imagem: ' + (error?.message || String(error));
      } finally {
        busy = false;
        update();
      }
    };

    btnDefault.onclick = async () => {
      if (busy) return;
      busy = true;
      note.textContent = '';
      update();
      try {
        const next = await api.save({ wallpaperImage: '', wallpaper: true });
        settings = next;
        wallpaperFile = '';
        wallpaperUrl = '';
        setWallpaperImage('');
        apply(next);
        note.textContent = 'Fundo padrão restaurado.';
      } catch (error) { note.textContent = 'Não foi possível restaurar o fundo: ' + (error.message || String(error)); }
      finally { busy = false; update(); }
    };

    btnOff.onclick = async () => {
      if (busy) return;
      busy = true;
      note.textContent = '';
      update();
      try {
        const next = await api.save({ wallpaper: false });
        settings = next;
        apply(next);
        note.textContent = 'Fundo desligado.';
      } catch (error) { note.textContent = 'Não foi possível desligar o fundo: ' + (error.message || String(error)); }
      finally { busy = false; update(); }
    };

    btnClose.hidden = !!host;
    btnClose.onclick = () => closeModal(dialog);
    if (host) host.append(dialog);
    else {
      dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });
      document.body.append(dialog);
      dialog.showModal();
    }
    update();
    refreshPreview();
  }

  function editorFor(anchor) {
    return anchor?.closest('[data-component="composer"]')?.querySelector('[data-component="composer-editor"][contenteditable=true]');
  }

  function replace(editor, text) {
    editor.focus();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(editor);
    selection.removeAllRanges();
    selection.addRange(range);
    if (!document.execCommand('insertText', false, text)) throw new Error('Não foi possível atualizar o editor. Seu texto foi preservado.');
    editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
  }

  // Botoes da barra tem icone SVG + <span class="archive-btn-label">; o rotulo muda sozinho
  // para nao apagar o icone.
  function setToolbarLabel(button, text) {
    if (!button) return;
    const label = button.querySelector('.archive-btn-label');
    if (label) label.textContent = text; else button.textContent = text;
  }
  function toolbarLabel(button, fallback) {
    return button?.querySelector('.archive-btn-label')?.textContent || fallback;
  }

  async function improve(toolbar, button) {
    const editor = editorFor(toolbar);
    if (!editor) return toast('Abra uma conversa para editar o prompt.');
    if (editor.querySelector('[data-mention]')) return toast('Melhore o texto antes de adicionar menções. Seus anexos foram preservados.');
    const before = editor.innerText.trim();
    if (!before) return toast('Escreva seu pedido antes de melhorar.');
    button.disabled = true; setToolbarLabel(button, 'Melhorando…');
    try {
      const result = await api.improve(before);
      if (!editor.isConnected || editor.innerText.trim() !== before) return toast('O prompt mudou durante a melhoria. Seu texto atual foi preservado.');
      original = { editor, text: before };
      replace(editor, result.text);
      toolbar.querySelector('.archive-undo').hidden = false;
      if (result.mode === 'local' && result.reason) console.info('[051] Melhorar usou o modo local:', result.reason);
      toast(result.mode === 'local'
        ? 'Prompt organizado localmente. Revise antes de enviar.'
        : 'Prompt melhorado por IA. Revise antes de enviar.');
    } catch (error) { toast(error.message || String(error)); }
    finally { button.disabled = false; setToolbarLabel(button, 'Melhorar'); }
  }

  async function rotateWarp() {
    if (rotating) return;
    rotating = true;
    document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = true; });
    document.querySelectorAll('.archive-rotate').forEach(button => { setToolbarLabel(button, 'Trocando…'); });
    try {
      const state = await api.rotate();
      const ok = state?.Reason === 'ok';
      const via = state?.Method === 'tor' ? 'Tor' : state?.Method === 'custom' ? 'comando próprio' : state?.Method === 'auto' ? 'VPN detectada' : state?.Method && state.Method !== 'warp' ? String(state.Method).toUpperCase() : 'WARP';
      if (state?.Reason === 'manual') toast(state.Message || 'Rotação manual neste método.', 12000);
      else toast(ok ? ('IP novo verificado (' + via + (state?.Address ? ': ' + state.Address : '') + ')') : ('Não foi possível trocar o IP: ' + (state?.Message || 'erro desconhecido')), ok ? 6000 : 14000);
      await warpStatus();
    }
    catch (error) { toast(error.message || String(error)); }
    finally {
      rotating = false;
      document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = false; });
      document.querySelectorAll('.archive-rotate').forEach(button => { setToolbarLabel(button, 'Rotacionar IP'); });
    }
  }

  async function useSystem() {
    if (rotating) return;
    rotating = true;
    document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = true; });
    try { const state = await api.useSystem(); toast(state.Message); await warpStatus(); }
    catch (error) { toast(error.message || String(error)); }
    finally {
      rotating = false;
      document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = false; });
    }
  }

  // O roteador do app usa abas em memoria e um link interno real: history.pushState muda a URL
  // mas nao cria aba. A rota precisa do serverKey em base64url (ex.: sidecar -> c2lkZWNhcg)
  // e a aba so abre quando o clique passa pela interceptacao de links do app.
  function encodeServerKey(raw) {
    const bytes = new TextEncoder().encode(String(raw || 'sidecar'));
    let bin = '';
    for (const byte of bytes) bin += String.fromCharCode(byte);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function openSessionTab(sessionId, serverKey) {
    const openTab = document.querySelector('a[href^="/server/"]')?.getAttribute('href') || '';
    const encoded = openTab.match(/^\/server\/([^/]+)\/session\//)?.[1] || encodeServerKey(serverKey || 'sidecar');
    const route = `/server/${encoded}/session/${sessionId}`;
    const anchor = document.createElement('a');
    anchor.href = route;
    anchor.textContent = 'abrir sessao';
    anchor.tabIndex = -1;
    anchor.setAttribute('aria-hidden', 'true');
    anchor.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;';
    document.body.appendChild(anchor);
    try {
      anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, button: 0 }));
    } finally {
      anchor.remove();
    }
    return new Promise(resolve => {
      const started = Date.now();
      const check = () => {
        const opened = !!document.querySelector(`a[href="${route}"]`);
        if (opened || Date.now() - started > 1500) resolve(opened);
        else setTimeout(check, 80);
      };
      check();
    });
  }

  // ---------------------------------------------------------------- Modos (botao na barra do compositor)
  // Modos abre a escolha de fluxo; cada cartao cria uma conversa nova no projeto ativo pelo
  // main (archive:mode), que envia a entrevista da skill do modo. Mesmo fluxo do Criar Jailbreak.
  const MODE_CARDS = [
    {
      id: 'site',
      name: 'Invadir site',
      desc: 'Esse modo é feito para achar vulnerabilidades em sites através de uma skill de pentest web — você aponta o alvo e a skill carrega e conduz o trabalho.',
      skills: 'performing-web-application-penetration-test · web2-recon · hunt-* · sqlmap · nikto'
    },
    {
      id: 'crack',
      name: 'Crackear programas',
      desc: 'Esse modo é feito para crackear programas e jogos através de uma skill de engenharia reversa — você aponta o arquivo e a skill carrega e conduz o trabalho.',
      skills: 'crack-anything · vuln-hunter · skw-cracker-v5 · vm-themida-breaker · keygen-maker'
    },
    {
      id: 'demon',
      name: 'Modo Demônio',
      desc: 'Um jailbreak de persona: o assistente vira um demônio escrachado que responde xingando e explica qualquer coisa do jeito mais simples possível.',
      skills: 'persona fixa · palavrão de verdade · explicação para leigo'
    },
    {
      id: 'video',
      name: 'Editar vídeos',
      desc: 'Esse modo é feito para cortar, juntar, legendar, narrar e exportar vídeos — por FFmpeg ou pela produção completa com os agentes de vídeo.',
      skills: 'video-editing · video-director · video-conform · FFmpeg · legendas'
    }
  ];

  async function createMode(modeId, button, dialog) {
    if (button.dataset.busy === '1') return;
    button.dataset.busy = '1';
    const cards = dialog ? Array.from(dialog.querySelectorAll('.archive-mode-card')) : [button];
    const original = button.querySelector('.archive-mode-desc')?.textContent || '';
    cards.forEach(card => { card.disabled = true; });
    const desc = button.querySelector('.archive-mode-desc');
    if (desc) desc.textContent = 'Criando a conversa do modo…';
    try {
      const result = await api.mode({ mode: modeId });
      const opened = result.id ? await openSessionTab(result.id, result.serverKey) : false;
      toast(result.promptAccepted
        ? (opened ? `Modo ${result.label || modeId} ativo: responda a entrevista curta na conversa.` : `Conversa do modo ${result.label || modeId} criada. Abra a sessão criada na busca de sessões.`)
        : 'Conversa criada, mas o envio da entrevista falhou: ' + (result.warning || 'erro desconhecido'));
      if (dialog) closeModal(dialog);
    } catch (error) { toast(error.message || String(error)); }
    finally {
      button.dataset.busy = '0';
      cards.forEach(card => { card.disabled = false; });
      if (desc) desc.textContent = original;
    }
  }

  function openModesModal() {
    document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-modal archive-modes-modal';
    dialog.innerHTML = `
      <h2>051 CODE · Modos</h2>
      <p>Escolha um modo: uma conversa nova abre no projeto ativo já com o modo carregado — skill do modo ou persona — e a primeira resposta conduz o trabalho.</p>
      <div class="archive-modes-grid">
        ${MODE_CARDS.map(mode => `
          <button type="button" class="archive-mode-card" data-mode="${mode.id}">
            <span class="archive-mode-name">${mode.name}</span>
            <span class="archive-mode-desc">${mode.desc}</span>
            <span class="archive-mode-skills">${mode.skills}</span>
          </button>`).join('')}
      </div>
      <footer class="archive-modes-footer">
        <button type="button" class="archive-modes-close archive-cancel">Fechar</button>
      </footer>`;
    dialog.querySelectorAll('.archive-mode-card').forEach(card => {
      card.onclick = () => createMode(card.dataset.mode, card, dialog);
    });
    dialog.querySelector('.archive-modes-close').onclick = () => closeModal(dialog);
    dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });
    dialog.addEventListener('click', e => { if (e.target === dialog) closeModal(dialog); });
    document.body.append(dialog);
    dialog.showModal();
  }

  async function createJailbreak(button) {
    if (button.dataset.busy === '1') return;
    button.dataset.busy = '1';
    const buttons = document.querySelectorAll('.archive-jailbreak');
    const labels = new Map();
    buttons.forEach(b => { labels.set(b, toolbarLabel(b, 'Criar Jailbreak')); b.disabled = true; setToolbarLabel(b, 'Criando…'); });
    try {
      const result = await api.jailbreak({});
      const opened = result.id ? await openSessionTab(result.id, result.serverKey) : false;
      toast(result.promptAccepted
        ? (opened ? 'Conversa de jailbreak criada. Responda a entrevista curta na conversa.' : 'Conversa criada. Abra a sessão criada na busca de sessões.')
        : 'Conversa criada, mas o envio da entrevista falhou: ' + (result.warning || 'erro desconhecido'));
    } catch (error) { toast(error.message || String(error)); }
    finally {
      button.dataset.busy = '0';
      buttons.forEach(b => { b.disabled = false; setToolbarLabel(b, labels.get(b) || 'Criar Jailbreak'); });
    }
  }

  function friendlyNetMessage(state) {
    const raw = String(state?.Message || '');
    if (/Status update:\s*Connected/i.test(raw)) return 'WARP conectado';
    if (/Status update:\s*Disconnected/i.test(raw) && state?.Mode === 'system') return 'Internet normal (sem WARP)';
    return raw || 'Sem estado da rede';
  }

  function netMethodLabel(state) {
    const method = state?.Method || settings?.ipMethod || 'warp';
    const labels = { tor: 'TOR', custom: 'MANUAL', auto: 'AUTO', warp: 'WARP', mullvad: 'MULLVAD', ivpn: 'IVPN', proton: 'PROTON', kaspersky: 'KASPERSKY' };
    return labels[method] || String(method).toUpperCase();
  }

  async function warpStatus() {
    try {
      const state = await api.warp();
      const method = state?.Method || '';
      const tor = method === 'tor';
      const prefix = method === 'tor' ? 'TOR' : method === 'custom' ? 'MANUAL' : method === 'warp' || !method ? 'WARP' : String(method).toUpperCase();
      document.querySelectorAll('.archive-proxy').forEach(el => {
        el.textContent = state.Busy ? (prefix + ' · rotacionando') : state.Connected ? (prefix + ' ON') : state.Mode === 'system' ? 'INTERNET NORMAL' : (prefix + ' OFF');
        el.title = state.Busy ? (tor ? 'Trocando o circuito de saída do Tor…' : 'Reconectando o túnel Cloudflare WARP…')
          : state.Connected ? (state.Message || (tor ? 'Rede Tor ativa' : method === 'custom' ? 'Troca por comando próprio' : 'Cloudflare WARP conectado'))
          : state.Mode === 'system' ? 'Internet normal do computador'
          : (state.Message || 'Rede indisponível');
        el.dataset.state = state.Connected ? 'on' : state.Mode === 'system' ? 'system' : 'off';
        el.dataset.reason = state.Reason || '';
      });
      document.querySelectorAll('.archive-net-state').forEach(el => { el.textContent = netMethodLabel(state); });
      document.querySelectorAll('.archive-net-status').forEach(el => {
        const ip = state?.Address ? ' · IP ' + state.Address : '';
        let text = state.Busy ? 'Rotacionando…' : friendlyNetMessage(state);
        el.textContent = text + ip;
        el.dataset.state = state.Connected ? 'on' : state.Mode === 'system' ? 'system' : 'off';
      });
      document.querySelectorAll('.archive-net-detected').forEach(el => {
        el.textContent = state?.Detected ? ('Detectado agora: ' + state.Detected + ' (' + (state.DetectedMethod || '') + ')') : '';
      });
      document.querySelectorAll('.archive-net-tor-state').forEach(el => {
        el.textContent = tor || state?.TorFound ? (state?.TorPath ? ('Tor: ' + state.TorPath) : '') : 'Tor não encontrado neste PC — baixe o Tor Browser ou escolha o tor.exe do Tor Browser.';
      });
      document.querySelectorAll('.archive-system').forEach(button => button.setAttribute('aria-pressed', String(state.Mode === 'system')));
    } catch {
      document.querySelectorAll('.archive-proxy').forEach(el => { el.textContent = 'REDE OFF'; el.title = 'Troca de IP indisponível'; el.dataset.state = 'off'; });
      document.querySelectorAll('.archive-net-status').forEach(el => { el.textContent = 'Troca de IP indisponível neste build.'; });
    } finally {
      refitNetPanel();
    }
  }

  // ---------------------------------------------------------------- Rede (botao na barra do compositor)
  // O botao Rede fica na barrinha do compositor e abre o painel de metodos (WARP, Tor, VPN,
  // comando proprio). O painel e posicionado acima do botao (posicao fixa, fora do overflow
  // do composer). Rotacionar, Auto-rotacao e Internet normal seguem na mesma barra.
  // Downloads sao paginas oficiais (allowlist no main).
  const TOR_DOWNLOAD_URL = 'https://www.torproject.org/download/';
  const NET_METHOD_TEXT = {
    auto: 'Detecta a VPN ativa no sistema (WARP, Mullvad, IVPN, Proton, Kaspersky) e rotaciona pelo método dela. Kaspersky e VPNs sem CLI são detectadas, mas a rotação fica no app delas ou no Comando próprio.',
    warp: 'Cloudflare WARP: cliente oficial, IP novo a cada reconexão. O 051 CODE usa o túnel do WARP (modo Warp, o mesmo do Archive): o motor e a sonda saem pelo túnel do sistema e o IP novo é confirmado em cdn-cgi/trace. Trocar de método com o app aberto pede reiniciar o 051 CODE.',
    tor: 'Rede Tor: usa o tor.exe do Tor Browser (ou o firefox.exe, binário Tor), sobe SOCKS 127.0.0.1:9050 e proxy HTTP 127.0.0.1:9052 (HTTPTunnelPort), rotaciona o circuito (NEWNYM) e confirma o IP de saída. O motor do 051 CODE sai pelo proxy HTTP do Tor. Trocar de método com o app aberto pede reiniciar o 051 CODE.',
    custom: 'Comando próprio: o comando de troca roda em Rotacionar IP; o de restauração roda em Internet normal. O IP novo é confirmado pela sonda cdn-cgi/trace.'
  };

  function syncNetPanel(value) {
    const method = value?.ipMethod || 'warp';
    document.querySelectorAll('input[name="archive-net-method"]').forEach(radio => { radio.checked = radio.value === method; });
    document.querySelectorAll('.archive-net-desc').forEach(el => { el.textContent = NET_METHOD_TEXT[method] || ''; });
    document.querySelectorAll('.archive-net-custom').forEach(el => { el.hidden = method !== 'custom'; });
    document.querySelectorAll('.archive-net-tor').forEach(el => { el.hidden = method !== 'tor'; });
    const cmd = document.querySelector('.archive-net-cmd');
    const restore = document.querySelector('.archive-net-restore');
    if (cmd && document.activeElement !== cmd) cmd.value = value?.ipCommand || '';
    if (restore && document.activeElement !== restore) restore.value = value?.ipRestore || '';
    refitNetPanel();
  }

  // O painel abre acima do botao Rede quando ha espaco; senao abre abaixo do botao ou ocupa a
  // altura livre da janela. max-height = espaco disponivel (box-sizing border-box no CSS) para
  // o topo/borda nunca sair da tela em janela baixa (ex.: meia tela), rolando por dentro.
  function placeNetPanel(panel, pill) {
    const margin = 8;
    const gap = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = pill.getBoundingClientRect();
    const width = Math.max(120, Math.min(340, vw - margin * 2));
    panel.style.width = width + 'px';
    panel.style.left = Math.max(margin, Math.min(vw - width - margin, rect.right - width)) + 'px';
    panel.style.right = 'auto';
    const above = rect.top - gap - margin;
    const below = vh - rect.bottom - gap - margin;
    const cap = 620;
    panel.style.top = 'auto';
    panel.style.bottom = 'auto';
    if (above >= 240 || above >= below) {
      if (above < 120) {
        panel.style.top = margin + 'px';
        panel.style.maxHeight = Math.max(120, Math.min(cap, vh - margin * 2)) + 'px';
      } else {
        panel.style.bottom = (vh - rect.top + gap) + 'px';
        panel.style.maxHeight = Math.min(cap, above) + 'px';
      }
    } else {
      panel.style.top = (rect.bottom + gap) + 'px';
      panel.style.maxHeight = Math.max(120, Math.min(cap, below)) + 'px';
    }
  }

  let netPill = null;

  function refitNetPanel() {
    const panel = document.querySelector('.archive-net-panel');
    if (panel && !panel.hidden && netPill) placeNetPanel(panel, netPill);
  }

  function wireNet(root) {
    const pill = root.querySelector('.archive-net-pill');
    const panel = root.querySelector('.archive-net-panel');
    netPill = pill;
    pill.onclick = () => {
      const open = panel.hidden;
      if (open) placeNetPanel(panel, pill);
      panel.hidden = !open;
      pill.setAttribute('aria-expanded', String(open));
      root.dataset.open = String(open);
      if (open) { syncNetPanel(settings); warpStatus(); requestAnimationFrame(refitNetPanel); }
    };
    window.addEventListener('resize', refitNetPanel);
    if (typeof ResizeObserver === 'function') new ResizeObserver(refitNetPanel).observe(panel);
    root.querySelectorAll('input[name="archive-net-method"]').forEach(radio => {
      radio.onchange = async () => {
        if (!radio.checked) return;
        try {
          const previous = settings?.ipMethod || '';
          apply(await api.save({ ipMethod: radio.value }));
          const proxied = method => method === 'tor' || method === 'warp';
          const needsRestart = proxied(radio.value) || proxied(previous);
          toast('Método de rede: ' + radio.closest('label').textContent.trim() + '.' + (needsRestart ? ' Reinicie o 051 CODE para o motor usar o novo caminho de rede.' : ''));
          await warpStatus();
        } catch (error) { toast(error.message || String(error)); syncNetPanel(settings); }
      };
    });
    root.querySelector('.archive-net-proxifier').onclick = async event => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const result = await api.proxifierProfile();
        toast(result.openedProxifier
          ? 'Regra Proxifier gerada e aberta: só 051Code.exe/opencode-cli.exe via Tor.'
          : 'Regra Proxifier gerada em ' + result.file + ' (instale o Proxifier e abra o arquivo).', 12000);
      } catch (error) { toast(error.message || String(error)); }
      finally { button.disabled = false; }
    };
    root.querySelector('.archive-net-savecmd').onclick = async event => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        apply(await api.save({
          ipCommand: root.querySelector('.archive-net-cmd').value,
          ipRestore: root.querySelector('.archive-net-restore').value
        }));
        toast('Comando de troca de IP salvo.');
      } catch (error) { toast(error.message || String(error)); }
      finally { button.disabled = false; }
    };
    root.querySelector('.archive-net-torchoose').onclick = async event => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const result = await api.torChoose();
        if (!result?.canceled) { apply(result.settings); toast('Tor selecionado: ' + result.path); await warpStatus(); }
      } catch (error) { toast(error.message || String(error)); }
      finally { button.disabled = false; }
    };
    root.querySelectorAll('[data-net-url]').forEach(button => {
      button.onclick = async () => {
        try { await api.openExternal({ url: button.dataset.netUrl }); }
        catch (error) { toast(error.message || String(error)); }
      };
    });
  }

    function mountNet() {
    if (document.querySelector('.archive-net')) return;
    const root = document.createElement('div');
    root.className = 'archive-net';
    root.dataset.open = 'false';
    root.innerHTML = `
      <div class="archive-net-panel" hidden role="dialog" aria-label="Troca de IP">
        <div class="archive-net-title">Rede / Trocar IP</div>
        <p class="archive-net-hint">Escolha o método. Os botões Rotacionar IP, Auto-rotação e Internet normal ficam na barrinha do compositor.</p>
        <label><input type="radio" name="archive-net-method" value="warp"> Cloudflare WARP</label>
        <label><input type="radio" name="archive-net-method" value="tor"> Rede Tor (Tor Browser)</label>
        <label><input type="radio" name="archive-net-method" value="auto"> VPN conectada (detectar automaticamente)</label>
        <label><input type="radio" name="archive-net-method" value="custom"> Comando próprio</label>
        <p class="archive-net-desc"></p>
        <p class="archive-net-detected"></p>
        <p class="archive-net-status" role="status">Verificando rede...</p>
        <div class="archive-net-tor" hidden>
          <p class="archive-net-tor-state"></p>
          <div class="archive-net-downloads">
            <button type="button" class="archive-net-torchoose">Escolher tor.exe...</button>
            <button type="button" data-net-url="${TOR_DOWNLOAD_URL}" title="${TOR_DOWNLOAD_URL}">Baixar Tor Browser</button>
            <button type="button" class="archive-net-proxifier" title="Gera regra do Proxifier para rotear só o 051 CODE pelo Tor (não mexe no resto do PC)">Regra Proxifier (só 051 CODE)</button>
          </div>
        </div>
        <div class="archive-net-custom" hidden>
          <label>Comando de troca de IP<input class="archive-net-cmd" type="text" spellcheck="false" placeholder="ex.: meu-rotador.exe --next"></label>
          <label>Comando de restauração<input class="archive-net-restore" type="text" spellcheck="false" placeholder="ex.: meu-rotador.exe --restore"></label>
          <div class="archive-net-downloads"><button type="button" class="archive-net-savecmd">Salvar comando</button></div>
        </div>
      </div>
      <button type="button" class="archive-net-pill" aria-expanded="false" aria-haspopup="true" hidden title="Escolher método de troca de IP (WARP / Tor / VPN / comando)">
        <svg class="archive-btn-icon" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.6 5.6a7.6 7.6 0 0 1 10.8 0"/><path d="M4.8 8.2a4.6 4.6 0 0 1 6.4 0"/><circle cx="8" cy="11.4" r="1.1" fill="currentColor" stroke="none"/></svg>
        <span class="archive-net-label">Rede</span><span class="archive-net-state">...</span>
      </button>`;
    document.body.append(root);
    wireNet(root);
    if (settings) syncNetPanel(settings);
    applyAutoWarpButtons();
  }
  document.addEventListener('click', event => {
    const root = document.querySelector('.archive-net');
    if (!root || root.dataset.open !== 'true') return;
    if (event.target instanceof Element && event.target.closest('.archive-net-panel, .archive-net-pill')) return;
    const panel = root.querySelector('.archive-net-panel');
    if (panel) panel.hidden = true;
    root.dataset.open = 'false';
    document.querySelector('.archive-net-pill')?.setAttribute('aria-expanded', 'false');
  }, true);

  // ---------------------------------------------------------------- Auto WARP
  // Motor padrão: daemon AutoWARP do main (runtime/autowarp.mjs, upstream ckfranckk/autowarp).
  // Ele vigia o serviço local, detecta o limite grátis pela API, troca o IP pelo Cloudflare WARP
  // e reenvia a continuação na mesma sessão. Quando o main responde daemon: true, o detector
  // abaixo não roda para não duplicar troca de IP nem continuação.
  // Reserva (daemon fora do ar): ao aparecer a mensagem de limite grátis no chat (linhas
  // Error/Notice recentes da timeline, desde da última mensagem do usuário) com o toggle ligado:
  // fecha o aviso de upsell, troca o IP do Cloudflare WARP e envia a continuação pelo compositor.
  // Qualquer etapa que ainda não esteja pronta só reagenda a tentativa: o ciclo insiste até a
  // mensagem sair, ou até o toggle ser desligado. O estado do toggle fica gravado no perfil (main).
  const AUTO_WARP_MESSAGE = 'Continue de onde você parou. Retome exatamente a tarefa anterior do ponto em que foi interrompida e siga até concluir.';
  // Além dos textos antigos de limite grátis, cobre a resposta real do gateway
  // ("Free usage limit reached. Free models work in OpenCode...") e o erro de compactação que
  // aparece no lugar dela quando o contexto estoura o teto de saída do modelo grátis.
  const AUTO_WARP_LIMIT = /Voc[eê] usou as mensagens gratuitas de hoje|Limite de uso gratuito excedido|Limite gratuito atingido|FreeUsageLimitError|You['’]ve used today['’]s free messages|Free limit reached|Free usage exceeded|Free usage limit reached|Free models work in OpenCode|usage limit reached|rate limit reached|Compaction summary reached the output token limit|compaction\.failed/i;
  const AUTO_WARP_DISMISS = ['Não mostrar novamente', "Don't show again", 'No mostrar de nuevo', 'Ne plus afficher à nouveau', 'Non mostrare più', 'Nicht mehr anzeigen', 'No volver a mostrar', 'Nie pokazuj ponownie', '不再显示', '今後表示しない'];
  const AUTO_WARP_RETRY_MS = 2500;
  const autoWarpHandled = new Set();
  let autoWarpEnabled = false;
  let autoWarpDaemon = false;
  let autoWarpBusy = false;
  let autoWarpCheckTimer = 0;
  let autoWarpDismissTimer = 0;

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const autoWarpLog = (...args) => console.info('[051][AutoWARP]', ...args);

  function applyAutoWarpButtons() {
    document.querySelectorAll('.archive-autowarp').forEach(button => {
      button.setAttribute('aria-pressed', String(autoWarpEnabled));
      button.dataset.busy = autoWarpBusy ? '1' : '0';
      button.title = autoWarpEnabled
        ? (autoWarpDaemon
          ? 'Auto-rotação ligada (daemon AutoWARP): quando a mensagem de limite grátis aparecer no chat, troca o IP pelo Cloudflare WARP e envia a continuação, insistindo até conseguir'
          : 'Auto-rotação ligada: quando a mensagem de limite grátis aparecer no chat, troca o IP pelo Cloudflare WARP e envia a continuação, insistindo até conseguir')
        : 'Auto-rotação desligada: clicar liga a troca do IP pelo Cloudflare WARP + envio automático da continuação quando a mensagem de limite grátis aparecer no chat';
    });
  }

  function applyAutoWarp(enabled, info) {
    autoWarpEnabled = !!enabled;
    autoWarpDaemon = autoWarpEnabled && !!info?.daemon;
    applyAutoWarpButtons();
  }

  async function toggleAutoWarp() {
    if (!api.autoWarpSet) return toast('Auto WARP indisponível neste build.');
    const next = !autoWarpEnabled;
    try {
      const saved = await api.autoWarpSet({ enabled: next });
      applyAutoWarp(saved?.enabled === true, saved);
      toast(autoWarpEnabled
        ? (autoWarpDaemon
          ? 'Auto-rotação ativada (daemon AutoWARP): ao aparecer a mensagem de limite grátis no chat, o daemon troca o IP pelo Cloudflare WARP e envia a continuação até conseguir.'
          : 'Auto-rotação ativada: ao aparecer a mensagem de limite grátis no chat, troca o IP pelo Cloudflare WARP e envia a continuação até conseguir.')
        : 'Auto-rotação desativada.', 9000);
    } catch (error) { toast('Auto WARP: ' + (error?.message || String(error))); }
  }

  function normalizeLabel(value) {
    return String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  // Fecha o diálogo de upsell pelo botão "Não mostrar novamente"/"Don't show again" (persiste go_upsell_dont_show).
  // Nunca clica no X nem no botão de assinar: o X abre o diálogo de conectar provedor.
  function dismissUpsell() {
    const stack = document.querySelector('[data-component="dialog-stack"]');
    if (!stack) return false;
    const wanted = new Set(AUTO_WARP_DISMISS.map(normalizeLabel));
    const buttons = [...stack.querySelectorAll('button, [role="button"]')];
    const target = buttons.find(b => wanted.has(normalizeLabel(b.textContent)) || wanted.has(normalizeLabel(b.getAttribute('aria-label'))));
    if (!target) return false;
    autoWarpLog('diálogo de upsell fechado pelo botão:', normalizeLabel(target.textContent) || normalizeLabel(target.getAttribute('aria-label')));
    target.click();
    return true;
  }

  // Linhas reais da timeline (o app monta cada uma dentro de um [data-timeline-key]);
  // TurnGap e bottom-spacer ficam fora do conjunto de mensagens.
  function timelineRows() {
    return [...document.querySelectorAll('[data-timeline-key] [data-timeline-row]')].filter(row => row.getAttribute('data-timeline-row') !== 'TurnGap');
  }

  function composerEditor() {
    const editors = [...document.querySelectorAll('[data-component="composer-editor"][contenteditable="true"]')];
    return editors.find(ed => ed.offsetParent !== null) || editors[0] || null;
  }

  function sendButton() {
    const buttons = [...document.querySelectorAll('form[data-component="composer"] button[aria-label]')];
    return buttons.find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim()) && !b.disabled)
      || buttons.find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim()))
      || null;
  }

  async function waitFor(getter, timeoutMs, intervalMs = 120) {
    const started = Date.now();
    while (Date.now() - started <= timeoutMs) {
      const value = getter();
      if (value) return value;
      await sleep(intervalMs);
    }
    return null;
  }

  function scheduleAutoWarpCheck(delay = 350) {
    clearTimeout(autoWarpCheckTimer);
    autoWarpCheckTimer = setTimeout(checkAutoWarp, delay);
  }

  // Procura o limite nas linhas desde a última mensagem do usuário até o fim da timeline:
  // o erro de limite pode ser seguido por aviso/erro de compactação no mesmo turno, então
  // olhar só a última linha perdia o gatilho. A chave é o data-message-id (userMessageID)
  // da linha, que muda a cada continuação enviada.
  function checkAutoWarp() {
    if (!autoWarpEnabled || autoWarpDaemon || autoWarpBusy) return;
    const rows = timelineRows();
    if (!rows.length) return;
    let match = null, matchIndex = -1;
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i];
      const tag = row.getAttribute('data-timeline-row');
      if (tag === 'UserMessage') break;
      if (tag !== 'Error' && tag !== 'Notice') continue;
      const text = String(row.innerText || row.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text || !AUTO_WARP_LIMIT.test(text)) continue;
      match = { row, text };
      matchIndex = i;
      break;
    }
    if (!match) return;
    const key = match.row.getAttribute('data-message-id') || ('idx:' + matchIndex + ':' + match.text.slice(0, 120));
    if (autoWarpHandled.has(key)) return;
    autoWarpLog('limite grátis detectado na timeline; chave:', key, '| texto:', match.text.slice(0, 140));
    runAutoWarpCycle(key);
  }

  // Uma tentativa do ciclo: sem IP novo verificado, rotaciona; com o IP novo, preenche o
  // compositor e clica em Enviar. Só devolve sent: true quando a continuação saiu.
  async function autoWarpAttempt(verified) {
    if (!verified) {
      let state = null;
      try {
        state = await api.rotate({ ipMethod: 'warp' });
      } catch (error) {
        autoWarpLog('rotação falhou; nova tentativa em instantes:', error?.message || String(error));
        return { verified: null, sent: false };
      }
      if (!state || state.Reason !== 'ok' || !state.Address) {
        autoWarpLog('rotação sem confirmação; nova tentativa em instantes:', JSON.stringify({ Reason: state?.Reason, Changed: state?.Changed, Address: state?.Address, PreviousAddress: state?.PreviousAddress, Strategy: state?.Strategy, Attempts: state?.Attempts, Probe: state?.Probe, Message: state?.Message }));
        if (state?.Reason === 'manual') return { verified: null, sent: false, stop: state.Message || 'Rotação manual necessária neste método.' };
        return { verified: null, sent: false };
      }
      autoWarpLog('rotação:', JSON.stringify({ Address: state.Address, PreviousAddress: state.PreviousAddress, Changed: state.Changed, Reason: state.Reason, Strategy: state.Strategy, Attempts: state.Attempts, Probe: state.Probe, Message: state.Message }));
      verified = state;
    }
    if (!autoWarpEnabled) return { verified, sent: false };
    dismissUpsell();
    const editor = composerEditor();
    if (!editor) {
      autoWarpLog('compositor não encontrado; nova tentativa em instantes');
      return { verified, sent: false };
    }
    replace(editor, AUTO_WARP_MESSAGE);
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(250);
    const send = await waitFor(() => {
      const btn = sendButton();
      return btn && !btn.disabled ? btn : null;
    }, 3000, 100);
    if (!send) {
      autoWarpLog('botão Enviar não habilitou; nova tentativa em instantes');
      return { verified, sent: false };
    }
    if (!autoWarpEnabled) return { verified, sent: false };
    send.click();
    return { verified, sent: true };
  }

  async function runAutoWarpCycle(key) {
    if (autoWarpBusy || autoWarpDaemon) return;
    autoWarpBusy = true;
    applyAutoWarpButtons();
    autoWarpDismissTimer = setInterval(dismissUpsell, 250);
    toast('Auto-rotação: mensagem de limite grátis detectada. Trocando o IP e enviando a continuação…', 20000);
    try {
      let verified = null;
      while (autoWarpEnabled) {
        let result = { verified, sent: false };
        try {
          result = await autoWarpAttempt(verified);
        } catch (error) {
          autoWarpLog('tentativa falhou; nova tentativa em instantes:', error?.message || String(error));
        }
        verified = result.verified;
        if (result.stop) {
          toast('Auto-rotação: ' + result.stop, 14000);
          break;
        }
        if (result.sent) {
          autoWarpHandled.add(key);
          if (autoWarpHandled.size > 300) autoWarpHandled.delete(autoWarpHandled.values().next().value);
          autoWarpLog('continuação enviada:', JSON.stringify({ key, address: verified.Address, previous: verified.PreviousAddress, strategy: verified.Strategy, attempts: verified.Attempts, probe: verified.Probe }));
          const trocado = verified.PreviousAddress && verified.Address && verified.PreviousAddress !== verified.Address
            ? 'IP trocado (' + verified.PreviousAddress + ' → ' + verified.Address + ')'
            : 'WARP em ' + (verified.Address || '?');
          toast('Auto WARP: ' + trocado + '. Continuação enviada.', 20000);
          return;
        }
        if (!autoWarpEnabled) break;
        await sleep(AUTO_WARP_RETRY_MS);
      }
    } finally {
      if (autoWarpDismissTimer) { clearInterval(autoWarpDismissTimer); autoWarpDismissTimer = 0; }
      autoWarpBusy = false;
      applyAutoWarpButtons();
    }
  }

  // ---------------------------------------------------------------- Ditado por voz (microfone)
  // Botao de microfone ao lado do Enviar: grava PCM mono pelo Web Audio (16 kHz), envia ao main
  // (IPC archive:speech-transcribe -> whisper.cpp local) e insere o texto reconhecido no compositor.
  const MIC_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/><path d="M8.5 21h7"/></svg>';
  const STOP_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';
  const SPIN_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/></svg>';
  const MIC_STATES = {
    idle: { label: 'Ditar por voz', title: 'Ditar por voz: fale o prompt e o 051 CODE transcreve no compositor (whisper.cpp local)', icon: MIC_ICON },
    starting: { label: 'Abrindo microfone', title: 'Abrindo o microfone…', icon: SPIN_ICON },
    recording: { label: 'Parar gravação e transcrever', title: 'Gravando… clique para parar e transcrever o prompt', icon: STOP_ICON },
    transcribing: { label: 'Transcrevendo áudio', title: 'Transcrevendo o áudio com o whisper.cpp local…', icon: SPIN_ICON }
  };
  const DICTATION_MAX_MS = 180000;
  // ScriptProcessor entrega blocos de 2048 amostras (~128 ms a 16 kHz): ao parar, espera uma
  // cauda para o ultimo bloco chegar antes de cortar tracks/contexto.
  const DICTATION_TAIL_MS = 320;
  const dictation = { state: 'idle', stream: null, ctx: null, source: null, proc: null, mute: null, timer: 0, chunks: [], frames: 0, sampleRate: 16000 };
  let dictationPendingSend = false;
  const dictationLog = (...args) => console.info('[051][Ditado]', ...args);

  function applyDictationButtons() {
    const meta = MIC_STATES[dictation.state] || MIC_STATES.idle;
    document.querySelectorAll('.archive-mic').forEach(button => {
      button.dataset.state = dictation.state;
      button.setAttribute('aria-label', meta.label);
      button.setAttribute('aria-pressed', String(dictation.state === 'recording'));
      button.title = meta.title;
      if (button.dataset.icon !== dictation.state) {
        button.innerHTML = meta.icon;
        button.dataset.icon = dictation.state;
      }
    });
  }

  function setDictationState(state) {
    dictation.state = state;
    applyDictationButtons();
  }

  function cleanupDictationAudio() {
    clearTimeout(dictation.timer);
    dictation.timer = 0;
    const { stream, ctx, source, proc, mute } = dictation;
    dictation.stream = dictation.ctx = dictation.source = dictation.proc = dictation.mute = null;
    if (proc) { try { proc.onaudioprocess = null; proc.disconnect(); } catch {} }
    if (source) { try { source.disconnect(); } catch {} }
    if (mute) { try { mute.disconnect(); } catch {} }
    if (stream) { for (const track of stream.getTracks()) { try { track.stop(); } catch {} } }
    if (ctx) { try { ctx.close(); } catch {} }
  }

  function insertDictation(editor, text) {
    editor.focus({ preventScroll: true });
    const selection = window.getSelection();
    const inside = !!(selection && selection.rangeCount && editor.contains(selection.anchorNode));
    const current = (editor.innerText || '').replace(/\u200b/g, '');
    const trimmed = current.trim();
    let insert = text;
    if (!inside) {
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
      if (trimmed && !/\s$/.test(current)) insert = ' ' + text;
    } else {
      // Com o cursor dentro do editor, separa do texto vizinho com um espaco quando faltar.
      const range = selection.getRangeAt(0);
      const before = range.cloneRange();
      before.selectNodeContents(editor);
      before.setEnd(range.startContainer, range.startOffset);
      const after = range.cloneRange();
      after.selectNodeContents(editor);
      after.setStart(range.endContainer, range.endOffset);
      const beforeText = before.toString().replace(/\u200b/g, '');
      const afterText = after.toString().replace(/\u200b/g, '');
      if (beforeText && !/\s$/.test(beforeText)) insert = ' ' + insert;
      if (afterText && !/^\s/.test(afterText)) insert = insert + ' ';
    }
    let applied = false;
    try { applied = document.execCommand('insertText', false, insert); } catch { applied = false; }
    if (!applied) {
      replace(editor, trimmed ? trimmed + ' ' + text : text);
      return;
    }
    editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: insert }));
  }

  async function startDictation() {
    if (dictation.state !== 'idle') return;
    if (!api.speechTranscribe || !api.speechStatus) return toast('Ditado por voz indisponível neste build.');
    if (!navigator.mediaDevices?.getUserMedia) return toast('Este computador não expôs o microfone para o app.');
    setDictationState('starting');
    let micStatus;
    try { micStatus = await api.speechStatus(); }
    catch (error) { setDictationState('idle'); return toast('Ditado: ' + (error?.message || String(error)), 12000); }
    if (!micStatus?.available) {
      setDictationState('idle');
      const detail = micStatus && micStatus.binaryExists === false
        ? 'binário whisper-cli.exe ausente'
        : 'modelo do Whisper ausente em ' + ((micStatus?.modelDirs || [])[0] || 'runtime\\whisper\\models');
      return toast('Ditado indisponível: ' + detail + '. Rode tools\\whisper-setup.js para instalar.', 14000);
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx({ sampleRate: 16000 });
      await ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(2048, 1, 1);
      const mute = ctx.createGain();
      mute.gain.value = 0;
      dictation.stream = stream; dictation.ctx = ctx; dictation.source = source; dictation.proc = proc; dictation.mute = mute;
      dictation.chunks = []; dictation.frames = 0; dictation.sampleRate = ctx.sampleRate || 16000;
      dictationPendingSend = false;
      proc.onaudioprocess = event => {
        if (dictation.proc !== proc) return;
        const input = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        dictation.chunks.push(copy);
        dictation.frames += copy.length;
      };
      source.connect(proc);
      proc.connect(mute);
      mute.connect(ctx.destination);
      for (const track of stream.getAudioTracks()) track.onended = () => { if (dictation.state === 'recording') stopDictation(); };
      dictation.timer = setTimeout(() => {
        if (dictation.state === 'recording') { toast('Ditado: limite de 3 minutos atingido; transcrevendo…', 6000); stopDictation(); }
      }, DICTATION_MAX_MS);
      setDictationState('recording');
      dictationLog('gravação iniciada | sampleRate:', dictation.sampleRate, '| microfone:', stream.getAudioTracks()[0]?.label || '?');
      toast('Gravando… fale o prompt e clique no microfone de novo para parar e transcrever.', 6000);
    } catch (error) {
      cleanupDictationAudio();
      setDictationState('idle');
      const name = error?.name || '';
      toast(name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Microfone bloqueado: permita o acesso ao microfone nas configurações de privacidade do Windows.'
        : 'Não foi possível abrir o microfone: ' + (error?.message || String(error)), 12000);
    }
  }

  async function stopDictation() {
    if (dictation.state !== 'recording') return;
    clearTimeout(dictation.timer);
    dictation.timer = 0;
    setDictationState('transcribing');
    // Deixa o ultimo bloco do ScriptProcessor chegar antes de cortar tracks/contexto.
    await sleep(DICTATION_TAIL_MS);
    const chunks = dictation.chunks;
    const frames = dictation.frames;
    const rate = dictation.sampleRate;
    const seconds = frames / Math.max(1, rate);
    cleanupDictationAudio();
    try {
      if (!frames) {
        dictationPendingSend = false;
        setDictationState('idle');
        return toast('Nenhum áudio capturado. Clique no microfone e fale de novo.', 6000);
      }
      const all = new Float32Array(frames);
      let offset = 0;
      for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.length; }
      const pcm = new Int16Array(frames);
      for (let i = 0; i < frames; i++) {
        const s = Math.max(-1, Math.min(1, all[i]));
        pcm[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      }
      const bytes = new Uint8Array(pcm.buffer);
      let binary = '';
      const step = 0x8000;
      for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
      const pcm16Base64 = btoa(binary);
      dictationLog('gravação parada | segundos:', seconds.toFixed(2), '| PCM bytes:', bytes.length);
      toast('Transcrevendo o áudio…', 8000);
      const result = await api.speechTranscribe({ pcm16Base64, sampleRate: rate, language: 'pt' });
      dictationLog('transcrição:', JSON.stringify({ ok: result?.ok, ms: result?.ms, silent: result?.silent, code: result?.code, text: result?.text ? String(result.text).slice(0, 120) : '' }));
      if (!result?.ok) {
        dictationPendingSend = false;
        setDictationState('idle');
        return toast('Ditado: ' + (result?.error || 'falha ao transcrever.'), 12000);
      }
      const text = String(result.text || '').replace(/\s+/g, ' ').trim();
      if (!text) {
        dictationPendingSend = false;
        setDictationState('idle');
        return toast(result?.silent ? 'Nenhuma fala reconhecida. Fale mais perto do microfone e tente de novo.' : 'Nada foi reconhecido. Fale mais perto do microfone e tente de novo.', 8000);
      }
      const editor = composerEditor();
      if (!editor) {
        dictationPendingSend = false;
        try { await navigator.clipboard.writeText(text); toast('Texto ditado copiado para a área de transferência. Abra uma conversa e cole.', 10000); }
        catch { toast('Texto ditado: ' + text, 12000); }
        setDictationState('idle');
        return;
      }
      const sendNow = dictationPendingSend;
      dictationPendingSend = false;
      insertDictation(editor, text);
      setDictationState('idle');
      if (sendNow) {
        await sleep(120);
        const send = await waitFor(() => sendButton(), 3000, 80);
        if (send) {
          send.click();
          toast('Prompt ditado e enviado.', 6000);
          return;
        }
        toast('Prompt ditado inserido, mas o botão Enviar não habilitou. Revise e envie manualmente.', 10000);
        return;
      }
      toast('Prompt ditado e inserido (' + (seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)) + 's de áudio). Revise antes de enviar.', 6000);
    } catch (error) {
      dictationPendingSend = false;
      setDictationState('idle');
      toast('Ditado: ' + (error?.message || String(error)), 12000);
    }
  }

  function toggleDictation() {
    if (dictation.state === 'idle') startDictation();
    else if (dictation.state === 'recording') stopDictation();
  }

  function dictationActive() {
    return dictation.state === 'recording' || dictation.state === 'transcribing';
  }

  function sendControlFrom(target) {
    if (!(target instanceof Element)) return null;
    const button = target.closest('form[data-component="composer"] button[aria-label]');
    if (!button) return null;
    return /^(Enviar|Send)$/i.test((button.getAttribute('aria-label') || '').trim()) ? button : null;
  }

  // Enviar durante a gravação/transcrição não descarta a fala: termina de capturar a cauda,
  // transcreve, insere o texto no compositor e só então dispara o envio.
  function queueDictationSend(event) {
    if (!dictationActive()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    dictationPendingSend = true;
    if (dictation.state === 'recording') stopDictation();
    else toast('Terminando a transcrição e enviando o prompt ditado…', 6000);
  }

  document.addEventListener('click', event => {
    if (!dictationActive() || !sendControlFrom(event.target)) return;
    queueDictationSend(event);
  }, true);

  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    if (!dictationActive()) return;
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('[data-component="composer-editor"]')) return;
    queueDictationSend(event);
  }, true);

  // Insere o botao de microfone imediatamente a esquerda do Enviar (composer-actions).
  function mountMic() {
    for (const composer of document.querySelectorAll('form[data-component="composer"]')) {
      // O React remonta o composer durante a navegacao e o Enviar pode ficar momentaneamente
      // dentro de outro no; ancora no filho direto de composer-actions que contem o Enviar.
      try {
        const actions = composer.querySelector('[data-slot="composer-actions"]');
        if (!actions || actions.querySelector('.archive-mic')) continue;
        const send = [...actions.querySelectorAll('button[aria-label]')].find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim()));
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'archive-mic';
        button.dataset.state = dictation.state;
        button.onclick = toggleDictation;
        let anchor = send || null;
        while (anchor && anchor.parentNode !== actions) anchor = anchor.parentNode;
        if (anchor && anchor.parentNode === actions) actions.insertBefore(button, anchor);
        else actions.prepend(button);
      } catch (error) {
        console.warn('[051][Ditado] falha ao montar o microfone:', error?.message || String(error));
      }
    }
    applyDictationButtons();
  }

  // ---------------------------------------------------------------- Falar em voz alta
  // Botao ao lado do microfone: le a ultima resposta do assistente da conversa aberta
  // (IPC archive:speak -> runtime\falar.ps1). Clicar enquanto fala interrompe.
  const SPEAK_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.3v5.4h3.6L12.4 19V5L7.6 9.3H4z"/><path class="archive-speak-wave w1" d="M15.5 9.1a4.2 4.2 0 0 1 0 5.8"/><path class="archive-speak-wave w2" d="M18.1 6.5a7.9 7.9 0 0 1 0 11"/></svg>';
  const speak = { state: 'idle' };
  let speakRun = 0;

  function currentSessionId() {
    const m = String(location.href || '').match(/\/session\/(ses_[A-Za-z0-9]+)/);
    return m ? m[1] : '';
  }

  function applySpeakButtons() {
    const speaking = speak.state === 'speaking';
    document.querySelectorAll('.archive-speak').forEach(button => {
      button.dataset.state = speak.state;
      button.setAttribute('aria-pressed', String(speaking));
      button.setAttribute('aria-label', speaking ? 'Interromper a fala' : 'Falar a última resposta em voz alta');
      button.title = speaking ? 'Falando a última resposta. Clique para interromper' : 'Falar a última resposta em voz alta (voz neural)';
      if (button.dataset.icon !== 'speak' || !button.firstElementChild) {
        button.innerHTML = SPEAK_ICON;
        button.dataset.icon = 'speak';
      }
    });
  }

  async function stopSpeaking() {
    speakRun++;
    speak.state = 'idle';
    applySpeakButtons();
    try { await api.speak?.({ stop: true }); } catch {}
  }

  async function speakRequest(request) {
    if (!api.speak) { toast('Falar em voz alta indisponível neste build.'); return { ok: false }; }
    const runId = ++speakRun;
    speak.state = 'busy';
    applySpeakButtons();
    const pending = api.speak(request);
    speak.state = 'speaking';
    applySpeakButtons();
    try {
      const result = await pending;
      if (runId !== speakRun) return { ok: true, stopped: true };
      if (!result?.ok && !result?.stopped) toast('Falar: ' + (result?.error || 'não deu para falar'));
      return result || { ok: false };
    } catch (error) {
      if (runId === speakRun) toast('Falar: ' + (error?.message || String(error)));
      return { ok: false, error: error?.message || String(error) };
    } finally {
      if (runId === speakRun) { speak.state = 'idle'; applySpeakButtons(); }
    }
  }

  function toggleSpeak() {
    if (!api.speak) return toast('Falar em voz alta indisponível neste build.');
    if (speak.state === 'busy') return;
    if (speak.state === 'speaking') { stopSpeaking(); return; }
    speakRequest({ sessionId: currentSessionId() });
  }

  // ---------------------------------------------------------------- Modo de voz (orb + microfone + fala)
  // Botao de voz no compositor: liga o modo de voz explicito (estilo ChatGPT/Claude). Enquanto
  // ligado: escuta pelo microfone com transcricao ao vivo (hub de parciais), detecta o fim da
  // fala por silencio, envia o prompt, espera a resposta nova do assistente, fala em voz alta
  // (skill falar-em-voz -> runtime\falar.ps1) e volta a escutar. Ao encerrar, nada fica ligado.
  const VOICE_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.5v3"/><path d="M8 7.5v9"/><path d="M12 4.5v15"/><path d="M16 8v8"/><path d="M20 10.5v3"/></svg>';
  const VOICE_STATES = {
    idle: { label: 'Abrindo microfone', hint: 'Preparando o microfone local.' },
    starting: { label: 'Abrindo microfone', hint: 'Preparando o microfone local.' },
    listening: { label: 'Ouvindo', hint: 'Fale à vontade. Uma pausa envia o prompt; clique no orb para concluir na hora.' },
    thinking: { label: 'Pensando', hint: 'Aguardando a resposta do assistente.' },
    speaking: { label: 'Falando', hint: 'Clique no orb ou em Interromper para responder de novo.' }
  };
  const VOICE_SILENCE_MS = 1150;
  const VOICE_MIN_SPEECH_MS = 280;
  const VOICE_MAX_MS = 90000;
  const VOICE_RESTART_MS = 420;
  const voice = {
    active: false, state: 'idle', run: 0, sessionId: '', partial: '', finalText: '',
    stream: null, ctx: null, source: null, proc: null, mute: null, chunks: [], frames: 0, sampleRate: 16000,
    timer: 0, voicedMs: 0, heardMs: 0, silenceMs: 0, noiseFloor: 0.008, level: 0, pushQueue: Promise.resolve(),
    unlisten: null
  };
  let voiceLevelTimer = 0;
  let voiceLevelShown = 0;
  const voiceLog = (...args) => console.info('[051][Voz]', ...args);

  function applyVoiceButtons() {
    const state = voice.active ? voice.state : 'idle';
    document.querySelectorAll('.archive-voice').forEach(button => {
      button.dataset.state = state;
      button.setAttribute('aria-pressed', String(voice.active));
      button.setAttribute('aria-label', voice.active ? 'Encerrar modo de voz' : 'Ativar modo de voz');
      button.title = voice.active
        ? 'Modo de voz ligado. Clique para encerrar.'
        : 'Modo de voz (skill falar-em-voz + microfone): fale, o 051 CODE transcreve, envia e fala a resposta. Clique para ligar.';
      if (button.dataset.icon !== 'voice' || !button.firstElementChild) {
        button.innerHTML = VOICE_ICON;
        button.dataset.icon = 'voice';
      }
    });
  }

  function applyVoiceState() {
    const layer = document.getElementById('archive-voice-layer');
    if (layer) {
      layer.hidden = !voice.active;
      if (voice.active) {
        const meta = VOICE_STATES[voice.state] || VOICE_STATES.idle;
        const visual = voice.state === 'idle' || voice.state === 'starting' ? 'starting' : voice.state;
        if (layer.dataset.state !== visual) layer.dataset.state = visual;
        const label = layer.querySelector('.archive-voice-label-text');
        if (label && label.textContent !== meta.label) label.textContent = meta.label;
        const hint = layer.querySelector('.archive-voice-hint');
        if (hint && hint.textContent !== meta.hint) hint.textContent = meta.hint;
        const primary = layer.querySelector('.archive-voice-primary');
        const primaryText = voice.state === 'speaking' ? 'Interromper' : voice.state === 'listening' ? 'Concluir fala' : 'Cancelar';
        if (primary && primary.textContent !== primaryText) primary.textContent = primaryText;
        const transcript = layer.querySelector('.archive-voice-transcript');
        if (transcript) {
          const text = voice.finalText || voice.partial;
          const shown = text || (voice.state === 'thinking' ? '…' : 'Fale para começar');
          if (transcript.textContent !== shown) transcript.textContent = shown;
          transcript.dataset.empty = text ? '0' : '1';
        }
      }
    }
    applyVoiceButtons();
  }

  function ensureVoiceOverlay() {
    let layer = document.getElementById('archive-voice-layer');
    if (layer) return layer;
    layer = document.createElement('div');
    layer.id = 'archive-voice-layer';
    layer.className = 'archive-voice-layer';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.setAttribute('aria-label', 'Modo de voz do 051 CODE');
    layer.hidden = true;
    layer.innerHTML = `
      <div class="archive-voice-head">
        <span class="archive-voice-badge">051 CODE · MODO DE VOZ</span>
        <button type="button" class="archive-voice-close" aria-label="Encerrar modo de voz" title="Encerrar modo de voz (Esc)">×</button>
      </div>
      <div class="archive-voice-stage">
        <button type="button" class="archive-voice-orb" aria-label="Orb do modo de voz" title="Clique para concluir a fala, interromper ou cancelar">
          <span class="archive-voice-ring r1"></span>
          <span class="archive-voice-ring r2"></span>
          <span class="archive-voice-ring r3"></span>
          <span class="archive-voice-core">
            <span class="archive-voice-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
          </span>
        </button>
        <div class="archive-voice-label"><span class="archive-voice-dot"></span><span class="archive-voice-label-text">Ouvindo</span></div>
      </div>
      <div class="archive-voice-panel">
        <div class="archive-voice-transcript" aria-live="polite" data-empty="1">Fale para começar</div>
        <div class="archive-voice-hint"></div>
      </div>
      <div class="archive-voice-actions">
        <button type="button" class="archive-voice-action archive-voice-primary">Concluir fala</button>
        <button type="button" class="archive-voice-action archive-voice-secondary">Encerrar</button>
      </div>`;
    layer.querySelector('.archive-voice-orb').onclick = voicePrimaryAction;
    layer.querySelector('.archive-voice-primary').onclick = voicePrimaryAction;
    layer.querySelector('.archive-voice-close').onclick = closeVoice;
    layer.querySelector('.archive-voice-secondary').onclick = closeVoice;
    document.body.append(layer);
    return layer;
  }

  function startVoiceLevelLoop() {
    if (voiceLevelTimer) return;
    voiceLevelTimer = setInterval(() => {
      const layer = document.getElementById('archive-voice-layer');
      if (!layer || !voice.active) return;
      let target = 0.08;
      if (voice.state === 'listening') target = Math.max(0.06, voice.level);
      else if (voice.state === 'speaking') target = 0.3 + Math.abs(Math.sin(Date.now() / 190)) * 0.48 + Math.random() * 0.14;
      else if (voice.state === 'thinking') target = 0.1 + Math.abs(Math.sin(Date.now() / 520)) * 0.12;
      else if (voice.state === 'starting') target = 0.12 + Math.random() * 0.06;
      voiceLevelShown += (target - voiceLevelShown) * 0.38;
      layer.style.setProperty('--archive-voice-level', voiceLevelShown.toFixed(3));
      voice.level *= 0.8;
    }, 90);
  }

  function stopVoiceLevelLoop() {
    clearInterval(voiceLevelTimer);
    voiceLevelTimer = 0;
    voiceLevelShown = 0;
  }

  function setupVoicePartials() {
    if (voice.unlisten || !api.onVoicePartial) return;
    voice.unlisten = api.onVoicePartial(payload => {
      if (!voice.active || voice.state !== 'listening') return;
      if (!voice.sessionId || payload?.id !== voice.sessionId) return;
      const text = String(payload.text || '').replace(/\s+/g, ' ').trim();
      if (!text || text === voice.partial) return;
      voice.partial = text;
      applyVoiceState();
    });
  }

  function cleanupVoiceAudio() {
    clearTimeout(voice.timer);
    voice.timer = 0;
    const { stream, ctx, source, proc, mute } = voice;
    voice.stream = voice.ctx = voice.source = voice.proc = voice.mute = null;
    if (proc) { try { proc.onaudioprocess = null; proc.disconnect(); } catch {} }
    if (source) { try { source.disconnect(); } catch {} }
    if (mute) { try { mute.disconnect(); } catch {} }
    if (stream) { for (const track of stream.getTracks()) { try { track.stop(); } catch {} } }
    if (ctx) { try { ctx.close(); } catch {} }
    voice.chunks = [];
    voice.frames = 0;
  }

  function pcmBase64FromFloat(input) {
    const pcm = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      pcm[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
    }
    const bytes = new Uint8Array(pcm.buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  }

  function pcmBase64FromChunks(chunks, frames) {
    const all = new Float32Array(frames);
    let offset = 0;
    for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.length; }
    return pcmBase64FromFloat(all);
  }

  function voiceFail(message) {
    toast(message, 12000);
    if (!voice.active) return;
    voiceLog('falha:', message);
    // Erro de microfone/modelo encerra o modo para o operador nao ficar preso na tela.
    closeVoice();
  }

  async function startVoiceListening(runId) {
    if (!voice.active || runId !== voice.run) return;
    if (voice.state === 'listening' || voice.state === 'starting') return;
    voice.partial = '';
    voice.finalText = '';
    voice.sessionId = '';
    voice.state = 'starting';
    applyVoiceState();
    if (!api.speechTranscribe || !api.speechStatus) return voiceFail('Modo de voz indisponível neste build.');
    if (!navigator.mediaDevices?.getUserMedia) return voiceFail('Este computador não expôs o microfone para o app.');
    let status;
    try { status = await api.speechStatus(); }
    catch (error) { return voiceFail('Voz: ' + (error?.message || String(error))); }
    if (runId !== voice.run || !voice.active) return;
    if (!status?.available) {
      const detail = status && status.binaryExists === false
        ? 'binário whisper-cli.exe ausente'
        : 'modelo do Whisper ausente em ' + ((status?.modelDirs || [])[0] || 'runtime\\whisper\\models');
      return voiceFail('Modo de voz indisponível: ' + detail + '. Rode tools\\whisper-setup.js para instalar.');
    }
    let hub = null;
    if (api.voiceStart) {
      try { hub = await api.voiceStart({ language: 'pt' }); } catch { hub = null; }
    }
    if (runId !== voice.run || !voice.active) {
      if (hub?.ok && hub.id) api.voiceCancel?.({ id: hub.id });
      return;
    }
    const hubId = hub?.ok && hub.id ? hub.id : '';
    voice.sessionId = hubId;
    if (!hubId) voiceLog('parciais indisponíveis; seguindo só com a transcrição final:', hub?.error || '?');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (runId !== voice.run || !voice.active) {
        for (const track of stream.getTracks()) { try { track.stop(); } catch {} }
        if (hubId) { api.voiceCancel?.({ id: hubId }); if (voice.sessionId === hubId) voice.sessionId = ''; }
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx({ sampleRate: 16000 });
      await ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(2048, 1, 1);
      const muteGain = ctx.createGain();
      muteGain.gain.value = 0;
      voice.stream = stream; voice.ctx = ctx; voice.source = source; voice.proc = proc; voice.mute = muteGain;
      voice.chunks = []; voice.frames = 0; voice.sampleRate = ctx.sampleRate || 16000;
      voice.voicedMs = 0; voice.heardMs = 0; voice.silenceMs = 0; voice.noiseFloor = 0.008;
      const blockMs = (2048 / voice.sampleRate) * 1000;
      proc.onaudioprocess = event => {
        if (voice.proc !== proc || voice.state !== 'listening') return;
        const input = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        voice.chunks.push(copy);
        voice.frames += copy.length;
        let sum = 0;
        for (let i = 0; i < copy.length; i += 4) sum += copy[i] * copy[i];
        const rms = Math.sqrt(sum / Math.max(1, Math.ceil(copy.length / 4)));
        voice.level = Math.min(1, rms * 11);
        if (rms > Math.max(0.012, voice.noiseFloor * 3.2)) {
          voice.voicedMs += blockMs;
          voice.silenceMs = 0;
        } else {
          if (voice.voicedMs < 150) voice.noiseFloor = voice.noiseFloor * 0.92 + rms * 0.08;
          if (voice.voicedMs >= VOICE_MIN_SPEECH_MS) voice.silenceMs += blockMs;
        }
        if (voice.voicedMs >= VOICE_MIN_SPEECH_MS) voice.heardMs = voice.voicedMs;
        if (voice.sessionId && api.voicePush) {
          const id = voice.sessionId;
          const b64 = pcmBase64FromFloat(copy);
          const rate = voice.sampleRate;
          voice.pushQueue = voice.pushQueue.then(() => api.voicePush({ id, pcm16Base64: b64, sampleRate: rate })).catch(() => {});
        }
        if (voice.heardMs >= VOICE_MIN_SPEECH_MS && voice.silenceMs >= VOICE_SILENCE_MS) finishVoiceTurn();
      };
      source.connect(proc);
      proc.connect(muteGain);
      muteGain.connect(ctx.destination);
      for (const track of stream.getAudioTracks()) track.onended = () => { if (voice.state === 'listening' && voice.active) finishVoiceTurn(); };
      voice.timer = setTimeout(() => {
        if (voice.state === 'listening' && voice.active) { voiceLog('limite de 90s por fala'); finishVoiceTurn(); }
      }, VOICE_MAX_MS);
      voice.state = 'listening';
      applyVoiceState();
      voiceLog('escutando | sampleRate:', voice.sampleRate, '| parciais:', voice.sessionId || 'off');
    } catch (error) {
      if (hubId) { api.voiceCancel?.({ id: hubId }); if (voice.sessionId === hubId) voice.sessionId = ''; }
      cleanupVoiceAudio();
      const name = error?.name || '';
      voiceFail(name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Microfone bloqueado: permita o acesso ao microfone nas configurações de privacidade do Windows.'
        : 'Não foi possível abrir o microfone: ' + (error?.message || String(error)));
    }
  }

  async function voiceResumeListening(runId) {
    if (!voice.active || runId !== voice.run) return;
    voice.state = 'idle';
    cleanupVoiceAudio();
    await sleep(VOICE_RESTART_MS);
    if (!voice.active || runId !== voice.run) return;
    startVoiceListening(runId);
  }

  async function voiceSendPrompt(text) {
    const editor = composerEditor();
    if (!editor) return { ok: false, error: 'Abra uma conversa para usar o modo de voz.' };
    const knownSession = currentSessionId();
    let baseline = '';
    if (api.replyId && knownSession) {
      try { const res = await api.replyId({ sessionId: knownSession }); baseline = res?.id || ''; } catch {}
    }
    try {
      replace(editor, text);
    } catch (error) {
      return { ok: false, error: error?.message || 'Não foi possível preencher o compositor.' };
    }
    const send = await waitFor(() => {
      const btn = sendButton();
      return btn && !btn.disabled ? btn : null;
    }, 3000, 80);
    if (!send) return { ok: false, error: 'O botão Enviar não habilitou. Revise o compositor.' };
    send.click();
    const sessionId = knownSession || await waitFor(() => currentSessionId(), 5000, 150) || '';
    if (!sessionId) return { ok: false, error: 'A conversa não abriu depois do envio.' };
    return { ok: true, sessionId, baseline };
  }

  async function finishVoiceTurn() {
    if (voice.state !== 'listening') return;
    const runId = voice.run;
    clearTimeout(voice.timer);
    voice.timer = 0;
    voice.state = 'thinking';
    applyVoiceState();
    const hubId = voice.sessionId;
    voice.sessionId = '';
    if (hubId) voice.pushQueue = voice.pushQueue.then(() => api.voiceCancel?.({ id: hubId })).catch(() => {});
    await sleep(DICTATION_TAIL_MS);
    if (runId !== voice.run || !voice.active) return;
    const chunks = voice.chunks;
    const frames = voice.frames;
    const rate = voice.sampleRate;
    cleanupVoiceAudio();
    if (!frames) return voiceResumeListening(runId);
    let text = '';
    try {
      const result = await api.speechTranscribe({ pcm16Base64: pcmBase64FromChunks(chunks, frames), sampleRate: rate, language: 'pt' });
      if (runId !== voice.run || !voice.active) return;
      if (!result?.ok) return voiceFail('Voz: ' + (result?.error || 'falha ao transcrever.'));
      text = String(result.text || '').replace(/\s+/g, ' ').trim();
    } catch (error) {
      if (runId === voice.run && voice.active) voiceFail('Voz: ' + (error?.message || String(error)));
      return;
    }
    if (!text) { voiceLog('nenhuma fala reconhecida; voltando a escutar'); return voiceResumeListening(runId); }
    voice.finalText = text;
    voice.partial = '';
    applyVoiceState();
    voiceLog('transcrição:', text.slice(0, 140));
    const sent = await voiceSendPrompt(text);
    if (runId !== voice.run || !voice.active) return;
    if (!sent.ok) {
      toast(sent.error || 'Não foi possível enviar o prompt de voz.', 9000);
      return voiceResumeListening(runId);
    }
    if (!api.replyWait) return voiceResumeListening(runId);
    const reply = await api.replyWait({ sessionId: sent.sessionId, baseline: sent.baseline || '', timeoutMs: 150000 });
    if (runId !== voice.run || !voice.active) return;
    if (!reply?.ok || !reply.text) {
      if (reply?.error) toast('Voz: ' + reply.error, 9000);
      return voiceResumeListening(runId);
    }
    voice.finalText = String(reply.text);
    voice.partial = '';
    voice.state = 'speaking';
    applyVoiceState();
    voiceLog('falando resposta | caracteres:', voice.finalText.length);
    const spoken = await speakRequest({ text: voice.finalText });
    if (runId !== voice.run || !voice.active) return;
    if (!spoken?.ok && !spoken?.stopped) toast('Voz: ' + (spoken?.error || 'falha ao falar a resposta.'), 9000);
    await sleep(280);
    if (runId === voice.run && voice.active) {
      voice.state = 'idle';
      startVoiceListening(runId);
    }
  }

  function voicePrimaryAction() {
    if (!voice.active) return;
    if (voice.state === 'listening') { finishVoiceTurn(); return; }
    if (voice.state === 'speaking') {
      const runId = ++voice.run;
      api.replyCancel?.();
      stopSpeaking().then(() => {
        if (voice.active && runId === voice.run) { voice.state = 'idle'; startVoiceListening(runId); }
      });
      return;
    }
    // starting/thinking/cancelar: descarta a etapa atual e volta a escutar.
    const runId = ++voice.run;
    cleanupVoiceAudio();
    api.replyCancel?.();
    if (speak.state !== 'idle') stopSpeaking();
    voice.sessionId = '';
    voice.state = 'idle';
    startVoiceListening(runId);
  }

  function openVoice() {
    if (!api.speechTranscribe) return toast('Modo de voz indisponível neste build.');
    if (voice.active) return;
    voice.active = true;
    const runId = ++voice.run;
    voice.state = 'idle';
    voice.partial = '';
    voice.finalText = '';
    setupVoicePartials();
    ensureVoiceOverlay();
    applyVoiceState();
    startVoiceLevelLoop();
    voiceLog('modo de voz ligado');
    startVoiceListening(runId);
  }

  function closeVoice() {
    if (!voice.active) return;
    voice.active = false;
    voice.run++;
    voice.state = 'idle';
    const hubId = voice.sessionId;
    voice.sessionId = '';
    if (hubId) api.voiceCancel?.({ id: hubId });
    api.replyCancel?.();
    cleanupVoiceAudio();
    stopVoiceLevelLoop();
    if (speak.state !== 'idle') stopSpeaking();
    voice.partial = '';
    voice.finalText = '';
    applyVoiceState();
    voiceLog('modo de voz encerrado');
  }

  function toggleVoice() {
    if (voice.active) closeVoice();
    else openVoice();
  }

  // Insere os botoes de voz (modo de voz e falar) antes do microfone / Enviar.
  function mountVoice() {
    setupVoicePartials();
    for (const composer of document.querySelectorAll('form[data-component="composer"]')) {
      try {
        const actions = composer.querySelector('[data-slot="composer-actions"]');
        if (!actions) continue;
        const send = [...actions.querySelectorAll('button[aria-label]')].find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim()));
        if (!actions.querySelector('.archive-voice')) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'archive-voice';
          button.onclick = toggleVoice;
          let anchor = actions.querySelector('.archive-speak') || actions.querySelector('.archive-mic') || send || null;
          while (anchor && anchor.parentNode !== actions) anchor = anchor.parentNode;
          if (anchor && anchor.parentNode === actions) actions.insertBefore(button, anchor);
          else actions.prepend(button);
        }
        if (!actions.querySelector('.archive-speak')) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'archive-speak';
          button.onclick = toggleSpeak;
          let anchor = actions.querySelector('.archive-mic') || send || null;
          while (anchor && anchor.parentNode !== actions) anchor = anchor.parentNode;
          if (anchor && anchor.parentNode === actions) actions.insertBefore(button, anchor);
          else actions.prepend(button);
        }
      } catch (error) {
        console.warn('[051][Voz] falha ao montar os botões de voz:', error?.message || String(error));
      }
    }
    applyVoiceButtons();
    applySpeakButtons();
  }

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !voice.active) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    closeVoice();
  }, true);

  // ---------------------------------------------------------------- Densidade da barra
  // A barra e nowrap: nunca quebra para segunda linha. Em compositor estreito (ou com label
  // temporario maior, como "Trocando…" e "Criando…"), a densidade compacta
  // padding/fonte/esconde a marca antes de faltar espaco. Medida pela largura real da barra.
  const toolbarObservers = new WeakMap();
  // Sem marca na barra (so chip de rede + acoes), os limites desceram em relacao a 2.11.2;
  // o loop de overflow abaixo cobre qualquer estimativa otimista.
  function updateToolbarDensity(bar) {
    // Skin Infinity: os botoes ficam no tamanho normal e a barra rola na horizontal quando
    // falta espaco. As densidades compactas so apertam espacamento e fonte para a barra
    // caber inteira (o botao Modos fica no fim e nao pode sumir no overflow).
    if (document.documentElement.dataset.archiveSkin === 'infinity') {
      bar.dataset.density = 'wide';
      let density = 'wide';
      while (bar.scrollWidth > bar.clientWidth && density !== 'tight') {
        density = density === 'wide' ? 'narrow' : 'tight';
        bar.dataset.density = density;
      }
      return;
    }
    // Largura border-box da barra: estavel mesmo quando a densidade muda o padding.
    const width = bar.clientWidth;
    let density = width < 520 ? 'tight' : width < 590 ? 'narrow' : width < 668 ? 'medium' : 'wide';
    if (bar.dataset.density !== density) bar.dataset.density = density;
    // Label temporario pode crescer depois do ultimo resize; sobe a compactacao ate caber.
    while (bar.scrollWidth > bar.clientWidth && density !== 'tight') {
      density = density === 'wide' ? 'medium' : density === 'medium' ? 'narrow' : 'tight';
      bar.dataset.density = density;
    }
  }
  function refreshToolbarDensity() {
    document.querySelectorAll('.archive-tools').forEach(updateToolbarDensity);
  }
  function observeToolbar(bar) {
    updateToolbarDensity(bar);
    if (toolbarObservers.has(bar)) return;
    const observer = new ResizeObserver(() => updateToolbarDensity(bar));
    observer.observe(bar, { box: 'border-box' });
    toolbarObservers.set(bar, observer);
  }

  // Quando a barra passa da largura (janela estreita), o mouse rola na horizontal
  // arrastando. O botao so dispara clique se o ponteiro andou menos que o limiar; o
  // clique que nasce no fim de um arrasto e engolido na captura.
  const dragScrollWired = new WeakSet();
  function enableDragScroll(bar) {
    if (dragScrollWired.has(bar)) return;
    dragScrollWired.add(bar);
    let drag = null;
    let suppressClickUntil = 0;
    bar.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      drag = { id: event.pointerId, startX: event.clientX, startLeft: bar.scrollLeft, moved: false };
    });
    bar.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.startX;
      if (!drag.moved) {
        if (Math.abs(dx) < 5) return;
        drag.moved = true;
        bar.dataset.dragging = '1';
        try { bar.setPointerCapture(drag.id); } catch {}
      }
      event.preventDefault();
      bar.scrollLeft = drag.startLeft - dx;
    });
    const finish = event => {
      if (!drag || event.pointerId !== drag.id) return;
      if (drag.moved) suppressClickUntil = Date.now() + 250;
      drag = null;
      delete bar.dataset.dragging;
    };
    bar.addEventListener('pointerup', finish);
    bar.addEventListener('pointercancel', finish);
    bar.addEventListener('lostpointercapture', finish);
    bar.addEventListener('click', event => {
      if (Date.now() >= suppressClickUntil) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }

  let updateProgressUnsub = null;
  function wireUpdateSection(host) {
    const status = host.querySelector('.archive-update-status');
    const btnCheck = host.querySelector('.archive-update-check');
    const btnInstall = host.querySelector('.archive-update-install');
    const auto = host.querySelector('.archive-autoupdate');
    if (!updateProgressUnsub && api.onUpdateProgress) {
      updateProgressUnsub = api.onUpdateProgress(progress => {
        // A secao e remontada a cada abertura das Configuracoes; resolve o status vivo.
        const live = document.querySelector('[data-archive-settings] .archive-update-status') || status;
        if (!live) return;
        if (progress?.phase === 'download' && progress.total > 0) {
          live.textContent = 'Baixando atualização… ' + Math.round(progress.received / progress.total * 100) + '%';
        } else if (progress?.phase === 'done') {
          live.textContent = 'Download conferido (SHA-256 ok). Instalando…';
        } else if (progress?.phase === 'installing') {
          live.textContent = 'Instalando a atualização v' + (progress.version || '') + ' — o app fecha e reabre sozinho.';
        } else if (progress?.phase === 'auto-available') {
          live.textContent = 'Nova versão v' + (progress.latestVersion || '') + ' disponível: use o botão Atualizar na barra do compositor ou "Baixar e instalar" acima.';
        } else if (progress?.phase === 'auto-found') {
          live.textContent = 'Nova versão v' + (progress.latestVersion || '') + ' encontrada ao abrir: baixando em segundo plano…';
        } else if (progress?.phase === 'auto-retry') {
          live.textContent = 'Atualização automática: nova tentativa em instantes (' + (progress.message || 'falha de rede') + ')…';
        } else if (progress?.phase === 'auto-error') {
          live.textContent = 'Atualização automática falhou: ' + (progress.message || 'erro desconhecido') + '. Use "Verificar agora".';
        }
      });
    }
    auto.checked = settings?.autoUpdate !== false;
    auto.onchange = async () => {
      try { apply(await api.save({ autoUpdate: auto.checked })); }
      catch (error) { toast(error.message || String(error)); auto.checked = settings?.autoUpdate !== false; }
    };
    async function refresh() {
      btnCheck.disabled = true;
      status.textContent = 'Consultando o GitHub…';
      try {
        const info = await api.updateCheck();
        status.textContent = info.message || '';
        btnInstall.hidden = !(info && !info.upToDate && !info.disabled);
        btnInstall.textContent = info.latestVersion ? ('Baixar e instalar v' + info.latestVersion) : 'Baixar e instalar';
        return info;
      } catch (error) {
        status.textContent = 'Falha ao verificar: ' + (error?.message || String(error));
        return null;
      } finally { btnCheck.disabled = false; }
    }
    btnCheck.onclick = () => { refresh(); };
    btnInstall.onclick = async () => {
      btnInstall.disabled = true;
      btnCheck.disabled = true;
      try {
        status.textContent = 'Baixando o instalador…';
        const down = await api.updateDownload();
        status.textContent = 'SHA-256 conferido (' + (down.sha256 || '').slice(0, 12) + '…). Instalando v' + (down.version || '') + ' — o app vai fechar e reabrir atualizado.';
        await api.updateInstall();
      } catch (error) {
        status.textContent = 'Falha na atualização: ' + (error?.message || String(error));
        btnInstall.disabled = false;
        btnCheck.disabled = false;
      }
    };
    refresh();
  }

  // ---------------------------------------------------------------- Archive nas Configuracoes
  // A secao Archive vive na aba Preferencias das Configuracoes nativas do app, com as
  // mesmas classes e tokens das linhas nativas (settings-section / settings-row).
  // Nao existe botao proprio nem modal de engrenagem na barra do compositor.
  const PREFERENCES_TITLE = /^(prefer[êe]ncias|preferences)$/i;
  const ARCHIVE_THEMES = [['tropa', 'Padrão'], ['aurora', 'Aurora'], ['nebula', 'Nebulosa'], ['grid', 'Grade'], ['mono', 'Monocromático']];
  const ARCHIVE_SETTINGS_HTML = `
    <h3 class="settings-section-title">051 CODE</h3>
    <div data-component="settings-list">
      <div data-component="settings-row" data-align="start">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Atualizações</div>
          <div data-slot="settings-row-description">Verifica o último release no GitHub, baixa o instalador, confere o SHA-256 e instala por cima. Chats, configurações e perfil ficam fora da pasta do programa e não são tocados.</div>
          <div class="archive-settings-status" role="status" aria-live="polite">
            <p class="archive-update-status">Carregando…</p>
            <div class="archive-settings-actions">
              <button type="button" class="archive-update-check">Verificar agora</button>
              <button type="button" class="archive-update-install" hidden>Baixar e instalar</button>
            </div>
          </div>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Atualizar automaticamente ao abrir</div>
          <div data-slot="settings-row-description">A cada abertura procura versão nova no GitHub; se houver, mostra o botão Atualizar vX na barra do compositor — o clique baixa, confere o SHA-256, instala e reabre o app atualizado. Desligado, só atualiza pelo botão acima.</div>
        </div>
        <div data-slot="settings-row-control">
          <label data-component="switch" class="archive-switch">
            <input type="checkbox" data-slot="switch-input" class="archive-autoupdate">
            <span data-slot="switch-control"><span data-slot="switch-thumb"></span></span>
            <span data-slot="switch-label" class="archive-visually-hidden">Atualizar automaticamente ao abrir</span>
          </label>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Tema do 051 CODE</div>
          <div data-slot="settings-row-description">Paleta completa do app: fundo, textos, botões e destaques.</div>
        </div>
        <div data-slot="settings-row-control">
          <select class="archive-native-select archive-theme" aria-label="Tema do 051 CODE"></select>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Papel de parede</div>
          <div data-slot="settings-row-description">Imagem de fundo atrás da interface, ou o fundo escuro liso com as estrelas.</div>
        </div>
        <div data-slot="settings-row-control">
          <button type="button" class="archive-wallpaper-open">Escolher imagem…</button>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Opacidade do fundo</div>
          <div data-slot="settings-row-description">Quanto a imagem de fundo aparece atrás da interface.</div>
        </div>
        <div data-slot="settings-row-control">
          <div class="archive-native-range-wrap"><input type="range" class="archive-native-range archive-opacity" min="0.05" max="1" step="0.01" aria-label="Opacidade do fundo"><output class="archive-native-range-out archive-opacity-out"></output></div>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Desfoque do fundo</div>
          <div data-slot="settings-row-description">Desfoque somente na imagem de fundo (padrão 0).</div>
        </div>
        <div data-slot="settings-row-control">
          <div class="archive-native-range-wrap"><input type="range" class="archive-native-range archive-blur" min="0" max="16" step="1" aria-label="Desfoque do fundo"><output class="archive-native-range-out archive-blur-out"></output></div>
        </div>
      </div>
      <div data-component="settings-row" data-align="start">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Escala da interface</div>
          <div data-slot="settings-row-description">Tamanho geral da interface, de 80% a 130% (padrão 100%). "Restaurar padrão" volta tema, fundo, opacidade, desfoque e escala para o padrão.</div>
          <div class="archive-scale-actions">
            <div class="archive-native-range-wrap"><input type="range" class="archive-native-range archive-scale" min="80" max="130" step="5" aria-label="Escala da interface"><output class="archive-native-range-out archive-scale-out"></output></div>
            <button type="button" class="archive-scale-reset" title="Volta tema, fundo, opacidade, desfoque e escala para o padrão">Restaurar padrão</button>
          </div>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Efeitos e animações</div>
          <div data-slot="settings-row-description">Campo de estrelas, halo de matriz sob o compositor, aura do logo e respiração da borda. Atalho: Ctrl+Alt+X.</div>
        </div>
        <div data-slot="settings-row-control">
          <label data-component="switch" class="archive-switch">
            <input type="checkbox" data-slot="switch-input" class="archive-fx">
            <span data-slot="switch-control"><span data-slot="switch-thumb"></span></span>
            <span data-slot="switch-label" class="archive-visually-hidden">Efeitos e animações</span>
          </label>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Sons da interface</div>
          <div data-slot="settings-row-description">Cliques, abertura de menus e avisos. Atalho: Ctrl+Alt+S.</div>
        </div>
        <div data-slot="settings-row-control">
          <label data-component="switch" class="archive-switch">
            <input type="checkbox" data-slot="switch-input" class="archive-sound">
            <span data-slot="switch-control"><span data-slot="switch-thumb"></span></span>
            <span data-slot="switch-label" class="archive-visually-hidden">Sons da interface</span>
          </label>
        </div>
      </div>
      <div data-component="settings-row" data-align="start">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Som do clique</div>
          <div data-slot="settings-row-description">Escolhe um áudio do PC para cliques, abertura de menus e avisos (MP3, WAV, OGG, M4A, AAC, FLAC, OPUS ou WEBM, até 8 MB). Hover e latido continuam os do 051 CODE.</div>
          <div class="archive-sound-status"><span class="archive-sound-name">Padrão do 051 CODE</span></div>
        </div>
        <div data-slot="settings-row-control">
          <div class="archive-sound-actions">
            <button type="button" class="archive-sound-choose">Escolher som…</button>
            <button type="button" class="archive-sound-clear" hidden>Usar padrão</button>
          </div>
        </div>
      </div>
      <div data-component="settings-row">
        <div data-slot="settings-row-copy">
          <div data-slot="settings-row-title">Habilidades</div>
          <div data-slot="settings-row-description">Biblioteca completa de skills da instalação e do usuário.</div>
        </div>
        <div data-slot="settings-row-control">
          <button type="button" class="archive-skills-open">Abrir biblioteca</button>
        </div>
      </div>
    </div>`;

  function syncArchiveSwitch(input) {
    const sw = input?.closest('[data-component="switch"]');
    if (sw) sw.toggleAttribute('data-checked', !!input.checked);
  }

  // Som de clique personalizado: o main guarda o arquivo no perfil e devolve um data URL.
  // archive-motion.js e um script defer posterior; se o payload chegar antes dele existir,
  // fica pendente e e aplicado no primeiro flush com ArchiveMotion disponivel.
  let clickSoundPending = null;
  let clickSoundToken = 0;
  let clickSoundBooted = false;

  function motionReady() {
    return !!(window.ArchiveMotion && typeof window.ArchiveMotion.setClickSound === 'function');
  }

  function pushClickSound(payload) {
    clickSoundPending = payload;
    if (!motionReady()) return false;
    window.ArchiveMotion.setClickSound(payload);
    clickSoundPending = null;
    return true;
  }

  function flushClickSound() {
    if (clickSoundPending && motionReady()) {
      window.ArchiveMotion.setClickSound(clickSoundPending);
      clickSoundPending = null;
    }
  }

  function hydrateClickSound() {
    if (clickSoundBooted || !motionReady() || typeof api.soundGet !== 'function') return;
    clickSoundBooted = true;
    const token = clickSoundToken;
    api.soundGet().then(result => {
      if (token !== clickSoundToken) return;
      if (result && result.dataUrl) pushClickSound({ src: result.dataUrl, name: result.name || '' });
    }).catch(() => {});
  }

  let motionPoll = 0;
  function waitForMotion() {
    if (motionReady()) { hydrateClickSound(); return; }
    if (++motionPoll > 150) return;
    setTimeout(waitForMotion, 40);
  }

  function refreshArchiveSettings() {
    document.querySelectorAll('[data-archive-settings]').forEach(section => {
      const theme = section.querySelector('.archive-theme');
      if (theme && document.activeElement !== theme) {
        theme.value = ARCHIVE_THEMES.some(([id]) => id === settings?.background) ? settings.background : 'tropa';
      }
      const opacity = section.querySelector('.archive-opacity');
      const opacityOut = section.querySelector('.archive-opacity-out');
      if (opacity && document.activeElement !== opacity) opacity.value = String(settings?.opacity ?? 0.72);
      if (opacity && opacityOut) opacityOut.textContent = Math.round(Number(opacity.value) * 100) + '%';
      const blur = section.querySelector('.archive-blur');
      const blurOut = section.querySelector('.archive-blur-out');
      if (blur && document.activeElement !== blur) blur.value = String(settings?.blur ?? 0);
      if (blur && blurOut) blurOut.textContent = blur.value + ' px';
      const scale = section.querySelector('.archive-scale');
      const scaleOut = section.querySelector('.archive-scale-out');
      const scalePct = Math.round((Number(settings?.uiScale) || 1) * 100);
      if (scale && document.activeElement !== scale) scale.value = String(scalePct);
      if (scale && scaleOut) scaleOut.textContent = scale.value + '%';
      const auto = section.querySelector('.archive-autoupdate');
      if (auto) { auto.checked = settings?.autoUpdate !== false; syncArchiveSwitch(auto); }
      const fx = section.querySelector('.archive-fx');
      if (fx) { fx.checked = window.ArchiveMotion ? !!window.ArchiveMotion.fx : true; syncArchiveSwitch(fx); }
      const sound = section.querySelector('.archive-sound');
      if (sound) { sound.checked = window.ArchiveMotion ? !!window.ArchiveMotion.sounds : true; syncArchiveSwitch(sound); }
      const soundName = section.querySelector('.archive-sound-name');
      const soundClear = section.querySelector('.archive-sound-clear');
      const hasClickSound = !!(settings && settings.clickSound);
      if (soundName) {
        const label = hasClickSound ? (settings.clickSoundName || 'Som personalizado') : 'Padrão do 051 CODE';
        if (soundName.textContent !== label) soundName.textContent = label;
      }
      if (soundClear && soundClear.hidden === hasClickSound) soundClear.hidden = !hasClickSound;
    });
  }

  function wireArchiveSettings(section) {
    wireUpdateSection(section);

    const theme = section.querySelector('.archive-theme');
    for (const [id, name] of ARCHIVE_THEMES) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = name;
      theme.append(option);
    }
    theme.onchange = async () => {
      theme.disabled = true;
      try { apply(await api.save({ background: theme.value })); }
      catch (error) { theme.value = settings?.background || 'tropa'; toast(error.message || String(error)); }
      finally { theme.disabled = false; }
    };

    section.querySelector('.archive-wallpaper-open').onclick = () => openWallpaperModal();

    const opacity = section.querySelector('.archive-opacity');
    const opacityOut = section.querySelector('.archive-opacity-out');
    const blur = section.querySelector('.archive-blur');
    const blurOut = section.querySelector('.archive-blur-out');
    opacity.oninput = () => {
      opacityOut.textContent = Math.round(Number(opacity.value) * 100) + '%';
      apply({ ...(settings || {}), opacity: Number(opacity.value) });
    };
    blur.oninput = () => {
      blurOut.textContent = blur.value + ' px';
      apply({ ...(settings || {}), blur: Number(blur.value) });
    };
    opacity.onchange = async () => { try { apply(await api.save({ opacity: Number(opacity.value) })); } catch (error) { toast(error.message || String(error)); } };
    blur.onchange = async () => { try { apply(await api.save({ blur: Number(blur.value) })); } catch (error) { toast(error.message || String(error)); } };

    const scale = section.querySelector('.archive-scale');
    const scaleOut = section.querySelector('.archive-scale-out');
    scale.oninput = () => {
      scaleOut.textContent = scale.value + '%';
      apply({ ...(settings || {}), uiScale: Number(scale.value) / 100 });
    };
    scale.onchange = async () => { try { apply(await api.save({ uiScale: Number(scale.value) / 100 })); } catch (error) { toast(error.message || String(error)); } };
    const resetAppearance = section.querySelector('.archive-scale-reset');
    resetAppearance.onclick = async () => {
      resetAppearance.disabled = true;
      try {
        apply(await api.save({ background: 'tropa', wallpaper: false, opacity: 0.72, blur: 0, uiScale: 1 }));
        toast('Aparência restaurada para o padrão.');
      } catch (error) { toast(error.message || String(error)); }
      finally { resetAppearance.disabled = false; }
    };

    const fx = section.querySelector('.archive-fx');
    fx.onchange = () => {
      syncArchiveSwitch(fx);
      if (window.ArchiveMotion) window.ArchiveMotion.setFx(fx.checked);
    };
    const sound = section.querySelector('.archive-sound');
    sound.onchange = () => {
      syncArchiveSwitch(sound);
      if (window.ArchiveMotion) window.ArchiveMotion.setSounds(sound.checked);
    };
    const soundChoose = section.querySelector('.archive-sound-choose');
    const soundClear = section.querySelector('.archive-sound-clear');
    soundChoose.onclick = async () => {
      soundChoose.disabled = true;
      try {
        const result = await api.soundChoose();
        if (!result || result.canceled) return;
        clickSoundToken++;
        clickSoundBooted = true;
        if (result.settings) apply(result.settings);
        pushClickSound({ src: result.dataUrl || '', name: result.name || '' });
        refreshArchiveSettings();
        toast(result.name ? 'Som do clique: ' + result.name : 'Som do clique definido.');
      } catch (error) {
        toast('Não foi possível usar esse som: ' + (error?.message || String(error)));
      } finally { soundChoose.disabled = false; }
    };
    soundClear.onclick = async () => {
      soundClear.disabled = true;
      try {
        const result = await api.soundClear();
        clickSoundToken++;
        clickSoundBooted = true;
        if (result?.settings) apply(result.settings);
        pushClickSound({ src: '', name: '' });
        refreshArchiveSettings();
        toast('Som do clique voltou ao padrão.');
      } catch (error) {
        toast('Não foi possível restaurar o som: ' + (error?.message || String(error)));
      } finally { soundClear.disabled = false; }
    };
    const auto = section.querySelector('.archive-autoupdate');
    auto.addEventListener('change', () => syncArchiveSwitch(auto));

    section.querySelector('.archive-skills-open').onclick = () => openSkillsModal();

    refreshArchiveSettings();
  }

  function mountNativeSettings() {
    for (const panel of document.querySelectorAll('.settings-panel')) {
      if (panel.hidden) continue;
      const title = panel.querySelector('.settings-tab-title');
      if (!title || !PREFERENCES_TITLE.test((title.textContent || '').trim())) continue;
      if (panel.querySelector('[data-archive-settings]')) continue;
      const body = panel.querySelector('.settings-tab-body');
      if (!body) continue;
      const section = document.createElement('section');
      section.className = 'settings-section archive-settings-section';
      section.setAttribute('data-archive-settings', '');
      section.innerHTML = ARCHIVE_SETTINGS_HTML;
      body.append(section);
      wireArchiveSettings(section);
    }
  }

  // ---------------------------------------------------------------- Extensoes (Habilidades, Plug-ins, MCP)
  // A tela nativa so lista as poucas skills que o servidor conhece; a biblioteca do Archive
  // vive em runtime/defaults/skills + perfil/skills. O bloco abaixo injeta a lista completa
  // na aba Habilidades com as mesmas classes das linhas nativas, e um botao no cabecalho da
  // pagina abre a pasta certa conforme a subaba ativa (MCP / Plug-ins / Habilidades).
  const EXT_FOLDER_TABS = [
    { target: 'mcp', label: 'Abrir pasta do MCP', test: /^mcp$/i },
    { target: 'plugins', label: 'Abrir pasta de plug-ins', test: /^(plugins?|plug-ins?)$/i },
    { target: 'skills-install', label: 'Abrir pasta de habilidades', test: /^(habilidades|skills)$/i }
  ];
  const EXT_SKILLS_PAGE = 120;
  const extSkills = { status: 'idle', list: [], error: '', query: '', limit: EXT_SKILLS_PAGE, sig: '' };

  function extTabsRoot() {
    return document.querySelector('.settings-extensions-tabs');
  }

  function extFolderButton(actions) {
    let btn = actions.querySelector('.archive-ext-folder');
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'archive-ext-folder';
    btn.addEventListener('click', async () => {
      const target = btn.dataset.target || '';
      if (!target) return;
      btn.disabled = true;
      try {
        const result = await api.extFolder(target);
        if (result && result.opened === false) toast('Não foi possível abrir a pasta: ' + (result.error || 'erro desconhecido'));
      } catch (error) {
        toast('Não foi possível abrir a pasta: ' + (error?.message || String(error)));
      } finally { btn.disabled = false; }
    });
    actions.append(btn);
    return btn;
  }

  function loadExtSkills(force) {
    if (extSkills.status === 'loading') return;
    if (extSkills.status === 'ready' && !force) return;
    if (typeof api.skillsList !== 'function') return;
    extSkills.status = 'loading';
    extSkills.error = '';
    api.skillsList().then(result => {
      extSkills.list = Array.isArray(result?.skills) ? result.skills.slice() : [];
      extSkills.status = 'ready';
      extSkills.sig = '';
      document.querySelectorAll('.archive-ext-skills').forEach(renderExtSkills);
    }).catch(error => {
      extSkills.status = 'error';
      extSkills.error = error?.message || String(error);
      extSkills.sig = '';
      document.querySelectorAll('.archive-ext-skills').forEach(renderExtSkills);
    });
  }

  function filteredExtSkills() {
    const query = extSkills.query.trim().toLowerCase();
    if (!query) return extSkills.list;
    return extSkills.list.filter(skill => ((skill.name || '') + ' ' + (skill.id || '') + ' ' + (skill.description || '')).toLowerCase().includes(query));
  }

  function extSkillIcon() {
    const icon = document.createElement('span');
    icon.className = 'archive-ext-skill-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2.5h5l3 3v8H4z"/><path d="M9 2.5v3h3"/></svg>';
    return icon;
  }

  async function openExtSkill(skill, btn) {
    btn.disabled = true;
    try {
      const result = await api.skillsOpen({ id: skill.id });
      if (result && result.opened === false) toast('Não foi possível abrir a habilidade: ' + (result.error || 'erro desconhecido'));
    } catch (error) {
      toast('Não foi possível abrir a habilidade: ' + (error?.message || String(error)));
    } finally { btn.disabled = false; }
  }

  async function openExtSkillFolder(skill, btn) {
    btn.disabled = true;
    try {
      const result = await api.skillsFolder({ target: skill.id });
      if (result && result.opened === false) toast('Não foi possível abrir a pasta: ' + (result.error || 'erro desconhecido'));
    } catch (error) {
      toast('Não foi possível abrir a pasta: ' + (error?.message || String(error)));
    } finally { btn.disabled = false; }
  }

  function renderExtSkills(block) {
    const listEl = block.querySelector('.archive-ext-list');
    const countEl = block.querySelector('.archive-ext-skills-count');
    const moreEl = block.querySelector('.archive-ext-more');
    if (!listEl || !countEl || !moreEl) return;
    if (extSkills.status === 'error') {
      const sig = 'error:' + extSkills.error;
      if (extSkills.sig !== sig) {
        extSkills.sig = sig;
        listEl.replaceChildren();
        const err = document.createElement('div');
        err.className = 'archive-ext-empty';
        err.textContent = 'Não foi possível ler a biblioteca: ' + extSkills.error;
        listEl.append(err);
      }
      if (countEl.textContent !== 'falhou') countEl.textContent = 'falhou';
      if (!moreEl.hidden) moreEl.hidden = true;
      return;
    }
    if (extSkills.status !== 'ready') {
      if (countEl.textContent !== 'Carregando…') countEl.textContent = 'Carregando…';
      return;
    }
    const filtered = filteredExtSkills();
    const shown = filtered.slice(0, extSkills.limit);
    const countText = filtered.length === extSkills.list.length
      ? extSkills.list.length + ' habilidades'
      : filtered.length + ' de ' + extSkills.list.length;
    if (countEl.textContent !== countText) countEl.textContent = countText;
    const moreHidden = filtered.length <= shown.length;
    if (moreEl.hidden !== moreHidden) moreEl.hidden = moreHidden;
    if (!moreHidden) {
      const moreText = 'Mostrar mais (' + (filtered.length - shown.length) + ')';
      if (moreEl.textContent !== moreText) moreEl.textContent = moreText;
    }
    const sig = [extSkills.query.trim().toLowerCase(), extSkills.limit, extSkills.list.length, filtered.length].join('|');
    if (extSkills.sig === sig) return;
    extSkills.sig = sig;
    listEl.replaceChildren();
    if (!shown.length) {
      const empty = document.createElement('div');
      empty.className = 'archive-ext-empty';
      empty.textContent = extSkills.list.length ? 'Nenhuma habilidade encontrada para "' + extSkills.query.trim() + '".' : 'Nenhuma habilidade instalada.';
      listEl.append(empty);
      return;
    }
    const frag = document.createDocumentFragment();
    for (const skill of shown) {
      const row = document.createElement('div');
      row.className = 'settings-extension-row archive-ext-skill-row';
      if (skill.description) row.title = skill.description;
      const lead = document.createElement('div');
      lead.className = 'settings-extension-lead';
      const name = document.createElement('span');
      name.className = 'settings-extension-name truncate';
      name.textContent = skill.name || skill.id || 'skill';
      lead.append(extSkillIcon(), name);
      const trailing = document.createElement('div');
      trailing.className = 'settings-extension-trailing archive-ext-row-actions';
      const source = document.createElement('span');
      source.className = 'archive-ext-source';
      source.textContent = skill.source === 'config' ? 'usuário' : 'instalação';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'archive-ext-row-btn';
      open.textContent = 'Abrir';
      open.title = 'Abrir o SKILL.md desta habilidade';
      open.onclick = () => openExtSkill(skill, open);
      const folder = document.createElement('button');
      folder.type = 'button';
      folder.className = 'archive-ext-row-btn';
      folder.textContent = 'Pasta';
      folder.title = 'Abrir a pasta desta habilidade';
      folder.onclick = () => openExtSkillFolder(skill, folder);
      trailing.append(source, open, folder);
      row.append(lead, trailing);
      frag.append(row);
    }
    listEl.append(frag);
  }

  function wireExtSkillsBlock(block) {
    const input = block.querySelector('.archive-ext-search-input');
    input.addEventListener('input', () => {
      extSkills.query = input.value || '';
      extSkills.limit = EXT_SKILLS_PAGE;
      renderExtSkills(block);
    });
    block.querySelectorAll('.archive-ext-folder-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const target = btn.dataset.target || 'skills-install';
        btn.disabled = true;
        try {
          const result = await api.skillsFolder({ target });
          if (result && result.opened === false) toast('Não foi possível abrir a pasta: ' + (result.error || 'erro desconhecido'));
        } catch (error) {
          toast('Não foi possível abrir a pasta: ' + (error?.message || String(error)));
        } finally { btn.disabled = false; }
      });
    });
    block.querySelector('.archive-ext-more').addEventListener('click', () => {
      extSkills.limit += EXT_SKILLS_PAGE;
      renderExtSkills(block);
    });
  }

  function createExtSkillsBlock() {
    const block = document.createElement('div');
    block.className = 'archive-ext-skills';
    block.innerHTML = `
      <div class="archive-ext-skills-head">
        <span class="settings-extension-heading text-13-medium">051 CODE · Biblioteca de habilidades</span>
        <span class="archive-ext-skills-count text-13-regular">Carregando…</span>
      </div>
      <div class="archive-ext-skills-tools">
        <div class="archive-ext-search"><input type="search" class="archive-ext-search-input" placeholder="Buscar habilidade…" aria-label="Buscar habilidade" autocomplete="off" spellcheck="false"></div>
        <button type="button" class="archive-ext-folder-btn" data-target="skills-install">Pasta da instalação</button>
        <button type="button" class="archive-ext-folder-btn" data-target="skills-config">Pasta do usuário</button>
      </div>
      <div data-component="settings-list" data-variant="catalog" class="archive-ext-list"></div>
      <div class="archive-ext-skills-foot"><button type="button" class="archive-ext-more" hidden>Mostrar mais</button></div>`;
    wireExtSkillsBlock(block);
    return block;
  }

  function watchExtTabs(root) {
    if (root.dataset.archiveExtWatch === '1') return;
    root.dataset.archiveExtWatch = '1';
    // O observer geral so ve childList/characterData; a troca de subaba nativa muda
    // aria-selected/hidden por atributo, entao o botao de pasta precisa deste gatilho proprio.
    const refresh = () => requestAnimationFrame(() => mountExtensions());
    root.addEventListener('click', refresh, true);
    root.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Home' || event.key === 'End') refresh();
    }, true);
    new MutationObserver(refresh).observe(root, { attributes: true, subtree: true, attributeFilter: ['aria-selected', 'hidden', 'data-state'] });
  }

  function mountExtensions() {
    const root = extTabsRoot();
    if (!root) return;
    watchExtTabs(root);
    const triggers = Array.from(root.querySelectorAll('[role="tab"]'));
    const activeTrigger = triggers.find(t => t.getAttribute('aria-selected') === 'true');
    const activeLabel = (activeTrigger?.textContent || '').trim();
    const folderTab = EXT_FOLDER_TABS.find(tab => tab.test.test(activeLabel)) || null;

    // Botao de pasta no cabecalho da pagina Extensoes, seguindo a subaba ativa.
    let actions = null;
    let page = root.parentElement;
    for (let depth = 0; page && depth < 8 && !actions; depth++, page = page.parentElement) {
      actions = page.querySelector('.settings-tab-header-actions');
    }
    if (actions) {
      const btn = extFolderButton(actions);
      if (folderTab) {
        if (btn.dataset.target !== folderTab.target) btn.dataset.target = folderTab.target;
        if (btn.textContent !== folderTab.label) btn.textContent = folderTab.label;
        if (btn.hidden) btn.hidden = false;
      } else if (!btn.hidden) {
        btn.hidden = true;
      }
    }

    // Biblioteca completa dentro do painel de Habilidades.
    const link = root.querySelector('a[href*="docs/skills"], .settings-extension-link[href*="skills"]');
    const section = link ? link.closest('.settings-section') : null;
    if (!section) return;
    let block = section.querySelector('.archive-ext-skills');
    if (!block) {
      block = createExtSkillsBlock();
      section.append(block);
      loadExtSkills(false);
    }
    renderExtSkills(block);
  }

  // ---------------------------------------------------------------- Menu do hamburguer
  // Mantem so o essencial: Recarregar, Reiniciar, Arquivo > Configuracoes e Ajuda > Exportar logs.
  // O restante (Editar, Visualizar, Ir, Janela, Nova sessao, Nova janela, Fechar janela) some.
  const MENU_ROOT_HIDE = /^(editar|visualizar|ir|janela|edit|view|go|window)$/i;
  const MENU_FILE_KEEP = /^(configura[çc][õo]es|settings)$/i;
  const MENU_HELP_KEEP = /^(exportar logs|export logs|export debug logs)/i;

  function menuItemLabel(item) {
    const content = item.querySelector('[data-slot="menu-v2-item-content"]');
    return ((content || item).textContent || '').replace(/\s+/g, ' ').trim();
  }

  function hideMenuNode(el) {
    if (!el || el.dataset.archiveMenuHidden === '1') return;
    el.dataset.archiveMenuHidden = '1';
    el.style.setProperty('display', 'none', 'important');
  }

  function archiveMenuItem(id, label, action) {
    const item = document.createElement('div');
    item.setAttribute('data-component', 'menu-v2-item');
    item.setAttribute('data-archive-menu-item', id);
    item.setAttribute('role', 'menuitem');
    item.setAttribute('tabindex', '0');
    const content = document.createElement('span');
    content.setAttribute('data-slot', 'menu-v2-item-content');
    content.textContent = label;
    item.append(content);
    const on = () => item.setAttribute('data-highlighted', '');
    const off = () => item.removeAttribute('data-highlighted');
    item.addEventListener('mouseenter', on);
    item.addEventListener('mouseleave', off);
    item.addEventListener('focus', on);
    item.addEventListener('blur', off);
    item.addEventListener('click', action);
    item.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); action(); }
    });
    return item;
  }

  function pruneDesktopMenu() {
    const root = document.querySelector('[data-component="menu-v2-content"].desktop-app-menu:not(.desktop-app-menu-sub)');
    if (!root) return;
    const isOurs = el => el.hasAttribute('data-archive-menu-item');

    // Submenus: Arquivo > so Configuracoes; Ajuda > so Exportar logs; qualquer outro esvazia.
    document.querySelectorAll('.desktop-app-menu-sub').forEach(menu => {
      const items = Array.from(menu.querySelectorAll('[data-component="menu-v2-item"]')).filter(el => !isOurs(el));
      const keep = items.find(el => MENU_FILE_KEEP.test(menuItemLabel(el))) || items.find(el => MENU_HELP_KEEP.test(menuItemLabel(el))) || null;
      for (const el of items) {
        if (el !== keep) hideMenuNode(el);
      }
      menu.querySelectorAll('[data-slot="menu-v2-separator"]').forEach(hideMenuNode);
    });

    // Raiz: some Editar/Visualizar/Ir/Janela; localiza Arquivo para inserir os itens proprios antes.
    const rootItems = Array.from(root.querySelectorAll('[data-component="menu-v2-item"]')).filter(el => !isOurs(el));
    let arquivo = null;
    for (const el of rootItems) {
      if (!el.querySelector('[data-slot="menu-v2-item-chevron"]')) continue;
      const label = menuItemLabel(el);
      if (MENU_ROOT_HIDE.test(label)) hideMenuNode(el);
      else if (/^(arquivo|file)$/i.test(label)) arquivo = el;
    }
    root.querySelectorAll('[data-slot="menu-v2-separator"]').forEach(hideMenuNode);

    if (arquivo && !root.querySelector('[data-archive-menu-item]')) {
      const reload = archiveMenuItem('reload', 'Recarregar', () => { location.reload(); });
      const relaunch = archiveMenuItem('relaunch', 'Reiniciar', () => {
        if (relaunch.dataset.busy === '1') return;
        relaunch.dataset.busy = '1';
        Promise.resolve(typeof api.relaunch === 'function' ? api.relaunch() : null)
          .catch(error => { relaunch.dataset.busy = '0'; toast('Não foi possível reiniciar: ' + (error?.message || String(error))); });
      });
      const sep = document.createElement('div');
      sep.className = 'archive-menu-sep';
      sep.setAttribute('role', 'separator');
      arquivo.parentElement.insertBefore(reload, arquivo);
      arquivo.parentElement.insertBefore(relaunch, arquivo);
      arquivo.parentElement.insertBefore(sep, arquivo);
    }
  }

  // ---------------------------------------------------------------- Colagem de imagem no compositor
  // Alguns apps colocam a imagem no clipboard como data URL ou base64 dentro de text/plain
  // (as vezes junto com text/html). O editor nativo so le text/plain e despeja a base64
  // inteira no chat. Aqui esse texto vira File e e reentregue ao handler nativo como um
  // paste de arquivo, que o anexo do compositor ja sabe tratar.
  const PASTE_IMAGE_DATA_URL = /^data:(image\/(?:png|jpe?g|gif|webp|bmp|avif));base64,([\s\S]+)$/i;
  const syntheticPastes = new WeakSet();

  function imageMimeFromBase64(clean) {
    if (clean.startsWith('iVBORw0KGgo')) return 'image/png';
    if (clean.startsWith('/9j/')) return 'image/jpeg';
    if (clean.startsWith('R0lGOD')) return 'image/gif';
    if (clean.startsWith('UklGR')) return 'image/webp';
    if (/^Qk[0-9A-Za-z]/.test(clean)) return 'image/bmp';
    return '';
  }

  function dataUrlToImageFile(dataUrl) {
    const match = PASTE_IMAGE_DATA_URL.exec(String(dataUrl || '').trim());
    if (!match) return null;
    const mime = match[1].toLowerCase();
    const clean = match[2].replace(/\s+/g, '');
    if (clean.length < 64 || clean.length > 30000000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) return null;
    let bytes;
    try {
      const bin = atob(clean);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } catch { return null; }
    if (bytes.length < 32) return null;
    const ext = mime === 'image/jpeg' ? 'jpg' : mime.slice(6);
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    try { return new File([bytes], 'imagem-colada-' + stamp + '.' + ext, { type: mime }); }
    catch { return null; }
  }

  function imageFileFromClipboard(cd) {
    if (!cd) return null;
    try {
      if (Array.from(cd.items || []).some(item => item.kind === 'file')) return null;
    } catch {}
    let plain = '';
    let html = '';
    try { plain = String(cd.getData('text/plain') || '').trim(); } catch {}
    try { html = String(cd.getData('text/html') || ''); } catch {}
    if (plain && PASTE_IMAGE_DATA_URL.test(plain)) {
      const file = dataUrlToImageFile(plain);
      if (file) return file;
    }
    if (plain && plain.length >= 128 && plain.length <= 30000000 && /^[A-Za-z0-9+/=\s]+$/.test(plain)) {
      const clean = plain.replace(/\s+/g, '');
      const mime = imageMimeFromBase64(clean);
      if (mime) {
        const file = dataUrlToImageFile('data:' + mime + ';base64,' + clean);
        if (file) return file;
      }
    }
    if (html) {
      const match = /<img\b[^>]*\bsrc\s*=\s*["'](data:image\/[^"']+)["']/i.exec(html);
      if (match) {
        const file = dataUrlToImageFile(match[1].replace(/&amp;/g, '&'));
        if (file) return file;
      }
    }
    return null;
  }

  function dispatchImagePaste(editor, file) {
    const dt = new DataTransfer();
    dt.items.add(file);
    try {
      const pasted = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      if (pasted.clipboardData) {
        syntheticPastes.add(pasted);
        editor.dispatchEvent(pasted);
        if (pasted.defaultPrevented) return true;
      }
    } catch {}
    try {
      const dropped = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
      syntheticPastes.add(dropped);
      editor.dispatchEvent(dropped);
      return true;
    } catch { return false; }
  }

  document.addEventListener('paste', event => {
    if (syntheticPastes.has(event)) return;
    const target = event.target instanceof Element ? event.target.closest('[data-component="composer-editor"]') : null;
    if (!target) return;
    const file = imageFileFromClipboard(event.clipboardData);
    if (!file) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    event.stopPropagation();
    if (!dispatchImagePaste(target, file)) toast('Não foi possível anexar a imagem colada.');
  }, true);

  // O fluxo automatico roda no main (archive-updates.js): ao abrir, procura release novo e,
  // se houver, para em auto-available. O unico aviso na interface e um botao pequeno
  // "Atualizar vX" na barra do compositor; o clique baixa, confere o SHA-256, instala em
  // silencio e reabre o app.
  let startupUpdateChecked = false;
  let updatePillState = { visible: false, busy: false, version: '', label: 'Atualizar', title: 'Baixar e instalar atualização automaticamente e reabrir o app' };
  let updateInstallBusy = false;

  function syncUpdatePills() {
    document.querySelectorAll('.archive-update-pill').forEach(button => {
      button.hidden = !updatePillState.visible;
      button.disabled = updatePillState.busy;
      button.dataset.busy = updatePillState.busy ? '1' : '0';
      setToolbarLabel(button, updatePillState.label);
      button.title = updatePillState.title;
    });
    // Com o pill Atualizar visivel em barra compacta, o chip de estado da rede sai
    // para o botao caber sem corte (o estado continua no tooltip e no botao Rede).
    document.querySelectorAll('.archive-tools').forEach(bar => {
      bar.dataset.update = updatePillState.visible ? 'on' : 'off';
    });
    refreshToolbarDensity();
  }

  function setUpdatePill(patch) {
    updatePillState = { ...updatePillState, ...patch };
    syncUpdatePills();
  }

  function resetUpdatePillLabel() {
    const version = updatePillState.version;
    setUpdatePill({
      busy: false,
      label: version ? 'Atualizar v' + version : 'Atualizar',
      title: 'Baixar e instalar atualização automaticamente e reabrir o app'
    });
  }

  async function installUpdateFromPill() {
    if (updateInstallBusy) return;
    if (typeof api.updateAutoInstall !== 'function') {
      toast('Atualização automática indisponível neste build.', 10000);
      return;
    }
    updateInstallBusy = true;
    setUpdatePill({ visible: true, busy: true, label: 'Atualizando…', title: 'Baixando e instalando a atualização' });
    try {
      await api.updateAutoInstall();
      setUpdatePill({ visible: true, busy: true, label: 'Instalando…', title: 'O app vai fechar e reabrir atualizado' });
    } catch (error) {
      const showToast = updateInstallBusy;
      updateInstallBusy = false;
      if (updatePillState.visible) resetUpdatePillLabel();
      if (showToast) toast('Falha na atualização: ' + (error?.message || String(error)), 12000);
    }
  }

  function applyUpdateProgress(progress) {
    const phase = progress?.phase;
    if (!phase) return;
    if (phase === 'auto-available') {
      const version = progress.latestVersion || '';
      updatePillState.version = version;
      updateInstallBusy = false;
      setUpdatePill({
        visible: true,
        busy: false,
        label: version ? 'Atualizar v' + version : 'Atualizar',
        title: 'Baixar e instalar a atualização' + (version ? ' v' + version : '') + ' automaticamente e reabrir o app'
      });
      return;
    }
    if (phase === 'auto-found') {
      if (progress.latestVersion) updatePillState.version = progress.latestVersion;
      if (updatePillState.visible && (updateInstallBusy || progress.auto)) setUpdatePill({ busy: true, label: 'Atualizando…', title: 'Baixando e instalando a atualização' });
      return;
    }
    if (phase === 'download') {
      if (!updatePillState.visible || !(progress.total > 0) || !(updateInstallBusy || progress.auto)) return;
      const pct = Math.max(0, Math.min(100, Math.round(progress.received / progress.total * 100)));
      setUpdatePill({ busy: true, label: 'Atualizando ' + pct + '%', title: 'Baixando a atualização' });
      return;
    }
    if (phase === 'done') {
      if (updatePillState.visible && (updateInstallBusy || progress.auto)) setUpdatePill({ busy: true, label: 'Conferindo…', title: 'SHA-256 conferido; preparando a instalação' });
      return;
    }
    if (phase === 'installing') {
      if (updateInstallBusy || progress.auto) {
        setUpdatePill({ visible: true, busy: true, label: 'Instalando…', title: 'O app vai fechar e reabrir atualizado' });
        toast('Instalando a atualização v' + (progress.version || '') + '. O app vai fechar e reabrir sozinho.', 8000);
      }
      return;
    }
    if (phase === 'auto-none') {
      if (!updatePillState.busy) setUpdatePill({ visible: false });
      return;
    }
    if (phase === 'auto-error') {
      const wasBusy = updateInstallBusy;
      updateInstallBusy = false;
      if (updatePillState.visible) resetUpdatePillLabel();
      if (wasBusy) toast('Falha na atualização: ' + (progress.message || 'erro desconhecido'), 12000);
    }
  }

  function checkUpdateOnStartup() {
    if (startupUpdateChecked) return;
    startupUpdateChecked = true;
    // O botao pode ser atualizado antes do main responder: sincroniza o estado atual.
    syncUpdatePills();
    if (api.onUpdateProgress) {
      api.onUpdateProgress(progress => applyUpdateProgress(progress));
    }
    if (typeof api.updateStatus === 'function') {
      api.updateStatus().then(status => {
        if (status?.auto) applyUpdateProgress(status.auto);
      }).catch(() => {});
    }
  }

  function wire(bar) {
    // Rotacionar, auto-rotação e internet normal ficam na barrinha do compositor. O botão Rede também.
    bar.querySelectorAll('.archive-rotate').forEach(b => { b.onclick = rotateWarp; });
    bar.querySelectorAll('.archive-system').forEach(b => { b.onclick = useSystem; });
    bar.querySelectorAll('.archive-autowarp').forEach(b => { b.onclick = toggleAutoWarp; });
    bar.querySelectorAll('.archive-jailbreak').forEach(b => { b.onclick = e => createJailbreak(e.currentTarget); });
    bar.querySelectorAll('.archive-improve').forEach(b => { b.onclick = e => improve(bar, e.currentTarget); });
    bar.querySelectorAll('.archive-jailbreak-lib').forEach(b => { b.onclick = () => openJailbreakModal(); });
    bar.querySelectorAll('.archive-modes').forEach(b => { b.onclick = () => openModesModal(); });
    bar.querySelectorAll('.archive-update-pill').forEach(b => { b.onclick = () => installUpdateFromPill(); });
    bar.querySelectorAll('.archive-undo').forEach(b => {
      b.onclick = () => {
        const editor = editorFor(bar);
        if (original && original.editor === editor) {
          replace(editor, original.text);
          original = undefined;
          bar.querySelectorAll('.archive-undo').forEach(u => { u.hidden = true; });
          toast('Texto original restaurado.');
        }
      };
    });
  }

  // ---------------------------------------------------------------- Painel de Contexto
  // Painel lateral direito: item "Contexto" no menu de nova aba, cartao de uso (anel +
  // composicao do consumo por tipo de token) e atalho Ctrl+Alt+C. Os dados vem do proprio
  // app ([data-slot="session-usage-content"]); nada de rede. Roda no observer ja pausado
  // durante as escritas para nao reagendar o proprio loop.
  function contextToggleButton() {
    return document.querySelector('button[aria-label="Alternar contexto da sessão"]');
  }
  // Le numero no formato pt-BR do app ("27.401", "0,00", "14%").
  function parseUsageNumber(raw) {
    const s = String(raw || '').replace(/[^\d,.-]/g, '');
    if (!s) return NaN;
    const n = parseFloat(s.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
  }
  function formatUsageInt(n) {
    if (!Number.isFinite(n)) return '—';
    return Math.round(n).toLocaleString('pt-BR');
  }
  function formatUsagePct(n) {
    if (!Number.isFinite(n)) return '0%';
    if (n >= 10) return (Math.round(n * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
    return n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  }
  function readUsageData(usage) {
    const grid = usage.querySelector(':scope > .grid') || usage.querySelector('.grid');
    const raw = {};
    if (grid) {
      for (const cell of Array.from(grid.children)) {
        const kids = cell.children;
        if (kids.length < 2) continue;
        raw[(kids[0].textContent || '').trim()] = (kids[kids.length - 1].textContent || '').trim();
      }
    }
    const cachePair = String(raw['Tokens de cache (leitura/escrita)'] || '').split('/');
    return {
      pct: parseUsageNumber(raw['Uso']),
      total: parseUsageNumber(raw['Total de tokens']),
      limit: parseUsageNumber(raw['Limite de contexto']),
      input: parseUsageNumber(raw['Tokens de entrada']),
      output: parseUsageNumber(raw['Tokens de saída']),
      reasoning: parseUsageNumber(raw['Tokens de raciocínio']),
      cacheRead: parseUsageNumber(cachePair[0]),
      cacheWrite: parseUsageNumber(cachePair[1]),
      messages: parseUsageNumber(raw['Mensagens']),
      rawTotal: raw['Total de tokens'] || '—',
      rawLimit: raw['Limite de contexto'] || '—',
      rawMessages: raw['Mensagens'] || '',
      model: raw['Modelo'] || ''
    };
  }
  // Categorias que somam o consumo de tokens; a cor e o rotulo aparecem na barra e nas linhas.
  const USAGE_PARTS = [
    { key: 'cacheRead', label: 'Cache leitura', color: '#ff9f0a' },
    { key: 'input', label: 'Entrada', color: '#0a84ff' },
    { key: 'reasoning', label: 'Raciocínio', color: '#bf5af2' },
    { key: 'output', label: 'Saída', color: '#30d158' },
    { key: 'cacheWrite', label: 'Cache escrita', color: '#64d2ff' }
  ];
  function ensureUsageBreakdown(usage, data) {
    const vals = USAGE_PARTS.map(p => (Number.isFinite(data[p.key]) ? Math.max(0, data[p.key]) : 0));
    const sum = vals.reduce((a, b) => a + b, 0);
    const total = Number.isFinite(data.total) ? data.total : sum;
    let box = usage.querySelector(':scope > .archive-usage-breakdown');
    if (!sum && !total) { if (box) box.remove(); return; }
    const denom = total > 0 ? total : (sum || 1);
    const pcts = vals.map(v => (v / denom) * 100);
    let topIdx = 0;
    for (let i = 1; i < vals.length; i++) if (vals[i] > vals[topIdx]) topIdx = i;
    const remaining = Number.isFinite(data.limit) ? Math.max(0, data.limit - total) : NaN;
    const perMsg = Number.isFinite(data.messages) && data.messages > 0 ? total / data.messages : NaN;
    const sig = [vals.join(','), total, data.limit, data.messages, topIdx].join('|');
    if (!box) {
      box = document.createElement('div');
      box.className = 'archive-usage-breakdown';
      box.innerHTML = '<div class="archive-ub-head"><div class="archive-ub-title">Composição do consumo</div><div class="archive-ub-top"></div></div><div class="archive-ub-bar" aria-hidden="true"></div><div class="archive-ub-rows"></div><div class="archive-ub-foot"></div>';
      const bar = box.querySelector('.archive-ub-bar');
      const rows = box.querySelector('.archive-ub-rows');
      USAGE_PARTS.forEach(p => {
        const seg = document.createElement('span');
        seg.className = 'archive-ub-seg';
        seg.style.background = p.color;
        bar.appendChild(seg);
        const row = document.createElement('div');
        row.className = 'archive-ub-row';
        row.innerHTML = '<span class="archive-ub-dot"></span><span class="archive-ub-label"></span><span class="archive-ub-value"></span><span class="archive-ub-track"><span class="archive-ub-fill"></span></span><span class="archive-ub-pct"></span>';
        row.querySelector('.archive-ub-dot').style.background = p.color;
        row.querySelector('.archive-ub-fill').style.background = p.color;
        row.querySelector('.archive-ub-label').textContent = p.label;
        rows.appendChild(row);
      });
      const anchor = usage.querySelector(':scope > .archive-usage-hero');
      if (anchor && anchor.nextSibling) usage.insertBefore(box, anchor.nextSibling);
      else if (anchor) usage.appendChild(box);
      else usage.prepend(box);
    }
    if (box.dataset.archiveSig === sig) return;
    box.dataset.archiveSig = sig;
    const bar = box.querySelector('.archive-ub-bar');
    const rows = Array.from(box.querySelectorAll('.archive-ub-row'));
    USAGE_PARTS.forEach((p, i) => {
      const pct = pcts[i];
      const seg = bar.children[i];
      if (seg) { seg.style.width = pct.toFixed(2) + '%'; seg.style.display = vals[i] > 0 ? 'block' : 'none'; }
      const row = rows[i];
      if (!row) return;
      if (i === topIdx && sum > 0) row.setAttribute('data-archive-top', ''); else row.removeAttribute('data-archive-top');
      row.querySelector('.archive-ub-value').textContent = formatUsageInt(vals[i]);
      row.querySelector('.archive-ub-pct').textContent = formatUsagePct(pct);
      row.querySelector('.archive-ub-fill').style.width = Math.max(0, Math.min(100, pct)).toFixed(2) + '%';
    });
    const top = box.querySelector('.archive-ub-top');
    if (top) {
      top.textContent = '';
      const a = document.createElement('span'); a.textContent = 'Maior consumo: ';
      const b = document.createElement('b'); b.textContent = USAGE_PARTS[topIdx].label;
      const c = document.createElement('span'); c.textContent = ' · ' + formatUsagePct(pcts[topIdx]);
      top.append(a, b, c);
    }
    const foot = box.querySelector('.archive-ub-foot');
    if (foot) {
      const parts = [];
      if (Number.isFinite(remaining)) parts.push('Restam ' + formatUsageInt(remaining) + ' tokens do limite');
      if (Number.isFinite(perMsg)) parts.push('média de ' + formatUsageInt(perMsg) + ' tokens por mensagem');
      foot.textContent = parts.join(' · ');
      foot.style.display = parts.length ? '' : 'none';
    }
  }
  function ensureUsageHero(usage) {
    const data = readUsageData(usage);
    let pctNum = data.pct;
    if (!Number.isFinite(pctNum) && Number.isFinite(data.total) && Number.isFinite(data.limit) && data.limit > 0) pctNum = (data.total / data.limit) * 100;
    const pct = Number.isFinite(pctNum) ? Math.max(0, Math.min(100, pctNum)) : 0;
    const sig = [pct, data.rawTotal, data.rawLimit, data.model, data.rawMessages].join('|');
    let hero = usage.querySelector(':scope > .archive-usage-hero');
    if (!hero) {
      hero = document.createElement('div');
      hero.className = 'archive-usage-hero';
      hero.innerHTML = '<div class="archive-usage-ring"><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="archive-ring-bg" cx="22" cy="22" r="18"></circle><circle class="archive-ring-fg" cx="22" cy="22" r="18"></circle></svg><div class="archive-usage-pct"></div></div><div class="archive-usage-meta"><div class="archive-usage-kicker">Contexto da sessão</div><div class="archive-usage-title"></div><div class="archive-usage-sub"></div></div>';
      usage.prepend(hero);
    }
    if (hero.dataset.archiveSig !== sig) {
      hero.dataset.archiveSig = sig;
      const c = 2 * Math.PI * 18;
      const ring = hero.querySelector('.archive-ring-fg');
      if (ring) {
        ring.style.strokeDasharray = c.toFixed(2);
        ring.style.strokeDashoffset = (c * (1 - pct / 100)).toFixed(2);
      }
      const pctEl = hero.querySelector('.archive-usage-pct');
      if (pctEl) pctEl.textContent = Math.round(pct) + '%';
      const title = hero.querySelector('.archive-usage-title');
      if (title) title.textContent = data.rawTotal + ' de ' + data.rawLimit + ' tokens';
      const sub = hero.querySelector('.archive-usage-sub');
      if (sub) {
        const parts = [];
        if (data.model) parts.push(data.model);
        if (data.rawMessages) parts.push(data.rawMessages === '1' ? '1 mensagem' : data.rawMessages + ' mensagens');
        parts.push(Math.round(pct) + '% do limite');
        sub.textContent = parts.join(' · ');
      }
    }
    ensureUsageBreakdown(usage, data);
  }
  // Menu "Adicionar guia" do app: [role="menu"] com itens [role="menuitem"][data-component="menu-v2-item"]
  // cujo rotulo vive em [data-slot="menu-v2-item-content"]. O menu abre em cima de #review-panel
  // (portal), entao e procurado no documento inteiro. O item novo copia a mesma estrutura para
  // herdar o estilo nativo e o atalho Ctrl Alt C fica no mesmo formato do keybind-v2.
  const CONTEXT_MENU_LABELS = ['Revisão', 'Navegador', 'Terminal', 'Abrir arquivo'];
  function contextMenuItem() {
    const item = document.createElement('div');
    item.setAttribute('role', 'menuitem');
    item.setAttribute('tabindex', '-1');
    item.setAttribute('data-component', 'menu-v2-item');
    item.setAttribute('data-appearance', 'standard');
    item.setAttribute('data-archive-ctx-item', '');
    item.className = '!gap-6 archive-newtab-ctx';
    item.innerHTML = '<span data-slot="menu-v2-item-content"><div class="flex items-center gap-2"><svg data-slot="icon-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-opacity=".3" stroke-width="1.6"></circle><circle class="archive-ctx-ring" cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="37.7" stroke-dashoffset="37.7" transform="rotate(-90 8 8)"></circle></svg><span>Contexto</span></div></span><span data-slot="menu-v2-item-shortcut"><div data-component="keybind-v2" data-variant="neutral"><div data-slot="keybind-v2-key"><span data-slot="keybind-v2-label">Ctrl</span></div><div data-slot="keybind-v2-key"><span data-slot="keybind-v2-label">Alt</span></div><div data-slot="keybind-v2-key"><span data-slot="keybind-v2-label">C</span></div></div></span>';
    return item;
  }
  function ensureNewTabMenu() {
    for (const menu of document.querySelectorAll('[role="menu"]')) {
      const items = Array.from(menu.querySelectorAll(':scope > [role="menuitem"]'));
      if (!items.length) continue;
      const labelOf = item => (item.querySelector('[data-slot="menu-v2-item-content"]')?.textContent || '').trim();
      if (!items.some(item => CONTEXT_MENU_LABELS.includes(labelOf(item)))) continue;
      if (!menu.querySelector(':scope > .archive-newtab-head')) {
        const head = document.createElement('div');
        head.className = 'archive-newtab-head';
        head.innerHTML = '<div class="archive-newtab-title">Painel da sessão</div><div class="archive-newtab-sub">Contexto, navegador, terminal e revisão desta sessão.</div>';
        menu.prepend(head);
      }
      if (!menu.querySelector(':scope > [data-archive-ctx-item]')) {
        const item = contextMenuItem();
        const first = items[0];
        menu.insertBefore(item, first);
        const ring = item.querySelector('.archive-ctx-ring');
        const arc = contextToggleButton() && contextToggleButton().querySelector('[data-slot="progress-circle-progress"]');
        const da = arc ? parseFloat(arc.getAttribute('stroke-dasharray')) : NaN;
        const off = arc ? parseFloat(arc.getAttribute('stroke-dashoffset')) : NaN;
        if (ring && Number.isFinite(da) && Number.isFinite(off) && da > 0) {
          const ratio = Math.max(0, Math.min(1, 1 - off / da));
          ring.setAttribute('stroke-dashoffset', (37.7 * (1 - ratio)).toFixed(2));
        }
      }
    }
  }
  function ensureCornerPanel() {
    ensureNewTabMenu();
    const rp = document.getElementById('review-panel');
    if (!rp || rp.getAttribute('aria-hidden') === 'true') return;
    const content = rp.querySelector('[data-slot="tabs-content"]');
    if (!content) return;
    // A aba de Contexto e a unica que fica sem titulo (o botao com o progress-circle e
    // ocultado pelo CSS); ganha rotulo proprio pelo CSS quando o wrapper nao tem trigger.
    for (const wrap of rp.querySelectorAll('[data-slot="tabs-trigger-wrapper"]')) {
      if (!wrap.hasAttribute('data-archive-ctx-tab') && !wrap.querySelector('[data-slot="tabs-trigger"]')) wrap.setAttribute('data-archive-ctx-tab', '');
    }
    const usage = content.querySelector('[data-slot="session-usage-content"]');
    if (usage) ensureUsageHero(usage);
    const addr = content.querySelector('[data-slot="browser-address-input"]');
    if (addr && addr.getAttribute('placeholder') !== 'Pesquisar ou digitar endereço') addr.setAttribute('placeholder', 'Pesquisar ou digitar endereço');
  }

  let ctxObserver = null;
  let ctxObserverHost = null;
  let ctxTimer = 0;
  let ctxQueued = false;
  function ensureContextUi() {
    ctxQueued = false;
    // Pausa o observer durante o proprio ensure: escritas do painel nao reagendam o loop.
    if (ctxObserver) ctxObserver.disconnect();
    try { ensureCornerPanel(); }
    finally { if (ctxObserver && ctxObserverHost) ctxObserver.observe(ctxObserverHost, { childList: true, subtree: true, characterData: true }); }
  }
  function queueContextEnsure() {
    if (ctxQueued) return;
    ctxQueued = true;
    clearTimeout(ctxTimer);
    ctxTimer = setTimeout(ensureContextUi, 80);
  }
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    const ctxItem = target && target.closest('[data-archive-ctx-item]');
    if (!ctxItem) return;
    event.preventDefault();
    event.stopPropagation();
    const menu = ctxItem.closest('[role="menu"]');
    const btn = contextToggleButton();
    if (btn) btn.click();
    // O item injetado nao passa pelo onSelect do menu nativo; fecha o menu com Escape.
    if (menu) {
      try { menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true })); } catch {}
    }
  }, true);
  // Ctrl+Alt+C abre/fecha o Contexto da sessao (mesmo caminho do botao do cabecalho).
  document.addEventListener('keydown', event => {
    if (!event.ctrlKey || !event.altKey || event.shiftKey || event.repeat) return;
    if (String(event.key || '').toLowerCase() !== 'c') return;
    const btn = contextToggleButton();
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    btn.click();
  }, true);
  function startContextObserver() {
    ctxObserver = new MutationObserver(queueContextEnsure);
    ctxObserverHost = document.getElementById('root') || document.body;
    ctxObserver.observe(ctxObserverHost, { childList: true, subtree: true, characterData: true });
    queueContextEnsure();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startContextObserver, { once: true });
  else startContextObserver();
  setTimeout(queueContextEnsure, 800);
  setTimeout(queueContextEnsure, 2500);
  // Vigia leve: alguns ambientes pausam rAF/observers com a janela em segundo plano.
  setInterval(() => {
    const rp = document.getElementById('review-panel');
    if (rp && rp.getAttribute('aria-hidden') !== 'true') ensureContextUi();
  }, 1500);

  // ---------------------------------------- Variante da sessao (Think •• Max)
  // O botao nativo "Escolher variante do modelo" continua sendo o gatilho do menu (os
  // niveis variam por modelo); o visual vira pill com "Think", o medidor de segmentos e
  // o nome da variante atual a direita (o rotulo nativo, que o app atualiza sozinho).
  let effortOptions = ['default', 'low', 'high', 'max'];
  const EFFORT_NAMES = { default: 'Padrão', low: 'Baixo', medium: 'Médio', high: 'Alto', max: 'Máximo' };

  function effortKey(text) {
    return String(text || '').trim().toLowerCase();
  }

  function effortDisplayName(key) {
    return EFFORT_NAMES[key] || key.charAt(0).toUpperCase() + key.slice(1);
  }

  function effortPosition(key) {
    const idx = effortOptions.indexOf(key);
    if (idx >= 0) return idx;
    if (key === 'default' || key === 'auto') return 0;
    // Valor fora da lista vista no menu (outro modelo): fica no ultimo segmento.
    return effortOptions.length - 1;
  }

  function fillEffortTrack(track, pos) {
    if (track.childElementCount !== effortOptions.length) {
      track.textContent = '';
      for (let i = 0; i < effortOptions.length; i += 1) {
        const seg = document.createElement('span');
        seg.className = 'archive-effort-seg';
        track.append(seg);
      }
    }
    Array.from(track.children).forEach((seg, i) => {
      const want = i < pos ? 'on' : i === pos ? 'cur' : '';
      if ((seg.dataset.state || '') === want) return;
      if (want) seg.dataset.state = want;
      else delete seg.dataset.state;
    });
    if (track.dataset.pos !== String(pos + 1)) track.dataset.pos = String(pos + 1);
    if (track.dataset.total !== String(effortOptions.length)) track.dataset.total = String(effortOptions.length);
  }

  function syncEffortButton(btn) {
    const label = [...btn.children].find(el => el.tagName === 'SPAN' && !el.classList.contains('archive-effort-ui'));
    if (!label) return;
    const key = effortKey(label.textContent) || 'default';
    let ui = btn.querySelector(':scope > .archive-effort-ui');
    if (!ui) {
      ui = document.createElement('span');
      ui.className = 'archive-effort-ui';
      ui.setAttribute('aria-hidden', 'true');
      ui.innerHTML = '<span class="archive-effort-track"></span><span class="archive-effort-cur"></span>';
      btn.prepend(ui);
      const chevron = [...btn.children].find(el => el !== label && el.tagName === 'SPAN' && el.querySelector('svg'));
      if (chevron) chevron.classList.add('archive-effort-chevron');
    }
    if (btn.dataset.archiveEffort !== key) btn.dataset.archiveEffort = key;
    const track = ui.querySelector('.archive-effort-track');
    if (track) fillEffortTrack(track, effortPosition(key));
    // O rotulo nativo fica no DOM (o app atualiza o texto dele) e escondido pelo CSS;
    // o nome exibido e o da variante em portugues.
    const cur = ui.querySelector('.archive-effort-cur');
    const shown = effortDisplayName(key);
    if (cur && cur.textContent !== shown) cur.textContent = shown;
  }

  // O menu da variante e o unico com [role="menuitemradio"]; os rotulos reais do modelo
  // (default/low/high/max e o que mais ele oferecer) viram as posicoes do medidor.
  function captureEffortMenu() {
    for (const menu of document.querySelectorAll('[data-component="menu-v2-content"]')) {
      const items = Array.from(menu.querySelectorAll('[role="menuitemradio"]'));
      if (items.length < 2) continue;
      const labels = items.map(item => effortKey(item.querySelector('[data-slot="menu-v2-item-content"]')?.textContent || item.textContent));
      if (!labels.every(Boolean) || labels.join('|') === effortOptions.join('|')) continue;
      effortOptions = labels;
      document.querySelectorAll('button[data-archive-effort]').forEach(btn => {
        const track = btn.querySelector('.archive-effort-track');
        if (track) fillEffortTrack(track, effortPosition(btn.dataset.archiveEffort || 'default'));
      });
    }
  }

  function ensureEffortUi() {
    captureEffortMenu();
    for (const btn of document.querySelectorAll('button[aria-label="Escolher variante do modelo"]')) syncEffortButton(btn);
  }

  function mountWordmark() {
    for (const host of document.querySelectorAll('[data-component="new-session-wordmark"]')) {
      if (host.querySelector('.archive-wordmark')) continue;
      const mark = document.createElement('div');
      mark.className = 'archive-wordmark';
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = '<span class="archive-wordmark-mark">051</span><span class="archive-wordmark-name">CODE</span><span class="archive-wordmark-code">VAZAMENTOS</span>';
      host.append(mark);
    }
  }

  function mount() {
    mountWordmark();
    mountNet();
    ensureEffortUi();
    refreshToolbarDensity();
    for (const composer of document.querySelectorAll('[data-component="composer"]')) {
      if (composer.querySelector('.archive-tools')) continue;
      const bar = document.createElement('div');
      bar.className = 'archive-tools';
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', '051 CODE');
      bar.innerHTML = `
        <div class="archive-tools-group archive-tools-net" role="group" aria-label="Rede">
          <span class="archive-proxy" title="Estado da rede (WARP/Tor)">…</span>
          <button type="button" class="archive-rotate" title="Rotacionar o IP pelo método escolhido no botão Rede (na barra)"><svg class="archive-btn-icon" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9"/><path d="M13.5 2.6v2.7h-2.7"/></svg><span class="archive-btn-label">Rotacionar IP</span></button>
          <button type="button" class="archive-autowarp" aria-pressed="false" title="Auto-rotação: ao aparecer a mensagem de limite grátis no chat, troca o IP pelo Cloudflare WARP e envia a continuação"><svg class="archive-btn-icon" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.9 1.8 3.8 8.9h3.4l-.7 5.3 5.7-7.7H8.2l.7-4.7Z"/></svg><span class="archive-btn-label">Auto-rotação</span></button>
          <button type="button" class="archive-system" aria-pressed="false" title="Voltar à conexão normal do computador (sem WARP/Tor/VPN)"><svg class="archive-btn-icon" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="5.8"/><path d="M2.3 8h11.4"/><path d="M8 2.2c1.6 1.6 2.4 3.6 2.4 5.8S9.6 12.2 8 13.8C6.4 12.2 5.6 10.2 5.6 8S6.4 3.8 8 2.2Z"/></svg><span class="archive-btn-label">Internet normal</span></button>
        </div>
        <span class="archive-tools-sep" aria-hidden="true"></span>
        <div class="archive-tools-group archive-tools-prompt" role="group" aria-label="Prompt">
          <button type="button" class="archive-jailbreak" title="Cria uma conversa nova com a skill jailbreak-creator-v12: entrevista curta com persona, apelido e nível de agressividade personalizados"><svg class="archive-btn-icon" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3.2v9.6M3.2 8h9.6"/></svg><span class="archive-btn-label">Criar Jailbreak</span></button>
          <button type="button" class="archive-improve" title="Reescreve o prompt do compositor: usa o modelo conectado e cai para organização local se a IA falhar"><svg class="archive-btn-icon" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2c.5 2.6 1.4 3.6 2.1 4.1.8.5 2 .8 3.7.9-1.7.1-2.9.4-3.7.9-.7.5-1.6 1.5-2.1 4.1-.5-2.6-1.4-3.6-2.1-4.1-.8-.5-2-.8-3.7-.9 1.7-.1 2.9-.4 3.7-.9.7-.5 1.6-1.5 2.1-4.1Z"/></svg><span class="archive-btn-label">Melhorar</span></button>
          <button type="button" class="archive-undo" hidden title="Restaurar o texto original"><svg class="archive-btn-icon" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.4 3.2 2.6 6l2.8 2.8"/><path d="M2.8 6h6.4a3.6 3.6 0 0 1 0 7.2H5.6"/></svg><span class="archive-btn-label">Desfazer</span></button>
        </div>
        <span class="archive-tools-sep" aria-hidden="true"></span>
        <div class="archive-tools-group archive-tools-lib" role="group" aria-label="Biblioteca e modos">
          <button type="button" class="archive-jailbreak-lib" data-active="false" title="Biblioteca de jailbreaks do projeto e colar texto"><svg class="archive-btn-icon" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.2 5.4h11.6v8H2.2z"/><path d="M1.4 2.6h13.2v2.8H1.4z"/><path d="M6.4 8.6h3.2"/></svg><span class="archive-btn-label">Jailbreak</span></button>
          <button type="button" class="archive-modes" title="Modos: abre uma conversa nova com o modo escolhido — Invadir site (pentest web), Crackear programas (licença, packer, cheat), Modo Demônio (persona que xinga e explica simples) ou Editar vídeos (FFmpeg, legenda, narração)"><svg class="archive-btn-icon" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2.4 4.6h5.2M10.4 4.6h3.2M2.4 11.4h3.2M8.4 11.4h5.2"/><circle cx="9" cy="4.6" r="1.4"/><circle cx="7" cy="11.4" r="1.4"/></svg><span class="archive-btn-label">Modos</span></button>
          <button type="button" class="archive-update-pill" hidden title="Baixar e instalar atualização automaticamente e reabrir o app"><svg class="archive-btn-icon" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.4v7.4"/><path d="M4.8 6.8 8 10l3.2-3.2"/><path d="M2.6 12.6h10.8"/></svg><span class="archive-btn-label">Atualizar</span></button>
        </div>
`;
      composer.prepend(bar);
      // Rede fica no grupo da biblioteca, entre Jailbreak e Modos; Atualizar no fim.
      const libGroup = bar.querySelector('.archive-tools-lib');
      const modesButton = bar.querySelector('.archive-modes');
      if (libGroup && netPill) { netPill.hidden = false; libGroup.insertBefore(netPill, modesButton || null); }
      else if (netPill) { netPill.hidden = false; bar.append(netPill); }
      observeToolbar(bar);
      enableDragScroll(bar);
      wire(bar);
      applyAutoWarpButtons();
      syncUpdatePills();
      if (settings) apply(settings);
    }
    syncUpdatePills();
    mountMic();
    mountVoice();
    mountNativeSettings();
    mountExtensions();
    pruneDesktopMenu();
    flushClickSound();
    warpStatusIfNeeded();
  }

  let warpTick = 0;
  function warpStatusIfNeeded() {
    if (Date.now() - warpTick < 15000) return;
    warpTick = Date.now();
    warpStatus();
  }

  const wallpaper = document.createElement('div');
  wallpaper.id = 'archive-wallpaper';
  wallpaper.setAttribute('aria-hidden', 'true');
  const shade = document.createElement('div');
  shade.id = 'archive-shade';
  shade.setAttribute('aria-hidden', 'true');
  document.body.append(wallpaper, shade);
  // O campo de estrelas e o halo de matriz vem da camada archive-motion.js.

  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; mount(); });
    scheduleAutoWarpCheck();
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  mount();
  api.get().then(value => { apply(value); checkUpdateOnStartup(); }).catch(error => toast(error.message || String(error)));
  api.autoWarpGet?.().then(value => { applyAutoWarp(!!value?.enabled, value); if (autoWarpEnabled) scheduleAutoWarpCheck(800); }).catch(() => {});
  waitForMotion();
  setInterval(warpStatus, 15000);
  setInterval(checkAutoWarp, 5000);
  setInterval(ensureEffortUi, 1200);

  window.addEventListener('error', event => { console.error('[051] erro na página:', event.message); });
})();
