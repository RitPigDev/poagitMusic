'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);
const listen = (channel, callback) => {
  const handler = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

contextBridge.exposeInMainWorld('poagit', {
  bootstrap: () => invoke('app:bootstrap'),
  library: {
    addFolders: () => invoke('library:add-folders'),
    addFiles: () => invoke('library:add-files'),
    addPaths: paths => invoke('library:add-paths', paths),
    removeFolder: folder => invoke('library:remove-folder', folder),
    rescan: () => invoke('library:rescan'),
    showFile: filePath => invoke('library:show-file', filePath),
    onChanged: callback => listen('library:changed', callback)
  },
  playlists: {
    create: name => invoke('playlist:create', name),
    rename: (id, name) => invoke('playlist:rename', id, name),
    delete: id => invoke('playlist:delete', id),
    add: (id, trackIds) => invoke('playlist:add', id, trackIds),
    remove: (id, trackIds) => invoke('playlist:remove', id, trackIds)
  },
  player: {
    playTrack: (id, queue) => invoke('player:play-track', id, queue),
    playRadio: station => invoke('player:play-radio', station),
    toggle: () => invoke('player:toggle'),
    pause: value => invoke('player:pause', value),
    stop: () => invoke('player:stop'),
    next: () => invoke('player:next'),
    previous: () => invoke('player:previous'),
    seek: seconds => invoke('player:seek', seconds),
    volume: value => invoke('player:volume', value),
    muted: value => invoke('player:muted', value),
    shuffle: value => invoke('player:shuffle', value),
    repeat: value => invoke('player:repeat', value),
    devices: () => invoke('player:devices'),
    setDevice: id => invoke('player:set-device', id),
    eqBands: () => invoke('player:eq-bands'),
    setEq: eq => invoke('player:set-eq', eq),
    onState: callback => listen('player:state', callback)
  },
  device: {
    refresh: () => invoke('device:refresh'),
    setConfig: patch => invoke('device:set-config', patch),
    sync: storageId => invoke('device:sync', storageId),
    openStorage: storageId => invoke('device:open-storage', storageId),
    onChanged: callback => listen('device:changed', callback),
    onProgress: callback => listen('device:sync-progress', callback)
  },
  radio: { search: query => invoke('radio:search', query) },
  prefs: { set: patch => invoke('prefs:set', patch) }
});
