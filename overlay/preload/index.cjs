let e=require("electron");var t=`desktop-rpc-port`,n=`opencode:drag-cancel`,r=`desktop-window-snapshot`;function i(e){return[`opencode.global.dat`,`default.dat`,a(e)]}function a(e){return`opencode.window.${e.replace(/[^a-zA-Z0-9._-]/g,`-`)}.dat`}var o=`--opencode-window=`;function s(e){let t=e.find(e=>e.startsWith(o))?.slice(18);if(!t)throw Error(`Window bootstrap argument not found`);return JSON.parse(decodeURIComponent(t))}e.ipcRenderer.on(t,e=>{let n=e.ports[0];n&&window.postMessage(t,`*`,[n])}),e.ipcRenderer.on(n,()=>window.dispatchEvent(new Event(n)));var c=s(process.argv),l=e.ipcRenderer.invoke(r,i(c.id)).catch(()=>({storage:{}}));e.contextBridge.exposeInMainWorld(`electron`,{windowID:c.id,bootstrap:c,storageSnapshot:l.then(e=>e.storage),plugins:l.then(e=>e.plugins),getPathForFile:t=>e.webUtils.getPathForFile(t)});
const archiveApi={
  get:()=>e.ipcRenderer.invoke('archive:get'),
  save:value=>e.ipcRenderer.invoke('archive:save',value),
  improve:text=>e.ipcRenderer.invoke('archive:improve',text),
  jailbreak:request=>e.ipcRenderer.invoke('archive:jailbreak',request||{}),
  jailbreakState:request=>e.ipcRenderer.invoke('archive:jailbreak-state',request||{}),
  jailbreakRead:request=>e.ipcRenderer.invoke('archive:jailbreak-read',request||{}),
  jailbreakSave:request=>e.ipcRenderer.invoke('archive:jailbreak-save',request||{}),
  jailbreakActivate:request=>e.ipcRenderer.invoke('archive:jailbreak-activate',request||{}),
  jailbreakDeactivate:request=>e.ipcRenderer.invoke('archive:jailbreak-deactivate',request||{}),
  jailbreakFolder:request=>e.ipcRenderer.invoke('archive:jailbreak-folder',request||{}),
  jailbreakImports:request=>e.ipcRenderer.invoke('archive:jailbreak-imports',request||{}),
  jailbreakImport:request=>e.ipcRenderer.invoke('archive:jailbreak-import',request||{}),
  mode:request=>e.ipcRenderer.invoke('archive:mode',request||{}),
  skillsList:()=>e.ipcRenderer.invoke('archive:skills-list'),
  skillsOpen:request=>e.ipcRenderer.invoke('archive:skills-open',request||{}),
  skillsFolder:request=>e.ipcRenderer.invoke('archive:skills-folder',request||{}),
  wallpaperGet:()=>e.ipcRenderer.invoke('archive:wallpaper-get'),
  wallpaperChoose:()=>e.ipcRenderer.invoke('archive:wallpaper-choose'),
  soundGet:()=>e.ipcRenderer.invoke('archive:sound-get'),
  soundChoose:()=>e.ipcRenderer.invoke('archive:sound-choose'),
  soundClear:()=>e.ipcRenderer.invoke('archive:sound-clear'),
  avatarGet:()=>e.ipcRenderer.invoke('archive:avatar-get'),
  avatarChoose:()=>e.ipcRenderer.invoke('archive:avatar-choose'),
  avatarClear:()=>e.ipcRenderer.invoke('archive:avatar-clear'),
  bannerGet:()=>e.ipcRenderer.invoke('archive:banner-get'),
  bannerChoose:()=>e.ipcRenderer.invoke('archive:banner-choose'),
  bannerClear:()=>e.ipcRenderer.invoke('archive:banner-clear'),
  exportChat:payload=>e.ipcRenderer.invoke('archive:export-chat',payload),
  nowPlaying:()=>e.ipcRenderer.invoke('archive:now-playing'),
  extFolder:target=>e.ipcRenderer.invoke('archive:ext-folder',target),
  relaunch:()=>e.ipcRenderer.invoke('archive:relaunch'),
  warp:()=>e.ipcRenderer.invoke('archive:warp'),
  rotate:options=>e.ipcRenderer.invoke('archive:rotate',options||{}),
  useSystem:()=>e.ipcRenderer.invoke('archive:system'),
  openExternal:value=>e.ipcRenderer.invoke('archive:open-external',value),
  torChoose:()=>e.ipcRenderer.invoke('archive:tor-choose'),
  proxifierProfile:()=>e.ipcRenderer.invoke('archive:proxifier-profile'),
  autoWarpGet:()=>e.ipcRenderer.invoke('archive:auto-warp-get'),
  autoWarpSet:value=>e.ipcRenderer.invoke('archive:auto-warp-set',value),
  speechStatus:()=>e.ipcRenderer.invoke('archive:speech-status'),
  speechTranscribe:request=>e.ipcRenderer.invoke('archive:speech-transcribe',request||{}),
  speak:request=>e.ipcRenderer.invoke('archive:speak',request||{}),
  voiceStart:request=>e.ipcRenderer.invoke('archive:voice-start',request||{}),
  voicePush:request=>e.ipcRenderer.invoke('archive:voice-push',request||{}),
  voiceCancel:request=>e.ipcRenderer.invoke('archive:voice-cancel',request||{}),
  onVoicePartial:callback=>{const listener=(_event,value)=>callback(value);e.ipcRenderer.on('archive:voice-partial',listener);return()=>e.ipcRenderer.removeListener('archive:voice-partial',listener)},
  replyId:request=>e.ipcRenderer.invoke('archive:reply-id',request||{}),
  replyWait:request=>e.ipcRenderer.invoke('archive:reply-wait',request||{}),
  replyCancel:()=>e.ipcRenderer.invoke('archive:reply-cancel'),
  detectModels:value=>e.ipcRenderer.invoke('archive:detect-models',value),
  saveProvider:value=>e.ipcRenderer.invoke('archive:save-provider',value),
  gatewayGet:()=>e.ipcRenderer.invoke('archive:gateway-get'),
  gatewaySet:value=>e.ipcRenderer.invoke('archive:gateway-set',value),
  update:()=>e.ipcRenderer.invoke('archive:update-check-install'),
  updateStatus:()=>e.ipcRenderer.invoke('archive:update-status'),
  updateAutoInstall:()=>e.ipcRenderer.invoke('archive:update-auto-install'),
  updateCheck:()=>e.ipcRenderer.invoke('archive:update-check'),
  updateDownload:()=>e.ipcRenderer.invoke('archive:update-download'),
  updateInstall:()=>e.ipcRenderer.invoke('archive:update-install'),
  onUpdateProgress:callback=>{const listener=(_event,value)=>callback(value);e.ipcRenderer.on('archive:update-progress',listener);return()=>e.ipcRenderer.removeListener('archive:update-progress',listener)},
  remoteConfigGet:()=>e.ipcRenderer.invoke('archive:remote-config'),
  onRemoteConfig:callback=>{const listener=(_event,value)=>callback(value);e.ipcRenderer.on('archive:remote-config',listener);return()=>e.ipcRenderer.removeListener('archive:remote-config',listener)},
  appVersion:()=>e.ipcRenderer.invoke('archive:app-version')
};
e.contextBridge.exposeInMainWorld('archive',archiveApi);

// A janela principal so aparece depois deste aviso: dois requestAnimationFrame apos o
// DOMContentLoaded garantem que o splash inline do index.html ja foi composto num quadro.
// O main escuta 'archive:boot-painted' e so entao chama show().
(()=>{
  let sent=false;
  const signal=()=>{if(sent)return;sent=true;try{e.ipcRenderer.send('archive:boot-painted')}catch{}};
  const afterPaint=()=>requestAnimationFrame(()=>requestAnimationFrame(signal));
  if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',afterPaint,{once:true});
  else afterPaint();
  setTimeout(signal,3500);
})();
