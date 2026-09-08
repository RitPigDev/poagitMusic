'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const fsp = fs.promises;
const os = require('node:os');
const path = require('node:path');
const { Store } = require('../src/main/store');
const { Y2DeviceManager, detectY2, sanitizeSegment } = require('../src/main/y2-sync');

(async () => {
  assert.strictEqual(sanitizeSegment('AC/DC: Hits?'), 'AC_DC_ Hits_');
  const detected = detectY2({ usbHint: true, volumes: [{ mount: '/fake', label: 'USB', size: 64 * 1024 ** 3, free: 30 * 1024 ** 3, removable: true, writable: true }] });
  assert.strictEqual(detected.name, 'Innioasis Y2');
  assert.strictEqual(detected.storages[0].role, 'sd');

  const root = await fsp.mkdtemp(path.join(os.tmpdir(), 'poagit-y2-'));
  const userData = path.join(root, 'userdata');
  const sourceDir = path.join(root, 'source');
  const mount = path.join(root, 'Y2');
  await fsp.mkdir(sourceDir, { recursive: true });
  await fsp.mkdir(mount, { recursive: true });

  const a = path.join(sourceDir, 'a.flac');
  const b = path.join(sourceDir, 'b.mp3');
  await fsp.writeFile(a, Buffer.alloc(2048, 1));
  await fsp.writeFile(b, Buffer.alloc(3072, 2));
  const sa = await fsp.stat(a), sb = await fsp.stat(b);

  const store = new Store(userData);
  store.upsertTracks([
    { id: 'a', path: a, title: 'Alpha', artist: 'Artist', albumArtist: 'Artist', album: 'Album', trackNumber: 1, duration: 120, size: sa.size, modifiedAt: sa.mtimeMs },
    { id: 'b', path: b, title: 'Beta', artist: 'Artist', albumArtist: 'Artist', album: 'Album', trackNumber: 2, duration: 130, size: sb.size, modifiedAt: sb.mtimeMs }
  ]);
  const playlist = store.createPlaylist('Favorites');
  store.addToPlaylist(playlist.id, ['a']);

  const scanVolumes = async () => ({
    usbHint: true,
    volumes: [{ mount, label: 'Y2 SD', size: 64 * 1024 ** 3, free: 40 * 1024 ** 3, removable: true, writable: true, bus: 'USB' }]
  });
  const progress = [];
  const manager = new Y2DeviceManager(store, () => {}, p => progress.push(p), { scanVolumes });
  await manager.scanNow();
  assert(manager.snapshot());
  assert.strictEqual(manager.snapshot().storages[0].role, 'sd');

  const first = await manager.sync();
  assert.strictEqual(first.tracks, 2);
  assert.strictEqual(first.playlists, 1);
  const managedRoot = path.join(mount, 'Music', 'poagitMusic');
  const manifest = JSON.parse(await fsp.readFile(path.join(managedRoot, '.poagitMusic-sync.json'), 'utf8'));
  assert.deepStrictEqual(Object.keys(manifest.tracks).sort(), ['a', 'b']);
  assert(fs.existsSync(path.join(managedRoot, ...manifest.tracks.a.file.split('/'))));
  assert(fs.existsSync(path.join(managedRoot, ...manifest.tracks.b.file.split('/'))));
  const m3u = await fsp.readFile(path.join(mount, 'Playlists', 'poagitMusic', 'Favorites.m3u8'), 'utf8');
  assert(m3u.includes('#EXTM3U'));
  assert(m3u.includes('Alpha'));
  assert(fs.existsSync(path.join(mount, '.poagitMusic', 'device.json')));

  manager.setConfig({ mode: 'playlists', playlistIds: [playlist.id], mirror: true });
  const second = await manager.sync();
  assert.strictEqual(second.tracks, 1);
  const manifest2 = JSON.parse(await fsp.readFile(path.join(managedRoot, '.poagitMusic-sync.json'), 'utf8'));
  assert.deepStrictEqual(Object.keys(manifest2.tracks), ['a']);
  assert(!fs.existsSync(path.join(managedRoot, ...manifest.tracks.b.file.split('/'))), 'mirror sync should remove only previously managed stale file');
  assert(progress.some(p => p.phase === 'done' && p.running === false));

  manager.destroy();
  await fsp.rm(root, { recursive: true, force: true });
  console.log('Innioasis Y2 detection + filesystem sync + playlist mirror: PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
