'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { app, BrowserWindow, ipcMain, dialog, shell, globalShortcut, nativeTheme } = require('electron');
const { Store } = require('./store');
const { LibraryManager } = require('./library');
const { PlayerController } = require('./player');
const { searchRadio } = require('./radio');
const { Y2DeviceManager } = require('./y2-sync');

let mainWindow;
let store;
let library;
let player;
let y2Device;

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

function librarySnapshot() {
  const state = store.getSnapshot();
  return {
    folders: state.folders,
    tracks: Object.values(state.tracks),
    playlists: state.playlists,
    recent: state.recent,
    prefs: state.prefs
  };
}

function broadcastLibrary() {
  send('library:changed', librarySnapshot());
}

function createWindow() {
  const isMac = process.platform === 'darwin';
  const isWin = process.platform === 'win32';
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#0b0b0d',
    show: false,
    title: 'poagitMusic',
    titleBarStyle: 'hidden',
    trafficLightPosition: isMac ? { x: 16, y: 16 } : undefined,
    titleBarOverlay: isWin ? { color: '#0b0b0d', symbolColor: '#d8d8dc', height: 44 } : undefined,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

function registerIpc() {
  ipcMain.handle('app:bootstrap', () => ({
    library: librarySnapshot(),
    player: player.serialize(),
    platform: process.platform,
    version: app.getVersion(),
    device: y2Device.snapshot()
  }));

  ipcMain.handle('library:add-folders', async () => {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory', 'multiSelections'] });
    if (result.canceled || !result.filePaths.length) return [];
    const indexed = await library.addFolders(result.filePaths);
    broadcastLibrary();
    return indexed;
  });

  ipcMain.handle('library:add-files', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Audio', extensions: ['mp3','flac','m4a','aac','alac','wav','ogg','opus','wma','aif','aiff','ape','mpc','tta','dsf','dff','ac3','amr'] }]
    });
    if (result.canceled || !result.filePaths.length) return [];
    const tracks = await library.addFiles(result.filePaths);
    broadcastLibrary();
    return tracks;
  });

  ipcMain.handle('library:add-paths', async (_event, paths) => {
    if (!Array.isArray(paths)) return [];
    const safe = paths.filter(p => typeof p === 'string' && path.isAbsolute(p));
    const folders = [], files = [];
    for (const item of safe) {
      try { (fs.statSync(item).isDirectory() ? folders : files).push(item); } catch {}
    }
    const result = [];
    if (folders.length) result.push(...await library.addFolders(folders));
    if (files.length) result.push(...await library.addFiles(files));
    broadcastLibrary();
    return result;
  });

  ipcMain.handle('library:remove-folder', async (_event, folder) => {
    await library.removeFolder(folder);
    broadcastLibrary();
    return true;
  });
  ipcMain.handle('library:rescan', async () => { const out = await library.rescanAll(); broadcastLibrary(); return out; });
  ipcMain.handle('library:show-file', (_event, filePath) => {
    if (typeof filePath !== 'string' || !path.isAbsolute(filePath)) throw new Error('Invalid file path');
    shell.showItemInFolder(filePath);
    return true;
  });

  ipcMain.handle('playlist:create', (_event, name) => { const p = store.createPlaylist(name); broadcastLibrary(); return p; });
  ipcMain.handle('playlist:rename', (_event, id, name) => { const p = store.renamePlaylist(id, name); broadcastLibrary(); return p; });
  ipcMain.handle('playlist:delete', (_event, id) => { store.deletePlaylist(id); broadcastLibrary(); return true; });
  ipcMain.handle('playlist:add', (_event, id, trackIds) => { const p = store.addToPlaylist(id, Array.isArray(trackIds) ? trackIds : []); broadcastLibrary(); return p; });
  ipcMain.handle('playlist:remove', (_event, id, trackIds) => { const p = store.removeFromPlaylist(id, Array.isArray(trackIds) ? trackIds : []); broadcastLibrary(); return p; });

  ipcMain.handle('player:play-track', (_event, id, queue) => player.playTrack(id, queue));
  ipcMain.handle('player:play-radio', (_event, station) => player.playRadio(station));
  ipcMain.handle('player:toggle', () => player.toggle());
  ipcMain.handle('player:pause', (_event, value) => player.pause(value));
  ipcMain.handle('player:stop', () => player.stop());
  ipcMain.handle('player:next', () => player.next(false));
  ipcMain.handle('player:previous', () => player.previous());
  ipcMain.handle('player:seek', (_event, seconds) => player.seek(seconds));
  ipcMain.handle('player:volume', (_event, value) => player.setVolume(value));
  ipcMain.handle('player:muted', (_event, value) => player.setMuted(value));
  ipcMain.handle('player:shuffle', (_event, value) => player.setShuffle(value));
  ipcMain.handle('player:repeat', (_event, value) => player.setRepeat(value));
  ipcMain.handle('player:devices', () => player.devices());
  ipcMain.handle('player:set-device', (_event, id) => player.setDevice(id));
  ipcMain.handle('player:eq-bands', () => player.equalizerBands());
  ipcMain.handle('player:set-eq', (_event, eq) => player.setEqualizer(eq));

  ipcMain.handle('device:refresh', () => y2Device.refresh());
  ipcMain.handle('device:set-config', (_event, patch) => y2Device.setConfig(patch && typeof patch === 'object' ? patch : {}));
  ipcMain.handle('device:sync', (_event, storageId) => y2Device.sync(typeof storageId === 'string' ? storageId : ''));
  ipcMain.handle('device:open-storage', async (_event, storageId) => {
    const storage = y2Device.resolveStorage(typeof storageId === 'string' ? storageId : '');
    const error = await shell.openPath(storage.mount);
    if (error) throw new Error(error);
    return true;
  });

  ipcMain.handle('radio:search', (_event, query) => searchRadio(String(query || '').slice(0, 120)));
  ipcMain.handle('prefs:set', (_event, patch) => {
    const allowed = {};
    if (patch && ['dark', 'light', 'system'].includes(patch.theme)) allowed.theme = patch.theme;
    const prefs = store.setPrefs(allowed);
    if (allowed.theme) nativeTheme.themeSource = allowed.theme;
    broadcastLibrary();
    return prefs;
  });
}

function registerMediaKeys() {
  const actions = [
    ['MediaPlayPause', () => player.toggle()],
    ['MediaNextTrack', () => player.next(false)],
    ['MediaPreviousTrack', () => player.previous()]
  ];
  for (const [accelerator, action] of actions) {
    try { globalShortcut.register(accelerator, () => Promise.resolve(action()).catch(() => {})); }
    catch (error) { console.warn('[media-key]', accelerator, error.message); }
  }
}

app.whenReady().then(() => {
  if (process.platform === 'win32') app.setAppUserModelId('com.poagit.music');
  store = new Store(app.getPath('userData'));
  nativeTheme.themeSource = store.state.prefs.theme || 'dark';
  library = new LibraryManager(store, app.getPath('userData'), broadcastLibrary);
  player = new PlayerController(store, state => send('player:state', state));
  y2Device = new Y2DeviceManager(store, device => send('device:changed', device), progress => send('device:sync-progress', progress));
  registerIpc();
  createWindow();
  library.startWatchers();
  y2Device.start();
  registerMediaKeys();

  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  library?.destroy();
  player?.destroy();
  y2Device?.destroy();
  store?.save();
});
