'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const DEFAULT_STATE = {
  version: 3,
  folders: [],
  tracks: {},
  playlists: [],
  recent: [],
  prefs: {
    theme: 'dark',
    volume: 85,
    muted: false,
    shuffle: false,
    repeat: 'off',
    outputDevice: '',
    y2Sync: { targetRole: 'sd', mode: 'all', playlistIds: [], mirror: true },
    eq: { enabled: false, preamp: 0, gains: [] }
  }
};

class Store {
  constructor(userDataDir) {
    this.file = path.join(userDataDir, 'library.json');
    this.state = structuredClone(DEFAULT_STATE);
    this.saveTimer = null;
    this.load();
  }

  load() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      this.state = {
        ...structuredClone(DEFAULT_STATE),
        ...raw,
        prefs: { ...DEFAULT_STATE.prefs, ...(raw.prefs || {}), eq: { ...DEFAULT_STATE.prefs.eq, ...(raw.prefs?.eq || {}) } },
        tracks: raw.tracks || {},
        folders: Array.isArray(raw.folders) ? raw.folders : [],
        playlists: Array.isArray(raw.playlists) ? raw.playlists : [],
        recent: Array.isArray(raw.recent) ? raw.recent : []
      };
    } catch (error) {
      if (error.code !== 'ENOENT') console.warn('[store] failed to read library:', error.message);
    }
  }

  scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), 150);
  }

  save() {
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    fs.renameSync(tmp, this.file);
  }

  getSnapshot() {
    return structuredClone(this.state);
  }

  setFolders(folders) {
    this.state.folders = [...new Set(folders)];
    this.scheduleSave();
  }

  upsertTracks(tracks) {
    for (const track of tracks) this.state.tracks[track.id] = track;
    this.scheduleSave();
  }

  removeTracks(ids) {
    const remove = new Set(ids);
    for (const id of remove) delete this.state.tracks[id];
    for (const pl of this.state.playlists) pl.trackIds = pl.trackIds.filter(id => !remove.has(id));
    this.state.recent = this.state.recent.filter(id => !remove.has(id));
    this.scheduleSave();
  }

  setPrefs(patch) {
    this.state.prefs = { ...this.state.prefs, ...patch };
    if (patch.eq) this.state.prefs.eq = { ...DEFAULT_STATE.prefs.eq, ...this.state.prefs.eq, ...patch.eq };
    this.scheduleSave();
    return structuredClone(this.state.prefs);
  }

  touchRecent(id) {
    this.state.recent = [id, ...this.state.recent.filter(x => x !== id)].slice(0, 50);
    if (this.state.tracks[id]) {
      this.state.tracks[id].lastPlayedAt = Date.now();
      this.state.tracks[id].playCount = (this.state.tracks[id].playCount || 0) + 1;
    }
    this.scheduleSave();
  }

  createPlaylist(name) {
    const clean = String(name || '').trim();
    if (!clean) throw new Error('Playlist name cannot be empty');
    const playlist = { id: randomUUID(), name: clean, trackIds: [], createdAt: Date.now() };
    this.state.playlists.push(playlist);
    this.scheduleSave();
    return structuredClone(playlist);
  }

  renamePlaylist(id, name) {
    const playlist = this.state.playlists.find(p => p.id === id);
    if (!playlist) throw new Error('Playlist not found');
    const clean = String(name || '').trim();
    if (!clean) throw new Error('Playlist name cannot be empty');
    playlist.name = clean;
    this.scheduleSave();
    return structuredClone(playlist);
  }

  deletePlaylist(id) {
    const before = this.state.playlists.length;
    this.state.playlists = this.state.playlists.filter(p => p.id !== id);
    if (this.state.playlists.length === before) throw new Error('Playlist not found');
    this.scheduleSave();
  }

  addToPlaylist(playlistId, trackIds) {
    const playlist = this.state.playlists.find(p => p.id === playlistId);
    if (!playlist) throw new Error('Playlist not found');
    const valid = trackIds.filter(id => this.state.tracks[id]);
    playlist.trackIds = [...new Set([...playlist.trackIds, ...valid])];
    this.scheduleSave();
    return structuredClone(playlist);
  }

  removeFromPlaylist(playlistId, trackIds) {
    const playlist = this.state.playlists.find(p => p.id === playlistId);
    if (!playlist) throw new Error('Playlist not found');
    const remove = new Set(trackIds);
    playlist.trackIds = playlist.trackIds.filter(id => !remove.has(id));
    this.scheduleSave();
    return structuredClone(playlist);
  }
}

module.exports = { Store };
