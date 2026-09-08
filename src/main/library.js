'use strict';

const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');

const AUDIO_EXTS = new Set([
  '.mp3', '.flac', '.m4a', '.aac', '.alac', '.wav', '.wave', '.ogg', '.opus', '.oga',
  '.wma', '.aif', '.aiff', '.ape', '.mpc', '.tta', '.dsf', '.dff', '.ac3', '.amr'
]);

let metadataModulePromise;
const getMetadataModule = () => metadataModulePromise ||= import('music-metadata');

function trackId(filePath) {
  const normalized = process.platform === 'win32' ? path.resolve(filePath).toLowerCase() : path.resolve(filePath);
  return crypto.createHash('sha1').update(normalized).digest('hex');
}

function cleanFilename(filePath) {
  return path.basename(filePath, path.extname(filePath)).replace(/[_]+/g, ' ').trim();
}

function artworkExtension(format = '') {
  if (/png/i.test(format)) return '.png';
  if (/webp/i.test(format)) return '.webp';
  return '.jpg';
}

class LibraryManager {
  constructor(store, userDataDir, onChanged) {
    this.store = store;
    this.artworkDir = path.join(userDataDir, 'artwork');
    this.onChanged = onChanged;
    this.watchers = new Map();
    this.scanTimers = new Map();
    fs.mkdirSync(this.artworkDir, { recursive: true });
  }

  isAudio(filePath) {
    return AUDIO_EXTS.has(path.extname(filePath).toLowerCase());
  }

