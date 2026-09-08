'use strict';

const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const GIB = 1024 ** 3;
const MANAGED_MUSIC = ['Music', 'poagitMusic'];
const MANAGED_PLAYLISTS = ['Playlists', 'poagitMusic'];
const MANIFEST_NAME = '.poagitMusic-sync.json';
const DEVICE_MARKER_DIR = '.poagitMusic';
const DEVICE_MARKER_NAME = 'device.json';

function hash(value) {
  return crypto.createHash('sha1').update(String(value)).digest('hex').slice(0, 12);
}

function decodeXml(value) {
  return String(value || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

function plistValue(xml, key) {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let match = xml.match(new RegExp(`<key>${escaped}</key>\\s*<string>([\\s\\S]*?)</string>`));
  if (match) return decodeXml(match[1]);
  match = xml.match(new RegExp(`<key>${escaped}</key>\\s*<integer>(-?\\d+)</integer>`));
  if (match) return Number(match[1]);
  match = xml.match(new RegExp(`<key>${escaped}</key>\\s*<real>(-?[\\d.]+)</real>`));
  if (match) return Number(match[1]);
  if (new RegExp(`<key>${escaped}</key>\\s*<true\\s*/>`).test(xml)) return true;
  if (new RegExp(`<key>${escaped}</key>\\s*<false\\s*/>`).test(xml)) return false;
  return undefined;
}

function statfsCapacity(mount) {
  try {
    const stat = fs.statfsSync(mount, { bigint: true });
    return {
      size: Number(stat.bsize * stat.blocks),
      free: Number(stat.bsize * stat.bavail)
    };
  } catch {
    return { size: 0, free: 0 };
  }
}

async function hasY2Marker(mount) {
  try {
    const marker = JSON.parse(await fsp.readFile(path.join(mount, DEVICE_MARKER_DIR, DEVICE_MARKER_NAME), 'utf8'));
    return marker?.model === 'Innioasis Y2';
  } catch {
    return false;
  }
}

async function scanMacVolumes() {
  // system_profiler exposes the USB topology and, for USB mass-storage devices,
  // the BSD name + mounted volumes beneath the matching USB device. Prefer that
  // so an unrelated thumb drive is not mistaken for the Y2.
  try {
    const { stdout } = await execFileAsync('/usr/sbin/system_profiler', ['SPUSBDataType', '-json'], { timeout: 6000, maxBuffer: 8 * 1024 * 1024 });
    const tree = JSON.parse(stdout || '{}');
    const matched = [];
    const signalRe = /innioasis|(^|[^a-z0-9])y2([^a-z0-9]|$)|mediatek|mt6582|0x0e8d/i;
    const primitiveText = object => Object.entries(object || {})
      .filter(([, value]) => ['string', 'number'].includes(typeof value))
      .map(([key, value]) => `${key} ${value}`).join(' ');

    async function walk(node, inheritedSignal = false) {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) { for (const item of node) await walk(item, inheritedSignal); return; }
      const signaled = inheritedSignal || signalRe.test(primitiveText(node));
      if (signaled && Array.isArray(node.Media)) {
        for (const media of node.Media) {
          for (const volume of Array.isArray(media?.volumes) ? media.volumes : []) {
            if (!volume?.mount_point || String(volume.writable || 'yes').toLowerCase() === 'no') continue;
            const capacity = statfsCapacity(volume.mount_point);
            matched.push({
              mount: volume.mount_point,
              label: volume._name || path.basename(volume.mount_point),
              model: node._name || '',
              mediaName: media._name || '',
              deviceId: volume.bsd_name || media.bsd_name || '',
              parentId: `${node.location_id || ''}|${node.serial_num || ''}|${node.product_id || ''}`,
              serial: node.serial_num || '',
              pnp: `${node.vendor_id || ''} ${node.product_id || ''}`,
              bus: 'USB', removable: true, writable: true,
              size: Number(volume.size_in_bytes || media.size_in_bytes || capacity.size || 0),
              free: Number(volume.free_space_in_bytes || capacity.free || 0),
              marker: await hasY2Marker(volume.mount_point)
            });
          }
        }
      }
      for (const [key, value] of Object.entries(node)) {
        if (key === 'Media') continue;
        if (value && typeof value === 'object') await walk(value, signaled);
      }
    }
    await walk(tree, false);
    if (matched.length) return { volumes: matched, usbHint: true };
  } catch {}

  // Fallback for firmware revisions that expose a generic USB-storage name.
  let names = [];
  try { names = await fsp.readdir('/Volumes'); }
  catch { return { volumes: [], usbHint: false }; }
  let usbHint = false;
  try {
    const { stdout } = await execFileAsync('/usr/sbin/ioreg', ['-p', 'IOUSB', '-l', '-w', '0'], { timeout: 3500, maxBuffer: 4 * 1024 * 1024 });
    usbHint = /innioasis|\by2\b|mediatek|mt6582|0x0e8d/i.test(stdout);
  } catch {}
  const volumes = [];
  for (const name of names) {
    const mount = path.join('/Volumes', name);
    try {
      const st = await fsp.stat(mount);
      if (!st.isDirectory()) continue;
      const { stdout } = await execFileAsync('/usr/sbin/diskutil', ['info', '-plist', mount], { timeout: 3000, maxBuffer: 1024 * 1024 });
      const capacity = statfsCapacity(mount);
      const internal = plistValue(stdout, 'Internal');
      const removable = plistValue(stdout, 'RemovableMedia');
      const bus = String(plistValue(stdout, 'BusProtocol') || '');
      const writable = plistValue(stdout, 'WritableVolume');
      if (internal === true || writable === false) continue;
      if (removable !== true && !/usb/i.test(bus)) continue;
      volumes.push({
        mount, label: String(plistValue(stdout, 'VolumeName') || name),
        model: String(plistValue(stdout, 'DeviceModel') || ''), mediaName: String(plistValue(stdout, 'MediaName') || ''),
        deviceId: String(plistValue(stdout, 'DeviceIdentifier') || ''), parentId: String(plistValue(stdout, 'ParentWholeDisk') || ''),
        serial: '', pnp: '', bus, removable: true, writable: true,
        size: Number(plistValue(stdout, 'TotalSize') || capacity.size || 0),
        free: Number(plistValue(stdout, 'FreeSpace') || plistValue(stdout, 'VolumeFreeSpace') || capacity.free || 0),
        marker: await hasY2Marker(mount)
      });
    } catch {}
  }
  return { volumes, usbHint };
}

async function scanWindowsVolumes() {
  const ps = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
$out = @()
$logical = @(Get-CimInstance Win32_LogicalDisk | Where-Object { $_.DriveType -eq 2 -or $_.DriveType -eq 3 })
foreach ($ld in $logical) {
  $part = @(Get-CimAssociatedInstance -InputObject $ld -Association Win32_LogicalDiskToPartition | Select-Object -First 1)[0]
  $disk = $null
  if ($part) { $disk = @(Get-CimAssociatedInstance -InputObject $part -Association Win32_DiskDriveToDiskPartition | Select-Object -First 1)[0] }
  $out += [PSCustomObject]@{
    mount = ($ld.DeviceID + '\\')
    label = [string]$ld.VolumeName
    size = [Int64]$ld.Size
    free = [Int64]$ld.FreeSpace
    model = [string]$disk.Model
    mediaName = [string]$disk.Caption
    deviceId = [string]$ld.DeviceID
    parentId = [string]$disk.DeviceID
    serial = [string]$disk.SerialNumber
    pnp = [string]$disk.PNPDeviceID
    driveType = [Int32]$ld.DriveType
    bus = [string]$disk.InterfaceType
    removable = $true
    writable = $true
  }
}
@($out) | ConvertTo-Json -Compress
`;
  try {
    const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps], { timeout: 7000, maxBuffer: 4 * 1024 * 1024, windowsHide: true });
    const parsed = JSON.parse(stdout || '[]');
    const raw = Array.isArray(parsed) ? parsed : [parsed];
    const volumes = [];
    for (const item of raw) {
      if (!item?.mount) continue;
      const hardwareText = `${item.model || ''} ${item.mediaName || ''} ${item.pnp || ''} ${item.bus || ''}`;
      if (Number(item.driveType) !== 2 && !/usb|innioasis|\by2\b|mediatek|mt6582|0e8d/i.test(hardwareText)) continue;
      volumes.push({
        mount: item.mount,
        label: item.label || path.parse(item.mount).root,
        size: Number(item.size || 0),
        free: Number(item.free || 0),
        model: item.model || '',
        mediaName: item.mediaName || '',
        deviceId: item.deviceId || '',
        parentId: item.parentId || '',
        serial: item.serial || '',
        pnp: item.pnp || '',
        bus: item.bus || 'USB',
        removable: true,
        writable: true,
        marker: await hasY2Marker(item.mount)
      });
    }
    const joined = JSON.stringify(raw);
    return { volumes, usbHint: /innioasis|\by2\b|mediatek|mt6582|VID_0E8D/i.test(joined) };
  } catch {
    return { volumes: [], usbHint: false };
  }
}

async function scanPlatformVolumes() {
  if (process.platform === 'darwin') return scanMacVolumes();
  if (process.platform === 'win32') return scanWindowsVolumes();
  return { volumes: [], usbHint: false };
}

function directY2Score(volume) {
  const haystack = [volume.label, volume.model, volume.mediaName, volume.pnp, volume.serial].join(' ');
  let score = 0;
  if (volume.marker) score += 250;
  if (/innioasis/i.test(haystack)) score += 140;
  if (/(^|[^a-z0-9])y2([^a-z0-9]|$)/i.test(haystack)) score += 110;
  if (/mt6582/i.test(haystack)) score += 90;
  if (/mediatek|VID_0E8D|0e8d/i.test(haystack)) score += 75;
  return score;
}

function classifyRoles(volumes) {
  const result = volumes.map(v => ({ ...v, role: 'storage' }));
  for (const volume of result) {
    const text = `${volume.label} ${volume.model} ${volume.mediaName}`;
    if (/\b(sd|sdcard|micro ?sd|external)\b/i.test(text)) volume.role = 'sd';
    else if (/\b(internal|built.?in|phone)\b/i.test(text)) volume.role = 'internal';
  }
  const unknown = result.filter(v => v.role === 'storage');
  if (unknown.length === 1) unknown[0].role = unknown[0].size && unknown[0].size <= 20 * GIB ? 'internal' : 'sd';
  else if (unknown.length >= 2) {
    const sorted = [...unknown].sort((a, b) => (a.size || Infinity) - (b.size || Infinity));
    if (sorted[0].size && sorted[0].size <= 20 * GIB) sorted[0].role = 'internal';
    const remaining = sorted.filter(v => v.role === 'storage');
    if (remaining.length) remaining[remaining.length - 1].role = 'sd';
  }
  const counts = new Map();
  for (const volume of result) {
    const count = counts.get(volume.role) || 0;
    counts.set(volume.role, count + 1);
    volume.roleLabel = volume.role === 'internal' ? 'Internal Storage' : volume.role === 'sd' ? 'SD Card' : 'Storage';
    if (count) volume.roleLabel += ` ${count + 1}`;
    volume.id = hash(`${volume.parentId}|${volume.deviceId}|${volume.mount}|${volume.role}`);
  }
  return result;
}

function detectY2(scan) {
  const candidates = (scan?.volumes || []).filter(v => v.mount && v.writable !== false && v.removable !== false);
  if (!candidates.length) return null;
  const direct = candidates.filter(v => directY2Score(v) >= 75);
  let selected = [];
  if (direct.length) {
    selected = [...direct];
    if (candidates.length <= 2) selected = candidates;
    else {
      const parents = new Set(direct.map(v => v.parentId).filter(Boolean));
      selected = candidates.filter(v => direct.includes(v) || (v.parentId && parents.has(v.parentId)));
    }
  } else if (scan.usbHint && candidates.length <= 2) {
    selected = candidates;
  }
  if (!selected.length) return null;
  const storages = classifyRoles(selected).sort((a, b) => (a.role === 'internal' ? -1 : 1) - (b.role === 'internal' ? -1 : 1));
  return {
    id: 'innioasis-y2',
    name: 'Innioasis Y2',
    connected: true,
    storages: storages.map(v => ({
      id: v.id,
      role: v.role,
      roleLabel: v.roleLabel,
      label: v.label || v.roleLabel,
      mount: v.mount,
      size: v.size || 0,
      free: v.free || 0,
      used: Math.max(0, (v.size || 0) - (v.free || 0)),
      bus: v.bus || 'USB'
    }))
  };
}

function sanitizeSegment(value, fallback = 'Unknown') {
  let text = String(value || '').normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/g, '').trim();
  if (!text) text = fallback;
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(text)) text = `_${text}`;
  if (text.length > 64) text = text.slice(0, 64).replace(/[. ]+$/g, '');
  return text || fallback;
}

function trackDestination(track, usedKeys) {
  const artist = sanitizeSegment(track.albumArtist || track.artist, 'Unknown Artist');
  const album = sanitizeSegment(track.album, 'Unknown Album');
  const ext = path.extname(track.path).toLowerCase();
  const trackNo = Number(track.trackNumber) > 0 ? `${String(track.trackNumber).padStart(2, '0')} - ` : '';
  let base = sanitizeSegment(`${trackNo}${track.title || path.basename(track.path, ext)}`, 'Track');
  let relative = path.join(artist, album, `${base}${ext}`);
  let key = relative.toLocaleLowerCase();
  if (usedKeys.has(key)) {
    base = sanitizeSegment(`${base} [${String(track.id).slice(0, 7)}]`, 'Track');
    relative = path.join(artist, album, `${base}${ext}`);
    key = relative.toLocaleLowerCase();
  }
  usedKeys.add(key);
  return relative;
}

function safeInside(root, relative) {
  const cleanParts = String(relative || '').split(/[\\/]+/).filter(Boolean);
  const full = path.resolve(root, ...cleanParts);
  const base = path.resolve(root);
  if (full !== base && !full.startsWith(base + path.sep)) throw new Error('Refusing to access a path outside the poagitMusic sync folder');
  return full;
}

async function readManifest(managedRoot) {
  try {
    const parsed = JSON.parse(await fsp.readFile(path.join(managedRoot, MANIFEST_NAME), 'utf8'));
    return parsed?.version === 1 ? parsed : { version: 1, tracks: {}, playlists: {} };
  } catch {
    return { version: 1, tracks: {}, playlists: {} };
  }
}

async function atomicWriteJson(file, value) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fsp.writeFile(tmp, JSON.stringify(value, null, 2), 'utf8');
  await fsp.rename(tmp, file);
}

async function copyAtomic(source, destination) {
  await fsp.mkdir(path.dirname(destination), { recursive: true });
  const tmp = `${destination}.poagit-part-${process.pid}`;
  await fsp.copyFile(source, tmp);
  try { await fsp.unlink(destination); } catch (error) { if (error.code !== 'ENOENT') { await fsp.rm(tmp, { force: true }); throw error; } }
  await fsp.rename(tmp, destination);
}

async function pathSize(file) {
  try { return (await fsp.stat(file)).size; }
  catch { return 0; }
}

async function pruneEmptyDirectories(root) {
  async function visit(dir) {
    let entries;
    try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return false; }
    for (const entry of entries) if (entry.isDirectory()) await visit(path.join(dir, entry.name));
    try {
      entries = await fsp.readdir(dir);
      if (!entries.length && path.resolve(dir) !== path.resolve(root)) await fsp.rmdir(dir);
    } catch {}
  }
  await visit(root);
}

class Y2DeviceManager {
  constructor(store, sendChanged, sendProgress, options = {}) {
    this.store = store;
    this.sendChanged = sendChanged;
    this.sendProgress = sendProgress;
    this.scanVolumes = options.scanVolumes || scanPlatformVolumes;
    this.device = null;
    this.timer = null;
    this.scanning = false;
    this.syncState = { running: false, phase: '', completed: 0, total: 0, bytesCopied: 0, message: '' };
    this.lastSignature = '';
  }

  config() {
    const raw = this.store.state.prefs.y2Sync || {};
    return {
      targetRole: ['internal', 'sd', 'storage'].includes(raw.targetRole) ? raw.targetRole : 'sd',
      mode: raw.mode === 'playlists' ? 'playlists' : 'all',
      playlistIds: Array.isArray(raw.playlistIds) ? raw.playlistIds.filter(id => this.store.state.playlists.some(p => p.id === id)) : [],
      mirror: raw.mirror !== false
    };
  }

  setConfig(patch) {
    const next = { ...this.config() };
    if (patch && ['internal', 'sd', 'storage'].includes(patch.targetRole)) next.targetRole = patch.targetRole;
    if (patch && ['all', 'playlists'].includes(patch.mode)) next.mode = patch.mode;
    if (patch && Array.isArray(patch.playlistIds)) next.playlistIds = [...new Set(patch.playlistIds.filter(id => this.store.state.playlists.some(p => p.id === id)))];
    if (patch && typeof patch.mirror === 'boolean') next.mirror = patch.mirror;
    this.store.setPrefs({ y2Sync: next });
    this.emitChanged(true);
    return next;
  }

  snapshot() {
    if (!this.device) return null;
    const config = this.config();
    let targetRole = config.targetRole;
    if (!this.device.storages.some(s => s.role === targetRole)) targetRole = this.device.storages[0]?.role || 'storage';
    return { ...this.device, config: { ...config, targetRole }, sync: { ...this.syncState } };
  }

  emitChanged(force = false) {
    const snapshot = this.snapshot();
    const signature = JSON.stringify(snapshot ? { ...snapshot, sync: { running: snapshot.sync.running, phase: snapshot.sync.phase } } : null);
    if (force || signature !== this.lastSignature) {
      this.lastSignature = signature;
      this.sendChanged?.(snapshot);
    }
  }

  emitProgress(patch) {
    this.syncState = { ...this.syncState, ...patch };
    this.sendProgress?.({ ...this.syncState });
  }

  async scanNow() {
    if (this.scanning) return this.snapshot();
    this.scanning = true;
    try {
      const scan = await this.scanVolumes();
      const next = detectY2(scan);
      if (next) {
        for (const storage of next.storages) {
          const capacity = statfsCapacity(storage.mount);
          if (capacity.size) storage.size = capacity.size;
          if (capacity.free) storage.free = capacity.free;
          storage.used = Math.max(0, storage.size - storage.free);
        }
      }
      this.device = next;
      if (!next && this.syncState.running) this.emitProgress({ running: false, phase: 'error', message: 'The Y2 was disconnected during sync.' });
      this.emitChanged();
      return this.snapshot();
    } finally {
      this.scanning = false;
    }
  }

  start() {
    if (this.timer) return;
    this.scanNow().catch(error => console.warn('[y2] initial scan:', error.message));
    this.timer = setInterval(() => this.scanNow().catch(error => console.warn('[y2] scan:', error.message)), 3000);
    this.timer.unref?.();
  }

  async refresh() { return this.scanNow(); }

  resolveStorage(storageId = '') {
    if (!this.device) throw new Error('Innioasis Y2 is not connected');
    const config = this.config();
    const storage = storageId
      ? this.device.storages.find(s => s.id === storageId)
      : this.device.storages.find(s => s.role === config.targetRole) || this.device.storages[0];
    if (!storage) throw new Error('No writable Y2 storage is mounted');
    return storage;
  }

  selectedTracks(config = this.config()) {
    if (config.mode === 'all') return Object.values(this.store.state.tracks);
    const ids = new Set();
    for (const playlistId of config.playlistIds) {
      const playlist = this.store.state.playlists.find(p => p.id === playlistId);
      for (const id of playlist?.trackIds || []) if (this.store.state.tracks[id]) ids.add(id);
    }
    return [...ids].map(id => this.store.state.tracks[id]);
  }

  async sync(storageId = '') {
    if (this.syncState.running) throw new Error('A Y2 sync is already running');
    await this.scanNow();
    const storage = this.resolveStorage(storageId);
    const config = this.config();
    const tracks = this.selectedTracks(config);
    if (!tracks.length) throw new Error(config.mode === 'playlists' ? 'Select at least one non-empty playlist to sync' : 'There are no songs in your library to sync');

    this.syncState = { running: true, phase: 'preparing', completed: 0, total: tracks.length, bytesCopied: 0, message: 'Preparing sync…' };
    this.emitProgress({});
    this.emitChanged(true);

    const managedRoot = path.join(storage.mount, ...MANAGED_MUSIC);
    const playlistsRoot = path.join(storage.mount, ...MANAGED_PLAYLISTS);
    const oldManifest = await readManifest(managedRoot);
    const oldManagedBytes = Object.values(oldManifest.tracks || {}).reduce((n, item) => n + Number(item.size || 0), 0);
    const desiredBytes = tracks.reduce((n, track) => n + Number(track.size || 0), 0);
    const capacity = statfsCapacity(storage.mount);
    const availableForManaged = (capacity.free || storage.free || 0) + oldManagedBytes;
    if (availableForManaged && desiredBytes > Math.max(0, availableForManaged - 32 * 1024 * 1024)) {
      this.emitProgress({ running: false, phase: 'error', message: 'Not enough free space on the selected Y2 storage.' });
      this.emitChanged(true);
      throw new Error('Not enough free space on the selected Y2 storage');
    }

    const usedKeys = new Set();
    const newManifest = { version: 1, model: 'Innioasis Y2', syncedAt: Date.now(), mode: config.mode, playlistIds: config.playlistIds, tracks: {}, playlists: {} };
    const absoluteByTrack = new Map();
    let completed = 0;
    let bytesCopied = 0;

    try {
      await fsp.mkdir(managedRoot, { recursive: true });
      for (const track of tracks) {
        if (!this.device) throw new Error('The Y2 was disconnected during sync');
        const relative = trackDestination(track, usedKeys);
        const destination = safeInside(managedRoot, relative);
        const manifestRel = relative.split(path.sep).join('/');
        const previous = oldManifest.tracks?.[track.id];
        let unchanged = false;
        if (previous?.file === manifestRel && Number(previous.size) === Number(track.size) && Number(previous.modifiedAt) === Number(track.modifiedAt)) {
          unchanged = (await pathSize(destination)) === Number(track.size || 0);
        }
        if (!unchanged) {
          this.emitProgress({ phase: 'copying', completed, total: tracks.length, bytesCopied, message: `Copying ${track.title || path.basename(track.path)}…` });
          await copyAtomic(track.path, destination);
          bytesCopied += Number(track.size || 0);
        }
        newManifest.tracks[track.id] = { file: manifestRel, size: Number(track.size || 0), modifiedAt: Number(track.modifiedAt || 0) };
        absoluteByTrack.set(track.id, destination);
        completed += 1;
        this.emitProgress({ phase: 'copying', completed, total: tracks.length, bytesCopied, message: `${completed} of ${tracks.length} songs` });
      }

      if (config.mirror) {
        this.emitProgress({ phase: 'cleaning', message: 'Removing songs no longer selected…' });
        for (const [id, previous] of Object.entries(oldManifest.tracks || {})) {
          if (newManifest.tracks[id]) continue;
          const oldPath = safeInside(managedRoot, previous.file);
          try { await fsp.unlink(oldPath); } catch (error) { if (error.code !== 'ENOENT') throw error; }
        }
        await pruneEmptyDirectories(managedRoot);
      }

      this.emitProgress({ phase: 'playlists', message: 'Writing playlists…' });
      await fsp.mkdir(playlistsRoot, { recursive: true });
      const playlistsToWrite = config.mode === 'playlists'
        ? this.store.state.playlists.filter(p => config.playlistIds.includes(p.id))
        : this.store.state.playlists;
      const playlistNames = new Set();
      for (const playlist of playlistsToWrite) {
        let filename = `${sanitizeSegment(playlist.name, 'Playlist')}.m3u8`;
        let key = filename.toLocaleLowerCase();
        if (playlistNames.has(key)) filename = `${sanitizeSegment(playlist.name, 'Playlist')} [${playlist.id.slice(0, 7)}].m3u8`;
        playlistNames.add(filename.toLocaleLowerCase());
        const out = path.join(playlistsRoot, filename);
        const lines = ['#EXTM3U'];
        for (const id of playlist.trackIds) {
          const track = this.store.state.tracks[id];
          const destination = absoluteByTrack.get(id);
          if (!track || !destination) continue;
          const seconds = Math.max(0, Math.round(track.duration || 0));
          lines.push(`#EXTINF:${seconds},${track.artist || 'Unknown Artist'} - ${track.title || path.basename(track.path)}`);
          lines.push(path.relative(playlistsRoot, destination).split(path.sep).join('/'));
        }
        await fsp.writeFile(out, lines.join('\n') + '\n', 'utf8');
        newManifest.playlists[playlist.id] = { file: filename };
      }
      if (config.mirror) {
        for (const [id, previous] of Object.entries(oldManifest.playlists || {})) {
          if (newManifest.playlists[id]) continue;
          try { await fsp.unlink(safeInside(playlistsRoot, previous.file)); } catch (error) { if (error.code !== 'ENOENT') throw error; }
        }
      }

      await atomicWriteJson(path.join(managedRoot, MANIFEST_NAME), newManifest);
      await atomicWriteJson(path.join(storage.mount, DEVICE_MARKER_DIR, DEVICE_MARKER_NAME), {
        model: 'Innioasis Y2',
        managedBy: 'poagitMusic',
        lastSyncedAt: Date.now()
      });

      const refreshedCapacity = statfsCapacity(storage.mount);
      if (refreshedCapacity.size) {
        storage.size = refreshedCapacity.size;
        storage.free = refreshedCapacity.free;
        storage.used = storage.size - storage.free;
      }
      this.emitProgress({ running: false, phase: 'done', completed: tracks.length, total: tracks.length, bytesCopied, message: `Synced ${tracks.length} song${tracks.length === 1 ? '' : 's'}.` });
      this.emitChanged(true);
      return { storage: storage.roleLabel, tracks: tracks.length, bytesCopied, playlists: Object.keys(newManifest.playlists).length };
    } catch (error) {
      this.emitProgress({ running: false, phase: 'error', message: error.message || 'Sync failed' });
      this.emitChanged(true);
      throw error;
    }
  }

  destroy() {
    clearInterval(this.timer);
    this.timer = null;
  }
}

module.exports = {
  Y2DeviceManager,
  scanPlatformVolumes,
  scanMacVolumes,
  scanWindowsVolumes,
  detectY2,
  classifyRoles,
  sanitizeSegment,
  trackDestination
};