  async walk(root) {
    const files = [];
    const stack = [root];
    while (stack.length) {
      const dir = stack.pop();
      let entries;
      try { entries = await fsp.readdir(dir, { withFileTypes: true }); }
      catch { continue; }
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.isFile() && this.isAudio(full)) files.push(full);
      }
    }
    return files;
  }

  async cacheArtwork(picture) {
    if (!picture?.data?.length) return '';
    const hash = crypto.createHash('sha1').update(picture.data).digest('hex');
    const out = path.join(this.artworkDir, hash + artworkExtension(picture.format));
    try { await fsp.access(out); }
    catch { await fsp.writeFile(out, picture.data); }
    return out;
  }

  async readTrack(filePath, previous) {
    const stat = await fsp.stat(filePath);
    if (previous && previous.modifiedAt === stat.mtimeMs && previous.size === stat.size) return previous;

    let parseFile = null;
    try { const mm = await getMetadataModule(); parseFile = mm.parseFile || mm.default?.parseFile || null; }
    catch (error) { console.warn('[library] metadata module unavailable:', error.message); }
    let parsed = { common: {}, format: {} };
    if (parseFile) {
      try {
        parsed = await parseFile(filePath, { duration: true, skipCovers: false });
      } catch (error) {
        console.warn('[library] metadata failed:', filePath, error.message);
      }
    }
    const common = parsed.common || {};
    const format = parsed.format || {};
    const picture = common.picture?.[0];
    const artworkPath = picture ? await this.cacheArtwork(picture) : (previous?.artworkPath || '');
    const number = value => Number.isFinite(Number(value)) ? Number(value) : null;
    const text = value => typeof value === 'string' ? value.trim() : '';

    return {
      id: trackId(filePath),
      path: path.resolve(filePath),
      title: text(common.title) || cleanFilename(filePath),
      artist: text(common.artist) || text(common.albumartist) || 'Unknown Artist',
      album: text(common.album) || 'Unknown Album',
      albumArtist: text(common.albumartist) || text(common.artist) || 'Unknown Artist',
      genre: Array.isArray(common.genre) ? common.genre.join(', ') : text(common.genre) || '',
      year: number(common.year),
      trackNumber: number(common.track?.no),
      discNumber: number(common.disk?.no),
      duration: Number.isFinite(format.duration) ? format.duration : 0,
      codec: text(format.codec) || text(format.container) || path.extname(filePath).slice(1).toUpperCase(),
      bitrate: number(format.bitrate),
      sampleRate: number(format.sampleRate),
      channels: number(format.numberOfChannels),
      lossless: Boolean(format.lossless),
      artworkPath,
      artworkUrl: artworkPath ? pathToFileURL(artworkPath).href : '',
      addedAt: previous?.addedAt || Date.now(),
      lastPlayedAt: previous?.lastPlayedAt || 0,
      playCount: previous?.playCount || 0,
      modifiedAt: stat.mtimeMs,
      size: stat.size
    };
  }

  async indexPaths(paths, { removeMissingUnder = [] } = {}) {
    const snapshot = this.store.state;
    const uniqueFiles = [...new Set(paths.map(p => path.resolve(p)))];
    const results = [];
    const concurrency = 6;
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, uniqueFiles.length || 1) }, async () => {
      while (cursor < uniqueFiles.length) {
        const index = cursor++;
        const filePath = uniqueFiles[index];
        const id = trackId(filePath);
        try { results.push(await this.readTrack(filePath, snapshot.tracks[id])); }
        catch (error) { console.warn('[library] skipped:', filePath, error.message); }
      }
    });
    await Promise.all(workers);
    this.store.upsertTracks(results);

    if (removeMissingUnder.length) {
      const keep = new Set(results.map(t => t.id));
      const roots = removeMissingUnder.map(root => path.resolve(root) + path.sep);
      const stale = Object.values(this.store.state.tracks)
        .filter(t => roots.some(root => t.path.startsWith(root)) && !keep.has(t.id))
        .map(t => t.id);
      if (stale.length) this.store.removeTracks(stale);
    }
    this.onChanged?.();
    return results;
  }

  async scanFolder(folder) {
    const root = path.resolve(folder);
    const files = await this.walk(root);
    await this.indexPaths(files, { removeMissingUnder: [root] });
    return { folder: root, count: files.length };
  }

  async addFolders(folders) {
    const current = this.store.state.folders;
    const next = [...new Set([...current, ...folders.map(f => path.resolve(f))])];
    this.store.setFolders(next);
    const results = [];
    for (const folder of folders) results.push(await this.scanFolder(folder));
    this.startWatchers();
    return results;
  }

  async removeFolder(folder) {
    const root = path.resolve(folder);
    this.store.setFolders(this.store.state.folders.filter(f => path.resolve(f) !== root));
    const prefix = root + path.sep;
    const ids = Object.values(this.store.state.tracks).filter(t => t.path.startsWith(prefix)).map(t => t.id);
    if (ids.length) this.store.removeTracks(ids);
    this.stopWatcher(root);
    this.onChanged?.();
  }

  async addFiles(files) {
    return this.indexPaths(files.filter(file => this.isAudio(file)));
  }

  async rescanAll() {
    const out = [];
    for (const folder of this.store.state.folders) out.push(await this.scanFolder(folder));
    return out;
  }

  stopWatcher(folder) {
    const watcher = this.watchers.get(folder);
    if (watcher) watcher.close();
    this.watchers.delete(folder);
  }

  startWatchers() {
    for (const folder of [...this.watchers.keys()]) {
      if (!this.store.state.folders.includes(folder)) this.stopWatcher(folder);
    }
    for (const folder of this.store.state.folders) {
      if (this.watchers.has(folder)) continue;
      try {
        const watcher = fs.watch(folder, { recursive: true }, () => {
          clearTimeout(this.scanTimers.get(folder));
          this.scanTimers.set(folder, setTimeout(() => this.scanFolder(folder).catch(console.warn), 900));
        });
        watcher.on('error', error => console.warn('[library] watcher:', error.message));
        this.watchers.set(folder, watcher);
      } catch (error) {
        console.warn('[library] could not watch:', folder, error.message);
      }
    }
  }

  destroy() {
    for (const watcher of this.watchers.values()) watcher.close();
    this.watchers.clear();
  }
}

module.exports = { LibraryManager, AUDIO_EXTS, trackId };
